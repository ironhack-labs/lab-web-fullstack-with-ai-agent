// src/api/client.js
// ============================================================
// Cliente HTTP centralizado.
// Todos los componentes usan ESTE cliente, nunca axios directamente.
//
// Interceptor de REQUEST: añade el token automáticamente.
// Interceptor de RESPONSE: redirige a /login si el token expiró (401).
//
// Ventaja: si mañana cambias el token por JWT, solo tocas este archivo.
// ============================================================

import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// Antes de cada petición: inyecta el Bearer token si existe
client.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Después de cada respuesta: si el servidor dice 401, logout
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default client;