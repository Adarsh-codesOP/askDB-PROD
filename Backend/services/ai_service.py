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
    """Generate query suggestions using Gemini AI"""
    
    # Format schema for prompt
    schema_text = f"Database Type: {db_type}\n\n"
    
    if db_type == 'mongodb':
        schema_text += "Collections: " + ", ".join(schema_info['tables'])
    else:
        schema_text += "Tables: " + ", ".join(schema_info['tables'])
    
    # Add conversation context
    context_text = ""
    if conversation_history and len(conversation_history) > 0:
        context_text = "\n\nRecent queries:\n"
        for item in conversation_history[-3:]:
            context_text += f"- {item['query']}\n"
    
    prompt = f"""Based on this database schema and conversation history, suggest 3 interesting and diverse queries a user might want to ask.

{schema_text}
{context_text}

Generate 3 natural language query suggestions that:
1. Are specific to this database schema
2. Build upon or explore different aspects than recent queries
3. Range from simple to more complex analysis
4. Are practical and useful

Return ONLY a JSON array of 3 strings, nothing else. Example format:
["suggestion 1", "suggestion 2", "suggestion 3"]"""

    try:
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        response = model.generate_content(prompt)
        suggestions_text = response.text.strip()
        
        # Clean up the response
        suggestions_text = suggestions_text.replace('```json', '').replace('```', '').strip()
        
        # Parse JSON
        suggestions = json.loads(suggestions_text)
        return suggestions[:3]  # Ensure only 3 suggestions
    except Exception as e:
        print(f"Error generating suggestions: {str(e)}")
        # Return default suggestions
        if db_type == 'mongodb':
            return [
                f"Show me all documents from {schema_info['tables'][0] if schema_info['tables'] else 'the collection'}",
                "Count the total number of records",
                "Show me the most recent entries"
            ]
        else:
            return [
                f"Show me all data from {schema_info['tables'][0] if schema_info['tables'] else 'the table'}",
                "Count the total number of records",
                "Show me the most recent entries"
            ]

def generate_query_with_gemin_without_context(schema, nl_query, db_type):
    """Generate a database query using Gemini AI"""
    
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