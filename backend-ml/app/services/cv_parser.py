"""
Đọc CV từ file PDF hoặc ảnh và tách thành dữ liệu có cấu trúc để điền sẵn vào CV Builder.

Hai bước:
  1. Lấy chữ: PDF có lớp chữ thì đọc thẳng (pypdfium2); PDF scan hoặc ảnh (PNG/JPG/WEBP) thì nhận dạng
     bằng OCR (Tesseract, tiếng Việt + tiếng Anh).
  2. Tách cấu trúc bằng luật: liên hệ (regex), họ tên (dòng đầu trông như tên người), các mục
     (giới thiệu / kinh nghiệm / học vấn / kỹ năng) theo tiêu đề mục, từng kinh nghiệm / học vấn theo
     dòng có khoảng thời gian ("01/2020 - Hiện tại"), kỹ năng theo danh mục kỹ năng của scorer.

Kết quả chỉ để người dùng xem lại rồi sửa trước khi lưu, nên mỗi trường kèm độ tin cậy (confidence).
"""
from __future__ import annotations

import io
import logging
import re
import unicodedata
from dataclasses import dataclass, field

from app.schemas import (
    ContactInfo,
    ExtractedField,
    ParsedCvResponse,
    ParsedEducationItem,
    ParsedExperienceItem,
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
        return pytesseract.image_to_string(image.convert("RGB"), lang=OCR_LANG)
    except ImportError as exc:
        raise OcrUnavailableError("Máy chủ chưa cài thư viện OCR (pytesseract).") from exc
    except Exception as exc:  # pytesseract.TesseractNotFoundError, thiếu gói ngôn ngữ vie...
        if "tesseract" in type(exc).__name__.lower() or "tesseract" in str(exc).lower():
            raise OcrUnavailableError("Máy chủ chưa cài Tesseract OCR để đọc ảnh / PDF scan.") from exc
        raise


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
        # PDF scan: render từng trang thành ảnh (scale 2 ~ 144 DPI) rồi OCR
        return "\n".join(_ocr(page.render(scale=2).to_pil()) for page in pages), True
    finally:
        pdf.close()


def _read_image(data: bytes) -> tuple[str, bool]:
    from PIL import Image, UnidentifiedImageError

    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise UnreadableFileError("File ảnh bị hỏng hoặc không đọc được.") from exc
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

SECTION_HEADERS = {
    "summary": ["mục tiêu nghề nghiệp", "mục tiêu", "giới thiệu bản thân", "giới thiệu", "tóm tắt", "về tôi",
                "summary", "professional summary", "objective", "career objective", "about me", "profile"],
    "experience": ["kinh nghiệm làm việc", "kinh nghiệm", "quá trình làm việc", "work experience",
                   "professional experience", "employment history", "experience"],
    "education": ["học vấn", "trình độ học vấn", "quá trình học tập", "education", "academic background"],
    "skills": ["kỹ năng chuyên môn", "kỹ năng", "kĩ năng", "technical skills", "skills"],
    # Mục khác: chỉ dùng để biết mục trước đã hết
    "other": ["dự án", "dự án cá nhân", "projects", "chứng chỉ", "certifications", "certificates", "hoạt động",
              "activities", "sở thích", "interests", "hobbies", "giải thưởng", "awards", "người tham chiếu",
              "references", "ngoại ngữ", "languages", "thông tin cá nhân", "personal information",
              "thông tin liên hệ", "liên hệ", "contact"],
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
_URL_RE = re.compile(r"(?:https?://|www\.)[^\s,;|]+", re.IGNORECASE)
_LOCATION_RE = re.compile(r"(?:địa chỉ|address|nơi ở|location)\s*[:\-]\s*(.+)", re.IGNORECASE)
_CITIES = ["Hà Nội", "Hồ Chí Minh", "TP.HCM", "TPHCM", "Đà Nẵng", "Hải Phòng", "Cần Thơ", "Nha Trang", "Huế",
           "Bình Dương", "Đồng Nai", "Biên Hòa", "Vũng Tàu", "Quy Nhơn", "Đà Lạt", "Vinh", "Hanoi", "Ho Chi Minh"]

_MONTH_YEAR = r"(?:(?:0?[1-9]|1[0-2])\s*[/.\-]\s*)?(?:19|20)\d{2}"
_NOW = r"hiện tại|hiện nay|nay|present|now|current"
_DATE_RANGE_RE = re.compile(
    rf"(?:từ\s+)?(?:tháng\s+)?({_MONTH_YEAR})\s*(?:-|–|—|~|to|đến)\s*(?:tháng\s+)?({_MONTH_YEAR}|{_NOW})",
    re.IGNORECASE,
)
_SPLIT_RE = re.compile(r"\s*(?:\||•|–|—|\s-\s|,|\s+tại\s+|\s+at\s+)\s*", re.IGNORECASE)
_BULLET_RE = re.compile(r"^[\-•*+●○▪■◦]\s*")

_COMPANY_WORDS = ["công ty", "cty", "company", "corp", "jsc", "ltd", "tnhh", "inc", "group", "tập đoàn",
                  "solutions", "technology", "technologies", "software", "studio", "ngân hàng", "bank", "agency"]
_TITLE_WORDS = ["developer", "engineer", "lập trình", "kỹ sư", "intern", "thực tập", "nhân viên", "chuyên viên",
                "trưởng", "leader", "lead", "manager", "tester", "qa", "designer", "analyst", "devops",
                "architect", "consultant", "fresher", "junior", "senior", "giám đốc", "kế toán", "trợ lý"]
_SCHOOL_WORDS = ["đại học", "trường", "university", "college", "học viện", "cao đẳng", "academy", "institute",
                 "thpt", "high school", "school"]
_DEGREE_WORDS = ["cử nhân", "kỹ sư", "thạc sĩ", "tiến sĩ", "bachelor", "master", "chuyên ngành", "ngành",
                 "major", "degree", "gpa"]


def _field(value: str, confidence: float) -> ExtractedField | None:
    value = value.strip(" \t-–—|:,;.")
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
            if key.startswith(kw):
                return section
    return None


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
        if not _LINKEDIN_RE.match(m.group()) and not _GITHUB_RE.match(m.group()):
            contact.website_url = _field(m.group(), 0.7)
            break
    return contact


def _looks_like_name(line: str) -> bool:
    words = line.split()
    if not 2 <= len(words) <= 5 or any(ch.isdigit() for ch in line) or re.search(r"[@/:|]", line):
        return False
    if _has_any(line, _TITLE_WORDS) or _header_of(line):
        return False
    return all(w[0].isupper() for w in words if w[0].isalpha())


def _parse_name(head: list[str], lines: list[str]) -> ExtractedField | None:
    for line in (head or lines)[:8]:
        if _looks_like_name(line):
            return _field(line.title() if line.isupper() else line, 0.7)
    return None


def _parse_location(text: str) -> ExtractedField | None:
    if m := _LOCATION_RE.search(text):
        return _field(m.group(1), 0.8)
    for city in _CITIES:
        if re.search(rf"(?<!\w){re.escape(city)}(?!\w)", text, re.IGNORECASE):
            return _field(city, 0.5)
    return None


def _date_fields(m: re.Match) -> tuple[ExtractedField | None, ExtractedField | None]:
    start, end = m.group(1), m.group(2)
    if re.fullmatch(_NOW, end.strip(), re.IGNORECASE):
        end = "Hiện tại"
    return _field(re.sub(r"\s+", "", start), 0.85), _field(end if end == "Hiện tại" else re.sub(r"\s+", "", end), 0.85)


def _split_items(lines: list[str]) -> list[list[str]]:
    """
    Chia một mục (kinh nghiệm / học vấn) thành từng mục con, mỗi mục con bắt đầu ở dòng có khoảng thời gian.
    Dòng ngắn ngay trước dòng thời gian (vd tên công ty ở dòng riêng) được tính là tiêu đề của mục con mới.
    """
    items: list[list[str]] = []
    for line in lines:
        if _DATE_RANGE_RE.search(line):
            prev = items[-1] if items else None
            moved = []
            if prev and len(prev) > 1 and len(prev[-1]) <= 60 and not _BULLET_RE.match(prev[-1]) \
                    and not _DATE_RANGE_RE.search(prev[-1]):
                moved = [prev.pop()]
            items.append([*moved, line])
        elif items:
            items[-1].append(line)
        else:
            items.append([line])   # chữ trước dòng thời gian đầu tiên: gộp vào mục con đầu
    # Mục con đầu không có thời gian thì gộp với mục con kế tiếp (thường là tên công ty / trường)
    if len(items) > 1 and not any(_DATE_RANGE_RE.search(l) for l in items[0]):
        items[1] = items[0] + items[1]
        items.pop(0)
    return [item for item in items if any(l.strip() for l in item)]


def _header_parts(item: list[str]) -> tuple[list[str], re.Match | None]:
    """Các cụm trong 1-2 dòng tiêu đề của mục con (đã bỏ khoảng thời gian) và khoảng thời gian tìm được."""
    date_match, parts = None, []
    for line in item[:3]:
        if _BULLET_RE.match(line):
            break
        m = _DATE_RANGE_RE.search(line)
        if m and date_match is None:
            date_match = m
            line = line[:m.start()] + " " + line[m.end():]
        parts += [p for p in _SPLIT_RE.split(line) if len(p.strip(" ()[]:")) >= 2]
        if len(parts) >= 2 and date_match:
            break
    return [p.strip(" ()[]:") for p in parts], date_match


def _pick(parts: list[str], words: list[str], fallback_index: int) -> tuple[str, float]:
    for p in parts:
        if _has_any(p, words):
            return p, 0.8
    if len(parts) > fallback_index:
        return parts[fallback_index], 0.5
    return "", 0.0


def _parse_experiences(lines: list[str]) -> list[ParsedExperienceItem]:
    result = []
    for item in _split_items(lines):
        parts, date_match = _header_parts(item)
        company, c_conf = _pick(parts, _COMPANY_WORDS, 0)
        rest = [p for p in parts if p != company]
        title, t_conf = _pick(rest, _TITLE_WORDS, 0)
        start, end = _date_fields(date_match) if date_match else (None, None)
        result.append(ParsedExperienceItem(
            company=_field(company, c_conf) if company else None,
            job_title=_field(title, t_conf) if title else None,
            start_date=start, end_date=end, raw_text="\n".join(item),
        ))
    return result


def _parse_educations(lines: list[str]) -> list[ParsedEducationItem]:
    result = []
    for item in _split_items(lines):
        parts, date_match = _header_parts(item)
        school, s_conf = _pick(parts, _SCHOOL_WORDS, 0)
        rest = [p for p in parts if p != school]
        degree, d_conf = _pick(rest, _DEGREE_WORDS, 0)
        start, end = _date_fields(date_match) if date_match else (None, None)
        result.append(ParsedEducationItem(
            school=_field(school, s_conf) if school else None,
            degree=_field(degree, d_conf) if degree else None,
            start_date=start, end_date=end, raw_text="\n".join(item),
        ))
    return result


def _parse_skills(skill_lines: list[str], full_text: str, dictionary: dict[str, str]) -> list[ParsedSkillItem]:
    source = "\n".join(skill_lines) if skill_lines else full_text
    confidence = 0.9 if skill_lines else 0.6
    items = {normalize_skill(n): ParsedSkillItem(name=n, confidence=confidence) for n in find_skills(source, dictionary)}
    # Kỹ năng ngoài danh mục (vd "Giao tiếp", "Figma") chỉ lấy trong mục kỹ năng, mỗi ý ngắn là một kỹ năng
    for line in skill_lines:
        line = _BULLET_RE.sub("", line)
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
    sections = _split_sections(lines)
    body = sections.body

    experiences = _parse_experiences(body.get("experience", []))
    educations = _parse_educations(body.get("education", []))
    full_name = _parse_name(sections.head, lines)

    warnings = []
    if used_ocr:
        warnings.append("CV được đọc bằng nhận dạng chữ (OCR) nên có thể sai chính tả, hãy kiểm tra lại trước khi lưu.")
    if not body:
        warnings.append("Không nhận ra các mục của CV (kinh nghiệm, học vấn...), chỉ điền được thông tin liên hệ và kỹ năng.")
    elif not experiences:
        warnings.append("Không tìm thấy mục kinh nghiệm làm việc trong CV.")
    if full_name is None:
        warnings.append("Không nhận ra họ tên, hãy nhập lại.")

    return ParsedCvResponse(
        raw_text=text.strip()[:MAX_RAW_TEXT_CHARS],
        contact=_parse_contact(text),
        full_name=full_name,
        location=_parse_location("\n".join(sections.head) or text),
        educations=educations,
        experiences=experiences,
        skills=_parse_skills(body.get("skills", []), text, dictionary),
        summary_text="\n".join(body.get("summary", [])),
        warnings=warnings,
    )
