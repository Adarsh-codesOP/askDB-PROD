"""
AI service module for generating database queries
"""
import google.generativeai as genai
import os
import json
from datetime import datetime

# Configure Gemini AI
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', 'your-api-key-here')
genai.configure(api_key=GEMINI_API_KEY)

def generate_query_with_gemini(nl_query, schema_info, db_type, conversation_history=None):
    """Use Gemini AI to generate query with conversation context"""
    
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
    
    # Add conversation context
    context_text = ""
    if conversation_history and len(conversation_history) > 0:
        context_text = "\n\nPrevious Conversation Context:\n"
        for item in conversation_history[-5:]:  # Last 5 interactions
            context_text += f"User: {item['query']}\n"
            if item.get('result_summary'):
                context_text += f"Result: {item['result_summary']}\n"
    
    # Create prompt for Gemini
    if db_type == 'mongodb':
        prompt = f"""You are a MongoDB expert. Convert the following natural language query into a MongoDB query.

Database Schema:
{schema_text}
{context_text}

Natural Language Query: {nl_query}

Instructions:
1. Generate ONLY the MongoDB query as a Python dictionary, no explanations
2. Use proper MongoDB query syntax
3. Include appropriate filters, projections, and aggregations as needed
4. Use limit(100) to avoid large result sets
5. Do not include markdown formatting or code blocks
6. Return only the query dictionary that can be used with PyMongo
7. Format as: {{"collection": "collection_name", "operation": "find/aggregate", "query": {{...}}, "options": {{...}}}}
8. Consider the conversation context when generating the query

MongoDB Query:"""
    else:
        prompt = f"""You are a SQL expert. Convert the following natural language query into a SQL query.

Database Schema:
{schema_text}
{context_text}

Natural Language Query: {nl_query}

Instructions:
1. Generate ONLY the SQL query, no explanations
2. Use proper {db_type} syntax
3. Include appropriate JOINs if multiple tables are needed
4. Use LIMIT 100 to avoid large result sets
5. Do not include markdown formatting or code blocks
6. Return only executable SQL
7. Consider the conversation context when generating the query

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

def generate_suggestions(schema_info, db_type, conversation_history=None):
    """Generate query suggestions using Gemini AI with enhanced context awareness"""
    
    # Format detailed schema for prompt
    schema_text = f"Database Type: {db_type}\n\n"
    
    if db_type == 'mongodb':
        schema_text += "Collections and Fields:\n"
        for collection in schema_info['tables']:
            schema_text += f"\nCollection: {collection}\n"
            schema_text += "Fields:\n"
            for col in schema_info['columns'].get(collection, []):
                schema_text += f"  - {col['name']} ({col['type']})\n"
            
            # Add sample data if available
            if collection in schema_info.get('sample_data', {}):
                schema_text += "\nSample Data:\n"
                sample_count = min(2, len(schema_info['sample_data'][collection]))
                for i in range(sample_count):
                    schema_text += f"  {json.dumps(schema_info['sample_data'][collection][i])}\n"
    else:
        schema_text += "Tables and Columns:\n"
        for table in schema_info['tables']:
            schema_text += f"\nTable: {table}\n"
            schema_text += "Columns:\n"
            for col in schema_info['columns'][table]:
                schema_text += f"  - {col['name']} ({col['type']})\n"
            
            # Add sample data if available
            if table in schema_info.get('sample_data', {}):
                schema_text += "\nSample Data:\n"
                sample_count = min(2, len(schema_info['sample_data'][table]))
                for i in range(sample_count):
                    row_data = []
                    for col in schema_info['columns'][table]:
                        col_name = col['name']
                        if i < len(schema_info['sample_data'][table]):
                            sample_row = schema_info['sample_data'][table][i]
                            if isinstance(sample_row, dict) and col_name in sample_row:
                                row_data.append(f"{col_name}: {sample_row[col_name]}")
                    if row_data:
                        schema_text += f"  {{{', '.join(row_data)}}}\n"
    
    # Add conversation context with more detailed analysis
    context_text = ""
    if conversation_history and len(conversation_history) > 0:
        context_text = "\n\nConversation History Analysis:\n"
        
        # Track topics and entities mentioned
        tables_mentioned = set()
        
        for item in conversation_history[-5:]:  # Analyze last 5 interactions
            query = item['query']
            context_text += f"- User asked: {query}\n"
            
            # Extract potential tables/collections
            for table in schema_info['tables']:
                if table.lower() in query.lower():
                    tables_mentioned.add(table)
            
            # Add result summary if available
            if item.get('result_summary'):
                context_text += f"  Result summary: {item['result_summary'][:100]}\n"
        
        # Add analysis of conversation patterns
        context_text += "\nConversation Patterns:\n"
        if tables_mentioned:
            context_text += f"- User has shown interest in: {', '.join(tables_mentioned)}\n"
        else:
            context_text += "- No specific tables/collections focus detected yet\n"
    
    prompt = f"""You are an expert database query assistant. Based on the detailed database schema and conversation history, suggest 5 intelligent and contextually relevant queries a user might want to ask next.

