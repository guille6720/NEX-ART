/**
 * Demo accesible desde un celular vía ngrok.
 * Arranca un túnel HTTPS hacia el proxy público (4329) y luego la demo de NEX-ART.
 *
 * Uso: npm run demo:phone
 * Opcional: npm run demo:phone -- --voucher "ruta/al/voucher.pdf"
 */
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { PUBLIC_PROXY_PORT } from "./forward.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const { values } = parseArgs({
  options: {
    voucher: { type: "string" },
    "ngrok-domain": { type: "string" },
  },
  allowPositionals: true,
});

function stopChild(child) {
  if (!child || child.killed) return;
  child.kill();
}

async function waitForNgrokUrl(attempts = 40) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch("http://127.0.0.1:4040/api/tunnels");
      if (response.ok) {
        const payload = await response.json();
        const https = (payload.tunnels ?? []).find(
          (tunnel) => tunnel.public_url?.startsWith("https://"),
        );
        if (https?.public_url) return https.public_url.replace(/\/$/, "") + "/";
      }
    } catch {
      // ngrok todavía arranca
    }
    await delay(500);
  }
  throw new Error("No se pudo obtener la URL pública de ngrok (¿está autenticado?).");
}

const ngrokArgs = ["http", `127.0.0.1:${PUBLIC_PROXY_PORT}`, "--inspect=false", "--log=stdout"];
if (values["ngrok-domain"]) {
  ngrokArgs.push("--url", values["ngrok-domain"]);
}

const ngrok = spawn("ngrok", ngrokArgs, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
let demo;

function shutdown() {
  stopChild(demo);
  stopChild(ngrok);
}

ngrok.stdout.on("data", (chunk) => {
  const text = chunk.toString();
  if (/err|error|fail/i.test(text) && !/starting/i.test(text)) {
    process.stderr.write(text);
  }
});
ngrok.stderr.on("data", (chunk) => process.stderr.write(chunk));
ngrok.once("exit", (code) => {
  if (demo && !demo.killed) {
    console.error(`\nngrok terminó (${code ?? "?"}). Cierro la demo.`);
    shutdown();
    process.exit(code ?? 1);
  }
});

process.once("SIGINT", () => {
  shutdown();
  process.exit(130);
});
process.once("SIGTERM", () => {
  shutdown();
  process.exit(143);
});

try {
  const publicUrl = await waitForNgrokUrl();
  console.log(`\nTúnel listo: ${publicUrl}`);
  console.log("Compilando la demo (puede tardar un minuto)…\n");

  const demoArgs = [join(root, "scripts/demo/start.mjs"), "--public-url", publicUrl];
  if (values.voucher) demoArgs.push("--voucher", values.voucher);

  demo = spawn(process.execPath, demoArgs, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });

  const code = await new Promise((resolve) => {
    demo.once("exit", (exitCode) => resolve(exitCode ?? 1));
    demo.once("error", (error) => {
      console.error(error);
      resolve(1);
    });
  });

  shutdown();
  process.exit(code);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  shutdown();
  process.exit(1);
}
