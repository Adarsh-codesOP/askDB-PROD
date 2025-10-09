import { useState, useRef, useEffect } from 'react';
import { Send, Database, Loader, Copy, Sparkles, Server, Lock, User, Globe, CheckCircle2, AlertCircle, Cloud, HardDrive, BarChart3, PieChart, LineChart, TrendingUp, X, MessageSquarePlus, Lightbulb, ChevronDown, ChevronRight, Table2, Columns, Menu, Layers } from 'lucide-react';
import { BarChart, Bar, PieChart as RePieChart, Pie, LineChart as ReLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';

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
  const [schemaInfo, setSchemaInfo] = useState(null);
  const [activeVisualization, setActiveVisualization] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedTables, setExpandedTables] = useState({});
  const messagesEndRef = useRef(null);

  const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#84cc16'];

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

  const toggleTable = (tableName) => {
    setExpandedTables(prev => ({
      ...prev,
      [tableName]: !prev[tableName]
    }));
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
      
      // Fetch full schema details
      const schemaResponse = await fetch("http://localhost:5000/api/db/schema", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: data.session_id })
      });
      
      if (schemaResponse.ok) {
        const schemaData = await schemaResponse.json();
        setSchemaInfo(schemaData.schema);
        // Expand first table by default
        if (data.tables.length > 0) {
          setExpandedTables({ [data.tables[0]]: true });
        }
      }
      
      setSuggestions(data.suggestions || []);
      
      setMessages([{
        type: 'system',
        content: `✅ Successfully connected to ${dbConfig.database}! Found ${data.tables.length} ${data.db_type === 'mongodb' ? 'collections' : 'tables'}.`,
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
    setSchemaInfo(null);
    setActiveVisualization(null);
    setSuggestions([]);
    setExpandedTables({});
  };

  const handleNewChat = async () => {
    if (!sessionId) return;
    
    try {
      const response = await fetch("http://localhost:5000/api/chat/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId })
      });

      const data = await response.json();

      if (response.ok) {
        setMessages([{
          type: 'system',
          content: `🔄 Started new conversation. Previous context cleared.`,
          timestamp: new Date().toLocaleTimeString()
        }]);
        setActiveVisualization(null);
        setSuggestions(data.suggestions || []);
      }
    } catch (err) {
      console.error("Failed to start new chat:", err);
    }
  };

  const detectVisualizationType = (query, data) => {
    const lowerQuery = query.toLowerCase();
    
    if (!data || data.length === 0) return 'table';
    
    if (lowerQuery.includes('pie chart') || lowerQuery.includes('distribution')) {
      return 'pie';
    }
    if (lowerQuery.includes('line chart') || lowerQuery.includes('trend') || lowerQuery.includes('over time')) {
      return 'line';
    }
    if (lowerQuery.includes('bar chart') || lowerQuery.includes('compare') || lowerQuery.includes('comparison')) {
      return 'bar';
    }
    
    const columns = Object.keys(data[0]);
    const numericColumns = columns.filter(col => 
      data.every(row => typeof row[col] === 'number')
    );
    
    if (columns.length === 2 && numericColumns.length === 1) {
      if (data.length <= 10) return 'pie';
      return 'bar';
    }
    
    return 'table';
  };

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
    setActiveVisualization(null);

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

      const vizType = detectVisualizationType(queryText, data.data);

      const assistantMessage = {
        type: 'assistant',
        content: {
          query: data.query || "",
          data: data.data || [],
          summary: generateSummary(data.data),
          dbType: data.db_type,
          visualizationType: vizType
        },
        timestamp: new Date().toLocaleTimeString()
      };

      setMessages(prev => [...prev, assistantMessage]);
      setSuggestions(data.suggestions || []);
      
      if (data.data && data.data.length > 0) {
        setActiveVisualization({
          type: vizType,
          data: data.data,
          query: queryText
        });
      }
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

  const handleSuggestionClick = (suggestion) => {
    setInput(suggestion);
    handleSubmit(suggestion);
  };

  const getTypeIcon = (type) => {
    const typeStr = String(type).toLowerCase();
    if (typeStr.includes('int') || typeStr.includes('number') || typeStr.includes('decimal') || typeStr.includes('float')) {
      return '🔢';
    }
    if (typeStr.includes('char') || typeStr.includes('text') || typeStr.includes('string') || typeStr.includes('str')) {
      return '📝';
    }
    if (typeStr.includes('date') || typeStr.includes('time')) {
      return '📅';
    }
    if (typeStr.includes('bool')) {
      return '✓';
    }
    return '•';
  };

  const renderSchemaExplorer = () => {
    if (!schemaInfo) return null;

    const isMongoDb = dbInfo?.type === 'mongodb';
    const entityName = isMongoDb ? 'Collections' : 'Tables';

    return (
      <div className={`${sidebarOpen ? 'w-80' : 'w-0'} transition-all duration-300 bg-gray-900/80 backdrop-blur-sm border-r border-gray-700 overflow-hidden flex flex-col`}>
        {sidebarOpen && (
          <>
            {/* Schema Header */}
            <div className="px-4 py-4 border-b border-gray-700">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-blue-400" />
                  <h2 className="text-sm font-bold text-white">Schema Explorer</h2>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4 text-gray-400" />
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Database className="w-4 h-4" />
                <span>{dbInfo?.name}</span>
                <span className="px-2 py-0.5 bg-gray-800 rounded text-xs">{dbInfo?.type}</span>
              </div>
              <div className="mt-2 text-xs text-gray-500">
                {schemaInfo.tables?.length || 0} {entityName.toLowerCase()}
              </div>
            </div>

            {/* Schema Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {schemaInfo.tables?.map((table) => (
                <div key={table} className="bg-gray-800/50 border border-gray-700 rounded-lg overflow-hidden">
                  {/* Table Header */}
                  <button
                    onClick={() => toggleTable(table)}
                    className="w-full px-3 py-2.5 flex items-center justify-between hover:bg-gray-700/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {expandedTables[table] ? (
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      )}
                      <Table2 className="w-4 h-4 text-purple-400" />
                      <span className="text-sm font-medium text-white">{table}</span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {schemaInfo.columns?.[table]?.length || 0} {isMongoDb ? 'fields' : 'columns'}
                    </span>
                  </button>

                  {/* Columns */}
                  {expandedTables[table] && schemaInfo.columns?.[table] && (
                    <div className="px-3 pb-2 space-y-1">
                      {schemaInfo.columns[table].map((col, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-700/30 transition-colors"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-xs">{getTypeIcon(col.type)}</span>
                            <span className="text-xs text-gray-300 truncate">{col.name}</span>
                          </div>
                          <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                            {String(col.type).length > 15 
                              ? String(col.type).substring(0, 15) + '...' 
                              : col.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Schema Actions */}
            <div className="px-4 py-3 border-t border-gray-700 space-y-2">
              <button
                onClick={() => {
                  const allExpanded = {};
                  schemaInfo.tables?.forEach(table => {
                    allExpanded[table] = true;
                  });
                  setExpandedTables(allExpanded);
                }}
                className="w-full px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-xs font-medium text-gray-300 transition-colors"
              >
                Expand All
              </button>
              <button
                onClick={() => setExpandedTables({})}
                className="w-full px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-xs font-medium text-gray-300 transition-colors"
              >
                Collapse All
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderVisualization = () => {
    if (!activeVisualization || !activeVisualization.data.length) return null;

    const { type, data } = activeVisualization;
    const columns = Object.keys(data[0]);
    
    const valueCol = columns.find(col => data.every(row => typeof row[col] === 'number'));
    const labelCol = columns.find(col => col !== valueCol);

    const chartData = data.map(row => ({
      name: row[labelCol] || 'Unknown',
      value: row[valueCol] || 0
    }));

    return (
      <div className="h-full flex flex-col bg-gray-800/50 backdrop-blur-sm border-l border-gray-700">
        <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {type === 'pie' && <PieChart className="w-5 h-5 text-purple-400" />}
            {type === 'bar' && <BarChart3 className="w-5 h-5 text-blue-400" />}
            {type === 'line' && <LineChart className="w-5 h-5 text-green-400" />}
            {type === 'table' && <Database className="w-5 h-5 text-gray-400" />}
            <div>
              <h3 className="text-sm font-semibold text-white capitalize">{type} Visualization</h3>
              <p className="text-xs text-gray-400">{data.length} data points</p>
            </div>
          </div>
          <button
            onClick={() => setActiveVisualization(null)}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        <div className="flex-1 p-6 overflow-auto">
          {type === 'pie' && (
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </RePieChart>
            </ResponsiveContainer>
          )}

          {type === 'bar' && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }} />
                <Legend />
                <Bar dataKey="value" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          )}

          {type === 'line' && (
            <ResponsiveContainer width="100%" height="100%">
              <ReLineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }} />
                <Legend />
                <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} />
              </ReLineChart>
            </ResponsiveContainer>
          )}

          {type === 'table' && (
            <div className="overflow-auto h-full">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-800">
                    {columns.map((col, idx) => (
                      <th key={idx} className="px-4 py-3 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider border-b border-gray-700 sticky top-0 bg-gray-800">
                        {col.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.map((row, rowIdx) => (
                    <tr key={rowIdx} className={`${rowIdx % 2 === 0 ? 'bg-gray-900/50' : 'bg-gray-850/50'} hover:bg-gray-700/50 transition-colors`}>
                      {columns.map((col, colIdx) => (
                        <td key={colIdx} className="px-4 py-3 text-sm text-gray-300 border-b border-gray-800">
                          {row[col] !== null && row[col] !== undefined ? String(row[col]) : '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="bg-gray-900/50 border border-gray-700 p-4 rounded-lg">
              <div className="text-xs text-gray-400 mb-1">Total Records</div>
              <div className="text-2xl font-bold text-white">{data.length}</div>
            </div>
            <div className="bg-gray-900/50 border border-gray-700 p-4 rounded-lg">
              <div className="text-xs text-gray-400 mb-1">Fields</div>
              <div className="text-2xl font-bold text-white">{columns.length}</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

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
            <p className="text-gray-400 text-lg">Start querying with AI-powered insights</p>
          </div>

          <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-3xl p-8 shadow-2xl">
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-3">Database Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'postgresql', label: 'PostgreSQL' },
                    { value: 'mysql', label: 'MySQL' },
                    { value: 'mongodb', label: 'MongoDB' },
                    { value: 'sqlite', label: 'SQLite' }
                  ].map(({ value, label }) => (
                    <button
                      key={value}
                      onClick={() => handleDbTypeChange(value)}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        dbConfig.dbType === value
                          ? 'border-blue-500 bg-blue-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <span className={`font-medium ${dbConfig.dbType === value ? 'text-white' : 'text-gray-400'}`}>
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {dbConfig.dbType !== 'sqlite' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-3">Connection Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: false, connectionString: ''})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        !dbConfig.isCloud
                          ? 'border-blue-500 bg-blue-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <HardDrive className="w-5 h-5" />
                      <span className={`font-medium ${!dbConfig.isCloud ? 'text-white' : 'text-gray-400'}`}>
                        Localhost
                      </span>
                    </button>
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: true, host: '', port: ''})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        dbConfig.isCloud
                          ? 'border-purple-500 bg-purple-500/20'
                          : 'border-gray-700 bg-gray-900/50 hover:border-gray-600'
                      }`}
                    >
                      <Cloud className="w-5 h-5" />
                      <span className={`font-medium ${dbConfig.isCloud ? 'text-white' : 'text-gray-400'}`}>
                        Cloud
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {dbConfig.isCloud && dbConfig.dbType === 'mongodb' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-2">
                    Connection String
                    <span className="text-xs text-gray-500 ml-2">(MongoDB Atlas, etc.)</span>
                  </label>
                  <input
                    type="text"
                    value={dbConfig.connectionString}
                    onChange={(e) => setDbConfig({...dbConfig, connectionString: e.target.value})}
                    placeholder="mongodb+srv://username:password@cluster.mongodb.net/database"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              )}

              {!dbConfig.isCloud && dbConfig.dbType !== 'sqlite' && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold text-gray-300 mb-2">Host</label>
                      <input
                        type="text"
                        value={dbConfig.host}
                        onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                        placeholder="localhost"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2">Port</label>
                      <input
                        type="text"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                        placeholder={getDefaultPort(dbConfig.dbType)}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Database Name</label>
                    <input
                      type="text"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                      placeholder="mydb"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Username</label>
                    <input
                      type="text"
                      value={dbConfig.username}
                      onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                      placeholder="postgres"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Password</label>
                    <input
                      type="password"
                      value={dbConfig.password}
                      onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </>
              )}

              {dbConfig.isCloud && dbConfig.dbType !== 'mongodb' && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold text-gray-300 mb-2">Host</label>
                      <input
                        type="text"
                        value={dbConfig.host}
                        onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                        placeholder="your-db.cloud.provider.com"
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2">Port</label>
                      <input
                        type="text"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                        placeholder={getDefaultPort(dbConfig.dbType)}
                        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Database Name</label>
                    <input
                      type="text"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                      placeholder="mydb"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Username</label>
                    <input
                      type="text"
                      value={dbConfig.username}
                      onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                      placeholder="admin"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-2">Password</label>
                    <input
                      type="password"
                      value={dbConfig.password}
                      onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </>
              )}

              {dbConfig.dbType === 'sqlite' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-2">Database File Path</label>
                  <input
                    type="text"
                    value={dbConfig.database}
                    onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                    placeholder="/path/to/database.db"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <button
                onClick={handleConnect}
                disabled={
                  (dbConfig.dbType === 'sqlite' && !dbConfig.database) ||
                  (dbConfig.dbType === 'mongodb' && dbConfig.isCloud && !dbConfig.connectionString) ||
                  (dbConfig.dbType !== 'sqlite' && !dbConfig.isCloud && (!dbConfig.database || !dbConfig.username)) ||
                  (dbConfig.dbType !== 'sqlite' && dbConfig.isCloud && dbConfig.dbType !== 'mongodb' && (!dbConfig.host || !dbConfig.database || !dbConfig.username))
                }
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-xl font-semibold text-white shadow-lg transition-all"
              >
                Connect Database
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (connectionStatus === 'connecting') {
    return (
      <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-xl text-white">Connecting to database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur-xl border-b border-gray-700 shadow-2xl z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {!sidebarOpen && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <Menu className="w-5 h-5 text-gray-400" />
                </button>
              )}
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Database className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white flex items-center gap-2">
                  AI Database Assistant
                </h1>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <p className="text-xs text-gray-400">
                      {dbInfo?.name} ({dbInfo?.type})
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleNewChat}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-semibold text-white flex items-center gap-2 transition-colors"
              >
                <MessageSquarePlus className="w-4 h-4" />
                New Chat
              </button>
              <button
                onClick={handleDisconnect}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold text-white transition-colors"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Schema Explorer Sidebar */}
        {renderSchemaExplorer()}

        {/* Chat Area */}
        <div className={`${activeVisualization ? 'w-1/2' : 'flex-1'} flex flex-col transition-all duration-300`}>
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-6 py-6">
              {messages.length === 0 || (messages.length === 1 && messages[0].type === 'system') ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <Sparkles className="w-16 h-16 text-blue-400 mb-4" />
                  <h2 className="text-2xl font-bold text-white mb-2">Start Querying</h2>
                  <p className="text-gray-400 mb-6">Ask questions and see visualizations</p>
                  
                  {suggestions.length > 0 && (
                    <div className="w-full max-w-2xl mt-8">
                      <div className="flex items-center gap-2 mb-4">
                        <Lightbulb className="w-5 h-5 text-yellow-400" />
                        <h3 className="text-sm font-semibold text-gray-300">Suggested Queries</h3>
                      </div>
                      <div className="grid gap-3">
                        {suggestions.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="w-full p-4 bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 hover:border-blue-500 rounded-xl text-left transition-all group"
                          >
                            <p className="text-sm text-gray-300 group-hover:text-white transition-colors">
                              {suggestion}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {messages.map((message, idx) => (
                    <div key={idx} className="mb-4">
                      {message.type === 'user' ? (
                        <div className="flex justify-end">
                          <div className="bg-blue-600 text-white px-4 py-2 rounded-2xl rounded-tr-sm max-w-xl">
                            <p className="text-sm">{message.content}</p>
                          </div>
                        </div>
                      ) : message.type === 'system' ? (
                        <div className="flex justify-center">
                          <div className="bg-green-900/30 border border-green-700/50 px-4 py-2 rounded-full">
                            <p className="text-xs text-green-300">{message.content}</p>
                          </div>
                        </div>
                      ) : message.type === 'error' ? (
                        <div className="flex justify-start">
                          <div className="bg-red-900/30 border border-red-700 px-4 py-2 rounded-2xl rounded-tl-sm max-w-xl">
                            <p className="text-sm text-red-200">{message.content}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-start">
                          <div className="bg-gray-800 border border-gray-700 px-4 py-3 rounded-2xl rounded-tl-sm max-w-2xl">
                            <p className="text-sm text-gray-300 mb-2">{message.content.summary}</p>
                            {message.content.query && (
                              <div className="mt-2">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs text-gray-400">Query</span>
                                  <button
                                    onClick={() => copyToClipboard(message.content.query)}
                                    className="text-xs text-gray-400 hover:text-gray-300"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                                <pre className="bg-gray-900 p-2 rounded text-xs text-green-400 overflow-x-auto">
                                  {message.content.query}
                                </pre>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {loading && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <Loader className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Processing...</span>
                    </div>
                  )}
                  
                  {!loading && suggestions.length > 0 && messages.length > 1 && (
                    <div className="mt-6 p-4 bg-gray-800/30 border border-gray-700 rounded-xl">
                      <div className="flex items-center gap-2 mb-3">
                        <Lightbulb className="w-4 h-4 text-yellow-400" />
                        <h3 className="text-xs font-semibold text-gray-300">What to ask next?</h3>
                      </div>
                      <div className="grid gap-2">
                        {suggestions.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="w-full p-3 bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 hover:border-blue-500 rounded-lg text-left transition-all group"
                          >
                            <p className="text-xs text-gray-400 group-hover:text-gray-300 transition-colors">
                              {suggestion}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>
          </div>

          {/* Input */}
          <div className="border-t border-gray-700 bg-gray-800/80 p-4">
            <div className="max-w-4xl mx-auto flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about your data or request a chart..."
                disabled={loading}
                className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={() => handleSubmit()}
                disabled={loading || !input.trim()}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 rounded-xl font-medium text-white transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Visualization Panel */}
        {activeVisualization && (
          <div className="w-1/2">
            {renderVisualization()}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;