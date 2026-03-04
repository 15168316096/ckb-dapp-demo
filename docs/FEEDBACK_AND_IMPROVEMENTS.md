# Nervos DAO 充提 dApp — 反馈与改进要点

本文档基于 [ckb-dev-skills v0.1](https://github.com/chenyukang/ckb-dev-skills/tree/v0.1) 的推荐实践，对本次 Nervos DAO 充提 dApp 开发中遇到的问题做整理，并给出后续改进注意点。整体上，**交易签名与钱包连接** 在实现时与预期（含 AI 辅助环境如 Opus 4.6）的适配不足，中间需要较多手工 debug 与优化。

---

## 一、与 ckb-dev-skills 的对照

### 1.1 Skill 推荐与本次采用

| Skill 建议 | 本项目采用 | 说明 |
|------------|------------|------|
| DApp SDK: `@ckb-ccc/connector-react` | ✅ 使用 | React 前端 + 钱包连接 |
| CCC: `completeInputsByCapacity` → `completeFeeBy` 顺序 | ✅ 遵守 | 见 `dao.ts` 中 deposit/withdraw |
| KnownScript / cell_deps 由 SDK 解析 | ✅ 修正后使用 | 见下文「问题 1」 |
| `ccc.fixedPointFrom()` 处理金额 | ⚠️ 部分 | 充提处用 shannons 换算，与 skill 建议可统一 |
| Wallet Connector: `ccc.Provider` + `useSigner` | ✅ 使用 | 需配合自定义 Controller 与 Context 缓解限频 |

### 1.2 本次未覆盖的 Skill 内容

- **Script 层**：未写链上 Script，仅用既有 Nervos DAO Type Script。
- **测试**：未用 `ckb-testtool` / `ckb-debugger`，仅前端 + RPC 联调。
- **本地链**：未用 OffCKB，直接连 Public Testnet。

---

## 二、遇到的问题与根因

### 问题 1：DAO 充值失败 — `TransactionFailedToResolve: Resolve failed Unknown(OutPoint(...))`

**现象**  
点击 Deposit 后报错：  
`TransactionFailedToResolve: Resolve failed Unknown(OutPoint(0x8f8c79eb...02000000))`  
即 DAO 的 cell_dep（OutPoint）在链上无法解析。

**根因**  
- 代码里**写死了** Testnet/Mainnet 的 DAO cell_dep（genesis 或历史交易的 txHash + index）。
- CKB Testnet 会重置，genesis 变更后，旧 OutPoint 失效，导致 resolve 失败。
- 与 RFC 0023 的协议理解无关，而是**部署/环境与写死 OutPoint 不一致**。

**解决**  
- 不再手写 DAO 的 `cell_deps` 和 type script 的 code_hash。
- 使用 CCC 的 **KnownScript** 按当前网络解析：
  - `client.getKnownScript(ccc.KnownScript.NervosDao)` 得到当前网络的 `ScriptInfo`（含正确 cell_deps）。
  - 交易上使用 `tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.NervosDao)`。
- 查询 DAO cells 时，type script 也改为用 `getKnownScript(NervosDao)` 的结果，保证与链上一致。

**改进注意点**  
- 任何依赖「链上已存在脚本」的 DApp，cell_deps / type script 应优先用 **KnownScript 或 RPC 动态解析**，避免写死 OutPoint。
- ckb-dev-skills 中 [transaction-patterns.md](https://github.com/chenyukang/ckb-dev-skills/blob/v0.1/skill/transaction-patterns.md) 的 “Adding cell_deps” 可补充一条：**对 Nervos DAO 等已知脚本，使用 `addCellDepsOfKnownScripts(client, KnownScript.XXX)`，避免硬编码 OutPoint**。

---

### 问题 2：钱包连接与限频 — “The requested method has been rate limited” / “Failed to connect to MetaMask”

**现象**  
- 控制台大量：`The requested method has been rate limited`（来自如 `evmMetamask.js`）。
- 或：`Failed to connect to MetaMask`、`MetaMask extension not found`。
- 用户实际可能连接的是 Phantom 等其它钱包，但仍触发 MetaMask 相关错误。
- 有时导致「Failed to load DAO cells」或余额/地址拉取失败。

**根因**  
- CCC 的 `SignersController` 会为多种钱包（含 MetaMask、OKX、UniSat 等）注册 **dummy/link signer**，即使用户未安装该扩展。
- 连接器内部会对**所有已注册 signer** 调用 `isConnected()` 等探测，产生大量并发 RPC 请求。
- 浏览器扩展（尤其 EVM 系）对 `eth_requestAccounts` 等有限频，请求过多即报 rate limit 或连接失败。
- 与「当前实际使用的钱包」无关，只要被注册就会被打探测请求，容易让人误以为是「没适配 Opus/某版本」问题，本质是 **多 signer 并发探测 + 扩展限频**。

**解决（本项目已做）**  
1. **LeanSignersController**  
   - 继承 `ccc.SignersController`，重写 `addDummySigners()` 为空实现，不再注册 dummy link signer，只保留实际检测到的钱包。
   - 减少对未安装扩展的无效探测，显著降低限频与报错。
2. **WalletContext 集中拉取 + 节流**  
   - 所有「地址 / 余额 / lock_script」由单一 WalletContext 拉取，避免多组件并发调用 `getRecommendedAddress()`、`getBalance()`。
   - 在 signer 就绪后**先 delay 1.2s** 再发第一次请求，让 CCC 内部探测先收敛。
   - 地址与余额请求之间再 **delay 300ms**，并配合 **withRetry**（指数退避）应对偶发限频。
3. **全局抑制已知噪音**  
   - 在 `layout.tsx` 中通过 `unhandledrejection` 抑制「rate limited」「Failed to connect to MetaMask」等已知来自扩展探测的报错，避免误判为业务错误。  
   - （若使用 Next.js 等，dev overlay 仍可能弹出，可考虑在文档中说明为已知现象。）

**改进注意点**  
- ckb-dev-skills 的 [ccc-sdk.md](https://github.com/chenyukang/ckb-dev-skills/blob/v0.1/skill/ccc-sdk.md) 可增加「Wallet Connector 注意」：
  - 使用 `connector-react` 时，若出现多钱包限频，可考虑自定义 `SignersController`，仅注册真实存在的钱包。
  - 前端应**集中、串行**调用 `getRecommendedAddress()` / `getBalance()`，并加初始 delay 与重试，避免与 CCC 内部探测叠加。
- 文档可注明：部分 EVM/多链扩展会限频，错误信息可能指向「未使用的钱包」，属于扩展行为，不是 DApp 逻辑错误。

---

### 问题 3：水龙头不可达 — “Unable to reach faucet” / CORS

**现象**  
点击「从水龙头获取」或类似逻辑时，前端直接请求 faucet API 报 CORS 或网络错误，提示 "Unable to reach faucet"。

**根因**  
- 水龙头接口（如 faucet.nervos.org）未对前端域名开放 CORS，浏览器禁止前端直连。

**解决**  
- 不再从前端直接调用水龙头 API。
- 改为：展示「复制地址」+ 跳转 [faucet.nervos.org](https://faucet.nervos.org) 在新标签打开，由用户自行粘贴地址领取。
- 文档与 UI 提示：「请将地址粘贴到 faucet.nervos.org 领取测试网 CKB」。

**改进注意点**  
- Skill 或示例中若提到「水龙头」，建议区分：**前端仅做地址展示与跳转**，不假设可直连 faucet API。

---

## 三、交易签名与钱包连接 — 与 AI/Opus 4.6 的适配体会

- **现象**  
  使用 AI（如 Opus 4.6）生成「连接钱包 + 发起 DAO 充提」的代码时，首版往往能跑通基础流程，但会暴露出：
  - 硬编码 cell_deps（问题 1）；
  - 多组件并发调 signer、多 signer 探测导致限频（问题 2）；
  - 未考虑 CORS/水龙头（问题 3）。
- **体会**  
  - **交易构建**（inputs/outputs/cell_deps/header_deps/witness）与 **钱包连接/探测策略** 是两件事：前者按 RFC + CCC 文档即可；后者依赖对 CCC 内部行为（多 signer 注册、探测顺序）和浏览器扩展限频的认知，AI 默认示例往往未覆盖。
  - 需要人工做：用 **KnownScript** 替代硬编码、**自定义 SignersController**、**集中化 + delay + 重试** 的钱包状态拉取、以及区分「扩展探测噪音」与「业务错误」。

**建议（可反馈到 ckb-dev-skills 或 CCC 文档）**  
- 在「DApp 开发」或「Wallet Connector」小节增加：
  - 使用 **KnownScript** 解析 DAO 等已知脚本的 cell_deps，避免写死 OutPoint。
  - 多钱包环境下**限频与探测**的典型表现与应对（自定义 SignersController、集中拉取、delay/retry）。
- 这样 AI 或 Opus 在生成「CKB DApp + 钱包连接 + 交易签名」时，更容易一次生成更接近可用的实现，减少后续 debug。

---

## 四、后续改进清单（简要）

| 类别 | 改进项 |
|------|--------|
| **正确性** | 所有依赖链上脚本的 cell_deps 使用 KnownScript 或 RPC 解析，不写死 OutPoint。 |
| **稳定性** | 钱包状态单点拉取、与 CCC 探测错峰（delay）+ 重试；必要时自定义 SignersController。 |
| **体验** | 水龙头仅做地址复制 + 外链，不从前端直连 API。 |
| **可维护性** | 金额处理可逐步统一为 `ccc.fixedPointFrom()`，与 skill 一致。 |
| **文档** | README 中写明「实际操作步骤」与「已知控制台/扩展报错」说明，便于他人复现与排查。 |

---

## 五、参考

- [ckb-dev-skills v0.1](https://github.com/chenyukang/ckb-dev-skills/tree/v0.1) — SKILL.md, ccc-sdk.md, transaction-patterns.md  
- [Nervos DAO RFC 0023](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0023-dao-deposit-withdraw/0023-dao-deposit-withdraw.md)  
- [CCC Docs](https://docs.ckbccc.com/)  
- 本项目实现：`src/lib/dao.ts`（KnownScript）、`src/components/Providers.tsx`（LeanSignersController）、`src/contexts/WalletContext.tsx`（集中拉取 + delay/retry）、`src/app/layout.tsx`（抑制探测报错）。
