import { defaultCreatorFilmingRequirements, type CreatorFilmingRequirements } from './messageGenerator';
import type { CreatorRow, Campaign, Store } from './types';

export const CAMPAIGNS_STORAGE_KEY = 'tiktok-creator-sop-tool.campaigns.v1';
export const DEFAULT_STORE_ID = 'inbike';
export const DEFAULT_STORE_NAME = 'INBIKE';
export const ALL_STORES = 'ALL_STORES';

export function storeIdFromName(name: string): string {
  const normalized = normalizeName(name) || DEFAULT_STORE_NAME;
  return normalized.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || encodeURIComponent(normalized);
}

export function normalizeStoreName(name: string | undefined): string {
  return normalizeName(name ?? '') || DEFAULT_STORE_NAME;
}

export function normalizeStoreId(id: string | undefined, name?: string): string {
  return normalizeName(id ?? '') || (normalizeStoreName(name) === DEFAULT_STORE_NAME ? DEFAULT_STORE_ID : storeIdFromName(normalizeStoreName(name)));
}

export function normalizeStore(input: { storeId?: string; storeName?: string }): Store {
  const storeName = normalizeStoreName(input.storeName);
  return { name: storeName, id: normalizeStoreId(input.storeId, storeName) };
}


const PRESET_REQUIREMENTS: Record<string, Partial<Campaign>> = {};

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage;
}

function normalizeName(name: string): string {
  return name.trim();
}

export function campaignIdFromName(name: string): string {
  const normalized = normalizeName(name) || '未命名产品';
  return normalized.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || encodeURIComponent(normalized);
}

export function campaignIdentity(storeId: string, campaignId: string): string {
  return `${storeId}::${campaignId}`;
}

export function createCampaignFromName(name: string, fallback: CreatorFilmingRequirements = defaultCreatorFilmingRequirements, storeName = DEFAULT_STORE_NAME, storeId = normalizeStoreId(undefined, storeName)): Campaign {
  const productName = normalizeName(name) || fallback.productName;
  const preset = PRESET_REQUIREMENTS[productName] ?? {};
  return {
    id: campaignIdFromName(productName),
    storeId,
    storeName: normalizeStoreName(storeName),
    productName,
    sellingPoints: preset.sellingPoints ?? '',
    requirements: preset.requirements ?? fallback.requirements,
    keyContentPoints: preset.keyContentPoints ?? fallback.keyContentPoints,
    avoidShots: preset.avoidShots ?? '',
    videoCount: preset.videoCount ?? fallback.videoCount ?? String((preset.requirements ?? fallback.requirements).join('\n').match(/(\d+)\s*条视频/)?.[1] ?? ''),
    videoLength: preset.videoLength ?? fallback.videoLength ?? ((preset.requirements ?? fallback.requirements).find((item) => item.includes('秒')) ?? ''),
    tagRequirement: preset.tagRequirement ?? fallback.productLinkRequirement ?? '按合作平台与双方约定执行商品关联（如适用）',
    productLink: preset.productLink ?? '',
    referenceLinks: preset.referenceLinks ?? fallback.referenceLinks ?? [],
    defaultMessageSetting: preset.defaultMessageSetting ?? '根据当前产品资料、内容平台和合作约定生成达人沟通内容。',
    notes: preset.notes ?? '',
  };
}

export function detectCampaignNames(rows: CreatorRow[]): Array<{ storeId: string; storeName: string; productName: string }> {
  const byIdentity = new Map<string, { storeId: string; storeName: string; productName: string }>();
  rows.forEach((row) => {
    const productName = row.product.trim();
    if (!productName) return;
    const storeName = normalizeStoreName(row.storeName);
    const storeId = normalizeStoreId(row.storeId, storeName);
    byIdentity.set(campaignIdentity(storeId, campaignIdFromName(productName)), { storeId, storeName, productName });
  });
  return Array.from(byIdentity.values());
}

export function loadCampaigns(): Campaign[] {
  const saved = storage()?.getItem(CAMPAIGNS_STORAGE_KEY);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved) as Campaign[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.productName).map((item) => {
      const storeName = normalizeStoreName(item.storeName);
      const storeId = normalizeStoreId(item.storeId, storeName);
      return ({ ...createCampaignFromName(item.productName, defaultCreatorFilmingRequirements, storeName, storeId), ...item, storeId, storeName, id: item.id || campaignIdFromName(item.productName) });
    });
  } catch {
    // Keep invalid legacy content untouched until it has been backed up.
    return [];
  }
}

export function saveCampaigns(campaigns: Campaign[]): void {
  const target = storage();
  if (!target) return;
  target.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(campaigns));
}

export function mergeDetectedCampaigns(saved: Campaign[], rows: CreatorRow[], fallback: CreatorFilmingRequirements = defaultCreatorFilmingRequirements): Campaign[] {
  const byIdentity = new Map<string, Campaign>(saved.map((campaign) => {
    const storeName = normalizeStoreName(campaign.storeName);
    const storeId = normalizeStoreId(campaign.storeId, storeName);
    const normalized = { ...campaign, storeId, storeName, id: campaign.id || campaignIdFromName(campaign.productName) };
    return [campaignIdentity(storeId, normalized.id), normalized] as const;
  }));
  detectCampaignNames(rows).forEach(({ storeId, storeName, productName }) => {
    const key = campaignIdentity(storeId, campaignIdFromName(productName));
    if (!byIdentity.has(key)) byIdentity.set(key, createCampaignFromName(productName, fallback, storeName, storeId));
  });
  return Array.from(byIdentity.values());
}

export function campaignToFilmingRequirements(campaign: Campaign | undefined, fallback: CreatorFilmingRequirements): CreatorFilmingRequirements {
  if (!campaign) return fallback;
  const requiredScenes = (campaign.keyContentPoints ?? []).join('；') || fallback.requiredScenes;
  const requirements = [campaign.videoCount, campaign.videoLength, ...(campaign.requirements ?? []), campaign.tagRequirement]
    .filter((item): item is string => Boolean(item?.trim()));
  const referenceLinks = campaign.referenceLinks ?? fallback.referenceLinks ?? [];
  return {
    productName: campaign.productName || fallback.productName,
    requiredScenes,
    sellingPoints: campaign.sellingPoints || fallback.sellingPoints,
    videoLength: campaign.videoLength || fallback.videoLength,
    videoCount: campaign.videoCount || fallback.videoCount,
    avoidShots: campaign.avoidShots || fallback.avoidShots,
    productLinkRequirement: [campaign.tagRequirement, campaign.productLink].filter(Boolean).join('；') || fallback.productLinkRequirement,
    referenceVideoLinks: referenceLinks.join('\n') || fallback.referenceVideoLinks,
    requirements: requirements.length ? requirements : fallback.requirements,
    keyContentPoints: campaign.keyContentPoints?.length ? campaign.keyContentPoints : fallback.keyContentPoints,
    referenceLinks,
  };
}
