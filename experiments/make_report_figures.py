"""Generate the comparison charts used in the v2 report.

The script reads the frozen v1 scores, the v2 scores and the post-hoc coverage
measurements; it never re-runs the model.
"""
from __future__ import annotations

import json
import os
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

REPO = Path(__file__).resolve().parent.parent
# The course report lives next to the code repository; override with
# REPORT_FIG_DIR when generating figures from a standalone checkout.
FIG_DIR = Path(
    os.environ.get("REPORT_FIG_DIR", str(REPO.parent / "report" / "figs"))
).resolve()
TASKS = ["T1", "T2", "T3", "T4"]
CONDITIONS = [
    ("baseline", "单轮基线", "#b0b0b0"),
    ("v1", "Agent v1", "#8fb8de"),
    ("v2", "Agent v2", "#2f5d8a"),
]
plt.rcParams.update(
    {
        "font.family": "SimSun",
        "font.size": 9,
        "axes.unicode_minus": False,
        "pdf.fonttype": 42,
        "ps.fonttype": 42,
    }
)


def load_scores() -> Dict[str, Any]:
    v1 = json.loads((REPO / "evaluation" / "scores.json").read_text(encoding="utf-8"))
    v2 = json.loads((REPO / "evaluation" / "v2" / "scores.json").read_text(encoding="utf-8"))
    return {
        "baseline": v1["summary"]["oneshot"],
        "v1": v1["summary"]["agent"],
        "v2": v2["summary"]["agent"],
    }


def load_coverage() -> Dict[str, Dict[str, Any]]:
    combined: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for path, kind in (
        (REPO / "evaluation" / "coverage_v1.json", "v1"),
        (REPO / "evaluation" / "coverage_v2.json", "v2"),
    ):
        if not path.exists():
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        for run in data.get("runs", []):
            if run.get("error"):
                continue
            stem = run["condition"]
            key = "baseline" if stem == "oneshot" else "v1" if kind == "v1" else "v2"
            covs = [f for f in ((run.get("coverage") or {}).get("files") or [])]
            if covs:
                combined[key].append(
                    {
                        "task": run["task"],
                        "percent": float(covs[0].get("percent") or 0.0),
                    }
                )
    return combined


def mean_sd(values: List[float]):
    if not values:
        return 0.0, 0.0
    arr = np.asarray(values, dtype=float)
    return float(arr.mean()), float(arr.std(ddof=1)) if len(arr) > 1 else 0.0


def recall_figure(scores: Dict[str, Any]) -> None:
    fig, ax = plt.subplots(figsize=(6.3, 2.65))
    width = 0.25
    x = np.arange(len(TASKS))
    for i, (key, label, color) in enumerate(CONDITIONS):
        means = [scores[key]["by_task"][t]["recall_mean"] for t in TASKS]
        sds = [scores[key]["by_task"][t]["recall_sd"] or 0.0 for t in TASKS]
        bars = ax.bar(
            x + (i - 1) * width,
            means,
            width,
            yerr=sds,
            capsize=2.2,
            color=color,
            edgecolor="white",
            linewidth=0.6,
            label=label,
        )
        for bar, mean in zip(bars, means):
            ax.text(bar.get_x() + bar.get_width() / 2, mean + 0.018, f"{mean:.3f}",
                    ha="center", va="bottom", fontsize=7.4, zorder=6,
                    bbox=dict(facecolor="white", edgecolor="none", pad=0.6, alpha=0.88))
    ax.set_xticks(x)
    ax.set_xticklabels(["T1", "T2", "T3", "T4"])
    ax.set_xlabel("任务")
    ax.set_ylabel("任务级缺陷召回率")
    ax.set_ylim(0.5, 1.08)
    ax.set_yticks([0.6, 0.7, 0.8, 0.9, 1.0])
    ax.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.6)
    ax.set_axisbelow(True)
    ax.legend(ncol=3, loc="upper center", frameon=False, bbox_to_anchor=(0.5, 1.16), fontsize=8)
    fig.tight_layout()
    fig.savefig(FIG_DIR / "recall_v2.pdf", bbox_inches="tight")
    plt.close(fig)


