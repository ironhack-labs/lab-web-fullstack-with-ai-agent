import { createContext, useContext, useState } from "react";
import { authApi } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isAuth, setIsAuth] = useState(!!authApi.getToken());

  const login = (email, password) => {
    try {
      const success = authApi.login(email, password);
      if (success) setIsAuth(true);
      return true;
    } catch (error) {
      setIsAuth(false);
      throw error;
    }
  };

  const logout = () => {
    authApi.logout();
    setIsAuth(false);
  };

  return (
    <AuthContext.Provider value={{ isAuth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);