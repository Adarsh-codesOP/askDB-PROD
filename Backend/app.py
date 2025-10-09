from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg2
import mysql.connector
import sqlite3
from pymongo import MongoClient
import uuid
import google.generativeai as genai
import os
from datetime import datetime
import json

app = Flask(__name__)
CORS(app)

# Configure Gemini AI
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', 'your-api-key-here')
genai.configure(api_key=GEMINI_API_KEY)

# Store active database connections
active_connections = {}

def get_database_connection(config):
    """Create database connection based on type"""
    db_type = config.get('dbType', 'postgresql')
    
    try:
        if db_type == 'postgresql':
            conn = psycopg2.connect(
                host=config['host'],
                port=config['port'],
                database=config['database'],
                user=config['username'],
                password=config['password']
            )
        elif db_type == 'mysql':
            conn = mysql.connector.connect(
                host=config['host'],
                port=config['port'],
                database=config['database'],
                user=config['username'],
                password=config['password']
            )
        elif db_type == 'sqlite':
            conn = sqlite3.connect(config['database'])
        elif db_type == 'mongodb':
            # MongoDB connection string
            if config.get('connectionString'):
                # Cloud MongoDB (connection string provided)
                conn = MongoClient(config['connectionString'])
            else:
                # Local MongoDB
                if config.get('username') and config.get('password'):
                    conn = MongoClient(
                        host=config['host'],
                        port=int(config['port']),
                        username=config['username'],
                        password=config['password']
                    )
                else:
                    conn = MongoClient(
                        host=config['host'],
                        port=int(config['port'])
                    )
            # Test connection
            conn.server_info()
        else:
            raise ValueError(f"Unsupported database type: {db_type}")
        
        return conn, db_type
    except Exception as e:
        raise Exception(f"Database connection failed: {str(e)}")

