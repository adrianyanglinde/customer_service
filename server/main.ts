import "dotenv/config";
import { createApp } from "./app.js";
import { modelConfig } from "./generation/model.js";
const app = await createApp();
app.enableShutdownHooks();
const port = Number(process.env.PORT || 3001);
await app.listen(port, "127.0.0.1");
console.log(
  `Service Studio NestJS: http://127.0.0.1:${port} · ${modelConfig().apiKey ? "LLM 已配置" : "本地演示模式，填写 .env 启用 LLM"}`,
);
