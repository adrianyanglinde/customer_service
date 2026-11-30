# Service Studio · json-render 客服 MVP

包含用户端智能 FAQ 和统计分析看板。UI 统一使用 Ant Design 5：Menu 导航、Card 内容容器、Statistic 指标、Table 明细、Alert 洞察，以及表单控件、Modal 和 Drawer。前后端完整实现；本地演示无需 Key，真实模式由 LLM 根据自然语言需求选择组件、组织布局，最终由 `@json-render/react` 的 Renderer 渲染。

## 本地启动

要求 **Node.js 22.13+（推荐 Node 24 LTS）**。使用 Node 内置 `node:sqlite`，不需要安装数据库服务。Node 22 可能打印 SQLite 实验性功能提示。

```bash
cd /Users/yanglinde/Documents/project/customer_service
npm install
# 首次配置且 .env 不存在时执行，已有配置请直接编辑
cp -n .env.example .env
npm run dev
```

- 浏览器打开 **http://127.0.0.1:5173**。Vite 监听所有网卡，同一局域网也可通过本机 IP 访问，例如 **http://192.168.144.241:5173**。
- API 服务仍只监听 **http://127.0.0.1:3001**；页面请求经 Vite 代理 `/api`。
- 当前交付已经安装依赖，首次预览只需 `npm run dev`。
- 后端为 NestJS + TypeScript（strict 模式）。`npm run dev` 会监听协议源、编译 TS 并自动重启 NestJS；修改 `.env` 后仍需重启。前端支持热更新，采用 polling 兼容文件监听限制。
- 前后端端口需要空闲。若修改 `.env` 的 `PORT`，同步修改 `vite.config.js` 的代理目标。

## 在哪里填写大模型 Key

项目根目录的 **`.env`**（参考 [`.env.example`](.env.example)）：

```dotenv
DEEPSEEK_API_KEY=填写你的DeepSeek官方Key
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-flash
LLM_THINKING=enabled
LLM_REASONING_EFFORT=high
LLM_MAX_OUTPUT_TOKENS=16384
PORT=3001
```

使用官方示例的 OpenAI SDK 调用方式，`openai` 依赖已安装：

```js
const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL || "https://api.deepseek.com",
  apiKey: process.env.DEEPSEEK_API_KEY,
  maxRetries: 0,
});
const completion = await client.chat.completions.create({
  model: "deepseek-flash",
  messages: [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ],
  thinking: { type: "enabled" },
  reasoning_effort: "high",
  max_tokens: 16384,
  stream: false,
});
const content = completion.choices[0].message.content;
```

`LLM_BASE_URL` 是 SDK 的服务根地址，**不包含 `/chat/completions`**，由SDK自动拼接。模型返回正文 `content` 用于UI结构校验，`reasoning_content` 是思考过程，不展示、不当作JSON解析。输出被截断时会明确报错；预算包含思考与最终输出，默认16384，仍使用 `LLM_MAX_OUTPUT_TOKENS` 配置。可将 `LLM_THINKING=disabled` 关闭思考；启用时推理强度支持 low/high/max。

新接口**仅使用 `DEEPSEEK_API_KEY`**，不会复用旧网关的 `OPENAI_API_KEY` 或 `LLM_API_KEY`。已有旧凭证可保留在本地，但不会发给官方域名。旧 `LLM_API_URL` 不再使用。

**填写官方Key后重启后端、刷新页面，再切换「大模型问答」或「LLM生成」。** Key仅由后端读取，不返回浏览器；不要使用 `VITE_` 前缀。请求总计90秒超时，SDK自动重试关闭；组件树校验失败仍保留一次纠正请求，不使用示例冒充模型结果。

两种模式有意区分：

- **本地演示**：后端规则组织预置组件，验证完整渲染、数据与交互链路；不是实际 LLM。首次打开、切换场景或主题时自动加载此模式的示例布局，结果标签会标注来源。
- **LLM 生成**：后端调用真实模型，将组件目录、用户需求、当前筛选聚合数据/FAQ知识作为上下文发送；模型直接返回组件树。结果通过校验后保存和渲染。输出校验失败时携带具体字段错误自动纠正一次，仍失败返回 HTTP 422 和错误位置；接口调用失败直接显示错误，不使用演示结果冒充模型输出。切换场景后如选择器仍是 LLM，点击生成即可生成真实结果。

