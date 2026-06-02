# JWT en React

## El flujo completo

```
1. Usuario rellena formulario → email + password
2. React → POST /auth/login { email, password }
3. FastAPI valida y devuelve { access_token, token_type }
4. React guarda el token en localStorage
5. Cada petición posterior incluye: Authorization: Bearer <token>
6. FastAPI valida el token en cada ruta protegida
7. Al hacer logout: borrar el token del localStorage
```

---

## Login: fetch al backend

```javascript
// src/api/auth.js

export async function login(email, password) {
  const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Credenciales incorrectas");
  }

  const data = await res.json();
  localStorage.setItem("token", data.access_token);
  return data;
}

export function logout() {
  localStorage.removeItem("token");
}

export function getToken() {
  return localStorage.getItem("token");
}
```

---

## Axios con interceptors

Los interceptors añaden el token automáticamente a todas las peticiones y gestionan los 401 de forma centralizada.

```javascript
// src/api/client.js
import axios from "axios";
import { getToken, logout } from "./auth";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

// Añadir token a cada petición
client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Gestionar 401 globalmente
client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      logout();
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default client;
```

Uso en cualquier componente:
```javascript
import client from "../api/client";

const res = await client.post("/api/chat", { message: "Hola" });
// El token se añade automáticamente
```

---

## Context de autenticación

```jsx
// src/context/AuthContext.jsx
import { createContext, useContext, useState } from "react";
import { login as apiLogin, logout as apiLogout, getToken } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getToken());

  const login = async (email, password) => {
    await apiLogin(email, password);
    setToken(getToken());
  };

  const logout = () => {
    apiLogout();
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ token, login, logout, isAuth: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

Envuelve la app en `main.jsx`:
```jsx
<AuthProvider>
  <App />
</AuthProvider>
```

---

## Ruta protegida con React Router

```jsx
// src/components/ProtectedRoute.jsx
import { Navigate } from "react-router-dom";
import { getToken } from "../api/auth";

export function ProtectedRoute({ children }) {
  if (!getToken()) {
    return <Navigate to="/login" replace />;
  }
  return children;
}
```

```jsx
// App.jsx
import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <ChatPage />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Navigate to="/chat" />} />
    </Routes>
  );
}
```

---

## Página de login

```jsx
// src/pages/LoginPage.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/chat");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>Iniciar sesión</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        required
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Contraseña"
        required
      />
      <button type="submit" disabled={loading}>
        {loading ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
```

---

## ¿Dónde guardar el token: localStorage vs cookies?

| | localStorage | Cookie httpOnly |
|--|-------------|-----------------|
| Acceso desde JS | ✅ Sí | ❌ No (httpOnly) |
| Vulnerable a XSS | ⚠️ Sí | ✅ No |
| Vulnerable a CSRF | ✅ No | ⚠️ Sí (mitigable) |
| Complejidad | Simple | Requiere configuración del backend |

**Para el proyecto del bootcamp**: localStorage es suficiente y más simple. En producción real, cookies httpOnly son más seguras.
