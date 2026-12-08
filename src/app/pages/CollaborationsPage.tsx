import { useMemo, useState, type FormEvent } from "react";
import type { Collaboration, CollaborationType, CommercePlatform, MarketingData, SocialPlatform } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, Tag, TextAreaField } from "../components";
import { COLLABORATION_TYPE_OPTIONS, COMMERCE_PLATFORM_OPTIONS, formatDate, formatMoney, makeEntity, nullableNumber, patchEntity, PLATFORM_LABELS, SOCIAL_PLATFORM_OPTIONS } from "../types";

type Draft = { creatorId: string; productId: string; platform: SocialPlatform; commercePlatform: string; collaborationType: string; status: string; budget: string; commissionRate: string; notes: string };
const blank: Draft = { creatorId: "", productId: "", platform: "xiaohongshu", commercePlatform: "", collaborationType: "", status: "待建联", budget: "", commissionRate: "", notes: "" };
const STATUS_OPTIONS = ["待建联", "已建联", "沟通中", "待寄样", "已寄样", "已签收", "内容制作中", "待发布", "已发布", "已完成", "合作失败", "已取消"].map((value) => ({ value, label: value }));

export function CollaborationsPage(props: { data: MarketingData; onSave: (item: Collaboration) => void; onDelete: (id: string) => void }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const records = useMemo(() => props.data.collaborations.filter((item) => filter === "all" || item.status === filter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [props.data.collaborations, filter]);
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function edit(item: Collaboration) {
    setEditingId(item.id);
    setDraft({ creatorId: item.creatorId, productId: item.productId, platform: item.platform, commercePlatform: item.commercePlatform || "", collaborationType: item.collaborationType, status: item.status, budget: item.budget == null ? "" : String(item.budget), commissionRate: item.commissionRate == null ? "" : String(item.commissionRate), notes: item.notes || "" });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.creatorId || !draft.productId || !draft.collaborationType) { setNotice("请先选择达人、产品和合作方式。"); return; }
    const values = {
      creatorId: draft.creatorId, productId: draft.productId, platform: draft.platform,
      commercePlatform: (draft.commercePlatform || null) as CommercePlatform | null,
      collaborationType: draft.collaborationType as CollaborationType, status: draft.status,
      budget: nullableNumber(draft.budget), commissionRate: nullableNumber(draft.commissionRate),
      notes: draft.notes.trim() || null,
    };
    const item = editingId ? patchEntity(props.data.collaborations.find((entry) => entry.id === editingId)!, values) : makeEntity("collab", { ...values, agreedAt: null, completedAt: null });
    props.onSave(item);
    setNotice(editingId ? "合作记录已更新。" : "合作记录已创建。");
    setEditingId(null);
    setDraft(blank);
  }
  return (
    <>
      <PageHeader eyebrow="CREATOR PARTNERSHIP" title="达人合作管理" description="把达人、产品、内容平台、成交平台和合作方式关联起来，形成可追踪的合作记录。" />
      <div className="content-grid">
        <Panel title={editingId ? "编辑合作" : "创建合作"} description="合作平台与成交平台分别记录，避免把内容发布和订单成交混为一谈。">
          {props.data.creators.length && props.data.products.length ? <form className="form-grid" onSubmit={submit}>
            <SelectField label="合作达人" value={draft.creatorId} onChange={(value) => set("creatorId", value)} placeholder="选择达人" options={props.data.creators.map((item) => ({ value: item.id, label: item.displayName }))} required />
            <SelectField label="合作产品" value={draft.productId} onChange={(value) => set("productId", value)} placeholder="选择产品" options={props.data.products.map((item) => ({ value: item.id, label: item.name }))} required />
            <SelectField label="内容发布平台" value={draft.platform} onChange={(value) => set("platform", value as SocialPlatform)} options={[...SOCIAL_PLATFORM_OPTIONS]} />
            <SelectField label="成交平台（选填）" value={draft.commercePlatform} onChange={(value) => set("commercePlatform", value)} placeholder="暂不确定" options={[...COMMERCE_PLATFORM_OPTIONS]} />
            <SelectField label="合作方式" value={draft.collaborationType} onChange={(value) => set("collaborationType", value)} placeholder="选择合作方式" options={[...COLLABORATION_TYPE_OPTIONS]} required />
            <SelectField label="合作状态" value={draft.status} onChange={(value) => set("status", value)} options={STATUS_OPTIONS} />
            <Field label="合作预算（元）" value={draft.budget} onChange={(value) => set("budget", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="佣金比例（%）" value={draft.commissionRate} onChange={(value) => set("commissionRate", value)} type="number" min="0" step="0.01" placeholder="非返佣合作可留空" />
            <TextAreaField label="合作约定 / 备注" value={draft.notes} onChange={(value) => set("notes", value)} placeholder="交付内容、挂链要求、发布时间、授权范围等" rows={3} />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "创建合作"}</ActionButton>{editingId ? <ActionButton onClick={() => { setEditingId(null); setDraft(blank); }}>取消编辑</ActionButton> : null}</div>
          </form> : <EmptyState title="先准备达人和产品资料" description="创建合作前，至少需要一位达人和一个产品。请先到达人资源库和产品资料库建档。" />}
        </Panel>
        <Panel title="合作结构" description="一条合作记录代表一次达人 × 产品的合作关系。">
          <div className="mini-stat-grid"><div><strong>{props.data.collaborations.length}</strong><small>合作总数</small></div><div><strong>{props.data.collaborations.filter((item) => item.collaborationType === "product_exchange").length}</strong><small>置换合作</small></div><div><strong>{props.data.collaborations.filter((item) => item.collaborationType === "commission").length}</strong><small>返佣合作</small></div><div><strong>{props.data.collaborations.filter((item) => item.collaborationType === "paid" || item.collaborationType === "hybrid").length}</strong><small>付费 / 混合</small></div></div>
          <p className="helper-text">合作预算与佣金比例都是可选字段，未知时保持空值。</p>
        </Panel>
      </div>
      <Panel title="合作记录" description={"共 " + records.length + " 条"}>
        <div className="toolbar"><SelectField label="状态筛选" value={filter} onChange={setFilter} options={[{ value: "all", label: "全部状态" }, ...STATUS_OPTIONS]} /></div>
        {records.length ? <TableFrame><thead><tr><th>达人 × 产品</th><th>内容平台</th><th>成交平台</th><th>合作方式</th><th>预算 / 佣金</th><th>状态</th><th>最近更新</th><th>操作</th></tr></thead><tbody>{records.map((item) => {
          const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
          const product = props.data.products.find((entry) => entry.id === item.productId);
          const typeLabel = COLLABORATION_TYPE_OPTIONS.find((entry) => entry.value === item.collaborationType)?.label || item.collaborationType;
          return <tr key={item.id}><td><strong>{creator?.displayName || "未知达人"}</strong><small>{product?.name || "未知产品"}</small></td><td>{PLATFORM_LABELS[item.platform]}</td><td>{item.commercePlatform === "taobao" ? "淘宝" : item.commercePlatform === "douyin_mall" ? "抖音商城" : "未设置"}</td><td>{typeLabel}</td><td>{formatMoney(item.budget)}<small>{item.commissionRate == null ? "佣金未设置" : "佣金 " + item.commissionRate + "%"}</small></td><td><Tag tone={item.status === "已完成" ? "success" : item.status === "合作失败" ? "danger" : "neutral"}>{item.status}</Tag></td><td>{formatDate(item.updatedAt)}</td><td><div className="table-actions"><button className="text-button" onClick={() => edit(item)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除合作及其跟进、寄样、内容和效果记录？")) props.onDelete(item.id); }}>删除</button></div></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="暂无合作记录" description="新增一条合作，将达人和具体产品关联起来。" />}
      </Panel>
    </>
  );
}
