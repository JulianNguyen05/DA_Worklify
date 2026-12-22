"""
Đọc CV từ file PDF hoặc ảnh và tách thành dữ liệu có cấu trúc để điền sẵn vào CV Builder.

Hai bước:
  1. Lấy chữ: PDF có lớp chữ thì đọc thẳng (pypdfium2); PDF scan hoặc ảnh (PNG/JPG/WEBP) thì nhận dạng
     bằng OCR (Tesseract, tiếng Việt + tiếng Anh).
  2. Tách cấu trúc bằng luật: liên hệ, ngày sinh, giới tính (regex), họ tên + chức danh (dòng trông như tên
     người, ưu tiên họ phổ biến, dòng ngay dưới là chức danh), địa chỉ (có nhãn, hoặc cụm có tên tỉnh/thành,
     quận/huyện), các mục (giới thiệu / kinh nghiệm / học vấn / kỹ năng / ngoại ngữ / chứng chỉ / dự án /
     hoạt động / giải thưởng / sở thích) theo tiêu đề mục, từng kinh nghiệm / học vấn / dự án / hoạt động theo
     dòng có khoảng thời gian ("01/2020 - Hiện tại"), kỹ năng theo danh mục kỹ năng của scorer.
     Mô tả của mỗi mục con chỉ giữ các dòng sau phần tiêu đề (tên công ty, chức danh, thời gian, GPA).

Nếu bộ luật đọc được ít, router có thể nhờ LLM đọc thêm (app/services/cv_llm_extractor.py).
Kết quả chỉ để người dùng xem lại rồi sửa trước khi lưu, nên mỗi trường kèm độ tin cậy (confidence).
"""
from __future__ import annotations

import io
import logging
import math
import re
import unicodedata
from dataclasses import dataclass, field

from app.schemas import (
    ContactInfo,
    ExtractedField,
    ParsedCvResponse,
    ParsedActivityItem,
    ParsedAwardItem,
    ParsedCertificationItem,
    ParsedEducationItem,
    ParsedExperienceItem,
    ParsedLanguageItem,
    ParsedProjectItem,
    ParsedSkillItem,
)
from app.services.skills import find_skills
from app.services.text_utils import normalize_skill

logger = logging.getLogger("worklify.cv_parser")

MAX_FILE_BYTES = 10 * 1024 * 1024   # khớp giới hạn upload 10MB của backend-core
MAX_PAGES = 5
MIN_PDF_TEXT_CHARS = 50             # PDF ít chữ hơn thì coi là bản scan, chuyển sang OCR
MAX_RAW_TEXT_CHARS = 20000
OCR_LANG = "vie+eng"
MAX_IMAGE_PIXELS = 40_000_000       # ảnh lớn hơn bị từ chối trước khi giải nén (chống decompression bomb)
OCR_MAX_SIDE = 4000                 # cạnh dài nhất của ảnh đưa vào OCR, lớn hơn thì thu nhỏ
OCR_TIMEOUT_SECONDS = 60            # mỗi lần gọi Tesseract
PDF_RENDER_SCALE = 2                # PDF scan render ở ~144 DPI


class UnsupportedFileError(ValueError):
    """File không phải PDF hoặc ảnh."""


class UnreadableFileError(ValueError):
    """File hỏng hoặc không đọc được chữ nào."""


class OcrUnavailableError(RuntimeError):
    """Máy chủ chưa cài Tesseract (chỉ cần khi file là ảnh hoặc PDF scan)."""


# =============================================================================
# 1. Lấy chữ từ file
# =============================================================================

def _ocr(image) -> str:
    try:
        import pytesseract
    except ImportError as exc:
        raise OcrUnavailableError("Máy chủ chưa cài thư viện OCR (pytesseract).") from exc
    try:
        # timeout: ảnh nhiễu/khó có thể khiến Tesseract chạy rất lâu, giữ chặt luồng xử lý request
        return pytesseract.image_to_string(image.convert("RGB"), lang=OCR_LANG, timeout=OCR_TIMEOUT_SECONDS)
    except RuntimeError as exc:
        # pytesseract ném RuntimeError("Tesseract process timeout") khi quá giờ (TesseractError không phải RuntimeError)
        if "timeout" in str(exc).lower():
            raise UnreadableFileError(
                "Nhận dạng chữ trong ảnh mất quá nhiều thời gian. Hãy thử ảnh nhỏ / rõ nét hơn hoặc file PDF gốc."
            ) from exc
        raise
    except Exception as exc:  # pytesseract.TesseractNotFoundError, thiếu gói ngôn ngữ vie...
        if "tesseract" in type(exc).__name__.lower() or "tesseract" in str(exc).lower():
            raise OcrUnavailableError("Máy chủ chưa cài Tesseract OCR để đọc ảnh / PDF scan.") from exc
        raise


def _render_scale(page) -> float:
    """Scale render trang PDF scan: mặc định 2 (~144 DPI), nhỏ lại nếu trang quá khổ để ảnh không vượt giới hạn."""
    width, height = page.get_size()  # đơn vị point (1/72 inch)
    longest = max(width, height, 1.0)
    area = max(width * height, 1.0)
    scale = min(PDF_RENDER_SCALE, OCR_MAX_SIDE / longest, math.sqrt(MAX_IMAGE_PIXELS / area))
    return max(scale, 0.01)


def _read_pdf(data: bytes) -> tuple[str, bool]:
    import pypdfium2 as pdfium

    try:
        pdf = pdfium.PdfDocument(data)
    except Exception as exc:
        raise UnreadableFileError("File PDF bị hỏng hoặc có mật khẩu.") from exc
    try:
        pages = [pdf[i] for i in range(min(len(pdf), MAX_PAGES))]
        text = "\n".join(page.get_textpage().get_text_bounded() for page in pages)
        if len(text.strip()) >= MIN_PDF_TEXT_CHARS:
            return text, False
        # PDF scan: render từng trang thành ảnh rồi OCR
        return "\n".join(_ocr(page.render(scale=_render_scale(page)).to_pil()) for page in pages), True
    finally:
        pdf.close()


