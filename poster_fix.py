"""
Corrige os pôsteres: o modelo de IA costuma INVENTAR poster_url (links que dão
"File not found"). Aqui, depois que o agente responde, buscamos o pôster real de
cada filme na OMDb (por título + ano) e substituímos o link.

Não altera nenhum arquivo seu: é um arquivo novo, usado pelo server.py (Render)
e pelo streamlit_app.py (Streamlit).
"""
import asyncio
from typing import Optional

import aiohttp

from agent.config import Config
from agent.core import recommendations  # seu código, sem mudanças

OMDB_URL = "https://www.omdbapi.com/"
MAX_PARALLEL = 5


async def _omdb_poster(session: aiohttp.ClientSession, title: str, year: Optional[int]) -> Optional[str]:
    """Devolve a URL real do pôster na OMDb, ou None se não houver."""
    attempts = [{"y": str(year)}, {}] if year else [{}]  # o ano do modelo pode estar errado: tenta sem ele
    for extra in attempts:
        params = {"apikey": Config.OMDB_API_KEY, "t": title, "type": "movie", **extra}
        try:
            async with session.get(OMDB_URL, params=params, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                if resp.status != 200:
                    continue
                data = await resp.json(content_type=None)
        except Exception:
            continue
        poster = data.get("Poster")
        if data.get("Response") == "True" and poster and poster != "N/A":
            return poster
    return None


async def add_real_posters(data):
    """Substitui o poster_url de cada filme pelo pôster da OMDb (ou None, se não existir)."""
    sem = asyncio.Semaphore(MAX_PARALLEL)

    async with aiohttp.ClientSession() as session:

        async def work(movie):
            async with sem:
                movie.poster_url = await _omdb_poster(session, movie.title, movie.release_year)

        await asyncio.gather(*(work(m) for m in data.movies))
    return data


async def recommendations_with_posters(preferences: str):
    """Mesma função do agente, mas com os pôsteres corrigidos."""
    data = await recommendations(preferences)
    if data and data.movies:
        try:
            await add_real_posters(data)
        except Exception as exc:  # nunca derruba a resposta por causa do pôster
            print(f"[poster_fix] falha ao buscar pôsteres: {exc}")
    return data
