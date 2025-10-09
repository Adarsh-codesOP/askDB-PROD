"""
Application configuration settings
"""
import os

# API Configuration
API_VERSION = "1.0"

# Gemini AI Configuration
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', 'your-api-key-here')

# Database connection timeout (in seconds)
DB_CONNECTION_TIMEOUT = 30

# Maximum number of active connections
MAX_ACTIVE_CONNECTIONS = 100