import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from dotenv import load_dotenv
from agent.graph import create_agent

load_dotenv()

app = FastAPI(title="AI Agent API")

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


agente = create_agent()


@app.post("/auth/login")
def login(body: LoginInput):
    if body.password == DEMO_TOKEN:
        return {"token": DEMO_TOKEN}
    raise HTTPException(status_code=401, detail="Credenciales inválidas")


@app.post("/api/chat")
async def chat(body: ChatInput, user=Depends(get_current_user)):
    result = await agente.ainvoke(
        {"messages": [{"role": "user", "content": body.message}]},
        config={"configurable": {"thread_id": body.session_id}},
    )
    return {"response": result["messages"][-1].content}


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        try:
            async for event in agente.astream_events(
                {"messages": [{"role": "user", "content": body.message}]},
                config={"configurable": {"thread_id": body.session_id}},
                version="v2",
            ):
                if event.get("event") == "on_chat_model_stream":
                    chunk = event["data"]["chunk"]
                    content = chunk.content if hasattr(chunk, "content") else ""
                    if content:
                        safe = content.replace("\n", "\\n")
                        yield f"data: {safe}\n\n"
        except Exception as e:
            yield f"data: [ERROR] {str(e).replace(chr(10), ' ')}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
