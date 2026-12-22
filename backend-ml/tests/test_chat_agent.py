import json
from dataclasses import replace

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.schemas import ChatAnalyzeRequest, ChatJob, ChatProfile, ChatReplyRequest, ChatTurn
from app.services import llm
from app.services.chat_agent import INDUSTRIES, OUT_OF_SCOPE_REPLY, ChatAgent, is_known_route, strip_unknown_links, is_probably_english, load_knowledge, strip_accents
from app.services.llm import LlmUnavailableError, OllamaClient
from app.services.skills import SkillDictionary

TEST_SETTINGS = replace(settings, embedding_backend="bow", core_base_url="", require_api_key=False)


class FakeStreamLlm:
    """LLM giả cho chatbot: trả các đoạn chữ cho trước, hoặc lỗi khi mở / giữa chừng."""

    model = "fake-llm"

    def __init__(self, chunks=("Xin ", "chào"), open_error=None, mid_error=None):
        self.chunks, self.open_error, self.mid_error = list(chunks), open_error, mid_error
        self.messages = None

    def chat_json(self, system, user):  # không dùng cho chatbot
        raise AssertionError("chatbot không gọi chat_json")

    def open_chat_stream(self, messages):
        self.messages = messages
        if self.open_error:
            raise self.open_error

        def gen():
            yield from self.chunks
            if self.mid_error:
                raise self.mid_error

        return gen()


def make_agent(llm_client=None):
    return ChatAgent(llm_client or FakeStreamLlm(), SkillDictionary(TEST_SETTINGS))


def analyze(message, role="CANDIDATE"):
    return make_agent().analyze(ChatAnalyzeRequest(message=message, role=role))


# ---------------------------------------------------------------- analyze

def test_strip_accents_handles_vietnamese():
    assert strip_accents("Hồ Chí Minh  Đà Nẵng") == "ho chi minh da nang"


def test_job_search_with_skill_location_and_salary():
    r = analyze("Tìm việc Java ở Hà Nội lương trên 20 triệu")
    assert r.intent == "JOB_SEARCH"
    assert "Java" in r.keywords
    assert r.location == "Hà Nội"
    assert r.salary_min == 20 and r.salary_max is None


def test_unaccented_query_and_salary_range_and_work_type():
    r = analyze("co viec frontend remote 15-25tr o sai gon khong")
    assert r.intent == "JOB_SEARCH"
    assert r.keywords[0] == "Frontend"
    assert r.location == "Hồ Chí Minh"
    assert r.work_type == "REMOTE"
    assert (r.salary_min, r.salary_max) == (15, 25)


def test_salary_max_only():
    r = analyze("Việc kế toán dưới 12 triệu")
    assert r.intent == "JOB_SEARCH"
    assert r.keywords == ["Kế toán"]
    assert (r.salary_min, r.salary_max) == (None, 12)


@pytest.mark.parametrize("message,industry,keywords", [
    ("Có việc ngành ngân hàng ở Hà Nội không", "Tài chính - Ngân hàng", []),
    ("tim viec logistics o sai gon", "Logistics - Vận tải", []),
    ("Việc developer trong lĩnh vực y tế", "Y tế - Dược phẩm", ["Developer"]),
    ("Tìm việc kế toán ở công ty xây dựng", "Xây dựng - Bất động sản", ["Kế toán"]),
])
def test_industry_filter(message, industry, keywords):
    r = analyze(message)
    assert r.intent == "JOB_SEARCH"
    assert r.industry == industry
    assert r.keywords == keywords


def test_common_words_are_not_industries():
    # "được" bỏ dấu là "duoc", "có khi" là "co khi": không được hiểu thành lĩnh vực
    r = analyze("Có việc Java ở Hà Nội không, lương được bao nhiêu, có khi nào tuyển gấp")
    assert r.industry is None
    # Hỏi phúc lợi bảo hiểm không phải tìm ngành bảo hiểm
    assert analyze("Việc kế toán có bảo hiểm không").industry is None


