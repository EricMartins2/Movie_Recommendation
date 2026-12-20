"""
Corrige os pôsteres depois que o agente responde (o modelo de IA inventa poster_url).

Para cada filme, tenta em ordem:
  1. OMDb por título + ano  ->  só título  ->  busca ampla (s=) escolhendo o ano mais próximo
  2. TMDB (opcional, só se existir a variável TMDB_API_KEY), em pt-BR e com títulos alternativos
  3. O link que o próprio modelo escreveu, mas só se ele realmente abrir como imagem
Cada link é conferido antes de ser aceito. Se nada funcionar, poster_url vira None
(o card mostra "Pôster indisponível") e o motivo aparece nos logs: procure por [poster_fix].

Arquivo novo: não altera nenhum arquivo seu.
"""
import asyncio
import os
import re
from typing import Optional

import aiohttp

from agent.config import Config
from agent.core import recommendations  # seu código, sem mudanças

OMDB_URL = "https://www.omdbapi.com/"
TMDB_SEARCH_URL = "https://api.themoviedb.org/3/search/movie"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500"
MAX_PARALLEL = 4
TIMEOUT = aiohttp.ClientTimeout(total=10)


# ----------------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------------
async def _get_json(session, url, params) -> Optional[dict]:
    try:
        async with session.get(url, params=params, timeout=TIMEOUT) as resp:
            if resp.status != 200:
                return None
            return await resp.json(content_type=None)
    except Exception:
        return None


def _first_year(text) -> Optional[int]:
    m = re.search(r"\d{4}", str(text or ""))
    return int(m.group()) if m else None


def _valid_poster(value) -> bool:
    return bool(value) and value != "N/A" and str(value).startswith("http")


async def _link_ok(session, url: str, strict: bool) -> bool:
    """strict=True: exige que abra como imagem (para o link inventado pelo modelo).
    strict=False: só descarta se estiver claramente quebrado (404/410)."""
    try:
        async with session.get(url, timeout=TIMEOUT, allow_redirects=True) as resp:
            if resp.status in (404, 410):
                return False
            if strict:
                return resp.status == 200 and resp.headers.get("Content-Type", "").startswith("image/")
            return True
    except Exception:
        return not strict  # falha de rede momentânea: não descarta um link vindo da OMDb/TMDB


# ----------------------------------------------------------------------------
# Fontes
# ----------------------------------------------------------------------------
async def _omdb_candidates(session, title: str, year: Optional[int]):
    """Gera possíveis pôsteres da OMDb, do mais preciso para o mais amplo."""
    key = Config.OMDB_API_KEY
    base = {"apikey": key, "type": "movie"}

    exact_attempts = [{"t": title, "y": str(year)}, {"t": title}] if year else [{"t": title}]
    for extra in exact_attempts:
        data = await _get_json(session, OMDB_URL, {**base, **extra})
        if data and data.get("Response") == "True" and _valid_poster(data.get("Poster")):
            yield data["Poster"]

    # Busca ampla: títulos parecidos ou que a OMDb guarda com outro nome
    search_attempts = [{"s": title, "y": str(year)}, {"s": title}] if year else [{"s": title}]
    for extra in search_attempts:
        data = await _get_json(session, OMDB_URL, {**base, **extra})
        results = (data or {}).get("Search") or []
        results = [r for r in results if _valid_poster(r.get("Poster"))]
        if year:
            results.sort(key=lambda r: abs((_first_year(r.get("Year")) or 9999) - year))
        for r in results[:2]:
            yield r["Poster"]


async def _tmdb_candidates(session, title: str, year: Optional[int]):
    key = os.getenv("TMDB_API_KEY")
    if not key:
        return
    base = {"api_key": key, "query": title, "language": "pt-BR", "include_adult": "false"}
    attempts = [{**base, "year": str(year)}, base] if year else [base]
    for params in attempts:
        data = await _get_json(session, TMDB_SEARCH_URL, params)
        for r in ((data or {}).get("results") or [])[:3]:
            if r.get("poster_path"):
                yield f"{TMDB_IMAGE_BASE}{r['poster_path']}"


# ----------------------------------------------------------------------------
# Orquestração
# ----------------------------------------------------------------------------
async def _find_poster(session, movie) -> Optional[str]:
    title, year = movie.title, movie.release_year
    notes = []

    found_any = False
    async for url in _omdb_candidates(session, title, year):
        found_any = True
        if await _link_ok(session, url, strict=False):
            return url
    notes.append("OMDb: link quebrado" if found_any else "OMDb: não achou pôster")

    if os.getenv("TMDB_API_KEY"):
        found_any = False
        async for url in _tmdb_candidates(session, title, year):
            found_any = True
            if await _link_ok(session, url, strict=False):
                return url
        notes.append("TMDB: link quebrado" if found_any else "TMDB: não achou pôster")
    else:
        notes.append("TMDB: não configurado")

    original = getattr(movie, "poster_url", None)
    if _valid_poster(original) and await _link_ok(session, original, strict=True):
        return original
    notes.append("link do modelo: inválido")

    print(f"[poster_fix] sem pôster: '{title}' ({year}) -> " + "; ".join(notes))
    return None


async def add_real_posters(data):
    sem = asyncio.Semaphore(MAX_PARALLEL)
    async with aiohttp.ClientSession() as session:

        async def work(movie):
            async with sem:
                try:
                    movie.poster_url = await _find_poster(session, movie)
                except Exception as exc:
                    print(f"[poster_fix] erro em '{movie.title}': {exc}")
                    movie.poster_url = None

        await asyncio.gather(*(work(m) for m in data.movies))
    return data


async def recommendations_with_posters(preferences: str):
    """Mesma função do agente, mas com os pôsteres corrigidos."""
    data = await recommendations(preferences)
    if data and data.movies:
        try:
            await add_real_posters(data)
        except Exception as exc:  # nunca derruba a resposta por causa do pôster
            print(f"[poster_fix] falha geral ao buscar pôsteres: {exc}")
    return data
