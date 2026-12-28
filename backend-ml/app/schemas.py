"""Request/response của API. JSON dùng camelCase để khớp với DTO bên Java."""
from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    # protected_namespaces=() để dùng được tên field "model_version"
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, protected_namespaces=())


def _none_to_empty_list(value):
    # Client Java (Jackson) có thể gửi "skills": null thay vì bỏ trường — coi như danh sách rỗng.
    return [] if value is None else value


class CvInput(CamelModel):
    text: str = Field(..., min_length=1, description="Toàn văn CV (có thể chứa HTML, sẽ được làm sạch)")
    skills: list[str] = Field(default_factory=list, description="Kỹ năng ứng viên tự khai báo")
    years_of_experience: float | None = Field(None, ge=0, description="Tổng số năm kinh nghiệm")

    _skills_none = field_validator("skills", mode="before")(_none_to_empty_list)


class JdInput(CamelModel):
    text: str = Field(..., min_length=1, description="Toàn văn JD: tiêu đề, mô tả, yêu cầu")
    required_skills: list[str] = Field(
        default_factory=list,
        description="Kỹ năng bắt buộc; để trống thì tự trích xuất từ text",
    )
    min_years_of_experience: float | None = Field(
        None, ge=0, description="Số năm kinh nghiệm tối thiểu; để trống thì tự đoán từ text"
    )

    _required_skills_none = field_validator("required_skills", mode="before")(_none_to_empty_list)


class CvJdScoreRequest(CamelModel):
    cv: CvInput
    jd: JdInput


class CvJdBatchRequest(CamelModel):
    """Nhiều CV (vd các ứng viên của cùng một tin tuyển dụng) chấm với một JD."""

    jd: JdInput
    cvs: list[CvInput] = Field(..., min_length=1, max_length=500)


class ScoreBreakdown(CamelModel):
    """Điểm từng thành phần, thang 0-100. None nghĩa là không đủ dữ liệu để tính."""

    semantic: float
    skills: float | None
    experience: float | None


class CvJdScoreResponse(CamelModel):
    score: float = Field(..., description="Điểm tổng, thang 0-100")
    breakdown: ScoreBreakdown
    matched_skills: list[str]
    missing_skills: list[str]
    required_years_of_experience: float | None
    explanation: str
    model_version: str


class CvJdBatchResponse(CamelModel):
    results: list[CvJdScoreResponse] = Field(..., description="Cùng thứ tự với danh sách cvs trong request")


# ---------------------------------------------------------------------------
# Bản đồ kỹ năng: một CV với nhiều tin đang mở
# ---------------------------------------------------------------------------

class SkillMapRequest(CamelModel):
    cv: CvInput
    jds: list[JdInput] = Field(..., min_length=1, max_length=200)


class SkillRequirement(CamelModel):
    """Một yêu cầu kỹ năng của JD; có nhiều kỹ năng nghĩa là chỉ cần một ("MySQL hoặc PostgreSQL")."""

    skills: list[str]
    met: bool


class SkillMapItem(CamelModel):
    """Điểm = base_score + points_per_requirement × số yêu cầu đã đạt, nên giao diện tự tính được điểm giả định."""

    score: float = Field(..., description="Điểm hiện tại, bằng điểm của /scoring/cv-jd")
    base_score: float = Field(..., description="Phần điểm không phụ thuộc kỹ năng (nội dung, kinh nghiệm)")
    points_per_requirement: float = Field(..., description="Điểm cộng khi đạt thêm một yêu cầu; 0 nếu JD không nêu kỹ năng")
    requirements: list[SkillRequirement]


class SkillMapResponse(CamelModel):
    results: list[SkillMapItem] = Field(..., description="Cùng thứ tự với danh sách jds trong request")
    model_version: str


# ---------------------------------------------------------------------------
# Agent gợi ý sửa CV theo JD
# ---------------------------------------------------------------------------

SectionType = Literal["summary", "experience", "project"]


class CvSection(CamelModel):
    """Một mục trong hồ sơ có thể được viết lại: phần giới thiệu, một kinh nghiệm, hoặc một dự án."""

    type: SectionType
    id: int | None = Field(None, description="ID của kinh nghiệm/dự án bên backend-core; null với summary")
    title: str = Field("", description="Vd 'Backend Developer - Công ty ABC'")
    text: str = Field("", description="Nội dung hiện tại")


