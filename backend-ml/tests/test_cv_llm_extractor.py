import pytest
from fastapi.testclient import TestClient

from app.services.cv_llm_extractor import (
    WARN_LLM_FAILED,
    WARN_LLM_USED,
    CvLlmExtractor,
    llm_to_parsed,
)
from app.services.cv_parser import WARN_NO_NAME, WARN_NO_SECTIONS, parse_cv
from app.services.llm import LlmUnavailableError
from tests.test_cv_parser import DICTIONARY, ONE_COLUMN, TEST_SETTINGS, _minimal_pdf

# CV mà bộ luật đọc được ít: không có tiêu đề mục quen thuộc, tên viết thường kèm ký tự lạ
ODD_CV = """hồ sơ ứng viên - lê thị mai
Nhân sự tổng hợp | mai.le@example.com
Nơi từng làm
Công ty TNHH Thực phẩm Sạch Xanh, Hành chính nhân sự, 2019 - 2023
Tuyển dụng 50 nhân viên mỗi năm
Chấm công và tính lương
Nơi học
Trường Đại học Lao động - Xã hội, Quản trị nhân lực
"""

LLM_ANSWER = {
    "full_name": "lê thị mai",
    "job_title": "Nhân sự tổng hợp",
    "email": "mai.le@example.com",
    "phone": "0900000000",                                  # bịa: không có trong CV
    "address": "Hà Nội",                                    # bịa
    "summary": "Chuyên viên nhân sự 5 năm kinh nghiệm",     # bịa
    "experiences": [{
        "company": "Công ty TNHH Thực phẩm Sạch Xanh", "job_title": "Hành chính nhân sự",
        "start_date": "2019", "end_date": "2023",
        "description": "Tuyển dụng 50 nhân viên mỗi năm\nChấm công và tính lương\nQuản lý đội 20 người",
    }],
    "educations": [{"school": "Trường Đại học Lao động - Xã hội", "degree": "Quản trị nhân lực",
                    "start_date": "", "end_date": "", "gpa": "3.8", "description": ""}],
    "skills": ["Tuyển dụng", "SAP HR"],                     # SAP HR bịa
    "languages": [{"name": "Tiếng Anh", "level": "IELTS 8.0"}],   # bịa cả hai
    "certifications": [], "projects": [], "activities": [], "awards": [],
    "hobbies": "không phải danh sách",                      # sai kiểu: bỏ qua, không lỗi
}


class FakeLlm:
    model = "fake"

    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.calls = answer, error, []

    def chat_json(self, system, user, options=None):
        self.calls.append(user)
        if self.error:
            raise self.error
        return self.answer


def test_llm_values_not_in_cv_are_discarded():
    parsed, discarded = llm_to_parsed(LLM_ANSWER, ODD_CV)
    assert parsed.full_name.value == "lê thị mai" and parsed.full_name.source == "LLM"
    assert parsed.contact.email.value == "mai.le@example.com"
    assert parsed.contact.phone is None and parsed.location is None and parsed.summary_text == ""
    [exp] = parsed.experiences
    assert exp.description == "Tuyển dụng 50 nhân viên mỗi năm\nChấm công và tính lương"   # dòng bịa bị bỏ
    assert parsed.educations[0].gpa is None
    assert [s.name for s in parsed.skills] == ["Tuyển dụng"]
    assert parsed.languages == [] and parsed.hobbies == []
    # phone, address, summary, 1 dòng mô tả, gpa, SAP HR, ngoại ngữ (tên bịa thì không xét trình độ)
    assert discarded == 7


def test_value_split_across_lines_by_two_column_layout_is_still_grounded():
    parsed, _ = llm_to_parsed({"experiences": [{"company": "Công ty TNHH Phần mềm ABC"}]},
                              "Công ty TNHH\nPhần mềm ABC 03/2022 - Hiện tại")
    assert parsed.experiences[0].company.value == "Công ty TNHH Phần mềm ABC"


def test_auto_mode_calls_llm_when_rules_find_little_and_merges():
    rule = parse_cv(ODD_CV, DICTIONARY)
    assert rule.full_name is None and rule.experiences == []
    llm = FakeLlm(LLM_ANSWER)
    cv = CvLlmExtractor(llm).refine(rule, ODD_CV, "auto")
    assert len(llm.calls) == 1 and "Thực phẩm Sạch Xanh" in llm.calls[0]
    assert cv.extraction_method == "RULE_BASED+LLM"
    assert cv.full_name.value == "lê thị mai"
    assert cv.experiences[0].company.value == "Công ty TNHH Thực phẩm Sạch Xanh"
    assert cv.educations[0].school.value == "Trường Đại học Lao động - Xã hội"
    assert cv.contact.email.value == "mai.le@example.com"   # bộ luật cũng đọc được: giữ của bộ luật
    assert cv.contact.email.source == "RULE_BASED"
    assert WARN_NO_NAME not in cv.warnings and WARN_NO_SECTIONS not in cv.warnings
    assert WARN_LLM_USED in cv.warnings
    assert any("7 giá trị" in w for w in cv.warnings)


