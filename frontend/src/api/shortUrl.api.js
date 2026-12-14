import axiosInstance from "./axiosInstance";

export async function createShortUrl({ url, slug, expiresAt }) {
  const payload = { url };
  if (slug && slug.trim()) {
    payload.slug = slug.trim();
  }
  if (expiresAt) {
    payload.expiresAt = expiresAt;
  }
  const { data } = await axiosInstance.post("/api/create", payload);
  return data;
}
