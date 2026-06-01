import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./LoginPage.css";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
      navigate("/chat");
    } catch (err) {
      setError(err.message || "Error al iniciar sesion");
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Asistente de Soporte</h1>
        <p className="login-subtitle">Inicia sesion para acceder al chat</p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label>Contrasena</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="demo-token-12345"
              required
            />
          </div>
          {error && <div className="login-error">{error}</div>}
          <button type="submit">Iniciar sesion</button>
        </form>
      </div>
    </div>
  );
}
