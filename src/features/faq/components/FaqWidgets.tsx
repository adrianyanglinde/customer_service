import { useContext, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Input,
  Radio,
  Space,
  Tag,
  Typography,
} from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { choiceFollowup, faqActions } from "../../../../shared/faq.js";
import { FaqContext } from "../context/FaqContext";
import { api } from "../../../lib/api";
export function AnswerView({ title, text }: { title: string; text: string }) {
  const { collecting } = useContext(FaqContext);
  if (collecting) return <p className="faq-step-intro">{text}</p>;
  return (
    <Card className="surface faq-answer-card">
      <Typography.Title level={4}>{title}</Typography.Title>
      {text
        .split(/\n+/)
        .filter(Boolean)
        .map((paragraph, i) => (
          <Typography.Paragraph key={i}>{paragraph}</Typography.Paragraph>
        ))}
    </Card>
  );
}
export function SelfServiceView({
  title,
  label,
  action,
}: {
  title: string;
  label: string;
  action: keyof typeof faqActions;
}) {
  const { generationId } = useContext(FaqContext),
    config = faqActions[action];
  const [value, setValue] = useState(""),
    [data, setData] = useState<any>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  async function query() {
    if (loading) return;
    setLoading(true);
    setError("");
    setData(null);
    try {
      setData(await api("/faq/tools", { generationId, action, value }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <Card className="surface faq-tool-card">
      <div className="card-head">
        <h3>{title}</h3>
        <Tag color="blue">只读模拟查询</Tag>
      </div>
      <p>{config.note}</p>
      <Space.Compact block>
        <Input
          aria-label={config.label + "编号"}
          value={value}
          placeholder={config.placeholder}
          onChange={(e) => setValue(e.target.value)}
          onPressEnter={query}
          maxLength={80}
        />
        <Button
          type="primary"
          loading={loading}
          disabled={!value.trim()}
          icon={<SearchOutlined />}
          onClick={query}
        >
          {label}
        </Button>
      </Space.Compact>
      <Button
        type="link"
        size="small"
        onClick={() => setValue(config.placeholder)}
      >
        填入演示编号
      </Button>
      {error && <Alert type="error" message={error} showIcon />}
      {data && (
        <>
          <Descriptions
            bordered
            size="small"
            column={1}
            title={data.title}
            items={data.rows.map((r: any, i: number) => ({
              key: i,
              label: r.label,
              children: r.value,
            }))}
          />
          <p className="card-description">
            本次展示来自本地模拟记录，不代表真实交易或账号状态。
          </p>
        </>
      )}
    </Card>
  );
}
export function RelatedQuestionsView({
  title,
  questions,
}: {
  title: string;
  questions: string[];
}) {
  const { ask, busy } = useContext(FaqContext);
  return (
    <Card className="surface faq-related-card">
      <h3>{title}</h3>
      <Space wrap>
        {questions.map((question) => (
          <Button key={question} disabled={busy} onClick={() => ask(question)}>
            {question}
          </Button>
        ))}
      </Space>
    </Card>
  );
}

export function ChoiceListView({
  title,
  description,
  mode,
  options,
  submitLabel,
}: {
  title: string;
  description: string;
  mode: "single" | "multiple";
  options: string[];
  submitLabel: string;
}) {
  const { ask, busy, exclusiveOptions } = useContext(FaqContext);
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const sendingRef = useRef(false);
  const disabled = busy || sending || submitted;
  async function submit() {
    if (disabled || sendingRef.current || !selected.length) return;
    sendingRef.current = true;
    setSending(true);
    try {
      if (
        await ask(
          choiceFollowup(
            title,
            options.filter((option) => selected.includes(option)),
          ),
        )
      )
        setSubmitted(true);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }
  return (
    <Card className="surface faq-choice-card">
      <div className="card-head">
        <h3>{title}</h3>
        <Tag>{mode === "single" ? "单选" : "多选"}</Tag>
      </div>
      {description && <p className="card-description">{description}</p>}
      {mode === "single" ? (
        <Radio.Group
          aria-label={title}
          className="faq-choice-options"
          value={selected[0]}
          disabled={disabled}
          onChange={(event) => setSelected([event.target.value])}
        >
          {options.map((option) => (
            <Radio key={option} value={option}>
              {option}
            </Radio>
          ))}
        </Radio.Group>
      ) : (
        <Checkbox.Group
          aria-label={title}
          className="faq-choice-options"
          value={selected}
          disabled={disabled}
          onChange={(values) => {
            const next = values as string[];
            const addedExclusive = next.find(
              (value) =>
                exclusiveOptions.includes(value) && !selected.includes(value),
            );
            setSelected(
              addedExclusive
                ? [addedExclusive]
                : next.filter((value) => !exclusiveOptions.includes(value)),
            );
          }}
        >
          {options.map((option) => (
            <Checkbox key={option} value={option}>
              {option}
            </Checkbox>
          ))}
        </Checkbox.Group>
      )}
      <div className="faq-choice-footer">
        <span aria-live="polite">
          {submitted
            ? "已提交，可查看下方的后续解答"
            : `已选 ${selected.length} 项`}
        </span>
        <Button
          type="primary"
          disabled={disabled || !selected.length}
          loading={sending}
          onClick={submit}
        >
          {submitted ? "已提交" : submitLabel}
        </Button>
      </div>
    </Card>
  );
}
