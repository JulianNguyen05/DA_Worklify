"""
Đọc mô tả công việc (JD) có sẵn - chữ dán vào, file PDF / ảnh / Word - để điền sẵn form đăng tin.

Mỗi dòng được xét có phải nhãn không ("Mức lương: 15 - 20 triệu", "YÊU CẦU ỨNG VIÊN"):
  - nhãn thông tin (vị trí, địa điểm, lương, hạn nộp, hình thức, ngành nghề) lấy giá trị cùng dòng hoặc dòng dưới;
  - tiêu đề mục (mô tả, yêu cầu, quyền lợi, thời gian làm việc...) mở một mục, các dòng sau thuộc mục đó.
Không đoán bừa: không đọc được thì để trống cho nhà tuyển dụng tự nhập. Phần liên hệ / cách nộp hồ sơ bị bỏ
qua vì ứng viên nộp trên Worklify.

JD không có tiêu đề mục quen thuộc thì JdLlmSectioner nhờ LLM chỉ ra mỗi mục bắt đầu ở dòng số mấy. LLM chỉ trả
số dòng nên không thể thêm nội dung mà JD không có.
"""
from __future__ import annotations

import logging
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone

from app.schemas import ParsedJdResponse
from app.services import cv_parser
from app.services.cv_parser import UnreadableFileError, UnsupportedFileError
from app.services.docx_reader import BrokenDocxError, is_docx, read_docx
from app.services.llm import LlmClient, LlmUnavailableError
from app.services.skills import find_skills

logger = logging.getLogger("worklify.jd_parser")

MAX_JD_CHARS = 20000            # khớp giới hạn ô mô tả / yêu cầu của tin (JobPostingRequest)
MIN_JD_CHARS = 40
MAX_DEADLINE_DAYS = 365         # khớp JobPosting.MAX_EXTEND_DAYS
_VN = timezone(timedelta(hours=7))

WARN_OCR = "Nội dung được nhận dạng từ ảnh nên có thể sai chính tả, hãy đọc lại trước khi đăng."
WARN_NO_SECTIONS = "Không nhận ra các mục của JD nên toàn bộ nội dung nằm ở phần mô tả, hãy tự tách phần yêu cầu."
WARN_NO_REQUIREMENTS = "Không thấy phần yêu cầu ứng viên, hãy bổ sung."
WARN_NO_DESCRIPTION = "Không thấy phần mô tả công việc, hãy bổ sung."
WARN_APPLY_SKIPPED = "Đã bỏ phần liên hệ / cách nộp hồ sơ vì ứng viên nộp trực tiếp trên Worklify."
WARN_DEADLINE_PAST = "Hạn nộp trong JD ({d}) đã qua, hãy chọn hạn mới."
WARN_DEADLINE_FAR = "Hạn nộp trong JD ({d}) quá 365 ngày kể từ hôm nay, hãy chọn hạn khác."
WARN_SALARY_TEXT = "Mức lương trong JD không tính theo triệu đồng/tháng nên chỉ điền vào ô hiển thị; ứng viên lọc theo lương sẽ không thấy tin."
WARN_TRUNCATED = "JD quá dài nên chỉ đọc 20.000 ký tự đầu."
WARN_LLM_USED = "Các mục của JD được AI phân chia, hãy kiểm tra lại phần mô tả và yêu cầu."
WARN_LLM_FAILED = "Không dùng được AI để phân chia các mục lúc này, kết quả chỉ dựa trên bộ luật."

