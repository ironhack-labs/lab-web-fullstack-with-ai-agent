const TOKEN_KEY = "auth_token";

export function login(email, password) {
  return fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).then((res) => {
    if (!res.ok) throw new Error("Credenciales invalidas");
    return res.json();
  }).then((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    return data;
  });
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
