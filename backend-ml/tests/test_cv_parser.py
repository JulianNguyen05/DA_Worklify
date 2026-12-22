from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.services import cv_parser
from app.services.cv_parser import UnsupportedFileError, extract_text, parse_cv
from app.services.skills import SkillDictionary

TEST_SETTINGS = replace(settings, embedding_backend="bow", core_base_url="", require_api_key=False,
                        cv_parser_llm_enabled=False)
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


# ---------------------------------------------------------------------------
# Các mục mới: chức danh, ngoại ngữ, chứng chỉ, dự án, hoạt động, giải thưởng, sở thích, mô tả, GPA.
# Chữ giống pypdfium2 đọc từ CV in bằng trình duyệt: gạch đầu dòng <ul> không còn ký tự "•".
# ---------------------------------------------------------------------------

ONE_COLUMN = """NGUYỄN VĂN AN
Lập trình viên Backend
Email: an.nguyen@example.com | SĐT: 0912 345 678 | Cầu Giấy, Hà Nội
Ngày sinh: 15/08/1999 | Giới tính: Nam
MỤC TIÊU NGHỀ NGHIỆP
Trở thành kỹ sư backend vững vàng về hệ thống phân tán.
KINH NGHIỆM LÀM VIỆC
Công ty TNHH Phần mềm ABC 03/2022 - Hiện tại
Backend Developer
Xây dựng REST API bằng Java, Spring Boot
Tối ưu truy vấn MySQL, giảm 40% thời gian
phản hồi của hệ thống
Công ty Cổ phần XYZ 06/2021 - 12/2021
Thực tập sinh Java
Viết unit test với JUnit
HỌC VẤN
Đại học Bách khoa Hà Nội 2017 - 2021
Cử nhân Công nghệ thông tin
GPA: 3.2/4
Khoá luận: Hệ thống gợi ý việc làm
KỸ NĂNG
Ngôn ngữ: Java, Python
Ngoại ngữ: Tiếng Hàn sơ cấp
NGOẠI NGỮ
Tiếng Anh: TOEIC 850
Tiếng Nhật - N3
CHỨNG CHỈ
2023 - AWS Certified Cloud Practitioner - Amazon Web Services
2022 - Oracle Certified Java Programmer
DỰ ÁN
Hệ thống quản lý kho 01/2023 - 06/2023
Vai trò: Backend Developer
Công nghệ: Spring Boot, MySQL, Redis
Thiết kế API nhập xuất kho
HOẠT ĐỘNG
CLB Tin học Bách khoa 2018 - 2020
Trưởng ban kỹ thuật
Tổ chức workshop lập trình cho 100 sinh viên
GIẢI THƯỞNG
2020 - Giải Nhì Olympic Tin học sinh viên - Hội Tin học Việt Nam
SỞ THÍCH
Đọc sách, chạy bộ, cờ vua
"""


def _values(items, *names):
    return [tuple(getattr(i, n).value if getattr(i, n) else None for n in names) for i in items]


def test_one_column_reads_job_title_birth_and_gender():
    cv = parse_cv(ONE_COLUMN, DICTIONARY)
    assert cv.full_name.value == "Nguyễn Văn An"
    assert cv.job_title.value == "Lập trình viên Backend"
    assert cv.location.value == "Cầu Giấy, Hà Nội"   # không có nhãn "Địa chỉ:"
    assert cv.date_of_birth.value == "15/08/1999"
    assert cv.gender.value == "Nam"


def test_one_column_descriptions_skip_header_lines_and_join_wrapped_lines():
    cv = parse_cv(ONE_COLUMN, DICTIONARY)
    first, second = cv.experiences
    assert (first.company.value, first.job_title.value) == ("Công ty TNHH Phần mềm ABC", "Backend Developer")
    assert first.description == ("Xây dựng REST API bằng Java, Spring Boot\n"
                                 "Tối ưu truy vấn MySQL, giảm 40% thời gian phản hồi của hệ thống")
    assert second.description == "Viết unit test với JUnit"
    [edu] = cv.educations
    assert edu.gpa.value == "3.2/4"
    assert edu.description == "Khoá luận: Hệ thống gợi ý việc làm"   # GPA, tên trường, bằng cấp không lặp lại


