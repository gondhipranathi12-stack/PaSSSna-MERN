import { MediaAsset, SiteContent } from "../models.js";
import { getCache, getSiteContentCacheKey, getSiteBrandCacheKey } from "../cache.js";
import { mergeSiteContent, publicBankTransferConfig } from "../routes/helpers.js";
import { restaurantConfig } from "../config.js";
import { apiOk } from "../utils.js";

export async function getBrand(_req, res) {
  let data;
  try {
    const cache = await getCache();
    const cacheKey = getSiteBrandCacheKey();
    data = await cache.get(cacheKey);
    if (!data) {
      const logo = await MediaAsset.findOne({ kind: "logo", isActive: true }).sort({ createdAt: -1 });
      data = { name: "PaSSSna", logo: logo?.image || { url: "/passsna-logo.png", publicId: "local/passsna-logo", alt: "PaSSSna Logo" } };
      cache.set(cacheKey, data, 300000).catch(() => {});
    }
  } catch {
    const logo = await MediaAsset.findOne({ kind: "logo", isActive: true }).sort({ createdAt: -1 });
    data = { name: "PaSSSna", logo: logo?.image || { url: "/passsna-logo.png", publicId: "local/passsna-logo", alt: "PaSSSna Logo" } };
  }
  apiOk(res, data);
}

export async function getContent(_req, res) {
  let data;
  try {
    const cache = await getCache();
    const cacheKey = getSiteContentCacheKey();
    data = await cache.get(cacheKey);
    if (!data) {
      const content = await SiteContent.findOne({ key: "main" }).lean();
      data = mergeSiteContent(content?.content);
      cache.set(cacheKey, data, 300000).catch(() => {});
    }
  } catch {
    const content = await SiteContent.findOne({ key: "main" }).lean();
    data = mergeSiteContent(content?.content);
  }
  apiOk(res, data);
}

export function getConfig(_req, res) {
  apiOk(res, {
    currency: restaurantConfig.currency,
    currencySymbol: restaurantConfig.currencySymbol,
    order: restaurantConfig.order,
    reservation: { maxPartySize: restaurantConfig.reservation.maxPartySize },
    bankTransfer: publicBankTransferConfig()
  });
}
