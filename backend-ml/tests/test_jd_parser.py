"""Đọc JD: nhãn thông tin, chia mục, file Word, API và phần nhờ LLM chia mục."""
import io
import zipfile
from dataclasses import replace
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.services import jd_parser
from app.services.cv_parser import UnreadableFileError, UnsupportedFileError
from app.services.docx_reader import BrokenDocxError, read_docx
from app.services.jd_parser import JdLlmSectioner, extract_jd_text, parse_date, parse_jd, parse_salary
from app.services.llm import LlmUnavailableError

TODAY = date(2026, 12, 28)
SKILLS = {s: s for s in ["java", "spring boot", "mysql", "docker", "git", "react"]}


def parse(text, **kw):
    return parse_jd(text, SKILLS, today=TODAY, **kw)


JD_VI = """CÔNG TY CỔ PHẦN CÔNG NGHỆ ABC
TUYỂN DỤNG 02 LẬP TRÌNH VIÊN JAVA
Địa điểm làm việc: Tầng 5, 12 Duy Tân, Cầu Giấy, Hà Nội
Mức lương: 15 - 25 triệu
Hình thức: Toàn thời gian
Hạn nộp hồ sơ: 31/01/2027
Kinh nghiệm: 2 năm

1. MÔ TẢ CÔNG VIỆC
• Phát triển API bằng Spring Boot
• Tối ưu truy vấn MySQL, phối hợp với
đội frontend
2. Yêu cầu ứng viên:
- Tốt nghiệp đại học ngành CNTT
- Kỹ năng: Java, Git
3. Quyền lợi
- Lương tháng 13
- Được làm từ xa 1 ngày/tuần
Cách thức ứng tuyển
Gửi CV về hr@abc.vn"""


def test_full_vietnamese_jd():
    jd = parse(JD_VI)
    assert jd.title == "LẬP TRÌNH VIÊN JAVA"
    assert jd.location == "Tầng 5, 12 Duy Tân, Cầu Giấy, Hà Nội"
    assert (jd.salary_min, jd.salary_max, jd.salary_text) == (15, 25, None)
    assert jd.work_type == "FULL_TIME"
    assert jd.deadline == date(2027, 1, 31)
    assert jd.industry == "Công nghệ thông tin"
    assert jd.description == ("- Phát triển API bằng Spring Boot\n"
                              "- Tối ưu truy vấn MySQL, phối hợp với đội frontend\n"
                              "## Quyền lợi\n- Lương tháng 13\n- Được làm từ xa 1 ngày/tuần")
    assert jd.requirements == "Kinh nghiệm: 2 năm\n- Tốt nghiệp đại học ngành CNTT\n- Kỹ năng: Java, Git"
    assert jd.warnings == [jd_parser.WARN_APPLY_SKIPPED]
    assert "hr@abc.vn" not in jd.description + jd.requirements


def test_english_jd_and_usd_salary():
    jd = parse("""Senior Backend Engineer
Location: Ho Chi Minh City
Salary: $1,500 - $2,500 gross
Job type: Full-time
Responsibilities
- Build REST services
What we're looking for:
- 3+ years with Java
What we offer
- 13th month salary
Application deadline: Jan 15, 2027""")
    assert (jd.title, jd.location, jd.work_type) == ("Senior Backend Engineer", "Ho Chi Minh City", "FULL_TIME")
    assert (jd.salary_min, jd.salary_max, jd.salary_text) == (None, None, "$1,500 - $2,500 gross")
    assert jd_parser.WARN_SALARY_TEXT in jd.warnings
    assert jd.deadline == date(2027, 1, 15)
    assert jd.requirements == "- 3+ years with Java"


def test_labels_on_their_own_line():
    jd = parse("""Vị trí tuyển dụng
Nhân viên kinh doanh phần mềm
Địa điểm làm việc
- Hà Nội: Cầu Giấy
- Đà Nẵng: Hải Châu
Mô tả công việc
Tìm kiếm khách hàng mới
Yêu cầu
Giao tiếp tốt""")
    assert jd.title == "Nhân viên kinh doanh phần mềm"
    assert jd.location == "Hà Nội: Cầu Giấy; Đà Nẵng: Hải Châu"
    assert jd.industry == "Kinh doanh - Bán hàng"
    assert (jd.description, jd.requirements) == ("Tìm kiếm khách hàng mới", "Giao tiếp tốt")


def test_ocr_noise_and_title_split_over_two_lines():
    jd = parse("CÔNG TY TNHH AN PHÁT\nTUYẾN DỤNG 03 NHÂN VIÊN KẾ\nTOÁN\nI. MÔ TẢ CÔNG VIỆC\n« Lập báo cáo thuế\n"
               "II. YÊU CẦU ỨNG VIÊN\n« Thạo Excel\nIll. QUYỀN LỢI\n« Thưởng tháng 13", used_ocr=True)
    assert (jd.title, jd.industry) == ("NHÂN VIÊN KẾ TOÁN", "Kế toán - Kiểm toán")
    assert jd.description == "- Lập báo cáo thuế\n## Quyền lợi\n- Thưởng tháng 13"
    assert jd.requirements == "- Thạo Excel"


