import { useAuth } from "../../context/AuthContext";
import { Chat } from "../../components/Chat/Chat";
import styles from "./ChatPage.module.css";

export function ChatPage() {
  const { logout } = useAuth();

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>TiendaOnline Soporte</h1>
        <button className={styles.logout} onClick={logout}>
          Cerrar sesión
        </button>
      </header>
      <main className={styles.main}>
        <Chat />
      </main>
    </div>
  );
}