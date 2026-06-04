"""
main.py — API FastAPI para el asistente de soporte.
Arrancar con: uvicorn main:app --reload
"""

import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from langchain_core.messages import HumanMessage, AIMessage
from dotenv import load_dotenv

load_dotenv()

from agente import agente

app = FastAPI(
    title="Asistente de Soporte TiendaOnline",
    description="API de soporte al cliente con RAG, tools y memoria por sesión.",
    version="1.0.0",
)

ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
DEMO_TOKEN = os.getenv("DEMO_TOKEN", "demo-token-12345")
security = HTTPBearer()

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Auth ──────────────────────────────────────────────────────────────────────

def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)):
    if creds.credentials != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Token inválido")
    return {"user": "demo"}


# ── Modelos ───────────────────────────────────────────────────────────────────

class MensajeRequest(BaseModel):
    session_id: str
    mensaje: str

class ChatInput(BaseModel):
    message: str
    session_id: str

class MensajeResponse(BaseModel):
    session_id: str
    respuesta: str

class MensajeHistorial(BaseModel):
    rol: str
    contenido: str

class HistorialResponse(BaseModel):
    session_id: str
    mensajes: list[MensajeHistorial]


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.post("/api/chat", response_model=MensajeResponse)
def chat(request: MensajeRequest, user=Depends(get_current_user)):
    if not request.mensaje.strip():
        raise HTTPException(status_code=400, detail="El mensaje no puede estar vacío.")

    config = {"configurable": {"thread_id": request.session_id}}
    resultado = agente.invoke(
        {"mensajes": [HumanMessage(content=request.mensaje)]},
        config=config,
    )
    respuesta = resultado["mensajes"][-1].content
    return MensajeResponse(session_id=request.session_id, respuesta=respuesta)


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        async for chunk in agente.astream(
            {"mensajes": [HumanMessage(content=body.message)]},
            config={"configurable": {"thread_id": body.session_id}},
        ):
            if "llm" in chunk:
                content = chunk["llm"]["mensajes"][-1].content
                if content:
                    safe = content.replace("\n", "\\n")
                    yield f"data: {safe}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

@app.get("/api/chat/{session_id}/historial", response_model=HistorialResponse)
def obtener_historial(session_id: str, user=Depends(get_current_user)):
    config = {"configurable": {"thread_id": session_id}}
    estado = agente.get_state(config)

    if not estado or not estado.values:
        raise HTTPException(
            status_code=404,
            detail=f"No se encontró historial para la sesión '{session_id}'."
        )

    mensajes_raw = estado.values.get("mensajes", [])
    historial = []
    for m in mensajes_raw:
        if isinstance(m, HumanMessage):
            historial.append(MensajeHistorial(rol="usuario", contenido=m.content))
        elif isinstance(m, AIMessage) and m.content:
            historial.append(MensajeHistorial(rol="asistente", contenido=m.content))

    return HistorialResponse(session_id=session_id, mensajes=historial)


@app.delete("/api/chat/{session_id}")
def cerrar_sesion(session_id: str, user=Depends(get_current_user)):
    return {
        "mensaje": f"Sesión '{session_id}' cerrada.",
        "nota": "Con MemorySaver el historial persiste en RAM hasta reiniciar el servidor.",
    }


@app.get("/health")
def health():
    return {"status": "ok"}