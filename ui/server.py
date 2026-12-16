"""Local web workbench for CalcTestAgent.

Usage:
    export AGENT_LLM_API_KEY=...
    python -m ui.server --port 8765
    # open http://127.0.0.1:8765

The browser never receives the API key.  A run is a normal `agent.cli`
subprocess whose stdout is appended to runs/ui/<id>/console.log.  The UI polls
the JSON state; it does not need a websocket or an external JS build.
"""
from __future__ import annotations

import argparse
import ast
import json
import os
import re
import subprocess
import sys
import threading
import time
import uuid
import webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parent.parent
STATIC = REPO / "ui" / "static"
CATALOG = REPO / "ui" / "catalog.json"
RUN_ROOT = REPO / "runs" / "ui"
PROFILE_DIR = REPO / "profiles"
TASK_DIR = REPO / "tasks"

STEP_RE = re.compile(
    r"\[(?P<task>[^\]]+)\s+r(?P<repeat>\d+)\]\s+step\s+(?P<step>\d+):\s+"
    r"tools=(?P<tools>\[[^\]]*\])\s+tokens=(?P<tokens>\d+)"
)

RUNS: Dict[str, Dict[str, Any]] = {}
PROCESSES: Dict[str, subprocess.Popen] = {}
LOCK = threading.RLock()
CATALOG_DATA: Dict[str, Any] = {}

# Saved v2 challenge runs that can be inspected without spending API tokens.
EXAMPLES = [
    {"id": "notes", "dir": "results/generality_notes", "task_id": "D2", "profile": "profiles/notes.json"},
    {"id": "checkout", "dir": "results/generality_checkout", "task_id": "D3", "profile": "profiles/checkout.json"},
    {"id": "converter", "dir": "results/generality_converter", "task_id": "D1", "profile": "profiles/converter.json"},
]


def read_json(path: Path, default: Any = None) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def key_configured() -> bool:
    return bool(os.environ.get("AGENT_LLM_API_KEY") or os.environ.get("DEEPSEEK_API_KEY"))


def load_catalog() -> Dict[str, Any]:
    raw = read_json(CATALOG, {}) or {}
    projects: List[Dict[str, Any]] = []
    task_files: Dict[str, Path] = {}
    for path in sorted(TASK_DIR.glob("*.json")):
        data = read_json(path, {}) or {}
        if data.get("id"):
            task_files[str(data["id"])] = path

    for entry in raw.get("projects", []):
        profile_path = REPO / entry["profile"]
        profile = read_json(profile_path, {}) or {}
        tasks = []
        for task_id in entry.get("task_ids", []):
            path = task_files.get(task_id)
            if not path:
                continue
            task = read_json(path, {}) or {}
            tasks.append(
                {
                    "id": task.get("id", task_id),
                    "title": task.get("title", ""),
                    "goal": task.get("goal", ""),
                    "scope": task.get("scope", []),
                    "focus": task.get("focus", ""),
                    "max_steps": task.get("max_steps"),
                    "max_test_runs": task.get("max_test_runs"),
                }
            )
        projects.append(
            {
                "profile": entry["profile"],
                "profile_id": profile.get("id", ""),
                "name": profile.get("name", entry["profile"]),
                "icon": entry.get("icon", "🧪"),
                "description": entry.get("description", ""),
                "challenge": entry.get("challenge", []),
                "target_dir": profile.get("target_dir", ""),
                "max_cases": profile.get("max_cases"),
                "tasks": tasks,
            }
        )
    return {"projects": projects, "model": os.environ.get("AGENT_LLM_MODEL") or "deepseek-flash"}


def catalog_meta() -> Dict[str, Any]:
    return {
        "projects": CATALOG_DATA.get("projects", []),
        "model": CATALOG_DATA.get("model", "deepseek-flash"),
        "key_configured": key_configured(),
        "local": True,
    }


