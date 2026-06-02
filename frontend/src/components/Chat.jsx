import { useState, useRef, useEffect } from "react";
import { getToken } from "../api/auth";
import Markdown from "react-markdown";
import styles from "./Chat.module.css";

export function Chat({ sessionId = "default" }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userContent = input;
    setInput("");
    setLoading(true);
    setError("");

    setMessages((prev) => [...prev, { role: "user", content: userContent }]);
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/api/chat/stream`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ message: userContent, session_id: sessionId }),
        }
      );

      if (!res.ok) throw new Error(`Error ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          const chunk = line.slice(6);
          if (chunk === "[DONE]") {
            setLoading(false);
            return;
          }
          const content = chunk.replace(/\\n/g, "\n");
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = { ...last, content: last.content + content };
            return updated;
          });
        }
      }
    } catch {
      setError("No se pudo conectar con el agente. Inténtalo de nuevo.");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.messages}>
        {messages.length === 0 && (
          <p className={styles.empty}>¿En qué puedo ayudarte?</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={msg.role === "user" ? styles.user : styles.assistant}>
            <span className={styles.label}>{msg.role === "user" ? "Tú" : "Asistente"}</span>
            <Markdown>{msg.content || (loading && i === messages.length - 1 ? "···" : "")}</Markdown>
          </div>
        ))}
        {error && <p className={styles.error}>{error}</p>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={sendMessage} className={styles.form}>
        <input
          className={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu mensaje..."
          disabled={loading}
          autoFocus
        />
        <button className={styles.button} type="submit" disabled={loading || !input.trim()}>
          {loading ? "..." : "Enviar"}
        </button>
      </form>
    </div>
  );
}
