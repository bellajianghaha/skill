import { afterEach, describe, expect, it } from "vitest";
import { EMPTY_MARKETING_DATA } from "./marketing";
import { loadMarketingData, parseBackup, restoreMarketingBackup, saveMarketingData, serializeBackup } from "./dataStore";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe("INBIKE data store", () => {
  it("loads empty canonical collections when no local data exists", () => {
    expect(loadMarketingData(memoryStorage())).toEqual(EMPTY_MARKETING_DATA);
  });
  it("round-trips a versioned JSON backup", () => {
    const input = { ...EMPTY_MARKETING_DATA, products: [{ id: "p1", name: "初涧", createdAt: "2026-01-01", updatedAt: "2026-01-01", cost: null, inventory: null }] };
    expect(parseBackup(serializeBackup(input)).data).toEqual(input);
  });
  it("rejects an unknown schema version", () => {
    const backup = JSON.parse(serializeBackup(EMPTY_MARKETING_DATA));
    backup.schemaVersion = 99;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("不支持的备份版本");
  });
  it("saves and restores without deleting the existing value before backup", () => {
    const storage = memoryStorage();
    saveMarketingData(EMPTY_MARKETING_DATA, storage);
    restoreMarketingBackup(serializeBackup(EMPTY_MARKETING_DATA), storage);
    expect(loadMarketingData(storage)).toEqual(EMPTY_MARKETING_DATA);
  });
});
