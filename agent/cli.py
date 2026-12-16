"""Command-line entry point for one agent run."""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from .llm import LLMClient, LLMError
from .loop import AgentLoop
from .project import DEFAULT_PROFILE, load_project


def load_task(path: Path) -> dict:
    task = json.loads(path.read_text(encoding="utf-8"))
    for key in ("id", "title", "goal", "scope", "focus"):
        if key not in task:
            raise ValueError(f"任务定义缺少字段: {key}")
    return task


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="运行一次测试 Agent")
    parser.add_argument("--task", required=True, help="任务 JSON 路径")
    parser.add_argument("--out", required=True, help="本次运行的输出目录")
    parser.add_argument("--profile", default=DEFAULT_PROFILE, help="项目 profile JSON 路径")
    parser.add_argument("--max-steps", type=int, default=None)
    parser.add_argument("--max-test-runs", type=int, default=None)
    parser.add_argument("--repeat", type=int, default=0)
    parser.add_argument("--condition", default="agent")
    parser.add_argument("--keep-workspace", action="store_true")
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parent.parent
    task = load_task(Path(args.task))
    try:
        project = load_project(args.profile, repo_root)
    except (OSError, ValueError) as error:
        print(f"项目 profile 加载失败: {error}", file=sys.stderr)
        return 2
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        client = LLMClient()
        loop = AgentLoop(
            client=client,
            repo_root=repo_root,
            task=task,
            run_dir=out_dir,
            max_steps=args.max_steps or int(task.get("max_steps", 14)),
            max_test_runs=args.max_test_runs or int(task.get("max_test_runs", 8)),
            condition=args.condition,
            repeat=args.repeat,
            keep_workspace=args.keep_workspace,
            project=project,
        )
    except LLMError as error:
        print(f"初始化失败: {error}", file=sys.stderr)
        return 2
    trace = loop.run()
    meta = {
        "task_id": task["id"],
        "project": project["id"],
        "status": trace["status"],
        "finish_success": trace["finish_success"],
        "defects": len((trace.get("final_report") or {}).get("defects", [])),
        "llm_calls": trace["llm_call_count"],
        "run_tests": trace["run_tests_count"],
        "review_count": trace.get("review_count", 0),
        "usage": trace["usage"],
        "duration_ms": trace["duration_ms"],
        "out": str(out_dir),
    }
    print(json.dumps(meta, ensure_ascii=False, indent=2))
    return 0 if trace["finish_success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
