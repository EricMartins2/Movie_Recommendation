from agno.agent import Agent
from agno.models.openai import OpenAIChat


from .models.movies import MovieRecommendation
from agno.tools.websearch import WebSearchTools
from dotenv import load_dotenv

from .prompts import *
from agent.config import Config


Config.validate()

load_dotenv()

from agent.tools.omdb import search_movie
from agent.prompts import *


movie_recommendation_agent = Agent(
    name="FilmProV2",
    tools=[WebSearchTools(backend="duckduckgo"), search_movie],
    model=OpenAIChat(id="openai/gpt-oss-120b", api_key=Config.GROQ_API_KEY, base_url="https://api.groq.com/openai/v1"),
    description=description,
    instructions=instructions,
    markdown=True,
    add_datetime_to_context=True,
    output_schema=MovieRecommendation,
    parser_model=OpenAIChat(id="openai/gpt-oss-120b", api_key=Config.GROQ_API_KEY, base_url="https://api.groq.com/openai/v1"),
    debug_mode=True,
    debug_level=1
)


async def recommendations(preferences: str):
    result = await movie_recommendation_agent.arun(
        preferences,
        stream=False
    )

    if result and result.content:
        data: MovieRecommendation = result.content
        pretty_json_output = data.model_dump_json(indent=2)
        print(pretty_json_output)
        return data




