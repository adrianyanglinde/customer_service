// Curated from MP mock source; no employee names, emails, image URLs or accounts.
export const mpMockReference = {
  version: "mp-mock-v1",
  sources: [
    "packages/stats/src/mock/session.ts",
    "packages/stats/src/mock/evaluate.ts",
    "packages/stats/src/mock/work.ts",
    "packages/stats/src/mock/faq.ts",
    "packages/stats/src/mock/common.ts",
  ],
  projects: ["好游快爆", "4399游戏", "游戏店"],
  // Names come from the mocks; the parent/child associations are demo mappings.
  games: {
    好游快爆: ["好游快爆", "蛋仔派对"],
    "4399游戏": ["生死狙击", "火线精英"],
    游戏店: ["游戏店客服"],
  },
  categories: ["功能异常", "充值不到账", "闪退卡死", "封禁申诉", "活动异常"],
  sessionExample: {
    project: "好游快爆",
    connected: 72,
    queueLeft: 5,
    noAgent: 1,
    infoLeft: 1,
    valid: 19,
  },
  ratingExample: { evaluated: 15, scores: [2, 1, 4, 3, 5] },
  faqExample: { title: "付费,退款,充值", frequency: 19 },
  note: "项目、游戏和分类摘自MP mock；项目游戏关联为演示映射。会话及评分分布参考mock后扩展为时间序列，数量与比例重新聚合，非线上数据。",
};
export const mockAliases = {
  project: { 星河游戏: "好游快爆", 曙光世界: "4399游戏", 云端社区: "游戏店" },
  game: {
    星河远征: "好游快爆",
    星河竞技: "蛋仔派对",
    曙光冒险: "生死狙击",
    曙光物语: "火线精英",
    云端社区: "游戏店客服",
  },
  category: {
    账号登录: "功能异常",
    充值支付: "充值不到账",
    游戏体验: "闪退卡死",
    投诉建议: "封禁申诉",
    其他咨询: "活动异常",
  },
};
export function normalizeMockFilters(filters) {
  return {
    ...filters,
    project: mockAliases.project[filters.project] || filters.project,
    game: mockAliases.game[filters.game] || filters.game,
  };
}