## 两个案例

### 统计分析看板（重点）

新版参考 MP 的 `packages/stats/src/pages/` 中 Session、Gm、Evaluate、CloseReason、Work/Workload 和 Faq 页面，按前端可见字段及解释建立本地模拟数据，未连接线上接口，也不宣称复刻全部 MP 后端口径。

首次运行自动创建180天的模拟接入记录及关联工单，包含三个项目、五个游戏入口、三个渠道、两个部门、五名客服。默认查询最近30天；支持7/30/90天和同长度上一周期。日期按 Asia/Shanghai 的本地业务日期，趋势按日/周切换；按周以周一为起点，首尾可能是不完整周。首次初始化后日期不会自动追加。

| 主题         | 内容                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------- |
| 运营总览     | 咨询量、人工会话、流失率、60s应答率、评价率、满意占比，配合趋势、接入结果、问题分布和绩效 |
| 会话与接待   | 接通、流失、有效会话、排队和首响；响应分布、关闭原因、服务高峰和每日明细                  |
| 工单与工作量 | 创建量、完结率、未完结和超48h；按客服/运营/研发状态统计工作量，积压优先明细               |
| 评价与质量   | 评价覆盖、五档评分、评价已解决占比、转接及常见FAQ，配合客服评价明细                       |

筛选支持项目→游戏、部门→客服联动、渠道、周期与趋势粒度。点击「应用筛选」或「重置」只调用统计查询接口，保留当前组件树与布局，更新指标、图表、明细及对比周期；即使当前选择LLM模式也不会调用模型。数据刷新后，原生成摘要改为当前后端数据事实，旧分析卡标记为待更新；主动点击「生成看板」才按所选模式重新组织布局与分析。筛选查询不新增或修改生成历史，恢复历史仍读取生成时的完整快照。切换主题先加载明确标注的本地演示，点击生成使用当前选中的模式；真实 LLM 可自由选取和组织16种指标、14种图表数据集和5类统计明细。

指标卡显示上一周期值和变化：比例变化用**百分点**，数量及平均时长用相对百分比，上一周期无基数不强行计算。无样本的比例/均值显示 **—**，计数显示0。悬停可看指标口径，也可打开「指标口径与参考」查看完整说明。

关键口径：

- 咨询量 = 人工接通 + 排队离开 + 未接通；填写信息离开另列，不混入分母。
- 有效会话 = 人工聊天消息数≥5；首次响应只统计客服已回复的人工会话。
- 60s应答率 = 首响≤60秒 / 人工会话数，未回复会话也在分母。
- 评价率 = 已评分会话 / 人工会话；满意占比 = 4、5档评分 / 已评分会话，为本项目合并派生口径。
- 评价已解决占比 = 已解决 /（已解决+未解决评价），与工单完结率分开。
- 工单统计为所选期间**创建的工单批次**、截至样本日的当前状态。上一周期工单同样取当前快照，不能解释为历史时点的积压。48h为MVP演示阈值。
- FAQ展示的是模拟咨询命中频次，不是机器人解决率；未加入缺少依据的坐席利用率等指标。

近7天「好游快爆」14–17点设置模拟压力场景，便于观察排队和首响变化；所有指标均为后端计算的模拟结果，不代表真实经营异常。咨询、评分、工单的样本量分别展示，避免混淆。

表格支持列排序、分页、导出当前明细 CSV（UTF-8 BOM，含公式文本防护）。积压明细按创建时长倒序最多展示30条，全量未完结数以指标卡为准。保留JSON查看/导出、最近20次生成历史和快照恢复；旧快照会保留原口径并提示重新生成。

建议在「LLM生成」模式尝试：

