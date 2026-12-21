"""Gọi LLM chạy trên máy bằng Ollama (https://github.com/ollama/ollama/blob/main/docs/api.md)."""
from __future__ import annotations

import json
import logging
import re
from collections.abc import Iterator
from typing import Protocol

import httpx

from app.config import Settings

logger = logging.getLogger("worklify.llm")


class LlmUnavailableError(RuntimeError):
    """Ollama không chạy, chưa tải model, hết thời gian chờ, hoặc trả về JSON không đọc được."""


class LlmClient(Protocol):
    model: str

    def chat_json(self, system: str, user: str, options: dict | None = None) -> dict:
        """Gửi một lượt hội thoại, yêu cầu LLM trả về đúng một object JSON. options ghi đè tham số sinh."""
        ...

    def open_chat_stream(self, messages: list[dict]) -> Iterator[str]:
        """
        Mở một lượt trả lời dạng văn bản, sinh dần từng đoạn chữ.
        Lỗi kết nối / thiếu model được ném ngay khi gọi (trước khi đọc đoạn đầu tiên);
        lỗi giữa chừng ném LlmUnavailableError trong lúc duyệt iterator.
        """
        ...


def _parse_json_object(content: str) -> dict:
    text = content.strip()
    # Phòng khi model vẫn bọc JSON trong ```json ... ```
    fenced = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL)
    if fenced:
        text = fenced.group(1)
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        logger.warning("LLM trả về không phải JSON: %s", content[:300])
        raise LlmUnavailableError("LLM trả về dữ liệu không đúng định dạng") from exc
    if not isinstance(data, dict):
        raise LlmUnavailableError("LLM trả về dữ liệu không đúng định dạng")
    return data


class OllamaClient:
    def __init__(self, settings: Settings, timeout_seconds: float | None = None):
        self._base_url = settings.ollama_base_url.rstrip("/")
        self._timeout = timeout_seconds or settings.ollama_timeout_seconds
        self.model = settings.ollama_model

    def chat_json(self, system: str, user: str, options: dict | None = None) -> dict:
        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "format": "json",  # Ollama ép đầu ra là JSON hợp lệ
            "stream": False,
            "options": {"temperature": 0.3, "num_ctx": 4096, "num_predict": 1200, **(options or {})},
        }
        try:
            resp = httpx.post(f"{self._base_url}/api/chat", json=payload, timeout=self._timeout)
        except httpx.HTTPError as exc:
            raise LlmUnavailableError(f"Không kết nối được Ollama tại {self._base_url}: {exc}") from exc

        if resp.status_code == 404:
            raise LlmUnavailableError(
                f"Ollama chưa có model {self.model}. Chạy: ollama pull {self.model}")
        if resp.status_code >= 400:
            raise LlmUnavailableError(f"Ollama trả lỗi {resp.status_code}: {resp.text[:300]}")

        return _parse_json_object(resp.json().get("message", {}).get("content", ""))

    def open_chat_stream(self, messages: list[dict]) -> Iterator[str]:
        payload = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "options": {"temperature": 0.3, "repeat_penalty": 1.15, "num_ctx": 4096, "num_predict": 500},
        }
        # read timeout tính giữa hai đoạn chữ liên tiếp, không phải cả lượt trả lời
        client = httpx.Client(timeout=httpx.Timeout(self._timeout, connect=5.0))
        try:
            request = client.build_request("POST", f"{self._base_url}/api/chat", json=payload)
            resp = client.send(request, stream=True)
        except httpx.HTTPError as exc:
            client.close()
            raise LlmUnavailableError(f"Không kết nối được Ollama tại {self._base_url}: {exc}") from exc

        if resp.status_code >= 400:
            body = resp.read().decode("utf-8", "replace")[:300]
            resp.close()
            client.close()
            if resp.status_code == 404:
                raise LlmUnavailableError(
                    f"Ollama chưa có model {self.model}. Chạy: ollama pull {self.model}")
            raise LlmUnavailableError(f"Ollama trả lỗi {resp.status_code}: {body}")

        return _iter_stream(client, resp)


def _iter_stream(client: httpx.Client, resp: httpx.Response) -> Iterator[str]:
    """Đọc NDJSON của Ollama (mỗi dòng một object, đoạn chữ ở message.content, kết thúc khi done=true)."""
    try:
        for line in resp.iter_lines():
            if not line.strip():
                continue
            try:
                chunk = json.loads(line)
            except json.JSONDecodeError:
                logger.warning("Dòng stream Ollama không phải JSON: %s", line[:200])
                continue
            if chunk.get("error"):
                raise LlmUnavailableError(f"Ollama báo lỗi: {chunk['error']}")
            text = (chunk.get("message") or {}).get("content") or ""
            if text:
                yield text
            if chunk.get("done"):
                return
    except httpx.HTTPError as exc:
        raise LlmUnavailableError(f"Mất kết nối Ollama khi đang trả lời: {exc}") from exc
    finally:
        resp.close()
        client.close()
