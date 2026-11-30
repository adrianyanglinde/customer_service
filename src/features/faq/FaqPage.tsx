import { useEffect, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Drawer,
  Empty,
  Input,
  Segmented,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  CodeOutlined,
  HistoryOutlined,
  PlusOutlined,
  SendOutlined,
  LikeOutlined,
  DislikeOutlined,
} from "@ant-design/icons";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { faqExamples, faqSpecForTypes } from "../../../shared/faq.js";
import { DataContext, registry } from "../../components/json-render/registry";
import { FaqContext } from "./context/FaqContext";
import { api } from "../../lib/api";

export default function FaqPage({
  mode,
  onMode,
  configured,
  historyOpen,
  onHistoryClose,
  onHistoryOpen,
}: {
  mode: "demo" | "llm";
  onMode: (mode: "demo" | "llm") => void;
  configured: boolean;
  historyOpen: boolean;
  onHistoryClose: () => void;
  onHistoryOpen: () => void;
}) {
  const { message } = App.useApp();
  const [turns, setTurns] = useState<any[]>([]),
    [threadId, setThreadId] = useState<string>(),
    [question, setQuestion] = useState(""),
    [pending, setPending] = useState(""),
    [error, setError] = useState(""),
    [history, setHistory] = useState<any[]>([]),
    [json, setJson] = useState<any>(null),
    [feedback, setFeedback] = useState<Record<string, boolean>>({}),
    [feedbackBusy, setFeedbackBusy] = useState<string | null>(null);
  const sequence = useRef(0),
    busyRef = useRef(false),
    bottom = useRef<HTMLDivElement>(null);
  const busy = !!pending;
  async function ask(text: string) {
    const input = text.trim();
    if (!input || busyRef.current) return false;
    const request = ++sequence.current;
    busyRef.current = true;
    setPending(input);
    setQuestion("");
    setError("");
    try {
      const result = await api("/faq/ask", { question: input, mode, threadId });
      if (request !== sequence.current) return false;
      setTurns((old) => [...old, result]);
      setThreadId(result.threadId);
      return true;
    } catch (e) {
      if (request === sequence.current) {
        setError((e as Error).message);
        setQuestion(input);
      }
      return false;
    } finally {
      if (request === sequence.current) {
        setPending("");
        busyRef.current = false;
      }
    }
  }
  function reset() {
    sequence.current++;
    busyRef.current = false;
    setTurns([]);
    setThreadId(undefined);
    setQuestion("");
    setPending("");
    setError("");
    setFeedback({});
  }
  useEffect(() => {
    if (historyOpen)
      api("/faq/threads")
        .then(setHistory)
        .catch((e) => message.error(e.message));
  }, [historyOpen]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, pending]);
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  async function restore(id: string) {
    try {
      const data = await api("/faq/threads/" + id);
      reset();
      setThreadId(id);
      setTurns(data.turns);
      setFeedback(
        Object.fromEntries(
          data.turns
            .filter((turn: any) => turn.feedbackSolved !== undefined)
            .map((turn: any) => [turn.id, turn.feedbackSolved]),
        ),
      );
      onHistoryClose();
    } catch (e) {
      message.error((e as Error).message);
    }
  }
  async function rate(id: string, solved: boolean) {
    if (feedbackBusy) return;
    setFeedbackBusy(id);
    try {
      await api("/faq/feedback", { generationId: id, solved });
      setFeedback((old) => ({ ...old, [id]: solved }));
      message.success(
        solved ? "很高兴能帮到你" : "已记录，你可以继续描述卡在哪一步",
      );
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setFeedbackBusy(null);
    }
  }
  return (
    <div className="faq-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">AI SELF-SERVICE · 智能 FAQ</div>
          <h1>直接问，让答案变得可操作</h1>
          <p>描述问题后，我们会一步步确认情况，再给出适合你的处理建议。</p>
        </div>
        <Space>
          <Button icon={<HistoryOutlined />} onClick={onHistoryOpen}>
            我的问答
          </Button>
          <Button icon={<PlusOutlined />} onClick={reset}>
            新问题
          </Button>
        </Space>
      </div>
      <div className="faq-mode-bar">
        <Tag color="blue">用户自助 · 全程无需人工客服</Tag>
        <Segmented
          value={mode}
          options={[
            { label: "本地示例", value: "demo" },
            { label: "大模型问答", value: "llm" },
          ]}
          onChange={(value) => onMode(value as "demo" | "llm")}
        />
      </div>
      {!configured && mode === "llm" && (
        <Alert
          type="warning"
          showIcon
          message="尚未配置模型 Key，请在 .env 填写后重启；也可主动切换本地示例体验。"
        />
      )}
      {!turns.length && !pending && (
        <section className="faq-welcome">
          <div className="faq-orb">✧</div>
          <Typography.Title level={3}>你好，有什么可以帮你？</Typography.Title>
          <p>登录、充值、活动奖励……用你自己的话提问即可。</p>
          <div className="faq-examples">
            {faqExamples.map((item) => (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => ask(item.question)}
              >
                <strong>{item.label}</strong>
                <span>{item.question}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="faq-conversation">
        {turns.length > 1 && (
          <details className="faq-completed-steps">
            <summary>查看前面的问答（{turns.length - 1} 条）</summary>
            {turns.slice(0, -1).map((turn) => (
              <div className="faq-completed-step" key={turn.id}>
                <strong>{turn.prompt}</strong>
                <p>{turn.output.summary}</p>
              </div>
            ))}
          </details>
        )}
        {turns.slice(-1).map((turn) => (
          <section className="faq-turn" key={turn.id}>
            <div className="faq-user-question">
              <span>你</span>
              <p>{turn.prompt}</p>
            </div>
            {turn.context.sop && (
              <div className="faq-step-progress" role="status">
                <span>
                  第 {turn.context.sop.stepNumber} /{" "}
                  {turn.context.sop.totalSteps} 步
                </span>
                <strong>
                  {turn.context.sop.phase === "collect"
                    ? "确认问题情况"
                    : "处理建议"}
                </strong>
              </div>
            )}
            <div className="faq-response-heading">
              <strong>✧ AI 自助解答</strong>
              <Tag
                bordered={false}
                color={turn.source === "llm" ? "blue" : "default"}
              >
                {turn.source === "llm" ? "大模型生成" : "本地规则示例"}
              </Tag>
              <Button
                type="text"
                size="small"
                icon={<CodeOutlined />}
                onClick={() => setJson(turn.output.spec)}
              >
                界面结构
              </Button>
            </div>
            <FaqContext.Provider
              value={{
                generationId: turn.id,
                ask,
                busy,
                collecting: turn.context.sop?.phase === "collect",
                exclusiveOptions: turn.context.sop?.exclusiveOptions || [],
              }}
            >
              <DataContext.Provider value={turn}>
                <JSONUIProvider registry={registry} key={turn.id}>
                  <Renderer
                    spec={
                      turn.context.sop?.phase === "collect"
                        ? turn.output.spec
                        : faqSpecForTypes(turn.output.spec, [
                            "Answer",
                            "SelfService",
                          ])
                    }
                    registry={registry}
                  />
                  {turn.context.sop?.phase !== "collect" &&
                    Object.values(turn.output.spec.elements).some((node: any) =>
                      ["InfoList", "Insight", "RelatedQuestions"].includes(
                        node.type,
                      ),
                    ) && (
                      <details className="faq-completed-steps">
                        <summary>查看详细排查说明及相关问题</summary>
                        <Renderer
                          spec={faqSpecForTypes(turn.output.spec, [
                            "InfoList",
                            "Insight",
                            "RelatedQuestions",
                          ])}
                          registry={registry}
                        />
                      </details>
                    )}
                </JSONUIProvider>
              </DataContext.Provider>
            </FaqContext.Provider>
            {turn.context.sop?.phase !== "collect" && (
              <>
                <div className="faq-sources">
                  参考知识：
                  {turn.context.sources.length
                    ? turn.context.sources.map((source: any) => (
                        <Tag key={source.id}>{source.title}</Tag>
                      ))
                    : "暂无匹配材料，回答将说明范围并继续澄清"}
                </div>
                <div className="faq-answer-feedback">
                  <span>这次回答解决了你的问题吗？</span>
                  <Button
                    size="small"
                    type={feedback[turn.id] === true ? "primary" : "default"}
                    icon={<LikeOutlined />}
                    disabled={feedbackBusy !== null}
                    onClick={() => rate(turn.id, true)}
                  >
                    已解决
                  </Button>
                  <Button
                    size="small"
                    type={feedback[turn.id] === false ? "primary" : "default"}
                    icon={<DislikeOutlined />}
                    disabled={feedbackBusy !== null}
                    onClick={() => rate(turn.id, false)}
                  >
                    继续问问
                  </Button>
                </div>
                {feedback[turn.id] === false && (
                  <p className="faq-followup-tip">
                    请告诉我具体停在哪一步或出现了什么提示，我会基于前面的对话继续回答。
                  </p>
                )}
              </>
            )}
          </section>
        ))}
        {pending && (
          <div className="faq-pending">
            <div className="faq-user-question">
              <span>你</span>
              <p>{pending}</p>
            </div>
            <Alert
              type="info"
              showIcon
              message={
                mode === "llm"
                  ? "AI 正在理解问题并组织适合你的界面…"
                  : "正在加载本地示例…"
              }
            />
          </div>
        )}
        <div ref={bottom} />
      </div>
      {error && (
        <Alert
          type="error"
          showIcon
          message="暂时没能完成回答"
          description={error}
          closable
          onClose={() => setError("")}
        />
      )}
      <div className="faq-question-box">
        <Input.TextArea
          aria-label="向智能FAQ提问"
          placeholder="例如：充值成功后道具没到账，我该怎么查询？"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={2000}
          autoSize={{ minRows: 2, maxRows: 5 }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              ask(question);
            }
          }}
        />
        <div>
          <span>请勿输入密码、验证码或支付敏感信息</span>
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={busy}
            disabled={!question.trim()}
            onClick={() => ask(question)}
          >
            发送问题
          </Button>
        </div>
      </div>
      <p className="faq-disclaimer">
        {mode === "demo"
          ? "本地示例不调用大模型；"
          : "大模型回答基于当前演示知识，可能需要你补充信息；"}
        查询仅返回模拟数据，不执行真实交易、退款、领奖或账号变更。
      </p>
      <Drawer
        title="我的历史问答"
        open={historyOpen}
        onClose={onHistoryClose}
        width={500}
      >
        {history.length ? (
          history.map((item) => (
            <button
              className="history-entry"
              key={item.id}
              onClick={() => restore(item.id)}
            >
              <strong>{item.title}</strong>
              <span>
                {item.turns} 次问答 ·{" "}
                {new Date(item.created).toLocaleString("zh-CN")}
              </span>
            </button>
          ))
        ) : (
          <Empty description="提问后会保存到这里" />
        )}
      </Drawer>
      <Drawer
        title="本次生成的界面结构"
        open={!!json}
        onClose={() => setJson(null)}
        width={650}
      >
        <pre className="json-code">{JSON.stringify(json, null, 2)}</pre>
      </Drawer>
    </div>
  );
}