1. `分析近7天咨询流失和排队问题，先展示流失率与首响，再放接入结果、响应分布、热力图，最后给出需要复核的时段。`
2. `我要给运营组看工单积压，展示超48h数量、状态分布、客服工作量和最久未完结的明细，不要把用户评价已解决当作工单完结。`
3. `分析五档评价与评价率，比较各客服评价覆盖和解决情况，不要将未评价计为差评。`
4. `只保留咨询量、人工会话、60秒应答率、评价率四个指标和咨询趋势，生成一个简洁管理看板。`

### 用户端智能 FAQ

这是用户自己提问、AI直接解答的自助入口。**不需要人工客服介入，不展示推荐话术、客服待办或一键建单**。当前仅保留analytics统计看板和faq智能问答两个场景。

有 Key 时默认使用「大模型问答」。用户可以直接输入问题，也可选择登录异常、充值未到账、活动奖励三个示例；模型基于本地知识材料选择答案、步骤、澄清信息、相关问题或自助查询卡，生成适合当前问题的UI，而不是替人工客服生成回复。

- 登录问题：自助排查步骤、需要确认的信息、演示账号状态查询。
- 充值问题：区分支付成功与发放完成，提供演示订单状态查询。
- 活动奖励：任务/领取说明、演示活动奖励状态查询。
- 未覆盖问题：说明知识范围并继续澄清，不虚构游戏规则、到账时间或承诺已执行退款。

点击相关问题或在输入框继续提问会延续最近对话；「新问题」开启新会话，「我的问答」可恢复历史。「已解决/继续问问」反馈保存到SQLite。知识检索目前使用本地关键词与上一轮上下文，不是外部联网搜索或生产级向量知识库。

FAQ 由后端 `server/modules/faq/faq.sop.ts` 中的 SOP 分步引导：登录、充值、活动每次只展示当前一张选择卡（单选状态 → 多选排查情况 → 处理建议及适用的模拟查询）。支付失败、支付处理中或任务未完成会进入对应建议分支，不再要求无关检查。每轮的当前步骤及已选答案与生成结果一起保存到SQLite，历史恢复后可以继续；前面的问答默认收起，最终详细排查说明按需展开。

`ChoiceList` 的 `single` 表示单选、`multiple` 表示多选；选项通过组件 props 提供。点击「下一步」后，标题及所选文字作为补充提问提交，后端按已保存的当前步骤验证选项及顺序，拒绝跳步和重复提交，成功生成后才保存推进。输入普通追问可以继续讨论当前步骤，不会自动跳过。多选可选择「暂未进行上述检查」，该项与其他选项互斥。模型只表达当前步骤，不能改写SOP选项、提前生成查询或后续问题。查询仅在适用的解答阶段开放。请求失败保留当前选择供重试。本地示例与大模型共用同一SOP。

自助查询只支持固定演示编号：订单 `DEMO-PAY-198`、活动 `DEMO-REWARD-01`、账号 `DEMO-ACCOUNT-01`。查询卡可填入示例编号，结果由后端返回；不查询真实支付、账号，也不执行退款、充值、领奖或账号变更。

本地示例需要用户主动选择，明确标记为规则演示；真实模型调用失败会显示错误，不自动降级冒充模型生成。

### MP mock 数据参考

参考文件位于 MP 的 `packages/stats/src/mock/`：

| 文件                   | 使用方式                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------ |
| session.ts / common.ts | 好游快爆、4399游戏、游戏店；好游快爆、生死狙击、火线精英、蛋仔派对、游戏店客服等名称 |
| work.ts                | 功能异常、充值不到账、闪退卡死、封禁申诉、活动异常等分类，以及工单状态               |
| evaluate.ts            | 参考15条评价中五档计数 `[2,1,4,3,5]` 的分布特征                                      |
| session.ts             | 参考人工接通72、排队离开5、未接通1、填写信息离开1及有效会话19的示例特征              |
| faq.ts                 | 保留「付费,退款,充值」示例主题及频次19的来源记录                                     |

精选参考保存在 `shared/mpMock.js`，可独立运行，不依赖MP仓库；不复制原mock中的员工姓名、邮箱、账号或图片地址。项目与游戏的关联为本项目演示映射，部门、客服别名、渠道、时间序列和FAQ自助知识是本地演示内容。