def _read_image(data: bytes) -> tuple[str, bool]:
    from PIL import Image, ImageOps, UnidentifiedImageError

    too_large = UnreadableFileError(
        f"Ảnh quá lớn (tối đa khoảng {MAX_IMAGE_PIXELS // 1_000_000} triệu điểm ảnh). "
        "Hãy thu nhỏ ảnh hoặc dùng file PDF."
    )
    try:
        image = Image.open(io.BytesIO(data))
        # Kiểm tra kích thước trước khi giải nén: ảnh PNG vài KB có thể nở ra hàng GB RAM (decompression bomb)
        width, height = image.size
        if width * height > MAX_IMAGE_PIXELS:
            raise too_large
        image.load()
    except UnreadableFileError:
        raise
    except Image.DecompressionBombError as exc:  # không phải OSError nên phải bắt riêng
        raise too_large from exc
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise UnreadableFileError("File ảnh bị hỏng hoặc không đọc được.") from exc
    try:
        image = ImageOps.exif_transpose(image)  # ảnh chụp điện thoại: xoay đúng chiều theo EXIF
    except Exception:  # EXIF hỏng thì dùng nguyên ảnh
        logger.debug("Không đọc được EXIF để xoay ảnh", exc_info=True)
    if max(image.size) > OCR_MAX_SIDE:
        image.thumbnail((OCR_MAX_SIDE, OCR_MAX_SIDE))  # ảnh lớn hợp lệ: thu nhỏ cho OCR nhanh hơn
    return _ocr(image), True


def extract_text(data: bytes) -> tuple[str, bool]:
    """Trả về (chữ trong file, có phải dùng OCR không). Nhận dạng loại file theo nội dung, không theo tên."""
    if data.startswith(b"%PDF"):
        text, used_ocr = _read_pdf(data)
    elif data[:8] == b"\x89PNG\r\n\x1a\n" or data[:3] == b"\xff\xd8\xff" or (data[:4] == b"RIFF" and data[8:12] == b"WEBP"):
        text, used_ocr = _read_image(data)
    else:
        raise UnsupportedFileError("Chỉ hỗ trợ file PDF hoặc ảnh (PNG, JPG, WEBP).")
    text = text.replace("\r", "\n").replace("\x00", "")
    if not text.strip():
        raise UnreadableFileError("Không đọc được chữ nào trong file. Hãy thử ảnh rõ nét hơn hoặc file PDF gốc.")
    return text, used_ocr


# =============================================================================
# 2. Tách cấu trúc
# =============================================================================

WARN_OCR = "CV được đọc bằng nhận dạng chữ (OCR) nên có thể sai chính tả, hãy kiểm tra lại trước khi lưu."
WARN_NO_SECTIONS = "Không nhận ra các mục của CV (kinh nghiệm, học vấn...), chỉ điền được thông tin liên hệ và kỹ năng."
WARN_NO_EXPERIENCE = "Không tìm thấy mục kinh nghiệm làm việc trong CV."
WARN_NO_NAME = "Không nhận ra họ tên, hãy nhập lại."

SECTION_HEADERS = {
    "summary": ["mục tiêu nghề nghiệp", "mục tiêu", "giới thiệu bản thân", "giới thiệu", "tóm tắt", "về tôi",
                "tóm tắt bản thân", "summary", "professional summary", "objective", "career objective", "about me",
                "profile"],
    "experience": ["kinh nghiệm làm việc", "kinh nghiệm", "quá trình làm việc", "quá trình công tác",
                   "công việc đã làm", "lịch sử làm việc", "kinh nghiệm chuyên môn", "work experience",
                   "working experience", "professional experience", "employment history", "work history",
                   "experience"],
    "education": ["học vấn", "trình độ học vấn", "quá trình học tập", "học tập", "đào tạo", "quá trình đào tạo",
                  "education", "academic background", "educational background"],
    "skills": ["kỹ năng chuyên môn", "kỹ năng", "kĩ năng", "kỹ năng mềm", "kỹ năng khác", "thế mạnh", "năng lực",
               "công cụ", "technical skills", "skills", "core competencies", "expertise", "tools"],
    "languages": ["ngoại ngữ", "trình độ ngoại ngữ", "languages", "language", "foreign languages",
                  "language skills"],
    "certifications": ["chứng chỉ", "chứng nhận", "bằng cấp chứng chỉ", "certifications", "certificates",
                       "certification", "licenses certifications"],
    "projects": ["dự án", "dự án cá nhân", "dự án tiêu biểu", "dự án đã tham gia", "projects", "personal projects",
                 "project"],
    "activities": ["hoạt động", "hoạt động ngoại khóa", "hoạt động tình nguyện", "hoạt động xã hội", "activities",
                   "extracurricular activities", "volunteer", "volunteering", "volunteer experience"],
    "awards": ["giải thưởng", "thành tích", "danh hiệu", "giải thưởng thành tích", "awards", "honors",
               "honors awards", "achievements"],
    "hobbies": ["sở thích", "interests", "hobbies"],
    "contact": ["thông tin cá nhân", "thông tin liên hệ", "liên hệ", "personal information", "personal details",
                "contact", "contact information"],
    # Mục không đọc: chỉ dùng để biết mục trước đã hết
    "other": ["người tham chiếu", "người giới thiệu", "references", "thông tin thêm", "additional information"],
}


def _strip_accents(text: str) -> str:
    """Bỏ dấu tiếng Việt: OCR hay đọc sai dấu ("HỌC VẤN" -> "HỌC VÁN") nên tiêu đề mục so sánh không dấu."""
    text = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    return "".join(ch for ch in text if unicodedata.category(ch) != "Mn")


