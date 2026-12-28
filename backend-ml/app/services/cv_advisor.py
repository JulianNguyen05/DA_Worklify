"""
Agent gợi ý sửa CV theo JD.

Quy trình (mỗi bước dùng một "công cụ" và kết quả của bước trước):
  1. Đánh giá   - CvJdScorer chấm hồ sơ hiện tại: điểm, kỹ năng khớp / còn thiếu.
  2. Đề xuất    - LLM (Ollama) viết lại phần giới thiệu và mô tả kinh nghiệm/dự án cho sát JD,
                  chỉ được diễn đạt lại thông tin có sẵn và chỉ nhắc tới kỹ năng ứng viên thật sự có.
  3. Tự sửa     - gợi ý nào tự thêm thông tin hồ sơ không có (bịa đặt) thì cắt bỏ câu/dòng chứa thông tin đó;
                  nếu cắt xong không còn gì dùng được thì gửi lại LLM kèm phản hồi "không được nhắc tới X"
                  để viết lại, tối đa MAX_REVISIONS lần. "Bịa đặt" gồm:
                    - kỹ năng ứng viên không có;
                    - chi tiết chép từ JD mà hồ sơ không có (vd JD nói "hệ thống thanh toán", hồ sơ thì không);
                    - con số không có trong hồ sơ (số năm, số người dùng, phần trăm...).
  4. Kiểm chứng - ghép từng gợi ý vào hồ sơ rồi chấm lại bằng CvJdScorer. Loại gợi ý trỏ tới mục không tồn
                  tại, không thay đổi gì, vẫn còn bịa kỹ năng, hoặc làm điểm giảm. Tính điểm dự kiến khi
                  áp dụng mọi gợi ý còn lại.
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field

from app.schemas import (
    CvAdviceRequest,
    CvAdviceResponse,
    CvInput,
    CvSection,
    CvSuggestion,
)
from app.services.llm import LlmClient
from app.services.scorer import CvJdScorer
from app.services.skills import find_skills
from app.services.text_utils import clean_text, normalize_skill, tokenize

logger = logging.getLogger("worklify.cv_advisor")

MAX_SECTIONS_FOR_LLM = 6       # giữ prompt ngắn để model nhỏ chạy nhanh và không bị rối
MAX_SECTION_CHARS = 900
MAX_JD_CHARS = 2500
MAX_SUGGESTED_CHARS = 1200
MIN_SCORE_GAIN = -0.5          # cho phép dao động rất nhỏ do làm tròn
MAX_SKILL_ADVICE = 5
MAX_REVISIONS = 1              # số lần gửi lại LLM để sửa gợi ý bịa kỹ năng / làm mất ý
MAX_STRIPPED_RATIO = 1 / 3     # cắt câu bịa kỹ năng tối đa 1/3 số câu, nhiều hơn thì cho LLM viết lại
MIN_CONTENT_COVERAGE = 0.4     # bản viết lại phải giữ >= 40% từ ngữ nội dung của bản gốc
MIN_TOKENS_FOR_COVERAGE = 8    # bản gốc ngắn hơn thì không kiểm tra (vd phần giới thiệu 1 câu)
_NUMBER_RE = re.compile(r"\d+(?:[.,]\d+)?")

# Từ phổ biến không mang nội dung, bỏ qua khi so độ giữ ý (tiếng Việt tách theo âm tiết)
STOPWORDS = {
    "và", "các", "của", "cho", "có", "là", "được", "để", "với", "trong", "một", "những", "này", "khi", "đã",
    "bằng", "từ", "theo", "như", "lên", "ra", "vào", "về", "the", "and", "for", "with", "of", "to", "in",
}

# Từ ngữ chuyên môn chung, được phép lấy từ JD để diễn đạt lại việc ứng viên đã làm ("xây dựng REST API",
# "tối ưu hiệu năng"). Từ nào của JD không nằm ở đây và hồ sơ không có (vd "thanh toán", "ngân hàng")
# là chi tiết về lĩnh vực / sản phẩm của nhà tuyển dụng, đưa vào CV là bịa. So theo âm tiết vì tokenize tách vậy.
GENERIC_TERMS = """
phát triển xây dựng thiết kế triển khai tối ưu hiệu năng hiệu suất hiệu quả cải thiện nâng cao bảo trì vận hành
quản lý kiểm thử kiểm tra sửa lỗi xử lý tích hợp phân tích nghiên cứu hỗ trợ phối hợp làm việc nhóm tham gia
thực hiện đảm bảo chất lượng ổn định mở rộng bảo mật an toàn hệ thống ứng dụng chức năng tính năng mô đun dịch vụ
sản phẩm dữ liệu cơ sở giao diện người dùng khách hàng dự án yêu cầu nghiệp vụ tài liệu quy trình công nghệ kỹ thuật
kỹ năng kinh nghiệm năm lập trình viên kỹ sư chuyên viên nhân viên vị trí ứng tuyển công việc mã nguồn truy vấn
kiến trúc cấu trúc mô hình theo dõi giám sát lỗi tài nguyên tốc độ thời gian phản hồi chuẩn hoá thành thạo nắm vững
kiến thức hiểu biết khả năng giao tiếp trách nhiệm chủ động đội ngũ hiện đại chuyên nghiệp nhanh chóng chính cao tốt
mới sạch rõ ràng
backend frontend fullstack full stack developer engineer senior junior intern web website mobile server client api
rest restful endpoint code source module service system application feature database data user customer product
project team work experience develop design build deploy implement optimize performance maintain support integrate
test review scalable secure clean architecture query bug fix log
"""
GENERIC_SYLLABLES = set(GENERIC_TERMS.split())

SECTION_LABELS = {"summary": "Giới thiệu bản thân", "experience": "Kinh nghiệm", "project": "Dự án"}

SYSTEM_PROMPT = """Bạn là chuyên gia tư vấn tuyển dụng, giúp ứng viên viết lại CV cho phù hợp với một tin tuyển dụng.
QUY TẮC BẮT BUỘC:
- Chỉ diễn đạt lại, sắp xếp lại, nhấn mạnh thông tin ĐÃ CÓ trong CV. TUYỆT ĐỐI KHÔNG bịa thêm công ty, chức danh, con số, năm kinh nghiệm, dự án hay kỹ năng mà CV không nhắc tới.
- Chỉ được nhắc tới các kỹ năng/công nghệ nằm trong danh sách "KỸ NĂNG ĐƯỢC PHÉP NHẮC TỚI". Các kỹ năng trong danh sách "CẤM NHẮC TỚI" không được xuất hiện trong nội dung viết lại dưới bất kỳ hình thức nào.
- Ưu tiên dùng đúng thuật ngữ của tin tuyển dụng cho những việc ứng viên ĐÃ làm (vd "xây dựng REST API", "tối ưu hiệu năng").
- KHÔNG chép lĩnh vực, sản phẩm, khách hàng hay con số của tin tuyển dụng vào CV. Vd JD nói "hệ thống thanh toán", "ngân hàng", "1 triệu người dùng" mà CV không nói thì không được viết những cụm đó.
- Kỹ năng ứng viên còn thiếu chỉ được đưa vào "skill_advice" dưới dạng lời khuyên.
- Viết tiếng Việt, ngắn gọn, chuyên nghiệp. Mô tả kinh nghiệm/dự án viết thành các gạch đầu dòng bắt đầu bằng "- ".
- Viết lại THEO TỪNG Ý: nội dung gốc có bao nhiêu ý (gạch đầu dòng hoặc câu) thì bản viết lại có đúng bấy nhiêu gạch đầu dòng, cùng thứ tự, mỗi gạch đầu dòng tương ứng một ý gốc. Không gộp, không bỏ, không thêm ý mới.
- Chỉ trả về MỘT object JSON đúng cấu trúc được yêu cầu, không kèm giải thích nào khác.

