import os
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from pydantic import BaseModel
from fastapi.responses import StreamingResponse
import asyncio

load_dotenv()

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


@app.get("/")
def health():
    return {"status": "ok"}


@app.get("/api/profile")
def profile(user=Depends(get_current_user)):
    return user


class ChatInput(BaseModel):
    message: str


@app.post("/api/chat")
def chat(body: ChatInput, user=Depends(get_current_user)):
    return {"response": f"Has dicho: {body.message}"}


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        texto = f"Has dicho en streaming: {body.message}"

        for palabra in texto.split():
            yield f"data: {palabra} \n\n"
            await asyncio.sleep(0.2)

        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
