"""
Query execution utilities
"""
from datetime import datetime
import json
import re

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

def validate_and_fix_union_query(query):
    """Validate and fix UNION queries to ensure consistent column counts"""
    # Check if the query contains UNION
    if not re.search(r'\bUNION\b', query, re.IGNORECASE):
        return query
    
    # Split the query into individual SELECT statements
    union_parts = re.split(r'\bUNION\s+ALL\b|\bUNION\b', query, flags=re.IGNORECASE)
    
    # If there's only one part, return the original query
    if len(union_parts) <= 1:
        return query
    
    # Extract column lists from each SELECT statement
    select_patterns = []
    for part in union_parts:
        # Find the columns in the SELECT clause
        select_match = re.search(r'SELECT\s+(.*?)\s+FROM', part, re.IGNORECASE | re.DOTALL)
        if select_match:
            columns = select_match.group(1).strip()
            # Handle SELECT * case
            if columns == '*':
                # Replace with NULL values for a safe fallback
                select_patterns.append('NULL AS placeholder')
            else:
                select_patterns.append(columns)
    
    # If we couldn't parse all parts, return the original query
    if len(select_patterns) != len(union_parts):
        return query
    
    # Find the part with the most columns (assuming comma-separated)
    max_columns = 0
    max_columns_idx = 0
    for i, pattern in enumerate(select_patterns):
        if pattern != 'NULL AS placeholder':
            # Count commas to estimate column count
            column_count = pattern.count(',') + 1
            if column_count > max_columns:
                max_columns = column_count
                max_columns_idx = i
    
    # If all parts use SELECT *, return the original query
    if all(pattern == 'NULL AS placeholder' for pattern in select_patterns):
        return query
    
    # Fix the query by ensuring all parts have the same columns
    fixed_parts = []
    for i, part in enumerate(union_parts):
        if i == max_columns_idx or select_patterns[i] != 'NULL AS placeholder':
            fixed_parts.append(part)
        else:
            # Replace SELECT * with the columns from the part with most columns
            select_clause = f"SELECT {select_patterns[max_columns_idx]}"
            fixed_part = re.sub(r'SELECT\s+\*', select_clause, part, flags=re.IGNORECASE)
            fixed_parts.append(fixed_part)
    
    # Reconstruct the query with UNION
    union_keyword = "UNION ALL" if "UNION ALL" in query.upper() else "UNION"
    fixed_query = f" {union_keyword} ".join(fixed_parts)
    
    return fixed_query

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
            # Validate and fix UNION queries
            if isinstance(query, str) and ('UNION' in query.upper() or 'UNION ALL' in query.upper()):
                query = validate_and_fix_union_query(query)
            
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
        # Try to fix UNION query errors
        if isinstance(query, str) and 'UNION' in str(e) and 'columns' in str(e):
            try:
                # More aggressive fix for UNION queries
                fixed_query = fix_union_query_columns(query)
                return execute_query(conn, fixed_query, db_type, db_name)
            except:
                # If the fix fails, raise the original error
                pass
        raise Exception(f"Query execution error: {str(e)}")

def fix_union_query_columns(query):
    """More aggressive fix for UNION queries with column count mismatches"""
    # Split the query by UNION or UNION ALL
    parts = re.split(r'\b(UNION ALL|UNION)\b', query, flags=re.IGNORECASE)
    
    # Process each SELECT statement
    select_statements = []
    union_types = []
    
    for i, part in enumerate(parts):
        if i % 2 == 0:  # SELECT statements are at even indices
            select_statements.append(part.strip())
        else:  # UNION keywords are at odd indices
            union_types.append(part.strip())
    
    # Ensure we have at least one SELECT statement
    if not select_statements:
        return query
    
    # Find the first SELECT statement that doesn't use *
    reference_stmt = None
    for stmt in select_statements:
        select_match = re.search(r'SELECT\s+(.*?)\s+FROM', stmt, re.IGNORECASE | re.DOTALL)
        if select_match and '*' not in select_match.group(1):
            reference_stmt = stmt
            break
    
    # If all statements use *, we can't fix it automatically
    if not reference_stmt:
        # Try to extract column names from the first statement by running a modified query
        try:
            # Extract the FROM clause from the first statement
            from_match = re.search(r'FROM\s+(.*?)(?:\s+WHERE|\s+GROUP|\s+ORDER|\s+LIMIT|$)', 
                                  select_statements[0], re.IGNORECASE | re.DOTALL)
            if from_match:
                table_ref = from_match.group(1).strip()
                # Create a query that selects column names
                return f"SELECT * FROM {table_ref} LIMIT 0"
            return query
        except:
            return query
    
    # Extract the column list from the reference statement
    ref_columns_match = re.search(r'SELECT\s+(.*?)\s+FROM', reference_stmt, re.IGNORECASE | re.DOTALL)
    if not ref_columns_match:
        return query
    
    ref_columns = ref_columns_match.group(1).strip()
    
    # Fix each SELECT statement that uses *
    fixed_statements = []
    for stmt in select_statements:
        if re.search(r'SELECT\s+\*\s+FROM', stmt, re.IGNORECASE):
            # Replace * with the reference columns
            fixed_stmt = re.sub(r'SELECT\s+\*\s+FROM', f'SELECT {ref_columns} FROM', stmt, flags=re.IGNORECASE)
            fixed_statements.append(fixed_stmt)
        else:
            fixed_statements.append(stmt)
    
    # Reconstruct the query
    fixed_query = ""
    for i in range(len(fixed_statements)):
        fixed_query += fixed_statements[i]
        if i < len(union_types):
            fixed_query += f" {union_types[i]} "
    
    return fixed_query