_HEADER_LOOKUP = {_strip_accents(kw): section for section, kws in SECTION_HEADERS.items() for kw in kws}

_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)")
_LINKEDIN_RE = re.compile(r"(?:https?://)?(?:[\w-]+\.)?linkedin\.com/[^\s,;|]+", re.IGNORECASE)
_GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[^\s,;|]+", re.IGNORECASE)
_URL_RE = re.compile(r"(?:https?://|www\.)[^\s,;|]+|\b[\w-]+\.(?:com|vn|io|dev|me|net|org)(?:/[^\s,;|]*)?",
                     re.IGNORECASE)
_LOCATION_RE = re.compile(r"(?:địa chỉ|address|nơi ở|chỗ ở|location)\s*[:\-]\s*([^|•·\n]+)", re.IGNORECASE)
_CITIES = ["Hà Nội", "Hồ Chí Minh", "TP.HCM", "TPHCM", "Đà Nẵng", "Hải Phòng", "Cần Thơ", "Nha Trang", "Huế",
           "Bình Dương", "Đồng Nai", "Biên Hòa", "Vũng Tàu", "Quy Nhơn", "Đà Lạt", "Vinh", "Hanoi", "Ho Chi Minh",
           "Bắc Ninh", "Hải Dương", "Quảng Ninh", "Thanh Hóa", "Nghệ An", "Khánh Hòa", "Long An", "Thủ Đức"]
_CITY_RE = re.compile("|".join(rf"(?<!\w){re.escape(c)}(?!\w)" for c in _CITIES), re.IGNORECASE)
# Từ chỉ địa giới hành chính: dòng có các từ này (và không phải tên trường / công ty) là địa chỉ
_ADDRESS_HINT_RE = re.compile(r"(?<!\w)(?:quận|huyện|phường|xã|thị xã|thị trấn|thành phố|tp\.?|tỉnh|q\.\s?\d+|"
                              r"district|ward|province)(?!\w)", re.IGNORECASE)
_DOB_RE = re.compile(r"(?:ngày sinh|sinh ngày|năm sinh|date of birth|birthday|dob)\s*[:\-]?\s*"
                     r"(\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*(?:19|20)\d{2}|(?:19|20)\d{2})", re.IGNORECASE)
_FULL_DATE_RE = re.compile(r"(?<![\d/])\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*(?:19|20)\d{2}(?!\d)")
_GENDER_RE = re.compile(r"(?:giới tính|gender|sex)\s*[:\-]?\s*(nam|nữ|male|female)(?!\w)", re.IGNORECASE)
_GPA_RE = re.compile(r"(?:gpa|cpa|điểm trung bình(?: tích l[ũu]y)?|điểm tb|đtb)\s*[:\-]?\s*"
                     r"(\d+(?:[.,]\d+)?(?:\s*/\s*\d+(?:[.,]\d+)?)?)", re.IGNORECASE)

_MONTH_YEAR = r"(?:(?:0?[1-9]|1[0-2])\s*[/.\-]\s*)?(?:19|20)\d{2}"
_NOW = r"hiện tại|hiện nay|nay|present|now|current"
_DATE_RANGE_RE = re.compile(
    rf"(?:từ\s+)?(?:tháng\s+)?({_MONTH_YEAR})\s*(?:-|–|—|~|to|đến)\s*(?:tháng\s+)?({_MONTH_YEAR}|{_NOW})(?!\w)",
    re.IGNORECASE,
)
_SINGLE_DATE_RE = re.compile(rf"(?<![\d/.,])(?:tháng\s+)?({_MONTH_YEAR})(?![\d/.,]\d)", re.IGNORECASE)
_SPLIT_RE = re.compile(r"\s*(?:\||•|·|–|—|\s-\s|,|\s+tại\s+|\s+at\s+)\s*", re.IGNORECASE)
_BULLET_RE = re.compile(r"^[\-•*+●○▪■◦►▸➢➤✓✔◆]\s*")
# Dòng dạng "Nhãn: nội dung" (vd "Vai trò: Backend", "Công nghệ: Java")
_LABEL_LINE_RE = re.compile(r"^[^\W\d][\w ]{1,24}:\s*\S")
_ROLE_LABEL_RE = re.compile(r"^(?:vai trò|vị trí|chức vụ|role|position)\s*[:\-–]\s*(.+)$", re.IGNORECASE)
_DESC_LABEL_RE = re.compile(r"^(?:mô tả|description|chi tiết|nội dung)\s*[:\-–]\s*", re.IGNORECASE)
_DEGREE_LABEL_RE = re.compile(r"^(?:chuyên ngành|ngành học|ngành|bằng cấp|major|degree)\s*[:\-–]\s*(.+)$",
                              re.IGNORECASE)
_LANGUAGE_LABEL_RE = re.compile(r"^(?:ngoại ngữ|languages?|foreign languages?)\s*[:\-–]\s*", re.IGNORECASE)

_COMPANY_WORDS = ["công ty", "cty", "company", "corp", "jsc", "ltd", "tnhh", "inc", "group", "tập đoàn",
                  "solutions", "technology", "technologies", "software", "studio", "ngân hàng", "bank", "agency"]
_TITLE_WORDS = ["developer", "engineer", "lập trình", "kỹ sư", "intern", "thực tập", "nhân viên", "chuyên viên",
                "trưởng", "leader", "lead", "manager", "tester", "qa", "designer", "analyst", "devops",
                "architect", "consultant", "fresher", "junior", "senior", "giám đốc", "kế toán", "trợ lý",
                "chuyên gia", "specialist", "executive", "officer", "coordinator", "administrator", "scientist",
                "researcher", "accountant", "assistant", "director", "trainee", "kỹ thuật viên", "giáo viên",
                "kiến trúc sư", "biên dịch", "phiên dịch", "backend", "frontend", "fullstack", "full-stack",
                "full stack", "owner", "scrum master"]
