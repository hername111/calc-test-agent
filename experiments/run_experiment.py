"""Run the full agent-vs-baseline experiment with independent repetitions.

Each run is a separate process with its own working directory, so traces cannot
contaminate each other. Existing finished runs are skipped unless --force.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple

REPO = Path(__file__).resolve().parent.parent
TASKS = {
    "T1": "tasks/t1_expression.json",
    "T2": "tasks/t2_functions.json",
    "T3": "tasks/t3_state.json",
    "T4": "tasks/t4_keyboard_layout.json",
}
CONDITIONS = ("agent", "oneshot")


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def snapshot_config(args, files: List[str]) -> Dict:
    return {
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "tasks": args.tasks.split(","),
        "repeats": args.repeats,
        "conditions": args.conditions.split(","),
        "model": os.environ.get("AGENT_LLM_MODEL") or "deepseek-flash",
        "base_url": os.environ.get("AGENT_LLM_BASE_URL") or "https://api.deepseek.com",
        "max_tokens_per_call": os.environ.get("AGENT_MAX_TOKENS"),
        "temperature": 0.0,
        "browser_channel": os.environ.get("CALC_BROWSER_CHANNEL") or "chrome (with msedge fallback)",
        "profile": getattr(args, "profile", "profiles/calculator.json"),
        "workers": args.workers,
        "sha256": {name: sha256(REPO / name) for name in files},
    }


def is_done(run_dir: Path) -> bool:
    meta_path = run_dir / "meta.json"
    if not meta_path.exists():
        return False
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        return bool(meta.get("finish_success")) and meta.get("status") == "finished"
    except Exception:
        return False


def run_one(condition: str, task_id: str, repeat: int, args) -> Tuple[str, str, int, int, str]:
    task_path = REPO / TASKS[task_id]
    run_dir = (REPO / args.out / condition / task_id / f"r{repeat}").resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    if is_done(run_dir) and not args.force:
        return condition, task_id, repeat, 0, "skipped(done)"
    if condition == "agent":
        command = [
            sys.executable, "-m", "agent.cli",
            "--task", str(task_path),
            "--out", str(run_dir),
            "--profile", args.profile,
            "--repeat", str(repeat),
            "--condition", "agent",
        ]
    elif condition == "oneshot":
        command = [
            sys.executable, "-m", "baseline.oneshot",
            "--task", str(task_path),
            "--out", str(run_dir),
            "--profile", args.profile,
            "--repeat", str(repeat),
        ]
    else:
        raise ValueError(condition)
    console = run_dir / "console.log"
    env = os.environ.copy()
    started = time.time()
    with console.open("w", encoding="utf-8") as stream:
        proc = subprocess.run(
            command,
            cwd=str(REPO),
            env=env,
            stdout=stream,
            stderr=subprocess.STDOUT,
            timeout=args.timeout,
        )
    elapsed = time.time() - started
    status = "ok" if proc.returncode == 0 else f"exit{proc.returncode}"
    return condition, task_id, repeat, proc.returncode, f"{status} in {elapsed:.1f}s"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="results/formal")
    parser.add_argument("--profile", default="profiles/calculator.json")
    parser.add_argument("--tasks", default="T1,T2,T3,T4")
    parser.add_argument("--conditions", default="agent,oneshot")
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--timeout", type=int, default=1800)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args(argv)

    conditions = [c.strip() for c in args.conditions.split(",") if c.strip()]
    tasks = [t.strip() for t in args.tasks.split(",") if t.strip()]
    for condition in conditions:
        if condition not in CONDITIONS:
            raise SystemExit(f"未知条件: {condition}")
    for task in tasks:
        if task not in TASKS:
            raise SystemExit(f"未知任务: {task}")

    config = snapshot_config(
        args,
        [
            "agent/llm.py", "agent/loop.py", "agent/prompts.py", "agent/tools.py",
            "agent/project.py", "baseline/oneshot.py", "profiles/calculator.json",
            "profiles/calculator_guide.md", "harness/driver.cjs", "harness/run_tests.cjs",
            "harness/coverage.cjs", "harness/validate_tests.cjs",
            "target/REQUIREMENTS.md", "target/calculator/script.js",
            "target/calculator/index.html", "target/calculator/style.css",
            "tasks/t1_expression.json", "tasks/t2_functions.json",
            "tasks/t3_state.json", "tasks/t4_keyboard_layout.json",
        ],
    )
    out_dir = (REPO / args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "experiment_config.json").write_text(
        json.dumps(config, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(config, ensure_ascii=False, indent=2), flush=True)

    jobs = [
        (condition, task, repeat)
        for condition in conditions
        for task in tasks
        for repeat in range(1, args.repeats + 1)
    ]
    print(f"总共 {len(jobs)} 个运行，并发 {args.workers}", flush=True)
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        future_map = {pool.submit(run_one, c, t, r, args): (c, t, r) for c, t, r in jobs}
        for future in concurrent.futures.as_completed(future_map):
            c, t, r = future_map[future]
            try:
                result = future.result()
                print(f"[done] {result[0]} {result[1]} r{result[2]}: {result[4]}", flush=True)
                results.append({"condition": result[0], "task": result[1], "repeat": result[2],
                                "returncode": result[3], "info": result[4]})
            except Exception as error:
                print(f"[error] {c} {t} r{r}: {type(error).__name__}: {error}", flush=True)
                results.append({"condition": c, "task": t, "repeat": r, "error": f"{type(error).__name__}: {error}"})
    (out_dir / "run_index.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    failures = [r for r in results if r.get("returncode", 1) != 0 and "skipped" not in r.get("info", "")]
    print(f"完成：成功 {len(results) - len(failures)}，失败 {len(failures)}", flush=True)
    if failures:
        print(json.dumps(failures, ensure_ascii=False, indent=2), flush=True)
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
