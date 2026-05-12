import axios from "axios";
import { getToken } from "./auth";

const createApi = (baseURL) => {
  const api = axios.create({
    baseURL,
    timeout: 10000,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });

  api.interceptors.request.use(
    (config) => {
      const token = getToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      console.log("API REQUEST:", config.method?.toUpperCase(), config.baseURL + config.url);
      console.log("TOKEN:", token ? "OK" : "ABSENT");

      return config;
    },
    (error) => Promise.reject(error)
  );

  api.interceptors.response.use(
    (res) => res,
    (error) => {
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Erreur serveur ou service indisponible";

      console.error("API ERROR:", {
        status: error?.response?.status,
        url: error?.config?.baseURL + error?.config?.url,
        method: error?.config?.method,
        message,
        data: error?.response?.data,
      });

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