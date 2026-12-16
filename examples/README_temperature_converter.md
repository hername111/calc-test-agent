# 温度换算器（泛化性演示项目）

这是本文为验证「同一 Agent 核心 + 不同项目 profile」的泛化性而新增的一个极小 Web 应用，不属于主实验的课程项目。`app.js` 中“华氏度 → 摄氏度”的换算偏移量被有意设置为 30（需求为 32），供 Agent 测试发现。

对应的 profile、driver、测试指南和任务分别在：

- `profiles/converter.json`
- `harness/converter_driver.cjs`
- `profiles/converter_guide.md`
- `tasks/d1_converter.json`