def test_industry_values_match_backend_core():
    # Phải khớp JobIndustry.VALUES (backend-core); backend-core bỏ giá trị lạ nên lệch thì lọc âm thầm mất tác dụng
    backend_values = {
        "Công nghệ thông tin", "Tài chính - Ngân hàng", "Kế toán - Kiểm toán", "Kinh doanh - Bán hàng",
        "Marketing - Truyền thông", "Thiết kế - Sáng tạo", "Nhân sự - Hành chính", "Sản xuất - Kỹ thuật",
        "Xây dựng - Bất động sản", "Logistics - Vận tải", "Y tế - Dược phẩm", "Giáo dục - Đào tạo",
        "Du lịch - Khách sạn", "Năng lượng", "Khác",
    }
    assert {value for _, value in INDUSTRIES} <= backend_values


def test_how_to_question_is_guide_even_with_job_words():
    r = analyze("Làm sao để đăng tin tuyển dụng?", role="EMPLOYER")
    assert r.intent == "GUIDE"
    assert r.keywords == [] and r.location is None


@pytest.mark.parametrize("message,intent", [
    ("What should I do if my job post is rejected?", "GUIDE"),
    ("How do I post a job?", "GUIDE"),
    ("Find Java jobs in Hanoi paying over 20 million", "JOB_SEARCH"),
    ("any jobs for a tester in Da Nang?", "JOB_SEARCH"),
])
def test_english_intents(message, intent):
    assert analyze(message, role="EMPLOYER").intent == intent


def test_english_salary_and_location():
    r = analyze("Find Java jobs in Hanoi paying over 20 million")
    assert (r.location, r.salary_min, "Java" in r.keywords) == ("Hà Nội", 20, True)


def test_plain_greeting_is_guide():
    assert analyze("Xin chào").intent == "GUIDE"


def test_profile_match_for_candidate_only():
    assert analyze("Có việc nào phù hợp với tôi ở Hà Nội không?").intent == "PROFILE_MATCH"
    assert analyze("Gợi ý việc phù hợp với tôi", role="EMPLOYER").intent == "JOB_SEARCH"


def test_short_aliases_need_word_boundaries():
    # "hn" không được khớp bên trong từ khác, "dev" không khớp "devops" -> DevOps
    r = analyze("tìm việc devops")
    assert r.keywords == ["DevOps"]
    assert r.location is None


def test_generic_developer_dropped_when_specific_keyword_exists():
    r = analyze("Tìm việc lập trình viên Python")
    assert "Developer" not in r.keywords
    assert "Python" in r.keywords


# ---------------------------------------------------------------- knowledge & prompt

def test_knowledge_file_parses_all_audiences():
    sections = load_knowledge()
    audiences = {s.audience for s in sections}
    assert audiences == {"all", "candidate", "employer"}
    assert all(s.body for s in sections)


def test_select_knowledge_respects_role():
    agent = make_agent()
    employer = agent.select_knowledge("đăng tin tuyển dụng thế nào", "EMPLOYER")
    assert any("Đăng và quản lý tin" in s.title for s in employer)
    candidate = agent.select_knowledge("đăng tin tuyển dụng thế nào", "CANDIDATE")
    assert all(s.audience in ("all", "candidate") for s in candidate)


def test_english_question_matches_knowledge_via_keywords():
    agent = make_agent()
    sections, relevant = agent._select("What should I do if my job post is rejected?", "EMPLOYER")
    assert relevant
    assert any("Đăng và quản lý tin" in s.title for s in sections)
    # dòng Từ khoá không lọt vào nội dung gửi cho LLM
    assert all("Từ khoá" not in s.body for s in sections)


def test_greeting_falls_back_to_intro_sections():
    titles = [s.title for s in make_agent().select_knowledge("hello", "CANDIDATE")]
    assert "Giới thiệu Worklify" in titles


