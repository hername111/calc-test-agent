# 任务便签（跨项目挑战：动态 DOM、localStorage、文本安全）

这是一个为横向验证 Agent 泛化能力而新增的小型静态 Web 项目，不属于课程主实验。目标缺陷是：

- R3：删除任意条目时实际删除第一条；
- R4：删除后不写回 localStorage，刷新会恢复被删条目；
- R5：便签文本以未转义的 HTML 插入，`<b>粗体</b>` 会被当成标签渲染。

对应入口：`profiles/notes.json`、`harness/notes_driver.cjs`、`profiles/notes_guide.md`、`tasks/d2_notes.json`。
