// src/pages/LoginPage.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/chat");
    } catch {
      setError("Credenciales inválidas. Usa el DEMO_TOKEN como contraseña.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>TiendaOnline Soporte</h2>
        <form onSubmit={handleSubmit}>
          <input
            style={styles.input}
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            style={styles.input}
            type="password"
            placeholder="Token (demo-token-12345)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p style={styles.error}>{error}</p>}
          <button style={styles.button} type="submit" disabled={loading}>
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: { display:"flex", justifyContent:"center", alignItems:"center", height:"100vh", background:"#f0f2f5" },
  card:      { background:"white", padding:"2rem", borderRadius:"12px", width:"360px", boxShadow:"0 4px 20px rgba(0,0,0,0.1)" },
  title:     { marginBottom:"1.5rem", textAlign:"center", color:"#1a1a2e" },
  input:     { width:"100%", padding:"0.75rem", marginBottom:"1rem", borderRadius:"8px", border:"1px solid #ddd", boxSizing:"border-box", fontSize:"1rem" },
  button:    { width:"100%", padding:"0.75rem", background:"#4f46e5", color:"white", border:"none", borderRadius:"8px", fontSize:"1rem", cursor:"pointer" },
  error:     { color:"#e53e3e", marginBottom:"1rem", fontSize:"0.9rem" },
};