VÍ DỤ VIẾT LẠI ĐÚNG (JD yêu cầu "xây dựng REST API, tối ưu hiệu năng"; ứng viên có Java, MySQL):
Gốc:
- Làm chức năng quản lý đơn hàng bằng Java
- Sửa mấy câu SQL bị chậm
Viết lại:
- Phát triển chức năng quản lý đơn hàng và các REST API liên quan bằng Java
- Tối ưu hiệu năng truy vấn MySQL, khắc phục các câu truy vấn chậm
(Giữ đủ 2 ý, cùng thứ tự, chỉ dùng kỹ năng ứng viên có, dùng thuật ngữ của JD.)"""

RESPONSE_SCHEMA = {
    "suggestions": [{"key": "một key trong danh sách mục", "suggested": "nội dung viết lại", "reason": "vì sao sửa"}],
    "skill_advice": ["lời khuyên về kỹ năng còn thiếu"],
}


@dataclass
class _Guard:
    """Phát hiện thông tin bịa trong nội dung LLM viết lại (so với hồ sơ gốc và JD)."""

    skill_map: dict[str, str]
    known_keys: set[str]       # kỹ năng ứng viên thật sự có (khoá chuẩn hoá)
    source_tokens: set[str]    # mọi từ trong hồ sơ gốc
    jd_text: str
    jd_tokens: set[str] = field(init=False)
    jd_bigrams: set[tuple[str, str]] = field(init=False)

    def __post_init__(self):
        jd = tokenize(self.jd_text)
        self.jd_tokens = set(jd)
        self.jd_bigrams = set(zip(jd, jd[1:]))

    def problems(self, text: str) -> list[str]:
        """Danh sách thông tin bịa trong text: kỹ năng không có, cụm từ chép từ JD, con số lạ."""
        found = [s for s in find_skills(text, self.skill_map) if normalize_skill(s) not in self.known_keys]
        run: list[str] = []
        for token in [*tokenize(text), None]:
            if token is not None and self._borrowed(token):
                run.append(token)
                continue
            # Gom các từ bịa liền nhau thành một cụm ("thanh toán"); bỏ cụm là tên kỹ năng (đã xét ở trên)
            if self._is_problem(run) and normalize_skill("".join(run)) not in self.skill_map:
                found.append(" ".join(run))
            run = []
        return list(dict.fromkeys(found))

    def _is_problem(self, run: list[str]) -> bool:
        """
        Tiếng Việt tách theo âm tiết nên một âm tiết trùng JD chưa chắc là chép (vd "khắc phục" và "phục vụ"
        cùng có "phục"). Chỉ coi là chép khi cụm có hai âm tiết liền nhau giống JD ("thanh toán"),
        hoặc là con số, hoặc là một từ tiếng Anh dài (vd "fintech").
        """
        if not run:
            return False
        if any(_NUMBER_RE.fullmatch(t) for t in run):
            return True
        if any(pair in self.jd_bigrams for pair in zip(run, run[1:])):
            return True
        return len(run) == 1 and run[0].isascii() and len(run[0]) >= 4

    def _borrowed(self, token: str) -> bool:
        if token in self.source_tokens:
            return False
        if _NUMBER_RE.fullmatch(token):
            return True    # con số hồ sơ không có: số năm, số người dùng...
        return (token in self.jd_tokens and len(token) >= 2
                and token not in GENERIC_SYLLABLES and token not in STOPWORDS)


@dataclass
class _Candidate:
    key: str
    section: CvSection
    suggested: str
    reason: str


def _section_key(section: CvSection) -> str:
    return "summary" if section.type == "summary" else f"{section.type}:{section.id}"


def _cv_text(sections: list[CvSection], skills: list[str], context: str) -> str:
    lines = []
    for s in sections:
        body = clean_text(s.text)
        if body:
            lines.append(f"{s.title}: {body}" if s.title else body)
    if skills:
        lines.append("Kỹ năng: " + ", ".join(skills))
    if context.strip():
        lines.append(clean_text(context))
    return "\n".join(line for line in lines if line.strip())


class CvAdvisor:
    def __init__(self, scorer: CvJdScorer, llm: LlmClient):
        self._scorer = scorer
        self._llm = llm

    def advise(self, request: CvAdviceRequest) -> CvAdviceResponse:
        sections = [s for s in request.sections if clean_text(s.text) or s.type == "summary"]
        base_cv = self._cv(request, sections, {})

        # 1. Đánh giá hồ sơ hiện tại
        current = self._scorer.score_batch(request.jd, [base_cv])[0]

        # Kỹ năng ứng viên thật sự có: khai báo + đã nhắc tới trong hồ sơ hiện tại
        skill_map = self._scorer.skill_dictionary(extra=[*request.skills, *request.jd.required_skills])
        known_names = list(dict.fromkeys([*request.skills, *find_skills(base_cv.text, skill_map)]))
        known_keys = {normalize_skill(s) for s in known_names}
        forbidden = [s for s in current.missing_skills if normalize_skill(s) not in known_keys]
        source_tokens = set(tokenize(base_cv.text))
        if request.years_of_experience is not None:
            source_tokens |= {f"{request.years_of_experience:g}", str(round(request.years_of_experience))}
        guard = _Guard(skill_map, known_keys, source_tokens, clean_text(request.jd.text))

        # 2. LLM đề xuất
        editable = self._pick_sections(sections)
        raw = self._llm.chat_json(SYSTEM_PROMPT, self._build_prompt(request, editable, current, known_names, forbidden))
        candidates, invalid = self._parse_suggestions(raw, editable)
        honest, fabricated = self._split_fabricated(candidates, guard)

        # 3. Tự sửa: gửi lại những gợi ý bịa kỹ năng kèm phản hồi cụ thể
        fabricated_count, recovered = len(fabricated), 0
        for _ in range(MAX_REVISIONS):
            if not fabricated:
                break
            retry_sections = [c.section for c, _ in fabricated]
            feedback = sorted({item for _, items in fabricated for item in items})
            raw_retry = self._llm.chat_json(
                SYSTEM_PROMPT,
                self._build_prompt(request, retry_sections, current, known_names, forbidden,
                                   retry=True, feedback=feedback),
            )
            retried, _ = self._parse_suggestions(raw_retry, retry_sections)
            honest_retry, fabricated = self._split_fabricated(retried, guard)
            honest += honest_retry
            recovered += len(honest_retry)

        # 4. Kiểm chứng bằng cách chấm lại
        kept, worse = self._verify(request, sections, current.score, honest)
        projected = current.score
        if kept:
            projected = self._scorer.score_batch(
                request.jd, [self._cv(request, sections, {c.key: c.suggested for c, _ in kept})])[0].score

        return CvAdviceResponse(
            current_score=current.score,
            projected_score=max(projected, current.score),
            matched_skills=current.matched_skills,
            missing_skills=current.missing_skills,
            suggestions=[
                CvSuggestion(
                    section_type=c.section.type, section_id=c.section.id,
                    title=c.section.title or SECTION_LABELS[c.section.type],
                    original=c.section.text, suggested=c.suggested, reason=c.reason, score_gain=round(gain, 1),
                )
                for c, gain in kept
            ],
            skill_advice=self._skill_advice(raw, current.missing_skills),
            discarded_suggestions=invalid + (fabricated_count - recovered) + worse,
            llm_model=self._llm.model,
            scoring_model=self._scorer.model_version,
        )

    # ------------------------------------------------------------------ prompt

    @staticmethod
    def _pick_sections(sections: list[CvSection]) -> list[CvSection]:
        order = {"summary": 0, "experience": 1, "project": 2}
        return sorted(sections, key=lambda s: order[s.type])[:MAX_SECTIONS_FOR_LLM]

    @staticmethod
    def _build_prompt(request: CvAdviceRequest, editable: list[CvSection], current,
                      known: list[str], forbidden: list[str], retry: bool = False,
                      feedback: list[str] | None = None) -> str:
        jd_text = clean_text(request.jd.text)[:MAX_JD_CHARS]
        items = [
            {
                "key": _section_key(s),
                "loai": SECTION_LABELS[s.type],
                "tieu_de": s.title,
                "noi_dung_hien_tai": clean_text(s.text)[:MAX_SECTION_CHARS] or "(đang để trống)",
            }
            for s in editable
        ]
        parts = [
            f"TIN TUYỂN DỤNG:\n{jd_text}",
            f"KỸ NĂNG ĐƯỢC PHÉP NHẮC TỚI (ứng viên thật sự có): {', '.join(known) or 'không có'}",
            f"CẤM NHẮC TỚI (JD yêu cầu nhưng ứng viên chưa có): {', '.join(forbidden) or 'không có'}",
            f"CÁC MỤC TRONG CV CÓ THỂ VIẾT LẠI:\n{json.dumps(items, ensure_ascii=False, indent=1)}",
        ]
        if retry:
            problem = (f"tự thêm thông tin hồ sơ không có ({', '.join(feedback)})" if feedback
                       else "làm mất các ý chính của nội dung hiện tại")
            parts.append(
                f"LẦN TRƯỚC bạn đã viết lại các mục trên nhưng {problem}. Hãy viết lại: GIỮ ĐỦ mọi ý trong "
                "nội dung hiện tại (chỉ diễn đạt lại cho chuyên nghiệp, sát JD hơn), KHÔNG nhắc tới kỹ năng "
                "trong danh sách CẤM và KHÔNG thêm chi tiết, con số mà nội dung hiện tại không có."
            )
        else:
            parts.append(
                "Hãy viết lại những mục cần cải thiện nhất (tối đa một gợi ý cho mỗi key, bỏ qua mục đã tốt). "
                "Nếu mục 'summary' đang để trống, hãy viết mới dựa trên các kinh nghiệm/dự án có sẵn."
            )
        parts.append(f"Trả về JSON theo đúng cấu trúc: {json.dumps(RESPONSE_SCHEMA, ensure_ascii=False)}")
        return "\n\n".join(parts)

    # ------------------------------------------------------------- validation

    @staticmethod
    def _parse_suggestions(raw: dict, editable: list[CvSection]) -> tuple[list[_Candidate], int]:
        by_key = {_section_key(s): s for s in editable}
        seen, candidates, invalid = set(), [], 0
        items = raw.get("suggestions") if isinstance(raw.get("suggestions"), list) else []
        for item in items:
            if not isinstance(item, dict):
                invalid += 1
                continue
            key = str(item.get("key", "")).strip()
            suggested = clean_text(str(item.get("suggested", "")))[:MAX_SUGGESTED_CHARS].strip()
            section = by_key.get(key)
            # Bỏ gợi ý không thay đổi gì, kể cả khi chỉ khác dấu câu / gạch đầu dòng
            unchanged = section is not None and tokenize(clean_text(suggested)) == tokenize(clean_text(section.text))
            if section is None or key in seen or not suggested or unchanged:
                invalid += 1
                continue
            seen.add(key)
            reason = clean_text(str(item.get("reason", ""))).strip() or "Viết lại cho sát yêu cầu công việc hơn."
            candidates.append(_Candidate(key, section, suggested, reason))
        return candidates, invalid

    @staticmethod
    def _strip_problems(text: str, guard: _Guard, original: str = "") -> str | None:
        """
        Bỏ các dòng / câu có thông tin bịa. Trả về None nếu phải bỏ quá MAX_STRIPPED_RATIO số câu:
        khi đó phần còn lại thường mất ý chính, nên để LLM viết lại.

        Nếu LLM viết lại đúng 1-1 theo từng dòng (cùng số dòng với bản gốc) thì dòng bịa được thay bằng
        dòng gốc tương ứng thay vì xoá, để không mất ý của dòng đó.
        """
        lines = [line for line in text.splitlines() if line.strip(" -•")]
        orig_lines = [line.strip() for line in clean_text(original).splitlines() if line.strip(" -•")]
        if len(orig_lines) > 1 and len(lines) == len(orig_lines):
            fixed = []
            for line, orig in zip(lines, orig_lines):
                if guard.problems(line):
                    bullet = line.lstrip().startswith(("-", "•")) and not orig.startswith(("-", "•"))
                    line = f"- {orig}" if bullet else orig
                fixed.append(line)
            return "\n".join(fixed).strip()

        kept_lines, total, removed = [], 0, 0
        for line in text.splitlines():
            sentences = [s for s in re.split(r"(?<=[.!?;])\s+", line) if s.strip(" -•")]
            total += len(sentences)
            kept = [s for s in sentences if not guard.problems(s)]
            removed += len(sentences) - len(kept)
            if kept:
                kept_lines.append(" ".join(kept).strip())
        if not total or removed / total > MAX_STRIPPED_RATIO:
            return None
        return "\n".join(kept_lines).strip()

    @staticmethod
    def _content_tokens(text: str) -> set[str]:
        return {t for t in tokenize(clean_text(text)) if len(t) >= 2 and t not in STOPWORDS}

    @classmethod
    def _keeps_content(cls, original: str, suggested: str) -> bool:
        """Bản viết lại phải giữ lại phần lớn ý của bản gốc (không áp dụng khi bản gốc quá ngắn hoặc trống)."""
        orig = cls._content_tokens(original)
        if len(orig) < MIN_TOKENS_FOR_COVERAGE:
            return True
        return len(orig & cls._content_tokens(suggested)) / len(orig) >= MIN_CONTENT_COVERAGE

    @classmethod
    def _split_fabricated(cls, candidates: list[_Candidate], guard: _Guard):
        """
        Chia gợi ý thành (dùng được, cần LLM viết lại). Cần viết lại khi:
        - tự thêm thông tin hồ sơ không có và không cắt gọn được (phải bỏ quá nhiều câu);
        - làm mất ý chính của bản gốc (giữ lại quá ít từ ngữ nội dung).
        """
        honest, rejected = [], []
        for c in candidates:
            invented = guard.problems(c.suggested)
            text, reason = c.suggested, c.reason
            if invented:
                logger.info("Gợi ý %s tự thêm thông tin: %s", c.key, invented)
                stripped = cls._strip_problems(c.suggested, guard, c.section.text)
                if not stripped or tokenize(stripped) == tokenize(clean_text(c.section.text)):
                    rejected.append((c, invented))
                    continue
                text = stripped
                reason += f" (Đã bỏ phần nhắc tới {', '.join(invented)} vì hồ sơ của bạn chưa có thông tin này.)"
            if not cls._keeps_content(c.section.text, text):
                logger.info("Gợi ý %s làm mất ý chính của bản gốc", c.key)
                rejected.append((c, invented))
                continue
            honest.append(_Candidate(c.key, c.section, text, reason))
        return honest, rejected

    def _verify(self, request, sections, current_score, honest: list[_Candidate]):
        if not honest:
            return [], 0
        scores = self._scorer.score_batch(
            request.jd, [self._cv(request, sections, {c.key: c.suggested}) for c in honest])
        kept, worse = [], 0
        for c, s in zip(honest, scores):
            gain = s.score - current_score
            if gain >= MIN_SCORE_GAIN:
                kept.append((c, max(gain, 0.0)))
            else:
                logger.info("Loại gợi ý %s vì làm điểm giảm %.1f", c.key, gain)
                worse += 1
        kept.sort(key=lambda pair: pair[1], reverse=True)
        return kept, worse

    @staticmethod
    def _cv(request: CvAdviceRequest, sections: list[CvSection], applied: dict[str, str]) -> CvInput:
        replaced = [
            s.model_copy(update={"text": applied[_section_key(s)]}) if _section_key(s) in applied else s
            for s in sections
        ]
        text = _cv_text(replaced, request.skills, request.context)
        return CvInput(text=text or " ", skills=request.skills, years_of_experience=request.years_of_experience)

    @staticmethod
    def _skill_advice(raw: dict, missing: list[str]) -> list[str]:
        advice = raw.get("skill_advice") if isinstance(raw.get("skill_advice"), list) else []
        cleaned = [clean_text(str(a)).strip() for a in advice if str(a).strip()]
        if not cleaned and missing:
            cleaned = [f"Nếu bạn đã từng làm việc với {skill}, hãy ghi rõ trong kinh nghiệm hoặc dự án; "
                       f"nếu chưa, đây là kỹ năng nên tìm hiểu thêm." for skill in missing]
        return cleaned[:MAX_SKILL_ADVICE]
