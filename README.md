# CalcTestAgent

一个**执行反馈驱动**的 LLM 测试 Agent，以及围绕它的一整套可复现实验代码。Agent 在真实 Chrome 中运行自己编写的界面级测试，读取 PASS/FAIL、断言信息和 `h.note` 观察值，据此修订测试或提交有证据支持的缺陷报告；实验将其与同一模型的**单轮无反馈**基线在 4 个任务、3 次重复上进行比较。

- 被测项目：本学期《软件测试》实验二提供的 JavaScript 科学计算器（原样快照，`script.js` 的 SHA-256 为 `a87f1ca7...94bfe4`）。
- 决策模型：DeepSeek `deepseek-flash`（DeepSeek V4.1 Flash），通过 OpenAI-compatible Chat Completions Tool Calls 调用。
- 执行环境：Python 3.15（仅标准库） + Node.js 26 + Playwright 1.65.1 + 本机 Google Chrome 158。
- 正式实验：4 个任务 × 2 个条件 × 3 次重复 = 24 次独立运行；原始 trace、测试代码、最终报告和统计脚本均在仓库内。

> 本仓库只包含**代码与实验数据**，不包含期末论文正文。

## 结果概览

见 [`evaluation/scores.json`](evaluation/scores.json)、[`evaluation/summary.md`](evaluation/summary.md) 与 [`results/formal/`](results/formal/)。正式实验的 24 次运行（4 任务 × 2 条件 × 3 重复）均完成；结果数字以 `evaluation/scores.json` 为准。

| 条件 | 任务级缺陷召回率（均值 ± SD） | 条目级报告准确率 | 证据支持率 | 报告条目数 | 平均 LLM 调用 | 平均总 tokens/次 | 平均墙钟耗时 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 单轮基线 | 0.944 ± 0.130 | 1.00 | 1.00 | 58（全部为真） | 1.00 | 32,784 | 128.1 秒 |
| CalcTestAgent | 0.972 ± 0.096 | 1.00 | 1.00 | 44（全部为真） | 7.67 | 172,112 | 162.5 秒 |

主要发现（供快速浏览，完整分析见论文）：

- T1、T2、T4 上两种条件均达到召回率 1.00；差异只在 T3：Agent 为 0.889、基线为 0.778（两者均为 3 次重复的均值，SD 均为 0.192）。按任务—缺陷对计，Agent 检出 35/36，基线 34/36；跨任务合并后两者都覆盖了全部 11 个缺陷单元。
- Agent 的条目级报告准确率与证据支持率均为 1.00，未出现虚假或无失败证据的报告；基线的 58 条报告也全部为真且有失败证据。基线更倾向于把同一缺陷拆成多个子条目。
- Agent 的平均 token 成本约为基线的 5.25 倍，主要来自多轮上下文重发（prompt tokens 150,992 对 6,821）；基线的 completion tokens 反而更高（25,963 对 21,120）。
- 12 次 Agent 运行中只出现了 2 次基础设施错误（均发生在 T1 第 3 次重复：用例数超过 40 条上限），Agent 两次识别并删减后成功完成；即执行反馈能修复生成测试自身的问题，但本实验中没有转化为更高的召回。
- 反馈无法帮助修复从未写出的测试：T3 第 2 次重复中，Agent 的 R9.1 用例只覆盖了负数阶乘，漏掉了非整数阶乘；该 Agent 在 T2 全部 3 次和 T3 另外 2 次重复中均报告了该缺陷。

> 结论的边界：这是一个约 350 行、需求已显式化、单次提示可以容纳全部源码的教学项目。在这个“天花板”较低的设定下，强单轮基线已经非常有效，反馈 Agent 没有稳定的召回/准确率优势且成本更高；不能据此断言反馈在更大、更动态的项目中无价值，也不能断言单轮生成普遍足够。

## 仓库结构

```text
agent/                     Agent 主循环、LLM 客户端、提示词、工具与测试沙箱
baseline/oneshot.py        同模型、同任务、同上下文的单轮无反馈基线
harness/                   Playwright 驱动与测试运行器（真实 Chrome，每用例新页面）
target/                    被测科学计算器源码快照 + 需求基线 R1–R11
tasks/                      T1–T4 任务定义（范围、目标、预算）
evaluation/                冻结的 ground truth、人工裁决覆盖、独立复核脚本与结果、评分结果
experiments/               批量实验运行器与评分器
results/formal/            正式实验的 trace、最终报告、测试代码与每次运行产物
tests/                     Agent 核心工具的单元测试
```

## 快速开始

前置条件：Python ≥ 3.10、Node.js ≥ 18、npm、Google Chrome（或 Edge；也可 `npx playwright install chromium`）。

```bash
npm install
export AGENT_LLM_API_KEY="..."           # 必填；也支持 DEEPSEEK_API_KEY
export AGENT_LLM_BASE_URL="https://api.deepseek.com"  # 可选
export AGENT_LLM_MODEL="deepseek-flash"               # 可选
export AGENT_MAX_TOKENS="64000"                        # 可选，单次模型调用输出上限
export CALC_BROWSER_CHANNEL="chrome"                  # 可选：chrome / msedge

# 1) 自检：示例测试应全部 PASS
node harness/run_tests.cjs harness/example_tests.cjs

# 2) 运行一次 Agent（示例任务）
python -m agent.cli --task tasks/t1_expression.json --out runs/t1_demo

# 3) 运行一次单轮基线
python -m baseline.oneshot --task tasks/t1_expression.json --out runs/t1_baseline

# 4) 复现完整实验（约 24 个运行；可用 --workers 控制并发）
python -m experiments.run_experiment --out results/formal --repeats 3 --workers 3
python -m experiments.score --runs results/formal
```

