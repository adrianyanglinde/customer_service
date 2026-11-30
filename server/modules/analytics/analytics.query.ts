import {
  mpMockReference,
  normalizeMockFilters,
} from "../../../shared/mpMock.js";
import {
  analyticsViews,
  filterOptions,
  metricDefinitions,
  tableColumns,
  chartDescriptions,
} from "../../../shared/analytics.js";

const stages = [
  "客服-待跟进",
  "运营-待处理",
  "客服-待回访",
  "客服-待补充",
  "研发-待处理",
  "运营-待确认",
  "完结",
];
const categories = ["账号登录", "充值支付", "游戏体验", "投诉建议", "其他咨询"];
const faqNames = [
  "登录环境异常怎么办",
  "充值成功未到账",
  "账号绑定与找回",
  "游戏卡顿与闪退",
  "活动奖励领取",
];
const reasons = [
  "管理员关闭",
  "用户关闭",
  "用户关闭窗口",
  "后台关闭（超时）",
  "管理员关闭窗口",
];
const pct = (n: any, d: any) => (d ? +((100 * n) / d).toFixed(1) : null);
const avg = (rows: any, key: any) =>
  rows.length
    ? +(rows.reduce((n: any, r: any) => n + r[key], 0) / rows.length).toFixed(1)
    : null;
