from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.services import cv_parser
from app.services.cv_parser import UnsupportedFileError, extract_text, parse_cv
from app.services.skills import SkillDictionary

TEST_SETTINGS = replace(settings, embedding_backend="bow", core_base_url="", require_api_key=False)
DICTIONARY = SkillDictionary(TEST_SETTINGS).build()

CV_TEXT = """NGUYỄN VĂN AN
Backend Developer
Email: an.nguyen@example.com | SĐT: 0912 345 678
Địa chỉ: Cầu Giấy, Hà Nội
github.com/annguyen
MỤC TIÊU NGHỀ NGHIỆP
Trở thành kỹ sư backend vững vàng về hệ thống phân tán.
KINH NGHIỆM LÀM VIỆC
Công ty TNHH Phần mềm ABC
Backend Developer | 03/2022 - Hiện tại
- Xây dựng REST API bằng Java, Spring Boot
- Tối ưu truy vấn MySQL
Thực tập sinh Java - Công ty Cổ phần XYZ   06/2021 - 12/2021
- Viết unit test với JUnit
HỌC VẤN
Đại học Bách khoa Hà Nội, Cử nhân Công nghệ thông tin   2017 - 2021
KỸ NĂNG
Ngôn ngữ: Java, Python
Công cụ: Docker, Git, Figma
Giao tiếp, làm việc nhóm
DỰ ÁN
Hệ thống quản lý kho
"""


def test_parse_contact_name_and_location():
    cv = parse_cv(CV_TEXT, DICTIONARY)
    assert cv.full_name.value == "Nguyễn Văn An"
    assert cv.contact.email.value == "an.nguyen@example.com"
    assert cv.contact.phone.value == "0912345678"
    assert cv.contact.github_url.value == "github.com/annguyen"
    assert cv.location.value == "Cầu Giấy, Hà Nội"
    assert cv.summary_text == "Trở thành kỹ sư backend vững vàng về hệ thống phân tán."


def test_parse_experiences_split_by_date_ranges():
    exps = parse_cv(CV_TEXT, DICTIONARY).experiences
    assert len(exps) == 2
    first, second = exps
    assert first.company.value == "Công ty TNHH Phần mềm ABC"
    assert first.job_title.value == "Backend Developer"
    assert (first.start_date.value, first.end_date.value) == ("03/2022", "Hiện tại")
    assert "Tối ưu truy vấn MySQL" in first.raw_text
    assert second.company.value == "Công ty Cổ phần XYZ"
    assert second.job_title.value == "Thực tập sinh Java"
    assert (second.start_date.value, second.end_date.value) == ("06/2021", "12/2021")


def test_parse_education_and_skills():
    cv = parse_cv(CV_TEXT, DICTIONARY)
    [edu] = cv.educations
    assert edu.school.value == "Đại học Bách khoa Hà Nội"
    assert edu.degree.value == "Cử nhân Công nghệ thông tin"
    assert (edu.start_date.value, edu.end_date.value) == ("2017", "2021")

    names = [s.name for s in cv.skills]
    assert names[:4] == ["Java", "Python", "Docker", "Git"]   # trong danh mục, độ tin cậy cao
    assert {"Figma", "Giao tiếp", "làm việc nhóm"} <= set(names)
    assert "Spring Boot" not in names   # chỉ lấy trong mục kỹ năng khi có mục này
    assert cv.warnings == []


def test_warnings_when_structure_not_found():
    cv = parse_cv("ghi chú linh tinh không có cấu trúc\nJava", DICTIONARY, used_ocr=True)
    assert cv.experiences == []
    assert [s.name for s in cv.skills] == ["Java"]
    assert "OCR" in cv.warnings[0]
    assert len(cv.warnings) == 3


def _minimal_pdf(lines: list[str]) -> bytes:
    """PDF 1 trang có lớp chữ (font Helvetica, chỉ ASCII) để test không cần thư viện tạo PDF."""
    content = "BT /F1 12 Tf 50 750 Td 16 TL " + " ".join(f"({l}) Tj T*" for l in lines) + " ET"
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        "/Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(content)} >>\nstream\n{content}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = "%PDF-1.4\n", []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{obj}\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n" + "".join(f"{o:010d} 00000 n \n" for o in offsets)
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return out.encode("latin-1")


PDF_LINES = ["Tran Thi Binh", "Email: binh@example.com", "SKILLS", "Java, Spring Boot, Docker",
             "EXPERIENCE", "Java Developer - FPT Software 01/2020 - 05/2023", "- Build REST API"]


def test_extract_text_from_pdf_with_text_layer():
    text, used_ocr = extract_text(_minimal_pdf(PDF_LINES))
    assert not used_ocr
    assert "binh@example.com" in text and "Spring Boot" in text


def test_extract_text_rejects_other_files():
    with pytest.raises(UnsupportedFileError):
        extract_text(b"PK\x03\x04 file docx")


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr("app.main.settings", TEST_SETTINGS)
    monkeypatch.setattr("app.security.settings", TEST_SETTINGS)
    from app.main import app

    with TestClient(app) as c:
        yield c


def test_api_extracts_pdf(client):
    resp = client.post("/parser/extract", files={"file": ("cv.pdf", _minimal_pdf(PDF_LINES), "application/pdf")})
    assert resp.status_code == 200
    body = resp.json()
    assert body["full_name"]["value"] == "Tran Thi Binh"            # snake_case như Java/frontend đang đọc
    assert body["contact"]["email"]["value"] == "binh@example.com"
    assert body["experiences"][0]["company"]["value"] == "FPT Software"
    assert body["experiences"][0]["job_title"]["value"] == "Java Developer"
    assert [s["name"] for s in body["skills"]] == ["Java", "Spring Boot", "Docker"]


def test_api_rejects_unsupported_file(client):
    resp = client.post("/parser/extract", files={"file": ("cv.txt", b"hello", "text/plain")})
    assert resp.status_code == 415
    assert "PDF" in resp.json()["detail"]


def test_api_returns_503_when_ocr_missing(client, monkeypatch):
    def no_ocr(image):
        raise cv_parser.OcrUnavailableError("Máy chủ chưa cài Tesseract OCR để đọc ảnh / PDF scan.")

    monkeypatch.setattr(cv_parser, "_ocr", no_ocr)
    from PIL import Image
    import io
    buf = io.BytesIO()
    Image.new("RGB", (20, 20), "white").save(buf, format="PNG")
    resp = client.post("/parser/extract", files={"file": ("cv.png", buf.getvalue(), "image/png")})
    assert resp.status_code == 503
    assert "Tesseract" in resp.json()["detail"]


def test_section_headers_tolerate_ocr_accent_errors():
    text = "TRAN THI BINH\nKINH NGHIEM LAM VIEC\nJava Developer - Công ty ABC 01/2022 - Hiện tại\nHỌC VÁN\nĐại học Bách khoa 2017 - 2021"
    cv = parse_cv(text, DICTIONARY)
    assert [e.company.value for e in cv.experiences] == ["Công ty ABC"]
    assert [e.school.value for e in cv.educations] == ["Đại học Bách khoa"]
