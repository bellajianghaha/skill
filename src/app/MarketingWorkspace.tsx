import { useEffect, useMemo, useState } from "react";
import type { AttributionRecord, Collaboration, ContentAsset, Creator, CreatorAccount, FollowUpActivity, MarketingData, PerformanceSnapshot, Product, SampleShipment } from "../domain/marketing";
import { EMPTY_MARKETING_DATA } from "../domain/marketing";
import { createMarketingRepository, preserveAndResetMarketingData } from "../domain/dataStore";
import type { CreatorImportResult } from "./creatorImportExport";
import { ActionButton, Tag } from "./components";
import type { AppPage } from "./types";
import { DashboardPage } from "./pages/DashboardPage";
import { CreatorsPage } from "./pages/CreatorsPage";
import { ProductsPage } from "./pages/ProductsPage";
import { CollaborationsPage } from "./pages/CollaborationsPage";
import { FollowUpsPage } from "./pages/FollowUpsPage";
import { ShipmentsPage } from "./pages/ShipmentsPage";
import { ContentPage } from "./pages/ContentPage";
import { PerformancePage } from "./pages/PerformancePage";
import { SettingsPage } from "./pages/SettingsPage";

const navigation: Array<{ key: AppPage; label: string; icon: string; group: string }> = [
  { key: "dashboard", label: "工作台总览", icon: "⌂", group: "总览" },
  { key: "creators", label: "达人资源库", icon: "◎", group: "资源管理" },
  { key: "products", label: "产品资料库", icon: "◇", group: "资源管理" },
  { key: "collaborations", label: "达人合作", icon: "↗", group: "合作执行" },
  { key: "followups", label: "跟进记录", icon: "◷", group: "合作执行" },
  { key: "shipments", label: "样品寄送", icon: "▱", group: "合作执行" },
  { key: "content", label: "内容与授权", icon: "▧", group: "内容资产" },
  { key: "performance", label: "效果与归因", icon: "⌁", group: "数据分析" },
  { key: "settings", label: "数据与备份", icon: "⚙", group: "系统" },
];
function upsert<T extends { id: string }>(rows: T[], record: T): T[] {
  const index = rows.findIndex((item) => item.id === record.id);
  if (index < 0) return [...rows, record];
  return rows.map((item) => item.id === record.id ? record : item);
}

