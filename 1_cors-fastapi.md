# CORS en FastAPI

## ¿Qué es CORS?

Cross-Origin Resource Sharing (CORS) es un mecanismo de seguridad del navegador que bloquea las peticiones HTTP entre orígenes distintos por defecto.

```
Origen = protocolo + dominio + puerto

http://localhost:5173  ≠  http://localhost:8000   ← orígenes distintos → CORS
https://miapp.com     ≠  https://api.miapp.com   ← subdominios         → CORS
http://localhost:5173 =  http://localhost:5173   ← mismo origen        → OK
```

Cuando React (puerto 5173) llama a FastAPI (puerto 8000), el navegador envía primero una petición "preflight" (OPTIONS) para preguntar si el servidor acepta esa petición. Si el servidor no responde correctamente, el navegador la bloquea antes de que el código JavaScript vea la respuesta.

---

## Añadir CORS a FastAPI

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# IMPORTANTE: add_middleware debe ir antes de definir las rutas
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://www.miweb.app"],   # React dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"ok": True}
```

---

## Dev vs Producción

En local el origen es `localhost:5173`. En producción será algo como `https://miapp.netlify.app`. La solución: leerlo desde una variable de entorno.

```python
import os
from fastapi.middleware.cors import CORSMiddleware

ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

`.env` en desarrollo:
```
ALLOWED_ORIGINS=http://localhost:5173
```

Variables en Railway (producción):
```
ALLOWED_ORIGINS=https://miapp.netlify.app
```

Si necesitas varios orígenes en producción, sepáralos con coma:
```
ALLOWED_ORIGINS=https://miapp.netlify.app,https://miapp.vercel.app
```

---

## Errores comunes

| Error | Causa | Solución |
|-------|-------|----------|
| `blocked by CORS policy: No 'Access-Control-Allow-Origin' header` | No hay middleware CORS | Añadir `CORSMiddleware` |
| `header has a value 'X' that is not equal to the supplied origin` | El origen en `allow_origins` no coincide exactamente | Copiar el origen del error y usarlo literalmente |
| Middleware configurado pero sigue fallando | `add_middleware` está después de las rutas | Moverlo al inicio, antes de cualquier `@app.route` |
| `allow_credentials=True` con `allow_origins=["*"]` | Combinación inválida — el estándar CORS lo prohíbe | Especificar orígenes concretos, no `"*"` |

---

## Verificar sin el navegador

```bash
# Simular el preflight del navegador
curl -H "Origin: http://localhost:5173" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: Content-Type" \
     -X OPTIONS http://localhost:8000/api/chat -v 2>&1 | grep -i "access-control"

# La respuesta debe incluir:
# < Access-Control-Allow-Origin: http://localhost:5173
# < Access-Control-Allow-Methods: POST
# < Access-Control-Allow-Headers: Content-Type
```

Si ves estos headers, CORS está configurado correctamente.

---

## Flujo completo de una petición con CORS

```
React (5173)                          FastAPI (8000)
──────────────────────────────────────────────────────
1. OPTIONS /api/chat ─────────────────► 
                      ◄──────────────── 2. 200 OK + Access-Control-Allow-*
3. POST /api/chat ────────────────────►
   Authorization: Bearer <token>
   Content-Type: application/json
                      ◄──────────────── 4. 200 OK + Access-Control-Allow-Origin
                                           { response: "..." }
```

Los pasos 1 y 2 (preflight) solo ocurren cuando la petición incluye headers personalizados o usa métodos distintos a GET/HEAD/POST simple.
