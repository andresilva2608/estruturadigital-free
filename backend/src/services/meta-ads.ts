const META_GRAPH_URL = 'https://graph.facebook.com/v22.0';

interface MetaApiOptions {
  accessToken: string;
}

async function metaFetch(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data: any = await response.json();
  if (!response.ok) {
    console.error('Meta API Error:', JSON.stringify(data));
    throw new Error(data?.error?.message || 'Meta API request failed');
  }
  return data;
}

export function getAuthUrl(appId: string, redirectUri: string, state: string): string {
  const scopes = 'ads_management,ads_read,business_management';
  return `https://www.facebook.com/v22.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scopes}&state=${state}&response_type=code`;
}

export async function exchangeCode(code: string, appId: string, appSecret: string, redirectUri: string) {
  const url = `${META_GRAPH_URL}/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`;
  return metaFetch(url);
}

export async function getLongLivedToken(shortToken: string, appId: string, appSecret: string) {
  const url = `${META_GRAPH_URL}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortToken}`;
  return metaFetch(url);
}

export async function getAdAccounts(token: string) {
  const url = `${META_GRAPH_URL}/me/adaccounts?fields=id,name,currency,timezone_name,account_status&access_token=${token}`;
  return metaFetch(url);
}

export async function getCampaigns(accountId: string, token: string) {
  const url = `${META_GRAPH_URL}/act_${accountId}/campaigns?fields=id,name,status,objective,daily_budget,lifetime_budget,bid_strategy,created_time,updated_time&limit=500&access_token=${token}`;
  return metaFetch(url);
}

export async function getAdSets(accountId: string, token: string) {
  const url = `${META_GRAPH_URL}/act_${accountId}/adsets?fields=id,name,status,campaign_id,daily_budget,lifetime_budget,bid_strategy,targeting,optimization_goal,created_time,updated_time&limit=500&access_token=${token}`;
  return metaFetch(url);
}

export async function getAds(accountId: string, token: string) {
  const url = `${META_GRAPH_URL}/act_${accountId}/ads?fields=id,name,status,adset_id,campaign_id,creative{thumbnail_url,effective_object_story_id},created_time,updated_time&limit=500&access_token=${token}`;
  return metaFetch(url);
}

export async function getInsights(accountId: string, token: string, since: string, until: string, level: string = 'campaign') {
  const url = `${META_GRAPH_URL}/act_${accountId}/insights?fields=campaign_id,adset_id,ad_id,impressions,clicks,spend,actions,cpc,cpm,ctr&time_range={"since":"${since}","until":"${until}"}&level=${level}&time_increment=1&limit=1000&access_token=${token}`;
  return metaFetch(url);
}

export async function updateStatus(objectId: string, token: string, status: 'ACTIVE' | 'PAUSED') {
  const url = `${META_GRAPH_URL}/${objectId}?access_token=${token}`;
  return metaFetch(url, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export async function updateBudget(objectId: string, token: string, dailyBudget?: number, lifetimeBudget?: number) {
  const url = `${META_GRAPH_URL}/${objectId}?access_token=${token}`;
  const body: Record<string, unknown> = {};
  if (dailyBudget !== undefined) body.daily_budget = Math.round(dailyBudget * 100); // Meta uses cents
  if (lifetimeBudget !== undefined) body.lifetime_budget = Math.round(lifetimeBudget * 100);
  return metaFetch(url, { method: 'POST', body: JSON.stringify(body) });
}

export async function updateName(objectId: string, token: string, name: string) {
  const url = `${META_GRAPH_URL}/${objectId}?access_token=${token}`;
  return metaFetch(url, { method: 'POST', body: JSON.stringify({ name }) });
}

export async function duplicateCampaign(campaignId: string, token: string) {
  const url = `${META_GRAPH_URL}/${campaignId}/copies?access_token=${token}`;
  return metaFetch(url, { method: 'POST', body: JSON.stringify({}) });
}

export async function duplicateAdSet(adsetId: string, token: string) {
  const url = `${META_GRAPH_URL}/${adsetId}/copies?access_token=${token}`;
  return metaFetch(url, { method: 'POST', body: JSON.stringify({}) });
}

export async function duplicateAd(adId: string, token: string) {
  const url = `${META_GRAPH_URL}/${adId}/copies?access_token=${token}`;
  return metaFetch(url, { method: 'POST', body: JSON.stringify({}) });
}
