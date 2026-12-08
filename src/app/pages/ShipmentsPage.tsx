import { useState, type FormEvent } from "react";
import type { MarketingData, SampleShipment } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, Tag } from "../components";
import { formatDate, formatMoney, makeEntity, nullableNumber, patchEntity } from "../types";

type Draft = { collaborationId: string; carrier: string; trackingNumber: string; shippedAt: string; deliveredAt: string; status: string; cost: string };
const blank: Draft = { collaborationId: "", carrier: "", trackingNumber: "", shippedAt: "", deliveredAt: "", status: "待寄出", cost: "" };
const statusOptions = ["待寄出", "已发货", "运输中", "已签收", "物流异常", "已退回"].map((value) => ({ value, label: value }));

export function ShipmentsPage(props: { data: MarketingData; onSave: (item: SampleShipment) => void; onDelete: (id: string) => void }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function edit(item: SampleShipment) {
    setEditingId(item.id);
    setDraft({ collaborationId: item.collaborationId, carrier: item.carrier || "", trackingNumber: item.trackingNumber || "", shippedAt: item.shippedAt?.slice(0, 10) || "", deliveredAt: item.deliveredAt?.slice(0, 10) || "", status: item.status, cost: item.cost == null ? "" : String(item.cost) });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.collaborationId) return;
    const values = { collaborationId: draft.collaborationId, carrier: draft.carrier.trim() || null, trackingNumber: draft.trackingNumber.trim() || null, shippedAt: draft.shippedAt || null, deliveredAt: draft.deliveredAt || null, status: draft.status, cost: nullableNumber(draft.cost) };
    const item = editingId ? patchEntity(props.data.sampleShipments.find((entry) => entry.id === editingId)!, values) : makeEntity("shipment", values);
    props.onSave(item);
    setNotice("物流记录已保存。");
    setDraft(blank);
    setEditingId(null);
  }
  return (
    <>
      <PageHeader eyebrow="SAMPLE OPERATIONS" title="样品寄送追踪" description="按合作记录管理样品物流、签收日期和寄样成本。" />
      <div className="content-grid">
        <Panel title={editingId ? "编辑物流" : "新增物流记录"} description="物流单号和寄样成本暂缺时可以留空。">
          {props.data.collaborations.length ? <form className="form-grid" onSubmit={submit}>
            <SelectField label="关联合作" value={draft.collaborationId} onChange={(value) => set("collaborationId", value)} placeholder="选择合作" options={props.data.collaborations.map((item) => {
              const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
              const product = props.data.products.find((entry) => entry.id === item.productId);
              return { value: item.id, label: (creator?.displayName || "未知达人") + " · " + (product?.name || "未知产品") };
            })} required />
            <Field label="物流公司" value={draft.carrier} onChange={(value) => set("carrier", value)} placeholder="选填" />
            <Field label="物流单号" value={draft.trackingNumber} onChange={(value) => set("trackingNumber", value)} placeholder="选填" />
            <SelectField label="物流状态" value={draft.status} onChange={(value) => set("status", value)} options={statusOptions} />
            <Field label="寄出日期" value={draft.shippedAt} onChange={(value) => set("shippedAt", value)} type="date" />
            <Field label="签收日期" value={draft.deliveredAt} onChange={(value) => set("deliveredAt", value)} type="date" />
            <Field label="寄样成本（元）" value={draft.cost} onChange={(value) => set("cost", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "保存物流"}</ActionButton>{editingId ? <ActionButton onClick={() => { setEditingId(null); setDraft(blank); }}>取消编辑</ActionButton> : null}</div>
          </form> : <EmptyState title="暂无合作记录" description="先建立达人合作，再添加寄样物流。" />}
        </Panel>
        <Panel title="样品概览" description="按物流状态查看样品寄送进度。">
          <div className="mini-stat-grid"><div><strong>{props.data.sampleShipments.length}</strong><small>寄样记录</small></div><div><strong>{props.data.sampleShipments.filter((item) => item.status === "运输中" || item.status === "已发货").length}</strong><small>运输中</small></div><div><strong>{props.data.sampleShipments.filter((item) => item.status === "已签收").length}</strong><small>已签收</small></div><div><strong>{props.data.sampleShipments.filter((item) => item.status === "物流异常").length}</strong><small>物流异常</small></div></div>
        </Panel>
      </div>
      <Panel title="物流记录">
        {props.data.sampleShipments.length ? <TableFrame><thead><tr><th>达人 / 产品</th><th>物流公司</th><th>物流单号</th><th>寄出 / 签收</th><th>成本</th><th>状态</th><th>操作</th></tr></thead><tbody>{[...props.data.sampleShipments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((item) => {
          const collab = props.data.collaborations.find((entry) => entry.id === item.collaborationId);
          const creator = collab ? props.data.creators.find((entry) => entry.id === collab.creatorId) : undefined;
          const product = collab ? props.data.products.find((entry) => entry.id === collab.productId) : undefined;
          return <tr key={item.id}><td><strong>{creator?.displayName || "未知达人"}</strong><small>{product?.name || "未知产品"}</small></td><td>{item.carrier || "未填写"}</td><td>{item.trackingNumber || "未填写"}</td><td>{formatDate(item.shippedAt)}<small>签收：{formatDate(item.deliveredAt)}</small></td><td>{formatMoney(item.cost)}</td><td><Tag tone={item.status === "已签收" ? "success" : item.status === "物流异常" ? "danger" : "neutral"}>{item.status}</Tag></td><td><div className="table-actions"><button className="text-button" onClick={() => edit(item)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除这条物流记录？")) props.onDelete(item.id); }}>删除</button></div></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="还没有物流记录" description="在左侧新增样品寄送信息，后续可以继续更新签收状态。" />}
      </Panel>
    </>
  );
}
