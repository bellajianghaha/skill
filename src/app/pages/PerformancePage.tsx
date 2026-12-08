import { useMemo, useState, type FormEvent } from "react";
import type { AttributionRecord, MarketingData, PerformanceSnapshot, SocialPlatform, CommercePlatform } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, TextAreaField, Tag } from "../components";
import { COMMERCE_PLATFORM_OPTIONS, formatDate, formatMoney, formatNumber, makeEntity, nullableInteger, nullableNumber, PLATFORM_LABELS, SOCIAL_PLATFORM_OPTIONS } from "../types";

type SnapshotDraft = { collaborationId: string; platform: SocialPlatform; capturedAt: string; impressions: string; engagements: string; clicks: string; orders: string; gmv: string; refunds: string; spend: string };
type AttributionDraft = { collaborationId: string; sourcePlatform: SocialPlatform; commercePlatform: CommercePlatform; attributionMethod: AttributionRecord["attributionMethod"]; attributedAt: string; externalOrderRef: string; orderCount: string; gmv: string; refundAmount: string; confidence: string; evidenceNote: string };
const blankSnapshot: SnapshotDraft = { collaborationId: "", platform: "xiaohongshu", capturedAt: new Date().toISOString().slice(0, 10), impressions: "", engagements: "", clicks: "", orders: "", gmv: "", refunds: "", spend: "" };
const blankAttribution: AttributionDraft = { collaborationId: "", sourcePlatform: "xiaohongshu", commercePlatform: "taobao", attributionMethod: "manual", attributedAt: new Date().toISOString().slice(0, 10), externalOrderRef: "", orderCount: "", gmv: "", refundAmount: "", confidence: "", evidenceNote: "" };