def coverage_quality_figure(scores: Dict[str, Any], coverage: Dict[str, List[Dict[str, Any]]]) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.9, 2.75), gridspec_kw={"width_ratios": [1.45, 1.0]})
    width = 0.25
    x = np.arange(len(TASKS))
    for i, (key, label, color) in enumerate(CONDITIONS):
        means = []
        sds = []
        for task in TASKS:
            vals = [r["percent"] for r in coverage.get(key, []) if r["task"] == task]
            mean, sd = mean_sd(vals)
            means.append(mean)
            sds.append(sd)
        ax1.bar(
            x + (i - 1) * width,
            means,
            width,
            yerr=sds,
            capsize=2.0,
            color=color,
            edgecolor="white",
            linewidth=0.5,
            label=label,
        )
    ax1.set_xticks(x)
    ax1.set_xticklabels(TASKS)
    ax1.set_ylabel("语句行覆盖率（%）")
    ax1.set_ylim(0, 100)
    ax1.set_title("(a) 最终测试的语句行覆盖率", fontsize=9)
    ax1.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.6)
    ax1.set_axisbelow(True)

    true_counts = [scores[key]["overall"]["claims_true"] for key, _, _ in CONDITIONS]
    false_counts = [scores[key]["overall"]["claims_false"] for key, _, _ in CONDITIONS]
    labels = [label for _, label, _ in CONDITIONS]
    colors = [color for _, _, color in CONDITIONS]
    ax2.bar(labels, true_counts, color=colors, edgecolor="white", linewidth=0.5)
    ax2.bar(labels, false_counts, bottom=true_counts, color="#c0504d", edgecolor="white", linewidth=0.5)
    for i, (t, f) in enumerate(zip(true_counts, false_counts)):
        ax2.text(i, t + f + 1.0, f"真 {t} / 假 {f}", ha="center", va="bottom", fontsize=7.5)
    ax2.set_ylabel("报告条目数")
    ax2.set_title("(b) 逐条复核后的报告条目", fontsize=9)
    ax2.tick_params(axis="x", labelsize=7.6)
    ax2.set_ylim(0, max(true_counts) * 1.25)
    ax2.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.6)
    ax2.set_axisbelow(True)
    fig.tight_layout()
    fig.savefig(FIG_DIR / "coverage_quality_v2.pdf", bbox_inches="tight")
    plt.close(fig)


def cost_figure(scores: Dict[str, Any]) -> None:
    fig, axes = plt.subplots(1, 3, figsize=(6.9, 2.55))
    labels = [label for _, label, _ in CONDITIONS]
    colors = [color for _, _, color in CONDITIONS]
    prompt = [scores[key]["overall"]["mean_prompt_tokens"] / 1000.0 for key, _, _ in CONDITIONS]
    completion = [scores[key]["overall"]["mean_completion_tokens"] / 1000.0 for key, _, _ in CONDITIONS]
    x = np.arange(3)
    axes[0].bar(x, prompt, color=colors, edgecolor="white", linewidth=0.5, label="prompt")
    axes[0].bar(x, completion, bottom=prompt, color=[c + "80" for c in colors], edgecolor="white", linewidth=0.5, label="completion")
    for i, (p, c) in enumerate(zip(prompt, completion)):
        axes[0].text(i, p + c + 8, f"{p + c:.0f}k", ha="center", va="bottom", fontsize=7.5)
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(labels, fontsize=7.6)
    axes[0].set_ylabel("平均 tokens / 次运行（千）")
    axes[0].set_title("(a) token 成本", fontsize=9)
    axes[0].grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    axes[0].set_axisbelow(True)

    calls = [scores[key]["overall"]["mean_llm_calls"] for key, _, _ in CONDITIONS]
    runs = [scores[key]["overall"]["mean_run_tests"] for key, _, _ in CONDITIONS]
    axes[1].bar(x - 0.18, calls, 0.34, color=colors, edgecolor="white", linewidth=0.5,
                label="LLM 调用（柱色对应条件）")
    axes[1].bar(x + 0.18, runs, 0.34, color="#ffffff", edgecolor="#555555", linewidth=0.6,
                hatch="//", label="测试执行")
    for i, (a, b) in enumerate(zip(calls, runs)):
        axes[1].text(i - 0.18, a + 0.2, f"{a:.1f}", ha="center", fontsize=7.2)
        axes[1].text(i + 0.18, b + 0.2, f"{b:.1f}", ha="center", fontsize=7.2)
    axes[1].set_xticks(x)
    axes[1].set_xticklabels(labels, fontsize=7.6)
    axes[1].set_ylabel("次数 / 次运行")
    axes[1].set_title("(b) 模型调用与测试执行", fontsize=9)
    axes[1].set_ylim(0, max(calls) * 1.55)
    axes[1].legend(frameon=False, fontsize=6.8, loc="upper left", ncol=1)
    axes[1].grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    axes[1].set_axisbelow(True)

    secs = [scores[key]["overall"]["mean_duration_ms"] / 1000.0 for key, _, _ in CONDITIONS]
    axes[2].bar(x, secs, color=colors, edgecolor="white", linewidth=0.5)
    for i, s in enumerate(secs):
        axes[2].text(i, s + 5, f"{s:.0f}s", ha="center", fontsize=7.5)
    axes[2].set_xticks(x)
    axes[2].set_xticklabels(labels, fontsize=7.6)
    axes[2].set_ylabel("平均墙钟时间（秒）")
    axes[2].set_title("(c) 运行耗时", fontsize=9)
    axes[2].set_ylim(0, max(secs) * 1.25)
    axes[2].grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    axes[2].set_axisbelow(True)
    fig.tight_layout()
    fig.savefig(FIG_DIR / "cost_v2.pdf", bbox_inches="tight")
    plt.close(fig)


