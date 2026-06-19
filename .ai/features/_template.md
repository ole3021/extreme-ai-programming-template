# 特性：<名称>

<!-- 本特性的认知（AI 主笔、人确认）。是该用例"怎么做"的描述源；src/features 只放代码。 -->

## 用例目标

<!-- 一句话：为谁解决什么。 -->

## inbound port（触发入口）

<!-- 用例接口签名（输入 → 输出），由 adapters/inbound 调用。
示例：checkout(cartId) → OrderId -->

## 编排步骤

<!-- 查 → 校验 → 调外部（经 outbound port）→ 存 → 发事件。
事务边界：通常包住"存"一步，一次事务只提交一个聚合（见 .human/architecture.md 聚合即一致性边界）。
失败处理：外部端口失败时回滚 / 补偿；最终一致场景下事件消费者须幂等。
示例：
1. 取购物车 2. 校验库存（outbound: InventoryPort）3. 创建 Order 聚合 4. 保存（事务边界）5. 发 OrderConfirmed
   失败：库存不足 → 拒绝并返回错误；保存后发事件失败 → 由重试 / 补偿保证最终送达 -->

## 依赖

<!-- 依赖的 domain + 声明的 outbound ports。
示例：domain=ordering；outbound=InventoryPort, PaymentPort, EventBus -->

## 领域事件（收 / 发）

<!-- 引用 domain 文档已定义的事件，按名列出，不在此重新定义负载。
示例：发 OrderConfirmed；收 PaymentCaptured -->

## 测试清单（先写）

<!-- 写代码前先列，逐条转 红 → 绿（TDD）。覆盖正常路径、边界、端口失败；mock outbound ports。
示例：
- [ ] 正常结算生成订单并发 OrderConfirmed
- [ ] 库存不足 → 拒绝
- [ ] 支付端口失败 → 不创建订单 -->

## 链接

<!-- 代码：src/features/<name>/；关联 RFC：rfcs/RFC-NNNN-... -->
