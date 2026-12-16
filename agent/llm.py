"""Minimal OpenAI-compatible chat-completions client.

Only the Python standard library is used so that the agent is easy to run in a
fresh environment. The client supports tool calls and retries transient network
errors. API keys are read from environment variables and never logged.
"""
from __future__ import annotations

import json
import os
import random
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any, Dict, List, Optional


class LLMError(RuntimeError):
    pass


@dataclass
class LLMResponse:
    message: Dict[str, Any]
    usage: Dict[str, int]
    latency_ms: int
    finish_reason: Optional[str]
    model: str

    def to_trace(self) -> Dict[str, Any]:
        return {
            "message": self.message,
            "usage": self.usage,
            "latency_ms": self.latency_ms,
            "finish_reason": self.finish_reason,
            "model": self.model,
        }


class LLMClient:
    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
        timeout: float = 180.0,
        max_retries: int = 4,
        temperature: Optional[float] = 0.0,
    ) -> None:
        self.api_key = api_key or os.environ.get("AGENT_LLM_API_KEY") or os.environ.get("DEEPSEEK_API_KEY")
        if not self.api_key:
            raise LLMError("缺少 API key：请设置 AGENT_LLM_API_KEY 或 DEEPSEEK_API_KEY")
        self.base_url = (base_url or os.environ.get("AGENT_LLM_BASE_URL") or "https://api.deepseek.com").rstrip("/")
        self.model = model or os.environ.get("AGENT_LLM_MODEL") or "deepseek-flash"
        self.timeout = timeout
        self.max_retries = max_retries
        self.temperature = temperature

    @property
    def endpoint(self) -> str:
        return self.base_url + "/chat/completions"

    def chat(
        self,
        messages: List[Dict[str, Any]],
        tools: Optional[List[Dict[str, Any]]] = None,
        tool_choice: Any = None,
        max_tokens: Optional[int] = None,
    ) -> LLMResponse:
        body: Dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "max_tokens": int(max_tokens or os.environ.get("AGENT_MAX_TOKENS") or 6000),
        }
        if self.temperature is not None:
            body["temperature"] = self.temperature
        if tools:
            body["tools"] = tools
        if tool_choice is not None:
            body["tool_choice"] = tool_choice

        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + self.api_key,
        }
        last_error: Optional[BaseException] = None
        for attempt in range(self.max_retries + 1):
            started = time.time()
            try:
                request = urllib.request.Request(self.endpoint, data=data, headers=headers, method="POST")
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                elapsed_ms = int((time.time() - started) * 1000)
                choices = payload.get("choices") or []
                if not choices:
                    raise LLMError("LLM 返回了空的 choices")
                message = choices[0].get("message") or {}
                usage = payload.get("usage") or {}
                usage = {
                    "prompt_tokens": int(usage.get("prompt_tokens") or 0),
                    "completion_tokens": int(usage.get("completion_tokens") or 0),
                    "total_tokens": int(usage.get("total_tokens") or 0),
                }
                return LLMResponse(
                    message=message,
                    usage=usage,
                    latency_ms=elapsed_ms,
                    finish_reason=choices[0].get("finish_reason"),
                    model=payload.get("model") or self.model,
                )
            except urllib.error.HTTPError as error:
                last_error = error
                detail = ""
                try:
                    detail = error.read().decode("utf-8", errors="replace")[:800]
                except Exception:
                    pass
                if error.code in (408, 409, 429, 500, 502, 503, 504) and attempt < self.max_retries:
                    time.sleep(min(20.0, 1.5 * (2 ** attempt) + random.random()))
                    continue
                raise LLMError(f"LLM HTTP {error.code}: {detail}") from error
            except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
                last_error = error
                if attempt < self.max_retries:
                    time.sleep(min(20.0, 1.5 * (2 ** attempt) + random.random()))
                    continue
                raise LLMError(f"LLM 网络错误: {error}") from error
        raise LLMError(f"LLM 请求失败: {last_error}")
