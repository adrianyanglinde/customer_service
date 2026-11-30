# Service Studio UI 协议包

这是构建阶段产物，供NestJS及PHP等后端消费。运行 `npm run protocol:export` 或任一build命令重新生成。组件源在 `shared/catalog.js`，语义规则源在 `shared/protocolRules.js`，提示词业务约束源在 `shared/promptRules.js`。请修改源文件后重新导出。

| 文件                                    | 用途                                              |
| --------------------------------------- | ------------------------------------------------- |
| manifest.json                           | 协议名称、语义版本、Schema方言、各产物SHA-256     |
| components.json                         | 所有组件的props JSON Schema、说明及是否允许子节点 |
| analytics.schema.json / faq.schema.json | 两种场景的完整模型输出Schema                      |
| analytics.prompt.txt / faq.prompt.txt   | 对应场景的系统提示词                              |
| rules.json                              | Schema以外的语义与权限约束                        |

## PHP端接入顺序

1. 随发布部署完整协议包，检查manifest协议名及支持的版本。可用PHP `hash_file('sha256', $path)` 对比manifest中的文件摘要，发现混合版本则拒绝加载。摘要用于检测意外变更，不是签名。
2. 仅由服务端根据业务选择analytics或faq，不能让用户指定任意文件路径。读取对应prompt作为模型system消息，将用户需求和业务context作为user消息；Key始终保留在服务端。
3. 解析模型正文为完整JSON对象，使用支持 **JSON Schema Draft 2020-12** 的PHP验证库，按场景Schema校验。不能只验证顶层字段或仅使用components.json；拒绝多余字段、非法枚举和不匹配的props。
4. 按rules.json验证树：节点数≤maxNodes；root存在且类型为rootType；从root以深度0开始DFS；深度≤maxDepth；不存在循环、重复父引用、缺失引用或不可达节点；仅containers允许非空children；检查scene.components、scene.datasets及scene.requiredComponents。
5. 检查Chart的dataset/kind是否在chartKinds允许组合中，DataTable.dataset是否在tableDatasets中。根据choiceLists检查ChoiceList选项去除首尾空白后非空且互不重复。根据contextConstraints，将SelfService.action与**本次后端知识检索结果**的context.allowedActions比较。该白名单由服务端产生，不能使用模型回传值。
6. 校验通过后由后端绑定并保存真实业务数据，返回前端Renderer。模型只能选择组件和数据源，不拥有退款、账号变更等执行权限。调用自助查询API时仍需再次验证当前生成记录允许的动作。

Schema不能完整表达图结构及动态权限，步骤4—6必须由PHP实现。可参考本仓库 `shared/protocolRules.js` 的validateTree，以及 `server/generation/protocol.ts` 的协议消费方式。

FAQ的分步业务流程另由后端SOP控制，不属于通用UI协议。当前NestJS实现在 `server/modules/faq/faq.sop.ts`：保存当前步骤和已选答案，每次只允许当前选择题，按分支推进，解答阶段才开放适用查询。PHP若接入相同分步体验，也需实现对应状态保存与推进校验，并提供context.sop；不能只依靠提示词或rules.json推进业务流程。

## 部署与版本

将前端dist/发布到静态站点，把protocol/作为后端部署资源。二者来自同一次构建。该协议描述生成式UI输出，不是HTTP API的OpenAPI文档，不包含业务数据、Key或前端可执行代码。

当前版本2.1.0：新增FAQ专用ChoiceList（single单选、multiple多选），props包含title、description、mode、options（2至8条）、submitLabel；确认后以用户补充提问继续原会话。2.0.0已移除旧人工辅助场景及其专用组件。前后端与协议包需同步发布；修改已有必填字段、组件或枚举等不兼容协议时应提升主版本，并同步更新导出脚本和后端支持范围。不要直接编辑JSON或prompt产物。相同源文件生成的内容及摘要保持一致。