{schema_text}
{context_text}

Generate 5 natural language query suggestions that:
1. Are highly specific to this database schema, using actual table/collection names and field/column names
2. Build upon the conversation history, showing a natural progression of inquiry
3. Range from simple lookups to more complex analysis
4. Include suggestions that explore relationships between tables/collections if applicable
5. Are practical, insightful, and reveal interesting patterns in the data
6. Evolve based on what the user has already asked and the results they've seen

Return ONLY a JSON array of 5 strings, nothing else. Example format:
["suggestion 1", "suggestion 2", "suggestion 3", "suggestion 4", "suggestion 5"]"""

    try:
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        response = model.generate_content(prompt)
        suggestions_text = response.text.strip()
        
        # Clean up the response
        suggestions_text = suggestions_text.replace('```json', '').replace('```', '').strip()
        
        # Parse JSON
        suggestions = json.loads(suggestions_text)
        return suggestions[:5]  # Return 5 suggestions
    except Exception as e:
        print(f"Error generating suggestions: {str(e)}")
        # Return default suggestions with more context awareness
        default_suggestions = []
        
        if db_type == 'mongodb':
            if schema_info['tables']:
                default_suggestions.append(f"Show me all documents from the {schema_info['tables'][0]} collection")
                if len(schema_info['tables']) > 1:
                    default_suggestions.append(f"Compare data between {schema_info['tables'][0]} and {schema_info['tables'][1]} collections")
                
                # Add field-specific suggestions if available
                for collection in schema_info['tables'][:2]:
                    if collection in schema_info['columns'] and schema_info['columns'][collection]:
                        field = schema_info['columns'][collection][0]['name']
                        default_suggestions.append(f"Find documents in {collection} with the highest {field} value")
            
            # Add generic suggestions
            while len(default_suggestions) < 5:
                default_suggestions.append(_get_generic_suggestion(len(default_suggestions), db_type))
        else:
            if schema_info['tables']:
                default_suggestions.append(f"Show me all data from the {schema_info['tables'][0]} table")
                if len(schema_info['tables']) > 1:
                    default_suggestions.append(f"Join data from {schema_info['tables'][0]} and {schema_info['tables'][1]} tables")
                
                # Add column-specific suggestions if available
                for table in schema_info['tables'][:2]:
                    if table in schema_info['columns'] and schema_info['columns'][table]:
                        column = schema_info['columns'][table][0]['name']
                        default_suggestions.append(f"Find rows in {table} with the highest {column} value")
            
            # Add generic suggestions
            while len(default_suggestions) < 5:
                default_suggestions.append(_get_generic_suggestion(len(default_suggestions), db_type))
                
        return default_suggestions[:5]

def _get_generic_suggestion(index, db_type):
    """Return a generic suggestion based on index"""
    mongodb_suggestions = [
        "Count the total number of documents across all collections",
        "Show me the most recent entries in any collection",
        "Find documents with missing or null fields",
        "Identify collections with the most documents",
        "Analyze the distribution of data across collections"
    ]
    
    sql_suggestions = [
        "Count the total number of records across all tables",
        "Show me the most recent entries in any table",
        "Find rows with missing or null values",
        "Identify tables with the most rows",
        "Analyze the distribution of data across tables"
    ]
    
    suggestions = mongodb_suggestions if db_type == 'mongodb' else sql_suggestions
    return suggestions[index % len(suggestions)]

def generate_query_with_gemini_without_context(schema, nl_query, db_type):
    """Generate a database query using Gemini AI without conversation context"""
    
    # Format schema for prompt
    schema_text = f"Database Type: {db_type}\n\n"
    
    if db_type == 'mongodb':
        schema_text += "Collections and Fields:\n"
        for collection in schema['tables']:
            schema_text += f"\nCollection: {collection}\n"
            schema_text += "Fields:\n"
            for col in schema['columns'].get(collection, []):
                schema_text += f"  - {col['name']} ({col['type']})\n"
    else:
        schema_text += "Tables and Columns:\n"
        for table in schema['tables']:
            schema_text += f"\nTable: {table}\n"
            schema_text += "Columns:\n"
            for col in schema['columns'][table]:
                schema_text += f"  - {col['name']} ({col['type']})\n"
    
    # Create prompt for Gemini based on database type
    if db_type == 'mongodb':
        prompt = f"""You are a MongoDB expert. Convert the following natural language query into a MongoDB query.
        
