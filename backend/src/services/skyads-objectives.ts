/**
 * Estrutura Digital Ads Objective Mapping & Resolution
 * Maps Meta Ads campaign objectives to Estrutura Digital Ads categories
 */

export type EstruturaDigitalAdsObjectiveCategory = 'sales' | 'leads' | 'traffic' | 'engagement' | 'awareness' | 'messages' | 'app';

const OBJECTIVE_MAP: Record<string, EstruturaDigitalAdsObjectiveCategory> = {
  // New Meta objective format (v18+)
  'OUTCOME_SALES': 'sales',
  'OUTCOME_LEADS': 'leads',
  'OUTCOME_TRAFFIC': 'traffic',
  'OUTCOME_ENGAGEMENT': 'engagement',
  'OUTCOME_AWARENESS': 'awareness',
  'OUTCOME_APP_PROMOTION': 'app',
  
  // Legacy Meta objective format
  'CONVERSIONS': 'sales',
  'PRODUCT_CATALOG_SALES': 'sales',
  'LEAD_GENERATION': 'leads',
  'LINK_CLICKS': 'traffic',
  'LANDING_PAGE_VIEWS': 'traffic',
  'POST_ENGAGEMENT': 'engagement',
  'PAGE_LIKES': 'engagement',
  'EVENT_RESPONSES': 'engagement',
  'VIDEO_VIEWS': 'engagement',
  'REACH': 'awareness',
  'BRAND_AWARENESS': 'awareness',
  'MESSAGES': 'messages',
  'APP_INSTALLS': 'app',
};

/**
 * Map a raw Meta objective string to a Estrutura Digital Ads category.
 * IMPORTANT: Default fallback is 'traffic' (not 'sales') to avoid
 * showing revenue/checkout metrics on non-sales campaigns.
 */
export function mapMetaObjective(metaObjective: string | undefined | null): EstruturaDigitalAdsObjectiveCategory {
  if (!metaObjective) return 'traffic'; // safe default — never assume sales
  return OBJECTIVE_MAP[metaObjective] || 'traffic';
}

/**
 * Resolve objective with confidence scoring.
 * Prefers effective_objective > objective > optimization_goal inference > fallback.
 */
export interface ResolvedObjective {
  raw: string;
  normalized: EstruturaDigitalAdsObjectiveCategory;
  confidence: 'high' | 'medium' | 'low';
  source: 'effective_objective' | 'objective' | 'optimization_goal' | 'inferred' | 'fallback_account' | 'fallback_default';
}

export function resolveObjective(
  campaign: { objective?: string; effective_objective?: string; optimization_goal?: string },
  accountDefault?: EstruturaDigitalAdsObjectiveCategory | null
): ResolvedObjective {
  // Priority 1: effective_objective (most reliable from Meta)
  if (campaign.effective_objective && OBJECTIVE_MAP[campaign.effective_objective]) {
    return {
      raw: campaign.effective_objective,
      normalized: OBJECTIVE_MAP[campaign.effective_objective],
      confidence: 'high',
      source: 'effective_objective',
    };
  }

  // Priority 2: objective field
  if (campaign.objective && OBJECTIVE_MAP[campaign.objective]) {
    return {
      raw: campaign.objective,
      normalized: OBJECTIVE_MAP[campaign.objective],
      confidence: 'high',
      source: 'objective',
    };
  }

  // Priority 3: infer from optimization_goal
  if (campaign.optimization_goal) {
    const inferMap: Record<string, EstruturaDigitalAdsObjectiveCategory> = {
      'LEAD_GENERATION': 'leads',
      'OFFSITE_CONVERSIONS': 'sales',
      'LINK_CLICKS': 'traffic',
      'LANDING_PAGE_VIEWS': 'traffic',
      'REACH': 'awareness',
      'IMPRESSIONS': 'awareness',
      'POST_ENGAGEMENT': 'engagement',
      'CONVERSATIONS': 'messages',
      'REPLIES': 'messages',
      'VALUE': 'sales',
    };
    if (inferMap[campaign.optimization_goal]) {
      return {
        raw: campaign.optimization_goal,
        normalized: inferMap[campaign.optimization_goal],
        confidence: 'medium',
        source: 'optimization_goal',
      };
    }
  }

  // Priority 4: account-level default
  if (accountDefault) {
    return {
      raw: '',
      normalized: accountDefault,
      confidence: 'low',
      source: 'fallback_account',
    };
  }

  // Priority 5: safe default (traffic, never sales)
  return {
    raw: '',
    normalized: 'traffic',
    confidence: 'low',
    source: 'fallback_default',
  };
}

/**
 * Given an array of objective categories, return the majority one.
 */
export function getMajorityObjective(categories: EstruturaDigitalAdsObjectiveCategory[]): EstruturaDigitalAdsObjectiveCategory {
  if (categories.length === 0) return 'traffic';
  const counts: Record<string, number> = {};
  for (const cat of categories) {
    counts[cat] = (counts[cat] || 0) + 1;
  }
  let max = 0;
  let result: EstruturaDigitalAdsObjectiveCategory = 'traffic';
  for (const [cat, count] of Object.entries(counts)) {
    if (count > max) {
      max = count;
      result = cat as EstruturaDigitalAdsObjectiveCategory;
    }
  }
  return result;
}

// Default funnel steps by objective category
export interface FunnelStep {
  key: string;
  label: string;
  metricKey: string; // key in aggregated metrics
}

export const DEFAULT_FUNNELS: Record<EstruturaDigitalAdsObjectiveCategory, FunnelStep[]> = {
  sales: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
    { key: 'landing_page_views', label: 'Vis. Página', metricKey: 'landingPageViews' },
    { key: 'checkout', label: 'Checkout', metricKey: 'checkoutInit' },
    { key: 'purchases', label: 'Compras', metricKey: 'conversions' },
  ],
  leads: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
    { key: 'landing_page_views', label: 'Vis. Página', metricKey: 'landingPageViews' },
    { key: 'form_leads', label: 'Formulário', metricKey: 'conversions' },
    { key: 'leads', label: 'Leads', metricKey: 'conversions' },
  ],
  traffic: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
    { key: 'landing_page_views', label: 'Vis. Página', metricKey: 'landingPageViews' },
  ],
  engagement: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'reach', label: 'Alcance', metricKey: 'reach' },
    { key: 'engagement', label: 'Engajamento', metricKey: 'engagement' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
  ],
  messages: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
    { key: 'conversations', label: 'Conversas', metricKey: 'conversations' },
    { key: 'messages', label: 'Mensagens', metricKey: 'messages' },
  ],
  awareness: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'reach', label: 'Alcance', metricKey: 'reach' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
  ],
  app: [
    { key: 'impressions', label: 'Impressões', metricKey: 'impressions' },
    { key: 'clicks', label: 'Cliques', metricKey: 'clicks' },
    { key: 'installs', label: 'Instalações', metricKey: 'conversions' },
  ],
};