_SCHOOL_WORDS = ["đại học", "trường", "university", "college", "học viện", "cao đẳng", "academy", "institute",
                 "thpt", "high school", "school"]
_DEGREE_WORDS = ["cử nhân", "kỹ sư", "thạc sĩ", "tiến sĩ", "bachelor", "master", "chuyên ngành", "ngành",
                 "major", "degree"]
_ORG_WORDS = ["clb", "câu lạc bộ", "club", "đoàn", "hội", "tổ chức", "đội", "nhóm", "community", "cộng đồng",
              "quỹ", "foundation", "organization", "chương trình", "dự án"]
_MEMBER_WORDS = ["thành viên", "tình nguyện viên", "member", "volunteer", "phó", "chủ nhiệm", "bí thư", "ban",
                 "cộng tác viên", "mentor", "trợ giảng"]
# Không dùng nguyên _SCHOOL_WORDS / _ORG_WORDS vì "Trường", "Đoàn" cũng là tên / họ người
_NOT_NAME_WORDS = _COMPANY_WORDS + _TITLE_WORDS + ["đại học", "university", "college", "học viện", "cao đẳng",
                                                   "academy", "institute", "thpt", "school", "clb", "club"]
_HEADING_WORDS = _COMPANY_WORDS + _TITLE_WORDS + _SCHOOL_WORDS + _DEGREE_WORDS + _ORG_WORDS
# Câu mô tả công việc thường mở đầu bằng động từ; dòng như vậy không phải tên công ty / dự án
_ACTION_VERBS = [
    "xây dựng", "phát triển", "thiết kế", "tham gia", "viết", "tối ưu", "triển khai", "quản lý", "hỗ trợ",
    "phân tích", "nghiên cứu", "thực hiện", "tổ chức", "cắt", "làm", "sử dụng", "áp dụng", "bảo trì",
    "kiểm thử", "tích hợp", "đảm nhận", "chịu trách nhiệm", "phụ trách", "hướng dẫn", "đào tạo", "lập kế hoạch", "lập báo cáo", "tạo",
    "cải thiện", "nâng cao", "giảm", "tăng", "đạt", "hoàn thành", "chuyển đổi", "phối hợp", "giám sát",
    "build", "built", "develop", "developed", "design", "designed", "implement", "implemented", "create",
    "created", "write", "wrote", "maintain", "maintained", "manage", "managed", "led", "optimize", "optimized",
    "improve", "improved", "migrate", "migrated", "integrate", "integrated", "test", "tested", "deploy",
    "deployed", "support", "supported", "research", "analyze", "analyzed", "collaborate", "collaborated",
    "participate", "participated", "worked", "reduced", "increased", "achieved",
]
_ACTION_VERB_RE = re.compile(r"^(?:" + "|".join(re.escape(v) for v in _ACTION_VERBS) + r")(?!\w)", re.IGNORECASE)

_SURNAMES = set("nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly dinh trinh truong mai "
                "cao lam luong ha ta to doan quach chu kieu lai vuong thai tang trieu tong la lu khuc mac ong "
                "au tieu van kim".split())
_LANGUAGE_NAMES = ["tiếng anh", "tiếng nhật", "tiếng hàn", "tiếng trung", "tiếng pháp", "tiếng đức", "tiếng nga",
                   "tiếng tây ban nha", "tiếng ý", "tiếng thái", "tiếng việt", "english", "japanese", "korean",
                   "chinese", "mandarin", "french", "german", "russian", "spanish", "italian", "thai",
                   "vietnamese"]
_LANGUAGE_RE = re.compile(r"(?<!\w)(?:" + "|".join(re.escape(n) for n in _LANGUAGE_NAMES) + r")(?!\w)",
                          re.IGNORECASE)


def _field(value: str | None, confidence: float) -> ExtractedField | None:
    value = (value or "").strip(" \t-–—|:,;.")
    return ExtractedField(value=value, confidence=confidence) if value else None


def _has_any(text: str, words: list[str]) -> bool:
    low = text.lower()
    return any(re.search(rf"(?<!\w){re.escape(w)}(?!\w)", low) for w in words)


def _header_of(line: str) -> str | None:
    """Tên mục nếu dòng là tiêu đề mục ("KINH NGHIỆM LÀM VIỆC", "Skills:"), ngược lại None."""
    key = re.sub(r"[^\w\s]", " ", _strip_accents(line.lower()))
    key = re.sub(r"\s+", " ", key).strip()
    if not key or len(key) > 40:
        return None
    if key in _HEADER_LOOKUP:
        return _HEADER_LOOKUP[key]
    # Tiêu đề viết hoa kèm vài chữ ("KỸ NĂNG & CÔNG CỤ")
    if line.strip().isupper():
        for kw, section in _HEADER_LOOKUP.items():
            if key.startswith(kw + " "):
                return section
    return None


def _strip_bullet(line: str) -> str:
    return _BULLET_RE.sub("", line).strip()


def _is_heading_like(line: str, max_plain_words: int) -> bool:
    """
    Dòng có thể là tiêu đề của một mục con (tên công ty / chức danh / trường...), không phải câu mô tả:
    có từ khoá tiêu đề, hoặc ngắn (<= max_plain_words chữ). Gạch đầu dòng, "Nhãn: ...", câu mở đầu bằng
    động từ hoặc kết thúc bằng dấu chấm thì không phải.
    """
    text = line.strip()
    if not text or _BULLET_RE.match(text) or len(text) > 100 or _LABEL_LINE_RE.match(text) \
            or _ACTION_VERB_RE.match(text) or text.endswith("."):
        return False
    return _has_any(text, _HEADING_WORDS) or len(text.split()) <= max_plain_words