# Nhãn viết không dấu, chữ thường
_META = {
    "title": ["vi tri tuyen dung", "vi tri can tuyen", "vi tri cong viec", "vi tri ung tuyen", "vi tri", "chuc danh",
              "chuc danh cong viec", "ten cong viec", "ten vi tri", "tieu de", "job title", "position", "title"],
    "location": ["dia diem lam viec", "dia diem", "noi lam viec", "dia chi lam viec", "khu vuc lam viec", "khu vuc",
                 "work location", "working location", "job location", "location", "workplace"],
    "salary": ["muc luong", "luong", "thu nhap", "muc thu nhap", "muc luong du kien", "luong thang", "salary",
               "salary range", "compensation"],
    "deadline": ["han nop ho so", "han nop", "han chot", "han chot nop ho so", "han ung tuyen", "han nhan ho so",
                 "thoi han nop ho so", "thoi gian nhan ho so", "ngay het han", "deadline", "application deadline"],
    "work_type": ["hinh thuc lam viec", "hinh thuc", "loai hinh cong viec", "loai hinh lam viec", "loai hinh",
                  "loai cong viec", "employment type", "job type"],
    "industry": ["nganh nghe", "linh vuc", "nganh", "industry"],
}
_SECTIONS = {
    "description": ["mo ta cong viec", "mo ta", "mo ta chi tiet", "chi tiet cong viec", "nhiem vu", "nhiem vu chinh",
                    "nhiem vu cong viec", "trach nhiem", "trach nhiem cong viec", "trach nhiem chinh",
                    "noi dung cong viec", "cong viec", "cong viec cu the", "cong viec chinh", "cong viec hang ngay",
                    "ban se lam gi", "cong viec cua ban", "job description", "description", "responsibilities",
                    "key responsibilities", "main responsibilities", "job responsibilities", "duties",
                    "duties and responsibilities", "roles and responsibilities", "what you will do", "your role",
                    "what you ll do"],
    "requirements": ["yeu cau", "yeu cau cong viec", "yeu cau ung vien", "yeu cau tuyen dung", "yeu cau chung",
                     "yeu cau chuyen mon", "tieu chuan", "tieu chuan ung vien", "tieu chi", "tieu chi tuyen dung",
                     "dieu kien", "ky nang yeu cau", "ky nang", "chung toi tim kiem", "chan dung ung vien",
                     "requirements", "job requirements", "qualifications", "skills", "required skills",
                     "skills and experience", "your skills and experience", "what we are looking for",
                     "what we re looking for", "who you are", "must have"],
    "benefits": ["quyen loi", "quyen loi duoc huong", "phuc loi", "che do", "che do dai ngo", "che do phuc loi",
                 "dai ngo", "loi ich", "luong thuong va phuc loi", "chung toi mang den", "ban se nhan duoc",
                 "vi sao ban se yeu thich", "tai sao ban se yeu thich", "benefits", "perks", "perks and benefits",
                 "what we offer", "why you ll love working here"],
    "worktime": ["thoi gian lam viec", "gio lam viec", "thoi gian", "working hours", "working time"],
    "about": ["gioi thieu cong ty", "gioi thieu", "gioi thieu chung", "ve chung toi", "ve cong ty", "about us",
              "about the company", "company overview"],
    "apply": ["cach thuc ung tuyen", "cach ung tuyen", "cach thuc nop ho so", "hinh thuc ung tuyen", "nop ho so",
              "ho so ung tuyen", "ho so bao gom", "ho so", "thong tin lien he", "lien he", "quy trinh tuyen dung",
              "quy trinh phong van", "how to apply", "contact", "contact us", "contact information"],
}
# Tiêu đề con: giữ nguyên chữ, chỉ quyết định dòng này thuộc phần yêu cầu khi nó đứng trước mọi mục
_REQUIREMENT_FACTS = {"kinh nghiem", "so nam kinh nghiem", "trinh do", "trinh do hoc van", "hoc van", "bang cap",
                      "do tuoi", "tuoi", "gioi tinh", "ngoai ngu", "experience", "education"}
_KIND_OF = {label: kind for table in (_META, _SECTIONS) for kind, labels in table.items() for label in labels}
_HEADINGS = {"worktime": "Thời gian làm việc", "about": "Giới thiệu công ty", "benefits": "Quyền lợi"}

_BULLET_RE = re.compile(r"^(?:[\-–—•«»*+●○▪■◦►▸➢➤✓✔◆·❖★☆☑✅👉🔹🔸📌\uf000-\uf0ff]\ufe0f?|o(?=\s))\s*")
_NUMBERING_RE = re.compile(r"^(?:\d{1,2}|[ivxl]{1,4}|[a-e])\s*[.)/:\-]\s*", re.IGNORECASE)   # l: OCR đọc "III." thành "Ill."
_DOC_TITLE_RE = re.compile(r"^(?:ban )?(?:mo ta cong viec|thong bao tuyen dung|tin tuyen dung|tuyen dung|job description|"
                           r"thong tin tuyen dung|thong tin chung|thong tin cong viec|we are hiring|jd)$")
