export interface PricingBreakdownTier {
  feature: string;
  label?: string | null;
  api_cost: number;
  multiplier: number;
  selling_price: number;
  is_override?: boolean;
}

export interface FlowPricingSummary {
  flow_id?: string;
  base_cost: number;
  api_cost: number;
  selling_price: number;
  markup_multiplier: number | null;
  markup_multiplier_override: number | null;
  contribution_margin?: number | null;
  creator_payout?: number | null;
  pricing_category?: string | null;
  pricing_per_node?: PricingBreakdownTier[];
  pricing_warnings?: string[];
}

const asRecord = (value: unknown): Record<string, any> =>
  value && typeof value === "object" ? (value as Record<string, any>) : {};

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function pickNumber(...values: unknown[]): number {
  const parsed = values.map(toFiniteNumber).filter((v): v is number => v != null);
  return parsed.find((v) => v > 0) ?? parsed[0] ?? 0;
}

function pickNullableNumber(...values: unknown[]): number | null {
  const parsed = values.map(toFiniteNumber).filter((v): v is number => v != null);
  return parsed.find((v) => v > 0) ?? parsed[0] ?? null;
}

export function getResponseRows(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  const data = payload?.data ?? payload;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.flows)) return data.flows;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(payload?.flows)) return payload.flows;
  if (Array.isArray(payload?.rows)) return payload.rows;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function normalizeBreakdown(raw: unknown): PricingBreakdownTier[] {
  if (!Array.isArray(raw)) return [];

  return raw.map((item) => {
    const row = asRecord(item);
    const nestedPricing = asRecord(row.pricing);
    const apiCost = pickNumber(row.api_cost, row.base_cost, row.cost, nestedPricing.api_cost, nestedPricing.base_cost);
    const multiplier = pickNumber(
      row.multiplier,
      row.markup_multiplier,
      row.markup,
      nestedPricing.multiplier,
      nestedPricing.markup_multiplier,
    );

    return {
      feature: String(row.feature ?? row.pricing_category ?? row.tier ?? row.key ?? row.node_type ?? "unknown"),
      label: row.label ?? row.name ?? row.node_type ?? null,
      api_cost: apiCost,
      multiplier,
      selling_price: pickNumber(
        row.selling_price,
        row.price,
        row.price_credits,
        nestedPricing.selling_price,
        multiplier > 0 ? Math.ceil(apiCost * multiplier) : null,
      ),
      is_override: Boolean(row.is_override ?? row.overridden ?? row.has_override ?? row.markup_multiplier_override != null),
    };
  });
}

export function normalizeFlowPricing(raw: unknown, fallbackFlowId?: string): FlowPricingSummary {
  const row = asRecord(raw);
  const pricing = asRecord(row.pricing ?? row.pricing_data ?? row.computed_pricing ?? row.price_summary);
  const breakdown = normalizeBreakdown(
    row.pricing_per_node ?? row.breakdown ?? row.price_breakdown ?? row.tiers ?? row.tier_breakdown ?? pricing.per_node ?? pricing.breakdown,
  );
  const baseCost = pickNumber(row.base_cost, pricing.base_cost, row.api_cost, pricing.api_cost);
  const apiCost = pickNumber(row.api_cost, pricing.api_cost, row.base_cost, pricing.base_cost, baseCost);

  return {
    flow_id: row.flow_id ?? row.id ?? pricing.flow_id ?? fallbackFlowId,
    base_cost: baseCost,
    api_cost: apiCost,
    selling_price: pickNumber(
      pricing.selling_price,
      pricing.price_credits,
      pricing.final_price,
      row.selling_price,
      row.price_credits,
      row.price,
      breakdown.reduce((sum, tier) => sum + tier.selling_price, 0),
    ),
    markup_multiplier: pickNullableNumber(pricing.markup_multiplier, pricing.multiplier, row.markup_multiplier, row.multiplier),
    markup_multiplier_override: pickNullableNumber(
      pricing.markup_multiplier_override,
      pricing.override_multiplier,
      row.markup_multiplier_override,
      row.override_multiplier,
    ),
    contribution_margin: pickNullableNumber(row.contribution_margin, pricing.contribution_margin),
    creator_payout: pickNullableNumber(row.creator_payout, pricing.creator_payout),
    pricing_category: row.pricing_category ?? pricing.category ?? pricing.pricing_category ?? null,
    pricing_per_node: breakdown,
    pricing_warnings: Array.isArray(row.pricing_warnings)
      ? row.pricing_warnings.map(String)
      : Array.isArray(pricing.warnings)
        ? pricing.warnings.map(String)
        : [],
  };
}
