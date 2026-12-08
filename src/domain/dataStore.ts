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
export interface MarketingRepository {
  load(): Promise<MarketingData>;
  save(data: MarketingData): Promise<void>;
  backup(data: MarketingData): string;
  restore(input: string): Promise<MarketingData>;
  exportCsv(data: MarketingData): string;
  importCsv(input: string): MarketingData;
}
type SchemaMigration = (data: unknown) => unknown;
const migrations = new Map<number, SchemaMigration>();

export function registerMarketingMigration(fromVersion: number, migrate: SchemaMigration): void {
  if (!Number.isInteger(fromVersion) || fromVersion < 0 || fromVersion >= MARKETING_SCHEMA_VERSION) {
    throw new Error("迁移版本号无效");
  }
  migrations.set(fromVersion, migrate);
}
registerMarketingMigration(0, (input) => {
  const source = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const migrated: Record<string, unknown> = {};
  for (const collection of Object.keys(EMPTY_MARKETING_DATA)) {
    migrated[collection] = Array.isArray(source[collection]) ? source[collection] : [];
  }
  return migrated;
});

function browserStorage(): StorageAdapter | null {
  return typeof window === "undefined" ? null : window.localStorage;
}
function assertMarketingData(input: unknown): asserts input is MarketingData {
  if (!input || typeof input !== "object") throw new Error("备份数据缺失");
  const data = input as Record<string, unknown>;
  for (const collection of Object.keys(EMPTY_MARKETING_DATA)) {
    if (!Array.isArray(data[collection])) throw new Error("备份数据不完整：" + collection);
    for (const record of data[collection] as unknown[]) {
      if (!record || typeof record !== "object" || typeof (record as { id?: unknown }).id !== "string") {
        throw new Error("数据集合 " + collection + " 中存在缺少 ID 的记录");
      }
    }
  }
}
export function createBackup(data: MarketingData, now = new Date()): MarketingBackup {
  assertMarketingData(data);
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
  if (!Number.isInteger(value.schemaVersion) || (value.schemaVersion as number) < 0) throw new Error("备份版本号无效");
  if ((value.schemaVersion as number) > MARKETING_SCHEMA_VERSION) throw new Error("备份来自较新版本，请先升级工作台再恢复");
  let version = value.schemaVersion as number;
  let data: unknown = value.data;
  while (version < MARKETING_SCHEMA_VERSION) {
    const migration = migrations.get(version);
    if (!migration) throw new Error("缺少从版本 " + version + " 升级的迁移程序");
    data = migration(data);
    version += 1;
  }
  assertMarketingData(data);
  return {
    format: BACKUP_FORMAT,
    appId: "inbike-ai-marketing",
    schemaVersion: MARKETING_SCHEMA_VERSION,
    exportedAt: value.exportedAt || new Date().toISOString(),
    data,
  };
}
export function loadMarketingData(storage = browserStorage()): MarketingData {
  if (!storage) return EMPTY_MARKETING_DATA;
  const raw = storage.getItem(MARKETING_STORAGE_KEY);
  if (!raw) return EMPTY_MARKETING_DATA;
  // Corrupt or unsupported data is retained for manual recovery.
  return parseBackup(raw).data;
}
export function saveMarketingData(data: MarketingData, storage = browserStorage()): void {
  assertMarketingData(data);
  storage?.setItem(MARKETING_STORAGE_KEY, serializeBackup(data));
}
export function restoreMarketingBackup(input: string, storage = browserStorage()): MarketingData {
  const backup = parseBackup(input);
  if (storage) {
    const existing = storage.getItem(MARKETING_STORAGE_KEY);
    if (existing !== null) storage.setItem(MARKETING_STORAGE_KEY + ".pre-restore." + Date.now(), existing);
    storage.setItem(MARKETING_STORAGE_KEY, JSON.stringify(backup));
  }
  return backup.data;
}
export function preserveAndResetMarketingData(storage = browserStorage()): MarketingData {
  if (!storage) return EMPTY_MARKETING_DATA;
  const existing = storage.getItem(MARKETING_STORAGE_KEY);
  if (existing !== null) storage.setItem(MARKETING_STORAGE_KEY + ".recovery." + Date.now(), existing);
  saveMarketingData(EMPTY_MARKETING_DATA, storage);
  return EMPTY_MARKETING_DATA;
}
/** Export all recognized legacy values byte-for-byte; never changes source keys. */
export function backupLegacyStorage(storage?: StorageAdapter): string {
  const target = storage ?? browserStorage();
  if (!target) throw new Error("当前环境无法访问本地存储");
  if (typeof target.length !== "number" || typeof target.key !== "function") throw new Error("存储适配器不支持完整枚举，无法安全备份旧数据");
  const legacy: Record<string, string> = {};
  for (let i = 0; i < target.length; i += 1) {
    const key = target.key(i);
    if (key && LEGACY_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      const value = target.getItem(key);
      if (value !== null) legacy[key] = value;
    }
  }
  return JSON.stringify({ format: "inbike-legacy-preservation", exportedAt: new Date().toISOString(), legacy }, null, 2);
}
/** Legacy TikTok records are quarantined for review, never platform-mapped. */
export function createLegacyMigrationReport(legacyBackupJson: string) {
  const parsed = JSON.parse(legacyBackupJson) as Partial<LegacyStorageBackup>;
  if (parsed.format !== "inbike-legacy-preservation" || !parsed.legacy || typeof parsed.legacy !== "object") throw new Error("旧数据备份格式无效");
  const keys = Object.keys(parsed.legacy);
  return {
    sourceKeys: keys,
    preservedRecordCount: keys.length,
    targetRecordCount: 0,
    requiresManualReview: keys.length > 0,
    warnings: keys.length ? [
      "检测到旧版 TikTok 工作流数据。当前不会将 TikTok 账号自动映射为小红书或抖音账号。",
      "请先下载并妥善保存完整旧数据备份，再制定逐字段迁移规则。",
    ] : [],
    legacy: parsed.legacy,
  };
}
function parseCsvRows(input: string): string[][] {
  const source = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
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
  const data: MarketingData = {
    creators: [], creatorAccounts: [], products: [], collaborations: [],
    followUpActivities: [], sampleShipments: [], contentAssets: [],
    performanceSnapshots: [], attributionRecords: [],
  };
  for (const row of rows) {
    if (!row.length || !row[0]) continue;
    const collection = row[0], id = row[1], json = row[2];
    if (!(collection in data)) throw new Error("未知数据集合：" + collection);
    const record: unknown = JSON.parse(json);
    if (!record || typeof record !== "object" || (record as { id?: unknown }).id !== id) throw new Error("CSV 记录 ID 与内容不匹配");
    (data[collection as keyof MarketingData] as unknown[]).push(record);
  }
  assertMarketingData(data);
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
  assertMarketingData(data);
  const collections = Object.entries(data) as Array<[keyof MarketingData, Array<Record<string, unknown>>]>;
  const rows: string[][] = [["collection", "id", "record_json"]];
  for (const [collection, records] of collections) {
    for (const record of records) rows.push([collection, String(record.id), JSON.stringify(record)]);
  }
  return "\uFEFF" + rows.map((row) => row.map((value) => {
    const text = String(value ?? "");
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }).join(",")).join("\n");
}
export function createMarketingRepository(storage = browserStorage()): MarketingRepository {
  return {
    load: async () => loadMarketingData(storage),
    save: async (data) => saveMarketingData(data, storage),
    backup: (data) => serializeBackup(data),
    restore: async (input) => restoreMarketingBackup(input, storage),
    exportCsv: (data) => exportMarketingCsv(data),
    importCsv: (input) => importMarketingCsv(input),
  };
}
