"""
Frame24 no Render — um único serviço com a sua API e o seu site.

NÃO altera api/, agent/, index.html nem app.js. Este arquivo:
  1. importa a sua API FastAPI (api.app:app) como ela está;
  2. serve o frontend/ (index.html, app.js, assets/) na raiz do site;
  3. ao entregar o index.html, avisa o app.js qual é o endereço da API
     (o próprio site), assim ele não tenta usar http://localhost:8000.

Comando de start no Render:
    uvicorn server:app --host 0.0.0.0 --port $PORT
"""
from pathlib import Path

from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

import api.routers as _routers
from api.app import app  # sua API, sem mudanças
from poster_fix import recommendations_with_posters

# O router chama "recommendations" no momento do pedido; trocamos por a versão que corrige os pôsteres.
_routers.recommendations = recommendations_with_posters

FRONTEND_DIR = Path(__file__).parent / "frontend"
MARKER = '<script src="app.js"></script>'
# O app.js lê este valor do localStorage (é a mesma chave que o painel de configuração usa).
INJECT = (
    '<script>try{localStorage.setItem("filmpro_api_base_url", location.origin)}'
    "catch(e){}</script>"
)

# A rota "/" da API só devolve um JSON informativo; o site passa a ocupar a raiz.
app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/"]


@app.get("/", include_in_schema=False)
async def site():
    html = (FRONTEND_DIR / "index.html").read_text(encoding="utf-8")
    return HTMLResponse(html.replace(MARKER, INJECT + MARKER))


# Deve ser o último: entrega app.js e assets/ sem esconder as rotas da API.
app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
