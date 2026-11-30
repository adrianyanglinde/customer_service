# MVP 交付进度

更新日期：2026-11-30。当前目录尚未初始化 Git，原有 AGENTS.md 未修改。

## 已完成

- React + TypeScript + Ant Design 5 前端；Redux Toolkit 工作空间状态。
- UI 使用 Ant Design Menu、Card、Statistic、Alert、Table、Input、Select、Segmented、Modal、Drawer、Checkbox 及 App 消息上下文。
- NestJS + TypeScript strict 后端；Node 内置 SQLite 保存演示工单、生成快照、跟进工单和待办。
- 当前入口已改为用户端智能FAQ：自助提问、连续追问、只读模拟查询、问答历史与解决反馈。原人工辅助仅保留兼容接口。
- 统计重点案例：四个主题、16项指标，MP mock项目/游戏/分类与分布参考，多维筛选、上一周期对比与CSV导出。
- 真实 LLM 路径：组件目录 → OpenAI SDK / DeepSeek Chat Completions → 结构/组件/数据源校验 → json-render Renderer。
- 明确区分本地规则演示和 LLM 生成；真实请求失败不自动使用模板冒充。
- 历史快照恢复、JSON 查看与导出；后端 Key 配置说明。
- 已安装依赖及锁文件；根目录 .env 已创建，用户已完成 Key 配置（凭证不记录）；README.md 提供启动与生产运行说明。

## 验收证据

- `npm test`：18 项测试通过。覆盖统计聚合、案例与组件协议、恶意/无效组件树、历史/工单/待办持久化、模拟模型供应商接口合约。
- `npm run build`：TypeScript 检查和 Vite 生产构建通过。
- 本地前端 HTTP 200；NestJS 生产 HTML 和构建 JS 资源 HTTP 200。
- 浏览器确认 6 项指标及图表渲染，Ant Design Menu/Card/Statistic 已生效。
- 浏览器验证账号、充值、重复投诉案例；充值跟进工单已保存，可由 API 查询。
- 1440px 桌面及浏览器实际 500px 窄屏视口无横向溢出。
- 安装完成时 npm audit 报告 0 vulnerabilities；ECharts 已使用 6.1 版本。

## 明确的验证边界

- 接口合约测试使用本地模拟供应商；本次修复另外通过真实 DeepSeek 接口验证了精简统计看板及充值客服面板，两者首次生成均通过校验。其他任意需求的生成质量仍需按实际使用验证。
- 生产构建有大文件体积提示（主 JS 约 1.85MB，gzip 约 600KB），以及上游 Zod 注释注解提示；均不阻止构建。后续可继续按场景拆包。
- 当前为个人本地 MVP，业务数据为模拟，不含真实聊天、支付、退款、登录或权限系统。

下一步使用：编辑根目录 .env，填写 DEEPSEEK_API_KEY / LLM_BASE_URL / LLM_MODEL，运行 `npm run dev`，打开 http://127.0.0.1:5173，切换「LLM 生成」。无需继续补写功能代码即可开始验收。

## 供应商接口适配

- 已切换到 `https://openai.5054399.com/deepseek/responses`，默认模型 `deepseek-v4-flash`。
- 请求使用字符串 input、max_output_tokens、stream:false；Bearer Key 读取 OPENAI_API_KEY（兼容原 LLM_API_KEY）。
- 响应读取 output/message/output_text，兼容顶层 output_text；明确处理拒绝、截断和失败状态。
- .env、.env.example、页面配置提示及 README 已同步；未发送真实供应商请求。

适配后验证：6 项自动化测试通过，TypeScript 检查与生产构建通过；真实供应商鉴权及输出质量仍待用户填写 Key 后验证。

## UI 配色

主色已切换为 Ant Design 默认蓝色 #1677ff。菜单使用默认选中态，生成面板、图表、徽标及 favicon 同步为蓝色体系，中性色使用灰色。

## 输出校验修复

