"""
Chấm điểm mức độ phù hợp giữa CV và JD.

Điểm tổng = trung bình có trọng số của 3 thành phần (thang 0-100):
  - semantic:   độ tương đồng ngữ nghĩa giữa toàn văn CV và JD (embedding)
  - skills:     tỉ lệ kỹ năng yêu cầu trong JD mà CV có
  - experience: số năm kinh nghiệm so với yêu cầu
Thành phần không đủ dữ liệu sẽ bị bỏ qua và trọng số được chuẩn hoá lại.

Khi có model fine-tune từ Colab, chỉ cần thay embedder (xem app/services/embedder.py);
phần ghép điểm và giải thích ở đây giữ nguyên.
"""
from __future__ import annotations

import re

from app.config import Settings
from app.schemas import (
    CvInput, CvJdScoreRequest, CvJdScoreResponse, JdInput, ScoreBreakdown, SkillMapItem, SkillRequirement,
)
from app.services.embedder import Embedder
from app.services.skills import SkillDictionary, describe_group, find_skill_groups, find_skills
from app.services.text_utils import clean_text, normalize_skill

_NUM = r"(\d+(?:[.,]\d+)?)"
_YEARS_PATTERNS = [
    # "2 năm kinh nghiệm", "3+ years of experience"
    re.compile(_NUM + r"\s*\+?\s*(?:năm|years?|yrs?)\s*(?:kinh nghiệm|of experience|experience)", re.IGNORECASE),
    # "kinh nghiệm tối thiểu 2 năm", "experience: at least 3 years"
    re.compile(r"(?:kinh nghiệm|experience)[^.\n\d]{0,30}?" + _NUM + r"\s*\+?\s*(?:năm|years?|yrs?)", re.IGNORECASE),
]
_MAX_LISTED_MISSING = 5


def extract_required_years(jd_text: str) -> float | None:
    values = [float(m.group(1).replace(",", ".")) for p in _YEARS_PATTERNS for m in p.finditer(jd_text)]
    values = [v for v in values if 0 < v <= 20]
    return min(values) if values else None


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


