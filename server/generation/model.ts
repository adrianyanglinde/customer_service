export function modelConfig() {
  const maxOutputTokens = Number(process.env.LLM_MAX_OUTPUT_TOKENS || 16384);
  if (
    !Number.isInteger(maxOutputTokens) ||
    maxOutputTokens < 1 ||
    maxOutputTokens > 32768
  )
    throw Object.assign(
      new Error("LLM_MAX_OUTPUT_TOKENS 必须是 1 到 32768 的整数"),
      { status: 400 },
    );
  const thinking = process.env.LLM_THINKING || "enabled";
  const effort = process.env.LLM_REASONING_EFFORT || "high";
  if (
    !["enabled", "disabled"].includes(thinking) ||
    !["low", "high", "max"].includes(effort)
  )
    throw Object.assign(
      new Error(
        "LLM_THINKING需为enabled/disabled，LLM_REASONING_EFFORT需为low/high/max",
      ),
      { status: 400 },
    );
  return {
    // A key for the former gateway must never be sent to another provider.
    apiKey: process.env.DEEPSEEK_API_KEY?.trim() || "",
    baseURL: (process.env.LLM_BASE_URL || "https://api.deepseek.com").replace(
      /\/+$/,
      "",
    ),
    model: process.env.LLM_MODEL || "deepseek-flash",
    maxOutputTokens,
    thinking,
    reasoningEffort: thinking === "disabled" ? "none" : effort,
  };
}

export function responseText(result: any) {
  if (result.error)
    throw new Error("模型服务返回生成失败，请检查模型配置后重试。");
  const choice = result.choices?.[0];
  if (choice?.finish_reason === "length")
    throw new Error(
      "模型输出未完成，请增加 LLM_MAX_OUTPUT_TOKENS（含思考与最终输出）或精简生成需求后重试。",
    );
  if (choice?.finish_reason === "content_filter" || choice?.message?.refusal)
    throw new Error("模型拒绝了本次生成请求，请调整需求后重试。");
  const content = choice?.message?.content;
  if (typeof content !== "string" || !content.trim())
    throw new Error(
      "模型未返回 Chat Completions 正文，不能使用 reasoning_content 思考内容代替界面 JSON。",
    );
  return content;
}