- 发现默认 catalog.prompt() 的 JSON Patch 协议与完整对象校验冲突；改用自定义快照 promptTemplate。
- 提示词基于组件真实 JSON Schema 描述枚举、必填项和长度；各组件数据源目录收窄到合法集合。
- 校验失败提供具体节点/字段错误，自动纠正一次；最终失败返回422，保留白名单和树结构安全约束。
- 7项自动化测试通过，TypeScript 与生产构建通过。真实 DeepSeek 的统计和客服场景均首次生成成功。未修改用户 Key。

## MP参考统计看板 v2

- 只读参考MP的Session、Gm、Evaluate、CloseReason、Work/Workload及Faq页面；MP仓库文件未修改。
- 四主题：运营总览、会话与接待、工单与工作量、评价与质量。16项有口径的指标、14种图表数据源和5类统计明细。
- 新增180天模拟会话与工单表，保留旧数据、历史、待办、跟进工单及用户模型配置。仅为模拟数据，不接线上接口。
- 支持项目/游戏、部门/客服联动、渠道、7/30/90天、按日/周和同长度上一周期；比例差用百分点，零分母显示无样本。
- 按期间创建工单的当前状态统计客服/运营/研发工作量；48h为演示阈值，不声称历史时点积压。
- 表格支持排序、分页和CSV导出；新增CSV中文与公式防护测试。
- 11项自动化测试通过；生产构建通过；真实DeepSeek首次生成成功选择了workload、workStatus、workTrend、workTypes及backlog。
- 浏览器确认主题切换、16项口径说明与表格导出入口；验收使用独立3101端口，未干扰用户原服务。

升级后请重启 `npm run dev`。首次打开和切换主题展示明确标注的本地演示，点击「生成看板」可使用LLM重新组织。

最终检查：11项测试通过，生产构建通过；浏览器500px窄屏无横向溢出，控制台无报错。原MP仓库git status保持干净。

## 当前任务续接与验收：智能FAQ + MP mock

- 已将可见客服辅助入口替换为面向用户的智能FAQ，不再展示人工话术、待办和建单。
- 新增Answer、SelfService、RelatedQuestions三种组件；FAQ目录拒绝人工/统计组件，SelfService仅允许检索知识中准许的动作。
- 问题→本地知识检索及最近对话→大模型生成完整UI→校验→持久化。可继续追问、恢复历史、反馈已解决与否。
- 本地浏览器验证订单查询成功、两轮追问显示两组生成式UI、无人工流程和窄屏横向溢出。
- 精选MP mock项目/游戏/分类及会话、评分分布；幂等更新本项目分析模拟表，保留历史记录与Key，不修改MP仓库。
- 15项自动化测试通过，生产构建通过。FAQ的真实供应商验收暂受阻：重读.env后最小请求仍返回HTTP403，content-type=text/html、server=openresty；并非已拿到模型响应后的结构校验错误。未自动回退到本地示例。
- README已更新FAQ使用说明、演示编号、数据来源和验证边界。

剩余真实模型质量验收需供应商恢复访问后进行；本地功能代码已实现，不需要用户重新填写或提供Key给助手。

本次最终验收：15项回归测试和生产构建通过；桌面及窄屏FAQ无横向溢出，订单模拟查询和两轮追问在浏览器成功。用户要求再次重试供应商后，最小请求仍为openresty HTML 403，真实FAQ质量验收未冒充通过。

## 最新接口切换：DeepSeek官方SDK示例

- 安装openai SDK，使用 `new OpenAI({baseURL:'https://api.deepseek.com',apiKey:DEEPSEEK_API_KEY})` 和 `chat.completions.create`。
- 默认模型deepseek-flash，thinking.enabled、reasoning_effort.high、stream:false；预算max_tokens默认16384。
- 解析choices[0].message.content，思考内容不渲染；length/拒绝/空正文有明确错误。SDK自动重试关闭，应用层保留一次结构纠正。
- 新Key独立读取，不把旧网关凭证发送至新域名；旧凭证未删除。更新.env、.env.example、页面配置提示和README。
- 15项测试通过（含SDK实际HTTP合约和不复用旧Key），依赖安装审计0漏洞。当前官方DEEPSEEK_API_KEY为空，未调用官方真实接口；旧403属于原网关历史记录。

