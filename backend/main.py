import os
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).parent / ".env")

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from langchain_core.messages import HumanMessage, AIMessage
from agent import agente

app = FastAPI()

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
        raise HTTPException(status_code=401, detail="Token inválido")
    return {"user": "demo"}


class LoginInput(BaseModel):
    email: str
    password: str


class ChatInput(BaseModel):
    message: str
    session_id: str = "default"


@app.post("/auth/login")
def login(body: LoginInput):
    if body.password != DEMO_TOKEN:
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    return {"token": DEMO_TOKEN, "email": body.email}


@app.post("/api/chat")
async def chat(body: ChatInput, user=Depends(get_current_user)):
    result = await agente.ainvoke(
        {"mensajes": [HumanMessage(content=body.message)]},
        config={"configurable": {"thread_id": body.session_id}},
    )
    content = result["mensajes"][-1].content
    return {"response": content}


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        async for chunk in agente.astream(
            {"mensajes": [HumanMessage(content=body.message)]},
            config={"configurable": {"thread_id": body.session_id}},
        ):
            for node_output in chunk.values():
                if "mensajes" not in node_output:
                    continue
                for msg in node_output["mensajes"]:
                    if (
                        isinstance(msg, AIMessage)
                        and msg.content
                        and not getattr(msg, "tool_calls", None)
                    ):
                        safe = msg.content.replace("\n", "\\n")
                        yield f"data: {safe}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
