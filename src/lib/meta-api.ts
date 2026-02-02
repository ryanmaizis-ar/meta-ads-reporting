const META_API_BASE = "https://graph.facebook.com/v19.0";

interface MetaApiOptions {
  accessToken: string;
  accountId: string;
}

interface MetaInsight {
  date_start: string;
  date_stop: string;
  spend: string;
  impressions: string;
  reach: string;
  clicks: string;
  ctr: string;
  cpc: string;
  frequency: string;
  actions?: Array<{ action_type: string; value: string }>;
}

interface MetaCampaign {
  id: string;
  name: string;
  status: string;
  objective: string;
}

interface MetaAdSet {
  id: string;
  name: string;
  status: string;
  campaign_id: string;
}

interface MetaAd {
  id: string;
  name: string;
  status: string;
  adset_id: string;
  creative?: { id: string; thumbnail_url?: string };
}

async function metaFetch<T>(url: string, accessToken: string): Promise<T> {
  const separator = url.includes("?") ? "&" : "?";
  const res = await fetch(`${url}${separator}access_token=${accessToken}`);
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(
      `Meta API error: ${res.status} - ${JSON.stringify(error)}`
    );
  }
  return res.json();
}

export async function fetchCampaigns({
  accessToken,
  accountId,
}: MetaApiOptions): Promise<MetaCampaign[]> {
  const data = await metaFetch<{ data: MetaCampaign[] }>(
    `${META_API_BASE}/act_${accountId}/campaigns?fields=id,name,status,objective&limit=500`,
    accessToken
  );
  return data.data;
}

export async function fetchAdSets({
  accessToken,
  accountId,
}: MetaApiOptions): Promise<MetaAdSet[]> {
  const data = await metaFetch<{ data: MetaAdSet[] }>(
    `${META_API_BASE}/act_${accountId}/adsets?fields=id,name,status,campaign_id&limit=500`,
    accessToken
  );
  return data.data;
}

export async function fetchAds({
  accessToken,
  accountId,
}: MetaApiOptions): Promise<MetaAd[]> {
  const data = await metaFetch<{ data: MetaAd[] }>(
    `${META_API_BASE}/act_${accountId}/ads?fields=id,name,status,adset_id,creative{id,thumbnail_url}&limit=500`,
    accessToken
  );
  return data.data;
}

export async function fetchCampaignInsights(
  campaignId: string,
  accessToken: string,
  dateFrom: string,
  dateTo: string
): Promise<MetaInsight[]> {
  const data = await metaFetch<{ data: MetaInsight[] }>(
    `${META_API_BASE}/${campaignId}/insights?fields=spend,impressions,reach,clicks,ctr,cpc,frequency,actions&time_range={"since":"${dateFrom}","until":"${dateTo}"}&time_increment=1&limit=500`,
    accessToken
  );
  return data.data || [];
}

export async function fetchAdSetInsights(
  adSetId: string,
  accessToken: string,
  dateFrom: string,
  dateTo: string
): Promise<MetaInsight[]> {
  const data = await metaFetch<{ data: MetaInsight[] }>(
    `${META_API_BASE}/${adSetId}/insights?fields=spend,impressions,reach,clicks,ctr,cpc,frequency,actions&time_range={"since":"${dateFrom}","until":"${dateTo}"}&time_increment=1&limit=500`,
    accessToken
  );
  return data.data || [];
}

export async function fetchAdInsights(
  adId: string,
  accessToken: string,
  dateFrom: string,
  dateTo: string
): Promise<MetaInsight[]> {
  const data = await metaFetch<{ data: MetaInsight[] }>(
    `${META_API_BASE}/${adId}/insights?fields=spend,impressions,reach,clicks,ctr,cpc,frequency,actions&time_range={"since":"${dateFrom}","until":"${dateTo}"}&time_increment=1&limit=500`,
    accessToken
  );
  return data.data || [];
}

export function parseLeadsFromActions(
  actions?: Array<{ action_type: string; value: string }>
): number {
  if (!actions) return 0;
  const leadAction = actions.find(
    (a) =>
      a.action_type === "lead" ||
      a.action_type === "offsite_conversion.fb_pixel_lead"
  );
  return leadAction ? parseInt(leadAction.value, 10) : 0;
}

export function inferFunnelStage(name: string): string | null {
  const lower = name.toLowerCase();
  if (
    lower.includes("awareness") ||
    lower.includes("reach") ||
    lower.includes("top") ||
    lower.includes("tof") ||
    lower.includes("re-engagement") ||
    lower.includes("reengagement")
  ) {
    return "top";
  }
  if (
    lower.includes("consideration") ||
    lower.includes("traffic") ||
    lower.includes("mid") ||
    lower.includes("mof") ||
    lower.includes("engagement")
  ) {
    return "mid";
  }
  if (
    lower.includes("conversion") ||
    lower.includes("lead") ||
    lower.includes("bottom") ||
    lower.includes("bof") ||
    lower.includes("retarget")
  ) {
    return "bottom";
  }
  return null;
}

export async function validateAccessToken(
  accessToken: string
): Promise<{ valid: boolean; error?: string }> {
  try {
    const data = await metaFetch<{ id: string; name: string }>(
      `${META_API_BASE}/me`,
      accessToken
    );
    return { valid: !!data.id };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