@pytest.mark.parametrize("first_line, title", [
    ("Chuyên viên tuyển dụng", "Chuyên viên tuyển dụng"),
    ("Nhân viên kinh doanh trực tuyến", "Nhân viên kinh doanh trực tuyến"),
    ("Công ty ABC cần tuyển 2 bạn thiết kế đồ hoạ (số lượng: 2)", "thiết kế đồ hoạ"),
])
def test_title(first_line, title):
    assert parse(f"{first_line}\nMô tả công việc\nLàm việc\nYêu cầu\nChăm chỉ").title == title


def test_missing_fields_stay_empty():
    jd = parse("Mô tả công việc:\nHỗ trợ khách hàng qua điện thoại\nDoanh số mục tiêu 500 triệu\nYêu cầu:\nNhanh nhẹn")
    assert (jd.salary_min, jd.salary_max, jd.salary_text) == (None, None, None)
    assert (jd.location, jd.deadline, jd.work_type, jd.industry) == (None, None, None, None)


def test_without_sections_everything_goes_to_description():
    jd = parse("Quán cà phê ABC cần tuyển nhân viên pha chế làm việc ở Đà Nẵng, lương 6-8 triệu, làm part-time buổi tối.")
    assert jd_parser.WARN_NO_SECTIONS in jd.warnings
    assert jd.requirements == "" and "pha chế" in jd.description
    assert (jd.salary_min, jd.salary_max, jd.work_type, jd.location) == (6, 8, "PART_TIME", "Đà Nẵng")


@pytest.mark.parametrize("value, expected", [
    ("15 - 25 triệu", (15, 25, "")),
    ("15tr-25tr/tháng", (15, 25, "")),
    ("15.000.000 - 25.000.000 VNĐ", (15, 25, "")),
    ("10,000,000 đ", (10, 10, "")),
    ("Từ 10 triệu", (10, None, "")),
    ("Up to 40 triệu", (None, 40, "")),
    ("Lên đến 30tr", (None, 30, "")),
    ("12,5 - 15,5 triệu", (12, 16, "12,5 - 15,5 triệu")),
    ("Thỏa thuận", (None, None, "Thỏa thuận")),
    ("Cạnh tranh", (None, None, "Thỏa thuận")),
    ("25.000đ/giờ", (None, None, "25.000đ/giờ")),
    ("1000 - 2000 USD", (None, None, "1000 - 2000 USD")),
    ("25 - 15 triệu", (None, None, "")),
    ("tháng 13", (None, None, "")),
    ("", (None, None, "")),
])
def test_salary(value, expected):
    assert parse_salary(value) == expected


@pytest.mark.parametrize("value, expected", [
    ("31/12/2026", date(2026, 12, 31)),
    ("5-1-27", date(2027, 1, 5)),
    ("15/01", date(2027, 1, 15)),       # thiếu năm: lần tới gần nhất
    ("20/12", date(2026, 12, 20)),      # vừa qua: không tự đẩy sang năm sau
    ("ngày 30 tháng 1 năm 2027", date(2027, 1, 30)),
    ("2027-02-03", date(2027, 2, 3)),
    ("31 March 2027", date(2027, 3, 31)),
    ("31/02/2027", None),
    ("khi đủ người", None),
])
def test_dates(value, expected):
    assert parse_date(value, TODAY) == expected


def test_past_and_far_deadlines_are_dropped_with_warning():
    base = "Mô tả công việc:\nBán hàng tại cửa hàng\nYêu cầu:\nNhanh nhẹn\nHạn nộp: "
    past, far = parse(base + "01/10/2026"), parse(base + "01/10/2028")
    assert past.deadline is None and any("01/10/2026" in w for w in past.warnings)
    assert far.deadline is None and any("365" in w for w in far.warnings)


def test_long_input_is_truncated():
    jd = parse("Mô tả công việc:\n" + "Làm việc chăm chỉ\n" * 5000)
    assert jd_parser.WARN_TRUNCATED in jd.warnings and len(jd.description) <= 20000


# ---------------------------------------------------------------- Word

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def docx(body: str, prefix: str = "") -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", f'<?xml version="1.0"?>{prefix}<w:document {W}><w:body>{body}</w:body></w:document>')
    return buf.getvalue()


def p(text: str, bullet: bool = False) -> str:
    props = '<w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr>' if bullet else ""
    return f"<w:p>{props}<w:r><w:t>{text}</w:t></w:r></w:p>"


