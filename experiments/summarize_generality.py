"""Summarize the main v2 experiment and the three cross-project challenge runs.

Reads only saved traces/scores; no model is called. The output is the single
machine-readable source for the report's multi-project table/chart.
"""
from __future__ import annotations

import json
import statistics
from pathlib import Path
from typing import Any, Dict, List

REPO = Path(__file__).resolve().parent.parent
V2_SCORES = REPO / "evaluation" / "v2" / "scores.json"
COVERAGE_V2 = REPO / "evaluation" / "coverage_v2.json"
GT = REPO / "evaluation" / "generality_ground_truth.json"
VERDICTS = REPO / "evaluation" / "generality" / "verdicts.json"
OUT_JSON = REPO / "evaluation" / "generality" / "summary.json"
OUT_MD = REPO / "evaluation" / "generality" / "summary.md"


def percent(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> int:
    scores = json.loads(V2_SCORES.read_text(encoding="utf-8"))
    coverage = json.loads(COVERAGE_V2.read_text(encoding="utf-8"))
    ground = json.loads(GT.read_text(encoding="utf-8"))
    verdicts = json.loads(VERDICTS.read_text(encoding="utf-8"))["projects"]

    v2_runs = [r for r in scores["runs"] if r["condition"] == "agent"]
    main_cov = [float(r["coverage"]["files"][0]["percent"]) for r in coverage["runs"] if r["condition"] == "agent"]
    main = {
        "project": "科学计算器",
        "runs": len(v2_runs),
        "cases": sum(int(r["test_total"]) for r in v2_runs),
        "claims": sum(int(r["claims_total"]) for r in v2_runs),
        "claims_true": sum(int(r["claims_true"]) for r in v2_runs),
        "evidence_supported": sum(int(r["evidence_supported_claims"]) for r in v2_runs),
        "coverage_mean": round(statistics.mean(main_cov), 2),
        "tokens": sum(int(r["total_tokens"]) for r in v2_runs),
        "llm_calls": sum(int(r["llm_calls"]) for r in v2_runs),
        "reviews": sum(int(r["reviews"]) for r in v2_runs),
        "review_gaps": sum(int(r["review_gaps_reported"]) for r in v2_runs),
        "duration_ms": sum(int(r["duration_ms"]) for r in v2_runs),
    }

    extras: List[Dict[str, Any]] = []
    for project in ground["projects"]:
        trace = json.loads((REPO / "results" / project["dir"] / "trace.json").read_text(encoding="utf-8"))
        report = trace.get("final_report") or {}
        last = trace.get("last_run") or {}
        cases = last.get("cases") or []
        failed = {c.get("name") for c in cases if c.get("status") == "failed"}
        claims = report.get("defects") or []
        evidence_ok_claims = 0
        found = set()
        for claim in claims:
            evidence = [str(x) for x in (claim.get("evidence") or [])]
            ok = any(x in failed for x in evidence)
            if ok:
                evidence_ok_claims += 1
                if claim.get("requirement") in project["known_requirements"]:
                    found.add(claim.get("requirement"))
        cov = (last.get("coverage") or {}).get("files") or [{}]
        manual = verdicts.get(project["task_id"], {})
        extras.append(
            {
                "task_id": project["task_id"],
                "project": project["project"],
                "cases": int(last.get("summary", {}).get("total") or 0),
                "coverage": float(cov[0].get("percent") or 0.0),
                "claims": len(claims),
                "claims_true": int(manual.get("claims_true", 0)),
                "evidence_supported": evidence_ok_claims,
                "known_total": int(project["known_count"]),
                "known_found": len(found),
                "known_found_requirements": sorted(found),
                "tokens": int((trace.get("usage") or {}).get("total_tokens") or 0),
                "llm_calls": int(trace.get("llm_call_count") or 0),
                "reviews": int(trace.get("review_count") or 0),
                "duration_ms": int(trace.get("duration_ms") or 0),
            }
        )

    extra_totals = {
        "projects": len(extras),
        "runs": len(extras),
        "cases": sum(e["cases"] for e in extras),
        "claims": sum(e["claims"] for e in extras),
        "claims_true": sum(e["claims_true"] for e in extras),
        "evidence_supported": sum(e["evidence_supported"] for e in extras),
        "known_total": sum(e["known_total"] for e in extras),
        "known_found": sum(e["known_found"] for e in extras),
        "tokens": sum(e["tokens"] for e in extras),
        "llm_calls": sum(e["llm_calls"] for e in extras),
        "reviews": sum(e["reviews"] for e in extras),
    }
    totals = {
        "projects": 1 + extra_totals["projects"],
        "runs": main["runs"] + extra_totals["runs"],
        "cases": main["cases"] + extra_totals["cases"],
        "claims": main["claims"] + extra_totals["claims"],
        "claims_true": main["claims_true"] + extra_totals["claims_true"],
        "evidence_supported": main["evidence_supported"] + extra_totals["evidence_supported"],
        "tokens": main["tokens"] + extra_totals["tokens"],
        "llm_calls": main["llm_calls"] + extra_totals["llm_calls"],
        "reviews": main["reviews"] + extra_totals["reviews"],
    }
    summary = {
        "schema": "calc-test-agent/generality-summary/v1",
        "main": main,
        "extras": extras,
        "extra_totals": extra_totals,
        "totals": totals,
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    percent(OUT_JSON, summary)

    lines = [
        "# 跨项目与主实验汇总",
        "",
        "| 项目（任务） | 运行 | 用例 | 覆盖率 | 主张（真） | 证据 | tokens | 调用 | 评审 |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
        f"| {main['project']}（T1–T4） | {main['runs']} | {main['cases']} | {main['coverage_mean']:.1f}% | {main['claims']}（{main['claims_true']}） | {main['evidence_supported']} | {main['tokens']:,} | {main['llm_calls']} | {main['reviews']} |",
    ]
    for item in extras:
        lines.append(
            f"| {item['project']}（{item['task_id']}） | {1} | {item['cases']} | {item['coverage']:.1f}% | "
            f"{item['claims']}（{item['claims_true']}） | {item['evidence_supported']} | {item['tokens']:,} | "
            f"{item['llm_calls']} | {item['reviews']} |"
        )
    lines += [
        "",
        f"总计：{totals['projects']} 个项目、{totals['runs']} 次运行、{totals['cases']} 个用例、"
        f"{totals['claims']} 条主张（{totals['claims_true']} 条复核为真，{totals['evidence_supported']} 条有失败证据）、"
        f"{totals['tokens']:,} tokens、{totals['llm_calls']} 次 LLM 调用、{totals['reviews']} 次评审。",
        "",
        f"额外三个项目已知/预置缺陷 {extra_totals['known_found']}/{extra_totals['known_total']} 被发现；"
        "三个项目各只运行 1 次，无基线对照。",
        "",
    ]
    OUT_MD.write_text("\n".join(lines), encoding="utf-8")
    print(json.dumps(totals, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
