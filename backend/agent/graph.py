import os
import operator
from pathlib import Path
from typing import TypedDict, Annotated, Sequence
from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from langchain_community.document_loaders import TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import FastEmbedEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_groq import ChatGroq
from langchain_core.tools import tool
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

BASE_DIR = os.path.dirname(__file__)
DB_PATH = os.path.join(BASE_DIR, "..", "chroma_db")
POLITICAS_PATH = os.path.join(BASE_DIR, "..", "politicas.txt")

db_ready = os.path.exists(os.path.join(DB_PATH, "chroma.sqlite3"))
embeddings = FastEmbedEmbeddings()

if not db_ready:
    loader = TextLoader(POLITICAS_PATH, encoding="utf-8")
    docs = loader.load()
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=100)
    chunks = splitter.split_documents(docs)
    vectordb = Chroma.from_documents(chunks, embeddings, persist_directory=DB_PATH)
    print(f"Indexados {len(chunks)} chunks")
else:
    vectordb = Chroma(persist_directory=DB_PATH, embedding_function=embeddings)
    print("chroma_db ya existe, omitiendo ingestión")

retriever = vectordb.as_retriever(search_kwargs={"k": 3})


class EstadoSoporte(TypedDict):
    mensajes: Annotated[Sequence[BaseMessage], operator.add]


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

modelo = ChatGroq(
    model=os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
    api_key=os.getenv("GROQ_API_KEY"),
    temperature=0,
)
modelo_con_tools = modelo.bind_tools(tools)


def nodo_llm(estado: EstadoSoporte) -> dict:
    ultimo_humano = next(
        (m.content for m in reversed(estado["mensajes"]) if isinstance(m, HumanMessage)),
        ""
    )
    docs = retriever.invoke(ultimo_humano)
    contexto = "\n".join(d.page_content for d in docs)

    system = SystemMessage(content=f"""Eres un asistente de soporte al cliente útil y preciso para una tienda online.

Usa las herramientas disponibles para consultar pedidos y calcular reembolsos.

Cuando el usuario pregunte sobre cualquier tema (devoluciones, envíos, garantía, pagos, etc.), responde SIEMPRE usando la información relevante del siguiente contexto:

{contexto}

Responde en español. Sé completo y útil. Solo di que no tienes información si el contexto está completamente vacío y el tema no está cubierto en absoluto.""")

    mensajes_con_system = [system] + list(estado["mensajes"])
    respuesta = modelo_con_tools.invoke(mensajes_con_system)
    return {"mensajes": [respuesta]}


def debe_continuar(estado: EstadoSoporte) -> str:
    ultimo = estado["mensajes"][-1]
    if hasattr(ultimo, "tool_calls") and ultimo.tool_calls:
        return "usar_tool"
    return END


nodo_tools = ToolNode(tools, messages_key="mensajes")

grafo = StateGraph(EstadoSoporte)
grafo.add_node("llm", nodo_llm)
grafo.add_node("tools", nodo_tools)
grafo.set_entry_point("llm")
grafo.add_conditional_edges("llm", debe_continuar, {"usar_tool": "tools", END: END})
grafo.add_edge("tools", "llm")

checkpointer = MemorySaver()
agente = grafo.compile(checkpointer=checkpointer)
