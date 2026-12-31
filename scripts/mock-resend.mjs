import { createServer } from "node:http";

const port = Number(process.env.MOCK_RESEND_PORT ?? 3456);
const sent = [];

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  if (req.method === "GET" && url.pathname === "/sent") {
    const email = (url.searchParams.get("email") ?? "").toLowerCase();
    const rows = email ? sent.filter((item) => item.to.includes(email)) : sent;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ count: rows.length, emails: rows }));
    return;
  }
  if (req.method === "POST" && url.pathname === "/emails") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    const to = Array.isArray(body.to) ? body.to.map((item) => String(item).toLowerCase()) : [String(body.to ?? "").toLowerCase()];
    sent.push({ to, subject: body.subject ?? "", from: body.from ?? "", reply_to: body.reply_to ?? "" });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: `mock-${sent.length}` }));
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(port, "127.0.0.1", () => {
  console.log(`mock resend on ${port}`);
});