def test_one_column_reads_extra_sections():
    cv = parse_cv(ONE_COLUMN, DICTIONARY)
    # Dòng "Ngoại ngữ:" trong mục kỹ năng được chuyển sang ngoại ngữ
    assert _values(cv.languages, "name", "level") == [
        ("Tiếng Anh", "TOEIC 850"), ("Tiếng Nhật", "N3"), ("Tiếng Hàn", "sơ cấp")]
    assert "Tiếng Hàn sơ cấp" not in [s.name for s in cv.skills]
    assert _values(cv.certifications, "name", "issuer", "date") == [
        ("AWS Certified Cloud Practitioner", "Amazon Web Services", "2023"),
        ("Oracle Certified Java Programmer", None, "2022")]
    [project] = cv.projects
    assert _values([project], "name", "role", "start_date", "end_date") == [
        ("Hệ thống quản lý kho", "Backend Developer", "01/2023", "06/2023")]
    assert project.description == "Công nghệ: Spring Boot, MySQL, Redis\nThiết kế API nhập xuất kho"
    [activity] = cv.activities
    assert _values([activity], "organization", "role", "start_date") == [
        ("CLB Tin học Bách khoa", "Trưởng ban kỹ thuật", "2018")]
    assert _values(cv.awards, "title", "issuer", "date") == [
        ("Giải Nhì Olympic Tin học sinh viên", "Hội Tin học Việt Nam", "2020")]
    assert cv.hobbies == ["Đọc sách", "chạy bộ", "cờ vua"]
    assert cv.warnings == []


# Thứ tự chữ pypdfium2 đọc từ CV hai cột kiểu TopCV: cột trái (liên hệ, kỹ năng...) trước, rồi cột phải
# (họ tên, chức danh, kinh nghiệm...). Họ tên vì vậy nằm ngay sau mục "Sở thích".
TWO_COLUMN = """THÔNG TIN LIÊN HỆ
0987.654.321
thi.lan.tran@example.com
Quận 3, TP. Hồ Chí Minh
linkedin.com/in/lantran
KỸ NĂNG
ReactJS
JavaScript
Làm việc nhóm
NGOẠI NGỮ
Tiếng Anh (IELTS 7.0)
CHỨNG CHỈ
Meta Front-End Developer
(2023)
SỞ THÍCH
Du lịch, nhiếp ảnh
Trần Thị Lan
Frontend Developer
GIỚI THIỆU BẢN THÂN
Hơn 3 năm kinh nghiệm phát triển giao diện web với ReactJS.
KINH NGHIỆM LÀM VIỆC
Frontend Developer tại Công ty Cổ phần Công nghệ Sao Mai
08/2021 - Hiện tại
Phát triển trang quản trị bằng ReactJS và Redux
Viết test với Jest
Thực tập sinh Frontend tại Công ty TNHH Giải pháp Số Bình Minh
01/2021 - 07/2021
Cắt giao diện từ Figma
HỌC VẤN
Đại học Khoa học Tự nhiên TP.HCM
Kỹ sư Khoa học máy tính | 2017 - 2021
Điểm trung bình: 8.1/10
DỰ ÁN
Website bán sách trực tuyến
Vai trò: Trưởng nhóm frontend
Xây dựng giỏ hàng và thanh toán bằng ReactJS
GIẢI THƯỞNG
Sinh viên 5 tốt cấp trường (2020)
"""


def test_two_column_finds_name_and_title_in_the_middle():
    cv = parse_cv(TWO_COLUMN, DICTIONARY)
    assert cv.full_name.value == "Trần Thị Lan"
    assert cv.job_title.value == "Frontend Developer"
    assert cv.hobbies == ["Du lịch", "nhiếp ảnh"]          # tên và chức danh không bị tính vào sở thích
    assert cv.location.value == "Quận 3, TP. Hồ Chí Minh"  # địa chỉ không nhãn trong mục liên hệ
    assert cv.contact.phone.value == "0987654321"
    assert cv.warnings == []