# tuy\wn d\wng: OCR hay đọc lệch dấu ("tuyến dụng")
_HIRING_RE = re.compile(r"(?<!\w)(?:(?:cần )?tuy\wn d\wng(?: gấp)?|cần tuy\wn(?: gấp)?|tuyển gấp|tuyển|"
                        r"we are hiring|we're hiring|hiring|job description)(?!\w)\s*[:\-–|]*\s*", re.IGNORECASE)
_HEADCOUNT_RE = re.compile(r"^(?:vị trí\s*[:\-]?\s*)?(?:\d{1,3}\s+(?:bạn|người|vị trí|nhân sự)?\s*)?", re.IGNORECASE)

_NUM = r"\d+(?:[.,]\d+)*"
_UNIT = r"(?:triệu|trieu|tr|million|mil|vnđ|vnd|đồng|đ)(?!\w)"
_SALARY_RE = re.compile(
    rf"(?P<low>từ|trên|tối thiểu|ít nhất|from|over|>=?)?\s*(?P<high>lên đến|lên tới|up to|upto|tối đa|đến|tới|dưới|<=?)?"
    rf"\s*(?P<a>{_NUM})\s*(?P<ua>{_UNIT})?(?:\s*(?:[-–—~]|đến|tới|to)\s*(?P<b>{_NUM})\s*(?P<ub>{_UNIT})?)?",
    re.IGNORECASE)
_SALARY_WORD_RE = re.compile(r"(?<!\w)(?:lương|thu nhập|salary|income)(?!\w)", re.IGNORECASE)
_NOT_MONTHLY_RE = re.compile(r"(?:/|mỗi|một|per|theo)\s*(?:giờ|h|ngày|ca|buổi|tuần|năm|hour|day|week|year|sản phẩm)(?!\w)",
                             re.IGNORECASE)
_FOREIGN_RE = re.compile(r"\$|(?<!\w)(?:usd|eur|jpy|sgd)(?!\w)", re.IGNORECASE)
_NEGOTIABLE = ["thoa thuan", "thuong luong", "canh tranh", "negotiable", "negotiation", "competitive"]

_DMY_RE = re.compile(r"(?<![\d/.\-])(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{4}|\d{2}))?(?![\d/])")
_YMD_RE = re.compile(r"(?<!\d)(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)")
_VI_DATE_RE = re.compile(r"(?<!\d)(\d{1,2})\s+tháng\s+(\d{1,2})(?:[\s,]+(?:năm\s+)?(20\d{2}))?", re.IGNORECASE)
_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
_EN_DATE_RE = re.compile(r"(?:(?P<d1>\d{1,2})(?:st|nd|rd|th)?\s+)?(?P<m>" + "|".join(_MONTHS) + r")[a-z]*\.?"
                         r"(?:\s+(?P<d2>\d{1,2})(?:st|nd|rd|th)?(?!\d))?,?\s+(?P<y>20\d{2})", re.IGNORECASE)
_DEADLINE_WORD_RE = re.compile(r"hạn nộp|hạn chót|hạn cuối|hạn ứng tuyển|nhận hồ sơ (?:đến|tới)|nộp hồ sơ trước|deadline|"
                               r"apply before", re.IGNORECASE)

