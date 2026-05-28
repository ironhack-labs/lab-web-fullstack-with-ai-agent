import os
import httpx
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException, BackgroundTasks, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage
from dotenv import load_dotenv

from agente import agente

load_dotenv()

# =============================================================================
# APP
# =============================================================================
app = FastAPI(
    title="Asistente de Soporte TiendaOnline",
    description="API de soporte al cliente con RAG, memoria y tools",
    version="1.0.0"
)

# ── CORS — debe ir ANTES de los endpoints ─────────────────────
ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── AUTH ──────────────────────────────────────────────────────
DEMO_TOKEN = os.getenv("DEMO_TOKEN", "demo-token-12345")
security = HTTPBearer()

def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)):
    if creds.credentials != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Token inválido")
    return {"user": "demo"}

# =============================================================================
# BASE DE DATOS EN MEMORIA
# =============================================================================
_tareas: dict = {}
_usuarios: dict = {
    1:  {"id": 1,  "nombre": "Ana García", "email": "ana@ejemplo.com",  "plan": "pro"},
    42: {"id": 42, "nombre": "Luis Pérez", "email": "luis@ejemplo.com", "plan": "free"},
    99: {"id": 99, "nombre": "Test User",  "email": "test@ejemplo.com", "plan": "basic"},
}

# =============================================================================
# MODELOS PYDANTIC
# =============================================================================
class MensajeRequest(BaseModel):
    session_id: str = Field(..., example="user-abc-123")
    mensaje: str = Field(..., example="¿Cuál es el estado del pedido PED-1234?")

class MensajeResponse(BaseModel):
    session_id: str
    respuesta: str

class HistorialResponse(BaseModel):
    session_id: str
    mensajes: list[dict]

class TareaEntrada(BaseModel):
    titulo: str
    prioridad: str = "media"
    descripcion: Optional[str] = ""
    completada: bool = False

class LoginRequest(BaseModel):
    email: str
    password: str

class ChatStreamInput(BaseModel):
    session_id: str
    mensaje: str

# =============================================================================
# DISPATCHER N8N
# =============================================================================
async def notificar_n8n(webhook_url: str, payload: dict):
    if not webhook_url:
        return
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(webhook_url, json=payload)
    except Exception:
        pass

# =============================================================================
# ENDPOINTS
# =============================================================================

@app.post("/auth/login")
def login(body: LoginRequest):
    if body.password != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    return {"access_token": DEMO_TOKEN, "token_type": "bearer", "email": body.email}


@app.post("/chat", response_model=MensajeResponse)
async def chat(request: MensajeRequest):
    config = {"configurable": {"thread_id": request.session_id}}
    try:
        resultado = agente.invoke(
            {"messages": [HumanMessage(content=request.mensaje)]},
            config=config
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error del agente: {str(e)}")
    respuesta = resultado["messages"][-1].content
    return MensajeResponse(session_id=request.session_id, respuesta=respuesta)


@app.post("/chat/stream")
async def chat_stream(body: ChatStreamInput, user=Depends(get_current_user)):
    async def generar():
        try:
            async for chunk in agente.astream(
                {"messages": [HumanMessage(content=body.mensaje)]},
                config={"configurable": {"thread_id": body.session_id}},
            ):
                print("CHUNK:", chunk.keys())
                if "llm" in chunk:
                    content = chunk["llm"]["messages"][-1].content
                    print("CONTENT:", repr(content))
                    if content:
                        safe = content.replace("\n", "\\n")
                        yield f"data: {safe}\n\n"
        except Exception as e:
            print("ERROR STREAM:", e)
            yield f"data: [ERROR] {str(e)}\n\n"
        finally:
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.delete("/chat/{session_id}")
def limpiar_sesion(session_id: str):
    return {"mensaje": f"Sesión {session_id} marcada como cerrada."}


@app.get("/chat/{session_id}/historial", response_model=HistorialResponse)
def obtener_historial(session_id: str):
    config = {"configurable": {"thread_id": session_id}}
    estado = agente.get_state(config)
    if not estado or not estado.values:
        raise HTTPException(404, f"No se encontró historial para '{session_id}'")
    mensajes_raw = estado.values.get("messages", [])
    historial = []
    for msg in mensajes_raw:
        if isinstance(msg, HumanMessage):
            historial.append({"rol": "usuario", "contenido": msg.content})
        elif isinstance(msg, AIMessage):
            if msg.tool_calls:
                tools = [tc["name"] for tc in msg.tool_calls]