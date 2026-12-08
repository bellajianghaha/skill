import { describe, expect, it } from 'vitest';
import { campaignIdentity, campaignIdFromName, campaignToFilmingRequirements, createCampaignFromName, detectCampaignNames, mergeDetectedCampaigns } from './campaignData';
import { defaultCreatorFilmingRequirements } from './messageGenerator';
import type { CreatorRow } from './types';

function row(product: string, storeName = 'INBIKE', storeId = 'inbike'): CreatorRow {
  return {
    id: product || 'missing',
    username: `creator-${product}`,
    profileLink: '',
    contactMethod: 'TikTok DM',
    storeId,
    storeName,
    campaignId: campaignIdFromName(product),
    product,
    currentStatus: 'Delivered',
    sampleShippingStatus: 'Delivered',
    sampleDeliveredDate: '2026-06-01',
    videoProgress: '0 of 2',
    firstVideoPostedDate: '',
    lastContactDate: '',
    lastFollowUpCount: 0,
    notes: '',
    trackingStatus: '',
    lastMessageScenario: '',
    lastMessageChannel: '',
    lastMessageSentAt: '',
    nextFollowUpDate: '',
    lastCreatorResponse: '',
    followUpHistory: [],
  };
}

describe('campaign data helpers', () => {
  it('detects unique product campaigns from creator rows without injecting product defaults', () => {
    expect(detectCampaignNames([row('初涧'), row('兰若'), row('初涧'), row('')]).map((item) => item.productName)).toEqual(['初涧', '兰若']);
  });

  it('creates neutral campaign records without product-specific assumptions', () => {
    const campaigns = mergeDetectedCampaigns([], [row('初涧'), row('兰若'), row('IQ970')], defaultCreatorFilmingRequirements);

    expect(campaigns.map((campaign) => campaign.productName)).toEqual(['初涧', '兰若', 'IQ970']);
    expect(campaigns.every((campaign) => campaign.requirements.length === 0)).toBe(true);
    expect(campaigns.every((campaign) => campaign.keyContentPoints.length === 0)).toBe(true);
    expect(campaigns[0].tagRequirement).not.toContain('TikTok Shop');
  });

  it('scopes same product names by store when merging detected campaigns', () => {
    const campaigns = mergeDetectedCampaigns([], [
      row('Pet Dental Wipes', 'TerraPaw', 'terrapaw'),
      row('Pet Dental Wipes', 'PinePaw', 'pinepaw'),
    ], defaultCreatorFilmingRequirements);

    expect(campaigns).toHaveLength(2);
    expect(campaigns.map((campaign) => campaignIdentity(campaign.storeId!, campaign.id)).sort()).toEqual([
      'pinepaw::pet-dental-wipes',
      'terrapaw::pet-dental-wipes',
    ]);
  });

  it('converts a campaign into isolated filming requirements for message generation', () => {
    const campaign = createCampaignFromName('初涧', defaultCreatorFilmingRequirements);
    const requirements = campaignToFilmingRequirements({ ...campaign, keyContentPoints: ['真实骑行体验'], referenceLinks: ['https://example.com/brief'] }, defaultCreatorFilmingRequirements);

    expect(requirements.productName).toBe('初涧');
    expect(requirements.keyContentPoints).toContain('真实骑行体验');
    expect(requirements.referenceLinks).toEqual(['https://example.com/brief']);
  });
  it('keeps the eight campaign filming fields independent per product', () => {
    const petBrush = createCampaignFromName('Pet Brush', defaultCreatorFilmingRequirements);
    const catWand = createCampaignFromName('Cat Wand', defaultCreatorFilmingRequirements);
    petBrush.keyContentPoints = ['show brushing scene'];
    petBrush.sellingPoints = 'removes loose fur';
    petBrush.videoLength = '45 seconds+';
    petBrush.videoCount = '2 videos';
    petBrush.avoidShots = 'do not show unsafe use';
    petBrush.tagRequirement = 'attach product link';
    petBrush.referenceLinks = ['https://example.com/brush'];
    catWand.keyContentPoints = ['show cat jumping'];
    catWand.sellingPoints = 'interactive play';
    catWand.videoLength = '30 seconds+';
    catWand.videoCount = '1 video';
    catWand.avoidShots = 'do not force the cat';
    catWand.tagRequirement = 'attach wand product link';
    catWand.referenceLinks = ['https://example.com/wand'];

    const brushRequirements = campaignToFilmingRequirements(petBrush, defaultCreatorFilmingRequirements);
    const wandRequirements = campaignToFilmingRequirements(catWand, defaultCreatorFilmingRequirements);

    expect(brushRequirements).toMatchObject({
      productName: 'Pet Brush',
      requiredScenes: 'show brushing scene',
      sellingPoints: 'removes loose fur',
      videoLength: '45 seconds+',
      videoCount: '2 videos',
      avoidShots: 'do not show unsafe use',
      productLinkRequirement: 'attach product link',
      referenceVideoLinks: 'https://example.com/brush',
    });
    expect(wandRequirements.requiredScenes).toBe('show cat jumping');
    expect(wandRequirements.productLinkRequirement).toBe('attach wand product link');
    expect(wandRequirements.requiredScenes).not.toBe(brushRequirements.requiredScenes);
  });

});
