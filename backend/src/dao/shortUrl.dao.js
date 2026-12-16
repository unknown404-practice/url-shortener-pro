import { ShortUrl } from "../models/shortUrl.model.js";

export async function saveShortUrl({ fullUrl, shortUrl, userId = null, expiresAt = null }) {
  const newUrl = new ShortUrl({
    full_url: fullUrl,
    short_url: shortUrl,
    user: userId,
    expiresAt,
  });

  return newUrl.save();
}

export async function findByShortUrl(shortUrl) {
  return ShortUrl.findOne({ short_url: shortUrl });
}

export async function incrementClicks(shortUrl) {
  return ShortUrl.findOneAndUpdate(
    { short_url: shortUrl },
    { $inc: { clicks: 1 } },
    { new: true }
  );
}

export async function findActiveAndIncrementClicks(shortUrl) {
  const now = new Date();
  return ShortUrl.findOneAndUpdate(
    {
      short_url: shortUrl,
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    },
    { $inc: { clicks: 1 } },
    { new: true }
  );
}

export async function incrementClicksById(id) {
  const now = new Date();
  return ShortUrl.findOneAndUpdate(
    {
      _id: id,
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    },
    { $inc: { clicks: 1 } },
    { new: true }
  );
}

export async function getCustomSlug(slug) {
  return ShortUrl.findOne({ short_url: slug });
}

export async function findUrlById(id) {
  return ShortUrl.findById(id);
}

export async function updateUrlById(id, updates) {
  return ShortUrl.findByIdAndUpdate(id, { $set: updates }, { new: true });
}

export async function deleteUrlById(id) {
  return ShortUrl.findByIdAndDelete(id);
}