def _join_lines(lines: list[str]) -> str:
    """
    Ghép các dòng mô tả: bỏ ký hiệu gạch đầu dòng, nối dòng bị ngắt giữa câu (dòng sau bắt đầu bằng chữ
    thường và không có gạch đầu dòng) vào dòng trước.
    """
    out: list[str] = []
    for line in lines:
        text = _strip_bullet(line)
        if not text:
            continue
        if out and not _BULLET_RE.match(line.strip()) and text[0].islower():
            out[-1] += " " + text
        else:
            out.append(text)
    return "\n".join(out)


@dataclass
class _Sections:
    head: list[str] = field(default_factory=list)       # phần đầu CV, trước tiêu đề mục đầu tiên
    body: dict[str, list[str]] = field(default_factory=dict)


def _split_sections(lines: list[str]) -> _Sections:
    result, current = _Sections(), None
    for line in lines:
        section = _header_of(line)
        if section:
            current = section
            result.body.setdefault(section, [])
            continue
        if current is None:
            result.head.append(line)
        else:
            result.body[current].append(line)
    return result


# ----------------------------------------------------------------------------- liên hệ, họ tên, chức danh

def _parse_contact(text: str) -> ContactInfo:
    contact = ContactInfo()
    if m := _EMAIL_RE.search(text):
        contact.email = _field(m.group(), 0.95)
    if m := _PHONE_RE.search(text):
        contact.phone = _field(re.sub(r"[\s.\-]", "", m.group()), 0.85)
    if m := _LINKEDIN_RE.search(text):
        contact.linkedin_url = _field(m.group(), 0.9)
    if m := _GITHUB_RE.search(text):
        contact.github_url = _field(m.group(), 0.9)
    for m in _URL_RE.finditer(text):
        url = m.group()
        # Chỉ nhận link có http/www: tên miền trần ("example.com") có thể là phần đuôi của email
        if url.lower().startswith(("http", "www")) and not _LINKEDIN_RE.match(url) and not _GITHUB_RE.match(url):
            contact.website_url = _field(url, 0.7)
            break
    return contact


def _looks_like_name(line: str, dictionary: dict[str, str]) -> bool:
    words = line.split()
    if not 2 <= len(words) <= 5 or any(ch.isdigit() for ch in line) or re.search(r"[@/:|,.()•·&]", line):
        return False
    if _has_any(line, _NOT_NAME_WORDS) or _header_of(line) or _CITY_RE.search(line) or _LANGUAGE_RE.search(line):
        return False
    if not all(w[0].isalpha() and w[0].isupper() for w in words):
        return False
    return not find_skills(line, dictionary)   # "Spring Boot", "Machine Learning" là kỹ năng, không phải tên


def _job_title_of(line: str) -> tuple[str, float] | None:
    """Chức danh nếu dòng trông như chức danh ("Lập trình viên Backend", "Backend Developer | 3 năm")."""
    seg = re.split(r"\s*[|•·]\s*", line.strip())[0].strip()
    if not seg or len(seg) > 60 or "@" in seg or ":" in seg or _URL_RE.search(seg) or _PHONE_RE.search(seg):
        return None
    if _header_of(seg) or _DATE_RANGE_RE.search(seg) or _CITY_RE.search(seg) or _ADDRESS_HINT_RE.search(seg):
        return None
    words = seg.split()
    if len(words) > 8 or seg.endswith("."):
        return None
    if _has_any(seg, _TITLE_WORDS):   # trước khi xét động từ: "Support Engineer", "Design Lead" là chức danh
        return seg, 0.8
    if len(words) <= 5 and not _ACTION_VERB_RE.match(seg) and not _has_any(seg, _SCHOOL_WORDS + _COMPANY_WORDS):
        return seg, 0.55
    return None


def _find_name(lines: list[str], dictionary: dict[str, str]) -> int | None:
    """
    Vị trí dòng họ tên. CV một cột: tên nằm ở đầu. CV hai cột: chữ cột trái (liên hệ, kỹ năng...) thường được
    đọc trước, nên tên có thể nằm giữa văn bản; khi đó dựa vào họ phổ biến của người Việt và dòng chức danh
    ngay dưới tên.
    """
    first_header = next((i for i, l in enumerate(lines) if _header_of(l)), len(lines))
    best: tuple[int, int] | None = None
    for i, line in enumerate(lines[:80]):
        if not _looks_like_name(line, dictionary):
            continue
        score = 3 if i < min(8, first_header) else 0
        if _strip_accents(line.split()[0]).lower() in _SURNAMES:
            score += 3
        if score < 3:
            continue
        if line.isupper():
            score += 1
        if i + 1 < len(lines) and _job_title_of(lines[i + 1]):
            score += 1
        if best is None or score > best[0]:
            best = (score, i)
    return best[1] if best else None


# ----------------------------------------------------------------------------- địa chỉ, ngày sinh, giới tính

def _parse_location(text: str, candidate_lines: list[str]) -> ExtractedField | None:
    if m := _LOCATION_RE.search(text):
        return _field(m.group(1), 0.8)
    # Không có nhãn: tìm cụm có tên tỉnh/thành hoặc quận/huyện ở phần đầu / mục liên hệ,
    # bỏ qua cụm là tên trường, công ty, email, số điện thoại ("Đại học Bách khoa Hà Nội" không phải địa chỉ).
    for line in candidate_lines:
        for seg in re.split(r"\s*[|•·]\s*|\s{3,}", line):
            seg = seg.strip(" -–:")
            if not seg or len(seg) > 80 or "@" in seg or _URL_RE.search(seg) or _PHONE_RE.search(seg):
                continue
            if _has_any(seg, _SCHOOL_WORDS + _COMPANY_WORDS + _ORG_WORDS) or _DATE_RANGE_RE.search(seg):
                continue
            if _CITY_RE.search(seg) or _ADDRESS_HINT_RE.search(seg):
                return _field(seg, 0.6)
    return None


