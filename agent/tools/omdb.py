import os
from typing import Any
import aiohttp
from agent.config import Config


Config.validate()

OMDB_URL = "https://www.omdbapi.com/"

async def search_movie(title: str) -> dict[str, Any] | str:

    api_key = Config.OMDB_API_KEY
    if not api_key:
        raise ValueError("OMDB_APY_KEY não configurada")
    
    async with aiohttp.ClientSession() as session:

        try:
            async with session.get(
                OMDB_URL,
                params={
                    "apikey": api_key,     #chave da api
                    "t": title,            #Parâmentro de título
                    "type": "movie",       #Filtra apenas filmes
                    "plot": "full",        #Retorna o enredo completo do filme
                    "v": "1"               #Versão da API
                },
                timeout=aiohttp.ClientTimeout(total=10) #Tempo limite de 10 segundos
            ) as response:
                if response.status != 200:
                    return f"Erro ao buscar filme. Status {response.status}"
                data = await response.json()

                if data.get("Response") ==  "False":
                    return f"Filme não encontrado: {title}"
                
                return data
        except Exception as e:
            return f"Erro na busca do filme: {title}"