def case_figure(scores: Dict[str, Any]) -> None:
    # (a) T3 r1's three executions: test count and coverage move after review.
    run_dir = REPO / "results" / "formal_v2" / "agent" / "T3" / "r1"
    traces = json.loads((run_dir / "trace.json").read_text(encoding="utf-8"))
    artifacts = sorted((run_dir / "artifacts").glob("run_*.json"),
                       key=lambda p: int(p.stem.split("_")[1]))
    counts = []
    covs = []
    for path in artifacts:
        data = json.loads(path.read_text(encoding="utf-8"))
        counts.append(int(data["summary"]["total"]))
        covs.append(float((data.get("coverage") or {}).get("files", [{}])[0].get("percent") or 0.0))

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.9, 2.65), gridspec_kw={"width_ratios": [1.0, 1.0]})
    xs = np.arange(len(artifacts))
    ax1.bar(xs, counts, 0.55, color="#8fb8de", edgecolor="white", linewidth=0.6, label="用例数")
    for i, c in enumerate(counts):
        ax1.text(i, c + 0.7, str(c), ha="center", fontsize=7.5)
    ax1.set_xticks(xs)
    ax1.set_xticklabels([f"run{i + 1}" for i in range(len(artifacts))])
    ax1.set_ylabel("用例数")
    ax1.set_ylim(0, max(counts) * 1.22)
    ax1.set_title("(a) T3 r1：评审后扩测", fontsize=9)
    ax1.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    ax1.set_axisbelow(True)
    ax1b = ax1.twinx()
    ax1b.plot(xs, covs, color="#c0504d", marker="o", linewidth=1.4, markersize=4, label="行覆盖率")
    for i, c in enumerate(covs):
        ax1b.text(i, c + 1.2, f"{c:.1f}%", color="#c0504d", ha="center", fontsize=7.2)
    ax1b.set_ylabel("语句行覆盖率（%）", color="#c0504d")
    ax1b.set_ylim(60, 90)
    ax1b.tick_params(axis="y", colors="#c0504d")
    # Review-gap annotations from the trace.
    for idx, review in enumerate([r for r in traces.get("reviews", []) if not r.get("auto")], start=1):
        # Review 1 occurs after run 1; review 2 after run 2. Put the text off the bars.
        xpos = min(idx - 1, len(artifacts) - 1)
        ax1.text(xpos, max(counts) * 1.09, f"评审{idx}: {len(review.get('gaps') or [])} gap",
                 ha="center", fontsize=6.6, color="#555555")

    # (b) T3 per-repeat recall for the three conditions.
    v1 = json.loads((REPO / "evaluation" / "scores.json").read_text(encoding="utf-8"))
    v2 = json.loads((REPO / "evaluation" / "v2" / "scores.json").read_text(encoding="utf-8"))
    run_sets = {
        "单轮基线": [r for r in v1["runs"] if r["condition"] == "oneshot" and r["task"] == "T3"],
        "Agent v1": [r for r in v1["runs"] if r["condition"] == "agent" and r["task"] == "T3"],
        "Agent v2": [r for r in v2["runs"] if r["condition"] == "agent" and r["task"] == "T3"],
    }
    width = 0.25
    x = np.arange(3)
    for i, (_, label, color) in enumerate(CONDITIONS):
        key = label
        vals = [next(r["recall"] for r in run_sets[key] if r["repeat"] == rep) for rep in (1, 2, 3)]
        ax2.bar(x + (i - 1) * width, vals, width, color=color, edgecolor="white", linewidth=0.6, label=key)
        for j, val in enumerate(vals):
            ax2.text(x[j] + (i - 1) * width, val + 0.025, f"{val:.2f}", ha="center", fontsize=6.4)
    ax2.set_xticks(x)
    ax2.set_xticklabels(["r1", "r2", "r3"])
    ax2.set_ylim(0, 1.16)
    ax2.set_ylabel("任务级召回率")
    ax2.set_title("(b) T3 三次重复的召回", fontsize=9)
    ax2.legend(ncol=3, loc="upper center", frameon=False, bbox_to_anchor=(0.5, -0.2), fontsize=6.2)
    ax2.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    ax2.set_axisbelow(True)
    fig.tight_layout()
    fig.savefig(FIG_DIR / "case_v2.pdf", bbox_inches="tight")
    plt.close(fig)


def main() -> int:
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    scores = load_scores()
    coverage = load_coverage()
    recall_figure(scores)
    coverage_quality_figure(scores, coverage)
    cost_figure(scores)
    case_figure(scores)
    print("wrote recall_v2.pdf, coverage_quality_v2.pdf, cost_v2.pdf, case_v2.pdf")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