def _parse_birth_and_gender(text: str, candidate_lines: list[str]) -> tuple[ExtractedField | None, ExtractedField | None]:
    dob = None
    if m := _DOB_RE.search(text):
        dob = _field(re.sub(r"\s+", "", m.group(1)), 0.85)
    else:
        # Ngày đủ ngày/tháng/năm ở phần đầu hoặc mục liên hệ (ngày làm việc trong CV chỉ có tháng/năm)
        for line in candidate_lines:
            if m := _FULL_DATE_RE.search(line):
                dob = _field(re.sub(r"\s+", "", m.group()), 0.5)
                break
    gender = None
    if m := _GENDER_RE.search(text):
        gender = _field("Nữ" if m.group(1).lower() in ("nữ", "female") else "Nam", 0.85)
    return dob, gender


# ----------------------------------------------------------------------------- mục con có thời gian

def _date_fields(m: re.Match) -> tuple[ExtractedField | None, ExtractedField | None]:
    start, end = m.group(1), m.group(2)
    if re.fullmatch(_NOW, end.strip(), re.IGNORECASE):
        end = "Hiện tại"
    return _field(re.sub(r"\s+", "", start), 0.85), _field(end if end == "Hiện tại" else re.sub(r"\s+", "", end), 0.85)


def _date_text(m: re.Match) -> str:
    """Chuỗi ngày của một kết quả _DATE_RANGE_RE / _SINGLE_DATE_RE ("01/2023 - 06/2023", "2022")."""
    if m.re is _DATE_RANGE_RE:
        start, end = _date_fields(m)
        return f"{start.value} - {end.value}"
    return re.sub(r"\s+", "", m.group(1))


def _without(line: str, m: re.Match) -> str:
    return (line[:m.start()] + " " + line[m.end():]).strip(" ()[]-–—|,:;")


def _split_items(lines: list[str]) -> list[list[str]]:
    """
    Chia một mục (kinh nghiệm / học vấn...) thành từng mục con, mỗi mục con bắt đầu ở dòng có khoảng thời gian.
    Tiêu đề nằm ở dòng riêng ngay trước dòng thời gian (vd tên công ty, chức danh) được chuyển sang mục con mới.
    """
    items: list[list[str]] = []
    for line in lines:
        m = _DATE_RANGE_RE.search(line)
        if not m:
            if items:
                items[-1].append(line)
            else:
                items.append([line])
            continue
        prev, moved = (items[-1] if items else None), 0
        rest = _without(line, m)
        # Dòng thời gian đã có tên công ty / trường thì tiêu đề nằm ngay trên dòng đó, không chuyển gì
        if prev and not _has_any(rest, _COMPANY_WORDS + _SCHOOL_WORDS + _ORG_WORDS):
            while len(prev) - moved > 1 and moved < 2:
                cand = prev[-1 - moved]
                loose = moved == 0 and len(rest) < 2      # dòng chỉ có thời gian: dòng ngay trên là tiêu đề
                if _DATE_RANGE_RE.search(cand) or not _is_heading_like(cand, 6 if loose else 0):
                    break
                moved += 1
        heading = prev[len(prev) - moved:] if moved else []
        if moved:
            del prev[len(prev) - moved:]
        items.append([*heading, line])
    # Mục con đầu không có thời gian thì gộp với mục con kế tiếp (thường là tên công ty / trường)
    if len(items) > 1 and not any(_DATE_RANGE_RE.search(l) for l in items[0]):
        items[1] = items[0] + items[1]
        items.pop(0)
    return [item for item in items if any(l.strip() for l in item)]


def _split_by_heading(lines: list[str]) -> list[list[str]]:
    """
    Chia mục không có thời gian (dự án, hoạt động): dòng ngắn không phải mô tả mở ra mục con mới khi mục con
    trước đã có nội dung, hoặc khi dòng ngay sau là dòng "Nhãn: ..." (vd "Vai trò: ...").
    """
    items: list[list[str]] = []
    for i, line in enumerate(lines):
        nxt = lines[i + 1] if i + 1 < len(lines) else ""
        starts = _is_heading_like(line, 10) and (not items or len(items[-1]) > 1 or bool(_LABEL_LINE_RE.match(nxt)))
        if starts or not items:
            items.append([line])
        else:
            items[-1].append(line)
    return items


def _header_parts(item: list[str]) -> tuple[list[str], re.Match | None, int]:
    """
    Các cụm trong 1-3 dòng tiêu đề của mục con (đã bỏ khoảng thời gian), khoảng thời gian tìm được và số dòng
    tiêu đề đã dùng (các dòng sau đó là mô tả).
    """
    date_match, parts, used = None, [], 0
    for i, line in enumerate(item[:3]):
        if _BULLET_RE.match(line):
            break
        m = _DATE_RANGE_RE.search(line)
        if i > 0:
            new_date = m is not None and date_match is None
            if not new_date and not (len(parts) < 2 and _is_heading_like(line, 4)):
                break
        if m and date_match is None:
            date_match = m
            line = line[:m.start()] + " " + line[m.end():]
        parts += [p for p in _SPLIT_RE.split(line) if len(p.strip(" ()[]:")) >= 2]
        used = i + 1
        if len(parts) >= 2 and date_match:
            break
    return [p.strip(" ()[]:") for p in parts], date_match, used


