import type { EntityBase, SocialPlatform } from "../domain/marketing";

export type AppPage =
  | "dashboard"
  | "creators"
  | "products"
  | "collaborations"
  | "followups"
  | "shipments"
  | "content"
  | "performance"
  | "settings";

export const SOCIAL_PLATFORM_OPTIONS = [
  { value: "xiaohongshu", label: "小红书" },
  { value: "douyin", label: "抖音" },
] as const;

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  xiaohongshu: "小红书",
  douyin: "抖音",
  tiktok: "TikTok（历史数据）",
};
export const COMMERCE_PLATFORM_OPTIONS = [
  { value: "taobao", label: "淘宝" },
  { value: "douyin_mall", label: "抖音商城" },
] as const;
export const COLLABORATION_TYPE_OPTIONS = [
  { value: "product_exchange", label: "置换合作" },
  { value: "commission", label: "返佣合作" },
  { value: "paid", label: "付费合作" },
  { value: "hybrid", label: "混合合作" },
] as const;

export function makeId(prefix: string): string {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  return prefix + "_" + random;
}

export function makeEntity<T extends object>(prefix: string, fields: T): EntityBase & T {
  const now = new Date().toISOString();
  return { id: makeId(prefix), createdAt: now, updatedAt: now, ...fields };
}

export function patchEntity<T extends EntityBase>(entity: T, patch: Partial<T>): T {
  return { ...entity, ...patch, updatedAt: new Date().toISOString() };
}

export function nullableNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function nullableInteger(value: string): number | null {
  const parsed = nullableNumber(value);
  return parsed === null ? null : Math.max(0, Math.floor(parsed));
}

export function formatMoney(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "未填写"
    : new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", maximumFractionDigits: 2 }).format(value);
}

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "未填写"
    : new Intl.NumberFormat("zh-CN").format(value);
}

export function formatDate(value?: string | null): string {
  if (!value) return "未设置";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
