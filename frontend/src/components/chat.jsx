import { useState, useEffect, useRef } from "react";
import { authApi } from "../api/auth";

export function Chat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessionId, setSessionId] = useState("");
  const [sessions, setSessions] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("chat_sessions");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          const lastSession = parsed[parsed.length - 1].id;
          setSessionId(lastSession);
          cargarHistorial(lastSession);
          return;
        }
      }
    } catch (e) {
      console.error("Error al leer sesiones antiguas, limpiando...", e);
      localStorage.removeItem("chat_sessions");
    }
    generarNuevaSesion();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const cargarHistorial = async (id) => {
    if (!id) return;
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/chat/history/${id}`, {
        headers: {
          "Authorization": `Bearer ${authApi.getToken()}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setMessages(data.historial || []);
      } else {
        throw new Error("No se pudo sincronizar el historial del servidor.");
      }
    } catch (err) {
      console.error(err);
      setMessages([{ sender: "bot", text: "¡Hola! Soy tu asistente de soporte inteligente. ¿En qué te puedo ayudar hoy?" }]);
    } finally {
      setLoading(false);
    }
  };

  const generarNuevaSesion = () => {
    try {
      const nuevoId = `session_${Date.now()}`;
      const saved = localStorage.getItem("chat_sessions");
      let listaPrev = [];
      
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          listaPrev = parsed;
        }
      }

      const nueva = { id: nuevoId, name: `Conversación ${listaPrev.length + 1}` };
      const listaActualizada = [...listaPrev, nueva];
      
      setSessions(listaActualizada);
      localStorage.setItem("chat_sessions", JSON.stringify(listaActualizada));
      setSessionId(nuevoId);
      setMessages([
        { sender: "bot", text: "¡Conversación inicializada! ¿Qué duda tienes sobre tus pedidos, políticas o reembolsos?" }
      ]);
      setError(null);
    } catch (e) {
      console.error("Error al generar sesión:", e);
    }
  };

  const handleSessionChange = (id) => {
    if (!id) return;
    setSessionId(id);
    cargarHistorial(id);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setError(null);
    setLoading(true);

    setMessages((prev) => [...prev, { sender: "user", text: userMessage }]);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authApi.getToken()}`
        },
        body: JSON.stringify({ 
          message: userMessage, 
          session_id: sessionId 
        })
      });

      if (!response.ok) {
        if (response.status === 401) throw new Error("Sesión expirada. Por favor, recarga la página.");
        throw new Error(`Error del servidor (Código ${response.status})`);
      }

      if (!response.body) {
        throw new Error("No se recibió un canal de datos válido.");
      }

      setMessages((prev) => [...prev, { sender: "bot", text: "" }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let acumuladoBot = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lineas = chunk.split("\n");

        for (const linea of lineas) {
          if (linea.startsWith("data: ")) {
            const data = linea.slice(6);
            if (data.trim() === "[DONE]") break;
            
            const textoLimpio = data.replace(/\\n/g, "\n");
            acumuladoBot += textoLimpio;

            setMessages((prev) => {
              const copia = [...prev];
              if (copia.length > 0 && copia[copia.length - 1].sender === "bot") {
                copia[copia.length - 1] = { sender: "bot", text: acumuladoBot };
              }
              return copia;
            });
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError("No se pudo conectar con el agente de IA. Vuelve a intentarlo más tarde.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "750px", margin: "30px auto", fontFamily: "system-ui, -apple-system, sans-serif", padding: "0 20px" }}>
      
      {/* BARRA SUPERIOR REDISEÑADA */}
      <div style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        marginBottom: "20px",
        backgroundColor: "#f8f9fa",
        padding: "12px 20px",
        borderRadius: "12px",
        border: "1px solid #e9ecef",
        boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <label style={{ fontSize: "14px", fontWeight: "600", color: "#495057" }}>Historial:</label>
          <select 
            value={sessionId} 
            onChange={(e) => handleSessionChange(e.target.value)}
            disabled={loading}
            style={{ 
              padding: "8px 32px 8px 12px", 
              borderRadius: "8px", 
              border: "1px solid #ced4da", 
              outline: "none", 
              fontSize: "14px", 
              color: "#212529",
              backgroundColor: "#fff", 
              cursor: "pointer",
              fontWeight: "500",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              transition: "border-color 0.2s",
              appearance: "none",
              backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23495057' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 10px center",
              backgroundSize: "16px"
            }}
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        
        <button 
          onClick={generarNuevaSesion} 
          disabled={loading}
          style={{ 
            padding: "9px 16px", 
            background: loading ? "#adb5bd" : "#2f9e44", 
            color: "#fff", 
            border: "none", 
            borderRadius: "8px", 
            cursor: loading ? "not-allowed" : "pointer", 
            fontSize: "14px", 
            fontWeight: "600",
            boxShadow: "0 2px 4px rgba(47,158,68,0.15)",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            transition: "background-color 0.2s"
          }}
        >
          <span>➕</span> Nueva charla
        </button>
      </div>

      {/* VENTANA DEL CHAT */}
      <div style={{ height: "480px", overflowY: "auto", border: "1px solid #dee2e6", padding: "20px", borderRadius: "12px", background: "#ffffff", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)" }}>
        {messages.map((m, idx) => (
          <div key={idx} style={{ textAlign: m.sender === "user" ? "right" : "left", margin: "16px 0" }}>
            <div style={{ fontSize: "11px", color: "#868e96", fontWeight: "600", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {m.sender === "user" ? "Tú" : "Asistente de Soporte"}
            </div>
            <span style={{
              display: "inline-block",
              padding: "12px 18px",
              borderRadius: m.sender === "user" ? "18px 18px 2px 18px" : "18px 18px 18px 2px",
              maxWidth: "75%",
              textAlign: "left",
              whiteSpace: "pre-wrap",
              fontSize: "15px",
              lineHeight: "1.5",
              background: m.sender === "user" ? "#1c7ed6" : "#f1f3f5",
              color: m.sender === "user" ? "#ffffff" : "#212529",
              boxShadow: m.sender === "user" ? "0 2px 4px rgba(28,126,214,0.15)" : "0 1px 2px rgba(0,0,0,0.05)"
            }}>
              {m.text}
            </span>
          </div>
        ))}

        {loading && messages[messages.length - 1]?.sender === "user" && (
          <div style={{ textAlign: "left", margin: "16px 0" }}>
            <div style={{ fontSize: "11px", color: "#868e96", fontWeight: "600", marginBottom: "4px", textTransform: "uppercase" }}>Asistente de Soporte</div>
            <span style={{ display: "inline-block", padding: "12px 18px", borderRadius: "18px 18px 18px 2px", background: "#f1f3f5", color: "#495057", fontStyle: "italic", fontSize: "15px" }}>
              Escribiendo respuesta...
            </span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div style={{ color: "#c92a2a", backgroundColor: "#fff5f5", border: "1px solid #ffc9c9", padding: "12px 16px", borderRadius: "8px", marginTop: "15px", fontSize: "14px", fontWeight: "600", textAlign: "center" }}>
          ⚠️ {error}
        </div>
      )}

      {/* ÁREA DE ENVÍO DE TEXTO */}
      <form onSubmit={handleSend} style={{ display: "flex", marginTop: "15px", gap: "10px" }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={loading ? "Espera un momento..." : "Escribe tu consulta aquí..."}
          disabled={loading}
          style={{ 
            flexGrow: 1, 
            padding: "14px 16px", 
            border: "1px solid #ced4da", 
            borderRadius: "10px", 
            fontSize: "15px", 
            outline: "none",
            boxShadow: "inset 0 1px 2px rgba(0,0,0,0.02)",
            transition: "border-color 0.2s"
          }}
        />
        <button 
          type="submit" 
          disabled={loading || !input.trim()} 
          style={{ 
            padding: "14px 28px", 
            background: loading ? "#adb5bd" : "#1c7ed6", 
            color: "#fff", 
            border: "none", 
            borderRadius: "10px", 
            cursor: input.trim() && !loading ? "pointer" : "not-allowed", 
            fontSize: "15px", 
            fontWeight: "600",
            boxShadow: "0 2px 4px rgba(28,126,214,0.15)",
            transition: "background-color 0.2s"
          }}
        >
          Enviar
        </button>
      </form>
    </div>
  );
}