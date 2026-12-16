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

export async function getUrlAnalyticsSummary(urlId) {
  const objectId = new mongoose.Types.ObjectId(urlId);

  const [summary] = await ClickEvent.aggregate([
    { $match: { urlId: objectId } },
    {
      $facet: {
        total: [{ $count: "count" }],
        dailyClicks: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
              clicks: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: "$_id", clicks: 1 } },
        ],
        devices: [
          { $group: { _id: "$device", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        browsers: [
          { $group: { _id: "$browser", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        referrers: [
          { $group: { _id: "$referrer", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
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
    referrers: summary?.referrers ?? [],
  };
}
