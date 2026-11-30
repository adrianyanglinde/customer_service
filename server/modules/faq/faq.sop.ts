// The backend owns the ordered questions and progression of each FAQ SOP.
interface Choice {
  title: string;
  description: string;
  mode: "single" | "multiple";
  options: string[];
  submitLabel: string;
}
const choices: Record<string, Choice[]> = {
  login: [
    {
      title: "账号登录时出现哪种情况？",
      description: "选择最接近当前现象的一项，方便继续排查。",
      mode: "single",
      options: [
        "提示登录环境异常",
        "提示账号或密码错误",
        "验证码收不到",
        "不确定具体报错",
      ],
      submitLabel: "补充登录现象",
    },
    {
      title: "账号登录异常，你已经尝试哪些排查？",
      description: "可以多选；尚未尝试时也可以继续用下方输入框描述。",
      mode: "multiple",
      options: [
        "已更新客户端",
        "已切换网络",
        "已检查设备时间",
        "已关闭网络代理",
      ],
      submitLabel: "提交排查情况",
    },
  ],
  payment: [
    {
      title: "充值订单目前显示什么状态？",
      description: "请选择支付渠道当前显示的状态，无需填写支付凭证。",
      mode: "single",
      options: [
        "支付成功但道具未到账",
        "支付处理中",
        "支付失败",
        "暂时不清楚支付状态",
      ],
      submitLabel: "补充订单状态",
    },
    {
      title: "充值未到账，你已经核对哪些信息？",
      description: "可选择多项，帮助后续回答减少重复排查。",
      mode: "multiple",
      options: [
        "已核对支付扣款记录",
        "已核对充值区服",
        "已核对游戏角色",
        "已查询订单状态",
      ],
      submitLabel: "提交核对情况",
    },
  ],
  reward: [
    {
      title: "活动奖励当前处于哪个阶段？",
      description: "选择最接近活动页面显示的一项，实际条件以活动规则为准。",
      mode: "single",
      options: [
        "任务未显示完成",
        "任务完成但未领取",
        "显示已领取但未收到",
        "不确定当前状态",
      ],
      submitLabel: "补充奖励状态",
    },
    {
      title: "活动奖励未到账，你已经检查哪些位置？",
      description: "可多选已完成的检查。",
      mode: "multiple",
      options: [
        "已查看活动领取入口",
        "已检查游戏邮件",
        "已检查背包",
        "已核对游戏角色",
      ],
      submitLabel: "提交检查情况",
    },
  ],
  general: [
    {
      title: "你想先了解哪类问题？",
      description: "选择一个方向后，我会继续提供相应的自助帮助。",
      mode: "single",
      options: ["账号登录异常", "充值未到账", "活动奖励领取", "退款规则说明"],
      submitLabel: "继续了解",
    },
  ],
};

for (const steps of Object.values(choices))
  for (const step of steps)
    if (step.mode === "multiple") step.options.push("暂未进行上述检查");

export const faqSops = Object.fromEntries(
  Object.entries(choices).map(([topic, questions]) => [
    topic,
    {
      id: `${topic}-help`,
      version: 1,
      steps: questions.map((choice, index) => ({
        id: `${topic}-${index + 1}`,
        choice: { ...choice, submitLabel: "下一步" },
      })),
    },
  ]),
);

export interface FaqSopState {
  id: string;
  version: number;
  topic: string;
  phase: "collect" | "resolve";
  stepId: string;
  stepNumber: number;
  totalSteps: number;
  answers: { stepId: string; title: string; selected: string[] }[];
  currentChoice: Choice | null;
  exclusiveOptions: string[];
  resolution: string | null;
  queryAllowed: boolean;
}

export function advanceFaqSop(
  topic: string,
  question: string,
  previous?: FaqSopState,
): FaqSopState {
  const plan = faqSops[topic] || { id: `${topic}-help`, version: 1, steps: [] };
  const answers =
    previous?.id === plan.id && previous.version === plan.version
      ? structuredClone(previous.answers)
      : [];
  const step = plan.steps[answers.length];
  if (question.startsWith("关于「") && previous?.id === plan.id) {
    const prefix = step && `关于「${step.choice.title}」，我选择：`;
    const suffix = "。请结合前面的对话继续解答。";
    if (
      !step ||
      !prefix ||
      !question.startsWith(prefix) ||
      !question.endsWith(suffix)
    )
      throw Object.assign(
        new Error("该选择不属于当前步骤，请按当前引导继续。"),
        { status: 409 },
      );
    const selected = question.slice(prefix.length, -suffix.length).split("；");
    if (
      !selected.length ||
      selected.some((value) => !step.choice.options.includes(value)) ||
      new Set(selected).size !== selected.length ||
      (step.choice.mode === "single" && selected.length !== 1) ||
      (selected.includes("暂未进行上述检查") && selected.length > 1)
    )
      throw Object.assign(new Error("请选择当前步骤中的有效选项。"), {
        status: 400,
      });
    answers.push({ stepId: step.id, title: step.choice.title, selected });
  }
  const first = answers[0]?.selected[0];
  const resolution =
    topic === "payment" && first === "支付失败"
      ? "你选择了支付失败。请先核对支付渠道的最终状态和扣款记录，确认前不要重复付款；当前不能按支付成功但未发货处理。"
      : topic === "payment" && first === "支付处理中"
        ? "你选择了支付处理中。请先在支付渠道确认最终状态，避免重复付款；处理时间以实际渠道规则为准。"
        : topic === "reward" && first === "任务未显示完成"
          ? "你选择了任务未显示完成。请先核对活动任务条件和有效期，以游戏内活动页为准；当前不能认定已满足领奖条件。"
          : null;
  const next = resolution ? undefined : plan.steps[answers.length];
  return {
    id: plan.id,
    version: plan.version,
    topic,
    phase: next ? "collect" : "resolve",
    stepId: next?.id || "resolution",
    stepNumber: next
      ? answers.length + 1
      : Math.min(answers.length + 1, plan.steps.length + 1),
    totalSteps: resolution ? answers.length + 1 : plan.steps.length + 1,
    answers,
    currentChoice: next?.choice || null,
    resolution,
    exclusiveOptions:
      next?.choice.mode === "multiple" ? ["暂未进行上述检查"] : [],
    queryAllowed: !next && !resolution,
  };
}

// The model may word the answer, but may not change the backend's current step.
export function validateFaqSopOutput(value: any, context: any) {
  const sop = context?.sop as FaqSopState | undefined;
  if (!sop) return;
  const nodes: any[] = Object.values(value.spec.elements);
  const lists = nodes.filter((node) => node.type === "ChoiceList");
  if (sop.phase === "collect") {
    const choice = lists[0]?.props;
    const expected = sop.currentChoice!;
    if (
      lists.length !== 1 ||
      nodes.filter((node) => node.type === "Answer").length !== 1 ||
      nodes.filter((node) => node.type === "Grid").length !== 1 ||
      !choice ||
      choice.title !== expected.title ||
      choice.mode !== expected.mode ||
      JSON.stringify(choice.options) !== JSON.stringify(expected.options) ||
      nodes.some(
        (node) => !["Grid", "Answer", "ChoiceList"].includes(node.type),
      )
    )
      throw new Error(
        "当前SOP只允许简短Answer和一个ChoiceList；标题、mode及options必须与context.sop.currentChoice一致，不得提前展示后续步骤或查询。",
      );
  } else if (lists.length) {
    throw new Error("当前SOP已进入解答阶段，不应再次生成选择题。");
  }
}