def test_two_column_items_with_date_on_its_own_line():
    cv = parse_cv(TWO_COLUMN, DICTIONARY)
    assert _values(cv.experiences, "company", "job_title", "start_date", "end_date") == [
        ("Công ty Cổ phần Công nghệ Sao Mai", "Frontend Developer", "08/2021", "Hiện tại"),
        ("Công ty TNHH Giải pháp Số Bình Minh", "Thực tập sinh Frontend", "01/2021", "07/2021")]
    assert cv.experiences[0].description == "Phát triển trang quản trị bằng ReactJS và Redux\nViết test với Jest"
    [edu] = cv.educations
    assert _values([edu], "school", "degree", "gpa") == [
        ("Đại học Khoa học Tự nhiên TP.HCM", "Kỹ sư Khoa học máy tính", "8.1/10")]
    assert edu.description == ""
    assert _values(cv.certifications, "name", "date") == [("Meta Front-End Developer", "2023")]
    assert _values(cv.projects, "name", "role") == [("Website bán sách trực tuyến", "Trưởng nhóm frontend")]
    assert cv.projects[0].description == "Xây dựng giỏ hàng và thanh toán bằng ReactJS"
    assert _values(cv.awards, "title", "date") == [("Sinh viên 5 tốt cấp trường", "2020")]
    assert _values(cv.languages, "name", "level") == [("Tiếng Anh", "IELTS 7.0")]


# Không có nhãn "Địa chỉ:", tiêu đề mục dùng từ khác ("Công việc đã làm", "Đào tạo", "Thế mạnh")
NO_LABELS = """Phạm Minh Đức
Chuyên viên phân tích dữ liệu
duc.pham@example.com · 0905 111 222 · Hải Châu, Đà Nẵng
Công việc đã làm
Ngân hàng TMCP Đông Á — Chuyên viên phân tích dữ liệu (2020 - nay)
- Xây dựng báo cáo Power BI cho khối bán lẻ
Đào tạo
Đại học Kinh tế Đà Nẵng — Cử nhân Hệ thống thông tin quản lý (2016 - 2020)
Thế mạnh
SQL, Python, Power BI
"""


def test_missing_labels_and_other_section_names():
    cv = parse_cv(NO_LABELS, DICTIONARY)
    assert cv.location.value == "Hải Châu, Đà Nẵng"
    assert cv.job_title.value == "Chuyên viên phân tích dữ liệu"
    assert _values(cv.experiences, "company", "job_title", "end_date") == [
        ("Ngân hàng TMCP Đông Á", "Chuyên viên phân tích dữ liệu", "Hiện tại")]
    assert cv.experiences[0].description == "Xây dựng báo cáo Power BI cho khối bán lẻ"
    assert _values(cv.educations, "school", "degree") == [
        ("Đại học Kinh tế Đà Nẵng", "Cử nhân Hệ thống thông tin quản lý")]
    assert {"SQL", "Python", "Power BI"} <= {s.name for s in cv.skills}


def test_school_or_company_city_is_not_taken_as_address():
    text = "Lê Văn Hùng\nhung@example.com\nHỌC VẤN\nĐại học Bách khoa Hà Nội 2017 - 2021"
    assert parse_cv(text, DICTIONARY).location is None


def test_title_line_is_not_taken_from_contact_or_section_lines():
    cv = parse_cv("Lê Văn Hùng\nhung@example.com | 0912345678\nKỸ NĂNG\nJava", DICTIONARY)
    assert cv.full_name.value == "Lê Văn Hùng"
    assert cv.job_title is None


# ---------------------------------------------------------------------------
# Ảnh quá lớn / decompression bomb, thu nhỏ ảnh trước OCR, OCR quá giờ
# ---------------------------------------------------------------------------

