import { useMemo, useState, type FormEvent } from "react";
import type { MarketingData, Product } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, TextAreaField, Tag } from "../components";
import { formatMoney, formatNumber, makeEntity, nullableInteger, nullableNumber, patchEntity } from "../types";

type Draft = { name: string; sku: string; series: string; sellingPrice: string; cost: string; inventory: string; sellingPoints: string; status: string };
const blank: Draft = { name: "", sku: "", series: "", sellingPrice: "", cost: "", inventory: "", sellingPoints: "", status: "unknown" };

export function ProductsPage(props: { data: MarketingData; onSave: (product: Product) => void; onDelete: (productId: string) => void }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const products = useMemo(() => props.data.products.filter((item) => !search || (item.name + " " + (item.sku || "") + " " + (item.series || "")).toLowerCase().includes(search.toLowerCase())), [props.data.products, search]);
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function edit(product: Product) {
    setEditingId(product.id);
    setDraft({
      name: product.name, sku: product.sku || "", series: product.series || "",
      sellingPrice: product.sellingPrice == null ? "" : String(product.sellingPrice),
      cost: product.cost == null ? "" : String(product.cost),
      inventory: product.inventory == null ? "" : String(product.inventory),
      sellingPoints: (product.sellingPoints || []).join("\n"), status: product.status || "unknown",
    });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim()) return;
    const values = {
      name: draft.name.trim(), sku: draft.sku.trim() || null, series: draft.series.trim() || null,
      sellingPrice: nullableNumber(draft.sellingPrice), cost: nullableNumber(draft.cost),
      inventory: nullableInteger(draft.inventory),
      sellingPoints: draft.sellingPoints.split(/[\n，,]/).map((item) => item.trim()).filter(Boolean),
      status: draft.status as Product["status"],
    };
    const product = editingId ? patchEntity(props.data.products.find((item) => item.id === editingId)!, values) : makeEntity("product", values);
    props.onSave(product);
    setNotice(editingId ? "产品资料已更新。" : "产品已添加。");
    setEditingId(null);
    setDraft(blank);
  }
  return (
    <>
      <PageHeader eyebrow="PRODUCT MASTER" title="产品资料库" description="维护 INBIKE 产品基础信息。成本、库存和售价未知时保持空值，不以 0 代替未知。" />
      <div className="content-grid">
        <Panel title={editingId ? "编辑产品" : "新增产品"} description="可先录入已知信息，缺失字段后续补齐。">
          <form className="form-grid" onSubmit={submit}>
            <Field label="产品名称" value={draft.name} onChange={(value) => set("name", value)} placeholder="例如：初涧 女款骑行短裤" required />
            <Field label="SKU / 货号" value={draft.sku} onChange={(value) => set("sku", value)} placeholder="选填" />
            <Field label="产品系列" value={draft.series} onChange={(value) => set("series", value)} placeholder="选填" />
            <Field label="实际售价（元）" value={draft.sellingPrice} onChange={(value) => set("sellingPrice", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="产品成本（元）" value={draft.cost} onChange={(value) => set("cost", value)} type="number" min="0" step="0.01" placeholder="未知留空" />
            <Field label="当前库存" value={draft.inventory} onChange={(value) => set("inventory", value)} type="number" min="0" step="1" placeholder="未知留空" />
            <SelectField label="产品状态" value={draft.status} onChange={(value) => set("status", value)} options={[{ value: "active", label: "在售" }, { value: "inactive", label: "停售" }, { value: "unknown", label: "待确认" }]} />
            <TextAreaField label="产品卖点 / 资料" value={draft.sellingPoints} onChange={(value) => set("sellingPoints", value)} placeholder="每行填写一条已确认的产品信息，不要填写未经验证的功能。" rows={4} />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">{editingId ? "保存修改" : "添加产品"}</ActionButton>{editingId ? <ActionButton onClick={() => { setEditingId(null); setDraft(blank); }}>取消编辑</ActionButton> : null}</div>
          </form>
        </Panel>
        <Panel title="产品数据完整度" description="只统计已填写的字段，不对未知信息做默认估算。">
          <div className="mini-stat-grid"><div><strong>{props.data.products.length}</strong><small>产品总数</small></div><div><strong>{props.data.products.filter((item) => item.cost != null).length}</strong><small>已录成本</small></div><div><strong>{props.data.products.filter((item) => item.inventory != null).length}</strong><small>已录库存</small></div><div><strong>{props.data.products.filter((item) => item.sellingPrice != null).length}</strong><small>已录售价</small></div></div>
          <p className="helper-text">毛利率只会在售价和成本都已填写、且售价大于 0 时计算。</p>
        </Panel>
      </div>
      <Panel title="产品清单" description={"当前 " + products.length + " 个产品"}>
        <div className="toolbar"><Field label="搜索产品" value={search} onChange={setSearch} placeholder="按产品名、SKU 或系列搜索" /></div>
        {products.length ? <TableFrame><thead><tr><th>产品</th><th>售价</th><th>成本</th><th>库存</th><th>毛利率</th><th>状态</th><th>操作</th></tr></thead><tbody>{products.map((product) => {
          const margin = product.sellingPrice != null && product.cost != null && product.sellingPrice > 0 ? ((product.sellingPrice - product.cost) / product.sellingPrice * 100).toFixed(1) + "%" : "待补数据";
          return <tr key={product.id}><td><strong>{product.name}</strong><small>{[product.series, product.sku].filter(Boolean).join(" · ") || "未设置系列 / SKU"}</small></td><td>{formatMoney(product.sellingPrice)}</td><td>{formatMoney(product.cost)}</td><td>{formatNumber(product.inventory)}</td><td>{margin}</td><td><Tag tone={product.status === "active" ? "success" : "neutral"}>{product.status === "active" ? "在售" : product.status === "inactive" ? "停售" : "待确认"}</Tag></td><td><div className="table-actions"><button className="text-button" onClick={() => edit(product)}>编辑</button><button className="text-button danger-text" onClick={() => { if (window.confirm("删除该产品及其关联合作数据？")) props.onDelete(product.id); }}>删除</button></div></td></tr>;
        })}</tbody></TableFrame> : <EmptyState title="产品资料库还是空的" description="先录入初涧、兰若、IQ 系列等实际产品资料，再逐步补充成本和库存。" />}
      </Panel>
    </>
  );
}
