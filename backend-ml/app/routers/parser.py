import logging

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status

from app.schemas import ParsedCvResponse
from app.security import verify_internal_api_key
from app.services.cv_parser import (
    MAX_FILE_BYTES,
    OcrUnavailableError,
    UnreadableFileError,
    UnsupportedFileError,
    extract_text,
    parse_cv,
)

logger = logging.getLogger("worklify.parser")

router = APIRouter(prefix="/parser", tags=["Parser"], dependencies=[Depends(verify_internal_api_key)])


@router.post("/extract", response_model=ParsedCvResponse,
             summary="Đọc CV từ file PDF hoặc ảnh, trả về dữ liệu có cấu trúc để điền sẵn vào CV Builder")
def extract_cv(request: Request, file: UploadFile = File(...)) -> ParsedCvResponse:
    # backend-core (MlCvParsingClient) chuyển nguyên "detail" của lỗi 4xx/5xx cho frontend.
    data = file.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File CV vượt quá 10MB.")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "File CV rỗng.")
    try:
        text, used_ocr = extract_text(data)
    except UnsupportedFileError as exc:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(exc)) from exc
    except UnreadableFileError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except OcrUnavailableError as exc:
        logger.error("Không OCR được: %s", exc)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc

    dictionary = request.app.state.scorer.skill_map()
    result = parse_cv(text, dictionary, used_ocr)
    logger.info("Đọc CV %s: %d kinh nghiệm, %d học vấn, %d kỹ năng, OCR=%s", file.filename,
                len(result.experiences), len(result.educations), len(result.skills), used_ocr)
    return result
