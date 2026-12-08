import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { Creator, CreatorAccount, MarketingData, SocialPlatform } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, TextAreaField, Tag } from "../components";
import { downloadCreatorsExcel, parseCreatorSpreadsheet, type CreatorImportResult } from "../creatorImportExport";
import { makeEntity, nullableInteger, patchEntity, PLATFORM_LABELS, SOCIAL_PLATFORM_OPTIONS } from "../types";

type Draft = { displayName: string; platform: SocialPlatform; handle: string; profileUrl: string; followerCount: string; notes: string };
const blank: Draft = { displayName: "", platform: "xiaohongshu", handle: "", profileUrl: "", followerCount: "", notes: "" };

export function CreatorsPage(props: {
  data: MarketingData;
  onSave: (creator: Creator, account: CreatorAccount, previousAccountId?: string) => void;
  onDelete: (creatorId: string) => void;
  onImport: (result: CreatorImportResult) => { imported: number; duplicates: number };
}) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const filtered = useMemo(() => props.data.creators.filter((creator) => {
    const account = props.data.creatorAccounts.find((item) => item.creatorId === creator.id);
    const matchesSearch = !search || (creator.displayName + " " + (account?.handle || "") + " " + (account?.profileUrl || "")).toLowerCase().includes(search.toLowerCase());
    const matchesPlatform = platformFilter === "all" || account?.platform === platformFilter;
    return matchesSearch && matchesPlatform;
  }), [props.data, search, platformFilter]);

  const accountPlatformOptions = draft.platform === "tiktok" ? [...SOCIAL_PLATFORM_OPTIONS, { value: "tiktok", label: "TikTok（历史数据）" }] : [...SOCIAL_PLATFORM_OPTIONS];
  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  function edit(creator: Creator) {
    const account = props.data.creatorAccounts.find((item) => item.creatorId === creator.id);
    setEditingId(creator.id);
    setDraft({
      displayName: creator.displayName,
      platform: account?.platform || "xiaohongshu",
      handle: account?.handle || "",
      profileUrl: account?.profileUrl || "",
      followerCount: account?.followerCount == null ? "" : String(account.followerCount),
      notes: creator.notes || "",
    });
    setNotice("");
  }
  function cancelEdit() {
    setEditingId(null);
    setDraft(blank);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const handle = draft.handle.trim().replace(/^@/, "");
    if (!draft.displayName.trim() || !handle) return;
    const currentAccount = editingId ? props.data.creatorAccounts.find((item) => item.creatorId === editingId) : undefined;
    const identity = handle.toLowerCase();
    const duplicate = props.data.creatorAccounts.find((account) =>
      account.platform === draft.platform &&
      account.id !== currentAccount?.id &&
      (account.handle.trim().replace(/^@/, "").toLowerCase() === identity ||
        (draft.profileUrl && account.profileUrl?.replace(/\/$/, "") === draft.profileUrl.trim().replace(/\/$/, ""))),
    );
    if (duplicate) {
      const owner = props.data.creators.find((item) => item.id === duplicate.creatorId);
      setNotice("发现重复账号：" + (owner?.displayName || duplicate.handle) + "，平台为" + PLATFORM_LABELS[duplicate.platform] + "。请先核对已有资料。");
      return;
    }
    const creator = editingId
      ? patchEntity(props.data.creators.find((item) => item.id === editingId)!, { displayName: draft.displayName.trim(), notes: draft.notes.trim() || null })
      : makeEntity("creator", { displayName: draft.displayName.trim(), realName: null, notes: draft.notes.trim() || null, tags: [] });
    const account = currentAccount
      ? patchEntity(currentAccount, { platform: draft.platform, handle, profileUrl: draft.profileUrl.trim() || null, followerCount: nullableInteger(draft.followerCount) })
      : makeEntity("account", { creatorId: creator.id, platform: draft.platform, handle, profileUrl: draft.profileUrl.trim() || null, followerCount: nullableInteger(draft.followerCount), verifiedAt: null });
    props.onSave(creator, account, currentAccount?.id);
    setNotice(editingId ? "达人资料已更新。" : "达人已添加。");
    cancelEdit();
  }
  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const result = await parseCreatorSpreadsheet(file);
      const summary = props.onImport(result);
      setNotice("导入完成：新增 " + summary.imported + " 位达人，重复跳过 " + summary.duplicates + " 条；无法识别平台的行已跳过 " + result.skippedRows + " 条。");
      if (result.warnings.length) setNotice((current) => current + " " + result.warnings.slice(0, 2).join(" "));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "文件导入失败。");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  return (
    <>
      <PageHeader eyebrow="CRM / CREATOR DATABASE" title="达人资源库" description="以达人为主体，独立维护小红书、抖音账号；同一达人可以拥有多个平台账号。" actions={<><ActionButton onClick={() => void downloadCreatorsExcel(props.data.creators, props.data.creatorAccounts)}>导出 Excel</ActionButton><label className="btn secondary file-button">{busy ? "正在读取…" : "导入 Excel / CSV"}<input type="file" accept=".xlsx,.xls,.csv" onChange={(event) => void importFile(event)} disabled={busy} /></label></>} />
      <div className="content-grid">
        <Panel title={editingId ? "编辑达人" : "新增达人"} description="同一平台的账号或主页链接重复时会提醒，避免重复建档。">
          <form className="form-grid" onSubmit={submit}>
            <Field label="达人名称" value={draft.displayName} onChange={(value) => set("displayName", value)} placeholder="例如：骑行日常小A" required />
            <SelectField label="平台" value={draft.platform} onChange={(value) => set("platform", value as SocialPlatform)} options={accountPlatformOptions} />
            <Field label="达人账号" value={draft.handle} onChange={(value) => set("handle", value)} placeholder="例如：@bella_rides" required />
            <Field label="主页链接" value={draft.profileUrl} onChange={(value) => set("profileUrl", value)} placeholder="https://..." />
            <Field label="粉丝数" value={draft.followerCount} onChange={(value) => set("followerCount", value)} type="number" min="0" placeholder="未知可留空" />
            <TextAreaField label="达人备注" value={draft.notes} onChange={(value) => set("notes", value)} placeholder="内容风格、合作偏好、沟通情况…" rows={3} />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "添加达人"}</ActionButton>{editingId ? <ActionButton onClick={cancelEdit}>取消编辑</ActionButton> : null}</div>
          </form>
        </Panel>
        <Panel title="资源概览" description="达人主体与账号分开计数，方便后续跨平台归并。">
          <div className="mini-stat-grid"><div><strong>{props.data.creators.length}</strong><small>达人主体</small></div><div><strong>{props.data.creatorAccounts.length}</strong><small>平台账号</small></div><div><strong>{props.data.creatorAccounts.filter((item) => item.platform === "xiaohongshu").length}</strong><small>小红书账号</small></div><div><strong>{props.data.creatorAccounts.filter((item) => item.platform === "douyin").length}</strong><small>抖音账号</small></div></div>
          <p className="helper-text">Excel 导入必须包含平台字段。未标明平台的记录会跳过，不会自动推断为小红书或抖音。</p>
        </Panel>
      </div>
      <Panel title="达人列表" description={"当前显示 " + filtered.length + " / " + props.data.creators.length + " 位达人"}>
        <div className="toolbar"><Field label="搜索达人" value={search} onChange={setSearch} placeholder="搜索名称、账号或主页链接" /><SelectField label="平台筛选" value={platformFilter} onChange={setPlatformFilter} options={[{ value: "all", label: "全部平台" }, ...SOCIAL_PLATFORM_OPTIONS, { value: "tiktok", label: "TikTok（历史数据）" }]} /></div>
        {filtered.length ? <TableFrame><thead><tr><th>达人</th><th>平台账号</th><th>粉丝数</th><th>合作数</th><th>备注</th><th>操作</th></tr></thead><tbody>{filtered.map((creator) => {
          const accounts = props.data.creatorAccounts.filter((item) => item.creatorId === creator.id);
          const collaborations = props.data.collaborations.filter((item) => item.creatorId === creator.id).length;
          return <tr key={creator.id}><td><strong>{creator.displayName}</strong><small>{creator.realName || "达人主体"}</small></td><td>{accounts.map((account) => <div key={account.id} className="account-line"><Tag>{PLATFORM_LABELS[account.platform]}</Tag><span>{account.handle}</span></div>)}</td><td>{accounts.map((account) => <div key={account.id}>{account.followerCount == null ? "未填写" : account.followerCount.toLocaleString("zh-CN")}</div>)}</td><td>{collaborations}</td><td className="notes-cell">{creator.notes || "—"}</td><td><div className="table-actions"><button className="text-button" onClick={() => edit(creator)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除该达人及其关联合作、跟进、寄样和内容记录？")) props.onDelete(creator.id); }}>删除</button></div></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="还没有匹配的达人" description="新增达人，或导入包含平台字段的 Excel / CSV 文件。" />}
      </Panel>
    </>
  );
}
