// Render 单服务统一入口：同时启动网页服务 + 飞书机器人
// 全部使用 Node 内置模块，无需 npm install
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

// Render 自动注入 RENDER_EXTERNAL_URL（形如 https://xxx.onrender.com）
// 用它自动生成复判链接，部署后无需再手动配置
const externalUrl = process.env.RENDER_EXTERNAL_URL || "";
const env = {
  ...process.env,
  HOST: process.env.HOST || "0.0.0.0",
  SELF_JUDGE_URL:
    process.env.SELF_JUDGE_URL || (externalUrl ? `${externalUrl.replace(/\/$/, "")}/` : ""),
};

function launch(name, script) {
  const child = spawn(process.execPath, [script], {
    cwd: root,
    env,
    stdio: ["ignore", "inherit", "inherit"],
  });
  child.on("exit", (code, signal) => {
    console.error(`[${name}] 退出 code=${code} signal=${signal}，5 秒后重启`);
    setTimeout(() => launch(name, script), 5000);
  });
  child.on("error", (err) => console.error(`[${name}] 启动失败:`, err.message));
  return child;
}

const children = [launch("web", path.join(root, "app", "server.mjs"))];
// START_BOT=0 可只跑网页（本地排查用），云端默认两个都跑
if (process.env.START_BOT !== "0") {
  children.push(launch("bot", path.join(root, "agent-service", "index.mjs")));
}

console.log(
  `[start] 已启动网页服务${env.START_BOT === "0" ? "" : "与飞书机器人"}；复判链接 = ${env.SELF_JUDGE_URL || "(未设置)"}`
);

function shutdown() {
  children.forEach((child) => child.kill("SIGTERM"));
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
setInterval(() => {}, 1 << 30); // 保持父进程常驻
