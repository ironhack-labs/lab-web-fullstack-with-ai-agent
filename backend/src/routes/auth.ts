import { Router, Request, Response } from "express";

const router = Router();

router.post("/login", (req: Request, res: Response) => {
  const { password } = req.body;
  if (!password || password !== process.env.DEMO_TOKEN) {
    res.status(401).json({ detail: "Credenciales incorrectas" });
    return;
  }
  res.json({ access_token: process.env.DEMO_TOKEN, token_type: "bearer" });
});

export default router;
