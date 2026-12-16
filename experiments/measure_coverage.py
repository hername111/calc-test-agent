"""Re-execute final test suites with Istanbul line-coverage measurement.

This is a post-hoc, model-free measurement used for the paper's coverage chart.
It never feeds results to an LLM and never changes the saved run traces.

Example:
  python -m experiments.measure_coverage --root results/formal --out evaluation/coverage_v1.json
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any, Dict, List

from agent.project import DEFAULT_PROFILE, load_project

REPO = Path(__file__).resolve().parent.parent


def parse_result(stdout: str):
    begin = stdout.rfind("RESULTS_JSON_BEGIN")
    end = stdout.rfind("RESULTS_JSON_END")
    if begin == -1 or end == -1 or end <= begin:
        return None
    try:
        return json.loads(stdout[begin + len("RESULTS_JSON_BEGIN"):end].strip())
    except json.JSONDecodeError:
        return None


def measure_one(root: Path, project: Dict[str, Any], run_file: Path) -> Dict[str, Any]:
    relative = run_file.relative_to(root)
    parts = relative.parts
    condition = parts[0]
    task = parts[1]
    repeat = int(parts[2].lstrip("r"))
    workspace = Path(tempfile.mkdtemp(prefix="calc-cov-"))
    started = time.time()
    try:
        shutil.copytree(Path(project["_target_abs"]), workspace, dirs_exist_ok=True)
        tests_path = workspace / "tests.js"
        shutil.copy2(run_file, tests_path)
        env = os.environ.copy()
        env["CASE_TIMEOUT_MS"] = str(project.get("case_timeout_ms", 20000))
        env["MAX_CASES"] = str(project.get("max_cases", 40))
        env["TEST_DRIVER"] = project["_driver_abs"]
        env["TARGET_APP_HTML"] = str(workspace / project["app_html"])
        env["COVERAGE_FILES"] = ",".join(str(workspace / rel) for rel in project.get("coverage_files", []))
        proc = subprocess.run(
            ["node", str(REPO / "harness" / "run_tests.cjs"), str(tests_path)],
            cwd=str(workspace),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=240,
            env=env,
        )
        result = parse_result(proc.stdout or "")
        if result is None:
            return {
                "condition": condition, "task": task, "repeat": repeat,
                "error": "无法解析运行结果", "stdout_tail": (proc.stdout or "")[-1500:],
                "stderr_tail": (proc.stderr or "")[-1500:],
            }
        return {
            "condition": condition,
            "task": task,
            "repeat": repeat,
            "summary": result.get("summary"),
            "coverage": result.get("coverage"),
            "infrastructure_error": result.get("infrastructure_error"),
            "duration_ms": int((time.time() - started) * 1000),
        }
    except Exception as error:
        return {"condition": condition, "task": task, "repeat": repeat, "error": f"{type(error).__name__}: {error}"}
    finally:
        shutil.rmtree(workspace, ignore_errors=True)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--profile", default=DEFAULT_PROFILE)
    args = parser.parse_args(argv)
    project = load_project(args.profile, REPO)
    root = (REPO / args.root).resolve()
    run_files: List[Path] = []
    for condition in ("agent", "oneshot"):
        cond_root = root / condition
        if not cond_root.exists():
            continue
        for task_dir in sorted(cond_root.iterdir()):
            if not task_dir.is_dir():
                continue
            for repeat_dir in sorted(task_dir.glob("r*")):
                tests = repeat_dir / "tests.js"
                if tests.exists():
                    run_files.append(tests)
    print(f"发现 {len(run_files)} 个最终测试文件", flush=True)
    outcomes: List[Dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(measure_one, root, project, f): f for f in run_files}
        for future in concurrent.futures.as_completed(futures):
            outcome = future.result()
            outcomes.append(outcome)
            print(
                f"[{outcome.get('condition')}/{outcome.get('task')}/r{outcome.get('repeat')}] "
                f"summary={outcome.get('summary')} error={outcome.get('error')}",
                flush=True,
            )
    outcomes.sort(key=lambda x: (x.get("condition", ""), x.get("task", ""), x.get("repeat", 0)))
    out_path = (REPO / args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps({"schema": "calc-test-agent/coverage/v1", "root": args.root, "runs": outcomes},
                   ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"wrote {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
