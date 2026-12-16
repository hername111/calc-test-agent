"""Fast unit tests for the agent's file/tool/evidence logic.

Run with:  python -m unittest discover -s tests -v
These tests do not call an LLM or launch a browser.
"""
from __future__ import annotations

import json
import shutil
import tempfile
import unittest
from pathlib import Path

from agent.tools import AgentTools

REPO = Path(__file__).resolve().parent.parent
TASK = {"id": "unit", "title": "unit", "goal": "unit", "scope": ["R1.1", "R4.1"], "focus": "unit"}


class ToolLogicTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.run_dir = Path(self.temp.name) / "run"
        self.tools = AgentTools(REPO, self.run_dir, TASK, max_test_runs=2)

    def tearDown(self):
        self.temp.cleanup()

    def test_lists_and_reads_only_project_files(self):
        listing = self.tools.execute("list_files", {})[0]
        self.assertIn("REQUIREMENTS.md", listing)
        self.assertIn("calculator/script.js", listing)
        content = self.tools.execute("read_file", {"path": "REQUIREMENTS.md", "start_line": 1, "end_line": 3})[0]
        self.assertIn("需求基线", content)
        for bad in ["../outside.txt", "../../README.md", "/etc/passwd", "C:/Windows/win.ini"]:
            result = self.tools.execute("read_file", {"path": bad})[0]
            self.assertIn("不允许" if ".." in bad or bad.startswith("/") else "不允许访问工作区之外", result)
        missing = self.tools.execute("read_file", {"path": "no-such-file.md"})[0]
        self.assertIn("不允许访问", missing)

    def test_search_source(self):
        result = self.tools.execute("search_source", {"pattern": "setTimeout", "path": "calculator/script.js"})[0]
        self.assertIn("setTimeout", result)
        self.assertIn("script.js", result)

    def test_syntax_check_rejects_broken_code_without_replacing(self):
        if not shutil.which("node"):
            self.skipTest("node is not installed")
        result = self.tools.execute("write_tests", {"code": "module.exports = [ {"})[0]
        self.assertIn("语法检查未通过", result)
        self.assertFalse(self.tools.tests_path.exists())

    def _set_fresh_review(self):
        self.tools.last_run_tests_version = self.tools.tests_version
        self.tools.last_review = {
            "tests_version": self.tools.tests_version,
            "run_count": self.tools.run_count,
            "summary": "unit",
            "gaps": [],
        }

    def test_contract_validation_rejects_too_many_cases_and_duplicate_names(self):
        if not shutil.which("node"):
            self.skipTest("node is not installed")
        self.tools.max_cases = 1
        code = (
            "module.exports = ["
            "{name: 'a', run: async (h) => { h.note('a', 1); }},"
            "{name: 'b', run: async (h) => { h.note('b', 2); }}];"
        )
        result = self.tools.execute("write_tests", {"code": code})[0]
        self.assertIn("契约检查未通过", result)
        self.assertFalse(self.tools.tests_path.exists())
        self.tools.max_cases = 5
        duplicate = "module.exports = [{name:'a',run:async(h)=>{}},{name:'a',run:async(h)=>{}}];"
        result = self.tools.execute("write_tests", {"code": duplicate})[0]
        self.assertIn("契约检查未通过", result)

    def test_syntax_check_accepts_valid_code(self):
        if not shutil.which("node"):
            self.skipTest("node is not installed")
        code = "module.exports = [{name: 'x', run: async (h) => { h.note('ok', 1); }}];"
        result = self.tools.execute("write_tests", {"code": code})[0]
        self.assertIn("已写入", result)
        self.assertTrue(self.tools.tests_path.exists())

    def test_finish_requires_a_real_failed_evidence_case(self):
        self.tools.last_run = {
            "infrastructure_error": None,
            "summary": {"total": 1, "passed": 0, "failed": 1},
            "cases": [{"name": "case-a", "status": "failed", "error": "boom", "notes": []}],
        }
        base = {
            "title": "t", "requirement": "R4.1", "steps": "s", "expected": "e",
            "actual": "a", "evidence": ["case-a"],
        }
        self._set_fresh_review()
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": [base]})
        self.assertTrue(finished, content)
        self.assertEqual(len(self.tools.final_report["defects"]), 1)

    def test_finish_requires_fresh_review(self):
        self.tools.last_run = {
            "infrastructure_error": None,
            "summary": {"total": 1, "passed": 1, "failed": 0},
            "cases": [{"name": "case-a", "status": "passed", "error": None, "notes": []}],
        }
        self.tools.last_run_tests_version = self.tools.tests_version
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": []})
        self.assertFalse(finished)
        self.assertIn("review_tests", content)
        self._set_fresh_review()
        self.tools.last_review["run_count"] = self.tools.run_count + 1
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": []})
        self.assertFalse(finished)
        self.assertIn("过期", content)

    def test_finish_rejects_tests_modified_after_last_run(self):
        self.tools.last_run = {
            "infrastructure_error": None,
            "summary": {"total": 1, "passed": 1, "failed": 0},
            "cases": [{"name": "case-a", "status": "passed", "error": None, "notes": []}],
        }
        self._set_fresh_review()
        self.tools.last_run_tests_version = self.tools.tests_version + 1
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": []})
        self.assertFalse(finished)
        self.assertIn("尚未执行", content)

    def test_finish_rejects_passing_evidence_and_out_of_scope(self):
        self.tools.last_run = {
            "infrastructure_error": None,
            "summary": {"total": 1, "passed": 1, "failed": 0},
            "cases": [{"name": "case-a", "status": "passed", "error": None, "notes": []}],
        }
        base = {
            "title": "t", "requirement": "R4.1", "steps": "s", "expected": "e",
            "actual": "a", "evidence": ["case-a"],
        }
        self._set_fresh_review()
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": [base]})
        self.assertFalse(finished)
        self.assertIn("PASS", content)
        base["evidence"] = ["case-a"]
        base["requirement"] = "R99.9"
        self.tools.last_run["cases"][0]["status"] = "failed"
        self._set_fresh_review()
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": [base]})
        self.assertFalse(finished)
        self.assertIn("不在本次任务范围", content)

    def test_finish_rejects_after_infrastructure_error(self):
        self.tools.last_run = {"infrastructure_error": "bad", "cases": [], "summary": None}
        self._set_fresh_review()
        content, finished = self.tools.execute("finish", {"summary": "s", "defects": []})
        self.assertFalse(finished)
        self.assertIn("基础设施", content)


if __name__ == "__main__":
    unittest.main()
