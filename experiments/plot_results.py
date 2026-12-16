"""Plot per-task defect recall from evaluation/scores.json.

Usage:
  python -m experiments.plot_results --out ../report/figs/recall.pdf
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

REPO = Path(__file__).resolve().parent.parent
TASKS = [
    ("T1", "T1\n表达式"),
    ("T2", "T2\n函数与参数"),
    ("T3", "T3\n状态与错误"),
    ("T4", "T4\n键盘与布局"),
]
COLORS = {"agent": "#2f5d8a", "oneshot": "#b7bec8"}
LABELS = {"agent": "CalcTestAgent", "oneshot": "单轮基线"}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scores", default="evaluation/scores.json")
    parser.add_argument("--out", default="figures/recall.pdf")
    args = parser.parse_args(argv)
    data = json.loads((REPO / args.scores).read_text(encoding="utf-8"))
    out_path = (REPO / args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    plt.rcParams.update(
        {
            "font.family": "SimSun",
            "axes.unicode_minus": False,
            "font.size": 9,
            "pdf.fonttype": 42,
            "ps.fonttype": 42,
        }
    )
    fig, ax = plt.subplots(figsize=(6.2, 2.7))
    x = np.arange(len(TASKS))
    width = 0.34
    for offset, condition in [(-width / 2, "agent"), (width / 2, "oneshot")]:
        means, errors = [], []
        for task, _ in TASKS:
            stats = data["summary"][condition]["by_task"].get(task, {})
            means.append(float(stats.get("recall_mean") or 0.0))
            errors.append(float(stats.get("recall_sd") or 0.0))
        bars = ax.bar(
            x + offset,
            means,
            width,
            yerr=errors,
            capsize=2.5,
            color=COLORS[condition],
            edgecolor="#333333",
            linewidth=0.6,
            hatch="///" if condition == "oneshot" else None,
            label=LABELS[condition],
            zorder=3,
        )
        for i, (bar, value) in enumerate(zip(bars, means)):
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                min(1.035, value + (errors[i] if errors[i] else 0.0) + 0.025),
                f"{value:.2f}",
                ha="center",
                va="bottom",
                fontsize=7.5,
            )
    ax.set_xticks(x)
    ax.set_xticklabels([label for _, label in TASKS])
    ax.set_ylim(0, 1.12)
    ax.set_yticks([0, 0.25, 0.5, 0.75, 1.0])
    ax.set_ylabel("缺陷召回率（均值 ± 标准差）")
    ax.grid(axis="y", linestyle=":", linewidth=0.5, color="#bbbbbb", zorder=0)
    ax.set_axisbelow(True)
    for spine in ["top", "right"]:
        ax.spines[spine].set_visible(False)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.16), ncol=2, frameon=False)
    fig.tight_layout()
    fig.savefig(out_path, bbox_inches="tight")
    print(f"wrote {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
