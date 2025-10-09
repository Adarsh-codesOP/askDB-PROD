"""
AI service module for generating database queries
"""
import google.generativeai as genai
import os

# Configure Gemini AI
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', 'your-api-key-here')
genai.configure(api_key=GEMINI_API_KEY)

def generate_query_with_gemini(schema, nl_query, db_type):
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