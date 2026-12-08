# INBIKE AI MARKETING

INBIKE 品牌市场部个人工作台。第一阶段以本地单人使用为目标，先建立统一的达人、产品、合作、内容和效果数据体系；数据结构预留未来多人云端协作所需的 `workspaceId` / `createdBy` 字段，但当前不包含登录、云同步或多人权限。

## 当前功能

- **工作台总览**：达人、产品、进行中合作、跟进提醒、内容资产、归因 GMV 和点击量概况。
- **达人资源库**：达人主体与平台账号分离，支持小红书、抖音账号；同平台重复账号提醒；Excel / XLSX / CSV 导入和 Excel 导出。
- **产品资料库**：产品名称、SKU、系列、售价、成本、库存、卖点和状态；未知成本、库存、售价保持 `null`，不默认填 0。
- **达人合作**：达人 × 产品关系、内容发布平台、成交平台、置换 / 返佣 / 付费 / 混合合作、预算、佣金和合作状态。
- **跟进记录**：沟通渠道、活动类型、内容、结果和下次跟进时间。
- **样品寄送**：物流公司、单号、寄出 / 签收日期、状态和寄样成本。
- **内容与授权**：笔记、视频、图片和链接；授权状态、用途和到期时间。
- **效果与归因**：内容曝光、互动、点击、订单、GMV、退款、投放消耗；记录流量来源平台、成交平台、归因方式和依据。
- **数据与备份**：JSON 完整备份 / 恢复、CSV 全量导入 / 导出、旧版 TikTok localStorage 数据保全。

## 技术架构

- React + TypeScript + Vite
- `src/domain/marketing.ts`：九类核心业务实体
- `src/domain/dataStore.ts`：版本化数据封装、迁移注册、校验、备份恢复、CSV 交换和 repository 边界
- `src/app/MarketingWorkspace.tsx`：工作台状态、持久化和页面编排
- `src/app/pages/`：按业务拆分页面
- `src/app/components.tsx`：公共 UI 组件
- `src/app/creatorImportExport.ts`：达人 Excel 导入导出与平台识别
- `src/creatorData.ts`、`src/sopRules.ts`、`src/fileParser.ts`：保留的旧达人跟进、重复检测和表格处理能力；不再作为新工作台的默认数据模型。

## 支持平台

- 内容发布平台：小红书、抖音。
- 成交平台：淘宝、抖音商城。
- 合作方式：置换、返佣、付费、混合合作。
- `tiktok` 只作为历史平台类型保留；导入旧数据时不会自动将 TikTok 映射成小红书或抖音。

## 本地运行

需要 Node.js 22 或兼容版本。

```bash
npm ci
npm test
npm run build
npm run dev
```

Vite 启动后按终端提示打开本地地址。数据只写入当前浏览器的 localStorage，不会自动上传 GitHub。

## 数据安全与迁移

- 新数据存储 Key：`inbike-ai-marketing.data`。
- 备份格式：`inbike-ai-marketing-backup`，当前 schema version 为 1。
- JSON 是完整备份格式；恢复前会保留当前数据副本。
- CSV 用于完整数据集合交换，列结构为 `collection,id,record_json`。
- 无法读取或版本不支持的数据不会被静默删除。
- 旧版数据 Key（`tiktok-creator-sop-tool.*`、`tiktokCreatorSop.*`）保持原样；可在设置页导出保全包。尚未实现自动迁移预览和逐字段转换。
- 不要清理浏览器网站数据来“重置”工作台。请先下载 JSON 备份。

## AI API 密钥

AI API Key 仅允许放在服务端环境变量中。不要添加 `VITE_` 前缀，不要提交 `.env` 文件，也不要在浏览器代码中读取密钥。

本仓库提供可选服务端 API 环境变量示例，见 `.env.example`。当前新工作台没有自动调用 AI、自动抓取平台数据或自动发送消息。

## 当前明确不包含

- 多人登录、角色权限和云端同步
- 小红书 / 抖音 / 淘宝 / 抖音商城自动抓取
- 自动发私信或自动联系达人
- 平台订单自动归因
- 自动投放和自动优化

这些能力需要后续结合平台授权、数据来源和实际业务流程单独设计。

## 下一阶段建议

1. 迁移预览与逐字段人工确认。
2. 达人多账号与跨平台身份合并。
3. 产品成本 / 库存权限和产品资料审批。
4. 合作阶段 SOP、提醒规则和批量跟进。
5. 内容授权到期提醒与素材文件存储。
6. 多平台效果报表导入与归因口径。
7. 云端数据库、用户身份和 workspace 权限设计。

---
INBIKE AI MARKETING · Personal Workspace