class CvJdScorer:
    def __init__(self, embedder: Embedder, skill_dictionary: SkillDictionary, settings: Settings):
        self._embedder = embedder
        self._skills = skill_dictionary
        self._settings = settings

    @property
    def model_version(self) -> str:
        return self._embedder.name

    def skill_dictionary(self, extra: list[str] = ()) -> dict[str, str]:
        """Danh mục kỹ năng (khoá chuẩn hoá -> tên hiển thị), dùng chung với agent gợi ý sửa CV."""
        return self._skills.build(extra=extra)

    def _calibrate(self, raw: float) -> float:
        low, high = self._settings.semantic_sim_low, self._settings.semantic_sim_high
        return _clamp01((raw - low) / (high - low)) if high > low else _clamp01(raw)

    def score(self, request: CvJdScoreRequest) -> CvJdScoreResponse:
        return self.score_batch(request.jd, [request.cv])[0]

    def score_batch(self, jd: JdInput, cvs: list[CvInput]) -> list[CvJdScoreResponse]:
        """Chấm nhiều CV cho cùng một JD: JD chỉ được embed và phân tích một lần."""
        jd_text = clean_text(jd.text)
        cv_texts = [clean_text(cv.text) for cv in cvs]

        semantics = [self._calibrate(raw) for raw in self._embedder.similarities(jd_text, cv_texts)]
        dictionary = self._skills.build(extra=[*jd.required_skills, *(s for cv in cvs for s in cv.skills)])
        jd_groups, required_years = self._requirements(jd, jd_text, dictionary)

        return [
            self._score_one(cv, cv_text, semantic, jd_groups, required_years, dictionary)
            for cv, cv_text, semantic in zip(cvs, cv_texts, semantics)
        ]

    def skill_map(self, cv: CvInput, jds: list[JdInput]) -> list[SkillMapItem]:
        """
        Chấm một CV với nhiều JD và tách phần điểm của kỹ năng ra, để tính được "học thêm kỹ năng X thì điểm bao nhiêu"
        mà không phải chấm lại. Điểm hiện tại đúng bằng score(); điểm giả định chỉ đổi phần kỹ năng (nội dung CV giữ nguyên).
        """
        cv_text = clean_text(cv.text)
        jd_texts = [clean_text(jd.text) for jd in jds]
        semantics = [self._calibrate(raw) for raw in self._embedder.similarities(cv_text, jd_texts)]
        dictionary = self._skills.build(extra=[*(s for jd in jds for s in jd.required_skills), *cv.skills])
        cv_skill_keys = self._skill_keys(cv, cv_text, dictionary)

        items = []
        for jd, jd_text, semantic in zip(jds, jd_texts, semantics):
            groups, required_years = self._requirements(jd, jd_text, dictionary)
            requirements = [
                SkillRequirement(skills=group, met=any(normalize_skill(s) in cv_skill_keys for s in group))
                for group in groups
            ]
            experience = self._experience(cv, required_years)
            skills = sum(r.met for r in requirements) / len(requirements) if requirements else None
            points = 0.0
            if requirements:
                points = (self._combine(semantic, 1.0, experience) - self._combine(semantic, 0.0, experience)) / len(requirements)
            items.append(SkillMapItem(
                score=round(self._combine(semantic, skills, experience) * 100, 1),
                base_score=round(self._combine(semantic, 0.0 if requirements else None, experience) * 100, 4),
                points_per_requirement=round(points * 100, 4),
                requirements=requirements,
            ))
        return items

    @staticmethod
    def _requirements(jd: JdInput, jd_text: str, dictionary: dict[str, str]) -> tuple[list[list[str]], float | None]:
        """Yêu cầu kỹ năng và số năm kinh nghiệm của JD."""
        # Mỗi nhóm là một yêu cầu; nhóm nhiều kỹ năng ("MySQL hoặc PostgreSQL") chỉ cần có một
        groups = [[s] for s in jd.required_skills] or find_skill_groups(jd_text, dictionary)
        years = jd.min_years_of_experience
        return groups, extract_required_years(jd_text) if years is None else years

    @staticmethod
    def _skill_keys(cv: CvInput, cv_text: str, dictionary: dict[str, str]) -> set[str]:
        return {normalize_skill(s) for s in [*cv.skills, *find_skills(cv_text, dictionary)]}

    @staticmethod
    def _experience(cv: CvInput, required_years: float | None) -> float | None:
        return None if not required_years else _clamp01((cv.years_of_experience or 0.0) / required_years)

    def _combine(self, semantic: float, skills: float | None, experience: float | None) -> float:
        """Ghép điểm (0-1), bỏ qua thành phần không có dữ liệu."""
        parts = [
            (semantic, self._settings.weight_semantic),
            (skills, self._settings.weight_skills),
            (experience, self._settings.weight_experience),
        ]
        available = [(value, weight) for value, weight in parts if value is not None and weight > 0]
        total_weight = sum(w for _, w in available)
        return sum(v * w for v, w in available) / total_weight if total_weight else semantic

    def _score_one(self, cv: CvInput, cv_text: str, semantic: float, jd_groups: list[list[str]],
                   required_years: float | None, dictionary: dict[str, str]) -> CvJdScoreResponse:
        # 2. Kỹ năng
        cv_skill_keys = self._skill_keys(cv, cv_text, dictionary)
        matched, missing, satisfied = [], [], 0
        for group in jd_groups:
            have = [s for s in group if normalize_skill(s) in cv_skill_keys]
            if have:
                satisfied += 1
                matched.extend(have)
            else:
                missing.append(describe_group(group))
        skills = satisfied / len(jd_groups) if jd_groups else None

        # 3. Kinh nghiệm
        cv_years = cv.years_of_experience or 0.0
        experience = self._experience(cv, required_years)

        score = round(self._combine(semantic, skills, experience) * 100, 1)
        return CvJdScoreResponse(
            score=score,
            breakdown=ScoreBreakdown(
                semantic=round(semantic * 100, 1),
                skills=None if skills is None else round(skills * 100, 1),
                experience=None if experience is None else round(experience * 100, 1),
            ),
            matched_skills=matched,
            missing_skills=missing,
            required_years_of_experience=required_years,
            explanation=self._explain(score, satisfied, missing, required_years, cv_years),
            model_version=self.model_version,
        )

    @staticmethod
    def _explain(score: float, satisfied: int, missing: list[str],
                 required_years: float | None, cv_years: float) -> str:
        # Đổi câu chữ ở đây thì cập nhật EXPLANATION_EN trong frontend (components/shared/MatchScore)
        level = "cao" if score >= 75 else "trung bình" if score >= 50 else "thấp"
        sentences = [f"Mức độ phù hợp {level} ({score:g}/100)."]

        total_skills = satisfied + len(missing)
        if total_skills:
            sentences.append(f"CV đáp ứng {satisfied}/{total_skills} yêu cầu kỹ năng của JD.")
        if missing:
            listed = ", ".join(missing[:_MAX_LISTED_MISSING])
            more = f" và {len(missing) - _MAX_LISTED_MISSING} kỹ năng khác" if len(missing) > _MAX_LISTED_MISSING else ""
            sentences.append(f"Còn thiếu: {listed}{more}.")
        if required_years:
            if cv_years >= required_years:
                sentences.append(f"Kinh nghiệm {cv_years:g} năm, đạt yêu cầu tối thiểu {required_years:g} năm.")
            else:
                sentences.append(f"Kinh nghiệm {cv_years:g} năm, chưa đạt yêu cầu tối thiểu {required_years:g} năm.")
        return " ".join(sentences)
