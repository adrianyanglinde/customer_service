import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
process.env.UI_PROTOCOL_DIR = fileURLToPath(
  new URL("../protocol", import.meta.url),
);
// Keep test SQLite outside the actual app data directory.
process.chdir(mkdtempSync(join(tmpdir(), "service-studio-test-")));
const { createApp } = await import("../build/server/app.js");
const app = await createApp({ staticFiles: false, logger: false });
const { analytics, db } = await import("../build/server/database/data.js");
const { demoGeneration, generate } =
  await import("../build/server/generation/generate.js");
const { validateGeneration } = await import("../shared/catalog.js");
await app.listen(0, "127.0.0.1");
const server = app.getHttpServer();
const base = `http://127.0.0.1:${server.address().port}`;
async function request(path, body) {
  const response = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}
async function finishFaqSop(response) {
  const { choiceFollowup } = await import("../shared/faq.js");
  for (let i = 0; i < 5 && response.data.context.sop?.currentChoice; i++) {
    const choice = response.data.context.sop.currentChoice;
    response = await request("/api/faq/ask", {
      question: choiceFollowup(choice.title, [choice.options[0]]),
      mode: "demo",
      threadId: response.data.threadId,
    });
    assert.equal(response.status, 200);
  }
  return response;
}
after(async () => {
  await app.close();
});

