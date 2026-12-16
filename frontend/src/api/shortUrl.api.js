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

export async function updateShortUrl(id, payload) {
  const { data } = await axiosInstance.patch(`/api/urls/${id}`, payload);
  return data.url;
}

export async function deleteShortUrl(id) {
  const { data } = await axiosInstance.delete(`/api/urls/${id}`);
  return data;
}

export async function getUrlAnalytics(id, tz) {
  const { data } = await axiosInstance.get(`/api/urls/${id}/analytics`, {
    params: tz ? { tz } : undefined,
  });
  return data;
}
