"""
Nhờ LLM (Ollama) đọc thêm CV khi bộ luật trong cv_parser.py đọc được ít (tiêu đề mục lạ, bố cục hai cột
làm lộn thứ tự dòng...).

  1. Hỏi    - LLM nhận chữ của CV, trả về một object JSON theo khuôn cố định (EXTRACTION_SCHEMA).
  2. Kiểm   - mọi giá trị phải có nguyên văn trong chữ của CV (so sau khi bỏ khác biệt hoa/thường, khoảng
              trắng, kiểu gạch ngang); giá trị không có bị bỏ, mô tả chỉ giữ những dòng có trong CV.
              Nhờ vậy LLM không thể thêm thông tin mà file không có.
  3. Gộp    - giá trị bộ luật đã đọc được giữ nguyên, LLM chỉ điền chỗ trống; danh sách (kinh nghiệm,
              học vấn...) chỉ được thay khi LLM đọc được nhiều mục hơn.

Ollama lỗi / quá thời gian thì trả nguyên kết quả của bộ luật kèm một cảnh báo.
"""
from __future__ import annotations

import json
import logging
import re
import unicodedata
from typing import Literal

from app.schemas import (
    ExtractedField,
    ParsedActivityItem,
    ParsedAwardItem,
    ParsedCertificationItem,
    ParsedCvResponse,
    ParsedEducationItem,
    ParsedExperienceItem,
    ParsedLanguageItem,
    ParsedProjectItem,
    ParsedSkillItem,
)
from app.services.cv_parser import (
    WARN_NO_EXPERIENCE,
    WARN_NO_NAME,
    WARN_NO_SECTIONS,
)
from app.services.llm import LlmClient, LlmUnavailableError
from app.services.text_utils import normalize_skill

logger = logging.getLogger("worklify.cv_llm_extractor")

LlmMode = Literal["auto", "on", "off"]

MAX_CV_CHARS = 6000          # giữ prompt vừa num_ctx của model nhỏ
LLM_CONFIDENCE = 0.6
LLM_OPTIONS = {"temperature": 0, "num_ctx": 8192, "num_predict": 2048}

WARN_LLM_FAILED = "Không dùng được AI để đọc kỹ hơn lúc này, kết quả chỉ dựa trên bộ luật đọc CV."
WARN_LLM_USED = "Một số mục được AI đọc thêm và đã đối chiếu với nội dung file, hãy kiểm tra kỹ các mục này."
WARN_LLM_DISCARDED = "AI đề xuất {n} giá trị không có trong file nên đã bị bỏ qua."

EXTRACTION_SCHEMA = {
    "full_name": "", "job_title": "", "email": "", "phone": "", "address": "", "summary": "",
    "experiences": [{"company": "", "job_title": "", "start_date": "", "end_date": "", "description": ""}],
    "educations": [{"school": "", "degree": "", "start_date": "", "end_date": "", "gpa": "", "description": ""}],
    "skills": [""],
    "languages": [{"name": "", "level": ""}],
    "certifications": [{"name": "", "issuer": "", "date": ""}],
    "projects": [{"name": "", "role": "", "start_date": "", "end_date": "", "description": ""}],
    "activities": [{"organization": "", "role": "", "start_date": "", "end_date": "", "description": ""}],
    "awards": [{"title": "", "issuer": "", "date": ""}],
    "hobbies": [""],
}

