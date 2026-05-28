// src/context/AuthContext.jsx
// ============================================================
// Context de React que expone el estado de auth a toda la app.
//
// Por qué Context y no props:
// LoginPage, ChatPage y ProtectedRoute necesitan saber si hay sesión.
// Pasarlo como prop por cada nivel sería prop drilling.
// Context lo pone disponible para cualquier componente del árbol.
// ============================================================

import { createContext, useContext, useState } from "react";
import { auth } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isAuth, setIsAuth] = useState(auth.isAuthenticated());

  async function login(email, password) {
    await auth.login(email, password);
    setIsAuth(true);
  }

  function logout() {
    auth.logout();
    setIsAuth(false);
  }

  return (
    <AuthContext.Provider value={{ isAuth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook personalizado: useAuth() en vez de useContext(AuthContext) en cada componente
export function useAuth() {
  return useContext(AuthContext);
}