# Streaming con Server-Sent Events (SSE)

## ¿Por qué streaming?

Sin streaming, el usuario espera en silencio hasta que el LLM genera toda la respuesta. Con streaming, las palabras aparecen progresivamente — igual que ChatGPT o Claude.

```
Sin streaming:  [usuario espera 5-10 segundos] → "El análisis de tus datos muestra..."

Con streaming:  "El" → " análisis" → " de" → " tus" → " datos" → " muestra..."
                ↑ cada token aparece en cuanto el LLM lo genera
```

---

## Server-Sent Events (SSE)

SSE es un protocolo estándar HTTP para enviar datos del servidor al cliente en tiempo real, usando `Content-Type: text/event-stream`.

```
Formato de un evento SSE:

data: Hola mundo\n\n
data: Sigo enviando\n\n
data: [DONE]\n\n
```

Cada evento termina con `\n\n`. El cliente los procesa a medida que llegan.

---

## FastAPI: StreamingResponse con LangChain

```python
from fastapi.responses import StreamingResponse
from fastapi import Depends
from pydantic import BaseModel

class ChatInput(BaseModel):
    message: str
    session_id: str = "default"

@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        async for chunk in agente.astream(
            {"messages": [{"role": "user", "content": body.message}]},
            config={"configurable": {"thread_id": body.session_id}},
        ):
            # LangGraph devuelve dicts con los nodos que se ejecutaron
            if "messages" in chunk:
                content = chunk["messages"][-1].content
                if content:
                    # Escapar saltos de línea para que no rompan el protocolo SSE
                    safe = content.replace("\n", "\\n")
                    yield f"data: {safe}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",   # desactivar buffer en nginx/proxies
        },
    )
```

---

## React: consumir el stream con fetch

```jsx
// src/components/ChatStream.jsx
import { useState, useRef, useEffect } from "react";
import { getToken } from "../api/auth";

export function ChatStream({ sessionId = "default" }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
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

    // Añadir mensaje del usuario
    setMessages((prev) => [...prev, { role: "user", content: userContent }]);
    // Añadir mensaje vacío del asistente que iremos llenando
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

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          const chunk = line.slice(6); // quitar "data: "
          if (chunk === "[DONE]") {
            setLoading(false);
            return;
          }

          // Restaurar saltos de línea escapados
          const content = chunk.replace(/\\n/g, "\n");

          // Actualizar el último mensaje (el del asistente)
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = {
              ...last,
              content: last.content + content,
            };
            return updated;
          });
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "error", content: "Error de conexión." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-container">
      <div className="messages">
        {messages.map((msg, i) => (
          <div key={i} className={`message message--${msg.role}`}>
            <p>{msg.content || (loading && i === messages.length - 1 ? "···" : "")}</p>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="chat-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu mensaje..."
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          Enviar
        </button>
      </form>
    </div>
  );
}
```

---

## Cuándo usar streaming vs respuesta normal

| Caso | Recomendación |
|------|--------------|
| Respuestas cortas (< 1 s) | Normal — el streaming añade complejidad innecesaria |
| Respuestas largas (análisis, redacción) | Streaming — mejora mucho la UX |
| N8N workflow (sin UI directa) | Normal — N8N no soporta SSE fácilmente |
| Chat en tiempo real con usuario | Streaming — expectativa estándar en 2026 |
| API consumida por otra API | Normal — el cliente no necesita streaming |

---

## Depuración de streaming

```bash
# Ver el stream crudo desde la terminal
curl -X POST http://localhost:8000/api/chat/stream \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer demo-token" \
  -d '{"message": "Hola, ¿cómo estás?", "session_id": "test"}' \
  --no-buffer

# Verás algo así:
# data: Hola
# data:  estoy
# data:  bien
# data: [DONE]
```

Si no ves chunks sino todo de golpe al final, el servidor está bufferizando. Añade el header `X-Accel-Buffering: no` en la respuesta.
