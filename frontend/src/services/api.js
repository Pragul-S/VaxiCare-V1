import axios from "axios";

function resolveApiBaseUrl() {
  const configured = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? "http://localhost:5000/api" : "")
  )
    .trim()
    .replace(/\/+$/, "");

  if (!configured) {
    return "/api";
  }
  return configured.endsWith("/api") ? configured : `${configured}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

/**
 * Centralized Axios instance configured for VaxiCare Flask REST API.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Attach JWT access token to every outgoing request if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("vaxicare_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid tokens and network errors consistently
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== "/login" && currentPath !== "/register") {
        localStorage.removeItem("vaxicare_token");
        localStorage.removeItem("vaxicare_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.message === "Network Error") {
    return "Cannot connect to server. Please check that the Flask backend is running.";
  }
  return fallback;
}

export default api;
