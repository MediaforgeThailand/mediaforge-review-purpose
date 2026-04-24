import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import { toast } from "sonner";
import { AdminLayout } from "@/components/AdminLayout";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, Pencil, Trash2, Loader2, DollarSign, AlertCircle,
  Settings, Save, ImageIcon, Video, MessageSquare, RefreshCw, Music2,
} from "lucide-react";

/* ─── Types ─── */
interface CreditCostRow {
  id: string;
  feature: string;
  model: string | null;
  label: string;
  cost: number;
  pricing_type: string | null;
  duration_seconds: number | null;
  has_audio: boolean | null;
  created_at: string;
}

interface FormData {
  feature: string;
  model: string;
  label: string;
  cost: number;
  pricing_type: string;
  duration_seconds: number | null;
  has_audio: boolean;
}

const FEATURES = [
  { value: "chat_ai", label: "Chat AI" },
  { value: "generate_freepik_image", label: "Image Generation" },
  { value: "generate_freepik_video", label: "Video Generation" },
  { value: "remove_background", label: "Remove Background" },
  { value: "audio_merge", label: "Audio Merge" },
  { value: "merge_audio_video", label: "Merge Audio + Video (MP4)" },
  { value: "merge_videos", label: "Merge Videos" },
] as const;

const PRICING_TYPES = [
  { value: "per_operation", label: "Per Operation" },
  { value: "fixed", label: "Fixed" },
  { value: "per_second", label: "Per Second" },
] as const;

const featureBadgeColor: Record<string, string> = {
  chat_ai: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  generate_freepik_image: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  generate_freepik_video: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  remove_background: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  audio_merge: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  merge_audio_video: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  merge_videos: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
};

const defaultForm: FormData = {
  feature: "chat_ai",
  model: "",
  label: "",
  cost: 0,
  pricing_type: "per_operation",
  duration_seconds: null,
  has_audio: false,
};

