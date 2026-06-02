import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Chat } from "../components/Chat";

export function ChatPage() {
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID());

  function handleNewChat() {
    setSessionId(crypto.randomUUID());
  }
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 1rem", height: "60px", borderBottom: "1px solid #e2e8f0" }}>
        <h2 style={{ margin: 0 }}>Asistente IA</h2>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handleNewChat}>Nueva conversación</button>
          <button onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </header>
      <Chat key={sessionId} sessionId={sessionId} />
    </div>
  );
}
