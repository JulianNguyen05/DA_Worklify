import json
import logging
from collections.abc import Iterator

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse

from app.schemas import ChatAnalyzeRequest, ChatAnalyzeResponse, ChatReplyRequest, CvAdviceRequest, CvAdviceResponse
from app.security import verify_internal_api_key
from app.services.llm import LlmUnavailableError

logger = logging.getLogger("worklify.agent")

router = APIRouter(prefix="/agent", tags=["Agent"], dependencies=[Depends(verify_internal_api_key)])


@router.post("/cv-advice", response_model=CvAdviceResponse,
             summary="Agent gợi ý viết lại CV cho sát JD (đánh giá → LLM đề xuất → chấm lại để kiểm chứng)")
def advise_cv(payload: CvAdviceRequest, request: Request) -> CvAdviceResponse:
    try:
        return request.app.state.cv_advisor.advise(payload)
    except LlmUnavailableError as exc:
        logger.warning("LLM không khả dụng: %s", exc)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/chat/analyze", response_model=ChatAnalyzeResponse,
             summary="Chatbot bước 1: đọc ý định và bộ lọc tìm việc từ câu hỏi (theo luật, không gọi LLM)")
def analyze_chat(payload: ChatAnalyzeRequest, request: Request) -> ChatAnalyzeResponse:
    return request.app.state.chat_agent.analyze(payload)


@router.post("/chat/reply",
             summary="Chatbot bước 2: LLM viết câu trả lời, trả về dần (NDJSON: {delta} ... {done})",
             responses={200: {"content": {"application/x-ndjson": {}}}})
def reply_chat(payload: ChatReplyRequest, request: Request) -> StreamingResponse:
    try:
        # Mở kết nối tới Ollama trước khi trả header: Ollama chưa chạy / thiếu model -> 503 rõ ràng
        chunks = request.app.state.chat_agent.open_reply(payload)
    except LlmUnavailableError as exc:
        logger.warning("LLM không khả dụng: %s", exc)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return StreamingResponse(_ndjson(chunks), media_type="application/x-ndjson")


def _ndjson(chunks: Iterator[str]) -> Iterator[str]:
    try:
        for text in chunks:
            yield json.dumps({"delta": text}, ensure_ascii=False) + "\n"
    except LlmUnavailableError as exc:
        logger.warning("LLM lỗi giữa chừng: %s", exc)
        yield json.dumps({"error": "Trợ lý AI bị gián đoạn, vui lòng thử lại."}, ensure_ascii=False) + "\n"
        return
    yield json.dumps({"done": True}) + "\n"