const dateShift = (date: any, days: any) => {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
export function initializeAnalytics(db: any) {
  db.exec(`CREATE TABLE IF NOT EXISTS analytics_sessions_v2(id INTEGER PRIMARY KEY,date TEXT,hour INTEGER,project TEXT,game TEXT,channel TEXT,department TEXT,agent TEXT,category TEXT,outcome TEXT,queue_seconds INTEGER,messages INTEGER,response_seconds INTEGER,rating INTEGER,solved INTEGER,transferred INTEGER,close_reason TEXT,faq TEXT);
 CREATE TABLE IF NOT EXISTS analytics_work_v2(id INTEGER PRIMARY KEY,session_id INTEGER,date TEXT,hour INTEGER,project TEXT,game TEXT,channel TEXT,department TEXT,agent TEXT,category TEXT,status TEXT);`);
  if (db.prepare("SELECT COUNT(*) AS n FROM analytics_sessions_v2").get().n)
    return;
  let seed = 7281;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (list: any) => list[Math.floor(rand() * list.length)];
  const end = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const insertSession = db.prepare(
    "INSERT INTO analytics_sessions_v2 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  const insertWork = db.prepare(
    "INSERT INTO analytics_work_v2 VALUES(?,?,?,?,?,?,?,?,?,?,?)",
  );
  db.exec("BEGIN");
  try {
    let id = 1,
      workId = 1;
    for (let day = 179; day >= 0; day--) {
      const date = dateShift(end, -day),
        weekend = [0, 6].includes(new Date(date + "T00:00:00Z").getUTCDay());
      const count =
        70 + Math.floor(rand() * 45) + (weekend ? 25 : 0) + (day < 7 ? 18 : 0);
      for (let i = 0; i < count; i++) {
        const project = pick(filterOptions.projects),
          game = pick(
            filterOptions.games[project as keyof typeof filterOptions.games],
          ),
          channel = pick(filterOptions.channels);
        const agent = pick(filterOptions.agents),
          department =
            filterOptions.agents.indexOf(agent) < 3
              ? "游戏客服组"
              : "综合服务组";
        const category = pick(categories),
          hour = pick([
            8, 9, 10, 11, 12, 13, 14, 14, 15, 15, 16, 17, 18, 19, 20, 21, 22,
          ]);
        const stressed =
          day < 7 && project === "好游快爆" && hour >= 14 && hour <= 17;
        const dice = rand(),
          outcome =
            dice < (stressed ? 0.19 : 5 / 79)
              ? "queue_left"
              : dice < (stressed ? 0.24 : 6 / 79)
                ? "no_agent"
                : dice < (stressed ? 0.27 : 7 / 79)
                  ? "info_left"
                  : "connected";
        const connected = outcome === "connected",
          queueSeconds =
            outcome === "queue_left"
              ? 20 + Math.floor(rand() * 240)
              : connected && rand() < 0.32
                ? Math.floor(rand() * 130)
                : 0;
        const messages = connected ? 1 + Math.floor(rand() * 32) : 0;
        const response =
          connected && rand() > 0.035
            ? Math.round(5 + rand() * (stressed ? 180 : 80))
            : null;
        const evaluated = connected && rand() < 0.57;
        const scoreDice = rand(),
          rating = evaluated
            ? scoreDice < (stressed ? 0.12 : 0.025)
              ? 1
              : scoreDice < (stressed ? 0.23 : 0.065)
                ? 2
                : scoreDice < (stressed ? 0.4 : 0.16)
                  ? 3
                  : scoreDice < (stressed ? 0.65 : 0.4)
                    ? 4
                    : 5
            : 0;
        const solved =
          connected && rand() < 0.61 ? (rand() < 0.84 ? 1 : 0) : -1;
        const transferred = connected && rand() < 0.12 ? 1 : 0;
        const reason =
          outcome === "no_agent"
            ? "当前无客服在线"
            : outcome === "info_left"
              ? "填写信息离开"
              : outcome === "queue_left"
                ? "排队离开"
                : pick(reasons);
        insertSession.run(
          id,
          date,
          hour,
          project,
          game,
          channel,
          department,
          agent,
          category,
          outcome,
          queueSeconds,
          messages,
          response,
          rating,
          solved,
          transferred,
          reason,
          faqNames[categories.indexOf(category)],
        );
        if (connected && rand() < (category === "充值支付" ? 0.54 : 0.23)) {
          const completed = rand() < (day < 3 ? 0.3 : 0.79);
          insertWork.run(
            workId++,
            id,
            date,
            hour,
            project,
            game,
            channel,
            department,
            agent,
            category,
            completed ? "完结" : pick(stages.slice(0, -1)),
          );
        }
        id++;
      }
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

function summarize(sessions: any, work: any) {
  const connected = sessions.filter((r: any) => r.outcome === "connected");
  const lost = sessions.filter((r: any) =>
    ["queue_left", "no_agent"].includes(r.outcome),
  );
  const consultation = sessions.filter((r: any) => r.outcome !== "info_left");
  const replied = connected.filter((r: any) => r.response_seconds !== null);
  const evaluated = connected.filter((r: any) => r.rating > 0),
    solved = connected.filter((r: any) => r.solved >= 0);
  const queued = connected.filter((r: any) => r.queue_seconds > 3);
  return {
    total: consultation.length,
    connected: connected.length,
    lost: lost.length,
    lossRate: pct(lost.length, consultation.length),
    validRate: pct(
      connected.filter((r: any) => r.messages >= 5).length,
      connected.length,
    ),
    response: avg(replied, "response_seconds"),
    sla: pct(
      replied.filter((r: any) => r.response_seconds <= 60).length,
      connected.length,
    ),
    queueTime: avg(queued, "queue_seconds"),
    evaluationRate: pct(evaluated.length, connected.length),
    satisfaction: pct(
      evaluated.filter((r: any) => r.rating >= 4).length,
      evaluated.length,
    ),
    resolved: pct(
      solved.filter((r: any) => r.solved === 1).length,
      solved.length,
    ),
    ticketTotal: work.length,
    completionRate: pct(
      work.filter((r: any) => r.status === "完结").length,
      work.length,
    ),
    backlog: work.filter((r: any) => r.status !== "完结").length,
    overdue: work.filter((r: any) => r.status !== "完结" && r.ageHours > 48)
      .length,
    transfers: connected.filter((r: any) => r.transferred).length,
  };
}
export function analyticsFor(db: any, filters: any = {}) {
  filters = normalizeMockFilters(filters);
  const normalized = {
    days: Number(filters.days || 30),
    project: filters.project || "全部项目",
    channel: filters.channel || "全部渠道",
    department: filters.department || "全部部门",
    game: filters.game || "全部游戏",
    agent: filters.agent || "全部客服",
    report: filters.report || "overview",
    groupBy: filters.groupBy || "day",
  };
  const f = normalized;
  const invalid =
    ![7, 30, 90].includes(f.days) ||
    !["全部项目", ...filterOptions.projects].includes(f.project) ||
    !["全部渠道", ...filterOptions.channels].includes(f.channel) ||
    !["全部部门", ...filterOptions.departments].includes(f.department) ||
    !["全部客服", ...filterOptions.agents].includes(f.agent) ||
    !["全部游戏", ...Object.values(filterOptions.games).flat()].includes(
      f.game,
    ) ||
    !analyticsViews.some((v: any) => v.value === f.report) ||
    !["day", "week"].includes(f.groupBy) ||
    (f.project !== "全部项目" &&
      f.game !== "全部游戏" &&
      !filterOptions.games[
        f.project as keyof typeof filterOptions.games
      ].includes(f.game));
  if (invalid)
    throw Object.assign(new Error("筛选条件无效，请检查项目与游戏的关联"), {
      status: 400,
    });
  const end = db
      .prepare("SELECT MAX(date) AS d FROM analytics_sessions_v2")
      .get().d,
    start = dateShift(end, 1 - f.days),
    previousEnd = dateShift(start, -1),
    previousStart = dateShift(start, -f.days);
  const params = [
    previousStart,
    end,
    f.project,
    "全部项目",
    f.project,
    f.channel,
    "全部渠道",
    f.channel,
    f.department,
    "全部部门",
    f.department,
    f.game,
    "全部游戏",
    f.game,
    f.agent,
    "全部客服",
    f.agent,
  ];
  const where =
    "date>=? AND date<=? AND (?=? OR project=?) AND (?=? OR channel=?) AND (?=? OR department=?) AND (?=? OR game=?) AND (?=? OR agent=?)";
  const sessions = db
    .prepare(
      "SELECT * FROM analytics_sessions_v2 WHERE " +
        where +
        " ORDER BY date,id",
    )
    .all(...params);
  const works = db
    .prepare(
      "SELECT * FROM analytics_work_v2 WHERE " + where + " ORDER BY date,id",
    )
    .all(...params)
    .map((r: any) => ({
      ...r,
      ageHours:
        Math.round(
          (Date.parse(end + "T23:00:00Z") - Date.parse(r.date + "T00:00:00Z")) /
            3600000,
        ) - r.hour,
    }));
  const current = sessions.filter((r: any) => r.date >= start),
    previous = sessions.filter((r: any) => r.date < start),
    work = works.filter((r: any) => r.date >= start),
    previousWork = works.filter((r: any) => r.date < start);
  const values = summarize(current, work),
    before = summarize(previous, previousWork);
  const metrics = Object.fromEntries(
    Object.entries(metricDefinitions).map(([key, definition]: any) => {
      const value = values[key as keyof typeof values],
        previousValue = before[key as keyof typeof before];
      const delta =
        value === null || previousValue === null
          ? null
          : definition.unit === "%"
            ? +(value - previousValue).toFixed(1)
            : previousValue
              ? +(((value - previousValue) / previousValue) * 100).toFixed(1)
              : null;
      return [
        key,
        {
          ...definition,
          value,
          previous: previousValue,
          delta,
          deltaUnit: definition.unit === "%" ? "百分点" : "%",
          comparisonLabel:
            definition.source === "Work" ? "上个创建周期" : "上一周期",
        },
      ];
    }),
  );
  const connected = current.filter((r: any) => r.outcome === "connected"),
    consultation = current.filter((r: any) => r.outcome !== "info_left");
  const group = (rows: any, key: any, labels?: Record<string, string>) =>
    Object.entries(Object.groupBy(rows, (r: any) => r[key]))
      .map(([name, list]: any) => ({
        name: labels?.[name] || name,
        value: list.length,
      }))
      .sort((a: any, b: any) => b.value - a.value);
  const trend = (rows: any) => {
    const bucket = (date: any) => {
      if (f.groupBy === "day") return date;
      const weekday = new Date(date + "T00:00:00Z").getUTCDay();
      return dateShift(date, -(weekday + 6) % 7);
    };
    const map: Record<string, number> = {};
    for (let i = 0; i < f.days; i++) map[bucket(dateShift(start, i))] = 0;
    for (const r of rows) map[bucket(r.date)]++;
    return Object.entries(map).map(([name, value]: any) => ({ name, value }));
  };
  const rowsByAgent = filterOptions.agents
    .map((name: any) => ({
      name,
      department:
        filterOptions.agents.indexOf(name) < 3 ? "游戏客服组" : "综合服务组",
      sessions: connected.filter((r: any) => r.agent === name),
      work: work.filter((r: any) => r.agent === name),
    }))
    .filter((r: any) => r.sessions.length || r.work.length);
  const datasets = {
    trend: trend(consultation),
    channels: group(consultation, "channel"),
    categories: group(consultation, "category"),
    connection: group(current, "outcome", {
      connected: "人工接通",
      queue_left: "排队离开",
      no_agent: "未接通",
      info_left: "填写信息离开",
    }),
    closeReasons: group(current, "close_reason"),
    responseBuckets: [
      ["≤15s", -Infinity, 15],
      ["15–30s", 15, 30],
      ["30–60s", 30, 60],
      ["60–120s", 60, 120],
      [">120s", 120, Infinity],
    ].map(([name, min, max]: any) => ({
      name,
      value: connected.filter(
        (r: any) =>
          r.response_seconds !== null &&
          r.response_seconds > min &&
          r.response_seconds <= max,
      ).length,
    })),
    ratings: ["非常不满意", "不满意", "一般", "满意", "非常满意"].map(
      (name: any, i: any) => ({
        name,
        value: connected.filter((r: any) => r.rating === i + 1).length,
      }),
    ),
    workTrend: trend(work),
    workStatus: stages.map((name: any) => ({
      name,
      value: work.filter((r: any) => r.status === name).length,
    })),
    workTypes: group(work, "category"),
    departments: group(connected, "department"),
    faq: group(consultation, "faq").slice(0, 5),
    agents: rowsByAgent.map((r: any) => {
      const m = summarize(r.sessions, r.work);
      return {
        name: r.name,
        department: r.department,
        value: m.connected,
        validRate: m.validRate,
        response: m.response,
        sla: m.sla,
        evaluationRate: m.evaluationRate,
        satisfaction: m.satisfaction,
        transfers: m.transfers,
      };
    }),
    workload: rowsByAgent.map((r: any) => ({
      name: r.name,
      department: r.department,
      ...Object.fromEntries(
        [
          "followup",
          "operation",
          "callback",
          "supplement",
          "development",
          "confirmation",
          "completed",
        ].map((key: any, i: any) => [
          key,
          r.work.filter((w: any) => w.status === stages[i]).length,
        ]),
      ),
    })),
    evaluations: rowsByAgent.map((r: any) => {
      const evaluated = r.sessions.filter((s: any) => s.rating > 0);
      return {
        name: r.name,
        value: r.sessions.length,
        evaluated: evaluated.length,
        evaluationRate: pct(evaluated.length, r.sessions.length),
        ...Object.fromEntries(
          [1, 2, 3, 4, 5].map((score: any) => [
            "score" + score,
            evaluated.filter((s: any) => s.rating === score).length,
          ]),
        ),
        solved: r.sessions.filter((s: any) => s.solved === 1).length,
        unsolved: r.sessions.filter((s: any) => s.solved === 0).length,
      };
    }),
    backlog: work
      .filter((r: any) => r.status !== "完结")
      .sort((a: any, b: any) => b.ageHours - a.ageHours)
      .slice(0, 30)
      .map((r: any) => ({
        id: "WO-" + r.id,
        date: r.date,
        project: r.project,
        game: r.game,
        category: r.category,
        agent: r.agent,
        status: r.status,
        ageHours: r.ageHours,
      })),
    heatmap: Array.from({ length: 7 }, (_: any, day: any) =>
      Array.from({ length: 15 }, (_: any, h: any) => ({
        day,
        hour: h + 8,
        value: consultation.filter(
          (r: any) =>
            new Date(r.date + "T00:00:00Z").getUTCDay() === day &&
            r.hour === h + 8,
        ).length,
      })),
    ).flat(),
    daily: Array.from({ length: f.days }, (_: any, i: any) => {
      const date = dateShift(start, i),
        list = current.filter((r: any) => r.date === date),
        human = list.filter((r: any) => r.outcome === "connected");
      return {
        name: date,
        total: list.filter((r: any) => r.outcome !== "info_left").length,
        connected: human.length,
        lost: list.filter((r: any) =>
          ["queue_left", "no_agent"].includes(r.outcome),
        ).length,
        queueLeft: list.filter((r: any) => r.outcome === "queue_left").length,
        noAgent: list.filter((r: any) => r.outcome === "no_agent").length,
        infoLeft: list.filter((r: any) => r.outcome === "info_left").length,
        valid: human.filter((r: any) => r.messages >= 5).length,
        response: avg(
          human.filter((r: any) => r.response_seconds !== null),
          "response_seconds",
        ),
      };
    }),
  };
  const loss = metrics.lossRate.delta;
  return {
    version: 2,
    fixture: mpMockReference.version,
    mockReference: mpMockReference,
    filters: f,
    range: { start, end },
    previousRange: { start: previousStart, end: previousEnd },
    sampleSize: consultation.length,
    recordCounts: {
      sessions: current.length,
      consultations: consultation.length,
      workOrders: work.length,
      evaluated: connected.filter((r: any) => r.rating > 0).length,
    },
    metrics,
    datasets,
    datasetMeta: Object.fromEntries(
      Object.keys(datasets).map((key: any) => [
        key,
        {
          unit: [
            "workTrend",
            "workStatus",
            "workTypes",
            "backlog",
            "workload",
          ].includes(key)
            ? "单"
            : "次",
          description:
            (chartDescriptions[key as keyof typeof chartDescriptions] ||
              "参考MP统计维度的模拟明细") +
            (["trend", "workTrend"].includes(key) && f.groupBy === "week"
              ? "；以周一为起点，首尾可能为不完整周"
              : ""),
          columns: tableColumns[key as keyof typeof tableColumns],
        },
      ]),
    ),
    facts: [
      `咨询量${values.total}次 = 人工接通${values.connected}次 + 流失${values.lost}次；另有填写信息离开${current.filter((r: any) => r.outcome === "info_left").length}次。`,
      loss === null
        ? "上一周期无可比基数。"
        : `咨询流失率较上一周期${loss >= 0 ? "增加" : "减少"}${Math.abs(loss)}个百分点。`,
      `已评分${connected.filter((r: any) => r.rating > 0).length}次，满意占比仅以已评分会话为分母。`,
      `期间创建工单${work.length}单，未完结${values.backlog}单，其中创建超48小时${values.overdue}单。`,
    ],
    sourceNote:
      "参考MP mock的好游快爆、4399游戏、游戏店及问题分类，采用mock分布扩展为180天模拟记录；数量与比例重新聚合，非线上经营数据。",
    comparisonNote:
      "同长度上一周期。会话按发生日期；工单按创建批次对比，双方状态均取当前样本日快照，不代表历史时点积压。",
    referenceSources: [
      "packages/stats/src/pages/Session/components/ProTable.tsx",
      "packages/stats/src/pages/Gm/components/ProTable.tsx",
      "packages/stats/src/pages/Evaluate/components/ProTable.tsx",
      "packages/stats/src/pages/CloseReason/components/ProTable.tsx",
      "packages/stats/src/pages/Work/components/Workload/ProTable.tsx",
      "packages/stats/src/pages/Faq/components/ProTable.tsx",
    ],
  };
}
