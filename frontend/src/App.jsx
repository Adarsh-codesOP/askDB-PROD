import { useState, useRef, useEffect } from 'react';
import { Send, Database, Loader, Copy, Sparkles, Server, Lock, User, Key, Globe, CheckCircle2, AlertCircle } from 'lucide-react';

function App() {
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // 'disconnected', 'connecting', 'connected'
  const [dbConfig, setDbConfig] = useState({
    host: 'localhost',
    port: '5432',
    database: '',
    username: '',
    password: '',
    dbType: 'postgresql'
  });
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleConnect = async () => {
    setConnectionStatus('connecting');
    
    try {
      const response = await fetch("http://localhost:5000/api/db/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dbConfig)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to connect to database");
      }

      setSessionId(data.session_id);
      setConnectionStatus('connected');
      
      // Add success message to chat
      setMessages([{
        type: 'system',
        content: `✅ Connected to ${dbConfig.database} successfully! You can now ask questions about your data.`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } catch (err) {
      setConnectionStatus('disconnected');
      alert(err.message);
    }
  };

  const handleDisconnect = () => {
    setConnectionStatus('disconnected');
    setSessionId(null);
    setMessages([]);
  };

  const exampleQueries = [
    "Show all tables in the database",
    "Describe the customers table",
    "Show me all customers",
    "Get total sales for each product",
    "Find orders from last month"
  ];

  const handleSubmit = async (queryText = input) => {
    if (!queryText.trim() || connectionStatus !== 'connected') return;

    const userMessage = {
      type: 'user',
      content: queryText,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/sql/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nl_query: queryText,
          session_id: sessionId 
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch data");
      }

      const assistantMessage = {
        type: 'assistant',
        content: {
          sql: data.sql_query || "",
          data: data.data || [],
          summary: generateSummary(data.data)
        },
        timestamp: new Date().toLocaleTimeString()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      const errorMessage = {
        type: 'error',
        content: err.message || "An error occurred",
        timestamp: new Date().toLocaleTimeString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const generateSummary = (data) => {
    if (!data || data.length === 0) return "No results found";
    return `Found ${data.length} ${data.length === 1 ? 'result' : 'results'}`;
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  const renderTable = (data) => {
    if (!data || data.length === 0) return null;

    const columns = Object.keys(data[0]);

    return (
      <div className="overflow-x-auto rounded-lg border border-gray-700 mt-3">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-800">
              {columns.map((col, idx) => (
                <th key={idx} className="px-4 py-3 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider border-b border-gray-700">
                  {col.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(0, 10).map((row, rowIdx) => (
              <tr key={rowIdx} className={rowIdx % 2 === 0 ? 'bg-gray-900' : 'bg-gray-850'}>
                {columns.map((col, colIdx) => (
                  <td key={colIdx} className="px-4 py-3 text-sm text-gray-300 border-b border-gray-800">
                    {row[col] !== null ? String(row[col]) : '-'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {data.length > 10 && (
          <div className="bg-gray-800 px-4 py-2 text-xs text-gray-400 text-center border-t border-gray-700">
            Showing 10 of {data.length} rows
          </div>
        )}
      </div>
    );
  };

  const renderStats = (data) => {
    if (!data || data.length === 0) return null;

    const columns = Object.keys(data[0]);
    const numericColumns = columns.filter(col => 
      data.some(row => typeof row[col] === 'number')
    );

    return (
      <div className="grid grid-cols-3 gap-3 mt-3">
        <div className="bg-gradient-to-br from-blue-900/50 to-blue-800/50 border border-blue-700/50 p-4 rounded-lg">
          <div className="text-blue-300 text-xs font-medium mb-1">Total Rows</div>
          <div className="text-2xl font-bold text-white">{data.length}</div>
        </div>
        <div className="bg-gradient-to-br from-green-900/50 to-green-800/50 border border-green-700/50 p-4 rounded-lg">
          <div className="text-green-300 text-xs font-medium mb-1">Columns</div>
          <div className="text-2xl font-bold text-white">{columns.length}</div>
        </div>
        <div className="bg-gradient-to-br from-purple-900/50 to-purple-800/50 border border-purple-700/50 p-4 rounded-lg">
          <div className="text-purple-300 text-xs font-medium mb-1">Numeric Fields</div>
          <div className="text-2xl font-bold text-white">{numericColumns.length}</div>
        </div>
      </div>
    );
  };

  // Connection Form
  if (connectionStatus === 'disconnected') {
    return (
      <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Database className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">Connect Your Database</h1>
            <p className="text-gray-400">Enter your database credentials to start querying</p>
          </div>

          <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-xl">
            <div className="space-y-4">
              {/* Database Type */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Database Type</label>
                <select
                  value={dbConfig.dbType}
                  onChange={(e) => setDbConfig({...dbConfig, dbType: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                </select>
              </div>

              {/* Host */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Globe className="w-4 h-4" />
                  Host
                </label>
                <input
                  type="text"
                  value={dbConfig.host}
                  onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                  placeholder="localhost"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Port */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Server className="w-4 h-4" />
                  Port
                </label>
                <input
                  type="text"
                  value={dbConfig.port}
                  onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                  placeholder="5432"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Database Name */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Database className="w-4 h-4" />
                  Database Name
                </label>
                <input
                  type="text"
                  value={dbConfig.database}
                  onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                  placeholder="mydb"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Username */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Username
                </label>
                <input
                  type="text"
                  value={dbConfig.username}
                  onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                  placeholder="postgres"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Password
                </label>
                <input
                  type="password"
                  value={dbConfig.password}
                  onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={handleConnect}
                disabled={!dbConfig.database || !dbConfig.username}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-lg font-medium transition-all text-white shadow-lg flex items-center justify-center gap-2"
              >
                <Database className="w-5 h-5" />
                Connect Database
              </button>
            </div>

            <div className="mt-4 p-3 bg-blue-900/20 border border-blue-700/50 rounded-lg">
              <p className="text-xs text-blue-300">
                🔒 Your credentials are only used to establish a connection and are not stored permanently.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Connecting state
  if (connectionStatus === 'connecting') {
    return (
      <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-xl text-white">Connecting to database...</p>
          <p className="text-sm text-gray-400 mt-2">Please wait</p>
        </div>
      </div>
    );
  }

  // Chat Interface (Connected)
  return (
    <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur-sm border-b border-gray-700 shadow-lg">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Database className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">AI Query Assistant</h1>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <p className="text-sm text-gray-400">Connected to {dbConfig.database}</p>
                </div>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium transition-colors text-white"
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Start Querying Your Data</h2>
              <p className="text-gray-400 mb-6 max-w-md">
                Ask questions about your database in natural language
              </p>
              <div className="flex flex-wrap gap-2 justify-center max-w-2xl">
                {exampleQueries.map((query, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSubmit(query)}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm text-gray-300 transition-all hover:border-blue-500"
                  >
                    {query}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((message, idx) => (
                <div key={idx} className="mb-6">
                  {message.type === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-3xl">
                        <div className="flex items-center gap-2 mb-1 justify-end">
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                          <span className="text-xs font-medium text-gray-400">You</span>
                        </div>
                        <div className="bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm">
                          <p className="text-sm">{message.content}</p>
                        </div>
                      </div>
                    </div>
                  ) : message.type === 'system' ? (
                    <div className="flex justify-center mb-4">
                      <div className="bg-green-900/30 border border-green-700/50 px-4 py-2 rounded-full">
                        <p className="text-sm text-green-300">{message.content}</p>
                      </div>
                    </div>
                  ) : message.type === 'error' ? (
                    <div className="flex justify-start">
                      <div className="max-w-3xl">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-6 h-6 bg-red-600 rounded-full flex items-center justify-center">
                            <AlertCircle className="w-4 h-4 text-white" />
                          </div>
                          <span className="text-xs font-medium text-gray-400">Assistant</span>
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                        </div>
                        <div className="bg-red-900/30 border border-red-700 text-red-200 px-4 py-3 rounded-2xl rounded-tl-sm">
                          <p className="text-sm">❌ {message.content}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start">
                      <div className="max-w-4xl w-full">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                            <Database className="w-4 h-4 text-white" />
                          </div>
                          <span className="text-xs font-medium text-gray-400">Assistant</span>
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                        </div>
                        <div className="bg-gray-800 border border-gray-700 text-white px-4 py-3 rounded-2xl rounded-tl-sm">
                          <p className="text-sm text-gray-300 mb-3">
                            ✨ {message.content.summary}
                          </p>

                          {message.content.sql && (
                            <div className="mb-3">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-gray-400">Generated SQL</span>
                                <button
                                  onClick={() => copyToClipboard(message.content.sql)}
                                  className="text-xs text-gray-400 hover:text-gray-300 flex items-center gap-1"
                                >
                                  <Copy className="w-3 h-3" />
                                  Copy
                                </button>
                              </div>
                              <pre className="bg-gray-900 border border-gray-700 p-3 rounded-lg overflow-x-auto text-xs text-green-400 font-mono">
                                {message.content.sql}
                              </pre>
                            </div>
                          )}

                          {renderStats(message.content.data)}
                          {renderTable(message.content.data)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex justify-start mb-6">
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                        <Database className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-xs font-medium text-gray-400">Assistant</span>
                    </div>
                    <div className="bg-gray-800 border border-gray-700 px-4 py-3 rounded-2xl rounded-tl-sm">
                      <div className="flex items-center gap-2">
                        <Loader className="w-4 h-4 text-blue-400 animate-spin" />
                        <span className="text-sm text-gray-400">Processing your query...</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-700 bg-gray-800/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask a question about your data..."
              disabled={loading}
              className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
            />
            <button
              onClick={() => handleSubmit()}
              disabled={loading || !input.trim()}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-xl font-medium transition-all flex items-center gap-2 text-white shadow-lg"
            >
              <Send className="w-5 h-5" />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;