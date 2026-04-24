import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  FileText,
  Workflow,
  Tag,
  Code2,
  Settings2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FlowGraphCanvas } from "./FlowGraphCanvas";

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

interface FlowSettings {
  graph?: { nodes?: GraphNode[]; edges?: GraphEdge[] };
  preview_images?: string[];
  example_inputs?: any[];
  setup_instructions?: string | null;
}

export interface FlowSettingsViewProps {
  flow: {
    id: string;
    name: string;
    description?: string | null;
    thumbnail_url?: string | null;
    current_version?: number | null;
    is_official?: boolean | null;
    settings?: FlowSettings | null;
    tags?: string[] | null;
    categories?: string[] | null;
    keywords?: string[] | null;
    format_tags?: string[] | null;
    industry_tags?: string[] | null;
    use_case_tags?: string[] | null;
  };
}

function nodeBadgeColor(type?: string) {
  switch (type) {
    case "inputNode":
      return "bg-blue-500/10 text-blue-400 border-blue-500/30";
    case "outputNode":
      return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
    case "bananaProNode":
    case "nanoBananaNode":
      return "bg-amber-500/10 text-amber-400 border-amber-500/30";
    case "videoNode":
    case "veo3Node":
      return "bg-purple-500/10 text-purple-400 border-purple-500/30";
    case "audioNode":
    case "audioMergeNode":
      return "bg-pink-500/10 text-pink-400 border-pink-500/30";
    case "chatNode":
    case "llmNode":
      return "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function TagPills({ label, tags }: { label: string; tags?: string[] | null }) {
  if (!tags || tags.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium min-w-[70px]">
        {label}
      </span>
      {tags.map((t) => (
        <Badge
          key={`${label}-${t}`}
          variant="outline"
          className="text-[10px] font-normal bg-muted/40"
        >
          {t}
        </Badge>
      ))}
    </div>
  );
}

function NodeCard({ node }: { node: GraphNode }) {
  const [open, setOpen] = useState(true);
  const data = node.data ?? {};
  const params = data.params ?? {};
  const previewUrl: string | undefined = data.previewUrl;
  const fileName: string | undefined = data.fileName;
  const prompt: string | undefined = params.prompt ?? data.prompt;
  const otherParams = Object.entries(params).filter(([k]) => k !== "prompt");

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-lg border border-border bg-muted/20 overflow-hidden">
        <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 p-3 hover:bg-muted/40 transition-colors">
          <div className="flex items-center gap-2 min-w-0">
            {open ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            )}
            <Badge variant="outline" className={cn("text-[10px] shrink-0", nodeBadgeColor(node.type))}>
              {node.type ?? "node"}
            </Badge>
            <span className="text-xs font-medium text-foreground truncate">
              {data.label ?? data.nodeName ?? node.id.slice(0, 8)}
            </span>
            {data.required && (
              <Badge variant="outline" className="text-[9px] bg-destructive/10 text-destructive border-destructive/30">
                required
              </Badge>
            )}
            {data.creatorAsset && (
              <Badge variant="outline" className="text-[9px] bg-primary/10 text-primary border-primary/30">
                creator asset
              </Badge>
            )}
          </div>
          <span className="text-[10px] font-mono text-muted-foreground shrink-0">
            {node.id.slice(0, 8)}
          </span>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-3 pb-3 space-y-2.5 border-t border-border/50 pt-3">
            {(data.fieldType || data.fieldLabel) && (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {data.fieldLabel && (
                  <div>
                    <span className="text-muted-foreground">Field label: </span>
                    <span className="text-foreground">{data.fieldLabel}</span>
                  </div>
                )}
                {data.fieldType && (
                  <div>
                    <span className="text-muted-foreground">Field type: </span>
                    <span className="text-foreground font-mono">{data.fieldType}</span>
                  </div>
                )}
                {data.accept && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Accept: </span>
                    <span className="text-foreground font-mono">{data.accept}</span>
                  </div>
                )}
              </div>
            )}

            {data.outputType && (
              <div className="text-[11px]">
                <span className="text-muted-foreground">Output type: </span>
                <span className="text-foreground font-mono">{data.outputType}</span>
              </div>
            )}

            {previewUrl && (
              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <ImageIcon className="w-3 h-3" />
                  Creator-provided asset {fileName && <span className="font-mono normal-case">· {fileName}</span>}
                </div>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full max-w-xs rounded-md border border-border overflow-hidden bg-background hover:border-primary transition-colors"
                >
                  <img
                    src={previewUrl}
                    alt={fileName ?? "preview"}
                    className="w-full h-40 object-cover"
                    loading="lazy"
                  />
                </a>
              </div>
            )}

            {prompt && (
              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Prompt
                </div>
                <pre className="text-[11px] whitespace-pre-wrap break-words rounded-md bg-background border border-border p-2 max-h-48 overflow-y-auto text-foreground/90 font-sans leading-relaxed">
                  {prompt}
                </pre>
              </div>
            )}

            {otherParams.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Parameters
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {otherParams.map(([k, v]) => (
                    <div key={k} className="rounded border border-border bg-background px-2 py-1">
                      <div className="text-[9px] uppercase tracking-wide text-muted-foreground">{k}</div>
                      <div className="font-mono text-foreground truncate" title={String(v)}>
                        {typeof v === "object" ? JSON.stringify(v) : String(v)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {node.position && (
              <div className="text-[10px] text-muted-foreground font-mono">
                pos: ({Math.round(node.position.x)}, {Math.round(node.position.y)})
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

export function FlowSettingsView({ flow }: FlowSettingsViewProps) {
  const settings = flow.settings ?? {};
  const nodes = settings.graph?.nodes ?? [];
  const edges = settings.graph?.edges ?? [];
  const previewImages = settings.preview_images ?? [];
  const exampleInputs = settings.example_inputs ?? [];
  const setupInstructions = settings.setup_instructions;

  const [showRaw, setShowRaw] = useState(false);

  const nodeTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    nodes.forEach((n) => {
      const t = n.type ?? "unknown";
      counts[t] = (counts[t] ?? 0) + 1;
    });
    return counts;
  }, [nodes]);

  const creatorAssetImages = useMemo(
    () =>
      nodes
        .map((n) => n.data?.previewUrl)
        .filter((u): u is string => typeof u === "string" && u.length > 0),
    [nodes],
  );

  const hasAnyTags =
    (flow.tags?.length ?? 0) > 0 ||
    (flow.categories?.length ?? 0) > 0 ||
    (flow.keywords?.length ?? 0) > 0 ||
    (flow.format_tags?.length ?? 0) > 0 ||
    (flow.industry_tags?.length ?? 0) > 0 ||
    (flow.use_case_tags?.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <ImageIcon className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Thumbnail & Preview Images</h3>
            <p className="text-[11px] text-muted-foreground">
              {flow.thumbnail_url ? "Submitted thumbnail + " : "No thumbnail set · "}
              {previewImages.length} preview · {creatorAssetImages.length} creator asset
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {flow.thumbnail_url && (
            <a
              href={flow.thumbnail_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg border-2 border-primary overflow-hidden bg-background"
              title="Thumbnail"
            >
              <img
                src={flow.thumbnail_url}
                alt="Thumbnail"
                className="w-full h-32 object-cover"
                loading="lazy"
              />
              <div className="text-[10px] px-2 py-1 bg-primary/10 text-primary font-medium">
                Thumbnail
              </div>
            </a>
          )}
          {previewImages.map((url, i) => (
            <a
              key={`preview-${i}`}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg border border-border overflow-hidden bg-background hover:border-primary transition-colors"
            >
              <img src={url} alt={`Preview ${i + 1}`} className="w-full h-32 object-cover" loading="lazy" />
              <div className="text-[10px] px-2 py-1 bg-muted text-muted-foreground">
                Preview {i + 1}
              </div>
            </a>
          ))}
          {creatorAssetImages.map((url, i) => (
            <a
              key={`asset-${i}`}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg border border-border overflow-hidden bg-background hover:border-primary transition-colors"
            >
              <img src={url} alt={`Asset ${i + 1}`} className="w-full h-32 object-cover" loading="lazy" />
              <div className="text-[10px] px-2 py-1 bg-muted text-muted-foreground">
                Creator asset {i + 1}
              </div>
            </a>
          ))}
          {!flow.thumbnail_url && previewImages.length === 0 && creatorAssetImages.length === 0 && (
            <div className="col-span-full text-center py-6 text-xs text-muted-foreground">
              No images provided
            </div>
          )}
        </div>
      </div>

      {hasAnyTags && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Tag className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Tags & Classification</h3>
            </div>
          </div>
          <div className="space-y-2">
            <TagPills label="Tags" tags={flow.tags} />
            <TagPills label="Categories" tags={flow.categories} />
            <TagPills label="Format" tags={flow.format_tags} />
            <TagPills label="Industry" tags={flow.industry_tags} />
            <TagPills label="Use case" tags={flow.use_case_tags} />
            <TagPills label="Keywords" tags={flow.keywords} />
          </div>
        </div>
      )}

      {setupInstructions && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Setup Instructions</h3>
          </div>
          <pre className="text-xs whitespace-pre-wrap break-words rounded-lg bg-muted/30 border border-border p-3 text-foreground/90 font-sans leading-relaxed">
            {setupInstructions}
          </pre>
        </div>
      )}

      {exampleInputs.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Settings2 className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              Example Inputs ({exampleInputs.length})
            </h3>
          </div>
          <pre className="text-[11px] whitespace-pre-wrap break-words rounded-lg bg-muted/30 border border-border p-3 text-foreground/90 font-mono max-h-64 overflow-y-auto">
            {JSON.stringify(exampleInputs, null, 2)}
          </pre>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Workflow className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Workflow Graph · {nodes.length} nodes · {edges.length} edges
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Full configuration of every node in this flow
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end max-w-[50%]">
            {Object.entries(nodeTypeCounts).map(([type, count]) => (
              <Badge key={type} variant="outline" className={cn("text-[10px]", nodeBadgeColor(type))}>
                {type} × {count}
              </Badge>
            ))}
          </div>
        </div>

        {/* Visual canvas (node-editor style) */}
        <FlowGraphCanvas nodes={nodes} edges={edges} />

        {/* Detailed per-node breakdown */}
        {nodes.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium">
              Node details
            </p>
            {nodes.map((node) => (
              <NodeCard key={node.id} node={node} />
            ))}
          </div>
        )}
      </div>

      <Collapsible open={showRaw} onOpenChange={setShowRaw}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5">
            <Code2 className="w-3.5 h-3.5" />
            {showRaw ? "Hide" : "Show"} raw settings JSON
            {showRaw ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2">
          <pre className="text-[10px] whitespace-pre-wrap break-words rounded-lg bg-muted/30 border border-border p-3 text-foreground/80 font-mono max-h-96 overflow-auto">
            {JSON.stringify(settings, null, 2)}
          </pre>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
