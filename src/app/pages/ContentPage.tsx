import { useState, type FormEvent } from "react";
import type { ContentAsset, MarketingData, SocialPlatform } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, TextAreaField, Tag } from "../components";
import { formatDate, makeEntity, patchEntity, PLATFORM_LABELS, SOCIAL_PLATFORM_OPTIONS } from "../types";

type Draft = { collaborationId: string; platform: SocialPlatform; assetType: ContentAsset["assetType"]; url: string; publishedAt: string; authorizationStatus: string; authorizedUsage: string; expiresAt: string };
const blank: Draft = { collaborationId: "", platform: "xiaohongshu", assetType: "note", url: "", publishedAt: "", authorizationStatus: "pending", authorizedUsage: "", expiresAt: "" };

export function ContentPage(props: { data: MarketingData; onSave: (item: ContentAsset) => void; onDelete: (id: string) => void }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function edit(item: ContentAsset) {
    setEditingId(item.id);
    setDraft({ collaborationId: item.collaborationId, platform: item.platform, assetType: item.assetType, url: item.url || "", publishedAt: item.publishedAt?.slice(0, 10) || "", authorizationStatus: item.authorizationStatus || "unknown", authorizedUsage: (item.authorizedUsage || []).join("、"), expiresAt: item.expiresAt?.slice(0, 10) || "" });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.collaborationId) return;
    const values = {
      collaborationId: draft.collaborationId, platform: draft.platform, assetType: draft.assetType,
      url: draft.url.trim() || null, storageKey: null, publishedAt: draft.publishedAt || null,
      authorizationStatus: draft.authorizationStatus as ContentAsset["authorizationStatus"],
      authorizedUsage: draft.authorizedUsage.split(/[，,、\n]/).map((item) => item.trim()).filter(Boolean),
      expiresAt: draft.expiresAt || null,
    };
    const item = editingId ? patchEntity(props.data.contentAssets.find((entry) => entry.id === editingId)!, values) : makeEntity("asset", values);
    props.onSave(item);
    setNotice("内容资产已保存。");
    setDraft(blank);
    setEditingId(null);
  }
  return (
    <>
      <PageHeader eyebrow="CONTENT & RIGHTS" title="内容素材与授权" description="集中沉淀达人笔记、视频、图片和链接，并记录素材授权状态、用途与到期时间。" />
      <div className="content-grid">
        <Panel title={editingId ? "编辑内容资产" : "新增内容资产"} description="素材链接和授权范围都可以后续补充，未确认的授权不要标记为已授权。">
          {props.data.collaborations.length ? <form className="form-grid" onSubmit={submit}>
            <SelectField label="关联合作" value={draft.collaborationId} onChange={(value) => set("collaborationId", value)} placeholder="选择合作" options={props.data.collaborations.map((item) => {
              const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
              const product = props.data.products.find((entry) => entry.id === item.productId);
              return { value: item.id, label: (creator?.displayName || "未知达人") + " · " + (product?.name || "未知产品") };
            })} required />
            <SelectField label="内容平台" value={draft.platform} onChange={(value) => set("platform", value as SocialPlatform)} options={[...SOCIAL_PLATFORM_OPTIONS]} />
            <SelectField label="素材类型" value={draft.assetType} onChange={(value) => set("assetType", value as ContentAsset["assetType"])} options={[{ value: "note", label: "笔记" }, { value: "video", label: "视频" }, { value: "image", label: "图片" }, { value: "link", label: "链接" }, { value: "other", label: "其他" }]} />
            <Field label="素材 / 笔记链接" value={draft.url} onChange={(value) => set("url", value)} placeholder="https://..." />
            <Field label="发布日期" value={draft.publishedAt} onChange={(value) => set("publishedAt", value)} type="date" />
            <SelectField label="授权状态" value={draft.authorizationStatus} onChange={(value) => set("authorizationStatus", value)} options={[{ value: "pending", label: "待确认" }, { value: "authorized", label: "已授权" }, { value: "restricted", label: "限制用途" }, { value: "expired", label: "已过期" }, { value: "unknown", label: "未知" }]} />
            <TextAreaField label="授权用途" value={draft.authorizedUsage} onChange={(value) => set("authorizedUsage", value)} placeholder="例如：品牌账号转载、信息流投放、站外使用" rows={2} />
            <Field label="授权到期日期" value={draft.expiresAt} onChange={(value) => set("expiresAt", value)} type="date" />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "添加素材"}</ActionButton>{editingId ? <ActionButton onClick={() => { setEditingId(null); setDraft(blank); }}>取消编辑</ActionButton> : null}</div>
          </form> : <EmptyState title="暂无合作记录" description="先建立达人合作，再将笔记、图片或视频关联到具体合作。" />}
        </Panel>
        <Panel title="素材资产概览" description="授权状态与素材数量分开统计。">
          <div className="mini-stat-grid"><div><strong>{props.data.contentAssets.length}</strong><small>素材总数</small></div><div><strong>{props.data.contentAssets.filter((item) => item.authorizationStatus === "authorized").length}</strong><small>已授权</small></div><div><strong>{props.data.contentAssets.filter((item) => item.authorizationStatus === "pending").length}</strong><small>待确认授权</small></div><div><strong>{props.data.contentAssets.filter((item) => item.assetType === "video" || item.assetType === "image").length}</strong><small>图片 / 视频</small></div></div>
        </Panel>
      </div>
      <Panel title="素材清单">
        {props.data.contentAssets.length ? <TableFrame><thead><tr><th>达人 / 产品</th><th>平台</th><th>类型</th><th>发布日期</th><th>授权状态</th><th>用途 / 到期</th><th>操作</th></tr></thead><tbody>{[...props.data.contentAssets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((item) => {
          const collab = props.data.collaborations.find((entry) => entry.id === item.collaborationId);
          const creator = collab ? props.data.creators.find((entry) => entry.id === collab.creatorId) : undefined;
          const product = collab ? props.data.products.find((entry) => entry.id === collab.productId) : undefined;
          const safeUrl = item.url && /^https?:\\/\\//i.test(item.url) ? item.url : null;
          return <tr key={item.id}><td><strong>{creator?.displayName || "未知达人"}</strong><small>{product?.name || "未知产品"}</small></td><td>{PLATFORM_LABELS[item.platform]}</td><td>{item.assetType}</td><td>{formatDate(item.publishedAt)}</td><td><Tag tone={item.authorizationStatus === "authorized" ? "success" : item.authorizationStatus === "expired" ? "danger" : "warning"}>{item.authorizationStatus === "authorized" ? "已授权" : item.authorizationStatus === "restricted" ? "限制用途" : item.authorizationStatus === "expired" ? "已过期" : item.authorizationStatus === "pending" ? "待确认" : "未知"}</Tag></td><td>{(item.authorizedUsage || []).join("、") || "未填写"}<small>到期：{formatDate(item.expiresAt)}</small></td><td><div className="table-actions">{safeUrl ? <a className="text-button" href={safeUrl} target="_blank" rel="noreferrer">打开</a> : null}<button className="text-button" onClick={() => edit(item)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除这条素材记录？")) props.onDelete(item.id); }}>删除</button></div></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="暂无内容资产" description="把达人发布的笔记链接、图片视频和授权情况逐步沉淀到这里。" />}
      </Panel>
    </>
  );
}
