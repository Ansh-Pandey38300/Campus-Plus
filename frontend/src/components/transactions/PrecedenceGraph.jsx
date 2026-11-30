import { useMemo } from 'react';

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
} from '@xyflow/react';

import '@xyflow/react/dist/style.css';

export default function PrecedenceGraph({
  graph,
  hasCycle,
}) {
  const { nodes, edges } = useMemo(() => {

    const graphNodes = graph?.nodes || [];
    const graphEdges = graph?.edges || [];

    const total = graphNodes.length;

    const radius = Math.max(
      140,
      total * 32
    );

    const center = radius + 100;

    const flowNodes = graphNodes.map(
      (node, index) => {

        const angle =
          (2 * Math.PI * index) /
          Math.max(total, 1);

        return {
          id: node.id,

          data: {
            label: node.label || node.id,
          },

          position: {
            x: total === 1
              ? center
              : center + radius * Math.cos(angle),

            y: total === 1
              ? center
              : center + radius * Math.sin(angle),
          },

          style: {
            width: 85,
            height: 85,
            borderRadius: '50%',
            background: '#2563eb',
            color: '#ffffff',
            border: '3px solid #93c5fd',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 20,
            fontWeight: 700,
          },
        };
      }
    );

    const flowEdges = graphEdges.map(
      (edge, index) => {

        const reverseExists = graphEdges.some(
          other =>
            other.source === edge.target &&
            other.target === edge.source
        );

        return {
          id: `edge-${index}`,

          source: edge.source,

          target: edge.target,

          type: reverseExists
            ? 'default'
            : 'straight',

          animated: true,

          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#475569',
            width: 22,
            height: 22,
          },

          style: {
            stroke: '#475569',
            strokeWidth: 2.5,
          },
        };
      }
    );

    return {
      nodes: flowNodes,
      edges: flowEdges,
    };

  }, [graph]);

  if (!nodes.length) {
    return (
      <section className="rounded-2xl border bg-white p-6">

        <h2 className="text-xl font-bold">
          Precedence Graph
        </h2>

        <p className="mt-3 text-slate-500">
          Analyze a schedule to generate its graph.
        </p>

      </section>
    );
  }

  return (
    <section className="rounded-2xl border bg-white p-6 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h2 className="text-xl font-bold">
            Precedence Graph
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Directed dependencies between transactions
          </p>

        </div>

        <span
          className={
            hasCycle
              ? 'rounded-lg bg-red-100 px-4 py-2 font-semibold text-red-700'
              : 'rounded-lg bg-green-100 px-4 py-2 font-semibold text-green-700'
          }
        >
          {hasCycle
            ? 'Cycle Detected'
            : 'Acyclic Graph'}
        </span>

      </div>

      <div
        className="mt-6 overflow-hidden rounded-xl border"
        style={{ height: 450 }}
      >

        <ReactFlow
          key={JSON.stringify(graph)}
          defaultNodes={nodes}
          defaultEdges={edges}
          fitView
          nodesConnectable={false}
          elementsSelectable
          minZoom={0.1}
          maxZoom={3}
        >

          <Background />

          <Controls />

          <MiniMap />

        </ReactFlow>

      </div>

      <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm">

        <p>
          <strong>Vertices:</strong>
          {' '}
          {nodes.length}
        </p>

        <p className="mt-2">
          <strong>Directed Edges:</strong>
          {' '}
          {edges.length}
        </p>

        <p className="mt-2">
          <strong>Conclusion:</strong>
          {' '}
          {hasCycle
            ? 'The precedence graph contains a cycle. The schedule is not conflict serializable.'
            : 'The precedence graph is acyclic. The schedule is conflict serializable.'}
        </p>

      </div>

    </section>
  );
}