class CvAdviceRequest(CamelModel):
    sections: list[CvSection] = Field(..., min_length=1, max_length=30)
    skills: list[str] = Field(default_factory=list)
    context: str = Field(
        "", description="Phần hồ sơ không sửa (tiêu đề, học vấn, chứng chỉ, ngoại ngữ) để chấm điểm đúng như /scoring",
    )
    years_of_experience: float | None = Field(None, ge=0)
    jd: JdInput

    _skills_none = field_validator("skills", mode="before")(_none_to_empty_list)

    @field_validator("context", mode="before")
    @classmethod
    def _context_none(cls, value):
        return value or ""


class CvSuggestion(CamelModel):
    section_type: SectionType
    section_id: int | None
    title: str
    original: str
    suggested: str
    reason: str
    score_gain: float = Field(..., description="Điểm tổng tăng thêm nếu chỉ áp dụng riêng gợi ý này")


class CvAdviceResponse(CamelModel):
    current_score: float
    projected_score: float = Field(..., description="Điểm dự kiến khi áp dụng mọi gợi ý được giữ lại")
    matched_skills: list[str]
    missing_skills: list[str]
    suggestions: list[CvSuggestion]
    skill_advice: list[str]
    discarded_suggestions: int = Field(..., description="Số gợi ý của LLM bị loại khi kiểm chứng")
    llm_model: str
    scoring_model: str


# ---------------------------------------------------------------------------
# Đọc CV từ file (/parser/extract)
# JSON dùng snake_case (không phải CamelModel) vì ParsedCvResponse bên Java và
# mapParsedCvToCvData.js bên frontend đọc theo tên snake_case.
# ---------------------------------------------------------------------------

class ExtractedField(BaseModel):
    value: str
    confidence: float = Field(..., ge=0, le=1)
    source: str = "RULE_BASED"


class ContactInfo(BaseModel):
    email: ExtractedField | None = None
    phone: ExtractedField | None = None
    linkedin_url: ExtractedField | None = None
    github_url: ExtractedField | None = None
    website_url: ExtractedField | None = None


class ParsedEducationItem(BaseModel):
    school: ExtractedField | None = None
    degree: ExtractedField | None = None
    start_date: ExtractedField | None = None
    end_date: ExtractedField | None = None
    gpa: ExtractedField | None = None
    description: str = Field("", description="Các dòng mô tả (đã bỏ tên trường, bằng cấp, thời gian, GPA)")
    raw_text: str = ""


class ParsedExperienceItem(BaseModel):
    job_title: ExtractedField | None = None
    company: ExtractedField | None = None
    start_date: ExtractedField | None = None
    end_date: ExtractedField | None = None
    description: str = Field("", description="Các dòng mô tả (đã bỏ tên công ty, chức danh, thời gian)")
    raw_text: str = ""


class ParsedSkillItem(BaseModel):
    name: str
    matched_skill_id: int | None = None
    confidence: float = Field(..., ge=0, le=1)


class ParsedLanguageItem(BaseModel):
    name: ExtractedField
    level: ExtractedField | None = None


class ParsedCertificationItem(BaseModel):
    name: ExtractedField
    issuer: ExtractedField | None = None
    date: ExtractedField | None = None


class ParsedAwardItem(BaseModel):
    title: ExtractedField
    issuer: ExtractedField | None = None
    date: ExtractedField | None = None


class ParsedProjectItem(BaseModel):
    name: ExtractedField | None = None
    role: ExtractedField | None = None
    start_date: ExtractedField | None = None
    end_date: ExtractedField | None = None
    description: str = ""


class ParsedActivityItem(BaseModel):
    organization: ExtractedField | None = None
    role: ExtractedField | None = None
    start_date: ExtractedField | None = None
    end_date: ExtractedField | None = None
    description: str = ""


ExtractionMethod = Literal["RULE_BASED", "RULE_BASED+LLM"]


