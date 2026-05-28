import { useState } from "react";
import { getToken } from "../api/auth";

export function Chat() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!message.trim()) return;

    setLoading(true);
    setResponse("");
    setError("");

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ message }),
      });

      if (!res.ok) {
        throw new Error("Error en la respuesta del backend");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.replace("data: ", "");

            if (data === "[DONE]") return;

            setResponse((prev) => prev + data);
          }
        }
      }
    } catch (error) {
      console.error(error);
      setError("No se pudo conectar con el backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2>Chat IA</h2>

      <input
        type="text"
        placeholder="Escribe un mensaje"
        value={message}
        disabled={loading}
        onChange={(e) => setMessage(e.target.value)}
      />

      <button onClick={sendMessage} disabled={loading}>
        {loading ? "Enviando..." : "Enviar"}
      </button>

      {response && <p>{response}</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}