def parse_steps(log_text: str) -> List[Dict[str, Any]]:
    steps: List[Dict[str, Any]] = []
    for line in log_text.splitlines():
        match = STEP_RE.search(line)
        if not match:
            continue
        try:
            tools = ast.literal_eval(match.group("tools"))
            if not isinstance(tools, list):
                tools = [str(tools)]
        except Exception:
            tools = [match.group("tools")]
        steps.append(
            {
                "step": int(match.group("step")),
                "repeat": int(match.group("repeat")),
                "tools": [str(x) for x in tools],
                "tokens": int(match.group("tokens")),
            }
        )
    return steps[-40:]


def _load_final_result(run_dir: Path) -> Dict[str, Any] | None:
    trace = read_json(run_dir / "trace.json")
    if not isinstance(trace, dict):
        return None
    last = trace.get("last_run") or {}
    return {
        "final_report": trace.get("final_report") or {},
        "final_test_code": trace.get("final_test_code") or "",
        "last_run": {"summary": last.get("summary") or {}, "coverage": last.get("coverage") or {}},
        "review_count": trace.get("review_count", 0),
        "usage": trace.get("usage") or {},
        "duration_ms": trace.get("duration_ms", 0),
    }


def run_state(run_id: str) -> Dict[str, Any]:
    with LOCK:
        state = dict(RUNS.get(run_id) or {})
    if not state:
        return {}
    run_dir = Path(state.get("run_dir", ""))
    console_path = run_dir / "console.log"
    log_text = ""
    if console_path.exists():
        try:
            log_text = console_path.read_text(encoding="utf-8", errors="replace")
        except Exception:
            log_text = ""
    lines = log_text.splitlines()
    state["steps"] = parse_steps(log_text)
    state["log"] = "\n".join(lines[-140:])
    meta = read_json(run_dir / "meta.json")
    if isinstance(meta, dict):
        state["meta"] = meta
    trace = read_json(run_dir / "trace.json")
    if isinstance(trace, dict):
        state["result"] = _load_final_result(run_dir)
    return state


def _write_run_meta(state: Dict[str, Any]) -> None:
    try:
        run_dir = Path(state["run_dir"])
        run_dir.mkdir(parents=True, exist_ok=True)
        (run_dir / "run.json").write_text(
            json.dumps({k: v for k, v in state.items() if k not in {"log", "steps"}}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except Exception as exc:  # the UI must keep running even if a log write fails
        print(f"[ui] write run.json failed: {exc}")


def _watch(run_id: str) -> None:
    with LOCK:
        process = PROCESSES.get(run_id)
        state = RUNS.get(run_id)
    if process is None or state is None:
        return
    rc = process.wait()
    meta = read_json(Path(state["run_dir"]) / "meta.json")
    with LOCK:
        state["returncode"] = rc
        state["finished_at"] = datetime.now().astimezone().isoformat(timespec="seconds")
        if state.get("stop_requested"):
            state["status"] = "stopped"
        elif isinstance(meta, dict) and meta.get("finish_success"):
            state["status"] = "finished"
        else:
            state["status"] = "failed"
            if meta and meta.get("error"):
                state["error"] = str(meta["error"])
            else:
                state["error"] = f"Agent 进程退出，returncode={rc}"
        _write_run_meta(state)
    print(f"[ui] run {run_id} -> {state['status']} (rc={rc})")


def start_run(profile: str, task_id: str) -> Dict[str, Any]:
    project = next((p for p in CATALOG_DATA.get("projects", []) if p["profile"] == profile), None)
    if not project:
        raise ValueError("未知项目 profile")
    task = next((t for t in project["tasks"] if t["id"] == task_id), None)
    if not task:
        raise ValueError("该项目下没有这个任务")
    if not key_configured():
        raise ValueError("服务端未配置 API key：请设置 AGENT_LLM_API_KEY 或 DEEPSEEK_API_KEY 后重启")

    task_path = None
    for path in TASK_DIR.glob("*.json"):
        data = read_json(path, {}) or {}
        if data.get("id") == task_id:
            task_path = path
            break
    if task_path is None:
        raise ValueError("找不到任务文件")

    RUN_ROOT.mkdir(parents=True, exist_ok=True)
    run_id = f"{datetime.now().strftime('%m%d-%H%M%S')}-{uuid.uuid4().hex[:4]}-{task_id.lower()}"
    run_dir = RUN_ROOT / run_id
    run_dir.mkdir(parents=True, exist_ok=False)
    command = [
        sys.executable,
        "-u",
        "-S",
        "-m",
        "agent.cli",
        "--task",
        str(task_path),
        "--profile",
        str(REPO / profile),
        "--out",
        str(run_dir),
        "--repeat",
        "0",
    ]
    creationflags = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0) if os.name == "nt" else 0
    log_file = open(run_dir / "console.log", "w", encoding="utf-8", errors="replace")
    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    try:
        process = subprocess.Popen(
            command,
            cwd=str(REPO),
            stdout=log_file,
            stderr=subprocess.STDOUT,
            env=env,
            creationflags=creationflags,
        )
    except Exception:
        log_file.close()
        raise
    finally:
        log_file.close()

    state = {
        "id": run_id,
        "task_id": task_id,
        "task_title": task.get("title", ""),
        "project": project.get("name", ""),
        "profile": profile,
        "status": "running",
        "started_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "finished_at": None,
        "returncode": None,
        "error": None,
        "run_dir": str(run_dir),
        "model": catalog_meta().get("model"),
    }
    with LOCK:
        RUNS[run_id] = state
        PROCESSES[run_id] = process
    _write_run_meta(state)
    threading.Thread(target=_watch, args=(run_id,), daemon=True).start()
    return state


def stop_run(run_id: str) -> bool:
    with LOCK:
        state = RUNS.get(run_id)
        process = PROCESSES.get(run_id)
    if not state or not process or process.poll() is not None:
        return False
    state["stop_requested"] = True
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True)
    else:
        process.terminate()
    return True


