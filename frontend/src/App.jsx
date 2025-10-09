import { useState, useRef, useEffect } from 'react';
import { Send, Database, Loader, Copy, Sparkles, Server, Lock, User, Key, Globe, CheckCircle2, AlertCircle, Cloud, HardDrive, BarChart3 } from 'lucide-react';

function App() {
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [dbConfig, setDbConfig] = useState({
    host: 'localhost',
    port: '5432',
    database: '',
    username: '',
    password: '',
    dbType: 'postgresql',
    connectionString: '',
    isCloud: false
  });
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [dbInfo, setDbInfo] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getDefaultPort = (type) => {
    const ports = {
      postgresql: '5432',
      mysql: '3306',
      mongodb: '27017',
      sqlite: ''
    };
    return ports[type] || '5432';
  };

  const handleDbTypeChange = (type) => {
    setDbConfig({
      ...dbConfig,
      dbType: type,
      port: getDefaultPort(type),
      isCloud: false,
      connectionString: ''
    });
  };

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
      setDbInfo({
        name: dbConfig.database,
        type: data.db_type,
        tables: data.tables
      });
      
      setMessages([{
        type: 'system',
        content: `✅ Successfully connected to ${dbConfig.database}! Found ${data.tables.length} ${data.db_type === 'mongodb' ? 'collections' : 'tables'}. You can now ask questions about your data.`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } catch (err) {
      setConnectionStatus('disconnected');
      alert(err.message);
    }
  };

  const handleDisconnect = () => {
    if (sessionId) {
      fetch("http://localhost:5000/api/db/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId })
      });
    }
    setConnectionStatus('disconnected');
    setSessionId(null);
    setMessages([]);
    setDbInfo(null);
  };

  const exampleQueries = [
    "Show all tables/collections",
    "Describe the structure",
    "Show me recent records",
    "Count total records",
    "Find top 10 entries"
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
          query: data.query || "",
          data: data.data || [],
          summary: generateSummary(data.data),
          dbType: data.db_type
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
      <div className="overflow-x-auto rounded-lg border border-gray-700 mt-3 shadow-lg">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gradient-to-r from-gray-800 to-gray-750">
              {columns.map((col, idx) => (
                <th key={idx} className="px-4 py-3 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider border-b border-gray-700">
                  {col.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(0, 10).map((row, rowIdx) => (
              <tr key={rowIdx} className={`${rowIdx % 2 === 0 ? 'bg-gray-900' : 'bg-gray-850'} hover:bg-gray-800 transition-colors`}>
                {columns.map((col, colIdx) => (
                  <td key={colIdx} className="px-4 py-3 text-sm text-gray-300 border-b border-gray-800">
                    {row[col] !== null && row[col] !== undefined ? String(row[col]) : '-'}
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
        <div className="bg-gradient-to-br from-blue-900/50 to-blue-800/50 border border-blue-700/50 p-4 rounded-lg hover:scale-105 transition-transform">
          <div className="text-blue-300 text-xs font-medium mb-1">Total Rows</div>
          <div className="text-2xl font-bold text-white">{data.length}</div>
        </div>
        <div className="bg-gradient-to-br from-green-900/50 to-green-800/50 border border-green-700/50 p-4 rounded-lg hover:scale-105 transition-transform">
          <div className="text-green-300 text-xs font-medium mb-1">Columns</div>
          <div className="text-2xl font-bold text-white">{columns.length}</div>
        </div>
        <div className="bg-gradient-to-br from-purple-900/50 to-purple-800/50 border border-purple-700/50 p-4 rounded-lg hover:scale-105 transition-transform">
          <div className="text-purple-300 text-xs font-medium mb-1">Numeric Fields</div>
          <div className="text-2xl font-bold text-white">{numericColumns.length}</div>
        </div>
      </div>
    );
  };

  // Connection Form
  if (connectionStatus === 'disconnected') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl animate-pulse">
              <Database className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-white mb-3 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Connect Your Database
            </h1>
            <p className="text-gray-400 text-lg">Enter your database credentials to start querying with AI</p>
          </div>

          <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-3xl p-8 shadow-2xl">
            <div className="space-y-5">
              {/* Database Type */}
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-3">Database Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'postgresql', label: 'PostgreSQL', icon: Database },
                    { value: 'mysql', label: 'MySQL', icon: Database },
                    { value: 'mongodb', label: 'MongoDB', icon: Database },
                    { value: 'sqlite', label: 'SQLite', icon: HardDrive }
                  ].map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      onClick={() => handleDbTypeChange(value)}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${
                        dbConfig.dbType === value
                          ? 'border-blue-500 bg-blue-500/20 shadow-lg shadow-blue-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${dbConfig.dbType === value ? 'text-blue-400' : 'text-gray-400'}`} />
                      <span className={`font-medium ${dbConfig.dbType === value ? 'text-white' : 'text-gray-400'}`}>
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* MongoDB Cloud/Local Toggle */}
              {dbConfig.dbType === 'mongodb' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-3">Connection Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: false, connectionString: ''})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${
                        !dbConfig.isCloud
                          ? 'border-green-500 bg-green-500/20 shadow-lg shadow-green-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <HardDrive className={`w-5 h-5 ${!dbConfig.isCloud ? 'text-green-400' : 'text-gray-400'}`} />
                      <span className={`font-medium ${!dbConfig.isCloud ? 'text-white' : 'text-gray-400'}`}>
                        Local
                      </span>
                    </button>
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: true})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${
                        dbConfig.isCloud
                          ? 'border-purple-500 bg-purple-500/20 shadow-lg shadow-purple-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <Cloud className={`w-5 h-5 ${dbConfig.isCloud ? 'text-purple-400' : 'text-gray-400'}`} />
                      <span className={`font-medium ${dbConfig.isCloud ? 'text-white' : 'text-gray-400'}`}>
                        Cloud (Atlas)
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* MongoDB Connection String (Cloud) */}
              {dbConfig.dbType === 'mongodb' && dbConfig.isCloud ? (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-purple-400" />
                      Connection String
                    </label>
                    <input
                      type="text"
                      value={dbConfig.connectionString}
                      onChange={(e) => setDbConfig({...dbConfig, connectionString: e.target.value})}
                      placeholder="mongodb+srv://username:password@cluster.mongodb.net/database"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                    />
                    <p className="text-xs text-gray-400 mt-2">
                      Get your connection string from MongoDB Atlas dashboard
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                      <Database className="w-4 h-4" />
                      Database Name
                    </label>
                    <input
                      type="text"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                      placeholder="mydb"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* Host and Port */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Host
                      </label>
                      <input
                        type="text"
                        value={dbConfig.host}
                        onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                        placeholder="localhost"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                        <Server className="w-4 h-4" />
                        Port
                      </label>
                      <input
                        type="text"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                        placeholder={getDefaultPort(dbConfig.dbType)}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  {/* Database Name */}
                  {dbConfig.dbType !== 'sqlite' && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                        <Database className="w-4 h-4" />
                        Database Name
                      </label>
                      <input
                        type="text"
                        value={dbConfig.database}
                        onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                        placeholder="mydb"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  )}

                  {dbConfig.dbType === 'sqlite' && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                        <Database className="w-4 h-4" />
                        Database File Path
                      </label>
                      <input
                        type="text"
                        value={dbConfig.database}
                        onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                        placeholder="/path/to/database.db"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  )}

                  {/* Username and Password */}
                  {dbConfig.dbType !== 'sqlite' && (
                    <>
                      <div>
                        <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                          <User className="w-4 h-4" />
                          Username
                        </label>
                        <input
                          type="text"
                          value={dbConfig.username}
                          onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                          placeholder={dbConfig.dbType === 'postgresql' ? 'postgres' : 'root'}
                          className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                          <Lock className="w-4 h-4" />
                          Password
                        </label>
                        <input
                          type="password"
                          value={dbConfig.password}
                          onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                          placeholder="••••••••"
                          className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                        />
                      </div>
                    </>
                  )}
                </>
              )}

              <button
                onClick={handleConnect}
                disabled={
                  (dbConfig.dbType === 'mongodb' && dbConfig.isCloud && !dbConfig.connectionString) ||
                  (dbConfig.dbType !== 'mongodb' && dbConfig.dbType !== 'sqlite' && (!dbConfig.database || !dbConfig.username)) ||
                  (dbConfig.dbType === 'sqlite' && !dbConfig.database)
                }
                className="w-full py-4 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-xl font-semibold transition-all text-white shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 text-lg"
              >
                <Database className="w-6 h-6" />
                Connect Database
              </button>
            </div>

            <div className="mt-6 p-4 bg-blue-900/20 border border-blue-700/50 rounded-xl backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-blue-300">
                  Your credentials are encrypted and only used to establish a secure connection. They are never stored permanently.
                </p>
              </div>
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
          <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Loader className="w-10 h-10 text-white animate-spin" />
          </div>
          <p className="text-2xl text-white font-semibold mb-2">Connecting to database...</p>
          <p className="text-sm text-gray-400">Please wait while we establish the connection</p>
        </div>
      </div>
    );
  }

  // Chat Interface (Connected)
  return (
    <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur-xl border-b border-gray-700 shadow-2xl">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
                <Database className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                  AI Database Assistant
                  <Sparkles className="w-5 h-5 text-yellow-400" />
                </h1>
                <div className="flex items-center gap-3 mt-1">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <p className="text-sm text-gray-400">
                      {dbInfo?.name} ({dbInfo?.type})
                    </p>
                  </div>
                  {dbInfo && (
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <BarChart3 className="w-3 h-3" />
                      {dbInfo.tables.length} {dbInfo.type === 'mongodb' ? 'collections' : 'tables'}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 rounded-xl text-sm font-semibold transition-all text-white shadow-lg"
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-3xl flex items-center justify-center mb-6 shadow-2xl animate-bounce">
                <Sparkles className="w-12 h-12 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-white mb-3">Start Querying Your Data</h2>
              <p className="text-gray-400 mb-8 max-w-md text-lg">
                Ask questions about your database in natural language and get instant insights
              </p>
              <div className="flex flex-wrap gap-3 justify-center max-w-3xl">
                {exampleQueries.map((query, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSubmit(query)}
                    className="px-5 py-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl text-sm text-gray-300 transition-all hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/20 hover:scale-105"
                  >
                    {query}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((message, idx) => (
                <div key={idx} className="mb-6 animate-fadeIn">
                  {message.type === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-3xl">
                        <div className="flex items-center gap-2 mb-1 justify-end">
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                          <span className="text-xs font-medium text-gray-400">You</span>
                        </div>
                        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-5 py-3 rounded-2xl rounded-tr-sm shadow-lg">
                          <p className="text-sm">{message.content}</p>
                        </div>
                      </div>
                    </div>
                  ) : message.type === 'system' ? (
                    <div className="flex justify-center mb-4">
                      <div className="bg-green-900/30 border border-green-700/50 px-5 py-3 rounded-full backdrop-blur-sm">
                        <p className="text-sm text-green-300 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          {message.content}
                        </p>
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
                        <div className="bg-red-900/30 border border-red-700 text-red-200 px-5 py-3 rounded-2xl rounded-tl-sm backdrop-blur-sm">
                          <p className="text-sm flex items-center gap-2">
                            <AlertCircle className="w-4 h-4" />
                            {message.content}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start">
                      <div className="max-w-5xl w-full">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-white" />
                          </div>
                          <span className="text-xs font-medium text-gray-400">AI Assistant</span>
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                        </div>
                        <div className="bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-white px-5 py-4 rounded-2xl rounded-tl-sm shadow-xl">
                          <p className="text-sm text-gray-300 mb-4 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-green-400" />
                            {message.content.summary}
                          </p>

                          {message.content.query && (
                            <div className="mb-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-semibold text-gray-400 flex items-center gap-1">
                                  <Database className="w-3 h-3" />
                                  Generated {message.content.dbType === 'mongodb' ? 'MongoDB' : 'SQL'} Query
                                </span>
                                <button
                                  onClick={() => copyToClipboard(message.content.query)}
                                  className="text-xs text-gray-400 hover:text-gray-300 flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-700 transition-all"
                                >
                                  <Copy className="w-3 h-3" />
                                  Copy
                                </button>
                              </div>
                              <pre className="bg-gray-900 border border-gray-700 p-4 rounded-lg overflow-x-auto text-xs text-green-400 font-mono shadow-inner">
                                {message.content.query}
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
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-xs font-medium text-gray-400">AI Assistant</span>
                    </div>
                    <div className="bg-gray-800/80 backdrop-blur-sm border border-gray-700 px-5 py-4 rounded-2xl rounded-tl-sm">
                      <div className="flex items-center gap-3">
                        <Loader className="w-5 h-5 text-blue-400 animate-spin" />
                        <span className="text-sm text-gray-400">Analyzing your query and fetching results...</span>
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
      <div className="border-t border-gray-700 bg-gray-800/80 backdrop-blur-xl shadow-2xl">
        <div className="max-w-6xl mx-auto px-6 py-5">
          <div className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask a question about your data..."
              disabled={loading}
              className="flex-1 px-5 py-4 bg-gray-900 border border-gray-700 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition-all text-base"
            />
            <button
              onClick={() => handleSubmit()}
              disabled={loading || !input.trim()}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-2xl font-semibold transition-all flex items-center gap-2 text-white shadow-lg shadow-blue-500/25 hover:scale-105"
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