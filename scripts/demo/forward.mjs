import { createServer, request as requestUpstream } from "node:http";
import { API_PORT, APP_PORT, HOST } from "./config.mjs";

export const PUBLIC_PROXY_PORT = 4329;
const signedPdfPath = /^\/storage\/v1\/object\/sign\/(art-templates|signed-vouchers)\/[a-z0-9/-]+\.pdf$/;
const appReadPath = /^(?:\/$|\/favicon\.ico$|\/_next\/|\/admin(?:\/|$)|\/v\/[a-z0-9]{8,32}$|\/api\/admin\/billing\/export$)/;
const appWritePath = /^(?:\/admin(?:\/|$)|\/api\/trips\/[a-z0-9]{8,32}\/sign$)/;

export async function startPublicDemoProxy(origin) {
  const server = createServer((request, response) => {
    const headers = {
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
    };

    if (request.headers.host !== origin.host || !request.url?.startsWith("/") || request.url.startsWith("//")) {
      response.writeHead(404, headers).end();
      return;
    }
    const url = new URL(origin.origin + request.url);
    const read = request.method === "GET" || request.method === "HEAD";
    const storage = read && (url.pathname === "/traslados-demo.xlsx" || signedPdfPath.test(url.pathname));
    const app = (read && appReadPath.test(url.pathname)) ||
      (request.method === "POST" && appWritePath.test(url.pathname));
    if (!storage && !app) {
      response.writeHead(404, headers).end();
      return;
    }

    const requestHeaders = {
      ...request.headers,
      host: origin.host,
      "x-forwarded-host": origin.host,
      "x-forwarded-proto": "https",
      "x-forwarded-port": "443",
    };
    if (storage) {
      delete requestHeaders.authorization;
      delete requestHeaders.cookie;
    }
    const upstream = requestUpstream({
      hostname: HOST,
      port: storage ? API_PORT : APP_PORT,
      path: url.pathname + url.search,
      method: request.method,
      headers: requestHeaders,
    }, (result) => {
      const responseHeaders = { ...result.headers, ...headers };
      if (responseHeaders["set-cookie"]) {
        responseHeaders["set-cookie"] = responseHeaders["set-cookie"].map((cookie) =>
          /;\s*secure(?:;|$)/i.test(cookie) ? cookie : `${cookie}; Secure`,
        );
      }
      if (storage) responseHeaders["cache-control"] = "private, no-store";
      response.writeHead(result.statusCode ?? 502, responseHeaders);
      result.pipe(response);
    });
    upstream.once("error", () => {
      if (!response.headersSent) response.writeHead(502, headers);
      response.end("La demo todavía no está disponible.");
    });
    response.once("close", () => {
      if (!response.writableFinished) upstream.destroy();
    });
    request.pipe(upstream);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(PUBLIC_PROXY_PORT, HOST, resolve);
  });
  return server;
}
