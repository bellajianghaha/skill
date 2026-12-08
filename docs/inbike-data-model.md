# INBIKE AI MARKETING — Foundation data model

Schema version: 1. This is the canonical business data model used by the local workspace. It is not a migration of the old TikTok app's localStorage records.

## Canonical entities

- `Creator`: person-level record; one person may own multiple social accounts.
- `CreatorAccount`: a platform identity belonging to a Creator. Active entry supports `xiaohongshu` and `douyin`; `tiktok` remains a historical value only.
- `Product`: INBIKE product master data. Selling price, cost and inventory are optional / nullable. Unknown is `null`, never zero.
- `Collaboration`: creator-product relationship, content platform, optional commerce platform, collaboration type, status, budget and commission.
- `FollowUpActivity`: append-only communication log with channel, activity type, content, outcome and next follow-up date.
- `SampleShipment`: logistics, tracking number, shipped / delivered dates, status and cost.
- `ContentAsset`: note, video, image or link; publication platform, URL, authorization status, usage scope and expiry.
- `PerformanceSnapshot`: time-stamped platform metrics: impressions, engagements, clicks, orders, GMV, refunds and spend.
- `AttributionRecord`: source social platform, commerce platform, attribution method, order count, GMV, refund amount, confidence and evidence note.

Every entity inherits `id`, `createdAt`, `updatedAt`, and optional future `workspaceId` / `createdBy` ownership fields.

## Platform enums

- Social / content platform: `xiaohongshu`, `douyin`, `tiktok` (legacy only).
- Commerce platform: `taobao`, `douyin_mall`.
- Collaboration type: `product_exchange`, `commission`, `paid`, `hybrid`.
- Attribution method: `manual`, `imported`, `platform_reported`.

The app must not infer source-platform attribution from a sales platform or map TikTok records to Xiaohongshu / Douyin.

## Persistence and migration

- Local storage adapter currently uses `inbike-ai-marketing.data`.
- Repository boundary: `createMarketingRepository()`. Future cloud storage should implement the same domain-facing repository contract.
- Backup envelope includes `format`, `appId`, `schemaVersion`, `exportedAt`, and all nine data collections.
- Explicit migration registry upgrades schema N to N+1. A missing migration or newer schema is rejected with an error.
- JSON backup / restore validates the envelope and record IDs. Existing data is preserved under a pre-restore key before replacement.
- CSV is a lossless collection interchange format; JSON remains the recommended full backup.

## Legacy TikTok preservation

The old app stores creator rows and campaigns under `tiktok-creator-sop-tool.*` and filming requirements under `tiktokCreatorSop.*`.

Migration contract:
1. Read old keys without changing them.
2. Export raw key/value content byte-for-byte.
3. Classify source records and keep TikTok platform identity explicit.
4. Do not map TikTok accounts to Xiaohongshu or Douyin.
5. Unknown or ambiguous records stay in a legacy quarantine / manual review flow.
6. Require preview and explicit user confirmation before any future migration write.
7. Keep the original backup and migration report after success.

The current release provides old-key backup and a preservation report; automatic field-level migration is intentionally not implemented yet.
