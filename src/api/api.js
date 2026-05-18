import axios from "axios";
import { getToken, logout } from "./auth";

const createApi = (baseURL) => {
  const api = axios.create({
    baseURL,
    timeout: 60000,
    headers: {
      Accept: "application/json",
    },
  });

  api.interceptors.request.use(
    (config) => {
      const token = getToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Ne pas forcer JSON pour FormData
      if (!(config.data instanceof FormData)) {
        config.headers["Content-Type"] = "application/json";
      }

      return config;
    },
    (error) => Promise.reject(error)
  );

  api.interceptors.response.use(
    (res) => res,
    (error) => {
      const status = error?.response?.status;

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Erreur serveur ou service indisponible";

      if (status === 401) {
        logout();
      }

      return Promise.reject({
        ...error,
        userMessage: message,
      });
    }
  );

  return api;
};

const BASE_URL = "http://localhost";

export const userApi = createApi(`${BASE_URL}:8081/api`);
export const sujetApi = createApi(`${BASE_URL}:8082/api`);
export const encadrementApi = createApi(`${BASE_URL}:8083/api`);
export const livrableApi = createApi(`${BASE_URL}:8084/api`);
export const suiviApi = createApi(`${BASE_URL}:8085/api`);
export const soutenanceApi = createApi(`${BASE_URL}:8086/api`);