import { describe, expect, it } from "vitest";
import { EMPTY_MARKETING_DATA } from "./marketing";
import {
  backupLegacyStorage,
  createLegacyMigrationReport,
  exportMarketingCsv,
  importMarketingCsv,
  loadMarketingData,
  parseBackup,
  restoreMarketingBackup,
  saveMarketingData,
  serializeBackup,
} from "./dataStore";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    get length() { return values.size; },
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe("INBIKE data store", () => {
  it("loads empty canonical collections when no local data exists", () => {
    expect(loadMarketingData(memoryStorage())).toEqual(EMPTY_MARKETING_DATA);
  });
  it("round-trips a versioned JSON backup and nullable unknown values", () => {
    const input = { ...EMPTY_MARKETING_DATA, products: [{ id: "p1", name: "初涧", createdAt: "2026-01-01", updatedAt: "2026-01-01", cost: null, inventory: null }] };
    expect(parseBackup(serializeBackup(input)).data).toEqual(input);
  });
  it("rejects an unknown schema version", () => {
    const backup = JSON.parse(serializeBackup(EMPTY_MARKETING_DATA));
    backup.schemaVersion = 99;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("不支持的备份版本");
  });
  it("saves and restores while preserving a pre-restore copy", () => {
    const storage = memoryStorage();
    saveMarketingData(EMPTY_MARKETING_DATA, storage);
    restoreMarketingBackup(serializeBackup(EMPTY_MARKETING_DATA), storage);
    expect(loadMarketingData(storage)).toEqual(EMPTY_MARKETING_DATA);
    expect(storage.getItem("inbike-ai-marketing.data.pre-restore.")).toBeNull();
    expect(storage.length).toBe(2);
  });
  it("does not erase malformed stored data when loading fails", () => {
    const storage = memoryStorage({ "inbike-ai-marketing.data": "{broken" });
    expect(() => loadMarketingData(storage)).toThrow();
    expect(storage.getItem("inbike-ai-marketing.data")).toBe("{broken");
  });
  it("backs up legacy TikTok keys without changing them", () => {
    const storage = memoryStorage({
      "tiktok-creator-sop-tool.creatorRows.v1": '[{"id":"old"}]',
      "tiktokCreatorSop.filmingRequirements": '{"productName":"legacy"}',
      "unrelated": "keep",
    });
    const backup = JSON.parse(backupLegacyStorage(storage));
    expect(backup.legacy["tiktok-creator-sop-tool.creatorRows.v1"]).toBe('[{"id":"old"}]');
    expect(backup.legacy["tiktokCreatorSop.filmingRequirements"]).toBe('{"productName":"legacy"}');
    expect(storage.getItem("tiktok-creator-sop-tool.creatorRows.v1")).toBe('[{"id":"old"}]');
  });
  it("quarantines old TikTok data instead of mapping it to Chinese platforms", () => {
    const report = createLegacyMigrationReport(backupLegacyStorage(memoryStorage({
      "tiktok-creator-sop-tool.creatorRows.v1": '[{"username":"@old"}]',
    })));
    expect(report.targetRecordCount).toBe(0);
    expect(report.requiresManualReview).toBe(true);
    expect(report.warnings.join(" ")).toContain("不会将 TikTok 账号自动映射");
  });
  it("round-trips CSV export and import", () => {
    const input = {
      ...EMPTY_MARKETING_DATA,
      products: [{ id: "p1", name: "初涧, 女款", createdAt: "2026-01-01", updatedAt: "2026-01-01", cost: null, inventory: null }],
    };
    expect(importMarketingCsv(exportMarketingCsv(input))).toEqual(input);
  });
});