test("聚合值与 SQLite 原始记录一致，筛选不跨范围", () => {
  const all = analytics({ days: 90 }),
    last = analytics({ days: 7, channel: "在线客服", project: "好游快爆" });
  assert.equal(
    all.metrics.total.value,
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM analytics_sessions_v2 WHERE date>=? AND date<=? AND outcome!='info_left'",
      )
      .get(all.range.start, all.range.end).n,
  );
  assert.equal(
    all.datasets.channels.reduce((n, r) => n + r.value, 0),
    all.sampleSize,
  );
  assert.equal(
    all.datasets.trend.reduce((n, r) => n + r.value, 0),
    all.sampleSize,
  );
  assert.ok(last.sampleSize < all.sampleSize);
  assert.deepEqual(
    last.datasets.channels.map((r) => r.name),
    ["在线客服"],
  );
  assert.ok(last.datasets.backlog.every((r) => r.project === "好游快爆"));
  assert.throws(() => analytics({ days: 10000 }));
});
test("FAQ示例与两种统计布局通过组件白名单校验", async () => {
  const { faqContext } =
    await import("../build/server/modules/faq/faq.engine.js");
  for (const question of ["登录不了", "充值没到账", "活动奖励怎么领取"])
    assert.ok(demoGeneration("faq", question, faqContext(question)).spec.root);
  const c = analytics({ days: 30 });
  const full = demoGeneration("analytics", "展示完整看板", c),
    small = demoGeneration("analytics", "只展示指标", c);
  assert.ok(
    Object.keys(full.spec.elements).length >
      Object.keys(small.spec.elements).length,
  );
});
test("拒绝未知组件、循环、重复引用和跨场景数据", () => {
  const make = () => ({
    title: "x",
    summary: "x",
    spec: {
      root: "root",
      elements: {
        root: { type: "Grid", props: { columns: "one" }, children: ["x"] },
        x: {
          type: "Chart",
          props: {
            title: "x",
            description: "x",
            dataset: "trend",
            kind: "line",
          },
          children: [],
        },
      },
    },
  });
  let p = make();
  p.spec.elements.x.type = "script";
  assert.throws(() => validateGeneration(p, "analytics"));
  p = make();
  p.spec.elements.root.children = ["root"];
  assert.throws(() => validateGeneration(p, "analytics"));
  p = make();
  p.spec.elements.root.children = ["x", "x"];
  assert.throws(() => validateGeneration(p, "analytics"));
  p = make();
  p.spec.elements.x.props.dataset = "order";
  assert.throws(() => validateGeneration(p, "analytics"));
});
test("统计快照保存恢复，已移除的场景和旧操作接口不可访问", async () => {
  const result = await request("/api/generate", {
    scene: "analytics",
    mode: "demo",
    prompt: "只展示指标",
  });
  assert.equal(result.status, 200);
  const restored = await request("/api/history/" + result.data.id);
  assert.equal(restored.data.output.title, result.data.output.title);
  assert.ok(
    (await request("/api/history")).data.some(
      (row) => row.id === result.data.id,
    ),
  );
  assert.equal((await request("/api/generate", { scene: "bad" })).status, 400);
  assert.equal(
    (
      await request("/api/generate", {
        scene: "assistant",
        mode: "demo",
        prompt: "旧人工场景",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/generate", {
        scene: "analytics",
        mode: "demo",
        prompt: "x",
        caseId: "payment",
      })
    ).status,
    400,
  );
  assert.equal((await request("/api/history?scene=assistant")).status, 400);
  for (const path of ["/api/followups", "/api/tasks"]) {
    assert.equal(
      (await request(path, { generationId: result.data.id })).status,
      404,
    );
    assert.equal((await request(path)).status, 404);
  }
  const legacyId = "00000000-0000-4000-8000-000000000001";
  db.prepare("INSERT INTO generations VALUES(?,?,?,?,?)").run(
    legacyId,
    "assistant",
    "旧记录",
    JSON.stringify({ id: legacyId, scene: "assistant" }),
    new Date().toISOString(),
  );
  assert.equal((await request("/api/history/" + legacyId)).status, 404);
  assert.ok(
    !(await request("/api/history")).data.some((row) => row.id === legacyId),
  );
  assert.ok(db.prepare("SELECT id FROM generations WHERE id=?").get(legacyId));
  const config = (await request("/api/config")).data;
  assert.ok(!Object.hasOwn(config, "cases"));
  assert.equal(config.components, 11);
});
test("OpenAI SDK按DeepSeek官方协议请求并仅解析正文，修复和错误处理不静默降级", async () => {
  const context = analytics({ days: 7 }),
    expected = demoGeneration("analytics", "只展示指标", context);
  const completion = (content) => ({
    id: "test-completion",
    choices: [
      {
        index: 0,
        finish_reason: "stop",
        message: {
          role: "assistant",
          content,
          reasoning_content: "internal reasoning must not render",
        },
      },
    ],
  });
  let received,
    requests = 0,
    queue = [],
    reply = completion(JSON.stringify(expected)),
    status = 200,
    contentType = "application/json";
  const upstream = createServer(async (req, res) => {
    let text = "";
    for await (const part of req) text += part;
    received = {
      url: req.url,
      auth: req.headers.authorization,
      body: JSON.parse(text),
    };
    requests++;
    res.statusCode = status;
    res.setHeader("Content-Type", contentType);
    res.end(JSON.stringify(queue.length ? queue.shift() : reply));
  });
  upstream.listen(0, "127.0.0.1");
  await new Promise((resolve) => upstream.once("listening", resolve));
  const keys = [
    "DEEPSEEK_API_KEY",
    "OPENAI_API_KEY",
    "LLM_API_KEY",
    "LLM_BASE_URL",
    "LLM_MODEL",
    "LLM_MAX_OUTPUT_TOKENS",
    "LLM_THINKING",
    "LLM_REASONING_EFFORT",
  ];
  const old = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    DEEPSEEK_API_KEY: "test-only-placeholder",
    LLM_BASE_URL: `http://127.0.0.1:${upstream.address().port}`,
    LLM_MODEL: "deepseek-flash",
    LLM_MAX_OUTPUT_TOKENS: "8192",
    LLM_THINKING: "enabled",
    LLM_REASONING_EFFORT: "high",
  });
  try {
    const result = await generate("analytics", "只展示指标", context, "llm");
    assert.equal(result.source, "llm");
    assert.deepEqual(result.output, expected);
    assert.equal(received.url, "/chat/completions");
    assert.equal(received.auth, "Bearer test-only-placeholder");
    assert.equal(received.body.model, "deepseek-flash");
    assert.equal(received.body.stream, false);
    assert.equal(received.body.max_tokens, 8192);
    assert.deepEqual(received.body.thinking, { type: "enabled" });
    assert.equal(received.body.reasoning_effort, "high");
    assert.equal(received.body.input, undefined);
    assert.equal(received.body.max_output_tokens, undefined);
    assert.match(
      received.body.messages[0].content,
      /只返回一个完整的 JSON 对象/,
    );
    assert.match(received.body.messages[1].content, /只展示指标/);
    assert.doesNotMatch(
      received.body.messages[0].content,
      /OUTPUT FORMAT \(JSONL|Output ONLY JSONL patches/,
    );
    const malformed = structuredClone(expected);
    delete Object.values(malformed.spec.elements).find(
      (n) => n.type === "Metric",
    ).props.label;
    queue = [
      completion(JSON.stringify(malformed)),
      completion(JSON.stringify(expected)),
    ];
    const repaired = await generate("analytics", "只展示指标", context, "llm");
    assert.equal(repaired.attempts, 2);
    assert.deepEqual(repaired.output, expected);
    assert.match(received.body.messages[1].content, /上一次输出校验失败/);
    assert.match(received.body.messages[1].content, /props.*label/);
    const { faqContext } =
      await import("../build/server/modules/faq/faq.engine.js");
    const faq = faqContext("充值未到账"),
      expectedFaq = demoGeneration("faq", "充值未到账", faq);
    reply = completion(JSON.stringify(expectedFaq));
    const faqResult = await generate("faq", "充值未到账", faq, "llm");
    assert.equal(faqResult.source, "llm");
    assert.deepEqual(faqResult.output, expectedFaq);
    assert.match(received.body.messages[1].content, /audience.*end-user/);
    assert.doesNotMatch(
      received.body.messages[0].content,
      /'TicketAction':|"TicketAction":|"Reply":|"Metric":/,
    );
    reply = completion("not-json");
    const before = requests;
    await assert.rejects(
      () => generate("analytics", "x", context, "llm"),
      (e) => e.status === 422 && /输出不是单个完整 JSON 对象/.test(e.message),
    );
    assert.equal(requests - before, 2);
    reply = {
      choices: [{ finish_reason: "length", message: { content: "{}" } }],
    };
    await assert.rejects(
      () => generate("analytics", "x", context, "llm"),
      /输出未完成/,
    );
    status = 401;
    const beforeAuth = requests;
    await assert.rejects(
      () => generate("analytics", "x", context, "llm"),
      /HTTP 401/,
    );
    assert.equal(requests - beforeAuth, 1);
    status = 403;
    contentType = "text/html";
    await assert.rejects(
      () => generate("faq", "x", faq, "llm"),
      /模型网关返回 HTTP 403/,
    );
    delete process.env.DEEPSEEK_API_KEY;
    process.env.OPENAI_API_KEY = "old-gateway-key";
    process.env.LLM_API_KEY = "legacy-key";
    await assert.rejects(
      () => generate("analytics", "x", context, "llm"),
      /DEEPSEEK_API_KEY/,
    );
  } finally {
    for (const key of keys) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
    upstream.close();
  }
});

