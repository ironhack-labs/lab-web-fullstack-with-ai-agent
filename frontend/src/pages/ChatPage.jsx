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
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <header style={styles.header}>
        <span style={{ fontWeight: 600 }}>Agente IA</span>
        <button onClick={handleLogout} style={styles.logoutBtn}>
          Cerrar sesión
        </button>
      </header>
      <div style={{ flex: 1, overflow: "hidden" }}>
        <Chat />
      </div>
    </div>
  );
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0.75rem 1.5rem",
    background: "#1e3a5f",
    color: "#fff",
  },
  logoutBtn: {
    background: "transparent",
    border: "1px solid rgba(255,255,255,0.5)",
    color: "#fff",
    borderRadius: 6,
    padding: "0.3rem 0.8rem",
    cursor: "pointer",
  },
};
