import axios from "axios";

export const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000")
  .trim()
  .replace(/\/+$/, "");

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Could not reach the shortening core. Try again.";

    const normalizedError = new Error(message);
    normalizedError.status = error?.response?.status;
    normalizedError.data = error?.response?.data;
    return Promise.reject(normalizedError);
  }
);

export default axiosInstance;
