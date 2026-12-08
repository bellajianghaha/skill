import { EMPTY_MARKETING_DATA, type MarketingData } from "./marketing";

export const MARKETING_STORAGE_KEY = "inbike-ai-marketing.data";
export const MARKETING_SCHEMA_VERSION = 1;
const BACKUP_FORMAT = "inbike-ai-marketing-backup";

export interface MarketingBackup {
  format: typeof BACKUP_FORMAT;
  appId: "inbike-ai-marketing";
  schemaVersion: number;
  exportedAt: string;
  data: MarketingData;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): StorageAdapter | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

export function createBackup(data: MarketingData, now = new Date()): MarketingBackup {
  return { format: BACKUP_FORMAT, appId: "inbike-ai-marketing", schemaVersion: MARKETING_SCHEMA_VERSION, exportedAt: now.toISOString(), data };
}

export function serializeBackup(data: MarketingData, now?: Date): string {
  return JSON.stringify(createBackup(data, now), null, 2);
}

export function parseBackup(input: string): MarketingBackup {
  const parsed: unknown = JSON.parse(input);
  if (!parsed || typeof parsed !== "object") throw new Error("备份文件格式无效");
  const value = parsed as Partial<MarketingBackup>;
  if (value.format !== BACKUP_FORMAT || value.appId !== "inbike-ai-marketing") throw new Error("这不是 INBIKE AI MARKETING 备份文件");
  if (value.schemaVersion !== MARKETING_SCHEMA_VERSION) throw new Error(`不支持的备份版本：${value.schemaVersion}`);
  if (!value.data || typeof value.data !== "object") throw new Error("备份数据缺失");
  const collections = Object.keys(EMPTY_MARKETING_DATA) as Array<keyof MarketingData>;
  for (const key of collections) if (!Array.isArray(value.data[key])) throw new Error(`备份数据不完整：${key}`);
  return value as MarketingBackup;
}

export function loadMarketingData(storage = browserStorage()): MarketingData {
  if (!storage) return EMPTY_MARKETING_DATA;
  const raw = storage.getItem(MARKETING_STORAGE_KEY);
  if (!raw) return EMPTY_MARKETING_DATA;
  return parseBackup(raw).data;
}

export function saveMarketingData(data: MarketingData, storage = browserStorage()): void {
  storage?.setItem(MARKETING_STORAGE_KEY, serializeBackup(data));
}

export function restoreMarketingBackup(input: string, storage = browserStorage()): MarketingData {
  const backup = parseBackup(input);
  if (storage) {
    const existing = storage.getItem(MARKETING_STORAGE_KEY);
    if (existing !== null) storage.setItem(`${MARKETING_STORAGE_KEY}.pre-restore.${Date.now()}`, existing);
    storage.setItem(MARKETING_STORAGE_KEY, JSON.stringify(backup));
  }
  return backup.data;
}

/** Export every legacy value without modifying or deleting its original key. */
export function backupLegacyStorage(storage: StorageAdapter = window.localStorage): string {
  const legacy: Record<string, string> = {};
  for (let i = 0; i < (storage as Storage).length; i += 1) {
    const key = (storage as Storage).key(i);
    if (key?.startsWith("tiktok-creator-sop-tool.")) {
      const value = storage.getItem(key);
      if (value !== null) legacy[key] = value;
    }
  }
  return JSON.stringify({ format: "inbike-legacy-preservation", exportedAt: new Date().toISOString(), legacy }, null, 2);
}

export function downloadJsonBackup(data: MarketingData): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([serializeBackup(data)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "inbike-marketing-backup.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportMarketingCsv(data: MarketingData): string {
  const collections = Object.entries(data) as Array<[keyof MarketingData, Array<Record<string, unknown>>]>;
  const rows = [["collection", "id", "record_json"]];
  for (const [collection, records] of collections) {
    for (const record of records) rows.push([collection, String(record.id ?? ""), JSON.stringify(record)]);
  }
  return "\ufeff" + rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\n");
}
