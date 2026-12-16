"""Project profiles: the adapter between a target project and the agent."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

REQUIRED_FIELDS = [
    "id", "name", "target_dir", "requirements", "test_guide",
    "app_html", "driver", "coverage_files", "max_cases", "case_timeout_ms",
]


def load_project(profile_path: str | Path, repo_root: Path) -> Dict[str, Any]:
    """Load a profile and return both repo-relative and workspace-relative paths.

    Paths in the JSON:
      - target_dir, test_guide, driver are relative to the repository root;
      - requirements, app_html, coverage_files are relative to the copied target
        workspace, i.e. they exist inside target_dir.
    """
    path = Path(profile_path)
    if not path.is_absolute():
        path = repo_root / path
    data = json.loads(path.read_text(encoding="utf-8"))
    missing = [key for key in REQUIRED_FIELDS if key not in data]
    if missing:
        raise ValueError(f"项目 profile 缺少字段: {missing}")
    data["_profile_path"] = str(path.resolve())
    data["_target_abs"] = str((repo_root / data["target_dir"]).resolve())
    data["_guide_abs"] = str((repo_root / data["test_guide"]).resolve())
    data["_driver_abs"] = str((repo_root / data["driver"]).resolve())
    if not Path(data["_guide_abs"]).exists():
        raise FileNotFoundError(f"测试指南不存在: {data['_guide_abs']}")
    if not Path(data["_driver_abs"]).exists():
        raise FileNotFoundError(f"driver 不存在: {data['_driver_abs']}")
    if not Path(data["_target_abs"]).is_dir():
        raise FileNotFoundError(f"target_dir 不存在: {data['_target_abs']}")
    data["guide"] = Path(data["_guide_abs"]).read_text(encoding="utf-8")
    return data


def guide_text(project: Dict[str, Any]) -> str:
    return project["guide"]


DEFAULT_PROFILE = "profiles/calculator.json"
