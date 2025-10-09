"""
API routes for the application
"""
from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
import json

from database.connection import get_database_connection, active_connections
from database.schema import get_database_schema
from services.ai_service import generate_query_with_gemini, generate_suggestions
from utils.query_executor import execute_query

# Create blueprint
api = Blueprint('api', __name__)

@api.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'active_sessions': len(active_connections)
    })

@api.route('/db/connect', methods=['POST'])
def connect_database():
    """Connect to user's database"""
    try:
        config = request.json
        db_type = config.get('dbType', 'postgresql')
        
        # Validate required fields based on database type
        if db_type == 'mongodb':
            if config.get('isCloud') and config.get('connectionString'):
                # Cloud MongoDB with connection string
                pass
            elif not config.get('isCloud'):
                # Local MongoDB
                required_fields = ['host', 'port', 'database']
                for field in required_fields:
                    if field not in config or not config[field]:
                        return jsonify({'error': f'Missing required field: {field}'}), 400
        elif db_type == 'sqlite':
            required_fields = ['database']
            for field in required_fields:
                if field not in config or not config[field]:
                    return jsonify({'error': f'Missing required field: {field}'}), 400
        else:
            required_fields = ['host', 'port', 'database', 'username', 'password']
            for field in required_fields:
                if field not in config or not config[field]:
                    return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Create database connection
        conn, db_type = get_database_connection(config)
        
        # Get database schema
        schema_info = get_database_schema(conn, db_type, config.get('database'))
        
        # Generate unique session ID
        session_id = str(uuid.uuid4())
        
        # Generate initial suggestions
        suggestions = generate_suggestions(schema_info, db_type)
        
        # Store connection and schema
        active_connections[session_id] = {
            'connection': conn,
            'db_type': db_type,
            'schema': schema_info,
            'database': config.get('database'),
            'connected_at': datetime.now().isoformat(),
            'conversation_history': []
        }
        
        return jsonify({
            'success': True,
            'session_id': session_id,
            'message': f'Successfully connected to {config.get("database")}',
            'tables': schema_info['tables'],
            'db_type': db_type,
            'suggestions': suggestions
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@api.route('/db/schema', methods=['POST'])
def get_schema():
    """Get full database schema details"""
    try:
        data = request.json
        session_id = data.get('session_id')
        
        if not session_id or session_id not in active_connections:
            return jsonify({'error': 'Invalid or expired session'}), 401
        
        session = active_connections[session_id]
        
        return jsonify({
            'success': True,
            'schema': session['schema']
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/db/schema/<session_id>', methods=['GET'])
def get_schema_by_id(session_id):
    """Get schema for a database connection (GET method for backwards compatibility)"""
    try:
        if session_id not in active_connections:
            return jsonify({'error': 'Invalid session ID'}), 404
        
        conn_info = active_connections[session_id]
        
        return jsonify({
            'success': True,
            'schema': conn_info['schema'],
            'db_type': conn_info['db_type']
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/sql/query', methods=['POST'])
def execute_nl_query():
    """Process natural language query and return results"""
    try:
        data = request.json
        nl_query = data.get('nl_query')
        session_id = data.get('session_id')
        
        if not nl_query:
            return jsonify({'error': 'No query provided'}), 400
        
        if not session_id or session_id not in active_connections:
            return jsonify({'error': 'Invalid or expired session'}), 401
        
        # Get connection and schema
        session = active_connections[session_id]
        conn = session['connection']
        db_type = session['db_type']
        schema_info = session['schema']
        db_name = session['database']
        conversation_history = session.get('conversation_history', [])
        
        # Generate query using Gemini AI with context
        query = generate_query_with_gemini(nl_query, schema_info, db_type, conversation_history)
        
        # Execute the generated query
        results = execute_query(conn, query, db_type, db_name)
        
        # Generate result summary
        result_summary = f"Retrieved {len(results)} records"
        
        # Update conversation history
        conversation_history.append({
            'query': nl_query,
            'generated_query': query,
            'result_summary': result_summary,
            'timestamp': datetime.now().isoformat()
        })
        
        # Keep only last 10 interactions
        if len(conversation_history) > 10:
            conversation_history = conversation_history[-10:]
        
        session['conversation_history'] = conversation_history
        
        # Generate new suggestions based on updated context
        suggestions = generate_suggestions(schema_info, db_type, conversation_history)
        
        return jsonify({
            'success': True,
            'query': query,
            'data': results,
            'row_count': len(results),
            'db_type': db_type,
            'suggestions': suggestions
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/suggestions', methods=['POST'])
def get_suggestions_endpoint():
    """Get query suggestions"""
    try:
        data = request.json
        session_id = data.get('session_id')
        
        if not session_id or session_id not in active_connections:
            return jsonify({'error': 'Invalid or expired session'}), 401
        
        session = active_connections[session_id]
        schema_info = session['schema']
        db_type = session['db_type']
        conversation_history = session.get('conversation_history', [])
        
        suggestions = generate_suggestions(schema_info, db_type, conversation_history)
        
        return jsonify({
            'success': True,
            'suggestions': suggestions
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/db/disconnect', methods=['POST'])
def disconnect_database():
    """Disconnect from database"""
    try:
        data = request.json
        session_id = data.get('session_id')
        
        if session_id in active_connections:
            conn = active_connections[session_id]['connection']
            if hasattr(conn, 'close'):
                conn.close()
            del active_connections[session_id]
            return jsonify({'success': True, 'message': 'Disconnected successfully'})
        
        return jsonify({'error': 'Session not found'}), 404
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/chat/new', methods=['POST'])
def new_chat():
    """Clear conversation history for a session"""
    try:
        data = request.json
        session_id = data.get('session_id')
        
        if not session_id or session_id not in active_connections:
            return jsonify({'error': 'Invalid or expired session'}), 401
        
        # Clear conversation history
        active_connections[session_id]['conversation_history'] = []
        
        # Generate fresh suggestions
        session = active_connections[session_id]
        suggestions = generate_suggestions(session['schema'], session['db_type'])
        
        return jsonify({
            'success': True,
            'message': 'Started new conversation',
            'suggestions': suggestions
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500