原mock的部分汇总字段并不满足当前页面定义，因此只参考类别和分布，所有数量/比例从明细重新计算，不把不一致汇总直接拼进看板。升级时会对本项目原有的分析模拟表做一次幂等迁移，更新项目、游戏、分类和模拟分布；历史快照、待办、跟进记录、用户Key保持不变。历史筛选的旧名称有兼容映射。

## 架构与目录

```text
用户需求 + 当前业务上下文
  → NestJS Controller → Service /api/generate
  → 自定义完整快照 promptTemplate + catalog.prompt() → OpenAI SDK → DeepSeek Chat Completions
  → JSON / Zod / 数据源白名单 / 组件树校验
  → SQLite 保存完整快照
  → React Renderer + defineRegistry
  → Ant Design / ECharts 组件（读取后端聚合数据）
```

```text
src/
  main.tsx                        前端入口与全局Provider
  app/
    App.tsx                       工作台布局、场景导航及生成面板
    store.ts                      Redux工作空间状态与筛选
  features/
    analytics/components/
      DashboardControls.tsx       统计主题、筛选及口径说明
      MetricView.tsx              指标卡与上一周期对比
      ChartView.tsx               ECharts图表
      DataTableView.tsx           明细表、分页与CSV导出
    faq/
      FaqPage.tsx                 问答、历史与反馈
      components/FaqWidgets.tsx   答案、自助查询、单选多选及相关问题
      context/FaqContext.ts       当前FAQ回答与追问上下文
  components/json-render/
    registry.tsx                  11种业务组件的注册与布局映射
    DataContext.ts                后端数据上下文
    InfoListView.tsx              步骤、说明及时间线
    InsightView.tsx               生成分析及筛选后过期状态
  lib/
    api.ts                        HTTP请求封装
    export.ts                     CSV下载
  styles/index.css                全局样式及响应式布局
shared/analytics.js     指标定义、图表数据源、明细列与主题
shared/csv.js           CSV编码与公式文本防护
shared/catalog.js       分场景组件目录、LLM 提示词和校验
shared/faq.js           示例提问与自助查询定义
shared/mpMock.js        精选MP mock参考（无员工个人信息）
scripts/export-protocol.mjs 构建阶段导出语言无关的UI协议
protocol/               JSON Schema、组件目录、规则、提示词和版本清单
server/
  main.ts               .env加载及NestJS启动
  app.ts                应用工厂、错误处理、CORS及可选静态托管
  app.module.ts         根模块，组合数据库和业务模块
  tsconfig.json         编辑器自动发现入口，继承根tsconfig.server.json
  common/filters/       统一API异常处理
  database/
    database.module.ts  全局数据库模块
    database.service.ts SQLite访问及关闭生命周期
    data.ts             SQLite初始化与统计数据入口
    migrations/         MP mock参考的幂等数据迁移
  generation/
    generate.ts         真实模型调用及本地演示生成
    protocol.ts         消费构建协议，AJV及树结构校验
    model.ts            DeepSeek配置及Chat正文解析
  modules/
    studio/             统计生成与历史接口
      studio.module.ts / studio.controller.ts / studio.service.ts
      dto/studio.dto.ts 请求Schema及TypeScript DTO类型
    faq/                问答、自助查询和反馈
      faq.module.ts / faq.controller.ts / faq.service.ts
      faq.engine.ts     知识检索、上下文、问答及演示工具
      faq.sop.ts        后端SOP定义、分支、步骤推进及模型输出约束
      dto/faq.dto.ts    FAQ请求Schema及TypeScript DTO类型
    analytics/
      analytics.module.ts / analytics.controller.ts / analytics.service.ts
                                 仅查询数据的API，不调用模型
      dto/analytics.dto.ts       统计筛选校验，供生成和查询共同使用
      analytics.query.ts         会话/工单初始化与统计聚合
tests/studio.test.js     聚合、协议、API持久化、模型接口合约测试
data/studio.sqlite      首启自动创建，不纳入 Git
```

