import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("dist/arcana/browser");
// The same headers of the published site, so that the tests meet the same walls.
const { headers } = JSON.parse(await readFile("vercel.json", "utf8"));
const walls = Object.fromEntries(headers.at(-1).headers.map((h) => [h.key, h.value]));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};
http
  .createServer(async (req, res) => {
    try {
      const name = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const target = path.resolve(root, "." + name);
      if (!target.startsWith(root + path.sep) && target !== root) {
        res.writeHead(403).end();
        return;
      }
      let body;
      let file = target;
      try {
        body = await readFile(file);
      } catch {
        file = path.join(root, "index.html");
        body = await readFile(file);
      }
      res.writeHead(200, {
        ...walls,
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(500).end();
    }
  })
  .listen(4200, "127.0.0.1");