def test_build_messages_includes_jobs_profile_and_trimmed_history():
    agent = make_agent()
    history = [ChatTurn(role="USER" if i % 2 == 0 else "ASSISTANT", content=f"lượt {i} " + "x" * 700)
               for i in range(10)]
    req = ChatReplyRequest(
        role="CANDIDATE", user_name="An", message="Việc Java ở Hà Nội?", history=history,
        intent="JOB_SEARCH", job_search_performed=True, search_summary="Java, Hà Nội",
        jobs=[ChatJob(id=1, title="Backend Java", company_name="ACME", location="Hà Nội", salary_range="20 - 30 triệu")],
        profile=ChatProfile(headline="Backend Developer", skills=["Java", "MySQL"], years_of_experience=2),
    )
    messages = agent.build_messages(req)
    assert messages[0]["role"] == "system"
    assert len(messages) == 1 + 6 + 1  # system + 6 lượt gần nhất + câu hỏi
    assert messages[1]["content"].startswith("lượt 4")
    assert all(len(m["content"]) <= 601 for m in messages[1:-1])
    last = messages[-1]["content"]
    assert "1. Backend Java — ACME, Hà Nội, 20 - 30 triệu" in last
    assert "tiêu chí: Java, Hà Nội" in last
    assert "kỹ năng: Java, MySQL" in last
    assert "CÂU HỎI: Việc Java ở Hà Nội?" in last
    assert "đã tìm thấy 1 tin" in last.split("YÊU CẦU:")[1]


def test_build_messages_says_when_no_job_matched():
    req = ChatReplyRequest(role="CANDIDATE", message="việc Rust", intent="JOB_SEARCH", job_search_performed=True)
    last = make_agent().build_messages(req)[-1]["content"]
    assert "không có tin đang mở nào khớp" in last
    assert "/jobs" in last.split("YÊU CẦU:")[1]


def test_off_topic_question_gets_fixed_refusal():
    req = ChatReplyRequest(role="CANDIDATE", message="Thủ đô của nước Pháp là gì?")
    task = make_agent().build_messages(req)[-1]["content"].split("YÊU CẦU:")[1]
    assert "không liên quan" in task and OUT_OF_SCOPE_REPLY in task


def test_english_question_asks_for_english_reply():
    assert is_probably_english("How do I upload my existing PDF CV?")
    assert not is_probably_english("lam sao tao cv")
    assert not is_probably_english("Làm sao tạo CV?")
    req = ChatReplyRequest(role="CANDIDATE", message="How do I upload my existing PDF CV?")
    assert "tiếng Anh" in make_agent().build_messages(req)[-1]["content"].split("YÊU CẦU:")[1]


def test_greeting_is_not_refused():
    req = ChatReplyRequest(role="EMPLOYER", message="Xin chào")
    task = make_agent().build_messages(req)[-1]["content"].split("YÊU CẦU:")[1]
    assert "Chào lại" in task and "đăng tin" in task and OUT_OF_SCOPE_REPLY not in task


def test_guide_question_gets_guide_task():
    req = ChatReplyRequest(role="EMPLOYER", message="Làm sao đăng tin?")
    task = make_agent().build_messages(req)[-1]["content"].split("YÊU CẦU:")[1]
    assert "dựa trên KIẾN THỨC" in task and "có vẻ không liên quan" not in task


# ---------------------------------------------------------------- API

@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr("app.main.settings", TEST_SETTINGS)
    monkeypatch.setattr("app.security.settings", TEST_SETTINGS)
    from app.main import app

    with TestClient(app) as c:
        yield c, app