def _task_title(task_id: str) -> str:
    for project in CATALOG_DATA.get("projects", []):
        for task in project.get("tasks", []):
            if task.get("id") == task_id:
                return str(task.get("title", ""))
    return ""


def _example_state(example: Dict[str, Any]) -> Dict[str, Any] | None:
    run_dir = REPO / example["dir"]
    trace = read_json(run_dir / "trace.json")
    if not isinstance(trace, dict):
        return None
    meta = read_json(run_dir / "meta.json") or {}
    profile = read_json(REPO / example["profile"], {}) or {}
    report = trace.get("final_report") or {}
    return {
        "id": f"sample-{example['id']}",
        "task_id": example["task_id"],
        "task_title": _task_title(example["task_id"]),
        "project": profile.get("name", example["profile"]),
        "profile": example["profile"],
        "status": "finished",
        "started_at": trace.get("started_at"),
        "finished_at": trace.get("ended_at"),
        "returncode": 0,
        "error": None,
        "run_dir": str(run_dir),
        "model": trace.get("model") or CATALOG_DATA.get("model"),
        "meta": meta,
        "result": _load_final_result(run_dir),
        "steps": [],
        "log": f"已载入已保存的 v2 结果：{example['dir']}\n"
               f"任务 {example['task_id']} · {len(report.get('defects') or [])} 条缺陷；未调用模型、未修改任何文件。",
    }


def list_examples() -> List[Dict[str, Any]]:
    items = []
    for example in EXAMPLES:
        run_dir = REPO / example["dir"]
        meta = read_json(run_dir / "meta.json") or {}
        trace = read_json(run_dir / "trace.json") or {}
        profile = read_json(REPO / example["profile"], {}) or {}
        last_summary = (trace.get("last_run") or {}).get("summary") or {}
        items.append(
            {
                "id": example["id"],
                "project": profile.get("name", example["profile"]),
                "task_id": example["task_id"],
                "cases": last_summary.get("total"),
                "defects": meta.get("defect_count") or len((trace.get("final_report") or {}).get("defects") or []),
            }
        )
    return items