# Xét lần lượt trong tiêu đề tin; "Nhân viên kinh doanh phần mềm" là bán hàng nên bán hàng đứng trước CNTT
_TITLE_INDUSTRIES = [
    ("Kinh doanh - Bán hàng", ["kinh doanh", "ban hang", "sales", "sale", "telesales", "cham soc khach hang",
                               "customer service", "business development", "thu ngan"]),
    ("Kế toán - Kiểm toán", ["ke toan", "kiem toan", "accountant", "accounting", "auditor", "audit"]),
    ("Marketing - Truyền thông", ["marketing", "truyen thong", "content", "seo", "copywriter", "quang cao", "pr",
                                  "social media", "bien tap vien"]),
    ("Thiết kế - Sáng tạo", ["thiet ke", "designer", "design", "ui ux", "hoa si", "video editor", "dung phim"]),
    ("Nhân sự - Hành chính", ["nhan su", "hanh chinh", "tuyen dung", "hr", "recruiter", "le tan van phong", "thu ky",
                              "tro ly", "admin"]),
    ("Công nghệ thông tin", ["lap trinh", "developer", "software", "phan mem", "backend", "back end", "frontend",
                             "front end", "fullstack", "full stack", "devops", "tester", "qa", "qc engineer", "data",
                             "machine learning", "ai engineer", "android", "ios", "java", "php", "python", "react",
                             "net", "business analyst", "scrum master", "cong nghe thong tin", "cntt", "it",
                             "quan tri mang", "quan tri he thong", "system engineer", "network engineer"]),
    ("Tài chính - Ngân hàng", ["ngan hang", "tai chinh", "tin dung", "banking", "finance", "financial", "chung khoan"]),
    ("Logistics - Vận tải", ["logistics", "van tai", "kho", "xuat nhap khau", "tai xe", "lai xe", "giao hang",
                             "supply chain", "chuoi cung ung"]),
    ("Y tế - Dược phẩm", ["bac si", "dieu duong", "duoc si", "trinh duoc vien", "y ta", "ky thuat vien xet nghiem"]),
    ("Giáo dục - Đào tạo", ["giao vien", "giang vien", "gia su", "tro giang", "teacher", "tutor", "dao tao"]),
    ("Du lịch - Khách sạn", ["khach san", "du lich", "huong dan vien", "le tan", "nha hang", "dau bep", "phuc vu",
                             "hotel", "tour"]),
    ("Xây dựng - Bất động sản", ["xay dung", "bat dong san", "kien truc su", "giam sat cong trinh", "real estate"]),
    ("Năng lượng", ["nang luong", "dien mat troi", "dau khi"]),
    ("Sản xuất - Kỹ thuật", ["san xuat", "co khi", "bao tri", "van hanh may", "cong nhan", "dien tu", "ky su dien",
                             "ky thuat vien", "qc"]),
]
_WORK_TYPES = [
    ("INTERNSHIP", ["thuc tap sinh", "thuc tap", "intern", "internship"]),
    ("PART_TIME", ["ban thoi gian", "part time", "parttime"]),
    ("REMOTE", ["lam viec tu xa", "lam tu xa", "tu xa", "remote", "work from home", "wfh"]),
    ("FULL_TIME", ["toan thoi gian", "full time", "fulltime"]),
]


def _plain(text: str) -> str:
    """Bỏ dấu, chữ thường, ký tự lạ thành khoảng trắng - dùng để so nhãn và từ khoá."""
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", text)).strip()


def _has_phrase(plain: str, phrases: list[str]) -> bool:
    return any(f" {p} " in f" {plain} " for p in phrases)


def extract_jd_text(data: bytes) -> tuple[str, bool]:
    """Chữ trong file JD (Word, PDF, ảnh) và có phải dùng OCR không."""
    if is_docx(data):
        try:
            text = read_docx(data)
        except BrokenDocxError as exc:
            raise UnreadableFileError(str(exc)) from exc
        if not text.strip():
            raise UnreadableFileError("File Word không có chữ. Nếu nội dung là ảnh chụp, hãy tải ảnh đó lên.")
        return text, False
    if data.startswith(b"\xd0\xcf\x11\xe0"):
        raise UnsupportedFileError("File Word cũ (.doc) hoặc có mật khẩu chưa đọc được. "
                                   "Hãy lưu lại dạng .docx hoặc dán nội dung trực tiếp.")
    try:
        return cv_parser.extract_text(data)
    except UnsupportedFileError as exc:
        raise UnsupportedFileError("Chỉ hỗ trợ file Word (.docx), PDF hoặc ảnh (PNG, JPG, WEBP).") from exc


def split_lines(text: str) -> list[str]:
    """Các dòng có chữ; dấu gạch đầu dòng đứng riêng (hay gặp ở PDF) được ghép vào dòng sau."""
    lines: list[str] = []
    bullet = False
    for raw in unicodedata.normalize("NFC", text).replace("\r", "\n").splitlines():
        line = re.sub(r"[ \t\u00a0\u200b\ufeff]+", " ", raw).strip()
        if not line:
            continue
        if not _BULLET_RE.sub("", line):
            bullet = True
            continue
        lines.append(f"- {line}" if bullet and not _BULLET_RE.match(line) else line)
        bullet = False
    return lines


