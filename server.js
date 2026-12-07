const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();

const PORT = process.env.PORT || 3000;

// Original application
const TARGET_URL = "https://fluxwallet.ai.studio";

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "online",
    service: "Payflow Proxy",
    upstream: TARGET_URL
  });
});

// Reverse proxy
const proxy = createProxyMiddleware({
  target: TARGET_URL,

  changeOrigin: true,

  ws: true,

  secure: true,

  followRedirects: false,

  xfwd: true,

  logger: console,

  on: {
    proxyReq: (proxyReq, req) => {
      console.log(
        `[PROXY] ${req.method} ${req.originalUrl}`
      );

      // Forward the original request path and query.
      proxyReq.setHeader(
        "X-Forwarded-Host",
        req.headers.host || ""
      );
    },

    proxyRes: (proxyRes, req) => {
      console.log(
        `[RESPONSE] ${proxyRes.statusCode} ${req.originalUrl}`
      );

      // Rewrite cookie domains where applicable.
      const cookies = proxyRes.headers["set-cookie"];

      if (cookies) {
        proxyRes.headers["set-cookie"] = cookies.map(
          cookie => cookie.replace(
            /;\s*Domain=[^;]+/gi,
            ""
          )
        );
      }
    },

    error: (err, req, res) => {
      console.error("[PROXY ERROR]", err.message);

      if (!res.headersSent) {
        res.writeHead(502, {
          "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
          error: "Upstream application unavailable"
        }));
      }
    }
  }
});

// Forward application requests.
app.use("/", proxy);

// Start server
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Payflow Proxy running on port ${PORT}`);
});

// WebSocket support
server.on("upgrade", proxy.upgrade);
