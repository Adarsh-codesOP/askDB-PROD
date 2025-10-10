import { useState, useRef, useEffect } from 'react';
import { Send, Database, Loader, Copy, Sparkles, MessageSquarePlus, Lightbulb, ChevronDown, ChevronRight, Table2, Menu, Layers, Network, X, Cloud, HardDrive, BarChart3, PieChart, LineChart, Download, TrendingUp, Sun, Moon, Code2, Braces, Binary } from 'lucide-react';
import { BarChart, Bar, PieChart as RePieChart, Pie, LineChart as ReLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';

// ER Diagram Canvas Component
const ERDiagramCanvas = ({ dbInfo, isOpen, theme }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !canvasRef.current || !dbInfo) return;
    
    try {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      const DPR = window.devicePixelRatio || 1;
      
      const colors = theme === 'dark' ? {
        bg: '#0f172a',
        tableBg: '#1e293b',
        tableHeader: '#3b82f6',
        text: '#ffffff',
        subText: '#94a3b8',
        border: '#334155',
        primaryKey: '#fbbf24',
        link: '#64748b'
      } : {
        bg: '#f8fafc',
        tableBg: '#ffffff',
        tableHeader: '#3b82f6',
        text: '#0f172a',
        subText: '#64748b',
        border: '#e2e8f0',
        primaryKey: '#f59e0b',
        link: '#94a3b8'
      };
      
      const model = {
        tables: dbInfo.tables || [],
        columns: dbInfo.columns || {},
        primary_keys: {}
      };
      
      // Ensure we have valid data
      if (!model.tables || model.tables.length === 0) {
        ctx.fillStyle = colors.text;
        ctx.font = '16px Arial';
        ctx.fillText('No tables found in database', 50, 50);
        return;
      }
      
      (dbInfo.tables || []).forEach(tableName => {
        const cols = dbInfo.columns?.[tableName] || [];
        const primaryKeys = cols.filter(col => col.primary_key).map(col => col.name);
        if (primaryKeys.length > 0) {
          model.primary_keys[tableName] = primaryKeys;
        }
      });
      
      let scale = 1;
      let pan = { x: 20, y: 20 };
      let isPanning = false;
      let lastPan = { x: 0, y: 0 };
      let tables = [];
      let dragging = null;
      
      const resize = () => {
        if (!canvas || !containerRef.current) return;
        canvas.width = containerRef.current.clientWidth * DPR;
        canvas.height = containerRef.current.clientHeight * DPR;
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        draw();
      };
      
      const measureTable = (table) => {
        const padding = 12;
        const colHeight = 18;
        const titleHeight = 26;
        const maxColLength = Math.max(...table.cols.map(c => (c.name + ' : ' + c.type).length), table.name.length);
        const width = Math.max(180, padding * 2 + maxColLength * 7);
        const height = padding * 2 + titleHeight + table.cols.length * colHeight;
        return { w: width, h: height, colHeight, titleHeight };
      };
      
      const clear = () => { 
        ctx.clearRect(0, 0, canvas.width / DPR, canvas.height / DPR); 
      };
      
      const screenToWorld = (pt) => { 
        return { x: pt.x / scale - pan.x, y: pt.y / scale - pan.y }; 
      };
      
      const roundRect = (ctx, x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.arcTo(x + w, y, x + w, y + r, r);
        ctx.lineTo(x + w, y + h - r);
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
        ctx.lineTo(x + r, y + h);
        ctx.arcTo(x, y + h, x, y + h - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
      };
      
      const drawTable = (ctx, t) => {
        ctx.fillStyle = colors.tableBg;
        roundRect(ctx, t.x, t.y, t.w, t.h, 8);
        ctx.fill();
      
        ctx.fillStyle = colors.tableHeader;
        ctx.fillRect(t.x, t.y, t.w, t.titleHeight);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${14 / scale}px Arial`;
        ctx.fillText(t.name, t.x + 10, t.y + t.titleHeight - 8);
      
        ctx.font = `${12 / scale}px Arial`;
        for (let i = 0; i < t.cols.length; i++) {
          const y = t.y + t.titleHeight + 10 + i * t.colHeight;
          const col = t.cols[i];
          
          if (col.primary_key) {
            ctx.fillStyle = colors.primaryKey;
            ctx.fillRect(t.x + 6, y - 8, 3, 3);
          }
          
          ctx.fillStyle = col.primary_key ? colors.primaryKey : colors.text;
          ctx.fillText(col.name, t.x + 14, y);
          
          ctx.fillStyle = colors.subText;
          ctx.font = `${10 / scale}px Arial`;
          const colTypeX = t.x + 14 + ctx.measureText(col.name).width + 8;
          ctx.fillText(col.type, colTypeX, y);
          ctx.font = `${12 / scale}px Arial`;
        }
        
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 2 / scale;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
      };
      
      const draw = () => {
        clear();
        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(pan.x, pan.y);
        
        for (const t of tables) {
          drawTable(ctx, t);
        }
      
        ctx.restore();
      };
      
      const buildTables = () => {
        tables = [];
        const gap = 80;
        const maxWidth = containerRef.current ? containerRef.current.clientWidth * 0.85 : 900;
        
        for (const name of model.tables) {
          const cols = model.columns[name] || [];
          const t = { name, cols: cols.map(c => ({
            name: c.name || 'unnamed',
            type: c.type || 'unknown',
            primary_key: c.primary_key || false
          })), x: 0, y: 0, w: 0, h: 0 };
          const dims = measureTable(t);
          t.w = dims.w;
          t.h = dims.h;
          t.colHeight = dims.colHeight;
          t.titleHeight = dims.titleHeight;
          tables.push(t);
        }
        
        let x = 40, y = 40;
        const rowHeight = Math.max(...tables.map(t => t.h), 0) + gap;
        
        tables.forEach(table => {
          if (x + table.w > maxWidth) {
            x = 40;
            y += rowHeight;
          }
          
          table.x = x;
          table.y = y;
          x += table.w + gap;
        });
        
        draw();
      };
      
      const handleMouseDown = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const pos = { x: (ev.clientX - rect.left), y: (ev.clientY - rect.top) };
        const world = screenToWorld(pos);
        
        for (let i = tables.length - 1; i >= 0; i--) {
          const t = tables[i];
          if (world.x >= t.x && world.x <= t.x + t.w && world.y >= t.y && world.y <= t.y + t.h) {
            dragging = { table: t, ox: world.x - t.x, oy: world.y - t.y };
            tables.splice(i, 1);
            tables.push(t);
            draw();
            return;
          }
        }
        
        isPanning = true;
        lastPan = { x: ev.clientX, y: ev.clientY };
      };
      
      const handleMouseMove = (ev) => {
        if (dragging) {
          const rect = canvas.getBoundingClientRect();
          const pos = { x: (ev.clientX - rect.left), y: (ev.clientY - rect.top) };
          const world = screenToWorld(pos);
          dragging.table.x = world.x - dragging.ox;
          dragging.table.y = world.y - dragging.oy;
          draw();
        } else if (isPanning) {
          const dx = (ev.clientX - lastPan.x) / scale;
          const dy = (ev.clientY - lastPan.y) / scale;
          pan.x += dx;
          pan.y += dy;
          lastPan = { x: ev.clientX, y: ev.clientY };
          draw();
        }
      };
      
      const handleMouseUp = () => {
        dragging = null;
        isPanning = false;
      };
      
      const handleWheel = (ev) => {
        ev.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const cursor = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
        const before = screenToWorld(cursor);
        const delta = -ev.deltaY * 0.001;
        const newScale = Math.min(3, Math.max(0.3, scale * (1 + delta)));
        scale = newScale;
        const after = screenToWorld(cursor);
        pan.x += (before.x - after.x);
        pan.y += (before.y - after.y);
        draw();
      };
      
      const handleContextMenu = (ev) => {
        ev.preventDefault();
        scale = 1;
        pan = { x: 20, y: 20 };
        draw();
      };
      
      resize();
      buildTables();
      
      canvas.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      canvas.addEventListener('wheel', handleWheel, { passive: false });
      canvas.addEventListener('contextmenu', handleContextMenu);
      window.addEventListener('resize', resize);
      
      return () => {
        canvas.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        canvas.removeEventListener('wheel', handleWheel);
        canvas.removeEventListener('contextmenu', handleContextMenu);
        window.removeEventListener('resize', resize);
      };
    } catch (error) {
      console.error('Error rendering ER diagram:', error);
    }
  }, [isOpen, dbInfo, theme]);

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <canvas ref={canvasRef} className="w-full h-full" style={{ cursor: 'grab' }} />
      {(!dbInfo || !dbInfo.tables || dbInfo.tables.length === 0) && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={`${theme === 'dark' ? 'bg-gray-800/90 text-gray-300' : 'bg-white/90 text-gray-700'} p-6 rounded-lg shadow-lg text-center`}>
            <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="font-semibold">No schema data available</p>
            <p className="text-sm opacity-75 mt-1">Please connect to a database first</p>
          </div>
        </div>
      )}
      <div className={`absolute bottom-6 right-6 ${theme === 'dark' ? 'bg-gray-800/90 border-gray-600 text-gray-300' : 'bg-white/90 border-gray-300 text-gray-700'} border p-3 rounded-lg text-xs backdrop-blur-sm shadow-lg`}>
        <div className="font-semibold mb-1">Controls:</div>
        <div>• Drag tables to move</div>
        <div>• Mouse wheel to zoom</div>
        <div>• Click + drag to pan</div>
        <div>• Right-click to reset view</div>
      </div>
    </div>
  );
};

function App() {
  const [theme, setTheme] = useState('dark');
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
  const [showERDiagram, setShowERDiagram] = useState(false);
  const [vizTab, setVizTab] = useState('table');
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [vizWidth, setVizWidth] = useState(50);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isResizingViz, setIsResizingViz] = useState(false);
  const messagesEndRef = useRef(null);
  const chartRef = useRef(null);

  const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#84cc16'];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isResizingSidebar) {
        const newWidth = Math.min(Math.max(e.clientX, 240), 480);
        setSidebarWidth(newWidth);
      }
      if (isResizingViz) {
        const containerWidth = window.innerWidth - (sidebarOpen ? sidebarWidth : 0);
        const newVizWidth = Math.min(Math.max(((window.innerWidth - e.clientX) / containerWidth) * 100, 30), 70);
        setVizWidth(newVizWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizingSidebar(false);
      setIsResizingViz(false);
    };

    if (isResizingSidebar || isResizingViz) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isResizingSidebar, isResizingViz, sidebarWidth, sidebarOpen]);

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

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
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
      
      const schemaResponse = await fetch("http://localhost:5000/api/db/schema", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: data.session_id })
      });
      
      if (schemaResponse.ok) {
        const schemaData = await schemaResponse.json();
        setSchemaInfo(schemaData.schema);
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
    setShowERDiagram(false);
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
        setVizTab('table');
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
      return <Binary className="w-3 h-3" />;
    }
    if (typeStr.includes('char') || typeStr.includes('text') || typeStr.includes('string') || typeStr.includes('str')) {
      return <Code2 className="w-3 h-3" />;
    }
    if (typeStr.includes('date') || typeStr.includes('time')) {
      return '📅';
    }
    if (typeStr.includes('bool')) {
      return '✓';
    }
    return <Braces className="w-3 h-3" />;
  };

  const downloadCSV = () => {
    if (!activeVisualization?.data) return;
    
    const data = activeVisualization.data;
    const columns = Object.keys(data[0]);
    
    let csv = columns.join(',') + '\n';
    data.forEach(row => {
      csv += columns.map(col => {
        const val = row[col];
        return typeof val === 'string' && val.includes(',') ? `"${val}"` : val;
      }).join(',') + '\n';
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_results_${new Date().getTime()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadChart = async () => {
    if (!chartRef.current) return;
    
    try {
      const chartElement = chartRef.current.querySelector('.recharts-wrapper');
      if (!chartElement) return;

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      const rect = chartElement.getBoundingClientRect();
      canvas.width = rect.width * 2;
      canvas.height = rect.height * 2;
      
      ctx.fillStyle = theme === 'dark' ? '#1f2937' : '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      const svgElement = chartElement.querySelector('svg');
      const svgString = new XMLSerializer().serializeToString(svgElement);
      const img = new Image();
      
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `chart_${new Date().getTime()}.png`;
          a.click();
          URL.revokeObjectURL(url);
        });
      };
      
      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)));
    } catch (err) {
      console.error('Error downloading chart:', err);
    }
  };

  const renderSchemaExplorer = () => {
    if (!schemaInfo) return null;

    const isMongoDb = dbInfo?.type === 'mongodb';
    const entityName = isMongoDb ? 'Collections' : 'Tables';

    return (
      <div 
        className={`${sidebarOpen ? '' : 'hidden'} ${theme === 'dark' ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-gray-200'} transition-all duration-300 backdrop-blur-xl border-r overflow-hidden flex flex-col shadow-2xl`}
        style={{ width: sidebarOpen ? `${sidebarWidth}px` : '0px' }}
      >
        {sidebarOpen && (
          <>
            <div className={`px-5 py-5 ${theme === 'dark' ? 'border-slate-700' : 'border-gray-200'} border-b`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg shadow-lg">
                    <Layers className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Schema Explorer</h2>
                    <p className="text-xs text-gray-500">{schemaInfo.tables?.length || 0} {entityName.toLowerCase()}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className={`p-2 ${theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-gray-100'} rounded-lg transition-colors`}
                >
                  <X className={`w-4 h-4 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
                </button>
              </div>
              
              <div className={`flex items-center gap-2 px-3 py-2 ${theme === 'dark' ? 'bg-slate-800/50 border-slate-700' : 'bg-gray-50 border-gray-200'} border rounded-lg`}>
                <Database className={`w-4 h-4 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`} />
                <span className={`text-xs font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>{dbInfo?.name}</span>
                <span className={`px-2 py-0.5 ${theme === 'dark' ? 'bg-slate-700 text-gray-300' : 'bg-gray-200 text-gray-700'} rounded text-xs font-mono`}>{dbInfo?.type}</span>
              </div>

              <button
                onClick={() => setShowERDiagram(true)}
                className="w-full mt-4 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed disabled:opacity-50 rounded-lg text-xs font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                disabled={!schemaInfo || !schemaInfo.tables || schemaInfo.tables.length === 0}
              >
                <Network className="w-4 h-4" />
                View ER Diagram
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {schemaInfo.tables?.map((table) => (
                <div key={table} className={`${theme === 'dark' ? 'bg-slate-800/50 border-slate-700 hover:bg-slate-800/70' : 'bg-white border-gray-200 hover:bg-gray-50'} border rounded-xl overflow-hidden transition-all shadow-sm hover:shadow-md`}>
                  <button
                    onClick={() => toggleTable(table)}
                    className={`w-full px-4 py-3 flex items-center justify-between ${theme === 'dark' ? 'hover:bg-slate-700/50' : 'hover:bg-gray-100'} transition-colors`}
                  >
                    <div className="flex items-center gap-2">
                      {expandedTables[table] ? (
                        <ChevronDown className={`w-4 h-4 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
                      ) : (
                        <ChevronRight className={`w-4 h-4 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
                      )}
                      <div className="p-1.5 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                        <Table2 className="w-3.5 h-3.5 text-white" />
                      </div>
                      <span className={`text-sm font-semibold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{table}</span>
                    </div>
                    <span className={`text-xs px-2 py-1 ${theme === 'dark' ? 'bg-slate-700 text-gray-400' : 'bg-gray-100 text-gray-600'} rounded-full font-medium`}>
                      {schemaInfo.columns?.[table]?.length || 0}
                    </span>
                  </button>

                  {expandedTables[table] && schemaInfo.columns?.[table] && (
                    <div className="px-4 pb-3 space-y-1">
                      {schemaInfo.columns[table].map((col, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center justify-between py-2 px-3 rounded-lg ${theme === 'dark' ? 'hover:bg-slate-700/30' : 'hover:bg-gray-100'} transition-colors`}
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className={theme === 'dark' ? 'text-cyan-400' : 'text-cyan-600'}>{getTypeIcon(col.type)}</span>
                            <span className={`text-xs font-mono ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'} truncate`}>{col.name}</span>
                          </div>
                          <span className={`text-xs ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'} ml-2 flex-shrink-0 font-mono`}>
                            {String(col.type).length > 12 
                              ? String(col.type).substring(0, 12) + '...' 
                              : col.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className={`px-4 py-4 ${theme === 'dark' ? 'border-slate-700' : 'border-gray-200'} border-t space-y-2`}>
              <button
                onClick={() => {
                  const allExpanded = {};
                  schemaInfo.tables?.forEach(table => {
                    allExpanded[table] = true;
                  });
                  setExpandedTables(allExpanded);
                }}
                className={`w-full px-4 py-2 ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'} rounded-lg text-xs font-medium transition-colors`}
              >
                Expand All
              </button>
              <button
                onClick={() => setExpandedTables({})}
                className={`w-full px-4 py-2 ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'} rounded-lg text-xs font-medium transition-colors`}
              >
                Collapse All
              </button>
            </div>
          </>
        )}
        
        {sidebarOpen && (
          <div
            className={`absolute right-0 top-0 bottom-0 w-1 ${theme === 'dark' ? 'hover:bg-blue-500/50' : 'hover:bg-blue-400/50'} cursor-col-resize group transition-colors`}
            onMouseDown={() => setIsResizingSidebar(true)}
          >
            <div className={`absolute right-0 top-1/2 -translate-y-1/2 w-1 h-12 ${theme === 'dark' ? 'bg-slate-600' : 'bg-gray-300'} rounded-full opacity-0 group-hover:opacity-100 transition-opacity`}></div>
          </div>
        )}
      </div>
    );
  };

  const renderVisualization = () => {
    if (!activeVisualization || !activeVisualization.data.length) return null;

    const { data } = activeVisualization;
    const columns = Object.keys(data[0]);
    
    const valueCol = columns.find(col => data.every(row => typeof row[col] === 'number'));
    const labelCol = columns.find(col => col !== valueCol);

    const chartData = data.map(row => ({
      name: row[labelCol] || 'Unknown',
      value: row[valueCol] || 0
    }));

    const canShowCharts = valueCol && labelCol && data.length > 0;

    return (
      <>
        {activeVisualization && (
          <div
            className={`absolute left-0 top-0 bottom-0 w-1 ${theme === 'dark' ? 'hover:bg-blue-500/50' : 'hover:bg-blue-400/50'} cursor-col-resize group transition-colors z-10`}
            onMouseDown={() => setIsResizingViz(true)}
          >
            <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-12 ${theme === 'dark' ? 'bg-slate-600' : 'bg-gray-300'} rounded-full opacity-0 group-hover:opacity-100 transition-opacity`}></div>
          </div>
        )}
        <div className={`h-full flex flex-col ${theme === 'dark' ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-gray-200'} backdrop-blur-xl border-l shadow-2xl`}>
          <div className={`px-6 py-5 ${theme === 'dark' ? 'border-slate-700' : 'border-gray-200'} border-b`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-lg shadow-lg">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Data Visualization</h3>
                  <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>{data.length} records • {columns.length} fields</p>
                </div>
              </div>
              <button
                onClick={() => setActiveVisualization(null)}
                className={`p-2 ${theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-gray-100'} rounded-lg transition-colors`}
              >
                <X className={`w-4 h-4 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className={`flex ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-gray-100'} rounded-lg p-1 gap-1`}>
                <button
                  onClick={() => setVizTab('table')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
                    vizTab === 'table' 
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg' 
                      : theme === 'dark' ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Table
                </button>
                {canShowCharts && (
                  <>
                    <button
                      onClick={() => setVizTab('bar')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
                        vizTab === 'bar' 
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg' 
                          : theme === 'dark' ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Bar
                    </button>
                    <button
                      onClick={() => setVizTab('pie')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
                        vizTab === 'pie' 
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg' 
                          : theme === 'dark' ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <PieChart className="w-3.5 h-3.5" />
                      Pie
                    </button>
                    <button
                      onClick={() => setVizTab('line')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
                        vizTab === 'line' 
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg' 
                          : theme === 'dark' ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <LineChart className="w-3.5 h-3.5" />
                      Line
                    </button>
                  </>
                )}
              </div>
              
              <button
                onClick={vizTab === 'table' ? downloadCSV : downloadChart}
                className="ml-auto px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-lg text-xs font-semibold text-white transition-all flex items-center gap-2 shadow-lg hover:shadow-xl"
              >
                <Download className="w-3.5 h-3.5" />
                Download {vizTab === 'table' ? 'CSV' : 'PNG'}
              </button>
            </div>
          </div>

          <div className="flex-1 p-6 overflow-auto" ref={chartRef}>
            {vizTab === 'table' && (
              <div className="overflow-auto h-full rounded-xl border border-gray-700">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className={theme === 'dark' ? 'bg-slate-800' : 'bg-gray-50'}>
                      {columns.map((col, idx) => (
                        <th key={idx} className={`px-4 py-3 text-left text-xs font-bold ${theme === 'dark' ? 'text-gray-300 border-slate-700' : 'text-gray-700 border-gray-200'} uppercase tracking-wider border-b sticky top-0 ${theme === 'dark' ? 'bg-slate-800' : 'bg-gray-50'}`}>
                          {col.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((row, rowIdx) => (
                      <tr key={rowIdx} className={`${rowIdx % 2 === 0 ? (theme === 'dark' ? 'bg-slate-900/50' : 'bg-white') : (theme === 'dark' ? 'bg-slate-850/50' : 'bg-gray-50/50')} ${theme === 'dark' ? 'hover:bg-slate-700/50' : 'hover:bg-gray-100'} transition-colors`}>
                        {columns.map((col, colIdx) => (
                          <td key={colIdx} className={`px-4 py-3 text-sm ${theme === 'dark' ? 'text-gray-300 border-slate-800' : 'text-gray-700 border-gray-100'} border-b font-mono`}>
                            {row[col] !== null && row[col] !== undefined ? String(row[col]) : '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {vizTab === 'bar' && canShowCharts && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#374151' : '#e5e7eb'} />
                  <XAxis dataKey="name" stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'} />
                  <YAxis stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff', 
                      border: `1px solid ${theme === 'dark' ? '#374151' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      color: theme === 'dark' ? '#fff' : '#000'
                    }} 
                  />
                  <Legend />
                  <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {vizTab === 'pie' && canShowCharts && (
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={140}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff', 
                      border: `1px solid ${theme === 'dark' ? '#374151' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      color: theme === 'dark' ? '#fff' : '#000'
                    }} 
                  />
                  <Legend />
                </RePieChart>
              </ResponsiveContainer>
            )}

            {vizTab === 'line' && canShowCharts && (
              <ResponsiveContainer width="100%" height="100%">
                <ReLineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#374151' : '#e5e7eb'} />
                  <XAxis dataKey="name" stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'} />
                  <YAxis stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff', 
                      border: `1px solid ${theme === 'dark' ? '#374151' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      color: theme === 'dark' ? '#fff' : '#000'
                    }} 
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#10b981" 
                    strokeWidth={3}
                    dot={{ fill: '#10b981', r: 5 }}
                    activeDot={{ r: 7 }}
                  />
                </ReLineChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className={`px-6 py-4 ${theme === 'dark' ? 'border-slate-700' : 'border-gray-200'} border-t`}>
            <div className="grid grid-cols-2 gap-4">
              <div className={`${theme === 'dark' ? 'bg-slate-800/50 border-slate-700' : 'bg-gray-50 border-gray-200'} border p-4 rounded-xl`}>
                <div className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} mb-1 font-medium`}>Total Records</div>
                <div className={`text-2xl font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{data.length}</div>
              </div>
              <div className={`${theme === 'dark' ? 'bg-slate-800/50 border-slate-700' : 'bg-gray-50 border-gray-200'} border p-4 rounded-xl`}>
                <div className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} mb-1 font-medium`}>Fields</div>
                <div className={`text-2xl font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{columns.length}</div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  };

  if (connectionStatus === 'disconnected') {
    return (
      <div className={`min-h-screen ${theme === 'dark' ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950' : 'bg-gradient-to-br from-gray-50 via-white to-gray-50'} flex items-center justify-center p-6 transition-colors duration-300`}>
        <button
          onClick={toggleTheme}
          className={`fixed top-6 right-6 p-3 ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700' : 'bg-white hover:bg-gray-100'} rounded-xl shadow-lg transition-all z-50 border ${theme === 'dark' ? 'border-slate-700' : 'border-gray-200'}`}
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-yellow-400" />
          ) : (
            <Moon className="w-5 h-5 text-slate-700" />
          )}
        </button>

        <div className="w-full max-w-2xl">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl animate-pulse">
              <Database className="w-10 h-10 text-white" />
            </div>
            <h1 className={`text-5xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} mb-3 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent`}>
              Database Studio
            </h1>
            <p className={`${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} text-lg font-medium`}>Query with AI-powered insights</p>
          </div>

          <div className={`${theme === 'dark' ? 'bg-slate-900/80 border-slate-700' : 'bg-white/80 border-gray-200'} backdrop-blur-xl border rounded-3xl p-8 shadow-2xl`}>
            <div className="space-y-5">
              <div>
                <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-3`}>Database Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'postgresql', label: 'PostgreSQL', icon: <Database className="w-5 h-5" /> },
                    { value: 'mysql', label: 'MySQL', icon: <Database className="w-5 h-5" /> },
                    { value: 'mongodb', label: 'MongoDB', icon: <Layers className="w-5 h-5" /> },
                    { value: 'sqlite', label: 'SQLite', icon: <HardDrive className="w-5 h-5" /> }
                  ].map(({ value, label, icon }) => (
                    <button
                      key={value}
                      onClick={() => handleDbTypeChange(value)}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        dbConfig.dbType === value
                          ? 'border-blue-500 bg-gradient-to-br from-blue-500/20 to-purple-500/20 shadow-lg'
                          : theme === 'dark' ? 'border-slate-700 bg-slate-800/50 hover:border-slate-600' : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                      }`}
                    >
                      {icon}
                      <span className={`font-semibold ${dbConfig.dbType === value ? (theme === 'dark' ? 'text-white' : 'text-gray-900') : (theme === 'dark' ? 'text-gray-400' : 'text-gray-600')}`}>
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {dbConfig.dbType !== 'sqlite' && (
                <div>
                  <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-3`}>Connection Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: false, connectionString: ''})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        !dbConfig.isCloud
                          ? 'border-blue-500 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 shadow-lg'
                          : theme === 'dark' ? 'border-slate-700 bg-slate-800/50 hover:border-slate-600' : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                      }`}
                    >
                      <HardDrive className="w-5 h-5" />
                      <span className={`font-semibold ${!dbConfig.isCloud ? (theme === 'dark' ? 'text-white' : 'text-gray-900') : (theme === 'dark' ? 'text-gray-400' : 'text-gray-600')}`}>
                        Localhost
                      </span>
                    </button>
                    <button
                      onClick={() => setDbConfig({...dbConfig, isCloud: true, host: '', port: ''})}
                      className={`p-4 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        dbConfig.isCloud
                          ? 'border-purple-500 bg-gradient-to-br from-purple-500/20 to-pink-500/20 shadow-lg'
                          : theme === 'dark' ? 'border-slate-700 bg-slate-800/50 hover:border-slate-600' : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                      }`}
                    >
                      <Cloud className="w-5 h-5" />
                      <span className={`font-semibold ${dbConfig.isCloud ? (theme === 'dark' ? 'text-white' : 'text-gray-900') : (theme === 'dark' ? 'text-gray-400' : 'text-gray-600')}`}>
                        Cloud
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {dbConfig.isCloud && dbConfig.dbType === 'mongodb' && (
                <div>
                  <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>
                    Connection String
                    <span className={`text-xs ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'} ml-2 font-normal`}>(MongoDB Atlas, etc.)</span>
                  </label>
                  <input
                    type="text"
                    value={dbConfig.connectionString}
                    onChange={(e) => setDbConfig({...dbConfig, connectionString: e.target.value})}
                    placeholder="mongodb+srv://username:password@cluster.mongodb.net/database"
                    className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono text-sm`}
                  />
                </div>
              )}

              {!dbConfig.isCloud && dbConfig.dbType !== 'sqlite' && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Host</label>
                      <input
                        type="text"
                        value={dbConfig.host}
                        onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                        placeholder="localhost"
                        className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Port</label>
                      <input
                        type="text"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                        placeholder={getDefaultPort(dbConfig.dbType)}
                        className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Database Name</label>
                    <input
                      type="text"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                      placeholder="mydb"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Username</label>
                    <input
                      type="text"
                      value={dbConfig.username}
                      onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                      placeholder="postgres"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Password</label>
                    <input
                      type="password"
                      value={dbConfig.password}
                      onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                      placeholder="••••••••"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500`}
                    />
                  </div>
                </>
              )}

              {dbConfig.isCloud && dbConfig.dbType !== 'mongodb' && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Host</label>
                      <input
                        type="text"
                        value={dbConfig.host}
                        onChange={(e) => setDbConfig({...dbConfig, host: e.target.value})}
                        placeholder="your-db.cloud.provider.com"
                        className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500`}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Port</label>
                      <input
                        type="text"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({...dbConfig, port: e.target.value})}
                        placeholder={getDefaultPort(dbConfig.dbType)}
                        className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Database Name</label>
                    <input
                      type="text"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                      placeholder="mydb"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Username</label>
                    <input
                      type="text"
                      value={dbConfig.username}
                      onChange={(e) => setDbConfig({...dbConfig, username: e.target.value})}
                      placeholder="admin"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Password</label>
                    <input
                      type="password"
                      value={dbConfig.password}
                      onChange={(e) => setDbConfig({...dbConfig, password: e.target.value})}
                      placeholder="••••••••"
                      className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500`}
                    />
                  </div>
                </>
              )}

              {dbConfig.dbType === 'sqlite' && (
                <div>
                  <label className={`block text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'} mb-2`}>Database File Path</label>
                  <input
                    type="text"
                    value={dbConfig.database}
                    onChange={(e) => setDbConfig({...dbConfig, database: e.target.value})}
                    placeholder="/path/to/database.db"
                    className={`w-full px-4 py-3 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm`}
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
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed rounded-xl font-bold text-white shadow-xl hover:shadow-2xl transition-all text-lg"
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
      <div className={`h-screen ${theme === 'dark' ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950' : 'bg-gradient-to-br from-gray-50 via-white to-gray-50'} flex items-center justify-center`}>
        <div className="text-center">
          <Loader className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className={`text-xl ${theme === 'dark' ? 'text-white' : 'text-gray-900'} font-semibold`}>Connecting to database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-screen ${theme === 'dark' ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950' : 'bg-gradient-to-br from-gray-50 via-white to-gray-50'} flex flex-col transition-colors duration-300`}>
      {showERDiagram && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-[95%] h-[95%] ${theme === 'dark' ? 'bg-slate-900 border-slate-700' : 'bg-white border-gray-200'} rounded-2xl border overflow-hidden flex flex-col shadow-2xl`}>
            <div className={`px-6 py-4 ${theme === 'dark' ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-gray-50'} border-b flex items-center justify-between`}>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg">
                  <Network className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className={`text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Entity Relationship Diagram</h2>
                  <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>{dbInfo?.name} - {dbInfo?.type}</p>
                </div>
              </div>
              <button
                onClick={() => setShowERDiagram(false)}
                className={`p-2 ${theme === 'dark' ? 'hover:bg-slate-700' : 'hover:bg-gray-100'} rounded-lg transition-colors`}
              >
                <X className={`w-5 h-5 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <ERDiagramCanvas dbInfo={schemaInfo} isOpen={showERDiagram} theme={theme} />
            </div>
          </div>
        </div>
      )}

      <div className={`${theme === 'dark' ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-gray-200'} backdrop-blur-xl border-b shadow-2xl z-10`}>
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {!sidebarOpen && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  className={`p-2 ${theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-gray-100'} rounded-lg transition-colors`}
                >
                  <Menu className={`w-5 h-5 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`} />
                </button>
              )}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
                  <Database className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className={`text-lg font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} flex items-center gap-2`}>
                    Database Studio
                  </h1>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-lg shadow-emerald-500/50"></div>
                      <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} font-medium`}>
                        {dbInfo?.name} <span className="font-mono">({dbInfo?.type})</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={toggleTheme}
                className={`p-2.5 ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700' : 'bg-gray-100 hover:bg-gray-200'} rounded-lg transition-all shadow-lg`}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-5 h-5 text-yellow-400" />
                ) : (
                  <Moon className="w-5 h-5 text-slate-700" />
                )}
              </button>
              <button
                onClick={handleNewChat}
                className={`px-4 py-2.5 ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700' : 'bg-gray-100 hover:bg-gray-200'} rounded-lg text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'} flex items-center gap-2 transition-all shadow-lg`}
              >
                <MessageSquarePlus className="w-4 h-4" />
                New Chat
              </button>
              <button
                onClick={handleDisconnect}
                className="px-4 py-2.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 rounded-lg text-sm font-bold text-white transition-all shadow-lg hover:shadow-xl"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        {renderSchemaExplorer()}

        <div 
          className="flex flex-col transition-all duration-300 relative"
          style={{ 
            width: activeVisualization 
              ? `${100 - vizWidth}%` 
              : sidebarOpen 
                ? `calc(100% - ${sidebarWidth}px)` 
                : '100%' 
          }}
        >
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-5xl mx-auto px-6 py-6">
              {messages.length === 0 || (messages.length === 1 && messages[0].type === 'system') ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-20">
                  <div className="w-20 h-20 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mb-6 shadow-2xl animate-pulse">
                    <Sparkles className="w-10 h-10 text-white" />
                  </div>
                  <h2 className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} mb-3`}>Start Querying</h2>
                  <p className={`${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} mb-8 text-lg`}>Ask questions and see beautiful visualizations</p>
                  
                  {suggestions.length > 0 && (
                    <div className="w-full max-w-3xl mt-8">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="p-2 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                          <Lightbulb className="w-5 h-5 text-white" />
                        </div>
                        <h3 className={`text-sm font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'}`}>Suggested Queries</h3>
                      </div>
                      <div className="grid gap-3">
                        {suggestions.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className={`w-full p-4 ${theme === 'dark' ? 'bg-slate-800/50 hover:bg-slate-700/50 border-slate-700' : 'bg-white hover:bg-gray-50 border-gray-200'} border hover:border-blue-500 rounded-xl text-left transition-all group shadow-lg hover:shadow-xl`}
                          >
                            <p className={`text-sm ${theme === 'dark' ? 'text-gray-300 group-hover:text-white' : 'text-gray-700 group-hover:text-gray-900'} transition-colors font-medium`}>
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
                    <div key={idx} className="mb-5">
                      {message.type === 'user' ? (
                        <div className="flex justify-end">
                          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-5 py-3 rounded-2xl rounded-tr-sm max-w-xl shadow-lg">
                            <p className="text-sm font-medium">{message.content}</p>
                          </div>
                        </div>
                      ) : message.type === 'system' ? (
                        <div className="flex justify-center">
                          <div className={`${theme === 'dark' ? 'bg-emerald-900/30 border-emerald-700/50' : 'bg-emerald-50 border-emerald-200'} border px-4 py-2 rounded-full shadow-lg`}>
                            <p className={`text-xs ${theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700'} font-semibold`}>{message.content}</p>
                          </div>
                        </div>
                      ) : message.type === 'error' ? (
                        <div className="flex justify-start">
                          <div className={`${theme === 'dark' ? 'bg-red-900/30 border-red-700' : 'bg-red-50 border-red-200'} border px-5 py-3 rounded-2xl rounded-tl-sm max-w-xl shadow-lg`}>
                            <p className={`text-sm ${theme === 'dark' ? 'text-red-200' : 'text-red-700'} font-medium`}>{message.content}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-start">
                          <div className={`${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} border px-5 py-4 rounded-2xl rounded-tl-sm max-w-3xl shadow-lg`}>
                            <p className={`text-sm ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'} mb-3 font-medium`}>{message.content.summary}</p>
                            {message.content.query && (
                              <div className="mt-3">
                                <div className="flex items-center justify-between mb-2">
                                  <span className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} font-bold flex items-center gap-1`}>
                                    <Code2 className="w-3 h-3" />
                                    Query
                                  </span>
                                  <button
                                    onClick={() => copyToClipboard(message.content.query)}
                                    className={`text-xs ${theme === 'dark' ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-900'} transition-colors flex items-center gap-1`}
                                  >
                                    <Copy className="w-3 h-3" />
                                    Copy
                                  </button>
                                </div>
                                <pre className={`${theme === 'dark' ? 'bg-slate-900 text-emerald-400' : 'bg-gray-50 text-emerald-600'} p-3 rounded-lg text-xs overflow-x-auto font-mono shadow-inner`}>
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
                    <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                      <Loader className="w-4 h-4 animate-spin" />
                      <span className="text-sm font-medium">Processing your query...</span>
                    </div>
                  )}
                  
                  {!loading && suggestions.length > 0 && messages.length > 1 && (
                    <div className={`mt-8 p-5 ${theme === 'dark' ? 'bg-slate-800/30 border-slate-700' : 'bg-gray-50 border-gray-200'} border rounded-xl shadow-lg`}>
                      <div className="flex items-center gap-2 mb-4">
                        <div className="p-1.5 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                          <Lightbulb className="w-4 h-4 text-white" />
                        </div>
                        <h3 className={`text-xs font-bold ${theme === 'dark' ? 'text-gray-200' : 'text-gray-800'}`}>What to ask next?</h3>
                      </div>
                      <div className="grid gap-2">
                        {suggestions.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className={`w-full p-3 ${theme === 'dark' ? 'bg-slate-800/50 hover:bg-slate-700/50 border-slate-700' : 'bg-white hover:bg-gray-50 border-gray-200'} border hover:border-blue-500 rounded-lg text-left transition-all group`}
                          >
                            <p className={`text-xs ${theme === 'dark' ? 'text-gray-400 group-hover:text-gray-300' : 'text-gray-600 group-hover:text-gray-900'} transition-colors font-medium`}>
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

          <div className={`${theme === 'dark' ? 'border-slate-700 bg-slate-900/95' : 'border-gray-200 bg-white/95'} border-t backdrop-blur-xl p-5 shadow-2xl`}>
            <div className="max-w-5xl mx-auto flex gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about your data or request a visualization..."
                disabled={loading}
                className={`flex-1 px-5 py-4 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400'} border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-lg font-medium`}
              />
              <button
                onClick={() => handleSubmit()}
                disabled={loading || !input.trim()}
                className="px-7 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 rounded-xl font-bold text-white transition-all shadow-lg hover:shadow-xl disabled:cursor-not-allowed"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {activeVisualization && (
          <div 
            className="relative"
            style={{ width: `${vizWidth}%` }}
          >
            {renderVisualization()}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;