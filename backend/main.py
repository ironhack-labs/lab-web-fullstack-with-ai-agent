import os
import operator
import asyncio
import re
from typing import TypedDict, Annotated, Sequence, Any
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma

from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

app = FastAPI(title="Asistente de Soporte con LangGraph", version="1.0.0")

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

class ChatInput(BaseModel):
    message: str
    session_id: str = "default_session"

class EstadoSoporte(TypedDict):
    messages: Annotated[Sequence[BaseMessage], operator.add]

embeddings = HuggingFaceEmbeddings(
    model_name="BAAI/bge-small-zh-v1.5",
    model_kwargs={'device': 'cpu'},
    encode_kwargs={'normalize_embeddings': True}
)

vectordb = Chroma(persist_directory="./chroma_db", embedding_function=embeddings)
retriever = vectordb.as_retriever(search_kwargs={"k": 3})

@tool
def buscar_pedido(pedido_id: str) -> str:
    """Busca el estado de un pedido por su ID. Ejemplo: buscar_pedido('PED-1234')"""
    pedidos = {
        "PED-1234": {"estado": "enviado", "fecha_entrega": "15/05/2026", "total": 89.99},
        "PED-5678": {"estado": "en preparación", "fecha_entrega": "18/05/2026", "total": 45.50},
    }
    pedido = pedidos.get(pedido_id.upper())
    return str(pedido) if pedido else f"Pedido {pedido_id} no encontrado"

@tool
def calcular_reembolso(total: float, porcentaje: float) -> str:
    """Calcula el importe de un reembolso parcial."""
    reembolso = round(total * porcentaje / 100, 2)
    return f"Reembolso del {porcentaje}% sobre {total}€: {reembolso}€"

tools = [buscar_pedido, calcular_reembolso]

_model: str = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")
modelo = ChatGroq(model=_model, temperature=0)
modelo_con_tools = modelo.bind_tools(tools)

def nodo_llm(estado: EstadoSoporte) -> dict:
    ultimo_humano = next(
        (m.content for m in reversed(estado["messages"]) if isinstance(m, HumanMessage)),
        ""
    )
    docs = retriever.invoke(ultimo_humano)
    contexto = "\n".join(d.page_content for d in docs)
    
    system = SystemMessage(content=f"Eres un asistente de soporte amable y preciso. Usa las herramientas disponibles para consultar pedidos y calcular reembolsos. Responde preguntas sobre políticas usando este contexto extraído de la empresa:\n{contexto}\nSi no tienes información en el contexto o en las herramientas, dilo claramente. No inventes datos. IMPORTANTE: Habla siempre de forma natural al usuario. JAMÁS escribas nombres de funciones, llaves o texto con el formato '<function=...>' en tu respuesta escrita.")
    
    messages_con_system = [system] + list(estado["messages"])
    respuesta = modelo_con_tools.invoke(messages_con_system)
    return {"messages": [respuesta]}

def debe_continuar(estado: EstadoSoporte) -> str:
    ultimo = estado["messages"][-1]
    if hasattr(ultimo, "tool_calls") and ultimo.tool_calls:
        return "usar_tool"
    return END

nodo_tools = ToolNode(tools)
grafo = StateGraph(EstadoSoporte)

grafo.add_node("llm", nodo_llm)
grafo.add_node("tools", nodo_tools)
grafo.set_entry_point("llm")

grafo.add_conditional_edges("llm", debe_continuar, {"usar_tool": "tools", END: END})
grafo.add_edge("tools", "llm")

checkpointer = MemorySaver()
agente = grafo.compile(checkpointer=checkpointer)

@app.get("/api/chat/history/{session_id}")
def obtener_historial(session_id: str, user=Depends(get_current_user)):
    try:
        config = {"configurable": {"thread_id": session_id}}
        state = agente.get_state(config)
        mensajes_limpios = []
        if state and "messages" in state.values:
            for msg in state.values["messages"]:
                if msg.type in ["human", "ai"] and msg.content:
                    text = str(msg.content)
                    text = re.sub(r'<function=.*?>.*?</function>', '', text)
                    text = re.sub(r'<function=.*?>', '', text)
                    mensajes_limpios.append({
                        "sender": "user" if msg.type == "human" else "bot",
                        "text": text.strip()
                    })
        if not mensajes_limpios:
            return {"historial": [{"sender": "bot", "text": "¡Hola! Soy tu asistente de soporte inteligente. ¿En qué te puedo ayudar hoy?"}]}
        return {"historial": mensajes_limpios}
    except Exception as e:
        return {"historial": [], "error": str(e)}

@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, user=Depends(get_current_user)):
    async def generar():
        try:
            resultado = await agente.ainvoke(
                {"messages": [HumanMessage(content=body.message)]},
                config={"configurable": {"thread_id": body.session_id}}
            )
            
            if "messages" in resultado and resultado["messages"]:
                final_text = str(resultado["messages"][-1].content)
                
                final_text = re.sub(r'<function=.*?>.*?</function>', '', final_text)
                final_text = re.sub(r'<function=.*?>', '', final_text)
                
                for char in final_text.strip():
                    safe = char.replace("\n", "\\n")
                    yield f"data: {safe}\n\n"
                    await asyncio.sleep(0.01)
                    
            yield "data: [DONE]\n\n"
        except Exception as e:
            print(f"Error: {e}")
            error_msg = f"Error en el servidor: {str(e)}"
            for char in error_msg:
                safe = char.replace("\n", "\\n")
                yield f"data: {safe}\n\n"
                await asyncio.sleep(0.01)
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        generar(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

@app.delete("/api/chat/{session_id}")
def limpiar_sesion(session_id: str, user=Depends(get_current_user)):
    return {"mensaje": f"Sesión {session_id} cerrada ficticiamente (MemorySaver local)"}