export function PerformancePage(props: { data: MarketingData; onSaveSnapshot: (item: PerformanceSnapshot) => void; onSaveAttribution: (item: AttributionRecord) => void }) {
  const [snapshot, setSnapshot] = useState<SnapshotDraft>(blankSnapshot);
  const [attribution, setAttribution] = useState<AttributionDraft>(blankAttribution);
  const [notice, setNotice] = useState("");
  const snapshots = useMemo(() => [...props.data.performanceSnapshots].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)), [props.data.performanceSnapshots]);
  const totalGmv = props.data.attributionRecords.reduce((sum, item) => sum + (item.gmv ?? 0), 0);
  const totalOrders = props.data.attributionRecords.reduce((sum, item) => sum + (item.orderCount ?? 0), 0);
  const totalRefunds = props.data.attributionRecords.reduce((sum, item) => sum + (item.refundAmount ?? 0), 0);
  function updateSnapshot<K extends keyof SnapshotDraft>(key: K, value: SnapshotDraft[K]) { setSnapshot((current) => ({ ...current, [key]: value })); }
  function updateAttribution<K extends keyof AttributionDraft>(key: K, value: AttributionDraft[K]) { setAttribution((current) => ({ ...current, [key]: value })); }
  function submitSnapshot(event: FormEvent) {
    event.preventDefault();
    if (!snapshot.collaborationId) return;
    props.onSaveSnapshot(makeEntity("snapshot", {
      collaborationId: snapshot.collaborationId, platform: snapshot.platform,
      capturedAt: snapshot.capturedAt ? new Date(snapshot.capturedAt + "T12:00:00").toISOString() : new Date().toISOString(),
      impressions: nullableInteger(snapshot.impressions), engagements: nullableInteger(snapshot.engagements),
      clicks: nullableInteger(snapshot.clicks), orders: nullableInteger(snapshot.orders),
      gmv: nullableNumber(snapshot.gmv), refunds: nullableNumber(snapshot.refunds), spend: nullableNumber(snapshot.spend),
    }));
    setSnapshot(blankSnapshot);
    setNotice("效果快照已保存。");
  }
  function submitAttribution(event: FormEvent) {
    event.preventDefault();
    if (!attribution.collaborationId) return;
    props.onSaveAttribution(makeEntity("attribution", {
      collaborationId: attribution.collaborationId, sourcePlatform: attribution.sourcePlatform,
      commercePlatform: attribution.commercePlatform, attributionMethod: attribution.attributionMethod,
      externalOrderRef: attribution.externalOrderRef.trim() || null,
      attributedAt: attribution.attributedAt ? new Date(attribution.attributedAt + "T12:00:00").toISOString() : null,
      orderCount: nullableInteger(attribution.orderCount), gmv: nullableNumber(attribution.gmv),
      refundAmount: nullableNumber(attribution.refundAmount), confidence: nullableNumber(attribution.confidence),
      evidenceNote: attribution.evidenceNote.trim() || null,
    }));
    setAttribution(blankAttribution);
    setNotice("成交归因记录已保存。");
  }
  const collaborationOptions = props.data.collaborations.map((item) => {
    const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
    const product = props.data.products.find((entry) => entry.id === item.productId);
    return { value: item.id, label: (creator?.displayName || "未知达人") + " · " + (product?.name || "未知产品") };
  });
  return (
    <>
      <PageHeader eyebrow="PERFORMANCE & ATTRIBUTION" title="投放效果与成交归因" description="分别记录内容表现和成交归因，区分平台数据、人工统计与导入数据，不虚构自动追踪能力。" />
      <div className="stat-grid compact-stats">
        <div className="stat-card"><div className="stat-top"><span>归因订单</span><span className="stat-icon">▤</span></div><strong>{props.data.attributionRecords.some((item) => item.orderCount != null) ? formatNumber(totalOrders) : "暂无数据"}</strong><small>来自归因记录</small></div>
        <div className="stat-card"><div className="stat-top"><span>归因 GMV</span><span className="stat-icon">¥</span></div><strong>{props.data.attributionRecords.some((item) => item.gmv != null) ? formatMoney(totalGmv) : "暂无数据"}</strong><small>不含未录入订单</small></div>
        <div className="stat-card"><div className="stat-top"><span>退款金额</span><span className="stat-icon">↩</span></div><strong>{props.data.attributionRecords.some((item) => item.refundAmount != null) ? formatMoney(totalRefunds) : "暂无数据"}</strong><small>来自归因记录</small></div>
        <div className="stat-card"><div className="stat-top"><span>效果快照</span><span className="stat-icon">⌁</span></div><strong>{snapshots.length}</strong><small>按采集时间留档</small></div>
      </div>
      <div className="content-grid">
        <Panel title="录入内容效果快照" description="建议在笔记发布后按固定周期录入曝光、互动、点击等数据。">
          {collaborationOptions.length ? <form className="form-grid" onSubmit={submitSnapshot}>
            <SelectField label="关联合作" value={snapshot.collaborationId} onChange={(value) => updateSnapshot("collaborationId", value)} placeholder="选择合作" options={collaborationOptions} required />
            <SelectField label="数据平台" value={snapshot.platform} onChange={(value) => updateSnapshot("platform", value as SocialPlatform)} options={[...SOCIAL_PLATFORM_OPTIONS]} />
            <Field label="数据采集日期" value={snapshot.capturedAt} onChange={(value) => updateSnapshot("capturedAt", value)} type="date" />
            <Field label="曝光量" value={snapshot.impressions} onChange={(value) => updateSnapshot("impressions", value)} type="number" min="0" placeholder="未知留空" />
            <Field label="互动量" value={snapshot.engagements} onChange={(value) => updateSnapshot("engagements", value)} type="number" min="0" placeholder="未知留空" />
            <Field label="点击量" value={snapshot.clicks} onChange={(value) => updateSnapshot("clicks", value)} type="number" min="0" placeholder="未知留空" />
            <Field label="订单量" value={snapshot.orders} onChange={(value) => updateSnapshot("orders", value)} type="number" min="0" placeholder="未知留空" />
            <Field label="GMV（元）" value={snapshot.gmv} onChange={(value) => updateSnapshot("gmv", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="退款金额（元）" value={snapshot.refunds} onChange={(value) => updateSnapshot("refunds", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="投放消耗（元）" value={snapshot.spend} onChange={(value) => updateSnapshot("spend", value)} type="number" min="0" step="0.01" placeholder="自然流量可留空" />
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">保存效果快照</ActionButton></div>
          </form> : <EmptyState title="暂无合作记录" description="先创建达人合作，再为合作录入内容效果数据。" />}
        </Panel>
        <Panel title="录入成交归因" description="记录成交来自哪个内容平台、最终在哪个电商平台成交。">
          {collaborationOptions.length ? <form className="form-grid" onSubmit={submitAttribution}>
            <SelectField label="关联合作" value={attribution.collaborationId} onChange={(value) => updateAttribution("collaborationId", value)} placeholder="选择合作" options={collaborationOptions} required />
            <SelectField label="流量来源平台" value={attribution.sourcePlatform} onChange={(value) => updateAttribution("sourcePlatform", value as SocialPlatform)} options={[...SOCIAL_PLATFORM_OPTIONS]} />
            <SelectField label="成交平台" value={attribution.commercePlatform} onChange={(value) => updateAttribution("commercePlatform", value as CommercePlatform)} options={[...COMMERCE_PLATFORM_OPTIONS]} />
            <SelectField label="归因方式" value={attribution.attributionMethod} onChange={(value) => updateAttribution("attributionMethod", value as AttributionRecord["attributionMethod"])} options={[{ value: "manual", label: "人工核对" }, { value: "imported", label: "报表导入" }, { value: "platform_reported", label: "平台归因数据" }]} />
            <Field label="归因日期" value={attribution.attributedAt} onChange={(value) => updateAttribution("attributedAt", value)} type="date" />
            <Field label="订单量" value={attribution.orderCount} onChange={(value) => updateAttribution("orderCount", value)} type="number" min="0" placeholder="未知留空" />
            <Field label="GMV（元）" value={attribution.gmv} onChange={(value) => updateAttribution("gmv", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="退款金额（元）" value={attribution.refundAmount} onChange={(value) => updateAttribution("refundAmount", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="归因可信度（0-100）" value={attribution.confidence} onChange={(value) => updateAttribution("confidence", value)} type="number" min="0" max="100" placeholder="可留空" />
            <TextAreaField label="归因依据" value={attribution.evidenceNote} onChange={(value) => updateAttribution("evidenceNote", value)} placeholder="例如：达人专属券、淘宝联盟报表、订单备注人工核对" rows={2} />
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">保存成交归因</ActionButton></div>
          </form> : <EmptyState title="暂无合作记录" description="先创建达人合作，再建立成交归因记录。" />}
        </Panel>
      </div>
      {notice ? <p className="form-notice">{notice}</p> : null}
      <Panel title="效果快照" description="每次录入都会保留独立时间点，不覆盖历史表现。">
        {snapshots.length ? <TableFrame><thead><tr><th>达人 / 产品</th><th>平台</th><th>采集日期</th><th>曝光</th><th>互动</th><th>点击</th><th>订单 / GMV</th><th>退款 / 消耗</th></tr></thead><tbody>{snapshots.map((item) => {
          const collab = props.data.collaborations.find((entry) => entry.id === item.collaborationId);
          const creator = collab ? props.data.creators.find((entry) => entry.id === collab.creatorId) : undefined;
          const product = collab ? props.data.products.find((entry) => entry.id === collab.productId) : undefined;
          return <tr key={item.id}><td><strong>{creator?.displayName || "未知达人"}</strong><small>{product?.name || "未知产品"}</small></td><td>{PLATFORM_LABELS[item.platform]}</td><td>{formatDate(item.capturedAt)}</td><td>{formatNumber(item.impressions)}</td><td>{formatNumber(item.engagements)}</td><td>{formatNumber(item.clicks)}</td><td>{formatNumber(item.orders)}<small>{formatMoney(item.gmv)}</small></td><td>{formatMoney(item.refunds)}<small>消耗：{formatMoney(item.spend)}</small></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="暂无效果快照" description="录入第一条效果数据后，会在这里形成可追溯的历史记录。" />}
      </Panel>
      <Panel title="成交归因记录" description="归因方式和依据会与成交数据一起保存。">
        {props.data.attributionRecords.length ? <TableFrame><thead><tr><th>合作</th><th>来源 → 成交</th><th>归因方式</th><th>订单</th><th>GMV</th><th>退款</th><th>可信度</th><th>依据</th></tr></thead><tbody>{[...props.data.attributionRecords].sort((a, b) => (b.attributedAt || "").localeCompare(a.attributedAt || "")).map((item) => {
          const collab = props.data.collaborations.find((entry) => entry.id === item.collaborationId);
          const creator = collab ? props.data.creators.find((entry) => entry.id === collab.creatorId) : undefined;
          const method = item.attributionMethod === "manual" ? "人工核对" : item.attributionMethod === "imported" ? "报表导入" : "平台归因";
          return <tr key={item.id}><td><strong>{creator?.displayName || "未知达人"}</strong><small>{formatDate(item.attributedAt)}</small></td><td>{PLATFORM_LABELS[item.sourcePlatform]} → {item.commercePlatform === "taobao" ? "淘宝" : "抖音商城"}</td><td><Tag>{method}</Tag></td><td>{formatNumber(item.orderCount)}</td><td>{formatMoney(item.gmv)}</td><td>{formatMoney(item.refundAmount)}</td><td>{item.confidence == null ? "未填写" : item.confidence + "%"}</td><td className="notes-cell">{item.evidenceNote || "未填写"}</td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="暂无成交归因" description="可以先用人工核对或报表导入的方式记录达人带来的订单。" />}
      </Panel>
    </>
  );
}