def get_database_schema(conn, db_type, db_name=None):
    """Extract database schema information"""
    schema_info = {
        'tables': [],
        'columns': {},
        'sample_data': {}
    }
    
    try:
        if db_type == 'mongodb':
            db = conn[db_name]
            collections = db.list_collection_names()
            schema_info['tables'] = collections
            
            for collection in collections:
                # Get sample document to infer schema
                sample_doc = db[collection].find_one()
                if sample_doc:
                    schema_info['columns'][collection] = [
                        {'name': key, 'type': type(value).__name__} 
                        for key, value in sample_doc.items()
                    ]
                    # Get sample data (first 3 documents)
                    samples = list(db[collection].find().limit(3))
                    # Convert ObjectId to string
                    for doc in samples:
                        if '_id' in doc:
                            doc['_id'] = str(doc['_id'])
                    schema_info['sample_data'][collection] = samples
                else:
                    schema_info['columns'][collection] = []
                    schema_info['sample_data'][collection] = []
        
        elif db_type == 'postgresql':
            cursor = conn.cursor()
            cursor.execute("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public'
            """)
            tables = [row[0] for row in cursor.fetchall()]
            
            for table in tables:
                cursor.execute(f"""
                    SELECT column_name, data_type 
                    FROM information_schema.columns 
                    WHERE table_name = '{table}'
                """)
                columns = cursor.fetchall()
                schema_info['columns'][table] = [
                    {'name': col[0], 'type': col[1]} for col in columns
                ]
                
                cursor.execute(f"SELECT * FROM {table} LIMIT 3")
                sample = cursor.fetchall()
                schema_info['sample_data'][table] = sample
            
            schema_info['tables'] = tables
            cursor.close()
            
        elif db_type == 'mysql':
            cursor = conn.cursor()
            cursor.execute("SHOW TABLES")
            tables = [row[0] for row in cursor.fetchall()]
            
            for table in tables:
                cursor.execute(f"DESCRIBE {table}")
                columns = cursor.fetchall()
                schema_info['columns'][table] = [
                    {'name': col[0], 'type': col[1]} for col in columns
                ]
                
                cursor.execute(f"SELECT * FROM {table} LIMIT 3")
                sample = cursor.fetchall()
                schema_info['sample_data'][table] = sample
            
            schema_info['tables'] = tables
            cursor.close()
            
        elif db_type == 'sqlite':
            cursor = conn.cursor()
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
            tables = [row[0] for row in cursor.fetchall()]
            
            for table in tables:
                cursor.execute(f"PRAGMA table_info({table})")
                columns = cursor.fetchall()
                schema_info['columns'][table] = [
                    {'name': col[1], 'type': col[2]} for col in columns
                ]
                
                cursor.execute(f"SELECT * FROM {table} LIMIT 3")
                sample = cursor.fetchall()
                schema_info['sample_data'][table] = sample
            
            schema_info['tables'] = tables
            cursor.close()
        
        return schema_info
    except Exception as e:
        print(f"Error getting schema: {str(e)}")
        return schema_info

def generate_query_with_gemini(nl_query, schema_info, db_type):
    """Use Gemini AI to generate query"""
    
    # Format schema for prompt
    schema_text = f"Database Type: {db_type}\n\n"
    
    if db_type == 'mongodb':
        schema_text += "Collections and Fields:\n"
        for collection in schema_info['tables']:
            schema_text += f"\nCollection: {collection}\n"
            schema_text += "Fields:\n"
            for col in schema_info['columns'].get(collection, []):
                schema_text += f"  - {col['name']} ({col['type']})\n"
    else:
        schema_text += "Tables and Columns:\n"
        for table in schema_info['tables']:
            schema_text += f"\nTable: {table}\n"
            schema_text += "Columns:\n"
            for col in schema_info['columns'][table]:
                schema_text += f"  - {col['name']} ({col['type']})\n"
    
    # Create prompt for Gemini
    if db_type == 'mongodb':
        prompt = f"""You are a MongoDB expert. Convert the following natural language query into a MongoDB query.

Database Schema:
{schema_text}

Natural Language Query: {nl_query}

Instructions:
1. Generate ONLY the MongoDB query as a Python dictionary, no explanations
2. Use proper MongoDB query syntax
3. Include appropriate filters, projections, and aggregations as needed
4. Use limit(100) to avoid large result sets
5. Do not include markdown formatting or code blocks
6. Return only the query dictionary that can be used with PyMongo
7. Format as: {{"collection": "collection_name", "operation": "find/aggregate", "query": {{...}}, "options": {{...}}}}

MongoDB Query:"""
    else:
        prompt = f"""You are a SQL expert. Convert the following natural language query into a SQL query.

Database Schema:
{schema_text}

Natural Language Query: {nl_query}

Instructions:
1. Generate ONLY the SQL query, no explanations
2. Use proper {db_type} syntax
3. Include appropriate JOINs if multiple tables are needed
4. Use LIMIT 100 to avoid large result sets
5. Do not include markdown formatting or code blocks
6. Return only executable SQL

SQL Query:"""

    try:
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        response = model.generate_content(prompt)
        query = response.text.strip()
        
        # Clean up the response
        query = query.replace('```sql', '').replace('```python', '').replace('```json', '').replace('```', '').strip()
        
        return query
    except Exception as e:
        raise Exception(f"Gemini AI error: {str(e)}")

def execute_query(conn, query, db_type, db_name=None):
    """Execute query and return results"""
    
    try:
        if db_type == 'mongodb':
            db = conn[db_name]
            
            # Parse the query
            try:
                query_dict = eval(query) if isinstance(query, str) else query
            except:
                # If it's a simple query string, try to execute it directly
                query_dict = {"collection": schema_info['tables'][0], "operation": "find", "query": {}}
            
            collection_name = query_dict.get('collection')
            operation = query_dict.get('operation', 'find')
            query_filter = query_dict.get('query', {})
            options = query_dict.get('options', {})
            
            collection = db[collection_name]
            
            if operation == 'find':
                cursor = collection.find(query_filter, **options).limit(100)
                results = list(cursor)
            elif operation == 'aggregate':
                pipeline = query_dict.get('pipeline', [])
                results = list(collection.aggregate(pipeline))
            else:
                results = list(collection.find(query_filter).limit(100))
            
            # Convert ObjectId to string
            for doc in results:
                if '_id' in doc:
                    doc['_id'] = str(doc['_id'])
                # Convert other non-serializable types
                for key, value in doc.items():
                    if not isinstance(value, (str, int, float, bool, list, dict, type(None))):
                        doc[key] = str(value)
            
            return results
        
        else:
            cursor = conn.cursor()
            cursor.execute(query)
            
            # Get column names
            columns = [desc[0] for desc in cursor.description]
            
            # Fetch results
            rows = cursor.fetchall()
            
            # Convert to list of dictionaries
            results = []
            for row in rows:
                row_dict = {}
                for i, col in enumerate(columns):
                    value = row[i]
                    # Convert datetime objects to string
                    if isinstance(value, datetime):
                        value = value.isoformat()
                    row_dict[col] = value
                results.append(row_dict)
            
            cursor.close()
            return results
            
    except Exception as e:
        raise Exception(f"Query execution error: {str(e)}")

@app.route('/api/db/connect', methods=['POST'])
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
            'db_type': db_type,
            'schema': schema_info,
            'database': config.get('database'),
            'connected_at': datetime.now().isoformat()
        }
        
        return jsonify({
            'success': True,
            'session_id': session_id,
            'message': f'Successfully connected to {config.get("database")}',
            'tables': schema_info['tables'],
            'db_type': db_type
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/sql/query', methods=['POST'])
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
        
        # Generate query using Gemini AI
        query = generate_query_with_gemini(nl_query, schema_info, db_type)
        
        # Execute the generated query
        results = execute_query(conn, query, db_type, db_name)
        
        return jsonify({
            'success': True,
            'query': query,
            'data': results,
            'row_count': len(results),
            'db_type': db_type
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/db/disconnect', methods=['POST'])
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

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'active_sessions': len(active_connections)
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)