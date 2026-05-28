import { useState } from "react";
import * as auth from "../api/auth";
import { AuthContext } from "./AuthContextObject";

export function AuthProvider({ children }) {
  const [isAuth, setIsAuth] = useState(!!auth.getToken());

  const handleLogin = (email, password) => {
    auth.login(email, password);
    setIsAuth(true);
  };

  const handleLogout = () => {
    auth.logout();
    setIsAuth(false);
  };

  return (
    <AuthContext.Provider value={{ isAuth, login: handleLogin, logout: handleLogout }}>
      {children}
    </AuthContext.Provider>
  );
}