"""Lấy chữ từ file Word (.docx) bằng thư viện chuẩn: .docx là file zip chứa word/document.xml."""
from __future__ import annotations

import io
import xml.etree.ElementTree as ET
import zipfile

_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_FALLBACK = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"
_DOCUMENT = "word/document.xml"
MAX_DOCUMENT_XML_BYTES = 20 * 1024 * 1024   # file zip vài KB có thể nở ra hàng GB (zip bomb)


class BrokenDocxError(ValueError):
    """File .docx hỏng, có mật khẩu hoặc quá lớn."""


def is_docx(data: bytes) -> bool:
    if not data.startswith(b"PK\x03\x04"):
        return False
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            return _DOCUMENT in zf.namelist()
    except zipfile.BadZipFile:
        return False


def _paragraph_text(p: ET.Element) -> str:
    """Chữ của một đoạn (xuống dòng trong đoạn thành \\n), thêm "- " nếu là mục của danh sách."""
    parts: list[str] = []

    def walk(node: ET.Element) -> None:
        for child in node:
            if child.tag == _W + "t":
                parts.append(child.text or "")
            elif child.tag == _W + "tab":
                parts.append(" ")
            elif child.tag in (_W + "br", _W + "cr"):
                parts.append("\n")
            # Đoạn lồng trong hộp chữ được đọc riêng; Fallback là bản chép lại của hộp chữ cho Word cũ
            elif child.tag not in (_W + "p", _W + "pPr", _FALLBACK):
                walk(child)

    walk(p)
    text = "".join(parts).strip()
    is_list_item = p.find(f"{_W}pPr/{_W}numPr") is not None
    # Tiêu đề mục đánh số tự động ("1. Mô tả công việc") cũng là numPr: kiểu Heading hoặc cả dòng viết hoa thì
    # không phải gạch đầu dòng
    style = p.find(f"{_W}pPr/{_W}pStyle")
    is_heading = (style is not None and "heading" in (style.get(_W + "val") or "").lower()) or text.isupper()
    return f"- {text}" if text and is_list_item and not is_heading else text


def _blocks(node: ET.Element, out: list[str]) -> None:
    for child in node:
        if child.tag == _FALLBACK:
            continue
        if child.tag == _W + "p":
            out.append(_paragraph_text(child))
            _blocks(child, out)     # hộp chữ nằm trong đoạn
        elif child.tag == _W + "tr":
            _row(child, out)
        else:
            _blocks(child, out)


def _row(row: ET.Element, out: list[str]) -> None:
    """Bảng hai cột kiểu "Mức lương | 15 - 20 triệu" đọc thành "Mức lương: 15 - 20 triệu"."""
    cells: list[list[str]] = []
    for cell in row.findall(_W + "tc"):
        lines: list[str] = []
        _blocks(cell, lines)
        if lines := [line for line in lines if line]:
            cells.append(lines)
    if len(cells) == 2 and len(cells[0]) == 1 and len(cells[0][0]) <= 40:
        label, value = cells[0][0].rstrip(": "), cells[1]
        out.extend([f"{label}: {value[0]}"] if len(value) == 1 else [f"{label}:", *value])
    else:
        for lines in cells:
            out.extend(lines)


def read_docx(data: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            if zf.getinfo(_DOCUMENT).file_size > MAX_DOCUMENT_XML_BYTES:
                raise BrokenDocxError("File Word quá lớn, hãy dán nội dung trực tiếp.")
            xml = zf.read(_DOCUMENT)
        if b"<!DOCTYPE" in xml[:2048] or b"<!ENTITY" in xml:     # Word không bao giờ ghi DTD
            raise BrokenDocxError("File Word bị hỏng hoặc không đọc được.")
        root = ET.fromstring(xml)
    except BrokenDocxError:
        raise
    except (zipfile.BadZipFile, KeyError, ET.ParseError, RuntimeError, NotImplementedError, EOFError, OSError,
            ValueError) as exc:
        raise BrokenDocxError("File Word bị hỏng hoặc có mật khẩu.") from exc
    out: list[str] = []
    try:
        _blocks(root, out)
    except RecursionError as exc:
        raise BrokenDocxError("File Word bị hỏng hoặc không đọc được.") from exc
    return "\n".join(out)