Schema Information:
{schema_text}

Natural Language Query: {nl_query}

Return ONLY the MongoDB query as a valid JSON object that can be used with the MongoDB find() method. Do not include any explanations or markdown formatting."""
    elif db_type == 'mysql':
        prompt = f"""You are a MySQL expert. Convert the following natural language query into a MySQL query.
        
Schema Information:
{schema_text}

Natural Language Query: {nl_query}

IMPORTANT: When using UNION or UNION ALL, ensure that each query in the UNION has exactly the same number of columns. Each column in the SELECT statements must also have compatible data types.

Return ONLY the MySQL query. Do not include any explanations or markdown formatting. Make sure to use MySQL-specific syntax where applicable."""
    elif db_type == 'postgresql':
        prompt = f"""You are a PostgreSQL expert. Convert the following natural language query into a PostgreSQL query.
        
Schema Information:
{schema_text}

Natural Language Query: {nl_query}

IMPORTANT: When using UNION or UNION ALL, ensure that each query in the UNION has exactly the same number of columns. Each column in the SELECT statements must also have compatible data types.

Return ONLY the PostgreSQL query. Do not include any explanations or markdown formatting. Make sure to use PostgreSQL-specific syntax where applicable."""
    else:
        prompt = f"""You are a SQL expert. Convert the following natural language query into a SQL query.
        
Schema Information:
{schema_text}

Natural Language Query: {nl_query}

IMPORTANT: When using UNION or UNION ALL, ensure that each query in the UNION has exactly the same number of columns. Each column in the SELECT statements must also have compatible data types.

Return ONLY the SQL query. Do not include any explanations or markdown formatting."""

    # Generate response with Gemini
    try:
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        response = model.generate_content(prompt)
        
        # Extract and return the generated query
        generated_query = response.text.strip()
        
        # Remove markdown formatting if present
        if generated_query.startswith("```"):
            # Extract content between markdown code blocks
            lines = generated_query.split("\n")
            filtered_lines = []
            for line in lines:
                if line.startswith("```") or line == "":
                    continue
                filtered_lines.append(line)
            generated_query = "\n".join(filtered_lines)
        
        return generated_query.strip()
    except Exception as e:
        raise Exception(f"Gemini AI error: {str(e)}")