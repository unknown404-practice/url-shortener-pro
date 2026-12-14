import { getAllUserUrls as getAllUserUrlsDao } from "../dao/user.dao.js";

export async function getUserUrlsService(userId) {
  return getAllUserUrlsDao(userId);
}
