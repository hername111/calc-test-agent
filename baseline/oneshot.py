"""Single-turn LLM baseline (no execution feedback).

One chat-completions call receives the full requirements and project source and
must submit a complete test script plus a defect report. The tests are executed
once afterwards with the same browser harness as the agent; the baseline model
never sees the result.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from agent.llm import LLMClient, LLMError
from agent.project import DEFAULT_PROFILE, load_project
from agent.prompts import baseline_system_prompt, baseline_user_prompt

SUBMIT_TOOL: Dict[str, Any] = {
    "type": "function",
    "function": {
        "name": "submit",
        "description": "提交一次性生成的完整测试脚本和缺陷报告。",
        "parameters": {
            "type": "object",
            "properties": {
                "tests_code": {"type": "string", "description": "完整 CommonJS 测试文件源码"},
                "summary": {"type": "string"},
                "defects": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "title": {"type": "string"},
                            "requirement": {"type": "string"},
                            "steps": {"type": "string"},
                            "expected": {"type": "string"},
                            "actual": {"type": "string"},
                            "evidence": {"type": "array", "items": {"type": "string"}},
                        },
                        "required": ["title", "requirement", "steps", "expected", "actual", "evidence"],
                    },
                },
            },
            "required": ["tests_code", "summary", "defects"],
        },
    },
}


def parse_result(stdout: str) -> Optional[Dict[str, Any]]:
    begin = stdout.rfind("RESULTS_JSON_BEGIN")
    end = stdout.rfind("RESULTS_JSON_END")
    if begin == -1 or end == -1 or end <= begin:
        return None
    raw = stdout[begin + len("RESULTS_JSON_BEGIN") : end].strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def execute_tests(
    repo_root: Path,
    run_dir: Path,
    tests_code: str,
    project: Optional[Dict[str, Any]] = None,
    max_wait: int = 180,
) -> Dict[str, Any]:
    project = project or load_project(DEFAULT_PROFILE, repo_root)
    workspace = run_dir / "workspace"
    if workspace.exists():
        shutil.rmtree(workspace)
    shutil.copytree(Path(project["_target_abs"]), workspace)
    tests_path = run_dir / "tests.js"
    tests_path.write_text(tests_code, encoding="utf-8")
    runner = repo_root / "harness" / "run_tests.cjs"
    started = time.time()
    env = os.environ.copy()
    env["CASE_TIMEOUT_MS"] = str(project.get("case_timeout_ms", 20000))
    env["MAX_CASES"] = str(project.get("max_cases", 40))
    env["TEST_DRIVER"] = project["_driver_abs"]
    env["TARGET_APP_HTML"] = str(workspace / project["app_html"])
    env["COVERAGE_FILES"] = ",".join(str(workspace / rel) for rel in project.get("coverage_files", []))
    try:
        proc = subprocess.run(
            ["node", str(runner), str(tests_path)],
            cwd=str(workspace),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=max_wait,
            env=env,
        )
    except subprocess.TimeoutExpired:
        return {
            "infrastructure_error": f"run_tests 超时（>{max_wait} 秒）",
            "cases": [],
            "summary": None,
            "duration_ms": int((time.time() - started) * 1000),
        }
    result = parse_result(proc.stdout or "")
    if result is None:
        result = {
            "infrastructure_error": "无法解析运行结果",
            "stdout_tail": (proc.stdout or "")[-4000:],
            "stderr_tail": (proc.stderr or "")[-4000:],
            "returncode": proc.returncode,
            "cases": [],
            "summary": None,
            "duration_ms": int((time.time() - started) * 1000),
        }
    artifacts = run_dir / "artifacts"
    artifacts.mkdir(parents=True, exist_ok=True)
    (artifacts / "last_run.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    shutil.rmtree(workspace, ignore_errors=True)
    return result


def _strip_code_fence(code: str) -> str:
    text = code.strip()
    match = re.match(r"^```(?:javascript|js|cjs)?\s*\n(.*)\n```\s*$", text, re.S)
    return match.group(1) if match else code


def load_task(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="单轮基线测试生成")
    parser.add_argument("--task", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--profile", default=DEFAULT_PROFILE)
    parser.add_argument("--repeat", type=int, default=0)
    parser.add_argument("--run-tests", action="store_true", default=True)
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parent.parent
    task = load_task(Path(args.task))
    project = load_project(args.profile, repo_root)
    run_dir = Path(args.out).resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    files = {}
    target_dir = Path(project["_target_abs"])
    for path in sorted(p for p in target_dir.rglob("*") if p.is_file()):
        files[path.relative_to(target_dir).as_posix()] = path.read_text(encoding="utf-8", errors="replace")

    started = time.time()
    status = "running"
    error: Optional[str] = None
    llm_calls: List[Dict[str, Any]] = []
    final_report: Optional[Dict[str, Any]] = None
    submission: Optional[Dict[str, Any]] = None
    tests_code: Optional[str] = None
    last_run: Optional[Dict[str, Any]] = None
    usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    messages = [
        {"role": "system", "content": baseline_system_prompt(project)},
        {"role": "user", "content": baseline_user_prompt(task, project, files)},
    ]

    try:
        client = LLMClient()
        response = client.chat(
            messages,
            tools=[SUBMIT_TOOL],
            tool_choice={"type": "function", "function": {"name": "submit"}},
            max_tokens=int(os.environ.get("AGENT_MAX_TOKENS") or 8000),
        )
        for key in usage:
            usage[key] += int(response.usage.get(key) or 0)
        llm_calls.append({"call_index": 1, **response.to_trace()})
        message = response.message
        tool_calls = message.get("tool_calls") or []
        if not tool_calls:
            raise LLMError("基线没有返回 submit 工具调用")
        raw_args = tool_calls[0].get("function", {}).get("arguments") or ""
        try:
            submission = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
        except json.JSONDecodeError as exc:
            raise LLMError(f"submit 参数不是合法 JSON: {exc}; 原始内容前 500 字: {str(raw_args)[:500]}") from exc
        if not isinstance(submission, dict):
            raise LLMError("submit 参数不是对象")
        tests_code = submission.get("tests_code")
        defects = submission.get("defects")
        if not isinstance(tests_code, str) or not tests_code.strip():
            raise LLMError("tests_code 为空")
        if not isinstance(defects, list):
            raise LLMError("defects 不是数组")
        tests_code = _strip_code_fence(tests_code)
        normalized_defects = []
        for item in defects:
            if not isinstance(item, dict):
                continue
            normalized_defects.append(
                {
                    "title": str(item.get("title", "")).strip(),
                    "requirement": str(item.get("requirement", "")).strip(),
                    "steps": str(item.get("steps", "")).strip(),
                    "expected": str(item.get("expected", "")).strip(),
                    "actual": str(item.get("actual", "")).strip(),
                    "evidence": [str(x) for x in item.get("evidence", [])] if isinstance(item.get("evidence"), list) else [],
                }
            )
        final_report = {
            "task_id": task["id"],
            "scope": sorted(task["scope"]),
            "summary": str(submission.get("summary", "")).strip(),
            "defects": normalized_defects,
            "submitted_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        }
        status = "generated"
    except LLMError as exc:
        error = str(exc)
        status = "generation_error"
    except Exception as exc:
        error = f"{type(exc).__name__}: {exc}"
        status = "generation_error"

    if tests_code and args.run_tests:
        last_run = execute_tests(repo_root, run_dir, tests_code, project=project)
        if final_report is not None:
            final_report["last_run_summary"] = (last_run or {}).get("summary")
        execution_ok = bool(last_run) and not last_run.get("infrastructure_error")
        status = "finished" if final_report is not None and execution_ok else "execution_error"

    ended = time.time()
    trace = {
        "schema": "calc-test-agent/trace/v1",
        "condition": "oneshot",
        "repeat": args.repeat,
        "task_id": task["id"],
        "task": task,
        "project": {"id": project["id"], "name": project["name"]},
        "model": os.environ.get("AGENT_LLM_MODEL") or "deepseek-flash",
        "base_url": (os.environ.get("AGENT_LLM_BASE_URL") or "https://api.deepseek.com").rstrip("/"),
        "started_at": started,
        "ended_at": ended,
        "duration_ms": int((ended - started) * 1000),
        "status": status,
        "finish_success": final_report is not None and last_run is not None
        and not last_run.get("infrastructure_error"),
        "error": error,
        "llm_call_count": 1,
        "run_tests_count": 1 if last_run is not None else 0,
        "usage": usage,
        "final_report": final_report,
        "last_run": last_run,
        "final_test_code": tests_code,
        "submission": submission,
        "llm_calls": llm_calls,
        "messages": messages,
    }
    (run_dir / "trace.json").write_text(json.dumps(trace, ensure_ascii=False, indent=2), encoding="utf-8")
    if final_report is not None:
        (run_dir / "final_report.json").write_text(json.dumps(final_report, ensure_ascii=False, indent=2), encoding="utf-8")
    meta = {
        "condition": "oneshot",
        "repeat": args.repeat,
        "task_id": task["id"],
        "project": project["id"],
        "model": trace["model"],
        "status": status,
        "finish_success": trace["finish_success"],
        "llm_call_count": 1,
        "run_tests_count": trace["run_tests_count"],
        "usage": usage,
        "duration_ms": trace["duration_ms"],
        "defect_count": len((final_report or {}).get("defects", [])),
    }
    (run_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=2))
    return 0 if final_report is not None and last_run is not None else 1


if __name__ == "__main__":
    raise SystemExit(main())