不需要 API key 的独立复核（真实 Chrome + CDP，复用仓库内 target 源码）：

```bash
node evaluation/independent_check/verify.cjs
```

## Agent 是什么、不是什么

- **是**：一个工具调用循环。模型每回合必须调用 `list_files` / `read_file` / `search_source` / `write_tests` / `run_tests` / `finish` 之一；测试运行器在真实 Chrome 中执行生成脚本；失败信息、断言输出和证据记录会回到下一回合的上下文中。`finish` 会校验每个缺陷是否至少引用了一条最近一次运行中**真实 FAIL** 的用例，并拒绝没有运行证据的报告。
- **是**：一个受控评测。Agent 只能看到要求测试的项目副本与需求文件，看不到 ground truth、实验基线或其它运行；每个重复在独立工作区中运行；基线使用同一个模型、同一份需求、同一份项目快照和同一个浏览器运行器，只是模型只能进行一次调用且看不到执行结果。
- **不是**：从零训练或微调的模型；**不是**只生成测试文本而从不执行；**不是**用测试数量或覆盖率直接宣称缺陷发现能力。评测以人工复核的缺陷清单、证据支持率和假阳性为判据。

## 任务与判定

任务定义在 `tasks/`：

| 任务 | 主题 | 需求范围 | 含缺陷单元数 |
|---|---|---|---:|
| T1 | 表达式求值与隐式乘法 | R2.1–R2.4、R4.1 | 3 |
| T2 | 科学函数、负数与复合参数 | R3.1–R3.3、R5.1–R5.2、R6.1、R7.1–R7.3 | 4 |
| T3 | 清除语义与错误态恢复 | R8.1–R8.3、R9.1–R9.4 | 3（含与 T2 重叠的 ADD-02） |
| T4 | 键盘入口与显示区布局 | R10.1、R11.1 | 2 |

共 12 个任务-缺陷对、11 个不同缺陷单元。缺陷单元与需求条款的冻结映射见 [`evaluation/ground_truth.json`](evaluation/ground_truth.json)；独立复核的原始结论见 [`evaluation/independent_check/ground_truth.md`](evaluation/independent_check/ground_truth.md)。

判定规则：

1. **缺陷召回率**：任务范围内被检出的缺陷单元 / 全部范围内缺陷单元。检出要求最终报告有对应缺陷项、至少引用一条最近一次运行中 FAIL 的用例，并由作者对照真实观测复核。重复报告不重复计数，仅声称而无失败证据不计。
2. **报告准确率**：在人工复核为真或假的报告条目中，真实条目数 / 全部条目数；无失败证据、但内容可能真实的条目单列为“无失败证据”，不计入召回。
3. **证据支持率**：至少含一条 FAIL 证据用例的报告条目 / 全部报告条目。
4. **成本**：API 实际返回的 prompt/completion/total tokens、模型调用次数、测试执行次数与墙钟耗时；墙钟耗时包含浏览器启动与测试执行。

所有 24 次运行的报告均由作者逐条复核；自动映射见 `evaluation/claims_review.csv`，人工覆盖见 `evaluation/overrides.json`（本实验无需改判，文件内记录了复核结论）。

> 为公开发布，`results/formal/` 与 `evaluation/independent_check/` 的原始 JSON 中本机绝对路径已替换为 `<REPO>`、`<LABS>`、`<HW>` 等占位符；观测值、token 计数、报告内容和判定结果未改动。

## 被测项目与合规声明

- 计算器源码来自课程实验二（`calculator-project/javascript`），本仓库只做了文件拷贝，未修改行为；候选修复不在本仓库范围内。
- 需求基线 `target/REQUIREMENTS.md` 由本文作者根据项目功能、常规科学计算器语义与课程实验要求整理，供 Agent 与基线共同使用；不等于实验二报告中的“缺陷清单”。实验二报告声称的 8 个缺陷以及作者独立复核新增的 3 个缺陷只存在于 `evaluation/`，Agent 与基线均不可见。
- 独立复核使用了另一套直接连接 Chrome DevTools Protocol 的脚本，没有复用 Playwright 运行器；复核脚本、原始结果和截图均在 `evaluation/independent_check/`。该复核纠正了实验二报告中的多处不准确表述（例如 CE 不会清空历史、`78 CE 9` 显示 9、40 位数字时模式按钮仍在视口内等），具体见复核结论文档。
- 涉及的第三方工具均按其许可证使用：Playwright（Apache-2.0）、Node.js、Python、Google Chrome 等；参考论文和文档见报告参考文献。

## 安全边界

生成测试代码会由 Node 在隔离的运行目录中执行。该目录复制了被测项目，并限制 Agent 的文件工具只能读取该项目；但 Node 进程本身并没有容器级系统隔离。**不要**把本仓库直接指向不受信任的模型或生产代码。对真实项目运行时，建议将运行器放入容器/虚拟机，并在没有凭据的账户下执行。

## 许可

MIT License，见 [LICENSE](LICENSE)。
