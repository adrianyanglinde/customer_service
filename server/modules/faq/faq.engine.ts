import { randomUUID } from "node:crypto";
import { generate } from "../../generation/generate.js";
import { z } from "zod";
import { advanceFaqSop, type FaqSopState } from "./faq.sop.js";

export const knowledge = [
  {
    id: "account-login",
    title: "登录异常自助排查",
    topic: "login",
    terms: ["登录", "登陆", "账号", "账户", "环境", "验证码", "密码"],
    answer:
      "先检查客户端版本、设备时间和网络代理，再用官方账号入口核验状态。不要把密码或验证码发给任何人。",
    steps: [
      "确认客户端为最新版本，完整记录错误提示。",
      "检查设备日期时间是否自动同步，关闭不必要的代理后重试。",
      "在官方账号入口核验账号状态；本页面可查询演示账号状态。",
      "如仍有异常，请说明报错文字、设备型号和已尝试步骤，我会继续排查。",
    ],
    missing: ["报错文字或错误码", "设备型号与客户端版本"],
    action: "check_account",
  },
  {
    id: "payment-delivery",
    title: "充值成功但未到账",
    topic: "payment",
    terms: ["充值", "付款", "支付", "扣款", "订单", "到账", "198"],
    answer:
      "先核对支付是否成功、充值区服和角色是否一致。不要重复付款。可使用订单查询卡查看本地演示订单的支付与发货状态。",
    steps: [
      "在支付渠道核对扣款状态，确认商户订单号。",
      "确认充值时选择的区服和角色与当前登录一致。",
      "查询订单状态；支付成功不代表道具已完成发放。",
      "若演示结果显示待发放，可稍后再次查询；真实到账时间以游戏实际规则为准。",
    ],
    missing: ["商户订单号（演示可用 DEMO-PAY-198）", "充值区服与角色是否一致"],
    action: "check_order",
  },
  {
    id: "activity-reward",
    title: "活动奖励查看与领取",
    topic: "reward",
    terms: ["活动", "奖励", "任务", "领取", "礼包", "道具", "背包"],
    answer:
      "请先确认活动任务达成条件及领取入口，再查看游戏邮件和背包。本演示活动奖励状态可通过自助卡片查询，不会代替你进行真实领取。",
    steps: [
      "确认任务要求及活动有效期，以游戏内活动页为准。",
      "检查是否需在活动页面主动点击领取。",
      "检查游戏内邮件、背包及角色是否正确。",
      "使用演示活动查询卡查看领取状态，或继续描述当前页面的提示。",
    ],
    missing: ["活动名称", "任务完成页面显示的状态"],
    action: "check_reward",
  },
  {
    id: "refund-policy",
    title: "退款规则说明范围",
    topic: "refund",
    terms: ["退款", "退钱", "退费", "撤销"],
    answer:
      "退款资格与处理结果取决于具体游戏和支付规则。当前演示没有真实退款接口，也没有可核实的退款政策，不能承诺可退款或已退款。你可以先查询演示订单状态，或提供不含敏感信息的规则文字继续询问。",
    steps: [
      "查看游戏或支付渠道公开的订单与退款规则。",
      "区分付款失败、到账延迟和退款申请。",
      "不要提供支付密码、银行卡号或验证码。",
    ],
    missing: ["要了解的是未到账还是退款规则"],
    action: "check_order",
  },
];
export function initializeFaq(db: any) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS faq_threads(id TEXT PRIMARY KEY,title TEXT,created TEXT);CREATE TABLE IF NOT EXISTS faq_turns(id TEXT PRIMARY KEY,thread_id TEXT,question TEXT,generation_id TEXT,created TEXT);CREATE TABLE IF NOT EXISTS faq_feedback(generation_id TEXT PRIMARY KEY,solved INTEGER,updated TEXT);`,
  );
}
export function faqContext(
  question: any,
  history: any = [],
  previousSop?: FaqSopState,
) {
  if (previousSop?.topic === "general" && question.startsWith("关于「"))
    advanceFaqSop("general", question, previousSop);
  const scored = knowledge
    .map((doc: any) => ({
      doc,
      score: doc.terms.filter((term: any) => question.includes(term)).length,
    }))
    .sort((a: any, b: any) => b.score - a.score);
  let relevant = scored
    .filter((x: any) => x.score > 0)
    .slice(0, 2)
    .map((x: any) => x.doc);
  if (!relevant.length && history.length) {
    const previous = history.at(-1);
    const prior = knowledge.filter((doc: any) =>
      doc.terms.some((term: any) => previous.question.includes(term)),
    );
    relevant = prior.slice(0, 2);
  }
  if (
    previousSop &&
    previousSop.topic !== "general" &&
    (question.startsWith("关于「") || !relevant.length)
  )
    relevant = knowledge.filter((doc) => doc.topic === previousSop.topic);
  const primary = relevant[0];
  const sop = advanceFaqSop(primary?.topic || "general", question, previousSop);
  const items = (list: any) =>
    (list || []).map((label: any, i: any) => ({
      id: String(i),
      label,
      value: "",
    }));
  return {
    audience: "end-user",
    topic: primary?.topic || "general",
    question,
    history: history.slice(-6),
    knowledge: relevant,
    sources: relevant.map(({ id, title }: any) => ({ id, title })),
    sop,
    allowedActions: sop.queryAllowed
      ? [...new Set(relevant.map((d: any) => d.action))]
      : [],
    choicePrompts: sop.currentChoice ? [sop.currentChoice] : [],
    datasets: {
      facts: [
        { label: "当前服务", value: "AI自助FAQ，无需人工客服参与" },
        { label: "数据环境", value: "演示知识与本地模拟查询" },
      ],
      steps: items(primary?.steps),
      missing: items(primary?.missing),
      timeline: [],
      order: [],
      checks: [],
    },
    answer:
      sop.resolution ||
      primary?.answer ||
      "我可以帮助你自助排查账号登录、充值未到账和活动奖励等问题。当前没有足够的知识依据回答这个问题，请补充游戏名称、问题现象或规则文字；请勿提供密码、验证码或支付敏感信息。",
    relatedQuestions:
      primary?.topic === "payment"
        ? ["支付成功和发放完成有什么区别？", "怎么确认区服和角色选对了？"]
        : primary?.topic === "login"
          ? ["我已经更新客户端了，接下来检查什么？", "怎样查询演示账号状态？"]
          : ["如何查询演示活动奖励？", "我想查询充值订单状态"],
    notice:
      "本地演示知识与只读模拟查询，不代表游戏实际规则，不执行退款、充值、领奖或账号修改。",
  };
}
export async function askFaq(db: any, { question, mode, threadId }: any) {
  initializeFaq(db);
  if (
    threadId &&
    !db.prepare("SELECT id FROM faq_threads WHERE id=?").get(threadId)
  )
    throw Object.assign(new Error("问答会话不存在，请开始新的提问。"), {
      status: 404,
    });
  const existing = threadId
    ? db
        .prepare(
          "SELECT t.question,g.payload FROM faq_turns t JOIN generations g ON g.id=t.generation_id WHERE t.thread_id=? ORDER BY t.rowid DESC LIMIT 6",
        )
        .all(threadId)
        .reverse()
    : [];
  const history = existing.map((r: any) => ({
    question: r.question,
    answer: JSON.parse(r.payload).output.summary,
  }));
  const previous = existing.length
    ? JSON.parse(existing.at(-1).payload)
    : undefined;
  const context = faqContext(question, history, previous?.context.sop),
    result = await generate("faq", question, context, mode),
    id = randomUUID(),
    created = new Date().toISOString(),
    session = threadId || randomUUID();
  const payload = {
    id,
    scene: "faq",
    prompt: question,
    threadId: session,
    context,
    ...result,
    created,
  };
  // Model-provided action names must be in the retrieved knowledge's allowlist.
  for (const node of Object.values(result.output.spec.elements))
    if (
      node.type === "SelfService" &&
      !context.allowedActions.includes(node.props.action)
    )
      throw Object.assign(
        new Error("该问题不支持模型生成的自助查询操作，请重新提问。"),
        { status: 422 },
      );
  db.exec("BEGIN");
  try {
    if (threadId) {
      const latest = db
        .prepare(
          "SELECT generation_id FROM faq_turns WHERE thread_id=? ORDER BY rowid DESC LIMIT 1",
        )
        .get(threadId);
      if (latest?.generation_id !== previous?.id)
        throw Object.assign(new Error("会话步骤已更新，请刷新历史后继续。"), {
          status: 409,
        });
    }
    if (!threadId)
      db.prepare("INSERT INTO faq_threads VALUES(?,?,?)").run(
        session,
        question.slice(0, 60),
        created,
      );
    db.prepare("INSERT INTO generations VALUES(?,?,?,?,?)").run(
      id,
      "faq",
      question,
      JSON.stringify(payload),
      created,
    );
    db.prepare("INSERT INTO faq_turns VALUES(?,?,?,?,?)").run(
      randomUUID(),
      session,
      question,
      id,
      created,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return payload;
}
export function faqTool(action: any, value: any) {
  const entries = {
    check_order: {
      id: "DEMO-PAY-198",
      title: "演示充值订单",
      fields: [
        ["商户订单", "DEMO-PAY-198"],
        ["金额", "¥198.00"],
        ["游戏", "生死狙击"],
        ["支付状态", "支付成功"],
        ["发放状态", "待发放（模拟）"],
        ["下一步", "请核对充值区服和角色，不要重复付款"],
      ],
    },
    check_reward: {
      id: "DEMO-REWARD-01",
      title: "演示活动奖励",
      fields: [
        ["活动", "每日任务奖励（演示）"],
        ["任务状态", "已完成"],
        ["领取状态", "尚未领取"],
        ["领取入口", "游戏内活动页（演示说明）"],
        ["下一步", "本页面仅查询，不执行真实领奖"],
      ],
    },
    check_account: {
      id: "DEMO-ACCOUNT-01",
      title: "演示账号状态",
      fields: [
        ["账号", "DEMO-ACCOUNT-01"],
        ["账号状态", "正常（模拟）"],
        ["客户端状态", "待你确认"],
        ["下一步", "检查客户端版本、设备时间和网络代理"],
      ],
    },
  };
  const record = entries[action as keyof typeof entries];
  if (!record || record.id !== value.trim())
    throw Object.assign(
      new Error(
        "未找到该演示记录。请使用卡片提示的演示编号；此服务不能查询真实账号或订单。",
      ),
      { status: 404 },
    );
  return {
    title: record.title,
    simulated: true,
    rows: record.fields.map(([label, value]: any) => ({ label, value })),
    checkedAt: new Date().toISOString(),
  };
}
