import type { Creator, CreatorAccount, SocialPlatform } from "../domain/marketing";
import { makeEntity, PLATFORM_LABELS } from "./types";

export type CreatorImportResult = {
  creators: Creator[];
  accounts: CreatorAccount[];
  skippedRows: number;
  warnings: string[];
};

function normalizedHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\\s_/-]+/g, "");
}
function readValue(record: Record<string, unknown>, aliases: string[]): string {
  const wanted = aliases.map(normalizedHeader);
  const entry = Object.entries(record).find(([key]) => wanted.includes(normalizedHeader(key)));
  return entry?.[1] === undefined || entry?.[1] === null ? "" : String(entry[1]).trim();
}
function parsePlatform(value: string): SocialPlatform | null {
  const key = value.trim().toLowerCase();
  if (["小红书", "xiaohongshu", "rednote", "xhs"].includes(key)) return "xiaohongshu";
  if (["抖音", "douyin", "dy"].includes(key)) return "douyin";
  if (["tiktok", "tik tok"].includes(key)) return "tiktok";
  return null;
}
function safeFollowerCount(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(/[,，]/g, ""));
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

export async function parseCreatorSpreadsheet(file: File): Promise<CreatorImportResult> {
  const XLSX = await import("xlsx");
  const extension = file.name.split(".").pop()?.toLowerCase();
  const workbook = extension === "csv"
    ? XLSX.read(await file.text(), { type: "string" })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("文件中没有可读取的工作表");
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  const creators: Creator[] = [];
  const accounts: CreatorAccount[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  let skippedRows = 0;

  rows.forEach((row, index) => {
    const platformText = readValue(row, ["平台", "社媒平台", "platform", "social platform"]);
    const platform = parsePlatform(platformText);
    const handle = readValue(row, ["达人账号", "账号", "用户名", "handle", "username", "account"]);
    const profileUrl = readValue(row, ["主页链接", "账号链接", "主页", "profile url", "profile link", "url"]);
    const displayName = readValue(row, ["达人名称", "达人昵称", "名称", "creator name", "display name", "name"]) || handle;
    if (!platform || (!handle && !profileUrl)) {
      skippedRows += 1;
      warnings.push("第 " + (index + 2) + " 行缺少可识别的平台或账号，已跳过；不会猜测平台归属。");
      return;
    }
    const identity = (handle || profileUrl).trim().replace(/^@/, "").toLowerCase();
    const duplicateKey = platform + ":" + identity;
    if (seen.has(duplicateKey)) {
      skippedRows += 1;
      warnings.push("第 " + (index + 2) + " 行与本次文件中的 " + PLATFORM_LABELS[platform] + " 账号重复，已跳过。");
      return;
    }
    seen.add(duplicateKey);
    const creator = makeEntity("creator", {
      displayName: displayName || "未命名达人",
      realName: null,
      notes: readValue(row, ["备注", "达人备注", "notes"]) || null,
      tags: [],
    });
    const account = makeEntity("account", {
      creatorId: creator.id,
      platform,
      handle: handle || profileUrl,
      profileUrl: profileUrl || null,
      followerCount: safeFollowerCount(readValue(row, ["粉丝数", "粉丝量", "followers", "follower count"])),
      verifiedAt: null,
    });
    creators.push(creator);
    accounts.push(account);
  });

  return { creators, accounts, skippedRows, warnings };
}

export async function downloadCreatorsExcel(creators: Creator[], accounts: CreatorAccount[]): Promise<void> {
  const XLSX = await import("xlsx");
  const creatorRows = creators.map((creator) => ({
    达人名称: creator.displayName,
    备注: creator.notes || "",
    标签: (creator.tags || []).join("、"),
    创建时间: creator.createdAt,
  }));
  const accountRows = accounts.map((account) => ({
    达人ID: account.creatorId,
    平台: PLATFORM_LABELS[account.platform],
    达人账号: account.handle,
    主页链接: account.profileUrl || "",
    粉丝数: account.followerCount ?? "",
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(creatorRows), "达人");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(accountRows), "达人账号");
  XLSX.writeFile(workbook, "INBIKE-达人资源库.xlsx");
}