技术栈尽量贴近 MP：React、TypeScript、Ant Design 5、Redux（Toolkit）。为满足当前 json-render 0.23.2 的 peer dependency，使用 **React 19.2+**，未强装 React 18；Ant Design 已加载 React 19 兼容补丁。独立 MVP 使用 Vite 便于本地启动，避免迁入整个 MP Webpack/Lerna 配置。图表使用 ECharts 6.1，已避开旧版依赖的已知漏洞。

LLM 只能从注册的业务组件选择结构。真实数值由后端绑定，模型不能改写指标值；但分析文本仍可能有模型误判，需要人工核对。后端拒绝未知组件、非法数据源、类型不匹配、循环、重复引用、孤立节点及过深布局；不接受模型脚本、任意 HTML 或网络动作。业务动作由固定组件调用固定 API。

## 校验与生产构建

```bash
npm test
npm run build
npm start
```

升级会在同一个SQLite中新增 `analytics_sessions_v2` 与 `analytics_work_v2`，不删除旧表、生成历史、待办、跟进工单或模型配置。

构建后 `npm start` 在 **http://127.0.0.1:3001** 同时提供静态页面和 API，无需启动 Vite。测试使用临时目录中的独立 SQLite，不修改应用数据。模型接口测试使用本地模拟供应商验证请求与响应链路，不消耗真实 Key；接入实际供应商后还需自行运行真实生成验收。

## 构建协议与前后端独立部署

前后端分离本身不强制导出协议；当后端是PHP、无法直接导入前端Zod/JS定义时，应在构建阶段导出语言无关的UI协议，避免手动维护两套组件定义。本项目保留 `shared/catalog.js` 为组件定义源，`shared/protocolRules.js` 为场景和树约束源。

```bash
npm run protocol:export # 只生成协议，不启动后端、不读Key、不调用模型
npm run build:web       # 导出协议、检查前端TS、生成dist/
npm run build:server    # 导出协议、严格检查并编译后端到build/
npm run build           # 完整构建
```

产物在 `protocol/`，包含 `components.json`、两个场景各自的 `*.schema.json` / `*.prompt.txt`、`rules.json`、`manifest.json`。Schema使用JSON Schema 2020-12，限制组件props、场景组件/数据源及节点结构；规则文件补充根节点、深度、可达性、循环、重复引用、图表匹配和上下文动作白名单。版本为2.1.0，新增FAQ选择列表组件，manifest用SHA-256记录各产物内容，不包含时间戳，相同源可重复生成相同文件。

NestJS运行时实际读取这组产物，通过AJV校验和树规则检查后才保存结果。PHP端也应消费同一个协议包，先用场景提示词请求模型，再做Schema校验和树/上下文校验；详细步骤见 [protocol/README.md](protocol/README.md)。这些是**生成式UI协议**，不替代HTTP API文档，也不包含真实用户数据或Key。修改组件后重新构建，并将协议包与前端版本一起发布；不要手改生成文件。

前端可单独托管 `dist/`，后端可独立运行：

- 默认使用相对地址 `/api`，开发时经Vite代理，生产可经反向代理。
- 跨域部署时，前端构建前设置 `VITE_API_BASE_URL=https://api.example.com/api`；这是构建时变量。
- NestJS设置 `CORS_ORIGINS=https://app.example.com`，多个来源用英文逗号分隔，重启后生效。
- 后端部署携带 `build/`、`protocol/`、生产依赖及环境配置，从项目根目录执行 `npm start`。可用 `UI_PROTOCOL_DIR` 指定协议包路径。只部署API时不放 `dist/`；若同目录存在 `dist/`，仍支持原先的同源静态托管。

## 给Spring开发者的代码导航

`@Module` 对应按功能组织的配置与组件注册；`@Controller` / `@Get` / `@Post` 对应Controller与请求映射；`@Injectable` Service通过构造函数注入。各业务模块的 `dto/` 定义请求类型及运行时Zod校验，`ApiExceptionFilter` 统一输出 `{error}`，`DatabaseService` 封装SQLite访问与应用关闭生命周期。NestJS使用默认Express适配器，业务路由已全部改为Nest控制器。

