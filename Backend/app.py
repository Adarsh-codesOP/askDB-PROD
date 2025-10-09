from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg2
import mysql.connector
import sqlite3
import uuid
import google.generativeai as genai
import os
from datetime import datetime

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
        else:
            raise ValueError(f"Unsupported database type: {db_type}")
        
        return conn, db_type
    except Exception as e:
        raise Exception(f"Database connection failed: {str(e)}")

def get_database_schema(conn, db_type):
    """Extract database schema information"""
    cursor = conn.cursor()
    schema_info = {
        'tables': [],
        'columns': {},
        'sample_data': {}
    }
    
    try:
        if db_type == 'postgresql':
            # Get all tables
            cursor.execute("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public'
            """)
            tables = [row[0] for row in cursor.fetchall()]
            
            # Get columns for each table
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
                
                # Get sample data (first 3 rows)
                cursor.execute(f"SELECT * FROM {table} LIMIT 3")
                sample = cursor.fetchall()
                schema_info['sample_data'][table] = sample
            
            schema_info['tables'] = tables
            
        elif db_type == 'mysql':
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
            
        elif db_type == 'sqlite':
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
        
        return schema_info
    except Exception as e:
        print(f"Error getting schema: {str(e)}")
        return schema_info
    finally:
        cursor.close()

def generate_sql_with_gemini(nl_query, schema_info, db_type):
    """Use Gemini AI to generate SQL query"""
    
    # Format schema for prompt
    schema_text = f"Database Type: {db_type}\n\n"
    schema_text += "Tables and Columns:\n"
    
    for table in schema_info['tables']:
        schema_text += f"\nTable: {table}\n"
        schema_text += "Columns:\n"
        for col in schema_info['columns'][table]:
            schema_text += f"  - {col['name']} ({col['type']})\n"
    
    # Create prompt for Gemini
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
        sql_query = response.text.strip()
        
        # Clean up the response
        sql_query = sql_query.replace('```sql', '').replace('```', '').strip()
        
        return sql_query
    except Exception as e:
        raise Exception(f"Gemini AI error: {str(e)}")

def execute_query(conn, sql_query, db_type):
    """Execute SQL query and return results"""
    cursor = conn.cursor()
    
    try:
        cursor.execute(sql_query)
        
        # Get column names
        if db_type in ['postgresql', 'sqlite']:
            columns = [desc[0] for desc in cursor.description]
        else:  # mysql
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
        
        return results
    except Exception as e:
        raise Exception(f"Query execution error: {str(e)}")
    finally:
        cursor.close()

@app.route('/api/db/connect', methods=['POST'])
def connect_database():
    """Connect to user's database"""
    try:
        config = request.json
        
        # Validate required fields
        required_fields = ['host', 'port', 'database', 'username', 'password']
        for field in required_fields:
            if field not in config:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Create database connection
        conn, db_type = get_database_connection(config)
        
        # Get database schema
        schema_info = get_database_schema(conn, db_type)
        
        # Generate unique session ID
        session_id = str(uuid.uuid4())
        
        # Store connection and schema
        active_connections[session_id] = {
            'connection': conn,
            'db_type': db_type,
            'schema': schema_info,
            'database': config['database'],
            'connected_at': datetime.now().isoformat()
        }
        
        return jsonify({
            'success': True,
            'session_id': session_id,
            'message': f'Successfully connected to {config["database"]}',
            'tables': schema_info['tables']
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
        
        # Generate SQL using Gemini AI
        sql_query = generate_sql_with_gemini(nl_query, schema_info, db_type)
        
        # Execute the generated SQL
        results = execute_query(conn, sql_query, db_type)
        
        return jsonify({
            'success': True,
            'sql_query': sql_query,
            'data': results,
            'row_count': len(results)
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