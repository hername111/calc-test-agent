# 订单结算（跨项目挑战：异步 UI、校验、折扣规则）

这是一个为横向验证 Agent 泛化能力而新增的小型静态 Web 项目，不属于课程主实验。目标缺陷是：

- R2：数量为零、负数或小数时没有报“数量无效”，仍按该数量计算；
- R3：单价为空时被 `Number('')` 当成 0，未显示“价格无效”；
- R4：会员折扣被实现为金额的 10% 而不是 90%；
- R5：异步计算期间“计算”按钮没有被禁用。

对应入口：`profiles/checkout.json`、`harness/checkout_driver.cjs`、`profiles/checkout_guide.md`、`tasks/d3_checkout.json`。
