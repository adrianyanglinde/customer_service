import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { validateTree } from "../../shared/protocolRules.js";
import { validateFaqSopOutput } from "../modules/faq/faq.sop.js";

export type Scene = "analytics" | "faq";
export interface Generation {
  title: string;
  summary: string;
  spec: {
    root: string;
    elements: Record<
      string,
      { type: string; props: Record<string, any>; children?: string[] }
    >;
  };
}
const directory = resolve(process.env.UI_PROTOCOL_DIR || "protocol");
const read = (name: string) => readFileSync(resolve(directory, name), "utf8");
const manifest = JSON.parse(read("manifest.json"));
if (
  manifest.protocol !== "service-studio-ui" ||
  !["2.0.0", "2.1.0"].includes(manifest.version)
) {
  throw new Error("不支持的UI协议版本，请将前后端与协议包一同构建发布");
}
for (const name of [
  "components.json",
  "rules.json",
  ...["analytics", "faq"].flatMap((scene) => [
    `${scene}.schema.json`,
    `${scene}.prompt.txt`,
  ]),
]) {
  const actual = createHash("sha256").update(read(name)).digest("hex");
  if (actual !== manifest.files[name])
    throw new Error(`UI协议文件摘要不匹配：${name}，请重新构建协议包`);
}
const rules = JSON.parse(read("rules.json"));
const ajv = new Ajv2020({ allErrors: true });
const validators = Object.fromEntries(
  (["analytics", "faq"] as const).map((scene) => [
    scene,
    ajv.compile(JSON.parse(read(`${scene}.schema.json`))),
  ]),
);
const prompts = Object.fromEntries(
  (["analytics", "faq"] as const).map((scene) => [
    scene,
    read(`${scene}.prompt.txt`),
  ]),
);
export function protocolPrompt(scene: Scene): string {
  return prompts[scene];
}
export function validateGeneration(
  value: unknown,
  scene: Scene,
  context?: Record<string, any>,
): Generation {
  const validate = validators[scene];
  if (!validate || !validate(value))
    throw new Error(
      `组件协议校验失败: ${ajv.errorsText(validate?.errors, { separator: "；" }).slice(0, 700)}`,
    );
  const output = validateTree(value, scene, rules, context) as Generation;
  if (scene === "faq") validateFaqSopOutput(output, context);
  return output;
}
export function describeValidationError(error: unknown): string {
  if (error instanceof SyntaxError) return "输出不是单个完整 JSON 对象";
  return error instanceof Error ? error.message.slice(0, 700) : "未知结构错误";
}
