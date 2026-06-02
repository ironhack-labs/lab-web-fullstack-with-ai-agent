import { Router, Request, Response } from "express";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { agente } from "../agente";

const router = Router();

interface ChatBody {
  message: string;
  session_id?: string;
}

router.post("/", async (req: Request<{}, {}, ChatBody>, res: Response) => {
  const { message, session_id = "default" } = req.body;
  if (!message) {
    res.status(400).json({ error: "Se requiere message" });
    return;
  }
  try {
    const config = { configurable: { thread_id: session_id } };
    const result = await agente.invoke(
      { messages: [new HumanMessage(message)] },
      config
    );
    res.json({ response: result.messages.at(-1)?.content ?? "" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

router.post("/stream", async (req: Request<{}, {}, ChatBody>, res: Response) => {
  const { message, session_id = "default" } = req.body;
  if (!message) {
    res.status(400).json({ error: "Se requiere message" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const config = { configurable: { thread_id: session_id } };
    const stream = await agente.stream(
      { messages: [new HumanMessage(message)] },
      config
    );

    for await (const chunk of stream) {
      for (const nodeOutput of Object.values(chunk)) {
        const msgs = (nodeOutput as any)?.messages;
        if (!msgs?.length) continue;
        const last = msgs[msgs.length - 1];
        if (!(last instanceof AIMessage)) continue;
        if (!last.content || typeof last.content !== "string") continue;
        if (!last.content.trim() || last.tool_calls?.length) continue;
        const cleaned = last.content.replace(/^\{[^{}]*\}\s*/g, "").trimStart();
        if (!cleaned) continue;
        res.write(`data: ${cleaned.replace(/\n/g, "\\n")}\n\n`);
      }
    }
  } catch (err) {
    console.error(err);
  }

  res.write("data: [DONE]\n\n");
  res.end();
});

export default router;
