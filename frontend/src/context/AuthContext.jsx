import { createContext, useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { login as apiLogin, logout as apiLogout, getToken } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isAuth, setIsAuth] = useState(!!getToken());
  const navigate = useNavigate();

  const login = async (email, password) => {
    await apiLogin(email, password);
    setIsAuth(true);
    navigate("/chat");
  };

  const logout = () => {
    apiLogout();
    setIsAuth(false);
    navigate("/login");
  };

  return (
    <AuthContext.Provider value={{ login, logout, isAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
