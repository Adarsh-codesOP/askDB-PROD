import { useState, useRef, useEffect } from 'react';
import { Send, Database, Loader, Copy, Sparkles, Server, Lock, User, Globe, CheckCircle2, AlertCircle, Cloud, HardDrive, BarChart3, PieChart, LineChart, TrendingUp, X, MessageSquare, LightbulbIcon } from 'lucide-react';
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
  const [activeVisualization, setActiveVisualization] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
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
        content: `✅ Successfully connected to ${dbConfig.database}! Found ${data.tables.length} ${data.db_type === 'mongodb' ? 'collections' : 'tables'}.`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } catch (err) {
      setConnectionStatus('disconnected');
      alert(err.message);
    }
  };

  const fetchSuggestions = async () => {
    if (!sessionId) return;
    
    try {
      const response = await fetch("http://localhost:5000/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId })
      });

      const data = await response.json();
      if (response.ok && data.suggestions) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      console.error("Failed to fetch suggestions:", err);
    }
  };

  // Fetch suggestions after connection and after each query
  useEffect(() => {
    if (connectionStatus === 'connected') {
      fetchSuggestions();
    }
  }, [connectionStatus, messages]);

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
    setActiveVisualization(null);
    setSuggestions([]);
  };

  const detectVisualizationType = (query, data) => {
    const lowerQuery = query.toLowerCase();
    
    if (!data || data.length === 0) return 'table';
    
    // Check for chart keywords
    if (lowerQuery.includes('pie chart') || lowerQuery.includes('distribution')) {
      return 'pie';
    }
    if (lowerQuery.includes('line chart') || lowerQuery.includes('trend') || lowerQuery.includes('over time')) {
      return 'line';
    }
    if (lowerQuery.includes('bar chart') || lowerQuery.includes('compare') || lowerQuery.includes('comparison')) {
      return 'bar';
    }
    
    // Auto-detect based on data structure
    const columns = Object.keys(data[0]);
    const numericColumns = columns.filter(col => 
      data.every(row => typeof row[col] === 'number')
    );
    
    // If 2 columns and one is numeric, likely good for charts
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
      
      // Set active visualization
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

  // Function to download table data as CSV
  const downloadCSV = (data) => {
    if (!data || data.length === 0) return;
    
    const columns = Object.keys(data[0]);
    const csvHeader = columns.join(',');
    const csvRows = data.map(row => 
      columns.map(col => {
        const value = row[col] !== null && row[col] !== undefined ? String(row[col]) : '';
        // Escape quotes and wrap in quotes if contains comma or newline
        return value.includes(',') || value.includes('\n') || value.includes('"') 
          ? `"${value.replace(/"/g, '""')}"` 
          : value;
      }).join(',')
    );
    
    const csvContent = [csvHeader, ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    link.setAttribute('href', url);
    link.setAttribute('download', `query_results_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Function to download chart as PNG
  const downloadChartAsPNG = () => {
    if (!activeVisualization) return;
    
    const chartContainer = document.querySelector('.recharts-responsive-container');
    if (!chartContainer) return;
    
    // Use html2canvas to capture the chart
    import('html2canvas').then(html2canvas => {
      html2canvas.default(chartContainer).then(canvas => {
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        
        link.setAttribute('href', url);
        link.setAttribute('download', `chart_${activeVisualization.type}_${new Date().toISOString().slice(0,10)}.png`);
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      });
    }).catch(err => {
      console.error('Error generating chart image:', err);
      alert('Failed to download chart. Please try again.');
    });
  };

  const renderVisualization = () => {
    if (!activeVisualization || !activeVisualization.data.length) return null;

    const { type, data } = activeVisualization;
    const columns = Object.keys(data[0]);
    
    // Improved data processing for charts
    // Find numeric columns (potential value columns)
    const numericCols = columns.filter(col => 
      data.some(row => typeof row[col] === 'number' || !isNaN(parseFloat(row[col])))
    );
    
    // Find potential label columns (non-numeric or date-like)
    const potentialLabelCols = columns.filter(col => !numericCols.includes(col) || 
      (numericCols.includes(col) && data.some(row => isNaN(parseFloat(row[col]))))
    );
    
    // Select the best columns for visualization
    let valueCol, labelCol;
    
    // If we have both numeric and non-numeric columns
    if (numericCols.length > 0 && potentialLabelCols.length > 0) {
      valueCol = numericCols[0]; // Take first numeric column
      labelCol = potentialLabelCols[0]; // Take first non-numeric column
    } 
    // If we only have numeric columns
    else if (numericCols.length > 1) {
      valueCol = numericCols[0];
      labelCol = numericCols[1];
    }
    // Fallback if we can't determine good columns
    else {
      valueCol = columns[1] || columns[0];
      labelCol = columns[0];
    }
    
    // Create properly formatted chart data
    const chartData = data.map(row => {
      // Convert string numbers to actual numbers
      const value = typeof row[valueCol] === 'number' ? 
        row[valueCol] : 
        (row[valueCol] && !isNaN(parseFloat(row[valueCol])) ? parseFloat(row[valueCol]) : 0);
      
      return {
        name: row[labelCol] !== undefined && row[labelCol] !== null ? String(row[labelCol]) : 'Unknown',
        value: value
      };
    });

    return (
      <div className="h-full flex flex-col bg-gray-800/50 backdrop-blur-sm border-l border-gray-700">
        {/* Visualization Header */}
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
          <div className="flex items-center gap-2">
            {/* Chart Type Selection */}
            <div className="flex bg-gray-900 rounded-lg p-1 mr-2">
              <button
                onClick={() => setActiveVisualization({...activeVisualization, type: 'table'})}
                className={`p-1.5 rounded-md ${type === 'table' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                title="Table View"
              >
                <Database className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveVisualization({...activeVisualization, type: 'bar'})}
                className={`p-1.5 rounded-md ${type === 'bar' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                title="Bar Chart"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveVisualization({...activeVisualization, type: 'line'})}
                className={`p-1.5 rounded-md ${type === 'line' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                title="Line Chart"
              >
                <LineChart className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveVisualization({...activeVisualization, type: 'pie'})}
                className={`p-1.5 rounded-md ${type === 'pie' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                title="Pie Chart"
              >
                <PieChart className="w-4 h-4" />
              </button>
            </div>
            
            {/* Download Options */}
            {type === 'table' ? (
              <button
                onClick={() => downloadCSV(data)}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                title="Download CSV"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
              </button>
            ) : (
              <button
                onClick={() => downloadChartAsPNG()}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                title="Download PNG"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
              </button>
            )}
            
            <button
              onClick={() => setActiveVisualization(null)}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Visualization Content */}
        <div className="flex-1 p-6 overflow-auto">
          {type === 'pie' && (
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => {
                    // Truncate long labels
                    const displayName = name.length > 15 ? name.substring(0, 12) + '...' : name;
                    return `${displayName} (${(percent * 100).toFixed(0)}%)`;
                  }}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value) => [`${value}`, 'Value']}
                  contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '4px' }}
                />
                <Legend 
                  layout="horizontal" 
                  verticalAlign="bottom" 
                  align="center"
                  formatter={(value) => {
                    // Truncate long legend items
                    return value.length > 20 ? value.substring(0, 17) + '...' : value;
                  }}
                />
              </RePieChart>
            </ResponsiveContainer>
          )}

          {type === 'bar' && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={chartData}
                margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis 
                  dataKey="name" 
                  stroke="#9ca3af"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => value.length > 15 ? value.substring(0, 12) + '...' : value}
                />
                <YAxis 
                  stroke="#9ca3af"
                  tickFormatter={(value) => value.toLocaleString()}
                />
                <Tooltip 
                  formatter={(value) => [value.toLocaleString(), 'Value']}
                  contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '4px' }}
                />
                <Legend />
                <Bar 
                  dataKey="value" 
                  fill="#3b82f6"
                  isAnimationActive={true}
                  animationDuration={800}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}

          {type === 'line' && (
            <ResponsiveContainer width="100%" height="100%">
              <ReLineChart 
                data={chartData}
                margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis 
                  dataKey="name" 
                  stroke="#9ca3af"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => value.length > 15 ? value.substring(0, 12) + '...' : value}
                />
                <YAxis 
                  stroke="#9ca3af"
                  tickFormatter={(value) => value.toLocaleString()}
                />
                <Tooltip 
                  formatter={(value) => [value.toLocaleString(), 'Value']}
                  contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '4px' }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#10b981" 
                  strokeWidth={2}
                  dot={{ stroke: '#10b981', strokeWidth: 2, r: 4, fill: '#1f2937' }}
                  activeDot={{ r: 6, fill: '#10b981' }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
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

          {/* Stats Summary */}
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

  // Connection Form (unchanged, keeping it compact)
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

              {dbConfig.dbType !== 'sqlite' && (
                <>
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

              <button
                onClick={handleConnect}
                disabled={dbConfig.dbType !== 'sqlite' && (!dbConfig.database || !dbConfig.username)}
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-xl font-semibold text-white shadow-lg"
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

  // Split View: Chat + Visualization
  return (
    <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur-xl border-b border-gray-700 shadow-2xl z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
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
            <button
              onClick={handleDisconnect}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold text-white"
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {/* Split View Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Chat */}
        <div className={`${activeVisualization ? 'w-1/2' : 'w-full'} flex flex-col transition-all duration-300`}>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-6 py-6">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <Sparkles className="w-16 h-16 text-blue-400 mb-4" />
                  <h2 className="text-2xl font-bold text-white mb-2">Start Querying</h2>
                  <p className="text-gray-400 mb-6">Ask questions and see visualizations</p>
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
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="border-t border-gray-700 bg-gray-800/60 p-4">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-2 mb-3 text-sm text-gray-400">
                  <Sparkles className="w-4 h-4" />
                  <span>Suggested queries based on your database and conversation:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => handleSubmit(suggestion)}
                      className="px-3 py-1.5 text-sm bg-blue-900/50 hover:bg-blue-800/70 text-blue-300 rounded-full flex items-center gap-1.5 transition-colors border border-blue-800"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {suggestion.length > 60 ? suggestion.substring(0, 57) + '...' : suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          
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
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 rounded-xl font-medium text-white"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Visualization */}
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