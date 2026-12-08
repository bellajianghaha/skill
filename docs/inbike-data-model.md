# INBIKE AI MARKETING — Foundation data model

Schema version: 1. This document defines the target domain boundary; it does not migrate or rewrite legacy browser data.

## Canonical entities

- Creator: a person-level record (id, displayName, realName?, notes?, tags?, createdAt, updatedAt).
- CreatorAccount: one platform identity belonging to a Creator (id, creatorId, platform, handle, profileUrl?, followerCount?, verifiedAt?). Platforms: `xiaohongshu`, `douyin`. Legacy TikTok identities must remain `tiktok` and must never be inferred as either Chinese platform.
- Product: brand product master data (id, name, sku?, series?, sellingPrice?, cost?, inventory?, sellingPoints?, status?). Monetary and inventory values are nullable; unknown is null, never zero.
- Collaboration: creator-product collaboration (id, creatorId, productId, platform, commercePlatform?, collaborationType, status, agreedAt?, completedAt?, budget?, commissionRate?, notes?). Commerce platforms: `taobao`, `douyin_mall`. Collaboration types: `product_exchange`, `commission`, `paid`, `hybrid`.
- FollowUpActivity: immutable interaction log (id, collaborationId, occurredAt, channel?, activityType, content?, outcome?, nextFollowUpAt?).
- SampleShipment: sample logistics record (id, collaborationId, carrier?, trackingNumber?, shippedAt?, deliveredAt?, status, cost?).
- ContentAsset: submitted/collected material (id, collaborationId, platform, assetType, url?, storageKey?, publishedAt?, authorizationStatus?, authorizedUsage?, expiresAt?).
- PerformanceSnapshot: point-in-time metrics (id, collaborationId, platform, capturedAt, impressions?, engagements?, clicks?, orders?, gmv?, refunds?, spend?). Missing metrics remain null.
- AttributionRecord: attributed outcome with provenance (id, collaborationId, sourcePlatform, commercePlatform, attributionMethod, externalOrderRef?, attributedAt?, orderCount?, gmv?, refundAmount?, confidence?, evidenceNote?). Attribution method must record manual/imported/platform-reported; do not imply unavailable platform auto-tracking.

## Persistence and migration contract

The intended store envelope is `{ schemaVersion, exportedAt, appId, data }`. Every entity has a stable string id, timestamps and optional future `workspaceId` / `createdBy` ownership fields. A future cloud repository can implement the same repository interface without changing domain records.

Migration must be explicit and staged:
1. Read legacy storage keys without modifying them.
2. Export a byte-for-byte JSON backup of all recognized legacy keys.
3. Classify each source record by its source platform. Existing TikTok records remain `tiktok` legacy records; they are not silently converted to Xiaohongshu or Douyin.
4. If a record cannot be classified, preserve it in a legacy/quarantine collection with its original payload and migration warning.
5. Preview counts and warnings; require user confirmation before writing migrated data.
6. Keep the backup and migration report after success. Never clear legacy keys automatically.

JSON backup/restore must validate the envelope and schema version before replacing data. CSV import/export is for tabular interchange and must document lossy fields; JSON is the complete backup format.

## Existing implementation compatibility notes

The current app stores creator rows under `tiktok-creator-sop-tool.creatorRows.v1` and campaigns under `tiktok-creator-sop-tool.campaigns.v1`. Existing records include TikTok-specific channels, English statuses, store/campaign concepts and product-link requirements. They cannot safely be mapped wholesale into the new model. Preserve the old keys and workflows until an explicit migration UI and compatibility tests exist.
