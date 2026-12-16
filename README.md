# CalcTestAgent

一个**执行反馈驱动**的 LLM 测试 Agent，以及围绕它的可复现实验代码。Agent 在真实 Chrome 中运行自己编写的界面级测试，读取 PASS/FAIL、断言信息、`h.note` 观察值和语句行覆盖率，据此修订测试或提交有证据支持的缺陷报告；实验将其与同一模型的**单轮无反馈**基线比较。

- 被测项目：本学期《软件测试》实验二提供的 JavaScript 科学计算器（原样快照，`script.js` 的 SHA-256 为 `a87f1ca7...94bfe4`）。
- 决策模型：DeepSeek `deepseek-flash`（DeepSeek V4.1 Flash），通过 OpenAI-compatible Chat Completions Tool Calls 调用。
- 执行环境：Python 3.15（仅标准库） + Node.js 26 + Playwright 1.65.1 + 本机 Google Chrome 158。
- 正式实验：4 个任务 × 3 种条件（单轮基线、Agent v1、Agent v2）× 3 次重复 = 36 次独立运行；其中 v2 的 12 次是当前版本新跑，基线/v1 使用 `v1.0` tag 的归档数据。
- 跨项目挑战：同一核心另对温度换算器、任务便签、订单结算三个不同挑战的 Web 项目各做 1 次运行，只新增 profile、driver、测试指南和任务文件。

> 本仓库只包含**代码与实验数据**，不包含报告正文。v1 的代码与结果在 `v1.0` tag，v2 的正式实验在 `v2.0` tag；当前版本（v5.0）在 v2 基础上增加 3 个跨项目挑战项目、跨项目汇总与本地 Web 工作台。

## v2 新增能力

1. **项目 profile**：`profiles/*.json` 配置 target、需求、应用入口、driver、测试指南和覆盖率文件；主提示词不再写死“科学计算器”。
2. **测试契约校验**：`write_tests` 在语法检查外，还校验导出形状、用例数量、是否都有 `run`、名字是否唯一；非法写入不会替换当前测试。
3. **覆盖率反馈**：`run_tests` 返回 V8 覆盖率经 Istanbul 转换后的语句行覆盖率和未覆盖行；覆盖率只作观测，不作为缺陷证据。
4. **独立评审**：`review_tests` 用独立上下文审查需求、最终测试与最近运行，返回最多 2 条 gap；`finish` 要求审查晚于最近写入/运行。
5. **最终测试一致性**：`finish` 拒绝“最新测试文件尚未执行”的提交；预算耗尽时宿主在结束前补跑一次并自动审查。

主要代码在 `agent/`、`harness/`、`profiles/`；本地使用界面在 `ui/`；实验脚本在 `experiments/`。v2 的评分与人工裁决在 [`evaluation/v2/`](evaluation/v2/) 和 [`evaluation/overrides_v2.json`](evaluation/overrides_v2.json)。

## 结果概览

v2（当前版本）的 12 次运行全部完成；v1/基线的 24 次运行来自 `v1.0` tag。结果以 [`evaluation/v2/scores.json`](evaluation/v2/scores.json)、[`evaluation/scores.json`](evaluation/scores.json) 为准；覆盖率由相同 harness 离线复跑最终测试得到，见 [`evaluation/coverage_v1.json`](evaluation/coverage_v1.json) 与 [`evaluation/coverage_v2.json`](evaluation/coverage_v2.json)。

| 条件 | 任务级缺陷召回率（均值 ± SD） | 报告（真/假） | 行覆盖率 | 平均 tokens/次 | 平均 LLM 调用 | 平均耗时 |
|---|---:|---:|---:|---:|---:|---:|
| 单轮基线（v1.0 归档） | 0.944 ± 0.130 | 58/0 | 75.3% | 32,784 | 1.00 | 128.1 秒 |
| Agent v1（v1.0 归档） | 0.972 ± 0.096 | 44/0 | 75.6% | 172,112 | 7.67 | 162.5 秒 |
| **Agent v2（当前）** | **1.000 ± 0.000** | **52/0** | **77.2%** | 354,731 | 12.25 | 301.1 秒 |

