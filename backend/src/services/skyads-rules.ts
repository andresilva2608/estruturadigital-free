export interface RuleResult {
  ruleId: string;
  entityId: string;
  entityName: string;
  level: 'campaign' | 'adset' | 'ad';
  action: 'pause' | 'activate' | 'budget_increase' | 'budget_decrease';
  reason: string;
  suggestedValue?: number;
  confidence: number;
  context: Record<string, unknown>;
}

interface EntityWithMetrics {
  id: string;
  externalId: string;
  name: string;
  level: 'campaign' | 'adset' | 'ad';
  status: string;
  dailyBudget?: number;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  cpa: number;
  ctr: number;
  roas: number;
  daysWithoutConversion?: number;
}

interface RuleConfig {
  cpaThresholdPercent: number; // e.g. 150 = 150% of average
  roasMinThreshold: number;    // e.g. 1.0
  ctrMinPercent: number;       // e.g. 0.5
  maxDaysWithoutConversion: number;
  budgetIncreasePercent: number;
}

const DEFAULT_CONFIG: RuleConfig = {
  cpaThresholdPercent: 150,
  roasMinThreshold: 1.0,
  ctrMinPercent: 0.5,
  maxDaysWithoutConversion: 5,
  budgetIncreasePercent: 20,
};

export function evaluateRules(
  entities: EntityWithMetrics[],
  config: Partial<RuleConfig> = {}
): RuleResult[] {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const results: RuleResult[] = [];

  // Calculate averages for active entities
  const activeEntities = entities.filter(e => e.status === 'ACTIVE' && e.spend > 0);
  if (activeEntities.length === 0) return results;

  const avgCpa = activeEntities.reduce((s, e) => s + e.cpa, 0) / activeEntities.length;

  for (const entity of activeEntities) {
    const ctx = { spend: entity.spend, cpa: entity.cpa, roas: entity.roas, ctr: entity.ctr, avgCpa, impressions: entity.impressions, conversions: entity.conversions };

    // Rule 1: CPA too high
    if (entity.cpa > 0 && avgCpa > 0 && entity.cpa > avgCpa * (cfg.cpaThresholdPercent / 100)) {
      results.push({
        ruleId: 'cpa_above_threshold',
        entityId: entity.externalId,
        entityName: entity.name,
        level: entity.level,
        action: 'pause',
        reason: `CPA (${entity.cpa.toFixed(2)}) está ${((entity.cpa / avgCpa - 1) * 100).toFixed(0)}% acima da média (${avgCpa.toFixed(2)}).`,
        confidence: Math.min(0.9, (entity.cpa / avgCpa - 1) * 0.6),
        context: ctx,
      });
    }

    // Rule 2: ROAS too low
    if (entity.roas > 0 && entity.roas < cfg.roasMinThreshold && entity.spend > 10) {
      results.push({
        ruleId: 'roas_below_threshold',
        entityId: entity.externalId,
        entityName: entity.name,
        level: entity.level,
        action: 'pause',
        reason: `ROAS (${entity.roas.toFixed(2)}) está abaixo do mínimo (${cfg.roasMinThreshold}).`,
        confidence: 0.7,
        context: ctx,
      });
    }

    // Rule 3: CTR too low
    if (entity.impressions > 1000 && entity.ctr < cfg.ctrMinPercent) {
      results.push({
        ruleId: 'ctr_below_threshold',
        entityId: entity.externalId,
        entityName: entity.name,
        level: entity.level,
        action: 'pause',
        reason: `CTR (${entity.ctr.toFixed(2)}%) está abaixo do mínimo (${cfg.ctrMinPercent}%). Considere revisar o criativo.`,
        confidence: 0.5,
        context: ctx,
      });
    }

    // Rule 4: Spend without conversions
    if (entity.daysWithoutConversion && entity.daysWithoutConversion >= cfg.maxDaysWithoutConversion && entity.spend > 0) {
      results.push({
        ruleId: 'spend_no_conversion',
        entityId: entity.externalId,
        entityName: entity.name,
        level: entity.level,
        action: 'pause',
        reason: `${entity.daysWithoutConversion} dias de gasto sem conversão.`,
        confidence: 0.8,
        context: ctx,
      });
    }

    // Rule 5: Good CPA with low budget - suggest increase
    if (entity.cpa > 0 && avgCpa > 0 && entity.cpa < avgCpa * 0.7 && entity.dailyBudget) {
      const suggested = entity.dailyBudget * (1 + cfg.budgetIncreasePercent / 100);
      results.push({
        ruleId: 'good_cpa_low_budget',
        entityId: entity.externalId,
        entityName: entity.name,
        level: entity.level,
        action: 'budget_increase',
        reason: `CPA (${entity.cpa.toFixed(2)}) está ${((1 - entity.cpa / avgCpa) * 100).toFixed(0)}% abaixo da média. Sugestão: aumentar budget em ${cfg.budgetIncreasePercent}%.`,
        suggestedValue: suggested,
        confidence: 0.6,
        context: ctx,
      });
    }
  }

  // Sort by confidence descending
  results.sort((a, b) => b.confidence - a.confidence);
  return results;
}
