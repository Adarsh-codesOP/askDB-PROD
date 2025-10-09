"""
Database schema management module
"""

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
