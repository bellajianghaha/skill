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
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const records = useMemo(() => props.data.collaborations.filter((item) => {
    const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
    const product = props.data.products.find((entry) => entry.id === item.productId);
    const matchesStatus = filter === "all" || item.status === filter;
    const searchText = [creator?.displayName || "", product?.name || "", item.notes || "", PLATFORM_LABELS[item.platform] || ""].join(" ").toLowerCase();
    return matchesStatus && (!search || searchText.includes(search.toLowerCase()));
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [props.data, filter, search]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function startCreate() {
    setEditingId(null);
    setDraft(blank);
    setNotice("");
    setFormOpen(true);
  }
  function edit(item: Collaboration) {
    setEditingId(item.id);
    setDraft({ creatorId: item.creatorId, productId: item.productId, platform: item.platform, commercePlatform: item.commercePlatform || "", collaborationType: item.collaborationType, status: item.status, budget: item.budget == null ? "" : String(item.budget), commissionRate: item.commissionRate == null ? "" : String(item.commissionRate), notes: item.notes || "" });
    setNotice("");
    setFormOpen(true);
  }
  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setDraft(blank);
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
    const existing = editingId ? props.data.collaborations.find((entry) => entry.id === editingId) : undefined;
    const item = existing ? patchEntity(existing, values) : makeEntity("collab", { ...values, agreedAt: null, completedAt: null });
    props.onSave(item);
    setNotice(editingId ? "合作记录已更新。" : "合作记录已创建。");
    closeForm();
  }
  const completed = props.data.collaborations.filter((item) => item.status === "已完成").length;
  const active = props.data.collaborations.filter((item) => !["已完成", "合作失败", "已取消"].includes(item.status)).length;
  const exchange = props.data.collaborations.filter((item) => item.collaborationType === "product_exchange").length;
  const commission = props.data.collaborations.filter((item) => item.collaborationType === "commission").length;

  return (
    <>
      <PageHeader
        eyebrow="CREATOR PARTNERSHIP"
        title="达人合作管理"
        description="样品寄送、内容交付与合作进度统一管理；一条记录对应一次达人 × 产品合作。"
        actions={<ActionButton variant="primary" onClick={startCreate}>＋ 添加记录</ActionButton>}
      />
      <div className="collaboration-summary">
        <div className="summary-metric"><span>合作总数</span><strong>{props.data.collaborations.length}</strong></div>
        <div className="summary-metric"><span>进行中</span><strong>{active}</strong></div>
        <div className="summary-metric"><span>已完成</span><strong>{completed}</strong></div>
        <div className="summary-metric"><span>置换 / 返佣</span><strong>{exchange} / {commission}</strong></div>
      </div>
      <Panel title="合作记录" description={"共 " + records.length + " 条记录"}>
        <div className="toolbar collaboration-toolbar">
          <Field label="搜索合作" value={search} onChange={setSearch} placeholder="搜索达人名称、产品名称或备注" />
          <SelectField label="合作状态" value={filter} onChange={setFilter} options={[{ value: "all", label: "全部状态" }, ...STATUS_OPTIONS]} />
        </div>
        {notice ? <p className="form-notice">{notice}</p> : null}
        {records.length ? <TableFrame><thead><tr><th>达人名称</th><th>合作产品</th><th>内容平台</th><th>成交平台</th><th>合作方式</th><th>预算 / 佣金</th><th>合作状态</th><th>更新时间</th><th>操作</th></tr></thead><tbody>{records.map((item) => {
          const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
          const product = props.data.products.find((entry) => entry.id === item.productId);
          const typeLabel = COLLABORATION_TYPE_OPTIONS.find((entry) => entry.value === item.collaborationType)?.label || item.collaborationType;
          const tone = item.status === "已完成" ? "success" : ["合作失败", "已取消"].includes(item.status) ? "danger" : ["待寄样", "已寄样", "已签收", "内容制作中", "待发布"].includes(item.status) ? "warning" : "neutral";
          return <tr key={item.id}>
            <td><strong>{creator?.displayName || "未知达人"}</strong><small>{creator?.realName || "达人主体"}</small></td>
            <td><strong>{product?.name || "未知产品"}</strong><small>{product?.series || "未设置系列"}</small></td>
            <td><Tag>{PLATFORM_LABELS[item.platform]}</Tag></td>
            <td>{item.commercePlatform === "taobao" ? "淘宝" : item.commercePlatform === "douyin_mall" ? "抖音商城" : "未设置"}</td>
            <td>{typeLabel}</td>
            <td>{formatMoney(item.budget)}<small>{item.commissionRate == null ? "佣金未设置" : "佣金 " + item.commissionRate + "%"}</small></td>
            <td><Tag tone={tone}>{item.status}</Tag></td>
            <td>{formatDate(item.updatedAt)}</td>
            <td><div className="table-actions"><button className="text-button" onClick={() => edit(item)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除合作及其跟进、寄样、内容和效果记录？")) props.onDelete(item.id); }}>删除</button></div></td>
          </tr>;
        })}</tbody></TableFrame> : <EmptyState title="暂无合作记录" description="点击右上角「添加记录」，将达人和具体产品关联起来。" action={<ActionButton variant="primary" onClick={startCreate}>添加第一条合作</ActionButton>} />}
      </Panel>

      {formOpen ? <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="collaboration-form-title">
          <div className="modal-heading">
            <div><h2 id="collaboration-form-title">{editingId ? "编辑合作记录" : "新增合作记录"}</h2><p>选择达人和产品，记录本次合作约定。</p></div>
            <button type="button" className="modal-close" aria-label="关闭弹窗" onClick={closeForm}>×</button>
          </div>
          {props.data.creators.length && props.data.products.length ? <form className="form-grid modal-form" onSubmit={submit}>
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
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "创建合作"}</ActionButton><ActionButton onClick={closeForm}>取消</ActionButton></div>
          </form> : <EmptyState title="先准备达人和产品资料" description="创建合作前，至少需要一位达人和一个产品。请先到达人资源库和产品资料库建档。" />}
        </section>
      </div> : null}
    </>
  );
}
