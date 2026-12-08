import { describe, expect, it } from "vitest";
import { EMPTY_MARKETING_DATA } from "./marketing";
import {
  backupLegacyStorage,
  createLegacyMigrationReport,
  createMarketingRepository,
  exportMarketingCsv,
  importMarketingCsv,
  loadMarketingData,
  parseBackup,
  preserveAndResetMarketingData,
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
    const input = { ...EMPTY_MARKETING_DATA, products: [{
      id: "p1", name: "初涧", createdAt: "2026-01-01", updatedAt: "2026-01-01", cost: null, inventory: null,
    }] };
    expect(parseBackup(serializeBackup(input)).data).toEqual(input);
  });
  it("rejects a future schema version", () => {
    const backup = JSON.parse(serializeBackup(EMPTY_MARKETING_DATA));
    backup.schemaVersion = 99;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("较新版本");
  });
  it("migrates a version zero envelope through the explicit migration registry", () => {
    const versionZero = {
      format: "inbike-ai-marketing-backup",
      appId: "inbike-ai-marketing",
      schemaVersion: 0,
      exportedAt: "2026-01-01T00:00:00.000Z",
      data: { creators: [{ id: "c1" }] },
    };
    const restored = parseBackup(JSON.stringify(versionZero));
    expect(restored.schemaVersion).toBe(1);
    expect(restored.data.creators).toEqual([{ id: "c1" }]);
    expect(restored.data.products).toEqual([]);
  });
  it("saves and restores while preserving a pre-restore copy", () => {
    const storage = memoryStorage();
    saveMarketingData(EMPTY_MARKETING_DATA, storage);
    restoreMarketingBackup(serializeBackup(EMPTY_MARKETING_DATA), storage);
    expect(loadMarketingData(storage)).toEqual(EMPTY_MARKETING_DATA);
    expect(storage.length).toBe(2);
    expect(Array.from({ length: storage.length }, (_, i) => storage.key(i)).some((key) => key?.startsWith("inbike-ai-marketing.data.pre-restore."))).toBe(true);
  });
  it("does not erase malformed stored data when loading fails", () => {
    const storage = memoryStorage({ "inbike-ai-marketing.data": "{broken" });
    expect(() => loadMarketingData(storage)).toThrow();
    expect(storage.getItem("inbike-ai-marketing.data")).toBe("{broken");
  });
  it("backs up legacy TikTok keys byte-for-byte without changing them", () => {
    const storage = memoryStorage({
      "tiktok-creator-sop-tool.creatorRows.v1": '[{"id":"old"}]',
      "tiktokCreatorSop.filmingRequirements": '{"productName":"legacy"}',
      unrelated: "keep",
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
    const input = { ...EMPTY_MARKETING_DATA, products: [{
      id: "p1", name: "初涧, 女款", createdAt: "2026-01-01", updatedAt: "2026-01-01", cost: null, inventory: null,
    }] };
    expect(importMarketingCsv(exportMarketingCsv(input))).toEqual(input);
  });
  it("exposes an asynchronous repository boundary that can be replaced by a cloud adapter later", async () => {
    const repository = createMarketingRepository(memoryStorage());
    await repository.save(EMPTY_MARKETING_DATA);
    expect(await repository.load()).toEqual(EMPTY_MARKETING_DATA);
    expect(repository.importCsv(repository.exportCsv(EMPTY_MARKETING_DATA))).toEqual(EMPTY_MARKETING_DATA);
  });
  it("preserves corrupt current data before explicitly initializing a fresh workspace", () => {
    const storage = memoryStorage({ "inbike-ai-marketing.data": "{broken" });
    preserveAndResetMarketingData(storage);
    expect(loadMarketingData(storage)).toEqual(EMPTY_MARKETING_DATA);
    expect(Array.from({ length: storage.length }, (_, i) => storage.key(i)).some((key) => key?.startsWith("inbike-ai-marketing.data.recovery."))).toBe(true);
  });
});
