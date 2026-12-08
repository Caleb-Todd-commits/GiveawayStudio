import http from "node:http";
import { readFile } from "node:fs/promises";
import { dispatch } from "./handler.mjs";
const page = () => readFile(new URL("./index.html", import.meta.url), "utf8");
http
  .createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 20000) {
        res.writeHead(413);
        res.end();
        return;
      }
    }
    const path = new URL(req.url, "http://localhost").pathname;
    const reply = await dispatch(req.method, path, body, page);
    res.writeHead(reply.statusCode, reply.headers);
    res.end(reply.body);
  })
  .listen(4550, "127.0.0.1", () => console.log("Open http://localhost:4550"));
