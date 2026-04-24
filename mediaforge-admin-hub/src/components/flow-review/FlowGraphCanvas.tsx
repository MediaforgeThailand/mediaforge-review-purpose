import { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node as RFNode,
  type Edge as RFEdge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

interface GraphNode {
  id: string;
  type?: string;
  data?: Record<string, any>;
  position?: { x: number; y: number };
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// Map node type → tailwind background class for visual differentiation
function nodeColors(type?: string): { bg: string; border: string } {
  switch (type) {
    case "inputNode":
      return { bg: "hsl(217 91% 60% / 0.15)", border: "hsl(217 91% 60%)" };
    case "outputNode":
      return { bg: "hsl(142 71% 45% / 0.15)", border: "hsl(142 71% 45%)" };
    case "bananaProNode":
    case "nanoBananaNode":
      return { bg: "hsl(38 92% 50% / 0.15)", border: "hsl(38 92% 50%)" };
    case "videoNode":
    case "veo3Node":
      return { bg: "hsl(271 81% 56% / 0.15)", border: "hsl(271 81% 56%)" };
    case "audioNode":
    case "audioMergeNode":
      return { bg: "hsl(330 81% 60% / 0.15)", border: "hsl(330 81% 60%)" };
    case "chatNode":
    case "llmNode":
      return { bg: "hsl(189 94% 43% / 0.15)", border: "hsl(189 94% 43%)" };
    default:
      return { bg: "hsl(var(--muted))", border: "hsl(var(--border))" };
  }
}

export function FlowGraphCanvas({ nodes, edges }: Props) {
  const rfNodes = useMemo<RFNode[]>(
    () =>
      nodes.map((n) => {
        const c = nodeColors(n.type);
        const label = n.data?.label ?? n.data?.nodeName ?? n.type ?? n.id.slice(0, 6);
        return {
          id: n.id,
          position: n.position ?? { x: 0, y: 0 },
          data: { label: `${label}\n(${n.type ?? "node"})` },
          style: {
            background: c.bg,
            border: `1.5px solid ${c.border}`,
            borderRadius: 8,
            color: "hsl(var(--foreground))",
            fontSize: 11,
            padding: 8,
            minWidth: 140,
            whiteSpace: "pre-line",
            textAlign: "center" as const,
            fontFamily: "var(--font-sans, ui-sans-serif)",
          },
        };
      }),
    [nodes],
  );

  const rfEdges = useMemo<RFEdge[]>(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        animated: true,
        style: { stroke: "hsl(var(--primary))", strokeWidth: 1.5 },
      })),
    [edges],
  );

  if (nodes.length === 0) {
    return (
      <div className="text-xs text-muted-foreground py-8 text-center">
        No graph data available
      </div>
    );
  }

  return (
    <div
      className="w-full rounded-lg border border-border bg-background overflow-hidden"
      style={{ height: 480 }}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        fitView
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} color="hsl(var(--border))" />
        <Controls showInteractive={false} className="!bg-card !border-border" />
        <MiniMap
          pannable
          zoomable
          maskColor="hsl(var(--background) / 0.7)"
          style={{ background: "hsl(var(--muted))" }}
          nodeColor={(n) => {
            const t = (n.data as any)?.label?.match(/\(([^)]+)\)/)?.[1];
            return nodeColors(t).border;
          }}
        />
      </ReactFlow>
    </div>
  );
}