def _assign(parts: list[str], a_words: list[str], b_words: list[str]) -> tuple[str, float, str, float]:
    """Chia các cụm tiêu đề thành (a, b): ưu tiên cụm có từ khoá, còn lại lấy theo thứ tự."""
    a = next((p for p in parts if _has_any(p, a_words)), "")
    b = next((p for p in parts if p != a and _has_any(p, b_words)), "")
    a_conf, b_conf = (0.8 if a else 0.0), (0.8 if b else 0.0)
    rest = [p for p in parts if p not in (a, b)]
    if not a and rest:
        a, a_conf = rest.pop(0), 0.5
    if not b and rest:
        b, b_conf = rest.pop(0), 0.5
    return a, a_conf, b, b_conf


def _split_dated(lines: list[str]) -> list[list[str]]:
    return _split_items(lines) if any(_DATE_RANGE_RE.search(l) for l in lines) else _split_by_heading(lines)


def _parse_experiences(lines: list[str]) -> list[ParsedExperienceItem]:
    result = []
    for item in _split_items(lines):
        parts, date_match, used = _header_parts(item)
        company, c_conf, title, t_conf = _assign(parts, _COMPANY_WORDS, _TITLE_WORDS)
        start, end = _date_fields(date_match) if date_match else (None, None)
        result.append(ParsedExperienceItem(
            company=_field(company, c_conf), job_title=_field(title, t_conf), start_date=start, end_date=end,
            description=_join_lines(item[used:]), raw_text="\n".join(item),
        ))
    return result


def _parse_educations(lines: list[str]) -> list[ParsedEducationItem]:
    result = []
    for item in _split_items(lines):
        parts, date_match, used = _header_parts(item)
        parts = [p for p in parts if not _GPA_RE.search(p)]
        school, s_conf, degree, d_conf = _assign(parts, _SCHOOL_WORDS, _DEGREE_WORDS)
        gpa, body = None, []
        for idx, line in enumerate(item):
            if gpa is None and (m := _GPA_RE.search(line)):
                gpa = _field(re.sub(r"\s+", "", m.group(1)), 0.85)
                line = _without(line, m)   # phần còn lại của dòng (nếu có) vẫn là mô tả
            if idx < used:
                continue
            if not degree and (dm := _DEGREE_LABEL_RE.match(_strip_bullet(line))):
                degree, d_conf = dm.group(1), 0.8
                continue
            if line:
                body.append(line)
        start, end = _date_fields(date_match) if date_match else (None, None)
        result.append(ParsedEducationItem(
            school=_field(school, s_conf), degree=_field(degree, d_conf), start_date=start, end_date=end, gpa=gpa,
            description=_join_lines(body), raw_text="\n".join(item),
        ))
    return result


def _parse_projects(lines: list[str]) -> list[ParsedProjectItem]:
    result = []
    for item in _split_dated(lines):
        parts, date_match, used = _header_parts(item)
        role_part = next((p for p in parts[1:] if _has_any(p, _TITLE_WORDS)), "")
        name = next((p for p in parts if p != role_part), "")
        role = _field(role_part, 0.6)
        body = []
        for line in item[used:]:
            text = _strip_bullet(line)
            if role is None and (m := _ROLE_LABEL_RE.match(text)):
                role = _field(m.group(1), 0.85)
                continue
            body.append(_DESC_LABEL_RE.sub("", line))
        start, end = _date_fields(date_match) if date_match else (None, None)
        if name or body:
            result.append(ParsedProjectItem(name=_field(name, 0.6), role=role, start_date=start, end_date=end,
                                            description=_join_lines(body)))
    return result


def _parse_activities(lines: list[str]) -> list[ParsedActivityItem]:
    result = []
    for item in _split_dated(lines):
        parts, date_match, used = _header_parts(item)
        org, o_conf, role, r_conf = _assign(parts, _ORG_WORDS + _COMPANY_WORDS + _SCHOOL_WORDS,
                                            _MEMBER_WORDS + _TITLE_WORDS)
        start, end = _date_fields(date_match) if date_match else (None, None)
        result.append(ParsedActivityItem(organization=_field(org, o_conf), role=_field(role, r_conf),
                                         start_date=start, end_date=end, description=_join_lines(item[used:])))
    return result


# ----------------------------------------------------------------------------- mục dạng danh sách

def _parse_dated_entries(lines: list[str]) -> list[tuple[str, str, str]]:
    """
    Chứng chỉ / giải thưởng: mỗi dòng một mục dạng "2023 - Tên - Nơi cấp" hoặc "Tên (2023)".
    Dòng chỉ có năm gắn vào mục ngay trên nếu mục đó chưa có năm, nếu không thì gắn vào mục kế tiếp.
    Trả về các bộ (tên, nơi cấp, ngày).
    """
    entries: list[list[str]] = []
    pending = ""
    for raw in lines:
        line = _strip_bullet(raw)
        m = _DATE_RANGE_RE.search(line) or _SINGLE_DATE_RE.search(line)
        date = _date_text(m) if m else ""
        if m:
            line = _without(line, m)
        line = re.sub(r"\(\s*\)", " ", line).strip(" -–—|,:;()")
        if not line:
            if date and entries and not entries[-1][2]:
                entries[-1][2] = date
            elif date:
                pending = date
            continue
        if entries and not date and line[0].islower():   # dòng bị ngắt giữa câu
            entries[-1][0] += " " + line
            continue
        parts = [p.strip(" ()") for p in re.split(r"\s+[-–—]\s+|\s*\|\s*", line) if p.strip(" ()")]
        entries.append([parts[0], parts[1] if len(parts) > 1 else "", date or pending])
        pending = ""
    return [(e[0], e[1], e[2]) for e in entries]


def _is_language_line(line: str) -> bool:
    text = _strip_bullet(line)
    return bool(_LANGUAGE_LABEL_RE.match(text) or _LANGUAGE_RE.match(text))