export default function MarketingWorkspace() {
  const repository = useMemo(() => createMarketingRepository(), []);
  const [page, setPage] = useState<AppPage>("dashboard");
  const [data, setData] = useState<MarketingData>(EMPTY_MARKETING_DATA);
  const [storageReady, setStorageReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    repository.load().then((loaded) => {
      if (!active) return;
      setData(loaded);
      setStorageReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(error instanceof Error ? error.message : "本地数据无法读取");
      setStorageReady(false);
    });
    return () => { active = false; };
  }, [repository]);
  useEffect(() => {
    if (!storageReady) return;
    repository.save(data).then(() => {
      setPersistError(null);
    }).catch((error: unknown) => {
      setPersistError(error instanceof Error ? error.message : "本地保存失败");
    });
  }, [data, storageReady, repository]);

  function saveCreator(creator: Creator, account: CreatorAccount, previousAccountId?: string) {
    setData((current) => {
      const accounts = previousAccountId && previousAccountId !== account.id
        ? current.creatorAccounts.filter((item) => item.id !== previousAccountId)
        : current.creatorAccounts;
      return { ...current, creators: upsert(current.creators, creator), creatorAccounts: upsert(accounts, account) };
    });
  }
  function importCreators(result: CreatorImportResult) {
    let imported = 0;
    let duplicates = 0;
    setData((current) => {
      const existingKeys = new Set(current.creatorAccounts.map((account) => account.platform + ":" + account.handle.trim().replace(/^@/, "").toLowerCase()));
      const creators = [...current.creators];
      const accounts = [...current.creatorAccounts];
      result.accounts.forEach((account, index) => {
        const key = account.platform + ":" + account.handle.trim().replace(/^@/, "").toLowerCase();
        if (existingKeys.has(key)) { duplicates += 1; return; }
        existingKeys.add(key);
        creators.push(result.creators[index]);
        accounts.push(account);
        imported += 1;
      });
      return { ...current, creators, creatorAccounts: accounts };
    });
    return { imported, duplicates };
  }
  function deleteCreator(creatorId: string) {
    setData((current) => {
      const ids = new Set(current.collaborations.filter((item) => item.creatorId === creatorId).map((item) => item.id));
      return {
        ...current,
        creators: current.creators.filter((item) => item.id !== creatorId),
        creatorAccounts: current.creatorAccounts.filter((item) => item.creatorId !== creatorId),
        collaborations: current.collaborations.filter((item) => item.creatorId !== creatorId),
        followUpActivities: current.followUpActivities.filter((item) => !ids.has(item.collaborationId)),
        sampleShipments: current.sampleShipments.filter((item) => !ids.has(item.collaborationId)),
        contentAssets: current.contentAssets.filter((item) => !ids.has(item.collaborationId)),
        performanceSnapshots: current.performanceSnapshots.filter((item) => !ids.has(item.collaborationId)),
        attributionRecords: current.attributionRecords.filter((item) => !ids.has(item.collaborationId)),
      };
    });
  }
  function deleteProduct(productId: string) {
    setData((current) => {
      const ids = new Set(current.collaborations.filter((item) => item.productId === productId).map((item) => item.id));
      return {
        ...current,
        products: current.products.filter((item) => item.id !== productId),
        collaborations: current.collaborations.filter((item) => item.productId !== productId),
        followUpActivities: current.followUpActivities.filter((item) => !ids.has(item.collaborationId)),
        sampleShipments: current.sampleShipments.filter((item) => !ids.has(item.collaborationId)),
        contentAssets: current.contentAssets.filter((item) => !ids.has(item.collaborationId)),
        performanceSnapshots: current.performanceSnapshots.filter((item) => !ids.has(item.collaborationId)),
        attributionRecords: current.attributionRecords.filter((item) => !ids.has(item.collaborationId)),
      };
    });
  }
  function deleteCollaboration(collaborationId: string) {
    setData((current) => ({
      ...current,
      collaborations: current.collaborations.filter((item) => item.id !== collaborationId),
      followUpActivities: current.followUpActivities.filter((item) => item.collaborationId !== collaborationId),
      sampleShipments: current.sampleShipments.filter((item) => item.collaborationId !== collaborationId),
      contentAssets: current.contentAssets.filter((item) => item.collaborationId !== collaborationId),
      performanceSnapshots: current.performanceSnapshots.filter((item) => item.collaborationId !== collaborationId),
      attributionRecords: current.attributionRecords.filter((item) => item.collaborationId !== collaborationId),
    }));
  }
  async function restoreData(next: MarketingData) {
    try {
      await repository.restore(repository.backup(next));
      setData(next);
      setStorageReady(true);
      setLoadError(null);
      setPersistError(null);
    } catch (error) {
      setPersistError(error instanceof Error ? error.message : "数据恢复失败");
    }
  }
  function resetCorruptStore() {
    try {
      setData(preserveAndResetMarketingData());
      setStorageReady(true);
      setLoadError(null);
      setPersistError(null);
    } catch (error) {
      setPersistError(error instanceof Error ? error.message : "初始化失败");
    }
  }

  const activeItem = navigation.find((item) => item.key === page);
  const today = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(new Date());
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark">IB</div><div><strong>INBIKE</strong><span>AI MARKETING</span></div></div>
        <div className="workspace-label">PERSONAL WORKSPACE</div>
        <nav className="main-nav" aria-label="主导航">
          {["总览", "资源管理", "合作执行", "内容资产", "数据分析", "系统"].map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-group-label">{group}</div>
              {navigation.filter((item) => item.group === group).map((item) => (
                <button key={item.key} className={"nav-item " + (page === item.key ? "active" : "")} onClick={() => setPage(item.key)}>
                  <span className="nav-icon">{item.icon}</span><span>{item.label}</span>{page === item.key ? <i /> : null}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom"><div className="local-indicator"><span />本地数据模式</div><small>第一阶段 · 个人使用</small></div>
      </aside>
      <main className="workspace">
        <div className="topbar"><div><span className="breadcrumb">INBIKE / {activeItem?.group || "工作台"}</span><strong>{activeItem?.label || "工作台总览"}</strong></div><div className="topbar-meta"><span>{today}</span><Tag tone="success">LOCAL</Tag></div></div>
        <div className="page-content">
          {loadError ? <div className="alert alert-danger"><strong>检测到本地数据读取异常</strong><p>{loadError}。为保护数据，系统暂停自动写入。请进入「数据与备份」处理，不要清理浏览器数据。</p></div> : null}
          {persistError ? <div className="alert alert-danger"><strong>数据保存失败</strong><p>{persistError}。请立即导出可读取的数据并检查浏览器存储空间。</p></div> : null}
          {page === "dashboard" ? <DashboardPage data={data} onNavigate={setPage} /> : null}
          {page === "creators" ? <CreatorsPage data={data} onSave={saveCreator} onDelete={deleteCreator} onImport={importCreators} /> : null}
          {page === "products" ? <ProductsPage data={data} onSave={(item: Product) => setData((current) => ({ ...current, products: upsert(current.products, item) }))} onDelete={deleteProduct} /> : null}
          {page === "collaborations" ? <CollaborationsPage data={data} onSave={(item: Collaboration) => setData((current) => ({ ...current, collaborations: upsert(current.collaborations, item) }))} onDelete={deleteCollaboration} /> : null}
          {page === "followups" ? <FollowUpsPage data={data} onSave={(item: FollowUpActivity) => setData((current) => ({ ...current, followUpActivities: upsert(current.followUpActivities, item) }))} /> : null}
          {page === "shipments" ? <ShipmentsPage data={data} onSave={(item: SampleShipment) => setData((current) => ({ ...current, sampleShipments: upsert(current.sampleShipments, item) }))} onDelete={(id) => setData((current) => ({ ...current, sampleShipments: current.sampleShipments.filter((item) => item.id !== id) }))} /> : null}
          {page === "content" ? <ContentPage data={data} onSave={(item: ContentAsset) => setData((current) => ({ ...current, contentAssets: upsert(current.contentAssets, item) }))} onDelete={(id) => setData((current) => ({ ...current, contentAssets: current.contentAssets.filter((item) => item.id !== id) }))} /> : null}
          {page === "performance" ? <PerformancePage data={data} onSaveSnapshot={(item: PerformanceSnapshot) => setData((current) => ({ ...current, performanceSnapshots: upsert(current.performanceSnapshots, item) }))} onSaveAttribution={(item: AttributionRecord) => setData((current) => ({ ...current, attributionRecords: upsert(current.attributionRecords, item) }))} /> : null}
          {page === "settings" ? <SettingsPage data={data} loadError={loadError} onRestore={restoreData} onResetCorruptStore={resetCorruptStore} /> : null}
          <footer className="workspace-footer"><span>INBIKE AI MARKETING</span><span>数据由你掌控 · 定期备份 · 未知信息不填 0</span></footer>
        </div>
      </main>
    </div>
  );
}