SYSTEM_PROMPT = f"""Bạn là công cụ trích xuất dữ liệu từ CV. Chữ của CV được lấy từ file PDF nên thứ tự dòng có thể bị lộn (CV hai cột).
Trả về DUY NHẤT một object JSON đúng khuôn sau:
{json.dumps(EXTRACTION_SCHEMA, ensure_ascii=False)}
QUY TẮC BẮT BUỘC:
- Chép NGUYÊN VĂN từ CV, giữ nguyên dấu tiếng Việt. Không dịch, không viết lại, không tóm tắt, không sửa chính tả.
- Thông tin nào CV không có thì để "" hoặc []. TUYỆT ĐỐI không bịa thêm.
- job_title là chức danh ghi ở đầu CV (thường ngay dưới họ tên).
- description gồm các dòng mô tả, mỗi dòng cách nhau bằng \\n; không lặp lại tên công ty, chức danh, thời gian.
- Ngày giữ như trong CV (vd "03/2022", "2020"); nếu đang làm thì end_date là "Hiện tại".
- skills là các kỹ năng, mỗi phần tử một kỹ năng; ngoại ngữ đưa vào languages, không đưa vào skills."""

_DASHES = str.maketrans({"–": "-", "—": "-", "‐": "-", "−": "-", "’": "'", "“": '"', "”": '"'})
_NOW_RE = re.compile(r"(?<!\w)(?:hiện tại|hiện nay|nay|present|now|current)(?!\w)", re.IGNORECASE)
_EMAIL_RE = re.compile(r"^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$")
_BULLET_RE = re.compile(r"^[\-•*+●○▪■◦►▸➢➤✓✔◆]\s*")


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFC", text).translate(_DASHES).lower()
    return re.sub(r"\s+", " ", text).strip()


class _Grounder:
    """Kiểm tra một giá trị có nguyên văn trong chữ của CV không (bỏ qua hoa/thường, khoảng trắng, xuống dòng)."""

    def __init__(self, raw_text: str):
        self._text = _norm(raw_text)
        self._compact = re.sub(r"\s+", "", self._text)
        self._has_now = bool(_NOW_RE.search(self._text))
        self.discarded = 0

    def value(self, value, min_len: int = 2) -> str:
        if not isinstance(value, (str, int, float)) or isinstance(value, bool):
            return ""
        text = str(value).strip().strip(" -–—|:,;")
        if not text:
            return ""
        normalized = _norm(text)
        if len(normalized) >= min_len and (normalized in self._text
                                           or re.sub(r"\s+", "", normalized) in self._compact):
            return text
        self.discarded += 1
        return ""

    def date(self, value) -> str:
        if isinstance(value, str) and _NOW_RE.fullmatch(value.strip()) and self._has_now:
            return "Hiện tại"
        return self.value(value, min_len=4)

    def lines(self, value) -> str:
        """Mô tả: chỉ giữ những dòng có trong CV."""
        if isinstance(value, list):
            value = "\n".join(str(v) for v in value if isinstance(v, (str, int, float)))
        if not isinstance(value, str):
            return ""
        kept = []
        for line in value.splitlines():
            line = _BULLET_RE.sub("", line.strip()).strip()
            if line and (grounded := self.value(line, min_len=3)):
                kept.append(grounded)
        return "\n".join(kept)


def _field(value: str) -> ExtractedField | None:
    return ExtractedField(value=value, confidence=LLM_CONFIDENCE, source="LLM") if value else None


def _items(data: dict, key: str) -> list[dict]:
    value = data.get(key)
    return [v for v in value if isinstance(v, dict)] if isinstance(value, list) else []


def _strings(data: dict, key: str) -> list:
    value = data.get(key)
    return value if isinstance(value, list) else []


