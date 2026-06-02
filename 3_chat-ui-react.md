# Interfaz de Chat en React

## Estructura del componente

Un chat tiene tres partes:
1. **Lista de mensajes** — el historial visible, con burbujas diferenciadas
2. **Campo de entrada** — donde el usuario escribe y envía
3. **Lógica** — envía al API, gestiona estados de carga y error

---

## Componente Chat completo

```jsx
// src/components/Chat.jsx
import { useState, useRef, useEffect } from "react";
import client from "../api/client";

export function Chat({ sessionId = "default" }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  // Auto-scroll al último mensaje
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const res = await client.post("/api/chat", {
        message: userMessage.content,
        session_id: sessionId,
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.data.response },
      ]);
    } catch (err) {
      setError("No se pudo conectar con el agente. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-container">
      <div className="messages">
        {messages.length === 0 && (
          <p className="empty-state">
            ¡Hola! ¿En qué puedo ayudarte hoy?
          </p>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`message message--${msg.role}`}>
            <span className="message__label">
              {msg.role === "user" ? "Tú" : "Asistente"}
            </span>
            <p className="message__content">{msg.content}</p>
          </div>
        ))}

        {loading && (
          <div className="message message--assistant message--typing">
            <span>···</span>
          </div>
        )}

        {error && <p className="chat-error">{error}</p>}

        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="chat-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu mensaje..."
          disabled={loading}
          autoFocus
        />
        <button type="submit" disabled={loading || !input.trim()}>
          {loading ? "..." : "Enviar"}
        </button>
      </form>
    </div>
  );
}
```

---

## Estilos básicos (CSS)

```css
/* src/components/Chat.css */
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  max-width: 800px;
  margin: 0 auto;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.empty-state {
  text-align: center;
  color: #888;
  margin-top: 2rem;
}

.message {
  max-width: 75%;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  line-height: 1.5;
}

.message--user {
  align-self: flex-end;
  background: #2563eb;
  color: white;
}

.message--assistant {
  align-self: flex-start;
  background: #f1f5f9;
  color: #1e293b;
}

.message--typing {
  font-size: 1.5rem;
  letter-spacing: 4px;
}

.message__label {
  font-size: 0.7rem;
  opacity: 0.6;
  display: block;
  margin-bottom: 0.25rem;
}

.chat-error {
  color: #dc2626;
  text-align: center;
  font-size: 0.875rem;
}

.chat-input {
  display: flex;
  gap: 0.5rem;
  padding: 1rem;
  border-top: 1px solid #e2e8f0;
}

.chat-input input {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 1rem;
}

.chat-input button {
  padding: 0.75rem 1.5rem;
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 1rem;
}

.chat-input button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

---

## Endpoint FastAPI correspondiente

```python
from pydantic import BaseModel
from fastapi import Depends

class ChatInput(BaseModel):
    message: str
    session_id: str = "default"

@app.post("/api/chat")
async def chat(body: ChatInput, user=Depends(get_current_user)):
    result = await agente.ainvoke(
        {"messages": [{"role": "user", "content": body.message}]},
        config={"configurable": {"thread_id": body.session_id}},
    )
    return {"response": result["messages"][-1].content}
```

---

## Estados a gestionar

| Estado | Cuándo | Cómo |
|--------|--------|------|
| Loading | Mientras espera respuesta | Desactivar input + mostrar "···" |
| Error de red | Si fetch lanza excepción | Mensaje de error visible, no pantalla en blanco |
| Error 401 | Token expirado | El interceptor de axios redirige a /login automáticamente |
| Vacío | Primera apertura | Mensaje de bienvenida en lugar de lista vacía |
| Respuesta muy larga | Siempre posible | `overflow-y: auto` en el contenedor de mensajes |

---

## Usar el componente en una página

```jsx
// src/pages/ChatPage.jsx
import { useAuth } from "../context/AuthContext";
import { Chat } from "../components/Chat";
import { useNavigate } from "react-router-dom";

export function ChatPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", padding: "1rem" }}>
        <h1>Asistente IA</h1>
        <button onClick={handleLogout}>Cerrar sesión</button>
      </header>
      <Chat sessionId="mi-sesion-unica" />
    </div>
  );
}
```
