"""
Query execution utilities
"""
from datetime import datetime
import json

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
                query_dict = {"collection": db.list_collection_names()[0], "operation": "find", "query": {}}
            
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
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            
            # Fetch results
            rows = cursor.fetchall() if cursor.description else []
            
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