def _label_of(line: str) -> tuple[str, str] | None:
    """(loại nhãn, chữ sau dấu hai chấm) nếu dòng là nhãn thông tin hoặc tiêu đề mục."""
    bulleted = bool(_BULLET_RE.match(line))
    text = _BULLET_RE.sub("", line)
    text = _NUMBERING_RE.sub("", re.sub(r"^[^\w]+", "", text))
    head, colon, rest = text.partition(":")
    if len(head) > 60:
        return None
    key = _plain(re.sub(r"\([^)]*\)", " ", head))
    kind = _KIND_OF.get(key)
    if kind is None and not colon and head.isupper() and not bulleted:
        # "QUYỀN LỢI KHI LÀM VIỆC TẠI ABC": tiêu đề viết hoa bắt đầu bằng tên mục
        kind = next((k for k, labels in _SECTIONS.items() for label in labels
                     if " " in label and key.startswith(label + " ")), None)
    if kind is None:
        return None
    rest = rest.strip()
    if bulleted and (kind in _SECTIONS or not rest):
        return None     # "- Kỹ năng: Java" là một ý trong mục, không phải tiêu đề
    return kind, rest


# =============================================================================
# Từng trường
# =============================================================================

def _to_million(number: str, unit: str | None) -> float | None:
    unit = (unit or "").lower()
    digits = re.sub(r"\D", "", number)
    if unit in ("vnđ", "vnd", "đồng", "đ") or (not unit and len(digits) >= 7):
        return int(digits) / 1_000_000 if len(digits) >= 6 else None
    if unit:
        try:
            return float(number.replace(",", "."))
        except ValueError:
            return None
    return None


