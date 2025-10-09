"""
Database connection management module
"""
import psycopg2
import mysql.connector
import sqlite3
from pymongo import MongoClient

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
            # Test MongoDB connection
            conn.server_info()

        else:
            raise ValueError(f"Unsupported database type: {db_type}")

        return conn, db_type

    except Exception as e:
        raise Exception(f"Database connection failed: {str(e)}")
