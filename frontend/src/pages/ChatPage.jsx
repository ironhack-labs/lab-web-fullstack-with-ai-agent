import { Chat } from "../components/Chat";
import { useAuth } from "../context/AuthContext";

export function ChatPage() {
  const { logout } = useAuth();

  return (
    <div style={{ fontFamily: "sans-serif", padding: "20px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>
        <h2>Agente IA - Centro de Soporte</h2>
        <button onClick={logout} style={{ padding: "8px 16px", background: "#dc3545", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>Cerrar Sesión</button>
      </header>
      <main>
        <Chat />
      </main>
    </div>
  );
}