def _png(width: int, height: int, mode: str = "1") -> bytes:
    from PIL import Image
    import io
    buf = io.BytesIO()
    Image.new(mode, (width, height), 1 if mode == "1" else "white").save(buf, format="PNG")
    return buf.getvalue()


def test_api_rejects_decompression_bomb_png(client, monkeypatch):
    # PNG 1 bit 14000x14000 chỉ vài chục KB nhưng giải nén ra ~196 triệu điểm ảnh
    called = []
    monkeypatch.setattr(cv_parser, "_ocr", lambda image: called.append(image) or "x")
    resp = client.post("/parser/extract", files={"file": ("cv.png", _png(14000, 14000), "image/png")})
    assert resp.status_code == 400
    assert "Ảnh quá lớn" in resp.json()["detail"]
    assert called == []


def test_api_rejects_image_over_pixel_limit_below_pil_bomb_threshold(client, monkeypatch):
    monkeypatch.setattr(cv_parser, "_ocr", lambda image: "x")
    resp = client.post("/parser/extract", files={"file": ("cv.png", _png(8000, 6000), "image/png")})  # 48M điểm ảnh
    assert resp.status_code == 400
    assert "Ảnh quá lớn" in resp.json()["detail"]


def test_large_valid_image_is_downscaled_before_ocr(monkeypatch):
    seen = []
    monkeypatch.setattr(cv_parser, "_ocr", lambda image: seen.append(image.size) or "Nguyen Van A")
    text, used_ocr = extract_text(_png(6000, 3000))
    assert used_ocr and text == "Nguyen Van A"
    assert max(seen[0]) <= cv_parser.OCR_MAX_SIDE


def test_ocr_timeout_becomes_unreadable_error(monkeypatch):
    import pytesseract

    def slow(*args, **kwargs):
        assert kwargs.get("timeout") == cv_parser.OCR_TIMEOUT_SECONDS
        raise RuntimeError("Tesseract process timeout")

    monkeypatch.setattr(pytesseract, "image_to_string", slow)
    with pytest.raises(cv_parser.UnreadableFileError, match="quá nhiều thời gian"):
        extract_text(_png(50, 50, "RGB"))


def test_pdf_render_scale_shrinks_for_huge_pages():
    class Page:
        def __init__(self, w, h):
            self._size = (w, h)

        def get_size(self):
            return self._size

    assert cv_parser._render_scale(Page(595, 842)) == 2                     # A4: giữ ~144 DPI
    huge = Page(14400, 14400)                                               # trang PDF tối đa 200 inch
    scale = cv_parser._render_scale(huge)
    assert 14400 * scale <= cv_parser.OCR_MAX_SIDE + 1
    assert (14400 * scale) ** 2 <= cv_parser.MAX_IMAGE_PIXELS


# ---------------------------------------------------------------------------
# X-Internal-Api-Key có ký tự ngoài ASCII không được làm 500
# ---------------------------------------------------------------------------

def test_api_key_with_non_ascii_header_is_rejected_not_500(monkeypatch):
    monkeypatch.setattr("app.main.settings", replace(TEST_SETTINGS, require_api_key=True))
    monkeypatch.setattr("app.security.settings", replace(TEST_SETTINGS, require_api_key=True,
                                                         internal_api_key="khoa-noi-bo-du-dai-de-test-123"))
    from app.main import app

    with TestClient(app) as c:
        pdf = _minimal_pdf(PDF_LINES)
        bad = c.post("/parser/extract", files={"file": ("cv.pdf", pdf, "application/pdf")},
                     headers=[(b"X-Internal-Api-Key", b"caf\xe9")])
        assert bad.status_code == 403
        ok = c.post("/parser/extract", files={"file": ("cv.pdf", pdf, "application/pdf")},
                    headers={"X-Internal-Api-Key": "khoa-noi-bo-du-dai-de-test-123"})
        assert ok.status_code == 200
