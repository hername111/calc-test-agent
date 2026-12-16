"""Draw the cross-project cases/coverage bars from evaluation/generality/summary.json."""
from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

REPO = Path(__file__).resolve().parent.parent
SUMMARY = REPO / "evaluation" / "generality" / "summary.json"
FIG_DIR = Path(os.environ.get("REPORT_FIG_DIR", str(REPO.parent / "report" / "figs"))).resolve()
plt.rcParams.update({"font.family": "SimSun", "font.size": 9, "axes.unicode_minus": False,
                     "pdf.fonttype": 42, "ps.fonttype": 42})


def main() -> int:
    data = json.loads(SUMMARY.read_text(encoding="utf-8"))
    labels = [f"科学计算器\n（{data['main']['runs']} 次）"]
    cases = [data["main"]["cases"] / data["main"]["runs"]]
    coverage = [data["main"]["coverage_mean"]]
    for item in data["extras"]:
        labels.append(item["project"])
        cases.append(item["cases"])
        coverage.append(item["coverage"])
    colors = ["#2f5d8a", "#c98b5b", "#6a9f6a", "#8e6c9c"]
    x = np.arange(len(labels))
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.8, 2.55))
    bars = ax1.bar(x, cases, color=colors, edgecolor="white", linewidth=0.6)
    for bar, value in zip(bars, cases):
        ax1.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.7, f"{value:.1f}",
                 ha="center", fontsize=7.5)
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels, fontsize=7.3)
    ax1.set_ylabel("用例数 / 次运行")
    ax1.set_title("(a) 测试用例规模", fontsize=9)
    ax1.set_ylim(0, max(cases) * 1.25)
    ax1.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    ax1.set_axisbelow(True)

    bars = ax2.bar(x, coverage, color=colors, edgecolor="white", linewidth=0.6)
    for bar, value in zip(bars, coverage):
        ax2.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 1.2, f"{value:.1f}%",
                 ha="center", fontsize=7.5)
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, fontsize=7.3)
    ax2.set_ylabel("语句行覆盖率（%）")
    ax2.set_title("(b) 语句行覆盖率", fontsize=9)
    ax2.set_ylim(0, 110)
    ax2.grid(axis="y", linestyle=":", linewidth=0.5, alpha=0.5)
    ax2.set_axisbelow(True)
    fig.tight_layout()
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    fig.savefig(FIG_DIR / "multiproject_v2.pdf", bbox_inches="tight")
    plt.close(fig)
    print("wrote", FIG_DIR / "multiproject_v2.pdf")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
