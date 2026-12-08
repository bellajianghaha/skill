import { useState, type ChangeEvent } from "react";
import type { MarketingData } from "../../domain/marketing";
import { backupLegacyStorage, createLegacyMigrationReport, downloadJsonBackup, exportMarketingCsv, importMarketingCsv, MARKETING_STORAGE_KEY, parseBackup } from "../../domain/dataStore";
import { ActionButton, EmptyState, PageHeader, Panel, Tag } from "../components";

function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function SettingsPage(props: {
  data: MarketingData;
  loadError: string | null;
  onRestore: (data: MarketingData) => void;
  onResetCorruptStore: () => void;
}) {
  const [notice, setNotice] = useState("");
  const [legacySummary, setLegacySummary] = useState<{ count: number; warnings: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const counts = Object.entries(props.data).map(([key, value]) => ({ key, count: value.length }));
  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      if (!window.confirm("确认使用该 JSON 备份替换当前 INBIKE 数据？当前数据会先自动保存一份恢复副本。")) return;
      props.onRestore(backup.data);
      setNotice("JSON 备份恢复成功。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "JSON 备份恢复失败。");
    } finally {
      event.target.value = "";
    }
  }
  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = importMarketingCsv(await file.text());
      if (!window.confirm("确认使用 CSV 数据替换当前工作台数据？当前数据会先自动保存一份恢复副本。")) return;
      props.onRestore(imported);
      setNotice("CSV 数据导入成功。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "CSV 导入失败。");
    } finally {
      event.target.value = "";
    }
  }
  function exportLegacy() {
    try {
      const backup = backupLegacyStorage();
      const report = createLegacyMigrationReport(backup);
      downloadText("INBIKE-旧版TikTok数据保全备份.json", backup, "application/json;charset=utf-8");
      setLegacySummary({ count: report.preservedRecordCount, warnings: report.warnings });
      setNotice("旧版数据保全备份已生成，原有 TikTok localStorage 数据没有被修改。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "旧数据备份失败。");
    }
  }
  return (
    <>
      <PageHeader eyebrow="WORKSPACE SETTINGS" title="数据与备份" description="数据保存在当前浏览器。JSON 是完整备份格式，CSV 用于跨表格工具交换。" />
      {props.loadError ? <div className="alert alert-danger"><strong>本地数据读取失败，原始内容已保留。</strong><p>{props.loadError}</p><p>不要清理浏览器缓存。你可以先检查原始备份，或选择将损坏数据另存后初始化空工作区。</p><div className="settings-actions"><ActionButton onClick={() => { const raw = window.localStorage.getItem(MARKETING_STORAGE_KEY); if (raw !== null) downloadText("INBIKE-损坏数据原文.json", raw, "application/json;charset=utf-8"); else setNotice("没有找到可导出的损坏数据原文。"); }}>下载损坏数据原文</ActionButton><ActionButton variant="danger" onClick={() => { if (window.confirm("将当前损坏数据另存为恢复副本，并初始化空工作区？不会删除恢复副本。")) props.onResetCorruptStore(); }}>保留恢复副本并初始化空工作区</ActionButton></div></div> : null}
      <div className="content-grid">
        <Panel title="JSON 完整备份" description="包含全部九类业务数据、版本号和导出时间。恢复前会保留当前数据副本。">
          <div className="settings-actions"><ActionButton variant="primary" onClick={() => { downloadJsonBackup(props.data); setNotice("JSON 备份已导出。"); }}>下载 JSON 备份</ActionButton><label className="btn secondary file-button">导入 JSON 备份<input type="file" accept=".json,application/json" onChange={(event) => void importJson(event)} /></label></div>
          <p className="helper-text">建议每周备份一次；重大批量导入或整理数据前，先导出一份 JSON。</p>
        </Panel>
        <Panel title="CSV 数据交换" description="CSV 采用 collection / id / record_json 结构，保留所有实体字段。">
          <div className="settings-actions"><ActionButton onClick={() => { downloadText("INBIKE-全量数据.csv", exportMarketingCsv(props.data), "text/csv;charset=utf-8"); setNotice("CSV 数据已导出。"); }}>导出全量 CSV</ActionButton><label className="btn secondary file-button">导入 CSV<input type="file" accept=".csv,text/csv" onChange={(event) => void importCsv(event)} /></label></div>
          <p className="helper-text">CSV 导入会替换当前数据，执行前会要求确认；JSON 更适合作为完整恢复备份。</p>
        </Panel>
      </div>
      <Panel title="旧版 TikTok 数据保全" description="旧版达人跟进、活动配置等 localStorage Key 会原样导出，不会自动映射成小红书或抖音。">
        <div className="settings-actions"><ActionButton onClick={exportLegacy}>导出旧版数据保全包</ActionButton><Tag tone="warning">不自动迁移</Tag></div>
        {legacySummary ? <div className="migration-report"><strong>识别到 {legacySummary.count} 个旧版存储项</strong>{legacySummary.warnings.map((warning) => <p key={warning}>{warning}</p>)}{legacySummary.count === 0 ? <p>没有发现可识别的旧版 TikTok 存储项。</p> : null}</div> : <p className="helper-text">迁移前必须先备份。账号平台、合作渠道和商品卡字段需要人工确认，不能仅凭旧字段推断为小红书或抖音。</p>}
      </Panel>
      <Panel title="当前数据概况" description="各数据集合记录数。空集合表示尚未开始录入，不代表缺失或失败。">
        <div className="collection-grid">{counts.map((item) => <div key={item.key}><span>{item.key}</span><strong>{item.count}</strong></div>)}</div>
      </Panel>
      <Panel title="本地模式与安全说明">
        <ul className="plain-list"><li>当前为单人本地使用，数据保存在当前浏览器的 localStorage。</li><li>清理浏览器网站数据、切换浏览器或设备不会自动同步数据。</li><li>暂不包含多人登录、云端同步、平台自动抓取和自动发消息。</li><li>AI API Key 只允许配置在服务端环境变量中，不应使用 VITE_ 前缀或写入浏览器代码。</li><li>成本、库存、曝光、订单等未知数据保持空值，不用 0 伪装为已确认数据。</li></ul>
      </Panel>
      {notice ? <p className="form-notice">{notice}</p> : null}
    </>
  );
}
