import { Request, Response, NextFunction } from "express";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ detail: "No autorizado" });
    return;
  }
  const token = auth.slice(7);
  if (token !== process.env.DEMO_TOKEN) {
    res.status(401).json({ detail: "Token inválido" });
    return;
  }
  next();
}
