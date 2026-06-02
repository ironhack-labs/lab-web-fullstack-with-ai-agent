import express from "express";
import chatRouter from "./routes/chat";
import authRouter from "./routes/auth";
import apiChatRouter from "./routes/apiChat";
import { requireAuth } from "./middleware/auth";

const app = express();

app.use((req, res, next) => {
  const allowed = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173").split(",");
  const origin = req.headers.origin;
  if (origin && allowed.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  if (req.method === "OPTIONS") { res.sendStatus(204); return; }
  next();
});

app.use(express.json());
app.use("/chat", chatRouter);
app.use("/auth", authRouter);
app.use("/api/chat", requireAuth, apiChatRouter);

export default app;
