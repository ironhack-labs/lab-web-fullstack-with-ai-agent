import.meta.env.VITE_DEMO_TOKEN
const DEMO_TOKEN = import.meta.env.VITE_DEMO_TOKEN ?? "demo-token-12345";

export const authApi = {
  login: (email, password) => {
    if (password === DEMO_TOKEN) {
      localStorage.setItem("token", password);
      return true;
    }
    throw new Error("Token incorrecto. Usa el token del laboratorio (demo-token-12345).");
  },
  logout: () => {
    localStorage.removeItem("token");
  },
  getToken: () => {
    return localStorage.getItem("token");
  }
};