def llm_to_parsed(data: dict, raw_text: str) -> tuple[ParsedCvResponse, int]:
    """JSON của LLM -> ParsedCvResponse chỉ gồm giá trị có trong CV. Trả kèm số giá trị bị bỏ."""
    g = _Grounder(raw_text)

    experiences = []
    for e in _items(data, "experiences"):
        item = ParsedExperienceItem(
            company=_field(g.value(e.get("company"))), job_title=_field(g.value(e.get("job_title"))),
            start_date=_field(g.date(e.get("start_date"))), end_date=_field(g.date(e.get("end_date"))),
            description=g.lines(e.get("description")),
        )
        if item.company or item.job_title:
            experiences.append(item)
    educations = []
    for e in _items(data, "educations"):
        item = ParsedEducationItem(
            school=_field(g.value(e.get("school"))), degree=_field(g.value(e.get("degree"))),
            start_date=_field(g.date(e.get("start_date"))), end_date=_field(g.date(e.get("end_date"))),
            gpa=_field(g.value(e.get("gpa"), min_len=1)), description=g.lines(e.get("description")),
        )
        if item.school or item.degree:
            educations.append(item)
    projects = []
    for p in _items(data, "projects"):
        item = ParsedProjectItem(
            name=_field(g.value(p.get("name"))), role=_field(g.value(p.get("role"))),
            start_date=_field(g.date(p.get("start_date"))), end_date=_field(g.date(p.get("end_date"))),
            description=g.lines(p.get("description")),
        )
        if item.name:
            projects.append(item)
    activities = []
    for a in _items(data, "activities"):
        item = ParsedActivityItem(
            organization=_field(g.value(a.get("organization"))), role=_field(g.value(a.get("role"))),
            start_date=_field(g.date(a.get("start_date"))), end_date=_field(g.date(a.get("end_date"))),
            description=g.lines(a.get("description")),
        )
        if item.organization or item.role:
            activities.append(item)
    languages = [
        ParsedLanguageItem(name=name, level=_field(g.value(l.get("level"), min_len=1)))
        for l in _items(data, "languages") if (name := _field(g.value(l.get("name"))))
    ]
    certifications = [
        ParsedCertificationItem(name=name, issuer=_field(g.value(c.get("issuer"))), date=_field(g.date(c.get("date"))))
        for c in _items(data, "certifications") if (name := _field(g.value(c.get("name"))))
    ]
    awards = [
        ParsedAwardItem(title=title, issuer=_field(g.value(a.get("issuer"))), date=_field(g.date(a.get("date"))))
        for a in _items(data, "awards") if (title := _field(g.value(a.get("title"))))
    ]
    skills = [ParsedSkillItem(name=name, confidence=0.5)
              for s in _strings(data, "skills") if (name := g.value(s)) and len(name) <= 40]
    hobbies = [h for s in _strings(data, "hobbies") if (h := g.value(s)) and len(h) <= 50]

    email = g.value(data.get("email"))
    contact = {"email": _field(email if _EMAIL_RE.match(email) else "")}
    phone = g.value(data.get("phone"))
    if phone and len(re.sub(r"\D", "", phone)) >= 9:
        contact["phone"] = _field(re.sub(r"[\s.\-]", "", phone))

    parsed = ParsedCvResponse(
        raw_text="", contact=contact,
        full_name=_field(g.value(data.get("full_name"))), job_title=_field(g.value(data.get("job_title"))),
        location=_field(g.value(data.get("address"))),
        summary_text=g.lines(data.get("summary")),
        experiences=experiences, educations=educations, skills=skills, languages=languages,
        certifications=certifications, projects=projects, activities=activities, awards=awards, hobbies=hobbies,
        warnings=[],
    )
    return parsed, g.discarded


def rules_found_little(cv: ParsedCvResponse) -> bool:
    """Bộ luật đọc được ít: thiếu họ tên, không có kinh nghiệm lẫn học vấn, hoặc kinh nghiệm thiếu cả công ty và chức danh."""
    if cv.full_name is None or (not cv.experiences and not cv.educations):
        return True
    return any(e.company is None and e.job_title is None for e in cv.experiences)


def _fill_item(rule_item, llm_item):
    """Điền các trường còn trống của một mục con bằng giá trị của LLM."""
    updates = {}
    for name, value in rule_item:
        llm_value = getattr(llm_item, name, None)
        if (value is None or value == "") and llm_value not in (None, ""):
            updates[name] = llm_value
    return rule_item.model_copy(update=updates) if updates else rule_item


def _merge_list(rule_items: list, llm_items: list) -> list:
    if len(llm_items) > len(rule_items):
        return llm_items
    if len(llm_items) == len(rule_items):
        return [_fill_item(r, l) for r, l in zip(rule_items, llm_items)]
    return rule_items


