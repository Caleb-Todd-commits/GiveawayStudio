import { start, read, inspect } from "./game.mjs";
import { makeFen } from "chessops/fen";
import { analyse } from "./engine.mjs";

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export async function api(path, body) {
  if (!["/state", "/hint", "/bot"].includes(path))
    throw new RequestError(404, "Unknown route.");
  let state;
  try {
    state = inspect(body);
  } catch {
    throw new RequestError(400, "Check the FEN and move history.");
  }
  if (path === "/state") return state;
  if (state.result) throw new RequestError(409, "This game has finished.");
  const level = path === "/hint" ? 5 : body.level;
  if (!Number.isInteger(level) || level < 0 || level > 5)
    throw new RequestError(400, "Choose a valid bot level.");
  if (level === 0 && Math.random() < 0.8)
    return {
      best: state.legal[Math.floor(Math.random() * state.legal.length)],
    };
  return analyse(
    state,
    makeFen(read(body.fen || start).toSetup()),
    body.moves || [],
    level,
    path === "/hint",
  );
}
async function readPage() {
  const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
  const r = await new S3Client({}).send(
    new GetObjectCommand({ Bucket: process.env.BUCKET, Key: "index.html" }),
  );
  return r.Body.transformToString();
}
export async function dispatch(method, path, rawBody, page = readPage) {
  const json = (statusCode, value) => ({
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value),
  });
  try {
    if (method === "GET" && path === "/")
      return {
        statusCode: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
        body: await page(),
      };
    if (!["/state", "/hint", "/bot"].includes(path))
      return json(404, { error: "Unknown route." });
    if (method !== "POST")
      return json(405, { error: "Use POST for this route." });
    if (typeof rawBody !== "string" || rawBody.length > 20000)
      return json(400, { error: "Invalid request size." });
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json(400, { error: "Invalid JSON." });
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return json(400, { error: "Expected a position object." });
    return json(200, await api(path, body));
  } catch (e) {
    if (e instanceof RequestError) return json(e.status, { error: e.message });
    console.error("Giveaway Studio request failed", e.message);
    return json(503, {
      error: "Service temporarily unavailable. Please retry.",
    });
  }
}
export function handler(event) {
  const body = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString()
    : event.body;
  return dispatch(
    event.requestContext?.http?.method ?? event.httpMethod,
    event.rawPath ?? event.path,
    body,
  );
}
