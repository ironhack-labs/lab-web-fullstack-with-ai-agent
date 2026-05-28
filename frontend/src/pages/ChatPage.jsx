// src/pages/ChatPage.jsx
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Chat } from "../components/Chat";

export function ChatPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <div style={{ position:"fixed", top:"1rem", right:"1rem", zIndex:10 }}>
        <button
          onClick={handleLogout}
          style={{ padding:"0.5rem 1rem", background:"#e53e3e", color:"white", border:"none", borderRadius:"8px", cursor:"pointer" }}
        >
          Cerrar sesión
        </button>
      </div>
      <Chat />
    </div>
  );
}