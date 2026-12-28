import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.routers import agent, parser, scoring
from app.services.chat_agent import ChatAgent
from app.services.cv_advisor import CvAdvisor
from app.services.cv_llm_extractor import CvLlmExtractor
from app.services.embedder import create_embedder
from app.services.jd_parser import JdLlmSectioner
from app.services.llm import OllamaClient
from app.services.scorer import CvJdScorer
from app.services.skills import SkillDictionary

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.require_api_key and settings.internal_api_key == "local-dev-only-change-me":
        # Giá trị mặc định nằm trong repo: chấp nhận khi dev, khi triển khai phải đặt INTERNAL_API_KEY riêng
        logging.getLogger(__name__).warning(
            "INTERNAL_API_KEY đang là giá trị mặc định trong repo; đặt khoá riêng khi triển khai thật."
        )
    # Nạp model một lần khi khởi động; lần đầu có thể mất vài phút nếu phải tải model từ Hugging Face.
    embedder = create_embedder(settings)
    skills = SkillDictionary(settings)
    scorer = CvJdScorer(embedder, skills, settings)
    app.state.scorer = scorer
    # Ollama không được gọi lúc khởi động: service vẫn chấm điểm được khi Ollama chưa chạy.
    llm = OllamaClient(settings)
    app.state.cv_advisor = CvAdvisor(scorer, llm)
    app.state.chat_agent = ChatAgent(llm, skills)
    parser_llm = OllamaClient(settings, timeout_seconds=settings.cv_parser_llm_timeout_seconds)
    app.state.cv_llm_extractor = CvLlmExtractor(parser_llm, enabled=settings.cv_parser_llm_enabled)
    app.state.jd_llm_sectioner = JdLlmSectioner(parser_llm, enabled=settings.cv_parser_llm_enabled)
    yield


app = FastAPI(
    title="Worklify ML Service",
    description="Dịch vụ AI của Worklify: chấm điểm CV theo JD, agent gợi ý sửa CV, chatbot, phân tích CV.",
    version="0.2.0",
    lifespan=lifespan,
)

app.include_router(scoring.router)
app.include_router(agent.router)
app.include_router(parser.router)


@app.get("/health", tags=["Health"])
def health() -> dict:
    scorer = getattr(app.state, "scorer", None)
    return {
        "status": "ok",
        "model": scorer.model_version if scorer else None,
        "llm": f"ollama:{settings.ollama_model}",
    }
