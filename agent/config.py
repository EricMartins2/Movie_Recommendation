


import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    """Gerenciador de configurações centralizado"""

    GROQ_API_KEY = os.getenv("GROQ_API_KEY")
    OMDB_API_KEY = os.getenv("OMDB_API_KEY")

    @classmethod
    def validate(cls):
        if not cls.GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY não está definido no arquivo .env")
        if not cls.OMDB_API_KEY:
            raise ValueError("OMDB_API_KEY não está definido no arquivo .env")