三种条件的条目准确率和证据支持率均为 1.00，均无虚假或无失败证据的报告。v2 的关键点：

- 检出 36/36 个任务—缺陷对；v1 为 35/36，基线为 34/36。差异只在 T3：v2 为 1.000，v1 为 0.889，基线为 0.778。
- T3 r1 的独立评审明确指出“阶乘定义域只覆盖了负整数”，补测后报告 R9.1（非整数阶乘）；v1 的 T3 r2 漏掉了同一单元。
- v2 有 4 次写入因用例数 41–44 超过 40 条上限被契约校验拒绝，最终 0 次基础设施错误；v1 的 T1 r3 曾因 41 条用例产生 2 次基础设施错误。
- v2 平均成本约为 v1 的 2.06 倍、单轮基线的 10.8 倍；单轮基线仍是极具竞争力的低成本方案。
- 泛化挑战：仅切换 profile 后，同一核心在三个不同挑战的 Web 项目上各运行 1 次 v2，结果如下；它们都只新增配置、driver、测试指南和任务，核心代码没有项目名。

| 额外项目（任务） | 主要挑战 | 发现/已知 | 用例 | 行覆盖率 | tokens | 调用 | 耗时 |
|---|---|---:|---:|---:|---:|---:|---:|
| 温度换算器（D1） | 双向公式、负数/小数、错误输入 | 1/1 | 20 | 100% | 42,507 | 7 | 45.7 秒 |
| 任务便签（D2） | 动态列表、localStorage 持久化、HTML 注入 | 3/3 | 18 | 93.3% | 86,420 | 9 | 87.1 秒 |
| 订单结算（D3） | 异步 UI、数量/价格校验、折扣叠加 | 4/4 | 24 | 100% | 145,651 | 11 | 152.9 秒 |

三个额外项目共发现 8/8 个已知/预置缺陷、执行 62 个用例；加上主实验，v2 在 4 个项目中累计执行 468 个用例、提交 60 条有失败证据的缺陷主张。三个额外项目各只有 1 次运行、没有基线对照，定位是泛化冒烟，不是完整对照实验。

跨项目汇总：[`evaluation/generality/summary.json`](evaluation/generality/summary.json)（由 `python -m experiments.summarize_generality` 从原始 trace 生成）；人工复核记录在 [`evaluation/generality/verdicts.json`](evaluation/generality/verdicts.json)，已知缺陷在 [`evaluation/generality_ground_truth.json`](evaluation/generality_ground_truth.json)。

## 使用界面

仓库自带一个本地 Web 工作台，方便选择项目、启动测试、查看实时执行和结果；不需要前端构建或 CDN：

```bash
export AGENT_LLM_API_KEY=...          # 或 DEEPSEEK_API_KEY
python -m ui.server --port 8765
# 浏览器打开 http://127.0.0.1:8765
```

主要功能：

- 左侧选择 4 个项目和 7 个任务，显示预算与任务范围；右上“开始/停止”；
- 五段流水线（理解、编写、真实执行、独立评审、证据提交）和实时日志；
- 结束后显示缺陷、失败证据、语句行覆盖率、用例通过/失败、tokens、耗时与最终测试代码，可下载报告 JSON；
- `runs/ui/` 保存每次本机运行，重启服务后仍可查看；
- “载入已保存结果”可打开三个 v2 跨项目结果，不调用模型，方便对比；
- API Key 只由服务端从环境变量读取，浏览器不接触；默认只监听 `127.0.0.1:8765`。

截图脚本（需要 UI 服务已启动）：

```bash
node experiments/capture_ui_screenshots.cjs --mode example --example notes
node experiments/capture_ui_screenshots.cjs --project profiles/notes.json --task D2
```

## 重复与证据边界

