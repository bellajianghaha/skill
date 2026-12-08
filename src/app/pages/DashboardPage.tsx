import type { MarketingData } from "../../domain/marketing";
import { formatMoney, formatNumber, formatDate, PLATFORM_LABELS, type AppPage } from "../types";
import { EmptyState, PageHeader, Panel, StatCard, Tag } from "../components";

export function DashboardPage(props: { data: MarketingData; onNavigate: (page: AppPage) => void }) {
  const { data } = props;
  const active = data.collaborations.filter((item) => !["已完成", "已取消", "合作失败"].includes(item.status));
  const dueCount = data.followUpActivities.filter((item) => item.nextFollowUpAt && item.nextFollowUpAt.slice(0, 10) <= new Date().toISOString().slice(0, 10)).length;
  const attributedGmv = data.attributionRecords.reduce((sum, item) => sum + (item.gmv ?? 0), 0);
  const clicks = data.performanceSnapshots.reduce((sum, item) => sum + (item.clicks ?? 0), 0);
  const latest = [...data.collaborations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  return (
    <>
      <PageHeader eyebrow="INBIKE / MARKETING" title="市场工作台" description="把达人合作、产品资料、内容交付和成交归因放在一个地方管理。" />
      <div className="stat-grid">
        <StatCard label="达人总数" value={data.creators.length} hint="按达人主体去重" icon="◎" />
        <StatCard label="产品资料" value={data.products.length} hint="成本与库存允许暂缺" icon="◇" />
        <StatCard label="进行中合作" value={active.length} hint="未完成、未取消" icon="↗" />
        <StatCard label="待跟进提醒" value={dueCount} hint="按下次跟进日期统计" icon="◷" />
        <StatCard label="内容资产" value={data.contentAssets.length} hint="笔记、视频、图片与链接" icon="▧" />
        <StatCard label="累计归因 GMV" value={data.attributionRecords.some((item) => item.gmv != null) ? formatMoney(attributedGmv) : "暂无数据"} hint="以人工或导入归因为准" icon="¥" />
        <StatCard label="记录点击量" value={data.performanceSnapshots.some((item) => item.clicks != null) ? formatNumber(clicks) : "暂无数据"} hint="来自手动录入的效果快照" icon="⌁" />
      </div>
      <div className="dashboard-grid">
        <Panel title="最近合作" description="最近更新的达人 × 产品合作记录" actions={<button className="text-button" onClick={() => props.onNavigate("collaborations")}>查看全部 →</button>}>
          {latest.length ? (
            <div className="record-list">
              {latest.map((item) => {
                const creator = data.creators.find((entry) => entry.id === item.creatorId);
                const product = data.products.find((entry) => entry.id === item.productId);
                return (
                  <div className="record-row" key={item.id}>
                    <div className="record-main"><strong>{creator?.displayName || "未知达人"} <span>×</span> {product?.name || "未知产品"}</strong><small>{PLATFORM_LABELS[item.platform]} · {item.collaborationType === "product_exchange" ? "置换" : item.collaborationType === "commission" ? "返佣" : item.collaborationType === "paid" ? "付费" : "混合合作"}</small></div>
                    <div className="record-meta"><Tag tone={item.status === "已完成" ? "success" : "neutral"}>{item.status}</Tag><small>{formatDate(item.updatedAt)}</small></div>
                  </div>
                );
              })}
            </div>
          ) : <EmptyState title="还没有合作记录" description="先建立达人和产品资料，再创建第一条合作记录。" action={<button className="btn primary" onClick={() => props.onNavigate("collaborations")}>创建合作</button>} />}
        </Panel>
        <Panel title="快速开始" description="建议按这个顺序建立第一批业务数据。">
          <div className="quick-actions">
            <button onClick={() => props.onNavigate("creators")}><span>01</span><div><strong>建立达人资源库</strong><small>记录账号平台、主页、粉丝量与联系方式</small></div><b>→</b></button>
            <button onClick={() => props.onNavigate("products")}><span>02</span><div><strong>完善产品资料</strong><small>售价、成本、库存和产品卖点</small></div><b>→</b></button>
            <button onClick={() => props.onNavigate("collaborations")}><span>03</span><div><strong>创建达人合作</strong><small>关联达人、产品、合作平台和合作方式</small></div><b>→</b></button>
            <button onClick={() => props.onNavigate("performance")}><span>04</span><div><strong>记录效果与归因</strong><small>沉淀曝光、点击、成交、退款和 GMV</small></div><b>→</b></button>
          </div>
        </Panel>
      </div>
      <div className="notice-row"><span className="notice-dot" /><span>当前为个人本地模式，数据保存在本浏览器。请定期在「数据与备份」中导出 JSON 完整备份。</span></div>
    </>
  );
}