def _parse_languages(lines: list[str], from_section: bool) -> list[ParsedLanguageItem]:
    result = []
    for line in lines:
        text = _LANGUAGE_LABEL_RE.sub("", _strip_bullet(line))
        # "Tiếng Anh (IELTS 7.0), Tiếng Nhật (N3)": nhiều ngôn ngữ trên một dòng
        pieces = re.split(r"\s*[,;]\s*", text) if len(_LANGUAGE_RE.findall(text)) > 1 else [text]
        for piece in pieces:
            piece = piece.strip()
            if not piece or len(piece) > 80:
                continue
            known = _LANGUAGE_RE.match(piece)
            if known:
                name, level = known.group(), piece[known.end():]
            elif m := re.match(r"^(.+?)\s*(?::|\s[-–—]\s|\()\s*(.*)$", piece):
                name, level = m.group(1), m.group(2)
            else:
                name, level = piece, ""
            level = level.strip(" :-–—()")
            if not from_section and not known:
                continue
            if name := name.strip(" :-–—()"):
                result.append(ParsedLanguageItem(name=_field(name, 0.8 if known else 0.6),
                                                 level=_field(level, 0.7)))
    return result


def _parse_hobbies(lines: list[str]) -> list[str]:
    hobbies: list[str] = []
    for line in lines:
        for piece in re.split(r"[,;•|·]", _strip_bullet(line)):
            piece = piece.strip(" .-")
            if 2 <= len(piece) <= 50 and piece.lower() not in (h.lower() for h in hobbies):
                hobbies.append(piece)
    return hobbies


def _parse_skills(skill_lines: list[str], full_text: str, dictionary: dict[str, str]) -> list[ParsedSkillItem]:
    source = "\n".join(skill_lines) if skill_lines else full_text
    confidence = 0.9 if skill_lines else 0.6
    items = {normalize_skill(n): ParsedSkillItem(name=n, confidence=confidence) for n in find_skills(source, dictionary)}
    # Kỹ năng ngoài danh mục (vd "Giao tiếp", "Figma") chỉ lấy trong mục kỹ năng, mỗi ý ngắn là một kỹ năng
    for line in skill_lines:
        line = _strip_bullet(line)
        line = line.split(":", 1)[1] if ":" in line and len(line.split(":", 1)[0]) <= 30 else line
        for piece in re.split(r"[,;•|]", line):
            name = piece.strip(" -.()")
            key = normalize_skill(name)
            if 2 <= len(name) <= 30 and key and key not in items and not any(ch.isdigit() for ch in name):
                items[key] = ParsedSkillItem(name=name, confidence=0.5)
    return list(items.values())


def parse_cv(text: str, dictionary: dict[str, str], used_ocr: bool = False) -> ParsedCvResponse:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    lines = [line for line in lines if line]

    # Họ tên và chức danh được tìm trước rồi bỏ khỏi danh sách dòng, để ở CV hai cột chúng không bị
    # tính vào mục của cột bên kia (vd nằm ngay sau "Sở thích").
    name_idx = _find_name(lines, dictionary)
    full_name = job_title = None
    title_idx = None
    if name_idx is not None:
        name = lines[name_idx]
        full_name = _field(name.title() if name.isupper() else name, 0.7)
        for idx in (name_idx + 1, name_idx - 1):
            found = _job_title_of(lines[idx]) if 0 <= idx < len(lines) else None
            # Dòng phía trên tên chỉ nhận khi chắc là chức danh
            if found and (idx > name_idx or found[1] >= 0.8):
                job_title, title_idx = _field(found[0], found[1]), idx
                break
    rest = [l for i, l in enumerate(lines) if i not in (name_idx, title_idx)]

    sections = _split_sections(rest)
    body = sections.body
    contact_lines = sections.head + body.get("contact", []) + body.get("other", [])

    skill_lines = body.get("skills", [])
    language_lines = [l for l in skill_lines if _is_language_line(l)]
    skill_lines = [l for l in skill_lines if l not in language_lines]
    languages: dict[str, ParsedLanguageItem] = {}
    for item in _parse_languages(body.get("languages", []), from_section=True) \
            + _parse_languages(language_lines + [l for l in contact_lines if _is_language_line(l)], from_section=False):
        languages.setdefault(item.name.value.lower(), item)

    experiences = _parse_experiences(body.get("experience", []))
    educations = _parse_educations(body.get("education", []))
    date_of_birth, gender = _parse_birth_and_gender(text, contact_lines)

    warnings = []
    if used_ocr:
        warnings.append(WARN_OCR)
    if not body:
        warnings.append(WARN_NO_SECTIONS)
    elif not experiences:
        warnings.append(WARN_NO_EXPERIENCE)
    if full_name is None:
        warnings.append(WARN_NO_NAME)

    return ParsedCvResponse(
        raw_text=text.strip()[:MAX_RAW_TEXT_CHARS],
        contact=_parse_contact(text),
        full_name=full_name,
        job_title=job_title,
        location=_parse_location(text, contact_lines),
        date_of_birth=date_of_birth,
        gender=gender,
        educations=educations,
        experiences=experiences,
        skills=_parse_skills(skill_lines, text, dictionary),
        languages=list(languages.values()),
        certifications=[
            ParsedCertificationItem(name=_field(n, 0.7), issuer=_field(i, 0.6), date=_field(d, 0.8))
            for n, i, d in _parse_dated_entries(body.get("certifications", [])) if _field(n, 0.7)
        ],
        projects=_parse_projects(body.get("projects", [])),
        activities=_parse_activities(body.get("activities", [])),
        awards=[
            ParsedAwardItem(title=_field(t, 0.7), issuer=_field(i, 0.6), date=_field(d, 0.8))
            for t, i, d in _parse_dated_entries(body.get("awards", [])) if _field(t, 0.7)
        ],
        hobbies=_parse_hobbies(body.get("hobbies", [])),
        summary_text=_join_lines(body.get("summary", [])),
        warnings=warnings,
    )