def test_rule_values_win_and_llm_only_fills_gaps():
    rule = parse_cv(ONE_COLUMN, DICTIONARY)
    answer = {
        "full_name": "Nguyễn Văn An Khác", "job_title": "Backend Developer",
        "experiences": [{"company": "Công ty Cổ phần XYZ", "job_title": "Thực tập sinh Java"}],
        "projects": [{"name": "Hệ thống quản lý kho", "role": "Backend Developer"},
                     {"name": "Olympic Tin học sinh viên", "role": ""}],
    }
    cv = CvLlmExtractor(FakeLlm(answer)).refine(rule, ONE_COLUMN, "on")
    assert cv.full_name.value == "Nguyễn Văn An"
    assert cv.job_title.value == "Lập trình viên Backend"
    assert len(cv.experiences) == 2 and cv.experiences[0].company.value == "Công ty TNHH Phần mềm ABC"
    assert [p.name.value for p in cv.projects] == ["Hệ thống quản lý kho", "Olympic Tin học sinh viên"]


def test_auto_mode_skips_llm_when_rules_are_enough_and_off_never_calls():
    rule = parse_cv(ONE_COLUMN, DICTIONARY)
    llm = FakeLlm(LLM_ANSWER)
    assert CvLlmExtractor(llm).refine(rule, ONE_COLUMN, "auto") is rule
    weak = parse_cv(ODD_CV, DICTIONARY)
    assert CvLlmExtractor(llm).refine(weak, ODD_CV, "off") is weak
    assert CvLlmExtractor(llm, enabled=False).refine(weak, ODD_CV, "on") is weak
    assert llm.calls == []


def test_llm_error_falls_back_to_rules_with_warning():
    rule = parse_cv(ODD_CV, DICTIONARY)
    cv = CvLlmExtractor(FakeLlm(error=LlmUnavailableError("Ollama tắt"))).refine(rule, ODD_CV, "auto")
    assert cv.extraction_method == "RULE_BASED"
    assert cv.experiences == rule.experiences
    assert cv.warnings == [*rule.warnings, WARN_LLM_FAILED]


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr("app.main.settings", TEST_SETTINGS)
    monkeypatch.setattr("app.security.settings", TEST_SETTINGS)
    from app.main import app

    with TestClient(app) as c:
        yield c, app


def test_api_llm_query_param(client):
    c, app = client
    llm = FakeLlm({"job_title": "Java Developer"})
    app.state.cv_llm_extractor = CvLlmExtractor(llm)
    pdf = _minimal_pdf(["Tran Thi Binh", "Java Developer", "EXPERIENCE",
                        "Java Developer - FPT Software 01/2020 - 05/2023"])

    body = c.post("/parser/extract", files={"file": ("cv.pdf", pdf, "application/pdf")}).json()
    assert body["extraction_method"] == "RULE_BASED" and llm.calls == []     # auto: bộ luật đã đủ
    assert body["job_title"]["value"] == "Java Developer"

    resp = c.post("/parser/extract?llm=on", files={"file": ("cv.pdf", pdf, "application/pdf")})
    assert resp.status_code == 200 and len(llm.calls) == 1

    resp = c.post("/parser/extract?llm=maybe", files={"file": ("cv.pdf", pdf, "application/pdf")})
    assert resp.status_code == 422


class HtmlOllamaResponse:
    status_code = 200
    text = "<html>proxy lỗi</html>"

    def json(self):
        import json
        return json.loads(self.text)


def test_api_llm_on_falls_back_to_rules_when_ollama_returns_html(client, monkeypatch):
    from app.config import settings
    from app.services import llm as llm_module
    from dataclasses import replace

    c, app = client
    monkeypatch.setattr(llm_module.httpx, "post", lambda *a, **k: HtmlOllamaResponse())
    app.state.cv_llm_extractor = CvLlmExtractor(llm_module.OllamaClient(replace(settings, ollama_base_url="http://ollama.test")))
    pdf = _minimal_pdf(["Tran Thi Binh", "Java Developer", "EXPERIENCE",
                        "Java Developer - FPT Software 01/2020 - 05/2023"])
    resp = c.post("/parser/extract?llm=on", files={"file": ("cv.pdf", pdf, "application/pdf")})
    assert resp.status_code == 200
    body = resp.json()
    assert body["extraction_method"] == "RULE_BASED"
    assert WARN_LLM_FAILED in body["warnings"]


def test_refine_never_raises_on_unexpected_errors():
    rule = parse_cv(ODD_CV, DICTIONARY)
    for llm in (FakeLlm(error=AttributeError("'NoneType' object has no attribute 'get'")),
                FakeLlm(answer={"experiences": "không phải danh sách", "skills": 5, "full_name": ["x"]})):
        cv = CvLlmExtractor(llm).refine(rule, ODD_CV, "on")
        assert cv.experiences == rule.experiences
