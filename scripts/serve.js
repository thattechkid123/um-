import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const root = new URL("../public/", import.meta.url);
const routes = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/styles.css", ["styles.css", "text/css"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/search.js", ["search.js", "text/javascript"]],
  ["/catalog.json", ["catalog.json", "application/json"]],
]);
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export function createPreviewServer() {
  return createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { ...headers, Allow: "GET, HEAD" });
      return response.end();
    }
    const [pathname] = (request.url ?? "/").split("?", 1);
    const asset = routes.get(pathname);
    if (!asset) {
      response.writeHead(404, headers);
      return response.end();
    }
    try {
      const [file, type] = asset;
      const contents = await readFile(new URL(file, root));
      response.writeHead(200, { ...headers, "Content-Type": `${type}; charset=utf-8`, "Content-Length": contents.length });
      response.end(request.method === "HEAD" ? undefined : contents);
    } catch {
      response.writeHead(500, headers);
      response.end();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createPreviewServer().listen(8000, "127.0.0.1", () => {
    console.log("U.P. Site Search is available at http://127.0.0.1:8000/");
  });
}
