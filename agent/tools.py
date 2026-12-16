"""Tool implementations for the testing agent.

The workspace given to the agent contains only a copy of the target project.
The agent can read project files, write a test file and execute it. It cannot
inspect ground truth, evaluation data or other runs.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


TOOL_DEFS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "列出只读工作区中的项目文件及其行数/字节数。",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "读取项目文件（带行号）。path 为相对工作区根目录的路径，例如 REQUIREMENTS.md 或 calculator/script.js。",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "相对路径"},
                    "start_line": {"type": "integer", "description": "起始行（从 1 开始，可选）"},
                    "end_line": {"type": "integer", "description": "结束行（含，可选）"},
                },
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_source",
            "description": "用正则表达式在项目文件中搜索，返回匹配行号与文本。",
            "parameters": {
                "type": "object",
                "properties": {
                    "pattern": {"type": "string", "description": "Python 正则表达式"},
                    "path": {"type": "string", "description": "可选，限定文件或目录，如 calculator/script.js"},
                },
                "required": ["pattern"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "write_tests",
            "description": "写入（覆盖）当前测试脚本。code 必须是完整的 CommonJS 测试文件，且 module.exports 一个用例数组。写入前会做语法、导出形状、用例数量和重名校验。",
            "parameters": {
                "type": "object",
                "properties": {"code": {"type": "string", "description": "完整测试文件源码"}},
                "required": ["code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_tests",
            "description": "在真实 Chrome 中执行当前测试脚本。每个用例使用全新页面，返回 PASS/FAIL、失败信息、h.note 证据、耗时和目标脚本行覆盖率。",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "review_tests",
            "description": "请求独立评审模型审查当前最终测试与任务范围需求条款的覆盖关系，返回 gaps（需求条款、缺口描述、建议测试）。修改测试或重新执行测试后，必须再次调用；finish 要求最近一次测试执行之后存在未过期的最新审查。",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "finish",
            "description": "提交最终测试报告并结束任务。要求最近一次测试执行之后已调用过 review_tests；缺陷必须由最近一次 run_tests 的失败用例支持；没有发现缺陷时 defects 为空数组。",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string", "description": "本次测试的简短总结"},
                    "defects": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "title": {"type": "string"},
                                "requirement": {"type": "string", "description": "一个任务范围内的条款号，如 R4.1"},
                                "steps": {"type": "string", "description": "完整操作序列"},
                                "expected": {"type": "string", "description": "需求要求或预期结果"},
                                "actual": {"type": "string", "description": "实际观察值"},
                                "evidence": {
                                    "type": "array",
                                    "items": {"type": "string"},
                                    "description": "最近一次运行中 FAIL 的用例名列表",
                                },
                            },
                            "required": ["title", "requirement", "steps", "expected", "actual", "evidence"],
                        },
                    },
                },
                "required": ["summary", "defects"],
            },
        },
    },
]


def _truncate(value: Any, max_chars: int) -> str:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    if len(text) > max_chars:
        return text[:max_chars] + " ...[截断]"
    return text


class AgentTools:
    def __init__(
        self,
        repo_root: Path,
        run_dir: Path,
        task: Dict[str, Any],
        project: Optional[Dict[str, Any]] = None,
        max_test_runs: int = 8,
    ) -> None:
        self.repo_root = repo_root.resolve()
        self.run_dir = run_dir.resolve()
        self.task = task
        self.project = project or self._default_project()
        self.scope = set(task["scope"])
        self.max_test_runs = int(max_test_runs)
        self.max_cases = int(self.project.get("max_cases", 40))
        self.case_timeout_ms = int(self.project.get("case_timeout_ms", 20000))
        self.run_count = 0
        self.tests_version = 0
        self.review_count = 0
        self.last_review: Optional[Dict[str, Any]] = None
        self.tests_path = self.run_dir / "tests.js"
        self.artifacts_dir = self.run_dir / "artifacts"
        self.last_run: Optional[Dict[str, Any]] = None
        self.last_run_tests_version: Optional[int] = None
        self.final_report: Optional[Dict[str, Any]] = None
        self.finished = False
        self.history: List[Dict[str, Any]] = []

        self.workspace = self.run_dir / "workspace"
        if self.workspace.exists():
            shutil.rmtree(self.workspace)
        self.workspace.mkdir(parents=True, exist_ok=True)
        shutil.copytree(Path(self.project["_target_abs"]), self.workspace, dirs_exist_ok=True)

        self.project_files: List[Path] = sorted(
            p for p in self.workspace.rglob("*") if p.is_file() and p.name != "tests.js"
        )
        # Only the target project is visible to the agent.
        self.allowed = {p.resolve() for p in self.project_files}

    def _default_project(self) -> Dict[str, Any]:
        from .project import DEFAULT_PROFILE, load_project

        return load_project(DEFAULT_PROFILE, self.repo_root)

    # -------- path / file helpers --------
    def _resolve_project_path(self, raw: str) -> Path:
        if not isinstance(raw, str) or not raw.strip():
            raise ValueError("path 不能为空")
        candidate = (self.workspace / raw.strip()).resolve()
        try:
            rel = candidate.relative_to(self.workspace.resolve())
        except ValueError as error:
            raise ValueError("不允许访问工作区之外的路径") from error
        if candidate not in self.allowed:
            raise ValueError(f"文件不存在或不允许访问: {raw}")
        return candidate

    def _rel(self, path: Path) -> str:
        return path.resolve().relative_to(self.workspace.resolve()).as_posix()

    # -------- tools --------
    def _list_files(self) -> str:
        items = []
        for path in self.project_files:
            text = path.read_text(encoding="utf-8", errors="replace")
            items.append(
                {
                    "path": self._rel(path),
                    "bytes": path.stat().st_size,
                    "lines": text.count("\n") + 1,
                }
            )
        return json.dumps({"files": items}, ensure_ascii=False, indent=2)

    def _read_file(self, path: str, start_line: Optional[int] = None, end_line: Optional[int] = None) -> str:
        target = self._resolve_project_path(path)
        lines = target.read_text(encoding="utf-8", errors="replace").splitlines()
        start = max(1, int(start_line or 1))
        end = min(len(lines), int(end_line or len(lines)))
        if start > end:
            raise ValueError(f"无效行范围: {start}-{end}，文件共 {len(lines)} 行")
        if end - start + 1 > 500:
            end = start + 499
        numbered = [f"{i:4d} | {lines[i - 1]}" for i in range(start, end + 1)]
        header = f"文件: {self._rel(target)}（共 {len(lines)} 行，显示 {start}-{end}）"
        return header + "\n" + "\n".join(numbered)

    def _search_source(self, pattern: str, path: Optional[str] = None) -> str:
        try:
            regex = re.compile(pattern)
        except re.error as error:
            raise ValueError(f"无效正则表达式: {error}") from error
        candidates: List[Path]
        if path:
            raw = (self.workspace / path.strip()).resolve()
            if raw.is_dir():
                candidates = [p for p in self.project_files if raw in p.resolve().parents]
            else:
                candidates = [self._resolve_project_path(path)]
        else:
            candidates = self.project_files
        matches: List[Dict[str, Any]] = []
        for file in candidates:
            for lineno, line in enumerate(file.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                if regex.search(line):
                    matches.append({"path": self._rel(file), "line": lineno, "text": line.strip()[:300]})
                    if len(matches) >= 120:
                        return json.dumps({"matches": matches, "truncated": True}, ensure_ascii=False, indent=2)
        return json.dumps({"matches": matches, "truncated": False}, ensure_ascii=False, indent=2)

    def _write_tests(self, code: str) -> str:
        if not isinstance(code, str) or not code.strip():
            raise ValueError("code 不能为空")
        if len(code) > 150_000:
            raise ValueError("测试文件过大（>150000 字符）")
        # Syntax-check with node before replacing the active file. This catches
        # broken generated JavaScript early but does not execute the tests.
        temp_path = self.run_dir / ".tests.syntax-check.cjs"
        temp_path.write_text(code, encoding="utf-8")
        try:
            proc = subprocess.run(
                ["node", "--check", str(temp_path)],
                cwd=str(self.workspace),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=30,
            )
            if proc.returncode != 0:
                detail = (proc.stderr or proc.stdout or "").strip()
                return "写入失败：Node 语法检查未通过，尚未替换当前测试文件。\n" + _truncate(detail, 4000)
            validator = self.repo_root / "harness" / "validate_tests.cjs"
            vproc = subprocess.run(
                ["node", str(validator), str(temp_path), str(self.max_cases)],
                cwd=str(self.workspace),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=30,
            )
            vout = (vproc.stdout or "").strip().splitlines()
            vjson = None
            if vout:
                try:
                    vjson = json.loads(vout[-1])
                except json.JSONDecodeError:
                    vjson = None
            if vproc.returncode != 0 or not (vjson and vjson.get("ok")):
                detail = vjson.get("errors") if isinstance(vjson, dict) else (vproc.stderr or vproc.stdout)
                return (
                    "写入失败：测试契约检查未通过，尚未替换当前测试文件。"
                    f"（上限 {self.max_cases} 条，用例名需唯一）\n" + _truncate(detail, 4000)
                )
            self.tests_path.write_text(code, encoding="utf-8")
            self.tests_version += 1
        finally:
            try:
                temp_path.unlink()
            except FileNotFoundError:
                pass
        return f"已写入测试文件（{len(code)} 字符，{vjson.get('count')} 条用例，契约检查通过）。请调用 run_tests 执行。"

    def _run_tests(self) -> str:
        if not self.tests_path.exists():
            raise ValueError("尚未通过 write_tests 写入测试文件")
        if self.run_count >= self.max_test_runs:
            raise ValueError(
                f"run_tests 次数已达上限（{self.max_test_runs} 次）。请基于已有结果修正后调用 finish。"
            )
        self.run_count += 1
        runner = self.repo_root / "harness" / "run_tests.cjs"
        env = os.environ.copy()
        env["CASE_TIMEOUT_MS"] = str(self.case_timeout_ms)
        env["MAX_CASES"] = str(self.max_cases)
        env["TEST_DRIVER"] = self.project["_driver_abs"]
        env["TARGET_APP_HTML"] = str(self.workspace / self.project["app_html"])
        env["COVERAGE_FILES"] = ",".join(
            str(self.workspace / rel) for rel in self.project.get("coverage_files", [])
        )
        started = time.time()
        try:
            proc = subprocess.run(
                ["node", str(runner), str(self.tests_path)],
                cwd=str(self.workspace),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=180,
                env=env,
            )
        except subprocess.TimeoutExpired:
            return "run_tests 超时（>180 秒），未得到完整结果。请减少用例数量或缩短等待后重试。"
        stdout = proc.stdout or ""
        stderr = proc.stderr or ""
        result = self._parse_result(stdout)
        if result is None:
            self.last_run = {
                "infrastructure_error": "无法从 runner 输出中解析结果",
                "stdout_tail": stdout[-4000:],
                "stderr_tail": stderr[-4000:],
                "returncode": proc.returncode,
                "duration_ms": int((time.time() - started) * 1000),
            }
            return (
                "run_tests 未产生可解析结果。\nreturncode="
                + str(proc.returncode)
                + "\nstdout末尾:\n"
                + _truncate(stdout[-4000:], 4000)
                + "\nstderr末尾:\n"
                + _truncate(stderr[-2500:], 2500)
            )

        self.last_run = result
        self.last_run_tests_version = self.tests_version
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        (self.artifacts_dir / f"run_{self.run_count}.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        compact = self._compact_run(result)
        payload = json.dumps(compact, ensure_ascii=False, indent=2)
        if len(payload) > 26000:
            payload = payload[:26000] + "\n...[结果过长已截断；完整结果已保存在运行目录]"
        header = f"run_tests 第 {self.run_count} 次执行结果：\n"
        if result.get("infrastructure_error"):
            header += "注意：测试基础设施错误，不是产品缺陷，请先修复测试脚本/环境。\n"
        return header + payload

    @staticmethod
    def _parse_result(stdout: str) -> Optional[Dict[str, Any]]:
        begin = stdout.rfind("RESULTS_JSON_BEGIN")
        end = stdout.rfind("RESULTS_JSON_END")
        if begin == -1 or end == -1 or end <= begin:
            return None
        raw = stdout[begin + len("RESULTS_JSON_BEGIN") : end].strip()
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def _compact_run(self, result: Dict[str, Any]) -> Dict[str, Any]:
        cases = []
        for case in result.get("cases", []):
            notes = []
            for note in case.get("notes", [])[:30]:
                value = note.get("value")
                if not isinstance(value, str):
                    value = json.dumps(value, ensure_ascii=False)
                notes.append({"name": note.get("name"), "value": _truncate(value, 500)})
            cases.append(
                {
                    "name": case.get("name"),
                    "status": case.get("status"),
                    "duration_ms": case.get("duration_ms"),
                    "error": _truncate(case.get("error") or "", 1400) if case.get("error") else None,
                    "notes": notes,
                }
            )
        return {
            "infrastructure_error": result.get("infrastructure_error"),
            "summary": result.get("summary"),
            "duration_ms": result.get("duration_ms"),
            "coverage": result.get("coverage"),
            "cases": cases,
        }

    def _finish(self, args: Dict[str, Any]) -> Tuple[str, bool]:
        if self.last_run is None:
            return "finish 被拒绝：尚未执行过 run_tests；请先写入并运行测试。", False
        if self.last_run.get("infrastructure_error"):
            return (
                "finish 被拒绝：最近一次 run_tests 存在基础设施/测试加载错误，不能基于该次运行提交报告。"
                "请先修复测试脚本并重新 run_tests。",
                False,
            )
        if self.last_run_tests_version != self.tests_version:
            return (
                "finish 被拒绝：最终测试文件在最近一次 run_tests 之后又被修改，当前文件尚未执行。"
                "请先对当前最终测试调用 run_tests，再重新 review_tests，然后 finish。",
                False,
            )
        if self.last_review is None:
            return (
                "finish 被拒绝：结束前必须先调用 review_tests，请独立评审模型审查当前最终测试；"
                "若审查返回 gaps，请先补充测试并重新运行，然后再次 review_tests。",
                False,
            )
        if (
            self.last_review.get("tests_version") != self.tests_version
            or self.last_review.get("run_count") != self.run_count
        ):
            return (
                "finish 被拒绝：最近一次 review_tests 已经过期（之后写入了测试或重新运行过测试）。"
                "请先再次调用 review_tests，再调用 finish。",
                False,
            )
        summary = args.get("summary")
        defects = args.get("defects")
        if not isinstance(summary, str) or not summary.strip():
            return "finish 被拒绝：summary 必须是非空字符串。", False
        if not isinstance(defects, list):
            return "finish 被拒绝：defects 必须是数组。", False

        failed_names = {
            c.get("name")
            for c in self.last_run.get("cases", [])
            if c.get("status") == "failed"
        }
        existing_names = {c.get("name") for c in self.last_run.get("cases", [])}
        errors: List[str] = []
        cleaned: List[Dict[str, Any]] = []
        for index, item in enumerate(defects, 1):
            if not isinstance(item, dict):
                errors.append(f"defects[{index}] 不是对象")
                continue
            for field in ["title", "requirement", "steps", "expected", "actual"]:
                if not isinstance(item.get(field), str) or not item[field].strip():
                    errors.append(f"defects[{index}].{field} 必须是非空字符串")
            requirement = str(item.get("requirement", "")).strip()
            if requirement not in self.scope:
                errors.append(
                    f"defects[{index}].requirement={requirement!r} 不在本次任务范围 {sorted(self.scope)} 内；"
                    "请只报告范围内条款，每个缺陷只填一个条款号"
                )
            evidence = item.get("evidence")
            if not isinstance(evidence, list) or not evidence:
                errors.append(f"defects[{index}].evidence 必须是非空的用例名数组")
                evidence = []
            for name in evidence:
                if name not in existing_names:
                    errors.append(f"defects[{index}] 的证据用例 {name!r} 不在最近一次运行中")
                elif name not in failed_names:
                    errors.append(f"defects[{index}] 的证据用例 {name!r} 最近一次运行是 PASS，不能作为缺陷证据")
            cleaned.append(
                {
                    "title": str(item.get("title", "")).strip(),
                    "requirement": requirement,
                    "steps": str(item.get("steps", "")).strip(),
                    "expected": str(item.get("expected", "")).strip(),
                    "actual": str(item.get("actual", "")).strip(),
                    "evidence": [str(n) for n in evidence],
                }
            )
        if errors:
            return "finish 被拒绝，请修正后重新调用 finish：\n- " + "\n- ".join(errors), False

        self.final_report = {
            "task_id": self.task["id"],
            "scope": sorted(self.scope),
            "summary": summary.strip(),
            "defects": cleaned,
            "last_run_summary": self.last_run.get("summary"),
            "run_count": self.run_count,
            "tests_version": self.tests_version,
            "review_count": self.review_count,
            "review_summary": self.last_review.get("summary"),
            "review_gaps": self.last_review.get("gaps", []),
            "submitted_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        }
        self.finished = True
        return (
            "finish 已被接收，任务结束。"
            f"共报告 {len(cleaned)} 个缺陷，最近一次测试运行 {self.last_run.get('summary')}。"
        ), True

    # -------- dispatcher --------
    def execute(self, name: str, arguments: Any) -> Tuple[str, bool]:
        if isinstance(arguments, str):
            try:
                args = json.loads(arguments) if arguments.strip() else {}
            except json.JSONDecodeError as error:
                return f"工具参数不是合法 JSON: {error}", False
        else:
            args = arguments or {}
        if not isinstance(args, dict):
            return "工具参数必须是 JSON 对象", False
        started = time.time()
        try:
            if name == "list_files":
                content = self._list_files()
                finished = False
            elif name == "read_file":
                content = self._read_file(args.get("path"), args.get("start_line"), args.get("end_line"))
                finished = False
            elif name == "search_source":
                content = self._search_source(args.get("pattern"), args.get("path"))
                finished = False
            elif name == "write_tests":
                content = self._write_tests(args.get("code"))
                finished = False
            elif name == "run_tests":
                content = self._run_tests()
                finished = False
            elif name == "finish":
                content, finished = self._finish(args)
            else:
                content = f"未知工具: {name}"
                finished = False
        except Exception as error:  # tool errors are returned to the model, never crash the loop
            content = f"工具 {name} 执行失败: {type(error).__name__}: {error}"
            finished = False
        self.history.append(
            {
                "tool": name,
                "arguments": args,
                "result": _truncate(content, 12000),
                "finished": finished,
                "duration_ms": int((time.time() - started) * 1000),
            }
        )
        return content, finished
