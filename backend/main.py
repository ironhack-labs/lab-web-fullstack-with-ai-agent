from __future__ import annotations

import json
import os
from typing import Any, AsyncGenerator

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage
from pydantic import BaseModel, Field

from agent.agente import agente, limpiar_memoria


load_dotenv()

app = FastAPI(title="Fullstack AI Agent", version="1.0.0")

ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEMO_TOKEN = os.getenv("DEMO_TOKEN", "demo-token-12345")
security = HTTPBearer()


def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)):
    if creds.credentials != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Token invalido")
    return {"user": "demo"}


class ChatInput(BaseModel):
    message: str = Field(min_length=1, examples=["Cual es la politica de devoluciones?"])
    session_id: str = Field(default="default", examples=["sesion-001"])


class AuthInput(BaseModel):
    email: str = Field(min_length=1, examples=["user@example.com"])
    password: str = Field(min_length=1, examples=["demo-token-12345"])


def _config(session_id: str) -> dict[str, Any]:
    return {"configurable": {"thread_id": session_id}}


def _serializar_mensaje(message: BaseMessage) -> dict[str, Any]:
    role = "assistant"
    if isinstance(message, HumanMessage):
        role = "user"
    elif isinstance(message, ToolMessage):
        role = "tool"
    elif isinstance(message, AIMessage):
        role = "assistant"
    return {
        "role": role,
        "content": message.content,
        "type": message.type,
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/auth/login")
def auth_login(body: AuthInput) -> dict[str, str]:
    if body.password != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Credenciales invalidas")
    return {"token": DEMO_TOKEN, "user": body.email}


@app.get("/auth/me")
def auth_me(user=Depends(get_current_user)) -> dict[str, str]:
    return {"user": user["user"]}


@app.post("/api/chat")
def chat(body: ChatInput, user=Depends(get_current_user)) -> dict[str, str]:
    resultado = agente.invoke(
        {"mensajes": [HumanMessage(content=body.message)]},
        config=_config(body.session_id),
    )
    respuesta = resultado["mensajes"][-1].content
    return {"respuesta": respuesta}


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar() -> AsyncGenerator[str, None]:
        async for chunk in agente.astream(
            {"mensajes": [HumanMessage(content=body.message)]},
            config=_config(body.session_id),
        ):
            if "messages" in chunk:
                content = chunk["messages"][-1].content
                if content:
                    safe = content.replace("\n", "\\n")
                    yield f"data: {safe}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/chat/{session_id}/historial")
def historial(session_id: str, user=Depends(get_current_user)) -> dict[str, list[dict[str, Any]]]:
    estado = agente.get_state(_config(session_id))
    mensajes = estado.values.get("mensajes", []) if estado.values else []
    return {"mensajes": [_serializar_mensaje(m) for m in mensajes]}


@app.delete("/api/chat/{session_id}")
def limpiar_sesion(session_id: str, user=Depends(get_current_user)) -> dict[str, str]:
    deleted = limpiar_memoria(session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Sesion no encontrada o no se pudo limpiar.")
    return {"mensaje": f"Sesion {session_id} cerrada"}
