'use client';
import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, ReactFlowProvider, useNodesInitialized, useReactFlow, useEdgesState, useNodesState } from '@xyflow/react';
import '@xyflow/react/style.css';
import { Status } from '@/components/kit';
import { agentTitle } from '@/lib/agents';
import { before, link, places, remove, stepName, unlink } from './model';
import s from './Workflows.module.css';

const Ctx = createContext(null);
function StepNode({ id, selected: picked }) {
  const { stages, agents, selected, problemKeys } = useContext(Ctx); const st = stages.find((x) => x.key === id); if (!st) return null;
  const missing = st.agent && agents && !agents.some((a) => a.name === st.agent);
  return (
    <div className={`${s.node} ${picked ? s.held : ''} ${selected === id ? s.on : ''} ${problemKeys.has(id) ? s.bad : ''}`}>
      <Handle type="target" position={Position.Left} />
      {st.gate === 'approval' && <Status tone="turn" pill>You approve first</Status>}
      <b>{stepName(st.id)}</b>
      <small>{missing ? `“${st.agent}” does not exist` : st.agent ? agentTitle(st.agent) : st.tool ? 'Runs a script' : 'No agent yet'}</small>
      {st.outputs.length > 0 && <span className={s.nodeFiles}>{st.outputs.map((o) => o.file).join(', ')}</span>}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
/** Shows the whole map once the steps have their size, and again after “Tidy up”. */
const FIT = { padding: '32px', maxZoom: 1 };
function Fit({ stamp }) {
  const ready = useNodesInitialized(); const { fitView } = useReactFlow();
  useEffect(() => { if (!ready) return undefined; const t = setTimeout(() => fitView(FIT), 60); return () => clearTimeout(t); }, [ready, stamp, fitView]);
  return null;
}
const nodeTypes = { step: StepNode };

/** The steps as a map: drag to place, connect the right dot of a step to the left dot of the next, Delete removes. */
export default function Graph({ stages, setStages, layout, setLayout, selected, onSelect, agents, problemKeys, onLost, fit }) {
  const place = useMemo(() => places(stages), [stages]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  useEffect(() => { setNodes((old) => stages.map((x) => { const had = old.find((n) => n.id === x.key); return had ? { ...had, position: layout?.[x.key] || had.position } : { id: x.key, type: 'step', position: layout?.[x.key] || place[x.key], data: {} }; })); }, [stages, layout, place, setNodes]);
  const made = useMemo(() => stages.flatMap((x) => x.needs.filter((k) => stages.some((y) => y.key === k)).map((k) => {
    const files = x.inputs.filter((r) => r.startsWith(`${k}.`)).map((r) => r.split('.').at(-1));
    return { id: `${k}->${x.key}`, source: k, target: x.key, label: files.join(', ') || 'folder only', markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 }, className: files.length ? '' : s.thin };
  })), [stages]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  useEffect(() => setEdges((old) => made.map((e) => ({ ...e, selected: !!old.find((x) => x.id === e.id)?.selected }))), [made, setEdges]);
  return (
    <ReactFlowProvider>
      <Ctx.Provider value={{ stages, agents, selected, problemKeys }}>
        <div className={s.graph}>
          {(nodes.length > 0 || !stages.length) && <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
            onNodeDragStop={(_, __, moved) => setLayout((l) => ({ ...l, ...Object.fromEntries((moved || []).map((n) => [n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }])) }))}
            onConnect={(c) => { if (c.source !== c.target && !before(stages, c.source).has(c.target)) setStages((l) => link(l, c.source, c.target)); else onLost(null, 'That would make a loop: the steps would wait for each other.'); }}
            onEdgesDelete={(l) => setStages((x) => l.reduce((a, e) => unlink(a, e.source, e.target), x))}
            onNodesDelete={(l) => { let lost = []; const next = l.reduce((a, n) => { const r = remove(a, n.id); lost = [...lost, ...r.lost]; return r.stages; }, stages); setStages(() => next); onLost(lost, l.length === 1 ? 'Step removed.' : `${l.length} steps removed.`); }}
            onNodeClick={(_, n) => onSelect(n.id)} fitView fitViewOptions={FIT} minZoom={0.15} deleteKeyCode={['Backspace', 'Delete']} proOptions={{ hideAttribution: true }}>
            <Fit stamp={fit} />
            <Background gap={20} size={1} color="#dfe2ec" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor="#c9d1ee" maskColor="rgba(243,244,249,.7)" />
          </ReactFlow>}
        </div>
      </Ctx.Provider>
    </ReactFlowProvider>
  );
}
