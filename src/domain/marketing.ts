export type SocialPlatform = "xiaohongshu" | "douyin" | "tiktok";
export type CommercePlatform = "taobao" | "douyin_mall";
export type CollaborationType = "product_exchange" | "commission" | "paid" | "hybrid";
export type AuthorizationStatus = "pending" | "authorized" | "restricted" | "expired" | "unknown";
export type AttributionMethod = "manual" | "imported" | "platform_reported";

export interface EntityBase {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Reserved for future multi-workspace migration; omitted in local-only mode. */
  workspaceId?: string;
  createdBy?: string;
}

export interface Creator extends EntityBase {
  displayName: string;
  realName?: string | null;
  notes?: string | null;
  tags?: string[];
}
export interface CreatorAccount extends EntityBase {
  creatorId: string;
  platform: SocialPlatform;
  handle: string;
  profileUrl?: string | null;
  followerCount?: number | null;
  verifiedAt?: string | null;
}
export interface Product extends EntityBase {
  name: string;
  sku?: string | null;
  series?: string | null;
  sellingPrice?: number | null;
  cost?: number | null;
  inventory?: number | null;
  sellingPoints?: string[];
  status?: "active" | "inactive" | "unknown";
}
export interface Collaboration extends EntityBase {
  creatorId: string;
  productId: string;
  platform: SocialPlatform;
  commercePlatform?: CommercePlatform | null;
  collaborationType: CollaborationType;
  status: string;
  agreedAt?: string | null;
  completedAt?: string | null;
  budget?: number | null;
  commissionRate?: number | null;
  notes?: string | null;
}
export interface FollowUpActivity extends EntityBase {
  collaborationId: string;
  occurredAt: string;
  channel?: string | null;
  activityType: string;
  content?: string | null;
  outcome?: string | null;
  nextFollowUpAt?: string | null;
}
export interface SampleShipment extends EntityBase {
  collaborationId: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  status: string;
  cost?: number | null;
}
export interface ContentAsset extends EntityBase {
  collaborationId: string;
  platform: SocialPlatform;
  assetType: "note" | "video" | "image" | "link" | "other";
  url?: string | null;
  storageKey?: string | null;
  publishedAt?: string | null;
  authorizationStatus?: AuthorizationStatus;
  authorizedUsage?: string[] | null;
  expiresAt?: string | null;
}
export interface PerformanceSnapshot extends EntityBase {
  collaborationId: string;
  platform: SocialPlatform;
  capturedAt: string;
  impressions?: number | null;
  engagements?: number | null;
  clicks?: number | null;
  orders?: number | null;
  gmv?: number | null;
  refunds?: number | null;
  spend?: number | null;
}
export interface AttributionRecord extends EntityBase {
  collaborationId: string;
  sourcePlatform: SocialPlatform;
  commercePlatform: CommercePlatform;
  attributionMethod: AttributionMethod;
  externalOrderRef?: string | null;
  attributedAt?: string | null;
  orderCount?: number | null;
  gmv?: number | null;
  refundAmount?: number | null;
  confidence?: number | null;
  evidenceNote?: string | null;
}
export interface MarketingData {
  creators: Creator[];
  creatorAccounts: CreatorAccount[];
  products: Product[];
  collaborations: Collaboration[];
  followUpActivities: FollowUpActivity[];
  sampleShipments: SampleShipment[];
  contentAssets: ContentAsset[];
  performanceSnapshots: PerformanceSnapshot[];
  attributionRecords: AttributionRecord[];
}
export const EMPTY_MARKETING_DATA: MarketingData = {
  creators: [], creatorAccounts: [], products: [], collaborations: [],
  followUpActivities: [], sampleShipments: [], contentAssets: [],
  performanceSnapshots: [], attributionRecords: [],
};
