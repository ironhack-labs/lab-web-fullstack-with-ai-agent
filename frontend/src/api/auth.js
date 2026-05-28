// src/api/auth.js
// ============================================================
// Capa de abstracción para autenticación.
// Los componentes llaman a login/logout/getToken,
// no saben nada de localStorage ni de la URL del endpoint.
// ============================================================

import client from "./client";

export const auth = {
  async login(email, password) {
    // Llama a POST /auth/login de tu FastAPI
    const { data } = await client.post("/auth/login", { email, password });
    // Guarda el token para que el interceptor lo use en las siguientes peticiones
    localStorage.setItem("token", data.access_token);
    return data;
  },

  logout() {
    localStorage.removeItem("token");
  },

  getToken() {
    return localStorage.getItem("token");
  },

  isAuthenticated() {
    return !!localStorage.getItem("token");
  },
};