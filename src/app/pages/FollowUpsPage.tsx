import { useMemo, useState, type FormEvent } from "react";
import type { FollowUpActivity, MarketingData } from "../../domain/marketing";
import { ActionButton, EmptyState, Field, PageHeader, Panel, SelectField, TableFrame, TextAreaField, Tag } from "../components";
import { formatDate, makeEntity } from "../types";

type Draft = { collaborationId: string; channel: string; activityType: string; content: string; outcome: string; nextFollowUpAt: string };
const blank: Draft = { collaborationId: "", channel: "小红书私信", activityType: "进度跟进", content: "", outcome: "", nextFollowUpAt: "" };
const activityOptions = ["首次建联", "合作邀约", "需求沟通", "样品确认", "内容提醒", "内容验收", "数据复盘", "其他"].map((value) => ({ value, label: value }));
const channelOptions = ["小红书私信", "抖音私信", "微信", "电话", "邮件", "其他"].map((value) => ({ value, label: value }));

export function FollowUpsPage(props: { data: MarketingData; onSave: (item: FollowUpActivity) => void }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [notice, setNotice] = useState("");
  const activities = useMemo(() => [...props.data.followUpActivities].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)), [props.data.followUpActivities]);
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.collaborationId || !draft.content.trim()) { setNotice("请选择合作并填写沟通内容。"); return; }
    props.onSave(makeEntity("followup", {
      collaborationId: draft.collaborationId, occurredAt: new Date().toISOString(),
      channel: draft.channel, activityType: draft.activityType,
      content: draft.content.trim(), outcome: draft.outcome.trim() || null,
      nextFollowUpAt: draft.nextFollowUpAt ? new Date(draft.nextFollowUpAt + "T09:00:00").toISOString() : null,
    }));
    setDraft(blank);
    setNotice("跟进记录已保存。");
  }
  return (
    <>
      <PageHeader eyebrow="RELATIONSHIP MANAGEMENT" title="达人跟进记录" description="每次沟通都沉淀为活动记录，保留沟通渠道、结果和下一次跟进时间。" />
      <div className="content-grid">
        <Panel title="新增跟进" description="建议每次联系达人后及时记录，避免只更新一个状态而丢失沟通过程。">
          {props.data.collaborations.length ? <form className="form-grid" onSubmit={submit}>
            <SelectField label="关联合作" value={draft.collaborationId} onChange={(value) => set("collaborationId", value)} placeholder="选择达人合作" options={props.data.collaborations.map((item) => {
              const creator = props.data.creators.find((entry) => entry.id === item.creatorId);
              const product = props.data.products.find((entry) => entry.id === item.productId);
              return { value: item.id, label: (creator?.displayName || "未知达人") + " · " + (product?.name || "未知产品") };
            })} required />
            <SelectField label="沟通渠道" value={draft.channel} onChange={(value) => set("channel", value)} options={channelOptions} />
            <SelectField label="跟进类型" value={draft.activityType} onChange={(value) => set("activityType", value)} options={activityOptions} />
            <Field label="下次跟进日期" value={draft.nextFollowUpAt} onChange={(value) => set("nextFollowUpAt", value)} type="date" />
            <TextAreaField label="沟通内容" value={draft.content} onChange={(value) => set("content", value)} placeholder="记录本次沟通的重点、达人反馈和待确认事项" rows={4} />
            <TextAreaField label="沟通结果 / 下一步" value={draft.outcome} onChange={(value) => set("outcome", value)} placeholder="例如：达人确认周五发布，等待笔记链接" rows={2} />
            {notice ? <p className="form-notice field-full">{notice}</p> : null}
            <div className="form-actions field-full"><ActionButton type="submit" variant="primary">保存跟进记录</ActionButton></div>
          </form> : <EmptyState title="暂无可跟进的合作" description="先创建达人合作，再记录沟通活动。" />}
        </Panel>
        <Panel title="跟进数据" description="记录本身不会覆盖或删除之前的沟通历史。">
          <div className="mini-stat-grid"><div><strong>{activities.length}</strong><small>沟通记录</small></div><div><strong>{activities.filter((item) => item.nextFollowUpAt).length}</strong><small>设置下次跟进</small></div><div><strong>{activities.filter((item) => item.activityType === "内容验收").length}</strong><small>内容验收记录</small></div><div><strong>{activities.filter((item) => item.activityType === "数据复盘").length}</strong><small>数据复盘记录</small></div></div>
        </Panel>
      </div>
      <Panel title="沟通时间线" description={"共 " + activities.length + " 条记录"}>
        {activities.length ? <div className="timeline">{activities.map((item) => {
          const collab = props.data.collaborations.find((entry) => entry.id === item.collaborationId);
          const creator = collab ? props.data.creators.find((entry) => entry.id === collab.creatorId) : undefined;
          const product = collab ? props.data.products.find((entry) => entry.id === collab.productId) : undefined;
          return <article className="timeline-item" key={item.id}><div className="timeline-marker" /><div className="timeline-body"><div className="timeline-head"><strong>{creator?.displayName || "未知达人"} · {product?.name || "未知产品"}</strong><small>{formatDate(item.occurredAt)}</small></div><div className="inline-tags"><Tag>{item.activityType}</Tag><Tag>{item.channel || "未记录渠道"}</Tag></div><p>{item.content}</p>{item.outcome ? <small className="muted-line">结果：{item.outcome}</small> : null}{item.nextFollowUpAt ? <small className="next-date">下次跟进：{formatDate(item.nextFollowUpAt)}</small> : null}</div></article>;
        })}</div> : <EmptyState title="还没有跟进记录" description="记录第一次建联或合作沟通后，这里会形成完整时间线。" />}
      </Panel>
    </>
  );
}
