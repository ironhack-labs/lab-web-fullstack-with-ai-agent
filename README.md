# Lab | App Fullstack con Agente IA

Aplicación de chat fullstack que conecta un agente LangGraph (backend Express/TypeScript) con una interfaz React. El agente actúa como asistente de soporte al cliente: consulta pedidos, calcula reembolsos, responde preguntas sobre políticas de la empresa mediante RAG y escala casos a agentes humanos.

![Captura de la aplicación](Captura.png)

---

## Tecnologías

| Capa | Stack |
|------|-------|
| Backend | Node.js + Express + TypeScript |
| Agente IA | LangGraph + LangChain |
| LLM / Embeddings | Ollama (qwen3:14b / bge-m3) |
| RAG | MemoryVectorStore + vector_db.json |
| Frontend | React + Vite |
| Streaming | SSE (Server-Sent Events) |
| Auth | Bearer token demo |

---

## Estructura

```
lab-web-fullstack-with-ai-agent/
├── backend/
│   ├── src/
│   │   ├── agente.ts           ← Grafo LangGraph con RAG y tools
│   │   ├── tools.ts            ← buscarPedido, calcularReembolso, escalarAHumano
│   │   ├── app.ts              ← Express + CORS
│   │   ├── main.ts             ← Arranque del servidor
│   │   ├── ingestar.ts         ← Script de ingestión RAG
│   │   ├── middleware/
│   │   │   └── auth.ts         ← Validación Bearer token
│   │   └── routes/
│   │       ├── auth.ts         ← POST /auth/login
│   │       ├── apiChat.ts      ← POST /api/chat y /api/chat/stream
│   │       └── chat.ts         ← Rutas originales del agente
│   ├── politicas.txt           ← Base de conocimiento para RAG
│   ├── vector_db.json          ← Vectores pre-generados
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── auth.js         ← login, logout, getToken
│   │   │   └── client.js       ← Axios con interceptores
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── components/
│   │   │   ├── Chat.jsx        ← Chat con streaming SSE y markdown
│   │   │   ├── Chat.module.css
│   │   │   └── ProtectedRoute.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── LoginPage.module.css
│   │   │   └── ChatPage.jsx
│   │   ├── App.jsx             ← Rutas con React Router
│   │   └── main.jsx
│   └── .env.example
├── package.json                ← Script raíz para lanzar ambos servicios
└── 1_cors-fastapi.md           ← Guías de clase (referencia)
    2_jwt-react.md
    3_chat-ui-react.md
    4_streaming-sse.md
```

---

## Requisitos previos

- Node.js 20+
- [Ollama](https://ollama.com) corriendo localmente con los modelos:
  ```bash
  ollama pull qwen3:14b
  ollama pull bge-m3
  ```

---

## Instalación

```bash
# 1. Clonar el repositorio
git clone <url-del-repo>
cd lab-web-fullstack-with-ai-agent

# 2. Instalar dependencias del script raíz
npm install

# 3. Instalar dependencias del backend
cd backend && npm install && cd ..

# 4. Instalar dependencias del frontend
cd frontend && npm install && cd ..

# 5. Copiar variables de entorno
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

El `backend/.env` ya tiene valores funcionales para desarrollo local. Si es la primera vez, genera la base vectorial:

```bash
cd backend && npm run ingestar
```

---

## Lanzamiento

Desde la raíz del proyecto:

```bash
npm run dev
```

Esto arranca backend (puerto 3000) y frontend (puerto 5173) en paralelo.

O por separado:

```bash
# Backend
cd backend && npm run dev

# Frontend (otra terminal)
cd frontend && npm run dev
```

Abre [http://localhost:5173](http://localhost:5173).

---

## Credenciales de acceso

| Campo | Valor |
|-------|-------|
| Email | cualquier email válido |
| Contraseña | `demo-token-12345` |

---

## Pedidos de prueba

| ID | Estado |
|----|--------|
| `PED-1234` o `1234` | Enviado el 10/05/2026 |
| `PED-5678` | En preparación (sin fecha de envío) |

---

## Ajustes realizados sobre el lab original

El lab original asume un backend FastAPI (Python). Este repo usa **Express/TypeScript**, por lo que se adaptaron las instrucciones:

### Backend
- **CORS** implementado manualmente en `app.ts` sin dependencia extra, leyendo `ALLOWED_ORIGINS` desde `.env`
- **Auth demo** con `POST /auth/login` que valida contra `DEMO_TOKEN` y devuelve un `access_token`
- **Rutas `/api/chat` y `/api/chat/stream`** añadidas en paralelo a las rutas originales `/chat`
- **Streaming SSE** con `agente.stream()` de LangGraph; filtra para enviar solo `AIMessage` sin `tool_calls` y elimina JSON crudo al inicio del contenido
- **`buscarPedido`** acepta el ID con o sin prefijo `PED-` (`1234` y `PED-1234` funcionan igual)
- **`fechaEntrega` → `fechaEnvio`** en los datos de pedidos: el agente calcula la entrega estimada a partir de la fecha de envío y el plazo estándar de las políticas
- **System prompt** mejorado para que el agente combine datos de pedidos con políticas, calcule estimaciones y no repita JSON crudo

### Frontend
- CSS Modules en lugar de CSS global
- Renderizado de Markdown con `react-markdown`
- `sessionId` generado con `crypto.randomUUID()` en cada carga de página para evitar arrastrar historial de sesiones anteriores
- Script `npm run dev` en la raíz con `concurrently` para arrancar backend y frontend en un solo comando

---

## Variables de entorno

### `backend/.env`

```env
OLLAMA_BASE_URL=http://localhost:11434/v1
OLLAMA_EMBEDDING_MODEL=bge-m3
OLLAMA_CHAT_MODEL=qwen3:14b
OPENAI_API_KEY=ollama
PORT=3000
DEMO_TOKEN=demo-token-12345
ALLOWED_ORIGINS=http://localhost:5173
```

### `frontend/.env`

```env
VITE_API_URL=http://localhost:3000
```