def merge(rule: ParsedCvResponse, llm: ParsedCvResponse) -> ParsedCvResponse:
    contact = rule.contact.model_copy(update={
        k: v for k, v in llm.contact if v is not None and getattr(rule.contact, k) is None
    })
    known_skills = {normalize_skill(s.name) for s in rule.skills}
    extra_skills = [s for s in llm.skills if normalize_skill(s.name) and normalize_skill(s.name) not in known_skills]
    merged = rule.model_copy(update={
        "contact": contact,
        "full_name": rule.full_name or llm.full_name,
        "job_title": rule.job_title or llm.job_title,
        "location": rule.location or llm.location,
        "summary_text": rule.summary_text or llm.summary_text,
        "experiences": _merge_list(rule.experiences, llm.experiences),
        "educations": _merge_list(rule.educations, llm.educations),
        "projects": _merge_list(rule.projects, llm.projects),
        "activities": _merge_list(rule.activities, llm.activities),
        "certifications": _merge_list(rule.certifications, llm.certifications),
        "awards": _merge_list(rule.awards, llm.awards),
        "languages": _merge_list(rule.languages, llm.languages),
        "skills": rule.skills + list({normalize_skill(s.name): s for s in extra_skills}.values()),
        "hobbies": rule.hobbies or llm.hobbies,
    })
    # Bỏ cảnh báo mà LLM đã giải quyết
    resolved = set()
    if merged.full_name:
        resolved.add(WARN_NO_NAME)
    if merged.experiences:
        resolved.add(WARN_NO_EXPERIENCE)
    if merged.experiences or merged.educations:
        resolved.add(WARN_NO_SECTIONS)
    return merged.model_copy(update={"warnings": [w for w in rule.warnings if w not in resolved]})


class CvLlmExtractor:
    def __init__(self, llm: LlmClient, enabled: bool = True):
        self._llm = llm
        self._enabled = enabled

    def should_run(self, rule: ParsedCvResponse, mode: LlmMode) -> bool:
        if not self._enabled or mode == "off":
            return False
        return mode == "on" or rules_found_little(rule)

    def refine(self, rule: ParsedCvResponse, text: str, mode: LlmMode = "auto") -> ParsedCvResponse:
        """Kết quả bộ luật, được LLM điền thêm nếu cần. Không bao giờ ném lỗi vì LLM."""
        if not self.should_run(rule, mode):
            return rule
        try:
            data = self._llm.chat_json(SYSTEM_PROMPT, f"Nội dung CV:\n<<<\n{text.strip()[:MAX_CV_CHARS]}\n>>>",
                                       options=LLM_OPTIONS)
            llm, discarded = llm_to_parsed(data, text)
            merged = merge(rule, llm)
        except LlmUnavailableError as exc:
            logger.warning("Không dùng được LLM để đọc CV: %s", exc)
            return rule.model_copy(update={"warnings": [*rule.warnings, WARN_LLM_FAILED]})
        except Exception:  # lỗi bất ngờ (client lạ, JSON của LLM sai kiểu...) cũng không được làm hỏng request
            logger.exception("Lỗi khi dùng LLM để đọc CV, giữ kết quả bộ luật")
            return rule.model_copy(update={"warnings": [*rule.warnings, WARN_LLM_FAILED]})

        changed = merged.model_dump(exclude={"warnings"}) != rule.model_dump(exclude={"warnings"})
        warnings = list(merged.warnings)
        if changed:
            warnings.append(WARN_LLM_USED)
        if discarded:
            warnings.append(WARN_LLM_DISCARDED.format(n=discarded))
        logger.info("LLM đọc CV: %s, bỏ %d giá trị không có trong file", "có bổ sung" if changed else "không bổ sung",
                    discarded)
        return merged.model_copy(update={
            "warnings": warnings,
            "extraction_method": "RULE_BASED+LLM" if changed else rule.extraction_method,
        })
