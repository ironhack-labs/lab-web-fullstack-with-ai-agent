import { useAuth } from "../context/AuthContext";
import { Chat } from "../components/Chat";

export function ChatPage() {
  const { logout } = useAuth();

  return (
    <div className="chat-page">
      <header>
        <h1>Chat con IA</h1>
        <button onClick={logout}>Cerrar sesión</button>
      </header>
      <Chat />
    </div>
  );
}
