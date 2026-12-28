import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status

from app.schemas import ParsedCvResponse, ParsedJdResponse
from app.security import verify_internal_api_key
from app.services.cv_llm_extractor import LlmMode
from app.services.cv_parser import (
    MAX_FILE_BYTES,
    OcrUnavailableError,
    UnreadableFileError,
    UnsupportedFileError,
    extract_text,
    parse_cv,
)
from app.services.jd_parser import MIN_JD_CHARS, extract_jd_text, parse_jd

logger = logging.getLogger("worklify.parser")

router = APIRouter(prefix="/parser", tags=["Parser"], dependencies=[Depends(verify_internal_api_key)])


def _read_upload(file: UploadFile, read) -> tuple[str, bool]:
    """Chữ trong file tải lên. backend-core (MlCvParsingClient) chuyển nguyên "detail" của lỗi 4xx cho frontend."""
    data = file.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File vượt quá 10MB.")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "File rỗng.")
    try:
        return read(data)
    except UnsupportedFileError as exc:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(exc)) from exc
    except UnreadableFileError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except OcrUnavailableError as exc:
        logger.error("Không OCR được: %s", exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


@router.post("/extract", response_model=ParsedCvResponse,
             summary="Đọc CV từ file PDF hoặc ảnh, trả về dữ liệu có cấu trúc để điền sẵn vào CV Builder")
def extract_cv(
    request: Request,
    file: UploadFile = File(...),
    llm: LlmMode = Query("auto", description="auto: nhờ LLM đọc thêm khi bộ luật đọc được ít; on: luôn nhờ "
                                              "LLM (chậm, 30-120 giây); off: chỉ dùng bộ luật"),
) -> ParsedCvResponse:
    text, used_ocr = _read_upload(file, extract_text)
    dictionary = request.app.state.scorer.skill_dictionary()
    result = parse_cv(text, dictionary, used_ocr)
    # Lỗi LLM không làm hỏng request: refine trả nguyên kết quả bộ luật kèm cảnh báo
    result = request.app.state.cv_llm_extractor.refine(result, text, llm)
    logger.info("Đọc CV: %d kinh nghiệm, %d học vấn, %d kỹ năng, %d dự án, OCR=%s, cách đọc=%s",
                len(result.experiences), len(result.educations), len(result.skills), len(result.projects),
                used_ocr, result.extraction_method)
    return result


@router.post("/extract-jd", response_model=ParsedJdResponse,
             summary="Đọc mô tả công việc từ chữ dán vào hoặc file Word / PDF / ảnh để điền sẵn form đăng tin")
def extract_jd(
    request: Request,
    file: UploadFile | None = File(None),
    text: str | None = Form(None),
) -> ParsedJdResponse:
    used_ocr = False
    if file is not None:
        text, used_ocr = _read_upload(file, extract_jd_text)
    if not text or len(text.strip()) < MIN_JD_CHARS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nội dung quá ngắn để đọc thành tin tuyển dụng.")
    dictionary = request.app.state.scorer.skill_dictionary()
    result = parse_jd(text, dictionary, used_ocr)
    result = request.app.state.jd_llm_sectioner.refine(result, text, dictionary, used_ocr)
    logger.info("Đọc JD: %d ký tự, OCR=%s, cách đọc=%s, %d cảnh báo",
                len(text), used_ocr, result.extraction_method, len(result.warnings))
    return result
