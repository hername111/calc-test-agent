"""Score agent and baseline runs against the frozen ground truth.

Outputs (under evaluation/):
  scores.json       machine-readable per-run and aggregate results
  claims_review.csv  every defect claim with automatic mapping and evidence checks
  summary.md        compact tables for the paper
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import statistics
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional

REPO = Path(__file__).resolve().parent.parent
GT_PATH = REPO / "evaluation" / "ground_truth.json"
OVERRIDES_PATH = REPO / "evaluation" / "overrides.json"

# Requirement -> ground-truth unit. BUG-06 spans several error-state clauses.
REQ_TO_UNIT = {
    "R2.2": "ADD-01",
    "R2.4": "ADD-03",
    "R4.1": "BUG-01",
    "R7.1": "BUG-02",
    "R5.1": "BUG-03",
    "R6.1": "BUG-04",
    "R7.2": "ADD-02",
    "R8.2": "BUG-05",
    "R9.2": "BUG-06",
    "R9.3": "BUG-06",
    "R9.4": "BUG-06",
    "R10.1": "BUG-07",
    "R11.1": "BUG-08",
}


def load_overrides(path: Optional[Path] = None) -> Dict[str, Dict[str, Any]]:
    path = path or OVERRIDES_PATH
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    result: Dict[str, Dict[str, Any]] = {}
    for item in data.get("items", data if isinstance(data, list) else []):
        key = f"{item['run']}#{item['index']}"
        result[key] = item
    return result


def average(values: List[float]) -> Optional[float]:
    return sum(values) / len(values) if values else None


def stdev(values: List[float]) -> Optional[float]:
    return statistics.stdev(values) if len(values) >= 2 else None


def main(argv=None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", default="results/formal")
    parser.add_argument("--out", default="evaluation")
    parser.add_argument("--overrides", default=str(OVERRIDES_PATH))
    args = parser.parse_args(argv)
    runs_root = (REPO / args.runs).resolve()
    out_dir = (REPO / args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    gt = json.loads(GT_PATH.read_text(encoding="utf-8"))
    units = {u["id"]: u for u in gt["units"]}
    scope_units: Dict[str, List[str]] = defaultdict(list)
    for unit in gt["units"]:
        for unit_task in unit.get("tasks") or [unit.get("task")]:
            scope_units[unit_task].append(unit["id"])
    overrides = load_overrides(Path(args.overrides))

    run_records: List[Dict[str, Any]] = []
    review_rows: List[Dict[str, Any]] = []
    for condition in ["agent", "oneshot"]:
        cond_root = runs_root / condition
        if not cond_root.exists():
            continue
        for task_dir in sorted(cond_root.iterdir()):
            if not task_dir.is_dir():
                continue
            task = task_dir.name
            for repeat_dir in sorted(task_dir.glob("r*")):
                if not repeat_dir.is_dir() or not (repeat_dir / "trace.json").exists():
                    continue
                repeat = int(repeat_dir.name.lstrip("r"))
                trace = json.loads((repeat_dir / "trace.json").read_text(encoding="utf-8"))
                report = trace.get("final_report") or {}
                last_run = trace.get("last_run") or {}
                cases = last_run.get("cases") or []
                failed_names = {c.get("name") for c in cases if c.get("status") == "failed"}
                all_names = {c.get("name") for c in cases}
                infra_error = last_run.get("infrastructure_error")
                run_key = f"{condition}/{task}/{repeat_dir.name}"

                claims: List[Dict[str, Any]] = []
                for index, defect in enumerate(report.get("defects") or []):
                    requirement_raw = str(defect.get("requirement", "")).strip()
                    # Agent reports use clause ids ("R4.1"); the one-shot baseline
                    # often copies the full clause text, which starts with the id.
                    match = re.search(r"R\d+(?:\.\d+)?", requirement_raw)
                    requirement = match.group(0) if match else requirement_raw
                    auto_unit = REQ_TO_UNIT.get(requirement)
                    if auto_unit is None and requirement == "R9.1":
                        # R9.1 covers several error classes. In our oracle only the
                        # non-integer-factorial domain error is a known violation.
                        text = " ".join(
                            str(defect.get(k, "")) for k in ("title", "steps", "expected", "actual")
                        ).lower()
                        if ("阶乘" in text or "factorial" in text) and (
                            "非整数" in text or "小数" in text or "factorial(1.5" in text
                            or "factorial(2.5" in text or "factorial(2.9" in text
                        ):
                            auto_unit = "ADD-02"
                    evidence = [str(x) for x in (defect.get("evidence") or [])]
                    failed_evidence = [x for x in evidence if x in failed_names]
                    missing_evidence = [x for x in evidence if x not in all_names]
                    passing_evidence = [x for x in evidence if x in all_names and x not in failed_names]
                    evidence_ok = bool(failed_evidence)
                    key = f"{run_key}#{index}"
                    override = overrides.get(key, {})
                    unit_id = override.get("map_to", auto_unit)
                    verdict = override.get("verdict")
                    if verdict is None:
                        if unit_id:
                            verdict = "true" if evidence_ok else "unsupported"
                        else:
                            verdict = "needs_review"
                    # Extra true defects can be explicitly marked with map_to="EXTRA".
                    claim = {
                        "index": index,
                        "run": run_key,
                        "task": task,
                        "condition": condition,
                        "repeat": repeat,
                        "title": defect.get("title", ""),
                        "requirement": requirement,
                        "auto_unit": auto_unit,
                        "unit": unit_id,
                        "verdict": verdict,
                        "evidence_ok": evidence_ok,
                        "failed_evidence": failed_evidence,
                        "missing_evidence": missing_evidence,
                        "passing_evidence": passing_evidence,
                        "note": override.get("note", ""),
                        "steps": defect.get("steps", ""),
                        "expected": defect.get("expected", ""),
                        "actual": defect.get("actual", ""),
                    }
                    claims.append(claim)
                    review_rows.append(
                        {
                            "run": run_key,
                            "index": index,
                            "requirement": requirement,
                            "auto_unit": auto_unit or "",
                            "mapped_unit": unit_id or "",
                            "verdict": verdict,
                            "evidence_ok": evidence_ok,
                            "title": claim["title"],
                            "failed_evidence": " ; ".join(failed_evidence),
                            "note": claim["note"],
                        }
                    )

                # A unit is detected only when at least one true, evidence-backed
                # claim maps to it. Duplicates do not inflate recall.
                detected = sorted(
                    {
                        c["unit"]
                        for c in claims
                        if c["unit"] in units and c["verdict"] == "true" and c["evidence_ok"]
                    }
                )
                task_units = scope_units.get(task, [])
                recall_den = len(task_units)
                recall = (len(set(detected) & set(task_units)) / recall_den) if recall_den else None
                true_claims = [c for c in claims if c["verdict"] in ("true", "true_extra")]
                false_claims = [c for c in claims if c["verdict"] == "false"]
                needs_review = [c for c in claims if c["verdict"] == "needs_review"]
                unsupported = [c for c in claims if c["verdict"] == "unsupported"]
                usage = trace.get("usage") or {}
                tool_history = trace.get("tool_history") or []
                infra_error_events = sum(
                    1 for h in tool_history
                    if h.get("tool") == "run_tests" and "基础设施错误" in str(h.get("result", ""))
                )
                syntax_error_events = sum(
                    1 for h in tool_history
                    if h.get("tool") == "write_tests" and "语法检查未通过" in str(h.get("result", ""))
                )
                finish_rejections = sum(
                    1 for h in tool_history
                    if h.get("tool") == "finish" and "finish 被拒绝" in str(h.get("result", ""))
                )
                contract_error_events = sum(
                    1 for h in tool_history
                    if h.get("tool") == "write_tests" and "契约检查未通过" in str(h.get("result", ""))
                )
                llm_call_list = trace.get("llm_calls") or []
                reviewer_calls = sum(1 for c in llm_call_list if c.get("role") == "reviewer")
                reviews = trace.get("reviews") or []
                review_gaps_reported = sum(len(r.get("gaps") or []) for r in reviews)
                last_review_gaps = len(reviews[-1].get("gaps") or []) if reviews else 0
                run_records.append(
                    {
                        "condition": condition,
                        "task": task,
                        "repeat": repeat,
                        "run": run_key,
                        "status": trace.get("status"),
                        "finish_success": trace.get("finish_success"),
                        "infra_error": infra_error,
                        "scope_units": task_units,
                        "detected_units": [u for u in detected if u in task_units],
                        "recall": recall,
                        "claims_total": len(claims),
                        "claims_true": len(true_claims),
                        "claims_false": len(false_claims),
                        "claims_unsupported": len(unsupported),
                        "claims_needs_review": len(needs_review),
                        "evidence_supported_claims": sum(1 for c in claims if c["evidence_ok"]),
                        "test_total": (last_run.get("summary") or {}).get("total"),
                        "test_passed": (last_run.get("summary") or {}).get("passed"),
                        "test_failed": (last_run.get("summary") or {}).get("failed"),
                        "llm_calls": trace.get("llm_call_count"),
                        "reviewer_calls": reviewer_calls,
                        "main_llm_calls": max(0, int(trace.get("llm_call_count") or 0) - reviewer_calls),
                        "reviews": len(reviews),
                        "review_gaps_reported": review_gaps_reported,
                        "last_review_gaps": last_review_gaps,
                        "run_tests": trace.get("run_tests_count"),
                        "infra_error_events": infra_error_events,
                        "syntax_error_events": syntax_error_events,
                        "contract_error_events": contract_error_events,
                        "finish_rejections": finish_rejections,
                        "finalization_attempts": trace.get("finalization_attempts", 0),
                        "prompt_tokens": usage.get("prompt_tokens", 0),
                        "completion_tokens": usage.get("completion_tokens", 0),
                        "total_tokens": usage.get("total_tokens", 0),
                        "duration_ms": trace.get("duration_ms"),
                        "claims": claims,
                    }
                )

    # ---------- aggregate ----------
    def summarize(records: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not records:
            return {}
        recalls = [r["recall"] for r in records if r["recall"] is not None]
        claims_total = sum(r["claims_total"] for r in records)
        true_claims = sum(r["claims_true"] for r in records)
        false_claims = sum(r["claims_false"] for r in records)
        unsupported = sum(r["claims_unsupported"] for r in records)
        needs_review = sum(r["claims_needs_review"] for r in records)
        supported = sum(r["evidence_supported_claims"] for r in records)
        return {
            "n_runs": len(records),
            "n_finished": sum(1 for r in records if r["finish_success"]),
            "n_infra_error": sum(1 for r in records if r["infra_error"]),
            "recall_mean": average(recalls),
            "recall_sd": stdev(recalls),
            "recall_min": min(recalls) if recalls else None,
            "recall_max": max(recalls) if recalls else None,
            "claims_total": claims_total,
            "claims_true": true_claims,
            "claims_false": false_claims,
            "claims_unsupported": unsupported,
            "claims_needs_review": needs_review,
            "claims_evidence_supported": supported,
            "claim_precision": (true_claims / (true_claims + false_claims)) if (true_claims + false_claims) else None,
            "evidence_support_rate": (supported / claims_total) if claims_total else None,
            "validated_true_rate": (
                sum(1 for r in records for c in r["claims"] if c["verdict"] == "true" and c["evidence_ok"]) / claims_total
                if claims_total else None
            ),
            "mean_test_total": average([r["test_total"] or 0 for r in records]),
            "mean_tokens": average([r["total_tokens"] for r in records]),
            "mean_prompt_tokens": average([r["prompt_tokens"] for r in records]),
            "mean_completion_tokens": average([r["completion_tokens"] for r in records]),
            "mean_llm_calls": average([r["llm_calls"] or 0 for r in records]),
            "mean_run_tests": average([r["run_tests"] or 0 for r in records]),
            "total_infra_error_events": sum(r["infra_error_events"] for r in records),
            "total_syntax_error_events": sum(r["syntax_error_events"] for r in records),
            "total_contract_error_events": sum(r["contract_error_events"] for r in records),
            "total_finish_rejections": sum(r["finish_rejections"] for r in records),
            "total_reviews": sum(r["reviews"] for r in records),
            "total_review_gaps_reported": sum(r["review_gaps_reported"] for r in records),
            "mean_reviewer_calls": average([r["reviewer_calls"] for r in records]),
            "mean_finalization_attempts": average([r["finalization_attempts"] for r in records]),
            "mean_duration_ms": average([r["duration_ms"] or 0 for r in records]),
            "total_tokens": sum(r["total_tokens"] for r in records),
            "total_duration_ms": sum(r["duration_ms"] or 0 for r in records),
        }

    summary: Dict[str, Any] = {}
    for condition in ["agent", "oneshot"]:
        records = [r for r in run_records if r["condition"] == condition]
        by_task = {
            task: summarize([r for r in records if r["task"] == task])
            for task in sorted({r["task"] for r in records})
        }
        summary[condition] = {"overall": summarize(records), "by_task": by_task}

    # paired per-task means for the paper
    paired = []
    for task in ["T1", "T2", "T3", "T4"]:
        row = {"task": task}
        for condition in ["agent", "oneshot"]:
            recs = [r for r in run_records if r["condition"] == condition and r["task"] == task]
            row[condition] = summarize(recs)
        paired.append(row)

    output = {
        "schema": "calc-test-agent/scores/v1",
        "frozen_ground_truth": gt["version"],
        "runs": run_records,
        "summary": summary,
        "paired": paired,
        "scope_units": {k: v for k, v in scope_units.items()},
    }
    (out_dir / "scores.json").write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")

    review_fields = [
        "run", "index", "requirement", "auto_unit", "mapped_unit", "verdict",
        "evidence_ok", "title", "failed_evidence", "note",
    ]
    with (out_dir / "claims_review.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=review_fields)
        writer.writeheader()
        for row in review_rows:
            writer.writerow(row)

    lines = []
    lines.append("# 自动评分摘要\n")
    lines.append("> 未人工覆盖的 `needs_review` 报告必须在 `evaluation/overrides.json` 中裁决后才可引用。\n")
    for condition in ["agent", "oneshot"]:
        lines.append(f"\n## {condition}\n")
        overall = summary[condition]["overall"]
        if not overall:
            continue
        lines.append(
            f"- 运行数 {overall['n_runs']}，完成 {overall['n_finished']}，基础设施错误 {overall['n_infra_error']}\n"
            f"- 召回率 mean={overall['recall_mean']:.3f} sd={overall['recall_sd'] if overall['recall_sd'] is not None else float('nan'):.3f} "
            f"range=[{overall['recall_min']:.3f}, {overall['recall_max']:.3f}]\n"
            f"- 报告 {overall['claims_total']} 条：真实 {overall['claims_true']}，虚假 {overall['claims_false']}，"
            f"无失败证据 {overall['claims_unsupported']}，待复核 {overall['claims_needs_review']}\n"
            f"- 报告准确率 {overall['claim_precision']}，证据支持率 {overall['evidence_support_rate']}\n"
            f"- 平均 tokens {overall['mean_tokens']:.0f}，平均调用 {overall['mean_llm_calls']:.2f}，"
            f"平均耗时 {overall['mean_duration_ms']/1000:.1f}s\n"
        )
        lines.append("| task | n | recall mean | sd | claims | true | false | unsupported | tokens | calls |\n")
        lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n")
        for task, s in summary[condition]["by_task"].items():
            lines.append(
                f"| {task} | {s['n_runs']} | {s['recall_mean']:.3f} | "
                f"{s['recall_sd'] if s['recall_sd'] is not None else float('nan'):.3f} | "
                f"{s['claims_total']} | {s['claims_true']} | {s['claims_false']} | {s['claims_unsupported']} | "
                f"{s['mean_tokens']:.0f} | {s['mean_llm_calls']:.2f} |\n"
            )
    (out_dir / "summary.md").write_text("".join(lines), encoding="utf-8")
    print("".join(lines))
    print(f"待人工复核报告: {sum(1 for row in review_rows if row['verdict'] == 'needs_review')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
