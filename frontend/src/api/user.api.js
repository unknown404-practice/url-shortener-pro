import axiosInstance from "./axiosInstance";

export async function loginUser({ email, password }) {
  const { data } = await axiosInstance.post("/api/auth/login", { email, password });
  return data.user;
}

export async function registerUser({ name, email, password }) {
  const { data } = await axiosInstance.post("/api/auth/register", { name, email, password });
  return data.user;
}

export async function logoutUser() {
  const { data } = await axiosInstance.post("/api/auth/logout");
  return data;
}

export async function getCurrentUser() {
  const { data } = await axiosInstance.get("/api/auth/me");
  return data.user;
}

export async function getAllUserUrls() {
  const { data } = await axiosInstance.get("/api/user/urls");
  return data.urls || [];
}
