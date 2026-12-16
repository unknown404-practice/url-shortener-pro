import mongoose from "mongoose";
import { ClickEvent } from "../models/clickEvent.model.js";

export async function recordClickEvent({ urlId, referrer, device, browser, os }) {
  return ClickEvent.create({
    urlId,
    referrer,
    device,
    browser,
    os,
  });
}

export async function deleteAnalyticsByUrlId(urlId) {
  return ClickEvent.deleteMany({ urlId });
}

function resolveSafeTimezone(timezone = "UTC") {
  if (typeof timezone !== "string" || !timezone.trim()) {
    return "UTC";
  }
  const candidate = timezone.trim();
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

export async function getUrlAnalyticsSummary(urlId, { timezone = "UTC" } = {}) {
  const objectId = new mongoose.Types.ObjectId(urlId);
  const safeTimezone = resolveSafeTimezone(timezone);

  const [summary] = await ClickEvent.aggregate([
    { $match: { urlId: objectId } },
    {
      $facet: {
        total: [{ $count: "count" }],
        dailyClicks: [
          { $match: { timestamp: { $type: "date" } } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: "$timestamp",
                  timezone: safeTimezone,
                },
              },
              clicks: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: "$_id", clicks: 1 } },
        ],
        devices: [
          { $group: { _id: "$device", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        browsers: [
          { $group: { _id: "$browser", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        operatingSystems: [
          { $group: { _id: "$os", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        referrers: [
          { $group: { _id: "$referrer", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 10 },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
      },
    },
  ]);

  return {
    totalClicks: summary?.total?.[0]?.count ?? 0,
    dailyClicks: summary?.dailyClicks ?? [],
    devices: summary?.devices ?? [],
    browsers: summary?.browsers ?? [],
    operatingSystems: summary?.operatingSystems ?? [],
    referrers: summary?.referrers ?? [],
  };
}