def test_docx_with_table_and_bullets():
    row = f"<w:tr><w:tc>{p('Mức lương')}</w:tc><w:tc>{p('20 triệu')}</w:tc></w:tr>"
    data = docx(p("Kế toán tổng hợp") + f"<w:tbl>{row}</w:tbl>" + p("MÔ TẢ CÔNG VIỆC", True) + p("Lập báo cáo thuế", True)
                + p("YÊU CẦU") + p("Có chứng chỉ kế toán", True))
    text, used_ocr = extract_jd_text(data)
    assert not used_ocr
    jd = parse(text)
    assert (jd.title, jd.salary_min, jd.industry) == ("Kế toán tổng hợp", 20, "Kế toán - Kiểm toán")
    assert (jd.description, jd.requirements) == ("- Lập báo cáo thuế", "- Có chứng chỉ kế toán")


def test_bad_files():
    with pytest.raises(UnsupportedFileError, match=".docx"):
        extract_jd_text(b"\xd0\xcf\x11\xe0" + b"0" * 100)
    with pytest.raises(UnsupportedFileError, match="Word"):
        extract_jd_text(b"MZ khong phai tai lieu")
    with pytest.raises(UnsupportedFileError):
        extract_jd_text(b"PK\x03\x04 zip hong")
    with pytest.raises(UnreadableFileError):
        extract_jd_text(docx(p("")))
    with pytest.raises(BrokenDocxError):
        read_docx(docx("<w:p>"))
    with pytest.raises(BrokenDocxError):
        read_docx(docx(p("&a;"), '<!DOCTYPE x [<!ENTITY a "aaaa">]>'))


def test_docx_zip_bomb_is_rejected(monkeypatch):
    monkeypatch.setattr("app.services.docx_reader.MAX_DOCUMENT_XML_BYTES", 1000)
    with pytest.raises(BrokenDocxError, match="quá lớn"):
        read_docx(docx(p("a" * 5000)))


# ---------------------------------------------------------------- LLM chia mục

FREE_FORM = """Tìm đồng đội cho nhóm Backend
Bạn sẽ xây dựng hệ thống thanh toán
Mỗi tuần bàn giao một tính năng
Bạn biết Java và SQL
Bạn thích học hỏi
Có thưởng cuối năm"""


class FakeLlm:
    model = "fake"

    def __init__(self, reply):
        self.reply, self.calls = reply, 0

    def chat_json(self, system, user, options=None):
        self.calls += 1
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def refine(reply, text=FREE_FORM):
    llm = FakeLlm(reply)
    return JdLlmSectioner(llm).refine(parse(text), text, SKILLS, today=TODAY), llm


def test_llm_only_points_at_lines():
    jd, _ = refine({"description": 2, "requirements": 4, "benefits": 6})
    assert jd.description == ("Bạn sẽ xây dựng hệ thống thanh toán\nMỗi tuần bàn giao một tính năng\n"
                              "## Quyền lợi\nCó thưởng cuối năm")
    assert jd.requirements == "Bạn biết Java và SQL\nBạn thích học hỏi"
    assert jd.extraction_method == "RULE_BASED+LLM" and jd_parser.WARN_LLM_USED in jd.warnings


@pytest.mark.parametrize("reply", [{}, {"requirements": 0}, {"requirements": 99}, {"requirements": "4"},
                                   {"requirements": True}, {"description": 4, "requirements": 4}])
def test_bad_llm_answers_keep_rule_result(reply):
    jd, _ = refine(reply)
    assert jd == parse(FREE_FORM)


def test_llm_failure_and_unneeded_call():
    jd, _ = refine(LlmUnavailableError("tắt"))
    assert jd.description == parse(FREE_FORM).description and jd_parser.WARN_LLM_FAILED in jd.warnings
    jd, llm = refine({"requirements": 1}, JD_VI)
    assert llm.calls == 0 and jd == parse(JD_VI)


# ---------------------------------------------------------------- API

@pytest.fixture
def client(monkeypatch):
    test_settings = replace(settings, embedding_backend="bow", core_base_url="", require_api_key=False,
                            cv_parser_llm_enabled=False)
    monkeypatch.setattr("app.main.settings", test_settings)
    monkeypatch.setattr("app.security.settings", test_settings)
    from app.main import app
    with TestClient(app) as c:
        yield c


def test_endpoint(client):
    body = client.post("/parser/extract-jd", data={"text": JD_VI}).json()
    assert body["title"] == "LẬP TRÌNH VIÊN JAVA" and body["salaryMin"] == 15 and body["workType"] == "FULL_TIME"
    word = client.post("/parser/extract-jd", files={"file": ("jd.docx", docx("".join(p(l) for l in JD_VI.splitlines())))})
    assert word.status_code == 200 and word.json()["requirements"] == body["requirements"]
    assert client.post("/parser/extract-jd").status_code == 400
    assert client.post("/parser/extract-jd", data={"text": "ngắn quá"}).status_code == 400
    assert client.post("/parser/extract-jd", files={"file": ("a.exe", b"MZ....")}).status_code == 415
