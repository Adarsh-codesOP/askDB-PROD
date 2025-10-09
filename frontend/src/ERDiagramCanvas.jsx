import { useEffect, useRef } from 'react';

const ERDiagramCanvas = ({ dbInfo, isOpen, onClose }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // Set up canvas with full height and log dbInfo
  useEffect(() => {
    if (containerRef.current && isOpen) {
      containerRef.current.style.height = '100%';
    }
    
    // Log dbInfo for debugging
    if (isOpen && dbInfo) {
      console.log("ER Diagram opened with data:", dbInfo);
    }
  }, [isOpen, dbInfo]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    if (!dbInfo || !dbInfo.tables || !Array.isArray(dbInfo.tables)) {
      // Handle the case when dbInfo or tables is not available
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '16px Arial';
      ctx.fillStyle = '#666';
      ctx.textAlign = 'center';
      ctx.fillText('No database schema available', canvas.width / 2, canvas.height / 2);
      return;
    }
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let DPR = window.devicePixelRatio || 1;
    
    // Enhanced model data with console logging for debugging
    console.log("Drawing ER diagram with data:", dbInfo);
    const model = {
      tables: dbInfo.tables.map(t => t.name || ''),
      columns: {},
      foreign_keys: [],
      primary_keys: {}
    };
    
    // Populate columns and identify primary keys
    dbInfo.tables.forEach(table => {
      if (table && table.name && Array.isArray(table.columns)) {
        model.columns[table.name] = table.columns.map(col => ({
          name: col.name || 'unnamed',
          type: col.type || col.data_type || 'unknown',
          primary_key: col.primary_key || col.is_primary_key || false,
          foreign_key: col.foreign_key || col.is_foreign_key || false,
          nullable: col.nullable !== undefined ? col.nullable : true
        }));
        
        // Track primary keys for better relationship visualization
        const primaryKeys = table.columns.filter(col => col.primary_key || col.is_primary_key).map(col => col.name);
        if (primaryKeys.length > 0) {
          model.primary_keys[table.name] = primaryKeys;
        }
      } else {
        // Create empty columns array if table.columns is undefined
        model.columns[table.name || 'unnamed'] = [];
      }
    });
    
    // Populate foreign keys if available
    if (dbInfo.foreign_keys && Array.isArray(dbInfo.foreign_keys)) {
      model.foreign_keys = dbInfo.foreign_keys.filter(fk => {
        return fk && fk.from_table && fk.from_column && fk.to_table && fk.to_column;
      });
    } else {
      // Enhanced foreign key inference
      dbInfo.tables.forEach(table => {
        if (table && table.name && Array.isArray(table.columns)) {
          table.columns.forEach(col => {
            // Check for explicit foreign key flag
            if (col.foreign_key && col.references_table && col.references_column) {
              model.foreign_keys.push({
                from_table: table.name,
                from_column: col.name,
                to_table: col.references_table,
                to_column: col.references_column
              });
            } 
            // Infer from naming convention
            else if (col && col.name && (col.name.endsWith('_id') || col.name.includes('_fk_'))) {
              // Try to extract table name from column name
              let targetTable = col.name.replace('_id', '').replace('_fk_', '');
              
              // Check if the target table exists
              if (model.tables.includes(targetTable)) {
                // Find the primary key of the target table, default to 'id'
                const targetPrimaryKey = model.primary_keys[targetTable] ? 
                  model.primary_keys[targetTable][0] : 'id';
                
                model.foreign_keys.push({
                  from_table: table.name,
                  from_column: col.name,
                  to_table: targetTable,
                  to_column: targetPrimaryKey
                });
              }
            }
          });
        }
      });
    }
    
    // Layout/Interaction state
    let scale = 1; // zoom
    let pan = { x: 20, y: 20 };
    let isPanning = false;
    let lastPan = { x: 0, y: 0 };
    
    let tables = []; // visual objects: {name,x,y,w,h,cols}
    let dragging = null; // {table,offsetX,offsetY}
    
    // Resize canvas
    function resize() {
      if (!canvas || !containerRef.current) return;
      
      canvas.width = containerRef.current.clientWidth * DPR;
      canvas.height = containerRef.current.clientHeight * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      draw();
    }
    
    // Utilities
    function measureTable(table) {
      const padding = 12;
      const colHeight = 18;
      const titleHeight = 26;
      const width = Math.max(160, 14 + Math.max(...(table.cols.map(c => (c.name + ':' + c.type).length)), 10) * 7);
      const height = padding * 2 + titleHeight + table.cols.length * colHeight;
      return { w: width, h: height, padding, colHeight, titleHeight };
    }
    
    function clear() { 
      ctx.clearRect(0, 0, canvas.width / DPR, canvas.height / DPR); 
    }
    
    function worldToScreen(pt) { 
      return { x: (pt.x + pan.x) * scale, y: (pt.y + pan.y) * scale }; 
    }
    
    function screenToWorld(pt) { 
      return { x: pt.x / scale - pan.x, y: pt.y / scale - pan.y }; 
    }
    
    function draw() {
      clear();
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(pan.x, pan.y);
    
      // draw links first
      ctx.lineWidth = 1 / scale;
      for (const fk of model.foreign_keys) {
        const from = tables.find(t => t.name === fk.from_table);
        const to = tables.find(t => t.name === fk.to_table);
        if (!from || !to) continue;
        
        // Calculate better connection points based on table positions
        let fromX, fromY, toX, toY;
        
        // Determine the best sides to connect based on relative positions
        if (from.x + from.w < to.x) {
          // from is to the left of to
          fromX = from.x + from.w;
          fromY = from.y + from.h / 2;
          toX = to.x;
          toY = to.y + to.h / 2;
        } else if (to.x + to.w < from.x) {
          // from is to the right of to
          fromX = from.x;
          fromY = from.y + from.h / 2;
          toX = to.x + to.w;
          toY = to.y + to.h / 2;
        } else if (from.y + from.h < to.y) {
          // from is above to
          fromX = from.x + from.w / 2;
          fromY = from.y + from.h;
          toX = to.x + to.w / 2;
          toY = to.y;
        } else {
          // from is below to
          fromX = from.x + from.w / 2;
          fromY = from.y;
          toX = to.x + to.w / 2;
          toY = to.y + to.h;
        }
        
        const fromCenter = { x: fromX, y: fromY };
        const toCenter = { x: toX, y: toY };
        
        // Draw the link with the foreign key information
        drawLink(ctx, fromCenter, toCenter, fk);
      }
    
      // draw tables
      for (const t of tables) {
        drawTable(ctx, t);
      }
    
      ctx.restore();
    }
    
    function drawLink(ctx, a, b, fk) {
      const cpOffset = Math.max(40, Math.abs(b.x - a.x) / 2);
      
      // Draw the connection line
      ctx.beginPath();
      ctx.strokeStyle = '#9aa6b2';
      ctx.lineWidth = 1.5 / scale;
      ctx.moveTo(a.x, a.y);
      ctx.bezierCurveTo(a.x + cpOffset, a.y, b.x - cpOffset, b.y, b.x, b.y);
      ctx.stroke();
      
      // Draw arrow head at b
      drawArrow(ctx, a, b);
      
      // Draw relationship label
      if (fk) {
        const mid = { 
          x: (a.x + b.x) / 2, 
          y: (a.y + b.y) / 2 
        };
        
        // Background for better readability
        const labelText = `${fk.from_column} → ${fk.to_column}`;
        const textWidth = ctx.measureText(labelText).width + 10;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(mid.x - textWidth/2, mid.y - 15, textWidth, 20);
        
        // Text
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `${11 / scale}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText(labelText, mid.x, mid.y);
        ctx.textAlign = 'left';
      }
    }
    
    function drawArrow(ctx, a, b) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const size = 8 / scale;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.fillStyle = '#c026d3';
      ctx.moveTo(-size, -size / 1.8);
      ctx.lineTo(0, 0);
      ctx.lineTo(-size, size / 1.8);
      ctx.fill();
      ctx.restore();
    }
    
    function roundRect(ctx, x, y, w, h, r, topLeft = true, topRight = true, bottomRight = true, bottomLeft = true) {
      ctx.beginPath();
      ctx.moveTo(x + (topLeft ? r : 0), y);
      ctx.lineTo(x + w - (topRight ? r : 0), y);
      if (topRight) ctx.arcTo(x + w, y, x + w, y + r, r);
      else ctx.lineTo(x + w, y);
      
      ctx.lineTo(x + w, y + h - (bottomRight ? r : 0));
      if (bottomRight) ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      else ctx.lineTo(x + w, y + h);
      
      ctx.lineTo(x + (bottomLeft ? r : 0), y + h);
      if (bottomLeft) ctx.arcTo(x, y + h, x, y + h - r, r);
      else ctx.lineTo(x, y + h);
      
      ctx.lineTo(x, y + (topLeft ? r : 0));
      if (topLeft) ctx.arcTo(x, y, x + r, y, r);
      else ctx.lineTo(x, y);
      
      ctx.closePath();
    }
    
    function drawTable(ctx, t) {
      // background
      ctx.fillStyle = '#061021';
      roundRect(ctx, t.x, t.y, t.w, t.h, 6);
      ctx.fill();
    
      // header
      ctx.fillStyle = '#0ea5a4';
      roundRect(ctx, t.x, t.y, t.w, t.titleHeight, 6, true, false, false, false);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${14 / scale}px Arial`;
      ctx.fillText(t.name, t.x + 8, t.y + t.titleHeight - 8);
    
      // columns
      ctx.font = `${12 / scale}px Arial`;
      for (let i = 0; i < t.cols.length; i++) {
        const y = t.y + t.titleHeight + 8 + i * t.colHeight;
        const col = t.cols[i];
        
        // Highlight primary and foreign keys
        if (col.primary_key) {
          ctx.fillStyle = '#3b82f6'; // Blue for primary keys
          ctx.fillRect(t.x + 4, y - 10, 4, 4);
        } else if (col.foreign_key) {
          ctx.fillStyle = '#c026d3'; // Purple for foreign keys
          ctx.fillRect(t.x + 4, y - 10, 4, 4);
        }
        
        // Column name with type
        ctx.fillStyle = col.primary_key ? '#3b82f6' : col.foreign_key ? '#c026d3' : '#fff';
        ctx.fillText(col.name, t.x + 12, y);
        
        // Type with smaller font
        ctx.fillStyle = '#9ca3af';
        ctx.font = `${10 / scale}px Arial`;
        ctx.fillText(col.type, t.x + 12 + ctx.measureText(col.name + ' ').width, y);
        ctx.font = `${12 / scale}px Arial`;
        
        // Not null indicator
        if (col.nullable === false) {
          ctx.fillStyle = '#ef4444';
          ctx.fillText('*', t.x + t.w - 15, y);
        }
      }
      
      // border
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1 / scale;
      ctx.strokeRect(t.x, t.y, t.w, t.h);
    }
    
    // Build visual tables with improved layout
    function buildTablesFromModel() {
      tables = [];
      const gap = 60;
      const maxWidth = containerRef.current ? containerRef.current.clientWidth * 0.8 : 800;
      
      // First pass: create table objects and measure them
      for (const name of model.tables) {
        const cols = model.columns[name] || [];
        const t = { name, cols: cols, x: 0, y: 0, w: 0, h: 0 };
        const dims = measureTable({ cols: cols, name });
        t.w = dims.w;
        t.h = dims.h;
        t.colHeight = dims.colHeight;
        t.titleHeight = dims.titleHeight;
        tables.push(t);
      }
      
      // Sort tables by their relationships (tables with more relationships first)
      const relationshipCount = {};
      model.tables.forEach(tableName => {
        relationshipCount[tableName] = 0;
      });
      
      model.foreign_keys.forEach(fk => {
        relationshipCount[fk.from_table] = (relationshipCount[fk.from_table] || 0) + 1;
        relationshipCount[fk.to_table] = (relationshipCount[fk.to_table] || 0) + 1;
      });
      
      tables.sort((a, b) => {
        return (relationshipCount[b.name] || 0) - (relationshipCount[a.name] || 0);
      });
      
      // Second pass: position tables in a smarter grid
      let x = 20, y = 20;
      const rowHeight = Math.max(...tables.map(t => t.h)) + gap;
      
      tables.forEach(table => {
        // Check if this table would overflow the row
        if (x + table.w > maxWidth) {
          x = 20;
          y += rowHeight;
        }
        
        table.x = x;
        table.y = y;
        x += table.w + gap;
      });
      
      draw();
    }
    
    // Auto layout (simple force-like horizontal grouping by foreign keys)
    function autoLayout() {
      // naive approach: place referenced tables to the right of their targets
      const positions = {};
      const baseX = 20;
      const baseY = 20;
      const stepX = 260;
      const stepY = 160;
      // start with independent tables
      let placed = new Set();
    
      function place(name, lvl) {
        if (placed.has(name)) return;
        placed.add(name);
        positions[name] = { x: baseX + lvl * stepX, y: baseY + (Object.keys(positions).length % 4) * stepY };
        // place children
        const children = model.foreign_keys.filter(fk => fk.to_table === name).map(fk => fk.from_table);
        for (const c of children) place(c, lvl + 1);
      }
    
      // find roots (tables that are not referencing anyone)
      const referenced = new Set(model.foreign_keys.map(f => f.from_table));
      const roots = model.tables.filter(t => !referenced.has(t));
      for (const r of roots) place(r, 0);
      // any unplaced tables
      for (const t of model.tables) if (!placed.has(t)) place(t, 0);
    
      // apply positions to visual tables
      for (const vt of tables) { if (positions[vt.name]) { vt.x = positions[vt.name].x; vt.y = positions[vt.name].y; } }
      draw();
    }
    
    // Event handlers
    function handleMouseDown(ev) {
      const rect = canvas.getBoundingClientRect();
      const pos = { x: (ev.clientX - rect.left), y: (ev.clientY - rect.top) };
      const world = screenToWorld(pos);
      // check table hit (reverse order)
      for (let i = tables.length - 1; i >= 0; i--) {
        const t = tables[i];
        if (world.x >= t.x && world.x <= t.x + t.w && world.y >= t.y && world.y <= t.y + t.h) {
          dragging = { table: t, ox: world.x - t.x, oy: world.y - t.y };
          // bring to front
          tables.splice(i, 1);
          tables.push(t);
          draw();
          return;
        }
      }
      // start panning with middle button or shift+drag
      if (ev.button === 1 || ev.shiftKey) {
        isPanning = true;
        lastPan = { x: ev.clientX, y: ev.clientY };
      }
    }
    
    function handleMouseMove(ev) {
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
    }
    
    function handleMouseUp() {
      dragging = null;
      isPanning = false;
    }
    
    function handleWheel(ev) {
      ev.preventDefault();
      // zoom to cursor
      const rect = canvas.getBoundingClientRect();
      const cursor = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      const before = screenToWorld(cursor);
      const delta = -ev.deltaY * 0.001;
      const newScale = Math.min(3, Math.max(0.3, scale * (1 + delta)));
      scale = newScale;
      const after = screenToWorld(cursor);
      // adjust pan so the point under cursor stays
      pan.x += (before.x - after.x);
      pan.y += (before.y - after.y);
      draw();
    }
    
    function handleContextMenu(ev) {
      ev.preventDefault();
      resetView();
      draw();
    }
    
    function resetView() {
      scale = 1;
      pan = { x: 20, y: 20 };
    }
    
    // Initialize
    resize();
    buildTablesFromModel();
    autoLayout(); // Auto layout on initial render
    
    // Add event listeners
    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('resize', resize);
    
    // Cleanup
    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, dbInfo]);

  return (
    <div 
      ref={containerRef}
      className={`w-full h-full ${isOpen ? 'block' : 'hidden'}`}
    >
      <canvas 
        ref={canvasRef} 
        className="w-full h-full"
        style={{ cursor: 'grab' }}
      />
      <div className="absolute bottom-4 right-4 bg-gray-900/80 p-2 rounded-lg text-xs text-gray-400 backdrop-blur-sm">
        <div>Pan: Click and drag</div>
        <div>Zoom: Mouse wheel</div>
      </div>
    </div>
  );
};

export default ERDiagramCanvas;