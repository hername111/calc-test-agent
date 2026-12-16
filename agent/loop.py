"""The feedback-driven test-generation loop."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .llm import LLMClient, LLMError
from .project import DEFAULT_PROFILE, load_project
from .prompts import REVIEW_TOOL, agent_system_prompt, reviewer_messages, task_prompt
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
        max_steps: int = 14,
        max_test_runs: int = 8,
        condition: str = "agent",
        repeat: int = 0,
        keep_workspace: bool = False,
        project: Optional[Dict[str, Any]] = None,
    ) -> None:
        self.client = client
        self.repo_root = repo_root.resolve()
        self.task = task
        self.project = project or load_project(DEFAULT_PROFILE, self.repo_root)
        self.run_dir = run_dir.resolve()
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.max_steps = int(max_steps)
        self.condition = condition
        self.repeat = repeat
        self.keep_workspace = keep_workspace
        self.tools = AgentTools(
            self.repo_root, self.run_dir, task, project=self.project, max_test_runs=max_test_runs
        )
        self.messages: List[Dict[str, Any]] = [
            {"role": "system", "content": agent_system_prompt(self.project, task)},
            {"role": "user", "content": task_prompt(task, self.project)},
        ]
        self.llm_calls: List[Dict[str, Any]] = []
        self.steps: List[Dict[str, Any]] = []
        self.reviews: List[Dict[str, Any]] = []
        self.usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
        self.status = "running"
        self.finish_success = False
        self.error: Optional[str] = None
        self.finalization_attempts = 0
        self.max_reviews = 2
        self.review_attempts = 0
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

    def _review(self, auto: bool = False) -> Tuple[str, Optional[Dict[str, Any]]]:
        """Ask a separate reviewer model to audit requirement coverage.

        Returns (tool result text, review record or None). The reviewer call is
        recorded in llm_calls and usage, so its cost is included in all metrics.
        """
        if self.tools.last_run is None or not self.tools.tests_path.exists():
            return "review_tests 被拒绝：尚未完成最终测试运行，无法审查。请先 run_tests。", None
        if self.tools.last_run_tests_version != self.tools.tests_version:
            return (
                "review_tests 被拒绝：最终测试文件在最近一次 run_tests 之后又被修改，当前文件尚未执行。"
                "请先对当前最终测试 run_tests，再 review_tests。",
                None,
            )
        fresh = (
            self.tools.last_review is not None
            and self.tools.last_review.get("tests_version") == self.tools.tests_version
            and self.tools.last_review.get("run_count") == self.tools.run_count
        )
        if fresh and not auto:
            cached = self.tools.last_review
            return (
                "review_tests 未重复调用独立模型：自上次审查后测试和运行结果没有变化，沿用上次审查结果。\n"
                + json.dumps(
                    {"summary": cached.get("summary"), "gaps": cached.get("gaps", [])},
                    ensure_ascii=False,
                    indent=2,
                )
                + "\n请不要在没有修改测试的情况下反复请求审查；现在应补充测试并重新运行，"
                "或逐条判断这些缺口后直接 finish（在 finish 的 summary 中说明哪些缺口被判定为不成立/范围外）。"
            ), None
        if not auto and self.tools.review_count >= self.max_reviews:
            return f"review_tests 次数已达上限（{self.max_reviews} 次），请基于已有审查结果补充测试或 finish。", None
        if not auto and self.review_attempts >= 6:
            return "review_tests 调用尝试次数过多，请基于已有结果继续；可以直接 finish。", None
        requirements_text = (self.tools.workspace / self.project["requirements"]).read_text(
            encoding="utf-8", errors="replace"
        )
        test_code = self.tools.tests_path.read_text(encoding="utf-8", errors="replace")
        messages = reviewer_messages(
            self.task, self.project, requirements_text, test_code, self.tools.last_run
        )
        self.review_attempts += 1
        try:
            response = self.client.chat(
                messages,
                tools=[REVIEW_TOOL],
                tool_choice={"type": "function", "function": {"name": "submit_review"}},
                max_tokens=16000,
            )
        except LLMError as error:
            self.error = str(error)
            return f"review_tests 失败（模型调用错误）: {error}", None
        except Exception as error:  # never let reviewer bugs abort the run
            return f"review_tests 失败: {type(error).__name__}: {error}", None
        for key in self.usage:
            self.usage[key] += int(response.usage.get(key) or 0)
        call_record = {
            "call_index": len(self.llm_calls) + 1,
            "role": "reviewer",
            "requested_tool_choice": "submit_review",
            **response.to_trace(),
        }
        self.llm_calls.append(call_record)
        tool_calls = response.message.get("tool_calls") or []
        if not tool_calls:
            return "review_tests 失败：审查模型没有返回 submit_review 工具调用。", None
        raw = tool_calls[0].get("function", {}).get("arguments") or "{}"
        try:
            data = json.loads(raw) if isinstance(raw, str) else raw
        except json.JSONDecodeError as error:
            return f"review_tests 失败：审查结果不是合法 JSON（{error}）。", None
        if not isinstance(data, dict):
            return "review_tests 失败：审查结果不是对象。", None
        gaps = data.get("gaps")
        if not isinstance(gaps, list):
            return "review_tests 失败：审查结果缺少 gaps 数组。", None
        cleaned_gaps = []
        for gap in gaps[:20]:
            if not isinstance(gap, dict):
                continue
            cleaned_gaps.append(
                {
                    "requirement": str(gap.get("requirement", "")).strip(),
                    "gap": str(gap.get("gap", "")).strip(),
                    "suggested_test": str(gap.get("suggested_test", "")).strip(),
                }
            )
        review = {
            "auto": auto,
            "tests_version": self.tools.tests_version,
            "run_count": self.tools.run_count,
            "summary": str(data.get("summary", "")).strip(),
            "gaps": cleaned_gaps,
            "at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            "review_index": self.tools.review_count + 1,
        }
        self.tools.review_count += 1
        self.tools.last_review = review
        self.reviews.append(review)
        return (
            "review_tests 独立审查结果（不是新的产品缺陷，只用于检查测试覆盖）：\n"
            + json.dumps({"summary": review["summary"], "gaps": cleaned_gaps}, ensure_ascii=False, indent=2)
            + "\n请逐条判断：范围内且确实缺测的，补充测试并重新运行，然后再次 review_tests；"
            "若不成立、范围外或只是细碎组合而无需新增测试，在 finish 的 summary 中说明依据即可。"
            "不要在没有修改测试的情况下重复调用 review_tests。"
        ), review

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
            if name == "review_tests":
                content, _review = self._review(auto=phase == "finalize")
                finished = False
                self.tools.history.append(
                    {
                        "tool": "review_tests",
                        "arguments": {},
                        "result": content[:12000],
                        "finished": False,
                        "duration_ms": 0,
                    }
                )
            else:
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
        auto_run = ""
        if (
            self.tools.tests_path.exists()
            and self.tools.last_run_tests_version != self.tools.tests_version
        ):
            # Never finish on a test file that has not actually been executed.
            # The agent is out of turns, so the host performs this last run and
            # shows the result before forcing the final report.
            previous_max = self.tools.max_test_runs
            try:
                self.tools.max_test_runs = max(previous_max, self.tools.run_count + 1)
                run_text = self.tools._run_tests()
            except Exception as error:  # pragma: no cover - defensive
                run_text = f"自动执行最终测试失败: {type(error).__name__}: {error}"
            finally:
                self.tools.max_test_runs = previous_max
            self.messages.append(
                {
                    "role": "user",
                    "content": "系统在结束前发现最终测试文件在上次运行后被修改，已自动执行当前最终测试：\n"
                    + run_text,
                }
            )
            auto_run = "系统已自动执行最新最终测试；"
        auto_review = ""
        stale = (
            self.tools.last_review is None
            or self.tools.last_review.get("tests_version") != self.tools.tests_version
            or self.tools.last_review.get("run_count") != self.tools.run_count
        )
        if stale and self.tools.last_run is not None:
            _content, review = self._review(auto=True)
            if review is not None:
                auto_review = (
                    f"系统已在预算结束时自动执行一次独立审查（gaps={len(review.get('gaps', []))}）。"
                )
        new_failure_hint = (
            "自动执行的最新测试中若出现支持任务范围内新缺陷的 FAIL，请在本次 finish 中一并报告。"
            if auto_run
            else ""
        )
        nudge = (
            f"系统提示：当前已触发终止条件（{reason}）。{auto_run}{auto_review}请立即调用 finish 提交最终报告。"
            f"{new_failure_hint}"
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
            "reviews": self.reviews,
            "review_count": len(self.reviews),
            "project": {
                "id": self.project["id"],
                "name": self.project["name"],
                "profile": self.project.get("_profile_path"),
            },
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
            "review_count": len(self.reviews),
            "usage": self.usage,
            "duration_ms": trace["duration_ms"],
            "defect_count": len((self.tools.final_report or {}).get("defects", [])),
        }
        (self.run_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        # Keep the evidence; remove bulky copies of the target project unless requested.
        if not self.keep_workspace:
            workspace = self.run_dir / "workspace"
            if workspace.exists():
                import shutil

                shutil.rmtree(workspace, ignore_errors=True)
        return trace