def test_analyze_endpoint(client):
    c, app = client
    app.state.chat_agent = make_agent()
    resp = c.post("/agent/chat/analyze", json={"message": "tìm việc Java ở Đà Nẵng", "role": "CANDIDATE"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["intent"] == "JOB_SEARCH"
    assert body["location"] == "Đà Nẵng"
    assert "workType" in body and "salaryMin" in body


def test_reply_endpoint_streams_ndjson(client):
    c, app = client
    app.state.chat_agent = make_agent(FakeStreamLlm(chunks=["Chào ", "bạn"]))
    resp = c.post("/agent/chat/reply", json={"role": "CANDIDATE", "message": "hi", "history": None, "jobs": None})
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("application/x-ndjson")
    lines = [json.loads(x) for x in resp.text.strip().splitlines()]
    assert lines == [{"delta": "Chào "}, {"delta": "bạn"}, {"done": True}]


def test_reply_endpoint_503_when_llm_down(client):
    c, app = client
    app.state.chat_agent = make_agent(FakeStreamLlm(open_error=LlmUnavailableError("Ollama chưa chạy")))
    resp = c.post("/agent/chat/reply", json={"role": "EMPLOYER", "message": "hi"})
    assert resp.status_code == 503


def test_reply_endpoint_reports_error_mid_stream(client):
    c, app = client
    app.state.chat_agent = make_agent(FakeStreamLlm(chunks=["Một "], mid_error=LlmUnavailableError("đứt")))
    lines = [json.loads(x) for x in c.post("/agent/chat/reply", json={"role": "CANDIDATE", "message": "hi"})
             .text.strip().splitlines()]
    assert lines[0] == {"delta": "Một "}
    assert "error" in lines[-1]
    assert {"done": True} not in lines


def test_job_results_reply_is_built_from_real_cards_without_llm():
    llm = FakeStreamLlm(chunks=["không được gọi"])
    req = ChatReplyRequest(role="CANDIDATE", message="data analyst Hà Nội", intent="JOB_SEARCH",
                           job_search_performed=True,
                           jobs=[{"id": 31, "title": "Data Analyst", "companyName": "Công ty TNHH Giải pháp Dữ liệu DataViet",
                                  "location": "Hà Nội", "salaryRange": "20 - 30 triệu"}])
    text = "".join(make_agent(llm).open_reply(req))
    assert "- **Data Analyst** — Công ty TNHH Giải pháp Dữ liệu DataViet, Hà Nội, 20 - 30 triệu" in text
    assert text.startswith("Mình tìm thấy 1 tin") and "không được gọi" not in text


def test_profile_match_reply_mentions_profile():
    req = ChatReplyRequest(role="CANDIDATE", message="Việc nào hợp với hồ sơ của tôi?", intent="PROFILE_MATCH",
                           job_search_performed=True, jobs=[{"id": 28, "title": "Frontend Developer (ReactJS)"}])
    text = "".join(make_agent().open_reply(req))
    assert text.startswith("Dựa trên hồ sơ") and "/jobs/" not in text


def test_known_routes():
    assert all(map(is_known_route, ["/jobs", "/jobs/28", "/employer/applications", "/candidate/cv-manager"]))
    assert not any(map(is_known_route, ["/jobs/front-end-developer-reactjs", "/employer/ai-ranking", "/admin/users"]))


def test_strip_unknown_links_across_chunks():
    chunks = ["Xem [Frontend Dev", "eloper](/jobs/front-end", "-dev) hoặc [tin](/jo", "bs/28) nhé, [mở ngoặc"]
    assert "".join(strip_unknown_links(chunks)) == "Xem Frontend Developer hoặc tin (/jobs/28) nhé, [mở ngoặc"


def test_llm_reply_strips_invented_markdown_links():
    llm = FakeStreamLlm(chunks=["Vào [Xếp hạng](/employer/ai-ranking", ") để xem."])
    req = ChatReplyRequest(role="EMPLOYER", message="Làm sao xem ứng viên nào hợp với tin của tôi nhất?")
    assert "".join(make_agent(llm).open_reply(req)) == "Vào Xếp hạng để xem."


def test_ai_ranking_question_gets_ranking_instructions():
    sections, relevant = make_agent()._select("Làm sao xem ứng viên nào hợp với tin của tôi nhất?", "EMPLOYER")
    assert relevant and any("Xếp hạng bằng AI" in s.body for s in sections)


def test_reply_rejects_admin_role(client):
    c, app = client
    app.state.chat_agent = make_agent()
    assert c.post("/agent/chat/reply", json={"role": "ADMIN", "message": "hi"}).status_code == 422


def test_chat_requires_api_key(monkeypatch):
    strict = replace(TEST_SETTINGS, require_api_key=True, internal_api_key="k" * 30)
    monkeypatch.setattr("app.main.settings", TEST_SETTINGS)
    monkeypatch.setattr("app.security.settings", strict)
    from app.main import app

    with TestClient(app) as c:
        app.state.chat_agent = make_agent()
        assert c.post("/agent/chat/analyze", json={"message": "x", "role": "CANDIDATE"}).status_code == 403
        ok = c.post("/agent/chat/analyze", json={"message": "x", "role": "CANDIDATE"},
                    headers={"X-Internal-Api-Key": "k" * 30})
        assert ok.status_code == 200


# ---------------------------------------------------------------- Ollama stream

OLLAMA_SETTINGS = replace(settings, ollama_base_url="http://ollama.test:11434", ollama_model="qwen-test")


def _patch_transport(monkeypatch, handler):
    real_client = httpx.Client

    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return real_client(*args, **kwargs)

    monkeypatch.setattr(llm.httpx, "Client", factory)


def test_ollama_stream_yields_content_until_done(monkeypatch):
    seen = {}

    def handler(request):
        seen["body"] = json.loads(request.content)
        lines = [{"message": {"content": "Xin "}}, {"message": {"content": "chào"}}, {"done": True},
                 {"message": {"content": "không đọc tới"}}]
        return httpx.Response(200, content="\n".join(json.dumps(x) for x in lines).encode())

    _patch_transport(monkeypatch, handler)
    out = list(OllamaClient(OLLAMA_SETTINGS).open_chat_stream([{"role": "user", "content": "hi"}]))
    assert out == ["Xin ", "chào"]
    assert seen["body"]["stream"] is True
    assert seen["body"]["model"] == "qwen-test"
    assert "format" not in seen["body"]


def test_ollama_stream_missing_model_raises_on_open(monkeypatch):
    _patch_transport(monkeypatch, lambda request: httpx.Response(404, json={"error": "model not found"}))
    with pytest.raises(LlmUnavailableError, match="ollama pull qwen-test"):
        OllamaClient(OLLAMA_SETTINGS).open_chat_stream([])


def test_ollama_stream_error_line_raises(monkeypatch):
    _patch_transport(monkeypatch, lambda request: httpx.Response(200, content=b'{"error": "boom"}\n'))
    with pytest.raises(LlmUnavailableError, match="boom"):
        list(OllamaClient(OLLAMA_SETTINGS).open_chat_stream([]))


@pytest.mark.parametrize("message", [
    "viec java tren 1" + "0" * 400 + " trieu",
    "viec java tu 1" + "0" * 400 + " den 2" + "0" * 400 + " trieu",
    "viec java duoi 1" + "0" * 400 + " trieu",
    "viec java luong 99999999999 trieu",
])
def test_huge_salary_numbers_are_clamped(message):
    out = make_agent().analyze(ChatAnalyzeRequest(message=message, role="CANDIDATE"))
    for value in (out.salary_min, out.salary_max):
        assert value is None or 0 <= value <= 10_000


def test_huge_salary_clamped_to_max():
    out = make_agent().analyze(ChatAnalyzeRequest(message="viec java luong 99999999999 trieu", role="CANDIDATE"))
    assert out.salary_min == 10_000


def test_analyze_endpoint_huge_number_not_500(client):
    c, app = client
    app.state.chat_agent = make_agent()
    resp = c.post("/agent/chat/analyze",
                  json={"message": "viec java tren 1" + "0" * 400 + " trieu", "role": "CANDIDATE"})
    assert resp.status_code == 200
    assert resp.json()["salaryMin"] in (None, 10_000)