test("Chat Completions解析忽略思考内容，处理截断、拒绝及空正文", async () => {
  const { responseText, modelConfig } =
    await import("../build/server/generation/model.js");
  assert.equal(
    responseText({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: '{"answer":1}',
            reasoning_content: "secret reasoning",
          },
        },
      ],
    }),
    '{"answer":1}',
  );
  assert.throws(
    () =>
      responseText({
        choices: [{ finish_reason: "length", message: { content: "{}" } }],
      }),
    /输出未完成/,
  );
  assert.throws(
    () =>
      responseText({
        choices: [
          { finish_reason: "content_filter", message: { content: null } },
        ],
      }),
    /拒绝/,
  );
  assert.throws(
    () =>
      responseText({
        choices: [
          {
            finish_reason: "stop",
            message: { content: " ", reasoning_content: "not an answer" },
          },
        ],
      }),
    /reasoning_content/,
  );
  assert.throws(
    () => responseText({ error: { message: "error" } }),
    /生成失败/,
  );
  const names = [
    "LLM_MAX_OUTPUT_TOKENS",
    "LLM_THINKING",
    "LLM_REASONING_EFFORT",
  ];
  const old = Object.fromEntries(names.map((key) => [key, process.env[key]]));
  try {
    process.env.LLM_MAX_OUTPUT_TOKENS = "0";
    assert.throws(() => modelConfig(), /整数/);
    process.env.LLM_MAX_OUTPUT_TOKENS = "16384";
    process.env.LLM_THINKING = "invalid";
    assert.throws(() => modelConfig(), /LLM_THINKING/);
    process.env.LLM_THINKING = "disabled";
    process.env.LLM_REASONING_EFFORT = "high";
    assert.equal(modelConfig().reasoningEffort, "none");
  } finally {
    for (const key of names) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
  }
});