class ParsedCvResponse(BaseModel):
    raw_text: str
    contact: ContactInfo
    full_name: ExtractedField | None = None
    job_title: ExtractedField | None = Field(None, description="Chức danh ở đầu CV, thường ngay dưới họ tên")
    location: ExtractedField | None = None
    date_of_birth: ExtractedField | None = None
    gender: ExtractedField | None = Field(None, description="'Nam' hoặc 'Nữ'")
    educations: list[ParsedEducationItem]
    experiences: list[ParsedExperienceItem]
    skills: list[ParsedSkillItem]
    languages: list[ParsedLanguageItem] = Field(default_factory=list)
    certifications: list[ParsedCertificationItem] = Field(default_factory=list)
    projects: list[ParsedProjectItem] = Field(default_factory=list)
    activities: list[ParsedActivityItem] = Field(default_factory=list)
    awards: list[ParsedAwardItem] = Field(default_factory=list)
    hobbies: list[str] = Field(default_factory=list)
    summary_text: str = ""
    extraction_method: ExtractionMethod = "RULE_BASED"
    warnings: list[str]


# ---------------------------------------------------------------------------
# Chatbot (/agent/chat/*)
# ---------------------------------------------------------------------------

ChatAudience = Literal["CANDIDATE", "EMPLOYER"]
ChatIntent = Literal["GUIDE", "JOB_SEARCH", "PROFILE_MATCH"]


class ChatAnalyzeRequest(CamelModel):
    message: str = Field(..., min_length=1, max_length=2000)
    role: ChatAudience


class ChatAnalyzeResponse(CamelModel):
    """Ý định của câu hỏi và bộ lọc tìm việc trích từ câu (backend-core tự tra tin thật theo bộ lọc này)."""
    intent: ChatIntent
    keywords: list[str] = Field(default_factory=list, description="Chức danh / kỹ năng, mỗi từ khoá tra một lần")
    location: str | None = None
    work_type: str | None = Field(None, description="FULL_TIME | PART_TIME | INTERNSHIP | REMOTE")
    industry: str | None = Field(None, description="Lĩnh vực trong JobIndustry.VALUES của backend-core, vd \"Tài chính - Ngân hàng\"")
    salary_min: int | None = Field(None, description="Triệu VNĐ/tháng")
    salary_max: int | None = None


class ChatTurn(CamelModel):
    role: Literal["USER", "ASSISTANT"]
    content: str = Field(..., max_length=4000)


class ChatJob(CamelModel):
    id: int
    title: str
    company_name: str | None = None
    location: str | None = None
    salary_range: str | None = None
    work_type: str | None = None


class ChatProfile(CamelModel):
    headline: str | None = None
    skills: list[str] = Field(default_factory=list)
    years_of_experience: float | None = None

    _skills_none = field_validator("skills", mode="before")(_none_to_empty_list)


class ChatReplyRequest(CamelModel):
    role: ChatAudience
    user_name: str | None = None
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, description="Các lượt trước, cũ trước mới sau")
    intent: ChatIntent = "GUIDE"
    job_search_performed: bool = Field(False, description="backend-core đã tra tin (jobs rỗng = không có tin khớp)")
    search_summary: str | None = Field(None, description="Mô tả bộ lọc đã dùng, vd 'Java, Hà Nội, từ 20 triệu'")
    jobs: list[ChatJob] = Field(default_factory=list)
    profile: ChatProfile | None = None

    _history_none = field_validator("history", mode="before")(_none_to_empty_list)
    _jobs_none = field_validator("jobs", mode="before")(_none_to_empty_list)


class ParsedJdResponse(CamelModel):
    """Dữ liệu điền sẵn form đăng tin; trường không đọc được để trống."""
    title: str | None = None
    location: str | None = None
    work_type: Literal["FULL_TIME", "PART_TIME", "INTERNSHIP", "REMOTE"] | None = None
    industry: str | None = Field(None, description="Một giá trị trong JobIndustry.VALUES của backend-core")
    salary_min: int | None = Field(None, description="Triệu đồng/tháng")
    salary_max: int | None = Field(None, description="Triệu đồng/tháng")
    salary_text: str | None = Field(None, description="Chữ hiển thị khi số không diễn tả hết (USD, theo giờ, thỏa thuận)")
    deadline: date | None = None
    description: str = Field("", description="Mỗi ý một dòng: '- ' là gạch đầu dòng, '## ' là tiêu đề nhỏ")
    requirements: str = ""
    extraction_method: ExtractionMethod = "RULE_BASED"
    warnings: list[str] = Field(default_factory=list)
