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

function buildBreakdownFacet(field, limit = null) {
  const stages = [
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ];
  if (limit) {
    stages.push({ $limit: limit });
  }
  stages.push({ $project: { _id: 0, name: "$_id", count: 1 } });
  return stages;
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
        devices: buildBreakdownFacet("device"),
        browsers: buildBreakdownFacet("browser"),
        operatingSystems: buildBreakdownFacet("os"),
        referrers: buildBreakdownFacet("referrer", 10),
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