## 2026-11-30：构建协议导出与NestJS迁移

- 本地后端从Express路由迁移为NestJS + TypeScript strict，分为Controller、Service、DTO、功能Module和数据库服务，保留全部API及原SQLite数据。
- 构建时从组件目录导出JSON Schema 2020-12、模型提示词、树/场景规则及带SHA-256的版本清单。NestJS运行时通过AJV消费导出的协议，不再依赖前端catalog。
- 增加前端独立API地址、后端来源白名单、协议包路径配置及协议源码监听。
- 新增协议完整性、前后端校验一致性、HTTP错误与请求体限制回归测试；原15项回归测试已在迁移后通过。

最终验收：18项测试全部通过，`npm run build`通过；生产构建页面、SPA深链接、JS静态资源、API、CORS及未知API JSON 404验证通过。测试与生产冒烟使用临时SQLite，不修改应用数据；未调用真实模型。构建仍有既有的大包与上游Zod注解提示。

## 2026-11-30：后端目录整理与编辑器装饰器诊断修复

- server按业务组织为modules/studio、modules/faq、modules/analytics，通用功能归入generation、database、common/filters；拆分业务Module及FAQ DTO，数据库注入服务单独成文件。
- 同步更新全部相对导入、测试动态导入及文档，入口与启动命令保持原路径。
- 新增server/tsconfig.json继承根tsconfig.server.json，使编辑器自动发现后端项目并加载旧版装饰器和元数据选项，解决TS1241。
- 验证：后端构建通过；server/tsconfig.json无输出类型检查通过；18项回归全部通过；使用TypeScript tsserver分别打开两个控制器，确认加载server/tsconfig.json且语义诊断为空。

## 2026-11-30：移除旧人工辅助场景并整理前端目录

- 运行时仅保留analytics与faq；清理旧场景DTO、案例上下文、规则生成、提示词、话术/建单组件、待办及跟进接口。旧数据库记录保留，当前接口不再暴露旧场景。
- 协议升级2.0.0，删除两个旧场景协议文件，组件目录与Schema移除人工专用组件及数据源。
- 前端按app、features/analytics、features/faq、components/json-render、lib、styles整理；图表、指标卡、数据表、信息列表拆为独立组件。
- 完整构建和18项回归全部通过；覆盖旧场景及caseId请求拒绝、旧接口404、旧快照隐藏和数据留存、协议包仅含两种场景。
- 浏览器验证生产构建：菜单仅统计和FAQ；统计显示6项指标、4幅图和2张表；FAQ示例回答和演示订单查询成功；无旧操作控件、无横向溢出，控制台无错误。使用临时SQLite，未调用真实模型。

## 2026-11-30：筛选查询与AI生成分离

- 修复应用筛选与生成按钮共用/api/generate的问题。新增AnalyticsModule及POST /api/analytics/query，仅查询聚合数据，不读模型配置、不调用模型、不新增生成历史。
- 前端应用筛选和重置只替换当前快照的context，保留生成记录ID和output.spec，保持布局及组件树不变；查询与生成使用不同加载提示。
- 数据刷新后显示当前后端事实，旧生成分析显示“分析待更新”；用户主动生成时才重新组织布局与分析。
- 完整构建通过；19项测试通过，新增验证已配置模型时筛选仍为零模型请求、数据符合筛选、参数校验正确且历史快照不变。
- 浏览器验证：30天→7天咨询量3104→785；筛选及LLM模式下重置均只请求/api/analytics/query，组件树及根DOM保持不变，无生成请求、无控制台错误。使用临时SQLite，不调用真实模型。
