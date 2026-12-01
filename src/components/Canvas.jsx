import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Node from './Node';
import { NODE_WIDTH, nodeHeight, portCenterY } from '../data/nodeLayout';

import { MIN_SCALE, MAX_SCALE, clampScale, zoomOffset } from '../data/canvasZoom';

const Canvas = ({
  graph,
  isViewOnly,
  scale = 1,
  onScaleChange,
  offset = { x: 0, y: 0 },
  onOffsetChange,
  onMouseDown,
  onSpaceKeyPress,
  onFitAll
}) => {
  const { nodes, links, setLinks, selectedNodeId, setSelectedNodeId, selectedLinkId, setSelectedLinkId, activeLink, setActiveLink } = graph;
  const { draggingNodeId, setDraggingNodeId, setNodes } = graph;
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const canvas = useRef(null);
  const pinchStart = useRef(null);

  const linkedInputs = useMemo(() => {
    const result = new Map();
    for (const { toNode, toPort } of links) {
      if (!result.has(toNode)) result.set(toNode, new Set());
      result.get(toNode).add(toPort);
    }
    return result;
  }, [links]);

  const getLinkKey = useCallback((l) => l.id ?? `${l.fromNode}-${l.fromPort}-${l.toNode}-${l.toPort}`, []);

  // Keyboard shortcuts for the graph
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.defaultPrevented || document.querySelector('dialog:modal')) return;
      // Space key for search modal
      if (e.code === 'Space' && onSpaceKeyPress && !isViewOnly && !['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        onSpaceKeyPress?.();
      }

      // Deletion logic
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isViewOnly) {
        if (!['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
          if (selectedLinkId) {
            e.preventDefault();
            setLinks(links.filter(l => getLinkKey(l) !== selectedLinkId));
            setSelectedLinkId(null);
          } else if (selectedNodeId) {
            e.preventDefault();
            graph.deleteNode(selectedNodeId);
            // selection clearing is handled inside deleteNode hook
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isViewOnly, onSpaceKeyPress, selectedLinkId, selectedNodeId, links, setLinks, setSelectedLinkId, getLinkKey, graph]);

  const toWorldPos = (clientX, clientY) => {
    const canvasEl = document.getElementById('graph-canvas');
    if (!canvasEl) return { x: clientX, y: clientY };
    const rect = canvasEl.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offset.x) / scale,
      y: (clientY - rect.top - offset.y) / scale
    };
  };

  const getPortPosWorld = (nodeId, portId, type) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return { x: 0, y: 0 };
    
    const ports = type === 'input' ? node.inputs : node.outputs;
    const index = ports.findIndex(p => p.id === portId);
    const safeIndex = index >= 0 ? index : 0;
    
    const x = type === 'input' ? node.x : node.x + NODE_WIDTH;
    const y = node.y + portCenterY(node, type, safeIndex);
    return { x, y };
  };

  const handleMouseMove = (e) => {
    const world = toWorldPos(e.clientX, e.clientY);

    if (draggingNodeId) {
      setNodes(nodes.map((node) => (
        node.id === draggingNodeId
          ? { ...node, x: world.x - dragOffset.x, y: world.y - dragOffset.y }
          : node
      )));
    }

    if (activeLink) {
      setActiveLink({ ...activeLink, mx: world.x, my: world.y });
    }
  };

  const handleMouseUp = (e) => {
    if (activeLink) {
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if (target && target.dataset.node && target.dataset.type !== activeLink.type) {
        const fromNode = activeLink.type === 'output' ? activeLink.nodeId : target.dataset.node;
        const fromPort = activeLink.type === 'output' ? activeLink.portId : target.dataset.port;
        const toNode = activeLink.type === 'input' ? activeLink.nodeId : target.dataset.node;
        const toPort = activeLink.type === 'input' ? activeLink.portId : target.dataset.port;

        const targetPort = nodes.find((node) => node.id === toNode)?.inputs.find((port) => port.id === toPort);
        const sameInput = (link) => link.toNode === toNode && link.toPort === toPort;
        const newLinks = links.filter((link) => !sameInput(link)
          || (targetPort?.multiInput && (link.fromNode !== fromNode || link.fromPort !== fromPort)));
        newLinks.push({ fromNode, fromPort, toNode, toPort });
        setLinks(newLinks);
      }
      setActiveLink(null);
    }

    setDraggingNodeId(null);
  };

  const zoomAt = useCallback((requestedScale, anchor, startScale = scale, startOffset = offset) => {
    const nextScale = clampScale(requestedScale);
    onScaleChange?.(nextScale);
    onOffsetChange?.(zoomOffset(startOffset, startScale, nextScale, anchor));
  }, [scale, offset, onScaleChange, onOffsetChange]);

  useEffect(() => {
    const element = canvas.current;
    const getAnchor = (event) => {
      const rect = element.getBoundingClientRect();
      return {
        x: Number.isFinite(event.clientX) ? event.clientX - rect.left : rect.width / 2,
        y: Number.isFinite(event.clientY) ? event.clientY - rect.top : rect.height / 2
      };
    };
    const handleWheel = (event) => {
      if (event.target.closest?.('[data-canvas-controls]') && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1;
      if (event.ctrlKey || event.metaKey) {
        if (!pinchStart.current) {
          zoomAt(scale * Math.exp(-event.deltaY * unit * 0.002), getAnchor(event));
        }
      } else {
        onOffsetChange?.({ x: offset.x - event.deltaX * unit, y: offset.y - event.deltaY * unit });
      }
    };

    const handlePinch = (event) => {
      event.preventDefault();
      if (event.type === 'gesturestart') {
        pinchStart.current = { scale, offset, anchor: getAnchor(event) };
      } else if (event.type === 'gestureend') {
        pinchStart.current = null;
      } else if (pinchStart.current && Number.isFinite(event.scale)) {
        const start = pinchStart.current;
        zoomAt(start.scale * event.scale, start.anchor, start.scale, start.offset);
      }
    };

    // Use non-passive listeners on the canvas so the gesture does not zoom the page.
    element.addEventListener('wheel', handleWheel, { passive: false });
    const pinchEvents = ['gesturestart', 'gesturechange', 'gestureend'];
    pinchEvents.forEach((type) => element.addEventListener(type, handlePinch, { passive: false }));
    return () => {
      element.removeEventListener('wheel', handleWheel);
      pinchEvents.forEach((type) => element.removeEventListener(type, handlePinch));
    };
  }, [scale, offset, zoomAt, onOffsetChange]);

  const setScaleClamped = (nextScale) => {
    const element = canvas.current;
    zoomAt(nextScale, { x: element.clientWidth / 2, y: element.clientHeight / 2 });
  };

  const handleSliderChange = (e) => {
    setScaleClamped(Number(e.target.value));
  };

  // Robust Collision Checker for Rectangular Segments
  const isSegmentBlocked = (p1, p2, excludeIds) => {
    const margin = 20; // Improved clearance
    const xMin = Math.min(p1.x, p2.x) - margin;
    const xMax = Math.max(p1.x, p2.x) + margin;
    const yMin = Math.min(p1.y, p2.y) - margin;
    const yMax = Math.max(p1.y, p2.y) + margin;

    return nodes.some(node => {
      if (excludeIds.includes(node.id)) return false;
      return xMax > node.x && xMin < (node.x + NODE_WIDTH) &&
             yMax > node.y && yMin < (node.y + nodeHeight(node));
    });
  };

  const renderSmartPath = (start, end, isSelected, fromNodeId, toNodeId, onSelect) => {
    const radius = 10;
    const hMargin = 40;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const sign = dy >= 0 ? 1 : -1;

    let midX = start.x + dx / 2;
    let foundPath = false;

    // Forward check
    if (dx > hMargin * 2) {
      const candidates = [
        start.x + dx / 2,
        start.x + hMargin,
        end.x - hMargin,
        start.x + dx * 0.2,
        start.x + dx * 0.8,
        start.x + dx * 0.1,
        start.x + dx * 0.9,
        start.x + 20,
        end.x - 20,
        start.x + dx * 0.4,
        start.x + dx * 0.6,
      ];

      for (const cx of candidates) {
        if (!isSegmentBlocked(start, { x: cx, y: start.y }, [fromNodeId, toNodeId]) &&
            !isSegmentBlocked({ x: cx, y: start.y }, { x: cx, y: end.y }, [fromNodeId, toNodeId]) &&
            !isSegmentBlocked({ x: cx, y: end.y }, end, [fromNodeId, toNodeId])) {
          midX = cx;
          foundPath = true;
          break;
        }
      }
    }

    let d;
    if (foundPath || dx > hMargin * 2) {
      const r = Math.min(radius, Math.abs(dy) / 2, Math.abs(midX - start.x), Math.abs(end.x - midX));
      d = `M ${start.x} ${start.y} 
                 L ${midX - (midX > start.x ? r : -r)} ${start.y} 
                 Q ${midX} ${start.y}, ${midX} ${start.y + sign * r} 
                 L ${midX} ${end.y - sign * r} 
                 Q ${midX} ${end.y}, ${midX + (end.x > midX ? r : -r)} ${end.y} 
                 L ${end.x} ${end.y}`;
    } else {
      const detour = 40;
      const x1 = start.x + detour;
      const x2 = end.x - detour;
      const midY = start.y + dy / 2;
      d = `M ${start.x} ${start.y} 
                 C ${x1} ${start.y}, ${x1} ${midY}, ${start.x + dx/2} ${midY} 
                 S ${x2} ${end.y}, ${end.x} ${end.y}`;
    }

    return (
      <g 
        onMouseDown={(e) => { e.stopPropagation(); onSelect(); }}
        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
        className="group"
      >
        {/** Hit Area (Invisible but clickable) */}
        <path 
          d={d}
          stroke="rgba(255,255,255,0.01)"
          strokeWidth={20}
          fill="none"
        />
        {/** Visible Path */}
        <path 
          d={d}
          stroke={isSelected ? "#3b82f6" : "#888"}
          strokeWidth={isSelected ? 4 : 2.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-all duration-150 group-hover:stroke-gray-300"
        />
      </g>
    );
  };


  return (
    <div 
      ref={canvas}
      id="graph-canvas"
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#1e1e1e] cursor-crosshair"
      style={{ backgroundImage: 'radial-gradient(#333 1px, transparent 1px)', backgroundSize: '30px 30px' }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseDown={(e) => {
        setSelectedNodeId(null);
        setSelectedLinkId(null);
        onMouseDown?.(e);
      }}
    >
      <div 
        className="absolute inset-0" 
        style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, transformOrigin: '0 0' }}
      >
        {/** Nodes rendered at zIndex 10 */}
        {nodes.map(node => (
          <Node 
            key={node.id} 
            node={node}
            linkedInputs={linkedInputs.get(node.id)}
            isSelected={selectedNodeId === node.id}
            isViewOnly={isViewOnly}
            onSelect={(e) => { 
              e.stopPropagation(); 
              setSelectedNodeId(node.id); 
              setSelectedLinkId(null); // Mutually exclusive
            }}
            onStartDrag={(e) => {
              if (isViewOnly) return;
              e.stopPropagation();
              const world = toWorldPos(e.clientX, e.clientY);
              setSelectedNodeId(node.id);
              setSelectedLinkId(null);
              setDraggingNodeId(node.id);
              setDragOffset({ x: world.x - node.x, y: world.y - node.y });
            }}
            onStartLink={(e, nId, pId, type) => {
              if(isViewOnly) return;
              e.stopPropagation();
              
              // Re-plugging logic: if dragging from an input port that has a link, detach it.
              if (type === 'input' && !node.inputs.find((port) => port.id === pId)?.multiInput) {
                const existing = links.find(l => l.toNode === nId && l.toPort === pId);
                if (existing) {
                  setLinks(links.filter(l => l !== existing));
                  // Immediately start active link from the OTHER end (output)
                  const world = toWorldPos(e.clientX, e.clientY);
                  setActiveLink({ 
                    nodeId: existing.fromNode, 
                    portId: existing.fromPort, 
                    type: 'output', 
                    mx: world.x, 
                    my: world.y 
                  });
                  return;
                }
              }

              const world = toWorldPos(e.clientX, e.clientY);
              setActiveLink({ nodeId: nId, portId: pId, type, mx: world.x, my: world.y });
            }}
          />
        ))}

        {/** SVG overlay for links - high z-index and absolute mask */}
        <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 1000 }}>
          <defs>
            <mask id="nodes-mask">
              <rect x="-100000" y="-100000" width="200000" height="200000" fill="white" />
              {nodes.map(node => {
                return (
                  <rect 
                    key={node.id}
                    x={node.x - 4} 
                    y={node.y - 4} 
                    width={NODE_WIDTH + 8}
                    height={nodeHeight(node) + 8}
                    rx={12}
                    fill="black" 
                  />
                );
              })}
            </mask>
          </defs>
          <g mask="url(#nodes-mask)">
            {links.map((link, i) => {
              const start = getPortPosWorld(link.fromNode, link.fromPort, 'output');
              const end = getPortPosWorld(link.toNode, link.toPort, 'input');
              
              const linkKey = getLinkKey(link);
              const isSel = selectedLinkId === linkKey || selectedNodeId === link.fromNode || selectedNodeId === link.toNode;
              
              return (
                <React.Fragment key={i}>
                  {renderSmartPath(
                    start, 
                    end, 
                    isSel, 
                    link.fromNode, 
                    link.toNode,
                    () => {
                      setSelectedLinkId(linkKey);
                      setSelectedNodeId(null);
                    }
                  )}
                </React.Fragment>
              );
            })}
            {activeLink && (() => {
              const start = getPortPosWorld(activeLink.nodeId, activeLink.portId, activeLink.type);
              const isFromIn = activeLink.type === 'input';
              const s = isFromIn ? { x: activeLink.mx, y: activeLink.my } : start;
              const e = isFromIn ? start : { x: activeLink.mx, y: activeLink.my };
              const dx = e.x - s.x;
              const cp1x = s.x + Math.max(30, dx / 2);
              const cp2x = e.x - Math.max(30, dx / 2);
              return (
                <path 
                  d={`M ${s.x} ${s.y} C ${cp1x} ${s.y}, ${cp2x} ${e.y}, ${e.x} ${e.y}`}
                  stroke="#fbbf24" strokeWidth={3} strokeDasharray="5,5" fill="none"
                />
              );
            })()}
          </g>
        </svg>
      </div>
      
      <div data-canvas-controls onMouseDown={(event) => event.stopPropagation()}
        className="absolute bottom-2 left-2 z-[2000] flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1.5 px-2 py-1.5 sm:bottom-4 sm:left-4 bg-black/55 border border-[#444] rounded text-[11px] text-[#cfcfcf] backdrop-blur-sm">
        <button
          className="px-2 h-6 rounded bg-[#2b2b2b] border border-[#555] hover:bg-[#3a3a3a] text-[10px]"
          onClick={() => onFitAll && onFitAll()}
          title="Fit All"
          type="button"
        >
          Fit
        </button>
        <button
          className="w-6 h-6 rounded bg-[#2b2b2b] border border-[#555] hover:bg-[#3a3a3a] text-xs"
          onClick={() => setScaleClamped(scale / 1.25)}
          title="Zoom Out"
          type="button"
        >
          -
        </button>
        <input
          type="range"
          min={MIN_SCALE}
          max={MAX_SCALE}
          step="any"
          value={scale}
          onChange={handleSliderChange}
          className="w-16 min-w-0 accent-blue-500 sm:w-28"
          aria-label="Zoom"
        />
        <button
          className="w-6 h-6 rounded bg-[#2b2b2b] border border-[#555] hover:bg-[#3a3a3a] text-xs"
          onClick={() => setScaleClamped(scale * 1.25)}
          title="Zoom In"
          type="button"
        >
          +
        </button>
        <button
          className="px-2 h-6 rounded bg-[#2b2b2b] border border-[#555] hover:bg-[#3a3a3a] text-[10px]"
          onClick={() => setScaleClamped(1)}
          title="Reset Zoom"
          type="button"
        >
          100%
        </button>
        <span className="min-w-[44px] text-right">{Math.round(scale * 100)}%</span>
      </div>
    </div>
  );
};

export default Canvas;
