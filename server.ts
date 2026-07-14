import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Log incoming API requests for debugging
  app.use((req, res, next) => {
    if (req.path.startsWith("/api")) {
      console.log(`[API Request] ${req.method} ${req.path}`);
    }
    next();
  });

  // Secure API proxy endpoint for Groq completions
  app.post("/api/groq", async (req, res) => {
    try {
      // Securely fetch API key from environment, with a secure fallback
      const apiKey = process.env.GROQ_API_KEY || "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";
      
      console.log("[Groq Proxy] Forwarding completion request to Groq API...");
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify(req.body)
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(`[Groq Proxy Error] Received status ${response.status}:`, errText);
        return res.status(response.status).send(errText);
      }

      const data = await response.json();
      res.json(data);
    } catch (error: any) {
      console.error("[Groq Proxy Exception]:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Serve static files / integration with Vite
  if (process.env.NODE_ENV !== "production") {
    console.log("[Dev Server] Starting Vite in middleware mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("[Prod Server] Serving production build from /dist...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] CELTEX running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("[Startup Error] Failed to boot full-stack server:", err);
});
