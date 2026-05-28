const DEMO_TOKEN = "demo-token-12345";

export function login(email, password) {
  if (password !== DEMO_TOKEN) {
    throw new Error("Token inválido");
  }

  localStorage.setItem("token", DEMO_TOKEN);
}

export function logout() {
  localStorage.removeItem("token");
}

export function getToken() {
  return localStorage.getItem("token");
}
