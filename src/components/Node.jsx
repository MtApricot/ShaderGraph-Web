import React from 'react';
import { formatBlenderValue } from '../data/blenderNodes';
import { blenderColorToHex, isBlenderColorPort } from '../data/blenderColor';
import { NODE_WIDTH, nodeHeaderHeight, usesStackedPorts } from '../data/nodeLayout';

function NodePort({ port, nodeId, direction, onStartLink, showValue, stacked, activeTarget, editable }) {
  const output = direction === 'output';
  const value = showValue ? port.defaultValue : undefined;
  const isColor = value !== undefined && isBlenderColorPort(port);
  const vector = Array.isArray(value) && !isColor;
  const highlighted = activeTarget?.nodeId === nodeId && activeTarget.portId === port.id
    && activeTarget.type === direction;
  const description = value === undefined ? port.name : `${port.name} · ${formatBlenderValue(value)}`;

  return (
    <div
      className={`relative flex h-6 items-center gap-1.5 px-2 text-[11px] ${output ? 'justify-end' : ''} ${editable ? 'cursor-crosshair hover:bg-white/5' : ''} ${highlighted ? 'bg-blue-500/25' : ''}`}
      title={description}
      data-node={nodeId} data-port={port.id} data-type={direction}
      onPointerDown={editable ? (event) => onStartLink(event, nodeId, port.id, direction) : undefined}
    >
      <span aria-hidden="true"
        className={`absolute ${output ? '-right-3' : '-left-3'} flex h-6 w-6 items-center justify-center`}>
        <span className={`h-3 w-3 rounded-full border-2 border-[#1e1e1e] ${highlighted ? 'bg-blue-300 ring-2 ring-blue-500' : 'bg-[#888]'}`} />
      </span>
      <div className={`flex min-w-0 flex-1 ${vector && stacked ? 'flex-col justify-center gap-0' : 'items-center gap-1.5'} ${output ? 'text-right' : ''}`}>
        <span className="min-w-0 flex-1 truncate leading-3 text-[#e5e5e5]">{port.name}</span>
        {isColor ? (
          <span className="h-4 w-9 shrink-0 rounded border border-white/25"
            style={{ backgroundColor: blenderColorToHex(value) }} />
        ) : value !== undefined && (
          <span className={`shrink-0 rounded bg-[#222] px-1.5 font-mono font-semibold leading-3 tabular-nums text-white ${vector ? 'truncate text-[10px]' : 'max-w-[120px] truncate py-0.5 text-xs'}`}>
            {formatBlenderValue(value)}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Node({ node, isSelected, onSelect, onStartDrag, onStartLink, linkedInputs, activeTarget, isViewOnly }) {
  const stacked = usesStackedPorts(node);
  const inputs = node.inputs.map((port) => (
    <NodePort key={port.id} port={port} nodeId={node.id} direction="input"
      showValue={!linkedInputs?.has(port.id)} stacked={stacked} activeTarget={activeTarget} editable={!isViewOnly} onStartLink={onStartLink} />
  ));
  const outputs = node.outputs.map((port) => (
    <NodePort key={port.id} port={port} nodeId={node.id} direction="output"
      showValue stacked={stacked} activeTarget={activeTarget} editable={!isViewOnly} onStartLink={onStartLink} />
  ));

  return (
    <div className={`node absolute cursor-grab rounded-lg border-2 bg-[#333] shadow-xl active:cursor-grabbing ${isSelected ? 'border-blue-500' : 'border-[#444]'}`}
      style={{ left: node.x, top: node.y, zIndex: 10, width: NODE_WIDTH }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        onSelect(event);
        onStartDrag?.(event);
      }}>
      <div className="flex items-center rounded-t-md px-3 text-xs font-bold text-white"
        style={{ backgroundColor: node.color || '#d97706', height: nodeHeaderHeight }}>
        <span className="truncate" title={node.title}>{node.title}</span>
      </div>
      {stacked ? (
        <div className="flex flex-col gap-2 py-2">{outputs}{inputs}</div>
      ) : (
        <div className="flex py-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2">{inputs}</div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">{outputs}</div>
        </div>
      )}
    </div>
  );
}
