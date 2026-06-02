import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      login(email, password);
      navigate("/chat");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", fontFamily: "sans-serif" }}>
      <form onSubmit={handleSubmit} style={{ border: "1px solid #ccc", padding: "30px", borderRadius: "8px", width: "300px", boxShadow: "0 4px 6px rgba(0,0,0,0.1)" }}>
        <h2>Iniciar Sesión</h2>
        {error && <p style={{ color: "red", fontSize: "14px" }}>{error}</p>}
        <div style={{ marginBottom: "15px" }}>
          <label style={{ display: "block", marginBottom: "5px" }}>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ width: "100%", padding: "8px", boxSizing: "border-box" }} />
        </div>
        <div style={{ marginBottom: "20px" }}>
          <label style={{ display: "block", marginBottom: "5px" }}>Contraseña (Token)</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="demo-token-12345" required style={{ width: "100%", padding: "8px", boxSizing: "border-box" }} />
        </div>
        <button type="submit" style={{ width: "100%", padding: "10px", background: "#007bff", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>Entrar</button>
      </form>
    </div>
  );
}