export default function PricingManagerPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(defaultForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* ─── Multiplier state ─── */
  const [multipliers, setMultipliers] = useState({ image: 4.0, video: 4.0, chat: 4.0, audio: 4.0 });
  const [multipliersDirty, setMultipliersDirty] = useState(false);

  const { data: serverMultipliers, isLoading: multipliersLoading } = useQuery({
    queryKey: ["markup-multipliers"],
    queryFn: async () => {
      const res = await adminApi<any>("get_markup_multipliers");
      // Pure-proxy bridge envelope: { ok: true, data: { image, video, chat, audio } } or flat shape
      const m = res?.data ?? res;
      return {
        image: Number(m?.image ?? 4.0),
        video: Number(m?.video ?? 4.0),
        chat: Number(m?.chat ?? 4.0),
        audio: Number(m?.audio ?? 4.0),
      };
    },
  });

  useEffect(() => {
    if (serverMultipliers) {
      setMultipliers(serverMultipliers);
      setMultipliersDirty(false);
    }
  }, [serverMultipliers]);

  /* ─── Recalculate all production flow prices ─── */
  const [isRecalculating, setIsRecalculating] = useState(false);
  const recalculateAllPrices = async () => {
    setIsRecalculating(true);
    const syncToast = toast.loading("Syncing flow prices across the platform…");
    try {
      const res = await adminApi<any>("recalculate_all_prices", {});
      const count =
        res?.updated_count ??
        res?.updated ??
        res?.count ??
        res?.flows_updated ??
        res?.data?.updated_count ??
        res?.data?.updated ??
        res?.data?.count ??
        null;
      const msg =
        typeof count === "number"
          ? `${count.toLocaleString()} flow${count === 1 ? "" : "s"} updated`
          : "All flow prices updated successfully";
      toast.success(msg, { id: syncToast });
      queryClient.invalidateQueries({ queryKey: ["credit-costs"] });
      queryClient.invalidateQueries({ queryKey: ["markup-multipliers"] });
    } catch (err: any) {
      toast.error(`Price sync failed: ${err.message ?? "Unknown error"}`, { id: syncToast });
    } finally {
      setIsRecalculating(false);
    }
  };

  const saveMultipliersMutation = useMutation({
    mutationFn: (vals: { image: number; video: number; chat: number; audio: number }) =>
      adminApi("set_markup_multipliers", vals),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["markup-multipliers"] });
      toast.success("Markup multipliers updated");
      setMultipliersDirty(false);
      await recalculateAllPrices();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  /* ─── Fetch credit costs ─── */
  const { data: costs = [], isLoading } = useQuery({
    queryKey: ["credit-costs"],
    queryFn: async () => {
      const res = await adminApi<{ data: CreditCostRow[] }>("fetch_credit_costs");
      return res.data ?? [];
    },
  });

  /* ─── Mutations ─── */
  const upsertMutation = useMutation({
    mutationFn: (payload: { id?: string } & FormData) =>
      adminApi("upsert_credit_cost", {
        id: payload.id || undefined,
        feature: payload.feature,
        model: payload.model || null,
        label: payload.label,
        cost: payload.cost,
        pricing_type: payload.pricing_type,
        duration_seconds: payload.feature === "generate_freepik_video" ? payload.duration_seconds : null,
        has_audio: payload.feature === "generate_freepik_video" ? payload.has_audio : false,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["credit-costs"] });
      toast.success(editingId ? "Pricing rule updated" : "Pricing rule added");
      closeDialog();
      await recalculateAllPrices();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi("delete_credit_cost", { id }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["credit-costs"] });
      toast.success("Pricing rule deleted");
      setDeleteId(null);
      await recalculateAllPrices();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  /* ─── Helpers ─── */
  const closeDialog = () => {
    setDialogOpen(false);
    setEditingId(null);
    setForm(defaultForm);
    setErrors({});
  };

  const openEdit = (row: CreditCostRow) => {
    setEditingId(row.id);
    setForm({
      feature: row.feature,
      model: row.model ?? "",
      label: row.label,
      cost: row.cost,
      pricing_type: row.pricing_type ?? "per_operation",
      duration_seconds: row.duration_seconds,
      has_audio: row.has_audio ?? false,
    });
    setErrors({});
    setDialogOpen(true);
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.model.trim()) e.model = "Model slug is required";
    if (!form.label.trim()) e.label = "Label is required";
    if (form.cost <= 0) e.cost = "Cost must be greater than 0";
    if (form.feature === "generate_freepik_video" && form.pricing_type === "fixed" && (!form.duration_seconds || form.duration_seconds <= 0)) {
      e.duration_seconds = "Duration required for fixed video pricing";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    upsertMutation.mutate({ id: editingId ?? undefined, ...form });
  };

  const isVideo = form.feature === "generate_freepik_video";

  /* ─── Group costs by feature ─── */
  const groupedCosts = useMemo(() => {
    const groups: Record<string, CreditCostRow[]> = {};
    for (const c of costs) {
      if (!groups[c.feature]) groups[c.feature] = [];
      groups[c.feature].push(c);
    }
    return groups;
  }, [costs]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* ─── Markup Multiplier Settings ─── */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Settings className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Platform Markup Multipliers</h2>
                <p className="text-[11px] text-muted-foreground">
                  Set the price multiplier (×) for each AI feature type across all flows
                </p>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!multipliersDirty || saveMultipliersMutation.isPending}
              onClick={() => saveMultipliersMutation.mutate(multipliers)}
              className="gap-1.5"
            >
              {saveMultipliersMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </Button>
          </div>

          {multipliersLoading ? (
            <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { key: "image" as const, label: "Image Generation", icon: ImageIcon, color: "text-emerald-400" },
                { key: "video" as const, label: "Video Generation", icon: Video, color: "text-purple-400" },
                { key: "chat" as const, label: "Chat AI", icon: MessageSquare, color: "text-blue-400" },
                { key: "audio" as const, label: "Audio Merge", icon: Music2, color: "text-pink-400" },
              ].map(({ key, label, icon: Icon, color }) => (
                <div key={key} className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${color}`} />
                    <Label className="text-xs font-medium">{label}</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="0.1"
                      min="1"
                      max="20"
                      value={multipliers[key]}
                      onChange={(e) => {
                        setMultipliers(m => ({ ...m, [key]: parseFloat(e.target.value) || 1 }));
                        setMultipliersDirty(true);
                      }}
                      className="w-20 text-center font-mono text-sm"
                    />
                    <span className="text-xs text-muted-foreground">× base cost</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">User pays {multipliers[key]}× the API base cost</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Strict Mode Info */}
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-300">Strict Pricing Mode Active</p>
            <p className="text-xs text-amber-400/80 mt-0.5">
              If a model is not listed here, flow execution will be blocked with a "Pricing not configured" error.
            </p>
          </div>
        </div>

        {/* Credit Costs Table */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Credit Cost Rules</h2>
              <p className="text-xs text-muted-foreground">{costs.length} rule{costs.length !== 1 ? "s" : ""} configured</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={recalculateAllPrices}
              disabled={isRecalculating}
              className="gap-2"
            >
              {isRecalculating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Recalculate All Prices
            </Button>
            <Button onClick={() => { setForm(defaultForm); setEditingId(null); setErrors({}); setDialogOpen(true); }} className="gap-2">
              <Plus className="w-4 h-4" /> Add Pricing Rule
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : costs.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
              <DollarSign className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">No pricing rules configured yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs font-semibold">Feature</TableHead>
                  <TableHead className="text-xs font-semibold">Model</TableHead>
                  <TableHead className="text-xs font-semibold">Label</TableHead>
                  <TableHead className="text-xs font-semibold">Pricing Type</TableHead>
                  <TableHead className="text-xs font-semibold">Video Params</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Cost (credits)</TableHead>
                  <TableHead className="text-xs font-semibold text-right w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {costs.map((row) => {
                  const isUnconfigured = row.cost >= 9999;
                  return (
                    <TableRow key={row.id} className={`group ${isUnconfigured ? "bg-red-500/5" : ""}`}>
                      <TableCell>
                        <Badge variant="outline" className={featureBadgeColor[row.feature] ?? ""}>
                          {FEATURES.find(f => f.value === row.feature)?.label ?? row.feature}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground">
                        {row.model ?? <span className="text-muted-foreground italic">default</span>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{row.label}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{row.pricing_type ?? "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.feature === "generate_freepik_video" ? (
                          <span>{row.duration_seconds ?? "—"}s{row.has_audio ? " + Audio" : ""}</span>
                        ) : "—"}
                      </TableCell>
                      <TableCell className={`text-right font-mono font-semibold ${isUnconfigured ? "text-red-400" : "text-foreground"}`}>
                        {row.cost.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(row)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(row.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>

        {/* ─── Add / Edit Dialog ─── */}
        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) closeDialog(); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Pricing Rule" : "Add Pricing Rule"}</DialogTitle>
              <DialogDescription>
                {editingId ? "Update the pricing configuration for this model." : "Add a new model pricing configuration."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {/* Feature */}
              <div className="space-y-1.5">
                <Label className="text-xs">Feature *</Label>
                <Select value={form.feature} onValueChange={(v) => setForm(f => ({ ...f, feature: v, model: "", label: "" }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FEATURES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Model slug — free text in ERP since we don't have nodeApiSchema */}
              <div className="space-y-1.5">
                <Label className="text-xs">Model Slug *</Label>
                <Input
                  placeholder="e.g. kling-v2-6-pro"
                  value={form.model}
                  onChange={(e) => setForm(f => ({ ...f, model: e.target.value }))}
                  className={errors.model ? "border-destructive" : ""}
                />
                {errors.model && <p className="text-xs text-destructive">{errors.model}</p>}
              </div>

              {/* Label */}
              <div className="space-y-1.5">
                <Label className="text-xs">Display Label *</Label>
                <Input
                  placeholder="e.g. Kling 2.6 Pro — 5s No Audio"
                  value={form.label}
                  onChange={(e) => setForm(f => ({ ...f, label: e.target.value }))}
                  className={errors.label ? "border-destructive" : ""}
                />
                {errors.label && <p className="text-xs text-destructive">{errors.label}</p>}
              </div>

              {/* Pricing Type */}
              <div className="space-y-1.5">
                <Label className="text-xs">Pricing Type</Label>
                <Select value={form.pricing_type} onValueChange={(v) => setForm(f => ({ ...f, pricing_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRICING_TYPES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Cost */}
              <div className="space-y-1.5">
                <Label className="text-xs">Base Cost (credits) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.cost || ""}
                  onChange={(e) => setForm(f => ({ ...f, cost: parseInt(e.target.value) || 0 }))}
                  className={errors.cost ? "border-destructive" : ""}
                />
                {errors.cost && <p className="text-xs text-destructive">{errors.cost}</p>}
              </div>

              {/* Video-specific fields */}
              {isVideo && (
                <div className="space-y-4 rounded-lg border border-border p-3 bg-muted/30">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Video Parameters</p>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Duration (seconds)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={form.duration_seconds ?? ""}
                      onChange={(e) => setForm(f => ({ ...f, duration_seconds: parseInt(e.target.value) || null }))}
                      className={errors.duration_seconds ? "border-destructive" : ""}
                    />
                    {errors.duration_seconds && <p className="text-xs text-destructive">{errors.duration_seconds}</p>}
                  </div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Has Audio</Label>
                    <Switch
                      checked={form.has_audio}
                      onCheckedChange={(v) => setForm(f => ({ ...f, has_audio: v }))}
                    />
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={closeDialog}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={upsertMutation.isPending} className="gap-2">
                {upsertMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ─── Delete Confirm ─── */}
        <AlertDialog open={!!deleteId} onOpenChange={(o) => { if (!o) setDeleteId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete pricing rule?</AlertDialogTitle>
              <AlertDialogDescription>
                This will block any flow that uses this model from executing until a new pricing rule is added.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive hover:bg-destructive/90"
                onClick={() => deleteId && deleteMutation.mutate(deleteId)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}
