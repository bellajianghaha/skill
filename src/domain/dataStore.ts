import { EMPTY_MARKETING_DATA, type MarketingData } from "./marketing";

export const MARKETING_STORAGE_KEY = "inbike-ai-marketing.data";
export const MARKETING_SCHEMA_VERSION = 1;
const BACKUP_FORMAT = "inbike-ai-marketing-backup";
const LEGACY_KEY_PREFIXES = ["tiktok-creator-sop-tool.", "tiktokCreatorSop."];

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
  length?: number;
  key?(index: number): string | null;
}

export interface LegacyStorageBackup {
  format: "inbike-legacy-preservation";
  exportedAt: string;
  legacy: Record<string, string>;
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
  // Corrupt or unsupported data is intentionally retained for manual recovery.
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

/** Export all recognized legacy values byte-for-byte; never changes source keys. */
export function backupLegacyStorage(storage?: StorageAdapter): string {
  const target = storage ?? browserStorage();
  if (!target) throw new Error("当前环境无法访问本地存储");
  if (typeof target.length !== "number" || typeof target.key !== "function") {
    throw new Error("存储适配器不支持完整枚举，无法安全备份旧数据");
  }
  const legacy: Record<string, string> = {};
  for (let i = 0; i < target.length; i += 1) {
    const key = target.key(i);
    if (key && LEGACY_KEY_PREFIXES.some(prefix => key.startsWith(prefix))) {
      const value = target.getItem(key);
      if (value !== null) legacy[key] = value;
    }
  }
  return JSON.stringify({ format: "inbike-legacy-preservation", exportedAt: new Date().toISOString(), legacy }, null, 2);
}

/** Migration is deliberately non-destructive: legacy records are quarantined, not platform-mapped. */
export function createLegacyMigrationReport(legacyBackupJson: string) {
  const parsed = JSON.parse(legacyBackupJson) as Partial<LegacyStorageBackup>;
  if (parsed.format !== "inbike-legacy-preservation" || !parsed.legacy || typeof parsed.legacy !== "object") {
    throw new Error("旧数据备份格式无效");
  }
  const keys = Object.keys(parsed.legacy);
  return {
    sourceKeys: keys,
    preservedRecordCount: keys.length,
    targetRecordCount: 0,
    requiresManualReview: keys.length > 0,
    warnings: keys.length
      ? ["检测到旧版 TikTok 工作流数据。当前不会将 TikTok 账号自动映射为小红书或抖音账号。", "请先下载并妥善保存完整旧数据备份，再制定逐字段迁移规则。"]
      : [],
    legacy: parsed.legacy,
  };
}

function parseCsvRows(input: string): string[][] {
  const source = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted && char === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("CSV 引号未闭合");
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function importMarketingCsv(input: string): MarketingData {
  const rows = parseCsvRows(input);
  const header = rows.shift();
  if (!header || header.join("|") !== "collection|id|record_json") throw new Error("CSV 表头不匹配，请使用 INBIKE 导出的 CSV 模板");
  const data: MarketingData = { ...EMPTY_MARKETING_DATA };
  for (const row of rows) {
    if (!row.length || !row[0]) continue;
    const [collection, id, json] = row;
    if (!(collection in data)) throw new Error(`未知数据集合：${collection}`);
    const record: unknown = JSON.parse(json);
    if (!record || typeof record !== "object" || (record as {id?: unknown}).id !== id) throw new Error("CSV 记录 ID 与内容不匹配");
    (data[collection as keyof MarketingData] as unknown[]).push(record);
  }
  return data;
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
  return "\uFEFF" + rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\n");
}
