import { getUserUrlsService } from "../services/user.service.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export const getAllUserUrls = wrapAsync(async (req, res) => {
  const urls = await getUserUrlsService(req.user._id);
  res.status(200).json({
    message: "success",
    urls,
  });
});