- v1 与基线结果由 `v1.0` tag 的代码和提示词产生；当前仓库的 v2 增加了 profile、契约、覆盖率、评审和最终一致性检查。报告明确区分归档数据与 v2 新数据，不能把 v1→v2 的全部差异归因于某一个模块。
- 11 个缺陷单元由作者整理、独立 Chrome DevTools Protocol 脚本复核并在实验前冻结；Agent 与基线都看不到 `evaluation/`。
- 所有报告由作者逐条人工复核。v2 的 52 条主张中，有 1 条 R5.2 是 oracle 未单列但经复核为真的子表现，记录在 `evaluation/overrides_v2.json`（`EXTRA`，不改变 11 单元的召回率）。
- 为公开发布，结果 JSON 中的本机绝对路径替换为 `<REPO>`、`<HW>` 等占位符；观测值、token 计数和报告内容未改动。

## 仓库结构

```text
agent/                    决策循环、LLM 客户端、profile 加载、提示词、工具
baseline/oneshot.py       同模型、同任务、同上下文的单轮无反馈基线
harness/                  Playwright 驱动、测试运行器、覆盖率、契约校验、示例 driver
profiles/                 calculator / converter / notes / checkout 及测试指南
target/                   科学计算器源码快照 + 需求基线 R1–R11
tasks/                    T1–T4 主任务与 D1–D3 跨项目任务
examples/                 温度换算器、任务便签、订单结算三个泛化挑战项目
evaluation/               v1 的 ground truth、独立复核、评分与人工裁决
evaluation/v2/            v2 的评分、汇总与报告复核表
evaluation/generality/    跨项目汇总、已知缺陷与人工复核记录
results/formal/           v1 与基线的 trace、最终报告、测试代码
results/formal_v2/        v2 的 trace、最终报告、测试代码
results/generality_*/     三个额外项目的 trace、最终报告与测试代码
experiments/              批量运行、评分、覆盖率、截图与报告绘图脚本
ui/                       本地 Web 工作台后端、静态页面与项目目录
tests/                    Agent 核心工具的单元测试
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

# 1) 自检：示例测试应全部 PASS，工具单测应全部通过
node harness/run_tests.cjs harness/example_tests.cjs
python -m unittest discover -s tests -v

# 2) 运行一次 Agent（v2）
python -m agent.cli --task tasks/t1_expression.json --profile profiles/calculator.json --out runs/t1_demo

# 3) 运行一次基线（单轮）
python -m baseline.oneshot --task tasks/t1_expression.json --profile profiles/calculator.json --out runs/t1_baseline

# 3b) 三个跨项目挑战（同一核心，仅切换 profile）
python -m agent.cli --task tasks/d1_converter.json --profile profiles/converter.json --out runs/converter_demo
python -m agent.cli --task tasks/d2_notes.json --profile profiles/notes.json --out runs/notes_demo
python -m agent.cli --task tasks/d3_checkout.json --profile profiles/checkout.json --out runs/checkout_demo

# 4) 复现 v2 的 12 次正式运行
python -m experiments.run_experiment --out results/formal_v2 --conditions agent \
  --repeats 3 --workers 3 --profile profiles/calculator.json

# 5) 评分（需要人工裁决文件）并测量覆盖率
python -m experiments.score --runs results/formal_v2 --out evaluation/v2 \
  --overrides evaluation/overrides_v2.json
python -m experiments.measure_coverage --root results/formal_v2 --out evaluation/coverage_v2.json
python -m experiments.summarize_generality
python -m experiments.make_multiproject_figure
```

v1 与基线的 24 次运行在 `v1.0` tag；在 `v1.0` 的 checkout 上运行：

```bash
python -m experiments.run_experiment --out results/formal --repeats 3 --workers 3
python -m experiments.score --runs results/formal --out evaluation
```

不需要 API key 的独立复核（真实 Chrome + CDP，复用仓库内 target 源码）：

```bash
node evaluation/independent_check/verify.cjs
```

## 安全与许可

生成测试代码由 Node 在独立运行目录中执行；Agent 的文件工具只能读取当前项目副本，但 Node 本身没有容器级隔离。不要将本仓库直接指向不受信任的模型或生产代码；在真实项目中应使用容器/虚拟机并避免携带凭据。

MIT License，见 [LICENSE](LICENSE)。第三方工具按其许可证使用：Playwright（Apache-2.0）、Node.js、Python、Google Chrome 等。