后端源码全部为 `.ts`，`server/tsconfig.json` 继承 `tsconfig.server.json`，编辑器与构建共用装饰器、元数据和strict配置；现有模拟数据及模型上下文的部分动态字段保留显式 `any`，新增HTTP输入从 `unknown` 校验后进入Service。SQLite文件位置、表及历史记录沿用原项目，不做数据库重建。

编辑器通过就近的标准文件名 `tsconfig.json` 识别项目，构建脚本则可用 `tsc -p` 指定其他文件名。此前只有根目录的 `tsconfig.server.json`，构建可以正常工作，但编辑器可能将server文件放入未启用旧版装饰器的项目，出现TS1241（2个参数与3个参数不匹配）。现已增加 `server/tsconfig.json`，自动继承 `experimentalDecorators: true` 和 `emitDecoratorMetadata: true`。若编辑器保留旧诊断，执行一次“TypeScript: Restart TS Server”。

## API

| 接口                             | 用途                                                 |
| -------------------------------- | ---------------------------------------------------- |
| GET /api/config                  | 模型配置状态、统计筛选及组件数量，不含Key            |
| POST /api/analytics/query        | filters → 统计数据，只查询不生成布局、不调用模型     |
| POST /api/generate               | scene=analytics / prompt / mode / filters → 生成快照 |
| GET /api/history?scene=analytics | 最近20次统计生成                                     |
| GET /api/history/:id             | 恢复当前支持场景的快照，包含当时数据                 |
| POST /api/faq/ask                | FAQ提问与追问                                        |
| GET /api/faq/threads             | 最近问答会话                                         |
| GET /api/faq/threads/:id         | 恢复问答会话                                         |
| POST /api/faq/tools              | 当前回答允许的只读演示查询                           |
| POST /api/faq/feedback           | 保存回答是否解决问题                                 |

旧人工辅助场景及话术、待办、跟进接口已移除，旧场景请求返回400，旧操作接口返回404。现有SQLite中的旧记录保留，但无法经当前历史接口恢复旧场景。移除组件及场景属于协议不兼容变更，协议已升级为2.0.0，前端、NestJS与PHP端协议包需同步发布。

这是个人本地 MVP，服务绑定 127.0.0.1，未实现登录、租户隔离、权限审计、生产限流或真实业务连接器。不要直接将当前服务暴露到公网。真实模式会将当前演示上下文发送给所配置的模型服务。未来接入真实客服数据时，需要增加权限控制与数据脱敏。

## 模型输出校验问题修复

json-render 默认提示词要求逐行 JSON Patch，而本项目接收完整 JSON 快照。现已通过自定义 schema 的 promptTemplate 统一协议，并从真实组件定义生成含必填项、枚举和长度限制的 JSON Schema，避免叠加互相冲突的指令。无效组件、跨场景数据、循环等校验仍保留；不会通过放宽安全边界接受错误输出。

组件树校验失败会携带具体节点/字段错误进行一次模型纠正，仍无效则返回 422；不回退到演示模板。一次生成最多调用两次模型（仍受总计90秒超时限制）。模型调用合约通过本地模拟供应商验证；任意真实需求的生成质量仍需实际供应商验收。开发模式下修改后端源码会自动编译和重启。

## FAQ 接口及验证边界

- `POST /api/faq/ask`：question、mode（默认llm）、可选threadId，返回生成式UI及会话ID。
- `GET /api/faq/threads` / `GET /api/faq/threads/:id`：最近问答与恢复对话。
- `POST /api/faq/tools`：generationId、action、value，只执行当前回答允许的只读演示查询。
- `POST /api/faq/feedback`：generationId、solved，保存用户是否解决的反馈。

本地FAQ功能、持久化和SDK调用合约已验证。旧网关曾返回openresty HTML403；现已切换官方DeepSeek接口，该旧错误不代表官方接口的状态。当前 `DEEPSEEK_API_KEY` 尚未填写，因此此次未进行官方接口真实鉴权及生成质量验收；填写后可直接重启验证。
