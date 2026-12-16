"""The feedback-driven test-generation loop."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from .llm import LLMClient, LLMError
from .prompts import AGENT_SYSTEM_PROMPT, task_prompt
from .tools import AgentTools, TOOL_DEFS


def _clean_assistant_message(message: Dict[str, Any]) -> Dict[str, Any]:
    """Keep only fields accepted back by chat-completions APIs."""
    clean: Dict[str, Any] = {"role": "assistant", "content": message.get("content") or ""}
    if message.get("tool_calls"):
        clean["tool_calls"] = message["tool_calls"]
    return clean


class AgentLoop:
    def __init__(
        self,
        client: LLMClient,
        repo_root: Path,
        task: Dict[str, Any],
        run_dir: Path,
        max_steps: int = 12,
        max_test_runs: int = 6,
        condition: str = "agent",
        repeat: int = 0,
        keep_workspace: bool = False,
    ) -> None:
        self.client = client
        self.repo_root = repo_root.resolve()
        self.task = task
        self.run_dir = run_dir.resolve()
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.max_steps = int(max_steps)
        self.condition = condition
        self.repeat = repeat
        self.keep_workspace = keep_workspace
        self.tools = AgentTools(self.repo_root, self.run_dir, task, max_test_runs=max_test_runs)
        self.messages: List[Dict[str, Any]] = [
            {"role": "system", "content": AGENT_SYSTEM_PROMPT},
            {"role": "user", "content": task_prompt(task)},
        ]
        self.llm_calls: List[Dict[str, Any]] = []
        self.steps: List[Dict[str, Any]] = []
        self.usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
        self.status = "running"
        self.finish_success = False
        self.error: Optional[str] = None
        self.finalization_attempts = 0
        self.started_at = time.time()

    def _llm(self, tool_choice: Any = "auto") -> Optional[Dict[str, Any]]:
        try:
            response = self.client.chat(self.messages, tools=TOOL_DEFS, tool_choice=tool_choice)
        except LLMError as error:
            self.error = str(error)
            self.status = "llm_error"
            return None
        except Exception as error:  # unexpected client exception
            self.error = f"{type(error).__name__}: {error}"
            self.status = "llm_error"
            return None
        for key in self.usage:
            self.usage[key] += int(response.usage.get(key) or 0)
        record = {
            "call_index": len(self.llm_calls) + 1,
            "requested_tool_choice": tool_choice,
            **response.to_trace(),
            "messages_count": len(self.messages),
        }
        self.llm_calls.append(record)
        return record

    def _append_assistant(self, record: Dict[str, Any]) -> None:
        self.messages.append(_clean_assistant_message(record["message"]))

    def _process_tool_calls(self, record: Dict[str, Any], phase: str) -> bool:
        """Execute all tool calls in one assistant turn. Return True if finished."""
        message = record["message"]
        tool_calls = message.get("tool_calls") or []
        step_record = {
            "phase": phase,
            "llm_call": record["call_index"],
            "finish_reason": record.get("finish_reason"),
            "assistant_text": (message.get("content") or "")[:3000],
            "reasoning_text": (message.get("reasoning_content") or "")[:10000],
            "tool_calls": [],
        }
        self.steps.append(step_record)
        if not tool_calls:
            return False
        for order, call in enumerate(tool_calls):
            function = call.get("function") or {}
            name = function.get("name")
            arguments = function.get("arguments")
            call_id = call.get("id") or f"call_{record['call_index']}_{order}"
            content, finished = self.tools.execute(name, arguments)
            self.messages.append(
                {"role": "tool", "tool_call_id": call_id, "name": name, "content": content}
            )
            step_record["tool_calls"].append(
                {
                    "id": call_id,
                    "name": name,
                    "arguments": arguments,
                    "result_preview": content[:3000],
                    "finished": finished,
                }
            )
            if name == "run_tests" and self.tools.last_run is not None:
                step_record["run_summary"] = self.tools.last_run.get("summary")
            if finished:
                self.finish_success = True
                self.status = "finished"
                return True
        return False

    def _finalize(self, reason: str) -> None:
        """Force a final report when the step/tool budget is exhausted."""
        nudge = (
            f"系统提示：当前已触发终止条件（{reason}）。请立即调用 finish 提交最终报告。"
            "只报告在最近一次 run_tests 中状态为 FAIL 的用例所支持、且在任务范围内的缺陷；"
            "如果没有达到证据标准的缺陷，defects 使用空数组 []。不要再运行新测试。"
        )
        self.messages.append({"role": "user", "content": nudge})
        force = {"type": "function", "function": {"name": "finish"}}
        for attempt in range(2):
            self.finalization_attempts += 1
            record = self._llm(tool_choice=force)
            if record is None:
                return
            self._append_assistant(record)
            if self._process_tool_calls(record, phase="finalize"):
                if self.finish_success:
                    return
            self.messages.append(
                {
                    "role": "user",
                    "content": "finish 尚未被接受。请根据上面的错误修正参数并再次调用 finish；"
                    "证据必须来自最近一次 run_tests 的 FAIL 用例。",
                }
            )

    def run(self) -> Dict[str, Any]:
        try:
            for step_index in range(1, self.max_steps + 1):
                record = self._llm(tool_choice="required")
                if record is None:
                    break
                self._append_assistant(record)
                finished = self._process_tool_calls(record, phase="run")
                if finished:
                    break
                tool_calls = record["message"].get("tool_calls") or []
                if not tool_calls:
                    if record.get("finish_reason") == "length":
                        nudge = (
                            "你上一条回复因长度被截断且没有完整工具调用。请缩短测试文件或分批编写，"
                            "继续调用工具完成任务。"
                        )
                    else:
                        nudge = (
                            "请使用工具推进任务：读取需求/源码、写入测试、运行测试，最终调用 finish。"
                            "不要只输出文字而不调用工具。"
                        )
                    self.messages.append({"role": "user", "content": nudge})
                print(
                    f"[{self.task['id']} r{self.repeat}] step {step_index}: "
                    f"tools={[ (c.get('function') or {}).get('name') for c in tool_calls ]} "
                    f"tokens={record['usage'].get('total_tokens', 0)}",
                    file=sys.stderr,
                    flush=True,
                )
            if not self.finish_success:
                reason = self.error or ("步数上限" if self.steps else "未知原因")
                self._finalize(reason)
        except Exception as error:  # defensive: always persist partial trace
            self.error = f"{type(error).__name__}: {error}"
            self.status = "error"

        if self.finish_success:
            self.status = "finished"
        elif self.status == "running":
            self.status = "unfinished"
        return self._persist()

    def _persist(self) -> Dict[str, Any]:
        ended_at = time.time()
        final_test_code = None
        if self.tools.tests_path.exists():
            final_test_code = self.tools.tests_path.read_text(encoding="utf-8", errors="replace")
        trace = {
            "schema": "calc-test-agent/trace/v1",
            "condition": self.condition,
            "repeat": self.repeat,
            "task_id": self.task["id"],
            "task": self.task,
            "model": self.client.model,
            "base_url": self.client.base_url,
            "started_at": self.started_at,
            "ended_at": ended_at,
            "duration_ms": int((ended_at - self.started_at) * 1000),
            "status": self.status,
            "finish_success": self.finish_success,
            "error": self.error,
            "max_steps": self.max_steps,
            "max_test_runs": self.tools.max_test_runs,
            "llm_call_count": len(self.llm_calls),
            "run_tests_count": self.tools.run_count,
            "usage": self.usage,
            "finalization_attempts": self.finalization_attempts,
            "final_report": self.tools.final_report,
            "last_run": self.tools.last_run,
            "final_test_code": final_test_code,
            "steps": self.steps,
            "llm_calls": self.llm_calls,
            "tool_history": self.tools.history,
            "messages": self.messages,
        }
        (self.run_dir / "trace.json").write_text(
            json.dumps(trace, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        if self.tools.final_report is not None:
            (self.run_dir / "final_report.json").write_text(
                json.dumps(self.tools.final_report, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        meta = {
            "condition": self.condition,
            "repeat": self.repeat,
            "task_id": self.task["id"],
            "model": self.client.model,
            "status": self.status,
            "finish_success": self.finish_success,
            "llm_call_count": len(self.llm_calls),
            "run_tests_count": self.tools.run_count,
            "usage": self.usage,
            "duration_ms": trace["duration_ms"],
            "defect_count": len((self.tools.final_report or {}).get("defects", [])),
        }
        (self.run_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        # Keep the evidence; remove bulky copies of the target project unless requested.
        if not self.keep_workspace:
            workspace = self.run_dir / "workspace"
            if workspace.exists():
                # Preserve the exact app files the tests were written against (already
                # identical to target/) but drop node artifacts and duplicate copies.
                for child in list(workspace.iterdir()):
                    if child.name in ("calculator",):
                        continue
                    if child.is_dir():
                        import shutil
                        shutil.rmtree(child, ignore_errors=True)
                    else:
                        try:
                            child.unlink()
                        except OSError:
                            pass
        return trace
