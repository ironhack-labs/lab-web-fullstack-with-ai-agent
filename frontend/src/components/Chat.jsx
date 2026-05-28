// src/components/Chat.jsx
// ============================================================
// Usa fetch (no axios) para el streaming SSE.
// Axios no soporta ReadableStream — fetch sí.
//
// Flujo del streaming:
// 1. fetch POST /chat/stream con el mensaje
// 2. response.body.getReader() abre el stream
// 3. El bucle lee chunks de bytes y los decodifica
// 4. Cada línea "data: texto" se extrae y acumula en el estado
// 5. [DONE] cierra el stream
// ============================================================

import { useState, useRef, useEffect } from "react";
import { auth } from "../api/auth";

const API_URL = import.meta.env.VITE_API_URL;

export function Chat() {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "¡Hola! Soy el asistente de TiendaOnline. ¿En qué puedo ayudarte?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const sessionId = useRef(`session-${Date.now()}`);
  const bottomRef = useRef(null);

  // Auto-scroll al último mensaje
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput("");
    setError("");
    setLoading(true);

    // Añade el mensaje del usuario inmediatamente
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    // Reserva un slot vacío para la respuesta del asistente
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      const response = await fetch(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth.getToken()}`,
        },
        body: JSON.stringify({
          session_id: sessionId.current,
          mensaje: userMsg,   // ← "mensaje", no "message", para tu API
        }),
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}`);
      }

      // Lee el stream chunk a chunk
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n");

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);   // quita "data: "
          if (data === "[DONE]") break;
          if (data.startsWith("[ERROR]")) {
            setError(data.replace("[ERROR] ", ""));
            break;
          }
          // Restaura los saltos de línea escapados en el backend
          const chunk = data.replace(/\\n/g, "\n");
          // Acumula el chunk en el último mensaje (el del asistente)
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "assistant",
              content: updated[updated.length - 1].content + chunk,
            };
            return updated;
          });
        }
      }
    } catch (err) {
      setError("No se pudo conectar con el servidor. ¿Está el backend corriendo?");
      // Elimina el slot vacío del asistente si hubo error
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span>🛒 Asistente TiendaOnline</span>
      </div>
      <div style={styles.messages}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            ...styles.bubble,
            alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
            background: msg.role === "user" ? "#4f46e5" : "#f1f1f1",
            color: msg.role === "user" ? "white" : "#1a1a2e",
          }}>
            {msg.content || (loading && i === messages.length - 1 ? "▌" : "")}
          </div>
        ))}
        {error && <div style={styles.error}>⚠️ {error}</div>}
        <div ref={bottomRef} />
      </div>
      <div style={styles.inputArea}>
        <input
          style={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={loading ? "Esperando respuesta..." : "Escribe un mensaje..."}
          disabled={loading}
        />
        <button style={styles.button} onClick={sendMessage} disabled={loading}>
          {loading ? "..." : "→"}
        </button>
      </div>
    </div>
  );
}

const styles = {
  container:  { display:"flex", flexDirection:"column", height:"100vh", maxWidth:"720px", margin:"0 auto", fontFamily:"system-ui" },
  header:     { padding:"1rem 1.5rem", background:"#4f46e5", color:"white", fontSize:"1.1rem", fontWeight:"600" },
  messages:   { flex:1, overflowY:"auto", padding:"1rem", display:"flex", flexDirection:"column", gap:"0.75rem" },
  bubble:     { maxWidth:"70%", padding:"0.75rem 1rem", borderRadius:"12px", lineHeight:"1.5", whiteSpace:"pre-wrap", wordBreak:"break-word" },
  inputArea:  { display:"flex", padding:"1rem", gap:"0.5rem", borderTop:"1px solid #eee" },
  input:      { flex:1, padding:"0.75rem", borderRadius:"8px", border:"1px solid #ddd", fontSize:"1rem" },
  button:     { padding:"0.75rem 1.25rem", background:"#4f46e5", color:"white", border:"none", borderRadius:"8px", fontSize:"1.1rem", cursor:"pointer" },
  error:      { color:"#e53e3e", background:"#fff5f5", padding:"0.75rem", borderRadius:"8px", fontSize:"0.9rem" },
};