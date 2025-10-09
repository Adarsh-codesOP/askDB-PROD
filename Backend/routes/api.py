"""
API routes for the application
"""
from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
import json

from database.connection import get_database_connection, active_connections
from database.schema import get_database_schema
from services.ai_service import generate_query_with_gemini
from utils.query_executor import execute_query

# Create a Blueprint for API routes
api = Blueprint('api', __name__)

@api.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'ok',
        'message': 'API is running'
    })

@api.route('/db/connect', methods=['POST'])
def connect_database():
    """Connect to user's database"""
    try:
        config = request.json
        db_type = config.get('dbType', 'postgresql')
        
        # Validate required fields based on database type
        if db_type == 'mongodb':
            if not config.get('connectionString'):
                # Local MongoDB
                required_fields = ['host', 'port', 'database']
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
        
        # Store connection and schema
        active_connections[session_id] = {
            'connection': conn,
            'type': db_type,
            'schema': schema_info,
            'config': config,
            'database': config.get('database'),
            'connected_at': datetime.now().isoformat()
        }
        
        return jsonify({
            'success': True,
            'session_id': session_id,
            'message': f'Successfully connected to {config.get("database")}',
            'tables': schema_info['tables'],
            'schema': schema_info,
            'db_type': db_type
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/db/schema/<session_id>', methods=['GET'])
def get_schema(session_id):
    """Get schema for a database connection"""
    try:
        if session_id not in active_connections:
            return jsonify({'error': 'Invalid session ID'}), 404
        
        conn_info = active_connections[session_id]
        
        # Return the cached schema
        if 'schema' in conn_info:
            return jsonify({
                'success': True,
                'schema': conn_info['schema'],
                'db_type': conn_info['type']
            })
        
        # If schema not cached, fetch it
        conn = conn_info['connection']
        db_type = conn_info['type']
        db_name = conn_info.get('database')
        
        schema = get_database_schema(conn, db_type, db_name)
        
        # Cache the schema
        conn_info['schema'] = schema
        
        return jsonify({
            'success': True,
            'schema': schema,
            'db_type': db_type
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/sql/query', methods=['POST'])
def execute_nl_query():
    """Generate and execute a query based on natural language input"""
    try:
        data = request.json
        session_id = data.get('session_id')
        nl_query = data.get('nl_query')
        
        if not session_id or not nl_query:
            return jsonify({'error': 'Missing session_id or nl_query'}), 400
        
        if session_id not in active_connections:
            return jsonify({'error': 'Invalid session ID'}), 404
        
        conn_info = active_connections[session_id]
        conn = conn_info['connection']
        db_type = conn_info['type']
        schema = conn_info['schema']
        db_name = conn_info.get('database')
        
        # Generate SQL query using Gemini
        generated_query = generate_query_with_gemini(schema, nl_query, db_type)
        
        # Execute the query
        results = execute_query(conn, generated_query, db_type, db_name)
        
        return jsonify({
            'success': True,
            'query': generated_query,
            'results': results
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api.route('/db/disconnect', methods=['POST'])
def disconnect_database():
    """Disconnect from a database"""
    try:
        data = request.json
        session_id = data.get('session_id')
        
        if not session_id:
            return jsonify({'error': 'Missing session_id'}), 400
        
        if session_id in active_connections:
            conn_info = active_connections[session_id]
            conn = conn_info['connection']
            db_type = conn_info['type']
            
            # Close connection based on database type
            if db_type != 'mongodb':
                conn.close()
            
            # Remove from active connections
            del active_connections[session_id]
            
            return jsonify({
                'success': True,
                'message': 'Disconnected successfully'
            })
        else:
            return jsonify({'error': 'Session not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500