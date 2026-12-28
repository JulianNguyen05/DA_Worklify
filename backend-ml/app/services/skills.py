"""
Danh mục kỹ năng dùng để trích xuất kỹ năng từ JD/CV.

Nguồn: danh sách có sẵn bên dưới + danh mục SKILL chuẩn hoá của backend-core
(/api/internal/reference-values?type=SKILL), được cache trong SKILL_CACHE_TTL_SECONDS.
"""
from __future__ import annotations

import logging
import re
import threading
import time
from collections.abc import Iterable

import httpx

from app.config import Settings
from app.services.text_utils import normalize_skill, tokenize, tokenize_with_spans

logger = logging.getLogger("worklify.skills")

DEFAULT_SKILLS = [
    # Ngôn ngữ
    "Java", "Python", "JavaScript", "TypeScript", "C", "C++", "C#", "Go", "PHP", "Ruby", "Kotlin", "Swift", "Dart",
    "SQL", "HTML", "CSS",
    # Backend
    "Spring Boot", "Spring Security", "Hibernate", "JPA", "Node.js", "Express", "NestJS", "Django", "Flask",
    "FastAPI", "Laravel", ".NET", "ASP.NET", "RESTful API", "GraphQL", "Microservices",
    # Frontend & mobile
    "React", "Vue", "Angular", "Next.js", "Redux", "TailwindCSS", "Bootstrap", "React Native", "Flutter",
    # Dữ liệu
    "MySQL", "PostgreSQL", "MongoDB", "Redis", "Oracle", "SQL Server", "Elasticsearch",
    # DevOps & công cụ
    "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Linux", "Git", "CI/CD", "Jenkins", "Nginx",
    # AI/Data
    "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "Pandas", "NumPy",
    # Quy trình
    "Agile", "Scrum", "Unit Test", "JUnit",
    # Marketing & thiết kế
    "SEO", "Content Marketing", "Google Ads", "Facebook Ads", "Google Analytics", "Email Marketing", "Social Media",
    "Copywriting", "Canva", "Photoshop", "Figma",
]

_MAX_NGRAM = 3


class SkillDictionary:
    def __init__(self, settings: Settings):
        self._settings = settings
        self._lock = threading.Lock()
        self._core_skills: list[str] = []
        self._fetched_at = 0.0

    def _refresh_from_core(self) -> None:
        if not self._settings.core_base_url:
            return
        now = time.monotonic()
        if self._fetched_at and now - self._fetched_at < self._settings.skill_cache_ttl_seconds:
            return
        with self._lock:
            if self._fetched_at and now - self._fetched_at < self._settings.skill_cache_ttl_seconds:
                return
            # Ghi nhận thời điểm thử kể cả khi lỗi, để không gọi lại backend-core ở mọi request.
            self._fetched_at = now
            try:
                resp = httpx.get(
                    f"{self._settings.core_base_url}/api/internal/reference-values",
                    params={"type": "SKILL"},
                    headers={"X-Internal-Api-Key": self._settings.internal_api_key},
                    timeout=3.0,
                )
                resp.raise_for_status()
                items = resp.json().get("data") or []
                self._core_skills = [item["name"] for item in items if item.get("name")]
                logger.info("Đã nạp %d kỹ năng từ backend-core", len(self._core_skills))
            except Exception as exc:
                logger.warning("Không lấy được danh mục kỹ năng từ backend-core (%s), dùng danh sách mặc định", exc)

    def build(self, extra: Iterable[str] = ()) -> dict[str, str]:
        """Trả về map: khoá chuẩn hoá -> tên hiển thị."""
        self._refresh_from_core()
        mapping: dict[str, str] = {}
        for name in [*extra, *self._core_skills, *DEFAULT_SKILLS]:
            key = normalize_skill(name)
            if key and key not in mapping:
                mapping[key] = name.strip()
        return mapping


def find_skills(text: str, dictionary: dict[str, str]) -> list[str]:
    """
    Tìm các kỹ năng trong dictionary xuất hiện trong text, so khớp theo cụm 1-3 từ
    đã chuẩn hoá (nên "Spring Boot", "ReactJS", "Node JS" đều nhận ra được).
    Giữ thứ tự xuất hiện đầu tiên trong text.
    """
    tokens = tokenize(text)
    found: dict[str, str] = {}
    for i in range(len(tokens)):
        for n in range(1, _MAX_NGRAM + 1):
            if i + n > len(tokens):
                break
            key = normalize_skill("".join(tokens[i:i + n]))
            if key in dictionary and key not in found:
                found[key] = dictionary[key]
    return list(found.values())


# Chữ nối hai kỹ năng thay thế được cho nhau: "MySQL hoặc PostgreSQL", "Vue/React", "AWS or GCP".
# Dấu phẩy KHÔNG tính: "Java, Spring Boot, MySQL" là ba yêu cầu riêng.
_ALTERNATIVE_CONNECTORS = {"hoặc", "or", "/", "|", "hay", "hoặclà", "hoặc/"}


def find_skill_groups(text: str, dictionary: dict[str, str]) -> list[list[str]]:
    """
    Tìm kỹ năng trong text và gom các kỹ năng nối bằng "hoặc" / "or" / "/" thành một nhóm:
    ứng viên chỉ cần có MỘT kỹ năng trong nhóm là đạt yêu cầu đó.

    "Java, MySQL hoặc PostgreSQL" -> [["Java"], ["MySQL", "PostgreSQL"]]

    Khác find_skills: ở mỗi vị trí chỉ lấy cụm dài nhất ("Spring Boot" chứ không thêm "Spring").
    Kỹ năng đã là yêu cầu bắt buộc riêng ở chỗ khác trong text thì nhóm chứa nó bị bỏ (đã đủ chặt).
    """
    spans = tokenize_with_spans(text)
    matches: list[tuple[str, int, int]] = []   # (tên hiển thị, vị trí bắt đầu, vị trí kết thúc)
    i = 0
    while i < len(spans):
        for n in range(min(_MAX_NGRAM, len(spans) - i), 0, -1):
            key = normalize_skill("".join(t for t, _, _ in spans[i:i + n]))
            if key in dictionary:
                matches.append((dictionary[key], spans[i][1], spans[i + n - 1][2]))
                i += n
                break
        else:
            i += 1

    groups: list[list[str]] = []
    for idx, (name, start, _) in enumerate(matches):
        gap = text[matches[idx - 1][2]:start] if idx else ""
        joined = re.sub(r"[\s,]+", "", gap.lower())
        if idx and joined in _ALTERNATIVE_CONNECTORS:
            groups[-1].append(name)
        else:
            groups.append([name])

    # Bỏ trùng: kỹ năng lặp lại trong nhóm, nhóm lặp lại, nhóm chứa kỹ năng đã bắt buộc riêng
    result: list[list[str]] = []
    seen: set[frozenset[str]] = set()
    for group in groups:
        unique = list(dict.fromkeys(group))
        keys = frozenset(normalize_skill(s) for s in unique)
        if keys not in seen:
            seen.add(keys)
            result.append(unique)
    required_alone = {next(iter(k)) for k in seen if len(k) == 1}
    return [g for g in result
            if len(g) == 1 or not any(normalize_skill(s) in required_alone for s in g)]


def describe_group(group: list[str]) -> str:
    """Tên hiển thị của một yêu cầu: "MySQL" hoặc "MySQL hoặc PostgreSQL"."""
    return " hoặc ".join(group)