test("完整快照提示词没有默认流式协议，目录对各组件仅暴露合法数据源", async () => {
  const { catalog, describeValidationError } =
    await import("../shared/catalog.js");
  const prompt = catalog.prompt();
  assert.match(prompt, /只返回一个完整的 JSON 对象/);
  assert.doesNotMatch(
    prompt,
    /OUTPUT FORMAT \(JSONL|Output ONLY JSONL patches|state patches/,
  );
  assert.match(prompt, /maxLength/);
  const chartSources =
    catalog.data.components.Chart.props.shape.dataset.options;
  const tableSources =
    catalog.data.components.DataTable.props.shape.dataset.options;
  for (const key of [
    "trend",
    "heatmap",
    "ratings",
    "workStatus",
    "responseBuckets",
    "closeReasons",
  ])
    assert.ok(chartSources.includes(key));
  for (const key of ["agents", "backlog", "workload", "evaluations", "daily"])
    assert.ok(tableSources.includes(key));
  assert.ok(!chartSources.includes("order"));
  assert.ok(!tableSources.includes("ratings"));
  const payload = demoGeneration(
    "analytics",
    "只展示指标",
    analytics({ days: 7 }),
  );
  const [id, node] = Object.entries(payload.spec.elements).find(
    ([, node]) => node.type === "Metric",
  );
  node.props.metric = "invented";
  assert.throws(
    () => validateGeneration(payload, "analytics"),
    (error) =>
      describeValidationError(error).includes(`spec.elements.${id}.props`) &&
      error.message.includes("metric"),
  );
  payload.spec.state = {};
  assert.throws(() => validateGeneration(payload, "analytics"));
});

test("MP会话与评价口径按正确分母计算，工单状态不混入评价解决率", () => {
  const c = analytics({ days: 30 });
  const raw = db
    .prepare("SELECT * FROM analytics_sessions_v2 WHERE date>=? AND date<=?")
    .all(c.range.start, c.range.end);
  const human = raw.filter((r) => r.outcome === "connected"),
    replied = human.filter((r) => r.response_seconds !== null),
    rated = human.filter((r) => r.rating > 0),
    solved = human.filter((r) => r.solved >= 0);
  const percent = (n, d) => (d ? +((n / d) * 100).toFixed(1) : null);
  assert.equal(
    c.metrics.total.value,
    raw.filter((r) => r.outcome !== "info_left").length,
  );
  assert.equal(c.metrics.lost.value, c.metrics.total.value - human.length);
  assert.equal(
    c.metrics.validRate.value,
    percent(human.filter((r) => r.messages >= 5).length, human.length),
  );
  assert.equal(
    c.metrics.evaluationRate.value,
    percent(rated.length, human.length),
  );
  assert.equal(
    c.metrics.satisfaction.value,
    percent(rated.filter((r) => r.rating >= 4).length, rated.length),
  );
  assert.equal(
    c.metrics.resolved.value,
    percent(solved.filter((r) => r.solved === 1).length, solved.length),
  );
  assert.equal(
    c.metrics.sla.value,
    percent(
      replied.filter((r) => r.response_seconds <= 60).length,
      human.length,
    ),
  );
  assert.equal(
    c.metrics.response.value,
    +(
      replied.reduce((sum, r) => sum + r.response_seconds, 0) / replied.length
    ).toFixed(1),
  );
  assert.equal(
    c.datasets.ratings.reduce((sum, r) => sum + r.value, 0),
    rated.length,
  );
  assert.equal(
    c.datasets.connection.reduce((sum, r) => sum + r.value, 0),
    raw.length,
  );
  assert.equal(
    c.datasets.responseBuckets.reduce((sum, r) => sum + r.value, 0),
    replied.length,
  );
  const queued = human.filter((r) => r.queue_seconds > 3);
  assert.equal(
    c.metrics.queueTime.value,
    +(
      queued.reduce((sum, r) => sum + r.queue_seconds, 0) / queued.length
    ).toFixed(1),
  );
  const work = db
    .prepare("SELECT * FROM analytics_work_v2 WHERE date>=? AND date<=?")
    .all(c.range.start, c.range.end);
  assert.equal(c.metrics.ticketTotal.value, work.length);
  assert.equal(
    c.metrics.backlog.value,
    work.filter((r) => r.status !== "完结").length,
  );
  assert.equal(
    c.datasets.workStatus.reduce((sum, r) => sum + r.value, 0),
    work.length,
  );
  assert.equal(
    c.datasets.workload.reduce(
      (sum, r) =>
        sum +
        r.followup +
        r.operation +
        r.callback +
        r.supplement +
        r.development +
        r.confirmation +
        r.completed,
      0,
    ),
    work.length,
  );
  assert.ok(c.datasets.backlog.length <= 30);
  assert.ok(
    c.datasets.backlog.every(
      (r, i, all) => i === 0 || all[i - 1].ageHours >= r.ageHours,
    ),
  );
});

test("多维筛选、周粒度、等长上一周期及零样本保持一致", () => {
  const c = analytics({
    days: 7,
    project: "好游快爆",
    game: "好游快爆",
    department: "游戏客服组",
    agent: "林晓",
    groupBy: "week",
  });
  const raw = db
    .prepare(
      "SELECT COUNT(*) AS n FROM analytics_sessions_v2 WHERE date>=? AND date<=? AND project=? AND game=? AND department=? AND agent=? AND outcome!=?",
    )
    .get(
      c.range.start,
      c.range.end,
      "好游快爆",
      "好游快爆",
      "游戏客服组",
      "林晓",
      "info_left",
    ).n;
  assert.equal(c.sampleSize, raw);
  assert.equal(
    c.datasets.trend.reduce((sum, r) => sum + r.value, 0),
    raw,
  );
  assert.ok(c.datasets.trend.length <= 2);
  assert.ok(c.datasets.agents.every((r) => r.name === "林晓"));
  const prior = db
    .prepare(
      "SELECT COUNT(*) AS n FROM analytics_sessions_v2 WHERE date>=? AND date<=? AND project=? AND game=? AND department=? AND agent=? AND outcome!=?",
    )
    .get(
      c.previousRange.start,
      c.previousRange.end,
      "好游快爆",
      "好游快爆",
      "游戏客服组",
      "林晓",
      "info_left",
    ).n;
  assert.equal(c.metrics.total.previous, prior);
  const empty = analytics({
    project: "好游快爆",
    department: "综合服务组",
    agent: "林晓",
  });
  assert.equal(empty.metrics.total.value, 0);
  assert.equal(empty.metrics.satisfaction.value, null);
  assert.equal(empty.metrics.sla.value, null);
  assert.equal(empty.metrics.response.value, null);
  assert.equal(empty.metrics.sla.delta, null);
  assert.throws(() => analytics({ project: "好游快爆", game: "火线精英" }));
});

test("四个分析主题生成合法布局，工作量与评价组件可由模型目录选择", () => {
  for (const report of ["overview", "session", "work", "evaluate"]) {
    const context = analytics({ report });
    const result = demoGeneration("analytics", "展示完整看板", context);
    assert.ok(validateGeneration(result, "analytics"));
    const sources = Object.values(result.spec.elements).map(
      (n) => n.props.dataset,
    );
    if (report === "work") {
      assert.ok(sources.includes("workload"));
      assert.ok(sources.includes("workStatus"));
    }
    if (report === "evaluate") {
      assert.ok(sources.includes("evaluations"));
      assert.ok(sources.includes("ratings"));
    }
  }
});

test("CSV导出包含中文表头、BOM和换行转义，并阻止文本公式执行", async () => {
  const { csvContent } = await import("../shared/csv.js");
  const content = csvContent(
    [
      ["name", "客服"],
      ["count", "数量"],
    ],
    [
      { name: '林晓,"测试"\n下一行', count: 2 },
      { name: '=HYPERLINK("bad")', count: null },
    ],
  );
  assert.ok(content.startsWith('\ufeff"客服","数量"\r\n'));
  assert.ok(content.includes('"林晓,""测试""\n下一行","2"'));
  assert.ok(content.includes('"\'=HYPERLINK(""bad"")",""'));
});

test("用户FAQ按知识检索场景，并在追问中延续上下文", async () => {
  const { faqContext } =
    await import("../build/server/modules/faq/faq.engine.js");
  assert.equal(faqContext("登录环境异常").topic, "login");
  assert.equal(faqContext("充值198元未到账").topic, "payment");
  assert.equal(faqContext("活动奖励怎么领取").topic, "reward");
  const follow = faqContext("我已经确认过了，下一步呢", [
    { question: "充值未到账", answer: "先核对区服" },
  ]);
  assert.equal(follow.topic, "payment");
  assert.deepEqual(follow.allowedActions, []);
  assert.equal(follow.sop.phase, "collect");
  const unknown = faqContext("明天天气如何");
  assert.equal(unknown.topic, "general");
  assert.equal(unknown.knowledge.length, 0);
  assert.match(unknown.answer, /没有足够/);
});

test("自助FAQ问答、追问、查询和反馈真实持久化，未开放操作被拒绝", async () => {
  const first = await finishFaqSop(
    await request("/api/faq/ask", {
      question: "充值198元未到账，查询演示订单",
      mode: "demo",
    }),
  );
  assert.equal(first.status, 200);
  assert.equal(first.data.scene, "faq");
  const nodes = Object.values(first.data.output.spec.elements);
  assert.ok(nodes.some((n) => n.type === "Answer"));
  assert.ok(nodes.some((n) => n.type === "SelfService"));
  assert.ok(!nodes.some((n) => ["Reply", "TicketAction"].includes(n.type)));
  const tool = await request("/api/faq/tools", {
    generationId: first.data.id,
    action: "check_order",
    value: "DEMO-PAY-198",
  });
  assert.equal(tool.status, 200);
  assert.equal(tool.data.simulated, true);
  assert.equal(
    (
      await request("/api/faq/tools", {
        generationId: first.data.id,
        action: "check_account",
        value: "DEMO-ACCOUNT-01",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/faq/tools", {
        generationId: first.data.id,
        action: "check_order",
        value: "someone-elses-order",
      })
    ).status,
    404,
  );
  const second = await request("/api/faq/ask", {
    question: "我确认过了，下一步呢",
    mode: "demo",
    threadId: first.data.threadId,
  });
  assert.equal(second.status, 200);
  assert.equal(second.data.context.history.length, 3);
  assert.equal(second.data.context.topic, "payment");
  const restored = await request("/api/faq/threads/" + first.data.threadId);
  assert.equal(restored.data.turns.length, 4);
  assert.equal(restored.data.turns[2].id, first.data.id);
  assert.equal(
    (
      await request("/api/faq/feedback", {
        generationId: first.data.id,
        solved: true,
      })
    ).status,
    200,
  );
  assert.equal(
    db
      .prepare("SELECT solved FROM faq_feedback WHERE generation_id=?")
      .get(first.data.id).solved,
    1,
  );
  const afterFeedback = await request(
    "/api/faq/threads/" + first.data.threadId,
  );
  assert.equal(afterFeedback.data.turns[2].feedbackSolved, true);
  assert.equal(
    (await request("/api/followups", { generationId: first.data.id })).status,
    404,
  );
});

test("FAQ组件目录与校验拒绝人工客服或统计组件，直接回答不可缺少", async () => {
  const { faqContext } =
    await import("../build/server/modules/faq/faq.engine.js");
  const { catalog } = await import("../shared/catalog.js");
  const p = catalog.prompt({ system: "faq" });
  assert.match(p, /SelfService/);
  assert.doesNotMatch(p, /可复制推荐话术|为当前客服案例创建|指标目录：/);
  const output = demoGeneration("faq", "登录不了", faqContext("登录不了"));
  const first = output.spec.elements[output.spec.root].children[0];
  output.spec.elements[first] = {
    type: "TicketAction",
    props: { title: "转人工", label: "建单" },
    children: [],
  };
  assert.throws(() => validateGeneration(output, "faq"), /未知组件/);
  const plain = {
    title: "x",
    summary: "x",
    spec: {
      root: "r",
      elements: {
        r: { type: "Grid", props: { columns: "one" }, children: [] },
      },
    },
  };
  assert.throws(() => validateGeneration(plain, "faq"), /必须包含/);
});

test("FAQ单选和多选的补充信息延续原会话，并保存到历史", async () => {
  const { choiceFollowup } = await import("../shared/faq.js");
  const first = await request("/api/faq/ask", {
    question: "账号登录环境异常",
    mode: "demo",
  });
  assert.equal(first.status, 200);
  const modes = [];
  let last = first;
  for (let step = 0; step < 2; step++) {
    const choices = Object.values(last.data.output.spec.elements).filter(
      (node) => node.type === "ChoiceList",
    );
    assert.equal(choices.length, 1);
    const choice = choices[0];
    modes.push(choice.props.mode);
    const selected =
      choice.props.mode === "single"
        ? choice.props.options.slice(0, 1)
        : choice.props.options.slice(0, 2);
    const question = choiceFollowup(choice.props.title, selected);
    const next = await request("/api/faq/ask", {
      question,
      mode: "demo",
      threadId: first.data.threadId,
    });
    assert.equal(next.status, 200);
    assert.equal(next.data.threadId, first.data.threadId);
    assert.equal(next.data.context.topic, "login");
    assert.equal(next.data.prompt, question);
    assert.ok(
      !next.data.context.choicePrompts.some(
        (item) => item.title === choice.props.title,
      ),
    );
    assert.ok(
      !Object.values(next.data.output.spec.elements).some(
        (node) =>
          node.type === "ChoiceList" && node.props.title === choice.props.title,
      ),
    );
    last = next;
  }
  assert.deepEqual(modes, ["single", "multiple"]);
  assert.equal(last.data.context.choicePrompts.length, 0);
  const restored = await request("/api/faq/threads/" + first.data.threadId);
  assert.equal(restored.data.turns.length, 3);
  assert.match(restored.data.turns[2].prompt, /已更新客户端；已切换网络/);
});

test("FAQ选择列表在源定义和导出协议中一致校验，拒绝空白、重复、越界及跨场景组件", async () => {
  const { validateGeneration: validateExported } =
    await import("../build/server/generation/protocol.js");
  const { faqContext } =
    await import("../build/server/modules/faq/faq.engine.js");
  const context = faqContext("充值未到账");
  const valid = demoGeneration("faq", "充值未到账", context);
  const choiceId = Object.keys(valid.spec.elements).find(
    (id) => valid.spec.elements[id].type === "ChoiceList",
  );
  assert.ok(choiceId);
  for (const validate of [validateGeneration, validateExported]) {
    assert.ok(validate(structuredClone(valid), "faq", context));
    for (const props of [
      { mode: "unknown" },
      { options: ["只有一项"] },
      { options: Array.from({ length: 9 }, (_, i) => String(i)) },
      { options: ["重复", " 重复 "] },
      { options: ["正常", "   "] },
      { action: "refund" },
    ]) {
      const invalid = structuredClone(valid);
      Object.assign(invalid.spec.elements[choiceId].props, props);
      assert.throws(() => validate(invalid, "faq", context));
    }
    const invalid = demoGeneration("analytics", "只展示指标", analytics());
    invalid.spec.elements.choice = structuredClone(
      valid.spec.elements[choiceId],
    );
    invalid.spec.elements[invalid.spec.root].children.push("choice");
    assert.throws(() => validate(invalid, "analytics"));
  }
});

test("后端SOP拒绝跳步、非法选择和重复提交，恢复后继续下一步", async () => {
  const { choiceFollowup } = await import("../shared/faq.js");
  const { faqSops } = await import("../build/server/modules/faq/faq.sop.js");
  const first = await request("/api/faq/ask", {
    question: "登录环境异常",
    mode: "demo",
  });
  const threadId = first.data.threadId;
  const post = (question) =>
    request("/api/faq/ask", { question, mode: "demo", threadId });
  const choice = first.data.context.sop.currentChoice;
  const future = faqSops.login.steps[1].choice;
  assert.equal(
    (await post(choiceFollowup(future.title, [future.options[0]]))).status,
    409,
  );
  assert.equal(
    (await post(choiceFollowup(choice.title, ["不在选项中"]))).status,
    400,
  );
  assert.equal(
    (await post(choiceFollowup(choice.title, choice.options.slice(0, 2))))
      .status,
    400,
  );
  const second = await post(choiceFollowup(choice.title, [choice.options[0]]));
  assert.equal(second.status, 200);
  assert.equal(second.data.context.sop.stepNumber, 2);
  assert.equal(
    (await post(choiceFollowup(choice.title, [choice.options[0]]))).status,
    409,
  );
  const restored = await request("/api/faq/threads/" + threadId);
  assert.equal(restored.data.turns.length, 2);
  const current = restored.data.turns.at(-1).context.sop.currentChoice;
  const final = await post(choiceFollowup(current.title, [current.options[0]]));
  assert.equal(final.data.context.sop.phase, "resolve");
  assert.equal(final.data.context.sop.answers.length, 2);
  assert.ok(
    Object.values(final.data.output.spec.elements).some(
      (node) => node.type === "SelfService",
    ),
  );
});

test("支付失败SOP分支直接给建议，不提前开放查询；模型不能改写或扩展当前步骤", async () => {
  const { choiceFollowup } = await import("../shared/faq.js");
  const { validateGeneration: validateExported } =
    await import("../build/server/generation/protocol.js");
  const first = await request("/api/faq/ask", {
    question: "充值订单未到账",
    mode: "demo",
  });
  assert.equal(first.data.context.sop.phase, "collect");
  assert.deepEqual(first.data.context.allowedActions, []);
  assert.equal(
    (
      await request("/api/faq/tools", {
        generationId: first.data.id,
        action: "check_order",
        value: "DEMO-PAY-198",
      })
    ).status,
    400,
  );
  const altered = structuredClone(first.data.output);
  const choiceNode = Object.values(altered.spec.elements).find(
    (node) => node.type === "ChoiceList",
  );
  choiceNode.props.options[0] = "模型自行增加的选项";
  assert.throws(
    () => validateExported(altered, "faq", first.data.context),
    /SOP/,
  );
  const duplicated = structuredClone(first.data.output);
  const original = Object.values(duplicated.spec.elements).find(
    (node) => node.type === "ChoiceList",
  );
  duplicated.spec.elements.extra = structuredClone(original);
  duplicated.spec.elements[duplicated.spec.root].children.push("extra");
  assert.throws(
    () => validateExported(duplicated, "faq", first.data.context),
    /SOP/,
  );
  const final = await request("/api/faq/ask", {
    question: choiceFollowup(first.data.context.sop.currentChoice.title, [
      "支付失败",
    ]),
    mode: "demo",
    threadId: first.data.threadId,
  });
  assert.equal(final.status, 200);
  assert.equal(final.data.context.sop.phase, "resolve");
  assert.match(final.data.output.summary, /支付失败/);
  assert.ok(
    !Object.values(final.data.output.spec.elements).some((node) =>
      ["ChoiceList", "SelfService"].includes(node.type),
    ),
  );
});

test("SOP分类入口验证选项，并发推进只保存一次，失败请求不会推进", async () => {
  const { choiceFollowup } = await import("../shared/faq.js");
  const general = await request("/api/faq/ask", {
    question: "我需要帮助",
    mode: "demo",
  });
  const menu = general.data.context.sop.currentChoice;
  assert.equal(
    (
      await request("/api/faq/ask", {
        question: choiceFollowup(menu.title, ["登录自造分类"]),
        mode: "demo",
        threadId: general.data.threadId,
      })
    ).status,
    400,
  );
  const entry = await request("/api/faq/ask", {
    question: choiceFollowup(menu.title, ["账号登录异常"]),
    mode: "demo",
    threadId: general.data.threadId,
  });
  assert.equal(entry.data.context.sop.topic, "login");
  const current = entry.data.context.sop.currentChoice;
  const body = {
    question: choiceFollowup(current.title, [current.options[0]]),
    mode: "demo",
    threadId: entry.data.threadId,
  };
  const results = await Promise.all([
    request("/api/faq/ask", body),
    request("/api/faq/ask", body),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  const restored = await request("/api/faq/threads/" + entry.data.threadId);
  assert.equal(restored.data.turns.length, 3);
  assert.equal(restored.data.turns.at(-1).context.sop.answers.length, 1);
});

test("MP mock迁移幂等，仅影响演示分析表且保留问答和历史记录", async () => {
  const { applyMockReference } =
    await import("../build/server/database/migrations/mock-migration.js");
  const { mpMockReference } = await import("../shared/mpMock.js");
  const before = db.prepare("SELECT COUNT(*) AS n FROM generations").get().n;
  const n = db
    .prepare("SELECT COUNT(*) AS n FROM analytics_sessions_v2")
    .get().n;
  applyMockReference(db);
  applyMockReference(db);
  assert.equal(
    db.prepare("SELECT COUNT(*) AS n FROM generations").get().n,
    before,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS n FROM analytics_sessions_v2").get().n,
    n,
  );
  assert.deepEqual(
    db
      .prepare(
        "SELECT DISTINCT project FROM analytics_sessions_v2 ORDER BY project",
      )
      .all()
      .map((r) => r.project)
      .sort(),
    [...mpMockReference.projects].sort(),
  );
  assert.equal(
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM analytics_sessions_v2 WHERE category=?",
      )
      .get("账号登录").n,
    0,
  );
  assert.equal(analytics({ project: "星河游戏" }).filters.project, "好游快爆");
  assert.equal(mpMockReference.sessionExample.connected, 72);
  assert.equal(mpMockReference.faqExample.frequency, 19);
  assert.ok(
    !/@|user_name|real_name|full_uri/.test(JSON.stringify(mpMockReference)),
  );
});

test("导出的协议包包含可校验的组件、场景Schema、规则与提示词，内容与源定义一致", async () => {
  const { readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  const { z } = await import("zod");
  const { definitions, catalog } = await import("../shared/catalog.js");
  const { protocolRules } = await import("../shared/protocolRules.js");
  const { promptRules } = await import("../shared/promptRules.js");
  const read = (name) =>
    readFileSync(join(process.env.UI_PROTOCOL_DIR, name), "utf8");
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.version, "2.1.0");
  assert.equal(Object.keys(manifest.files).length, 6);
  assert.deepEqual(Object.keys(protocolRules.scenes).sort(), [
    "analytics",
    "faq",
  ]);
  assert.ok(!Object.hasOwn(definitions, "Reply"));
  assert.ok(!Object.hasOwn(definitions, "TicketAction"));
  const { existsSync } = await import("node:fs");
  assert.equal(
    existsSync(join(process.env.UI_PROTOCOL_DIR, "assistant.schema.json")),
    false,
  );
  assert.equal(
    existsSync(join(process.env.UI_PROTOCOL_DIR, "assistant.prompt.txt")),
    false,
  );
  for (const [file, hash] of Object.entries(manifest.files))
    assert.equal(createHash("sha256").update(read(file)).digest("hex"), hash);
  const components = JSON.parse(read("components.json"));
  for (const [name, definition] of Object.entries(definitions))
    assert.deepEqual(components[name].props, z.toJSONSchema(definition.props));
  assert.deepEqual(JSON.parse(read("rules.json")), protocolRules);
  for (const scene of ["analytics", "faq"])
    assert.equal(
      read(`${scene}.prompt.txt`),
      catalog.prompt({
        system: scene,
        customRules: [...promptRules, `当前场景：${scene}`],
      }),
    );
});

test("NestJS消费构建协议，与前端一致拒绝非法节点、数据源、图表类型和上下文动作", async () => {
  const { validateGeneration: validateExported } =
    await import("../build/server/generation/protocol.js");
  const { faqContext } =
    await import("../build/server/modules/faq/faq.engine.js");
  const contexts = {
    analytics: analytics({ days: 7 }),
    faq: (
      await finishFaqSop(
        await request("/api/faq/ask", { question: "充值没到账", mode: "demo" }),
      )
    ).data.context,
  };
  for (const scene of Object.keys(contexts)) {
    const valid = demoGeneration(scene, "完整展示", contexts[scene]);
    assert.deepEqual(
      validateExported(valid, scene, contexts[scene]),
      validateGeneration(valid, scene, contexts[scene]),
    );
    const reject = (mutate) => {
      const copy = structuredClone(valid);
      mutate(copy);
      assert.throws(() => validateExported(copy, scene, contexts[scene]));
      assert.throws(() => validateGeneration(copy, scene, contexts[scene]));
    };
    reject((output) =>
      output.spec.elements[output.spec.root].children.push(output.spec.root),
    );
    reject(
      (output) =>
        (output.spec.elements[output.spec.root].props.columns = "five"),
    );
    reject(
      (output) =>
        (output.spec.elements[output.spec.root].props.unregistered = true),
    );
    reject(
      (output) =>
        (output.spec.elements.unconnected = {
          type: "Grid",
          props: { columns: "one" },
          children: [],
        }),
    );
    reject((output) =>
      output.spec.elements[output.spec.root].children.push("missing"),
    );
    reject((output) =>
      output.spec.elements[output.spec.root].children.push(
        output.spec.elements[output.spec.root].children[0],
      ),
    );
    if (scene === "analytics") {
      reject(
        (output) =>
          (Object.values(output.spec.elements).find(
            (node) => node.type === "Chart",
          ).props.dataset = "order"),
      );
      reject((output) => {
        const chart = Object.values(output.spec.elements).find(
          (node) => node.type === "Chart",
        );
        chart.props.dataset = "heatmap";
        chart.props.kind = "donut";
      });
    }
    if (scene === "faq")
      reject(
        (output) =>
          (Object.values(output.spec.elements).find(
            (node) => node.type === "SelfService",
          ).props.action = "check_account"),
      );
  }
});

test("NestJS保持JSON错误响应及请求体限制，未知API不会落入SPA", async () => {
  assert.equal((await request("/api/not-found")).status, 404);
  for (const body of [
    "{broken",
    JSON.stringify({ question: "x".repeat(34000), mode: "demo" }),
  ]) {
    const response = await fetch(base + "/api/faq/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    assert.ok([400, 413].includes(response.status));
    assert.equal(typeof (await response.json()).error, "string");
  }
});

test("统计筛选走独立数据接口，模型已配置时也不调用模型、不改布局快照或生成历史", async () => {
  let modelRequests = 0;
  const provider = createServer((_req, res) => {
    modelRequests++;
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "筛选不应请求模型" }));
  });
  await new Promise((resolve) => provider.listen(0, "127.0.0.1", resolve));
  const names = ["DEEPSEEK_API_KEY", "LLM_BASE_URL"];
  const old = Object.fromEntries(
    names.map((name) => [name, process.env[name]]),
  );
  process.env.DEEPSEEK_API_KEY = "test-filter-only";
  process.env.LLM_BASE_URL = `http://127.0.0.1:${provider.address().port}`;
  try {
    const generated = await request("/api/generate", {
      scene: "analytics",
      mode: "demo",
      prompt: "只展示指标",
    });
    assert.equal(generated.status, 200);
    const before = (await request("/api/history")).data;
    for (const filters of [
      { days: 7, channel: "全部渠道", project: "全部项目" },
      {
        days: 90,
        channel: "在线客服",
        project: "好游快爆",
        game: "蛋仔派对",
        groupBy: "week",
      },
      { days: 30, channel: "全部渠道", project: "全部项目" },
    ]) {
      const result = await request("/api/analytics/query", { filters });
      assert.equal(result.status, 200);
      assert.deepEqual(
        result.data.context,
        JSON.parse(JSON.stringify(analytics(filters))),
      );
      assert.equal(Object.hasOwn(result.data, "output"), false);
      assert.ok(!Number.isNaN(Date.parse(result.data.refreshed)));
    }
    assert.equal(
      (
        await request("/api/analytics/query", {
          filters: { days: 999, channel: "全部渠道", project: "全部项目" },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/api/analytics/query", {
          filters: { days: "7", channel: "全部渠道", project: "全部项目" },
        })
      ).status,
      400,
    );
    assert.equal(
      (await request("/api/analytics/query", { mode: "llm" })).status,
      400,
    );
    assert.deepEqual((await request("/api/history")).data, before);
    assert.deepEqual(
      (await request("/api/history/" + generated.data.id)).data,
      generated.data,
    );
    assert.equal(modelRequests, 0);
  } finally {
    for (const name of names) {
      if (old[name] === undefined) delete process.env[name];
      else process.env[name] = old[name];
    }
    await new Promise((resolve) => provider.close(resolve));
  }
});
