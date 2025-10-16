# AI Query (askDB) - AI-Powered Database Querying Tool

![AI Query Logo](https://via.placeholder.com/150x50?text=AI+Query) <!-- Replace with actual logo if available -->

**Transform natural language into powerful database queries with AI-driven insights and beautiful visualizations.**

[![Docker](https://img.shields.io/badge/Docker-Ready-blue)](https://docker.com)
[![React](https://img.shields.io/badge/React-19.1.1-blue)](https://reactjs.org)
[![Flask](https://img.shields.io/badge/Flask-3.0.0-lightgrey)](https://flask.palletsprojects.com)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

## 🌟 Overview

AI Query (askDB) is a revolutionary full-stack web application that democratizes database interaction by allowing users to query databases using natural language. Powered by Google's Gemini AI, it automatically generates SQL queries, provides intelligent suggestions, and delivers stunning data visualizations - all without requiring deep technical knowledge.

Whether you're a business analyst, data scientist, or developer, AI Query bridges the gap between complex databases and actionable insights.

## ✨ Features

### 🔍 Natural Language Querying
- **AI-Powered SQL Generation**: Ask questions in plain English and get accurate SQL queries instantly
- **Multi-Database Support**: Connect to PostgreSQL, MySQL, MongoDB, and SQLite databases
- **Intelligent Suggestions**: Receive contextual query recommendations based on your database schema and conversation history

### 📊 Interactive Data Visualization
- **Multiple Chart Types**: View data as tables, bar charts, pie charts, or line graphs
- **Auto-Detection**: Automatically suggests the best visualization type for your data
- **Export Capabilities**: Download results as CSV or PNG images
- **Responsive Design**: Beautiful, mobile-friendly visualizations

### 🏗️ Schema Exploration
- **Interactive Schema Browser**: Explore tables, columns, and relationships visually
- **Entity-Relationship Diagrams**: Generate and interact with ER diagrams of your database
- **Real-time Schema Analysis**: Understand your data structure at a glance

### 🐳 Containerized Deployment
- **Docker Support**: Easy deployment with Docker and Docker Compose
- **Development Ready**: Hot-reload development environment
- **Production Optimized**: Lightweight containers for efficient deployment

### 🎨 Modern User Interface
- **Dark/Light Themes**: Choose your preferred visual experience
- **Intuitive Design**: Clean, modern interface inspired by modern data tools
- **Real-time Feedback**: Live status updates and progress indicators

## 🚀 Unique Selling Points

### 🤖 AI-First Approach
Unlike traditional query builders, AI Query leverages cutting-edge AI to understand context, handle complex relationships, and generate optimized queries that traditional tools might miss.

### 🌐 Universal Database Compatibility
Connect to any major database system without changing your workflow. Whether you're working with relational databases or NoSQL, AI Query adapts seamlessly.

### 📈 Visual Intelligence
Go beyond raw data - get automatic insights through intelligent visualizations that highlight trends, patterns, and anomalies in your data.

### 💬 Conversational Analytics
Maintain context across queries with conversation history, allowing for follow-up questions and iterative data exploration.

### 🔒 Privacy-Focused
All processing happens locally or in your controlled environment. Your data stays secure while benefiting from AI capabilities.

## 🛠️ Installation

### Prerequisites
- Docker and Docker Compose
- Git

### Quick Start
1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/ai-query.git
   cd ai-query
   ```

2. **Set up environment variables**
   ```bash
   # Create .env file in Backend directory
   cd Backend
   cp .env.example .env
   # Edit .env with your Google Gemini API key
   ```

3. **Launch with Docker**
   ```bash
   cd ..
   docker-compose up --build
   ```

4. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000

### Manual Installation (Alternative)

#### Backend Setup
```bash
cd Backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
# Set up your .env file with GEMINI_API_KEY
python app.py
```

#### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## 📖 Usage

### Connecting to a Database
1. Launch the application
2. Choose your database type (PostgreSQL, MySQL, MongoDB, or SQLite)
3. Enter connection details:
   - For local databases: host, port, database name, credentials
   - For cloud databases: connection string or detailed credentials
4. Click "Connect Database"

### Querying Your Data
1. Once connected, you'll see suggested queries based on your schema
2. Type natural language questions like:
   - "Show me the top 10 customers by revenue"
   - "What are the sales trends over the last month?"
   - "Find all orders from customers in California"
3. AI Query generates the SQL and executes it automatically
4. View results in table format or switch to visualizations

### Exploring Schema
- Use the Schema Explorer sidebar to browse tables and columns
- Click "View ER Diagram" for a visual representation of relationships
- Expand/collapse tables to see column details and data types

### Working with Visualizations
- Results automatically suggest the best visualization type
- Switch between Table, Bar, Pie, and Line chart views
- Export data as CSV or save charts as PNG

## 🔧 API Documentation

### Core Endpoints

#### Health Check
```http
GET /api/health
```

#### Database Connection
```http
POST /api/db/connect
Content-Type: application/json

{
  "dbType": "postgresql",
  "host": "localhost",
  "port": "5432",
  "database": "mydb",
  "username": "user",
  "password": "pass"
}
```

#### Natural Language Query
```http
POST /api/sql/query
Content-Type: application/json

{
  "nl_query": "Show me all customers from New York",
  "session_id": "your-session-id"
}
```

#### Get Schema
```http
POST /api/db/schema
Content-Type: application/json

{
  "session_id": "your-session-id"
}
```

For complete API documentation, see the [API Reference](docs/api.md).

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend│    │   Flask Backend │    │   AI Service    │
│   (Vite)        │◄──►│   (REST API)    │◄──►│   (Gemini AI)   │
│                 │    │                 │    │                 │
│ - Query UI      │    │ - API Routes    │    │ - Query Gen     │
│ - Visualizations │    │ - DB Connection │    │ - Suggestions   │
│ - Schema Explorer│    │ - Session Mgmt  │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Databases     │
                       │                 │
                       │ PostgreSQL      │
                       │ MySQL          │
                       │ MongoDB        │
                       │ SQLite         │
                       └─────────────────┘
```

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

### Areas for Contribution
- Additional database connectors
- New visualization types
- Enhanced AI prompts
- Performance optimizations
- UI/UX improvements

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Google Gemini AI** for powering intelligent query generation
- **React & Vite** for the modern frontend framework
- **Flask** for the robust backend API
- **Recharts** for beautiful data visualizations
- **Tailwind CSS** for the stunning UI design

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/ai-query/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/ai-query/discussions)
- **Email**: support@aiquery.dev

---

**Made with ❤️ for data enthusiasts everywhere**

Transforming the way the world interacts with databases, one query at a time.