def parse_salary(value: str) -> tuple[int | None, int | None, str]:
    """(tối thiểu, tối đa theo triệu đồng/tháng, chữ hiển thị riêng nếu số không diễn tả hết)."""
    label = re.sub(r"\s+", " ", value).strip(" .;,-")
    label = label if len(label) <= 100 else label[:100].rsplit(" ", 1)[0]
    if _FOREIGN_RE.search(value) or (_NOT_MONTHLY_RE.search(value) and re.search(r"\d", value)):
        return None, None, label
    for m in _SALARY_RE.finditer(value):
        ua, ub = m["ua"], m["ub"]
        a = _to_million(m["a"], ua or ub)
        b = _to_million(m["b"], ub or ua) if m["b"] else None
        if a is None or (m["b"] and b is None):
            continue
        low, high = (a, b) if m["b"] else (None, a) if m["high"] else (a, None) if m["low"] else (a, a)
        # Lưu số nguyên triệu: nới ra hai phía và giữ nguyên chữ gốc để hiển thị đúng
        whole = all(v is None or v == int(v) for v in (low, high))
        lo = None if low is None else int(low)
        hi = None if high is None else int(-(-high // 1))
        if (lo or hi or 0) <= 0 or max(lo or 0, hi or 0) > 1000 or (lo is not None and hi is not None and lo > hi):
            continue
        return lo, hi, "" if whole else label
    return None, None, "Thỏa thuận" if _has_phrase(_plain(value), _NEGOTIABLE) else ""


def _find_salary_in_text(lines: list[str]) -> tuple[int | None, int | None, str]:
    """Lương nằm trong câu ("Thu nhập từ 15 - 20 triệu/tháng"): chỉ xét số đứng sau chữ lương / thu nhập."""
    for line in lines:
        for m in _SALARY_WORD_RE.finditer(line):
            after = re.split(r"[;+]|phụ cấp|thưởng", line[m.end():], maxsplit=1)[0]
            low, high, label = parse_salary(after)
            if low is not None or high is not None:
                return low, high, label
    return None, None, ""


def _make_date(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day)
    except ValueError:
        return None


def parse_date(value: str, today: date) -> date | None:
    """Ngày trong chuỗi, thứ tự ngày/tháng. Thiếu năm thì lấy lần tới gần nhất (trong 6 tháng), không thì năm nay."""
    if m := _YMD_RE.search(value):
        return _make_date(int(m[1]), int(m[2]), int(m[3]))
    if m := _EN_DATE_RE.search(value):
        day = m["d1"] or m["d2"]
        return _make_date(int(m["y"]), _MONTHS.index(m["m"].lower()) + 1, int(day)) if day else None
    for pattern in (_VI_DATE_RE, _DMY_RE):
        for m in pattern.finditer(value):
            day, month = int(m[1]), int(m[2])
            if m[3]:
                found = _make_date(int(m[3]) + (2000 if len(m[3]) == 2 else 0), month, day)
            else:
                found = _make_date(today.year, month, day)
                upcoming = _make_date(today.year + 1, month, day)
                if found and found < today and upcoming and (upcoming - today).days <= 183:
                    found = upcoming
            if found:
                return found
    return None


def parse_work_type(value: str) -> str | None:
    plain = _plain(value)
    return next((code for code, phrases in _WORK_TYPES if _has_phrase(plain, phrases)), None)


def guess_industry(title: str, label: str, text: str, dictionary: dict[str, str]) -> str | None:
    """Theo nhãn ngành nghề trong JD, rồi tiêu đề tin, rồi số kỹ năng công nghệ. Không chắc thì để trống."""
    for source in (label, title):
        plain = _plain(source)
        if found := next((name for name, phrases in _TITLE_INDUSTRIES if _has_phrase(plain, phrases)), None):
            return found
    return "Công nghệ thông tin" if len(find_skills(text, dictionary)) >= 5 else None


def _clean_title(text: str) -> str:
    text = _HEADCOUNT_RE.sub("", text.strip(), count=1)
    text = re.sub(r"\s*[\(\[]?\s*(?:số lượng|sl)\s*[:\-]?\s*\d+[^\)\]]*[\)\]]?\s*$", "", text, flags=re.IGNORECASE)
    return text.strip(" -–—|:,.;*\"“”")[:255].strip()


def _guess_title(lines: list[str]) -> tuple[str, int | None]:
    """Tiêu đề tin trong các dòng đầu và vị trí dòng đó: sau chữ "tuyển dụng", dòng có chức danh, rồi dòng đầu ngắn."""
    short: tuple[str, int] | None = None
    named: tuple[str, int] | None = None
    for i, line in enumerate(lines[:12]):
        if _BULLET_RE.match(line) or _DOC_TITLE_RE.match(_plain(line)) or len(line) > 150:
            continue
        hiring = _HIRING_RE.search(line)
        # "Chuyên viên tuyển dụng" là chức danh, không phải câu "tuyển dụng ..."
        if hiring and cv_parser._has_any(line[:hiring.start()], cv_parser._TITLE_WORDS):
            hiring = None
        if hiring and (rest := _clean_title(line[hiring.end():])) and len(rest.split()) <= 14:
            return rest, i
        if hiring or ":" in line or line.endswith((".", "!", "?")) or cv_parser._has_any(line, cv_parser._COMPANY_WORDS):
            continue
        title = _clean_title(line)
        if not title or len(title.split()) > 12 or not re.search(r"[^\W\d]{2}", title):
            continue
        if named is None and cv_parser._has_any(line, cv_parser._TITLE_WORDS):
            named = title, i
        if short is None and i < 3:
            short = title, i
    return named or short or ("", None)


# =============================================================================
# Ghép kết quả
# =============================================================================

def _format(lines: list[str]) -> list[str]:
    """Chuẩn hoá gạch đầu dòng thành "- ", nối dòng bị ngắt giữa câu (dòng sau bắt đầu bằng chữ thường)."""
    out: list[str] = []
    for line in lines:
        bulleted = bool(_BULLET_RE.match(line))
        text = _BULLET_RE.sub("", line).strip()
        if not text:
            continue
        if out and not bulleted and text[0].islower():
            out[-1] += " " + text
        else:
            out.append(f"- {text}" if bulleted else text)
    return out


def parse_jd(text: str, dictionary: dict[str, str], used_ocr: bool = False, today: date | None = None) -> ParsedJdResponse:
    today = today or datetime.now(_VN).date()
    warnings = [WARN_OCR] if used_ocr else []
    if len(text) > MAX_JD_CHARS:
        text = text[:MAX_JD_CHARS]
        warnings.append(WARN_TRUNCATED)
    lines = split_lines(text)

    meta: dict[str, str] = {}
    sections: dict[str, list[str]] = {}
    preface: list[str] = []
    current: str | None = None      # mục đang đọc
    waiting: str | None = None      # nhãn thông tin đứng riêng một dòng, giá trị ở (các) dòng dưới
    for line in lines:
        label = _label_of(line)
        if label is None:
            if waiting and (waiting == "location" or waiting not in meta):
                value = _BULLET_RE.sub("", line)
                if waiting != "location":
                    meta[waiting] = value
                    waiting = None
                    continue
                if len(joined := "; ".join(filter(None, [meta.get("location"), value]))) <= 255:
                    meta["location"] = joined
                    continue
            waiting = None
            (sections[current] if current else preface).append(line)
            continue
        waiting = None
        kind, rest = label
        if kind in _META:
            if not rest:
                waiting = kind if kind not in meta else None
            elif kind not in meta:
                meta[kind] = rest
                if kind == "salary" and current:
                    sections[current].append(line)      # "Lương: 15 - 20 triệu + thưởng" trong mục quyền lợi: giữ cả câu
            else:
                (sections[current] if current else preface).append(line)
            continue
        if kind == "worktime" and rest and "work_type" not in meta and parse_work_type(rest) and not re.search(r"\d", rest):
            meta["work_type"] = rest                    # "Thời gian làm việc: Toàn thời gian"
            continue
        if kind == current and rest:
            sections[current].append(line)              # "Kỹ năng: Java" ngay trong mục yêu cầu
            continue
        current = kind
        sections.setdefault(kind, [])
        if rest:
            sections[kind].append(rest)

    has_sections = bool(sections.get("description") or sections.get("requirements"))
    title = _clean_title(meta.get("title", ""))
    if not title:
        title, index = _guess_title(preface)
        if index is not None:
            first = preface.pop(index)
            # Tiêu đề viết hoa cỡ chữ lớn hay bị ngắt thành hai dòng trong PDF / ảnh
            if index < len(preface) and first.isupper() and (rest := preface[index]).isupper() \
                    and len(rest.split()) <= 5 and ":" not in rest and not _BULLET_RE.match(rest) \
                    and not _DOC_TITLE_RE.match(_plain(rest)) \
                    and not cv_parser._has_any(rest, cv_parser._COMPANY_WORDS):
                title = _clean_title(f"{title} {preface.pop(index)}")
    # Trước các mục: bỏ tên công ty và dòng tiêu đề chung, "Kinh nghiệm: 2 năm" đưa về phần yêu cầu, còn lại vào mô tả
    facts, intro = [], []
    for line in preface:
        head = _plain(line.partition(":")[0])
        if _DOC_TITLE_RE.match(_plain(line)):
            continue
        if ":" in line and head in _REQUIREMENT_FACTS and has_sections:
            facts.append(line)
        elif has_sections and len(line.split()) <= 12 and cv_parser._has_any(line, cv_parser._COMPANY_WORDS):
            continue
        else:
            intro.append(line)

    description = _format(intro) + _format(sections.get("description", []))
    requirements = _format(facts) + _format(sections.get("requirements", []))
    for kind in ("worktime", "benefits", "about"):
        if extra := _format(sections.get(kind, [])):
            description += [f"## {_HEADINGS[kind]}", *extra]
    if not has_sections:
        warnings.append(WARN_NO_SECTIONS)
    elif not requirements:
        warnings.append(WARN_NO_REQUIREMENTS)
    elif not description:
        warnings.append(WARN_NO_DESCRIPTION)
    if sections.get("apply"):
        warnings.append(WARN_APPLY_SKIPPED)

    salary_min, salary_max, salary_text = parse_salary(meta.get("salary", ""))
    if salary_min is None and salary_max is None and not salary_text:
        salary_min, salary_max, salary_text = _find_salary_in_text(lines)
    if salary_text and salary_min is None and salary_max is None and salary_text != "Thỏa thuận":
        warnings.append(WARN_SALARY_TEXT)

    deadline = parse_date(meta.get("deadline", ""), today)
    if deadline is None:
        for line in lines:
            if (m := _DEADLINE_WORD_RE.search(line)) and (deadline := parse_date(line[m.end():], today)):
                break
    if deadline and not today <= deadline < today + timedelta(days=MAX_DEADLINE_DAYS):
        template = WARN_DEADLINE_PAST if deadline < today else WARN_DEADLINE_FAR
        warnings.append(template.format(d=deadline.strftime("%d/%m/%Y")))
        deadline = None

    location = meta.get("location", "").strip(" .;,-")[:255]
    if not location and (city := next((m for line in intro + facts + [title] if (m := cv_parser._CITY_RE.search(line))), None)):
        location = city.group(0)

    # Từ xa / thực tập chỉ tính khi ghi ở nhãn hoặc tiêu đề: "được làm từ xa 1 ngày/tuần" không phải việc từ xa
    work_type = parse_work_type(meta.get("work_type", "")) or parse_work_type(title)
    if work_type is None:
        in_text = parse_work_type(" \n ".join(lines))
        work_type = in_text if in_text in ("FULL_TIME", "PART_TIME") else None

    return ParsedJdResponse(
        title=title or None, location=location or None, work_type=work_type,
        industry=guess_industry(title, meta.get("industry", ""), text, dictionary),
        salary_min=salary_min, salary_max=salary_max, salary_text=salary_text or None,
        deadline=deadline, description="\n".join(description), requirements="\n".join(requirements),
        warnings=warnings,
    )


# =============================================================================
# Nhờ LLM chia mục khi bộ luật không nhận ra tiêu đề
# =============================================================================

_LLM_MAX_LINES = 120
_LLM_MAX_CHARS = 6000
_LLM_OPTIONS = {"temperature": 0, "num_ctx": 6144, "num_predict": 80}
_LLM_PROMPT = """Bạn chia một tin tuyển dụng thành các phần. Mỗi dòng của tin có số thứ tự ở đầu.
Trả về DUY NHẤT một object JSON, giá trị là SỐ DÒNG đầu tiên của mỗi phần, không có thì ghi 0:
{"description": 0, "requirements": 0, "benefits": 0}
- description: việc người được tuyển sẽ làm.
- requirements: điều ứng viên cần có (kinh nghiệm, kỹ năng, bằng cấp, tính cách).
- benefits: lương thưởng, chế độ, môi trường làm việc."""
_LLM_HEADERS = {"description": "Mô tả công việc", "requirements": "Yêu cầu ứng viên", "benefits": "Quyền lợi"}


class JdLlmSectioner:
    def __init__(self, llm: LlmClient, enabled: bool = True):
        self._llm = llm
        self._enabled = enabled

    def refine(self, rule: ParsedJdResponse, text: str, dictionary: dict[str, str], used_ocr: bool = False,
               today: date | None = None) -> ParsedJdResponse:
        """Kết quả bộ luật, chia lại mục theo LLM nếu thiếu mô tả hoặc yêu cầu. Không bao giờ ném lỗi vì LLM."""
        lines = split_lines(text[:MAX_JD_CHARS])
        if not self._enabled or (WARN_NO_SECTIONS not in rule.warnings and WARN_NO_REQUIREMENTS not in rule.warnings) \
                or len(lines) < 4:
            return rule
        try:
            starts = self._ask(lines)
        except LlmUnavailableError as exc:
            logger.warning("Không dùng được LLM để chia mục JD: %s", exc)
            return rule.model_copy(update={"warnings": [*rule.warnings, WARN_LLM_FAILED]})
        except Exception:
            logger.exception("Lỗi khi dùng LLM để chia mục JD, giữ kết quả bộ luật")
            return rule.model_copy(update={"warnings": [*rule.warnings, WARN_LLM_FAILED]})
        if WARN_NO_REQUIREMENTS in rule.warnings:
            # Tiêu đề khác đã nhận ra thì giữ, chỉ thêm phần yêu cầu còn thiếu
            starts = {k: v for k, v in starts.items() if k == "requirements"}
        if not starts.get("requirements"):
            return rule
        headers = {line_no: _LLM_HEADERS[kind] for kind, line_no in starts.items()}
        marked = [part for i, line in enumerate(lines, 1) for part in ([headers[i]] if i in headers else []) + [line]]
        parsed = parse_jd("\n".join(marked), dictionary, used_ocr, today)
        if not parsed.requirements or not parsed.description:
            return rule
        return parsed.model_copy(update={"warnings": [*parsed.warnings, WARN_LLM_USED],
                                         "extraction_method": "RULE_BASED+LLM"})

    def _ask(self, lines: list[str]) -> dict[str, int]:
        numbered, size = [], 0
        for i, line in enumerate(lines[:_LLM_MAX_LINES], 1):
            numbered.append(f"{i}. {line[:200]}")
            size += len(numbered[-1])
            if size > _LLM_MAX_CHARS:
                break
        data = self._llm.chat_json(_LLM_PROMPT, "\n".join(numbered), options=_LLM_OPTIONS)
        starts: dict[str, int] = {}
        for kind in _LLM_HEADERS:
            value = data.get(kind)
            if isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= len(numbered) \
                    and value not in starts.values():
                starts[kind] = value
        return starts