def load_previous_runs() -> None:
    if not RUN_ROOT.exists():
        return
    for run_dir in sorted(RUN_ROOT.glob("*/run.json"), key=lambda p: p.parent.name, reverse=True)[:20]:
        data = read_json(run_dir)
        if not isinstance(data, dict):
            continue
        data["status"] = data.get("status", "unknown")
        if data["status"] == "running":
            data["status"] = "unknown"
        data["run_dir"] = str(run_dir.parent)
        RUNS[data["id"]] = data


def list_runs() -> List[Dict[str, Any]]:
    with LOCK:
        states = list(RUNS.values())
    states.sort(key=lambda s: s.get("started_at") or "", reverse=True)
    return [
        {
            "id": s.get("id"),
            "task_id": s.get("task_id"),
            "task_title": s.get("task_title"),
            "project": s.get("project"),
            "status": s.get("status"),
            "started_at": s.get("started_at"),
            "finish_success": (s.get("meta") or {}).get("finish_success"),
        }
        for s in states[:12]
    ]


class Handler(BaseHTTPRequestHandler):
    server_version = "CalcTestAgentUI/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        print("[ui] " + (fmt % args))

    def send_json(self, status: int, data: Any) -> None:
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def send_file(self, path: Path) -> None:
        if not path.exists() or not path.is_file():
            self.send_json(404, {"error": "not found"})
            return
        data = path.read_bytes()
        content_type = {
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".js": "application/javascript; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".png": "image/png",
            ".svg": "image/svg+xml",
        }.get(path.suffix.lower(), "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path == "/api/meta":
            self.send_json(200, catalog_meta())
            return
        if path == "/api/runs":
            self.send_json(200, {"runs": list_runs()})
            return
        if path == "/api/examples":
            self.send_json(200, {"examples": list_examples()})
            return
        if path.startswith("/api/examples/"):
            example = next((item for item in EXAMPLES if item["id"] == path.split("/")[3]), None)
            state = _example_state(example) if example else None
            self.send_json(200 if state else 404, state or {"error": "example not found"})
            return
        if path.startswith("/api/runs/"):
            run_id = path.split("/")[3] if len(path.split("/")) > 3 else ""
            state = run_state(run_id)
            self.send_json(200 if state else 404, state or {"error": "run not found"})
            return
        if path == "/" or path == "/index.html":
            self.send_file(STATIC / "index.html")
            return
        if path.startswith("/static/"):
            rel = path[len("/static/"):]
            candidate = (STATIC / rel).resolve()
            if STATIC.resolve() in candidate.parents or candidate == STATIC.resolve():
                self.send_file(candidate)
                return
        self.send_json(404, {"error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else b"{}"
        try:
            payload = json.loads(body.decode("utf-8") or "{}")
        except Exception:
            self.send_json(400, {"error": "请求体不是 JSON"})
            return
        try:
            if path == "/api/runs":
                state = start_run(str(payload.get("profile", "")), str(payload.get("task_id", "")))
                self.send_json(202, state)
                return
            if path.startswith("/api/runs/") and path.endswith("/stop"):
                run_id = path.split("/")[3]
                if stop_run(run_id):
                    self.send_json(200, {"ok": True})
                else:
                    self.send_json(409, {"error": "运行已结束或正在结束"})
                return
        except ValueError as exc:
            self.send_json(400, {"error": str(exc)})
            return
        except Exception as exc:
            self.send_json(500, {"error": f"服务端错误: {exc}"})
            return
        self.send_json(404, {"error": "not found"})


def main() -> int:
    parser = argparse.ArgumentParser(description="CalcTestAgent 本地使用界面")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open", action="store_true", help="启动后打开浏览器")
    args = parser.parse_args()
    global CATALOG_DATA
    CATALOG_DATA = load_catalog()
    load_previous_runs()
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    url = f"http://{args.host}:{args.port}"
    print(f"CalcTestAgent UI: {url}")
    print(f"API key configured: {key_configured()}")
    if args.open:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
