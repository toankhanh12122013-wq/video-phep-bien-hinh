import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

export function db() {
  if (!process.env.DATABASE_URL) throw new Error("Chưa đặt DATABASE_URL trên Vercel");
  return neon(process.env.DATABASE_URL);
}
export function body(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
}
function secret() {
  if (!process.env.TEACHER_PASSWORD) throw new Error("Chưa đặt TEACHER_PASSWORD trên Vercel");
  return process.env.TEACHER_PASSWORD;
}
const b64 = (x) => Buffer.from(x).toString("base64url");
export function signToken(payload, seconds) {
  const data = { ...payload, exp: Math.floor(Date.now() / 1000) + seconds };
  const head = b64(JSON.stringify(data));
  const sig = crypto.createHmac("sha256", secret()).update(head).digest("base64url");
  return head + "." + sig;
}
export function verifyToken(token, kind) {
  try {
    const [head, sig] = String(token || "").split(".");
    if (!head || !sig) return null;
    const expected = crypto.createHmac("sha256", secret()).update(head).digest("base64url");
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(head, "base64url").toString("utf8"));
    if (data.kind !== kind || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch { return null; }
}
export function hashPin(pin) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pin), salt, 32, { N: 16384, r: 8, p: 1 });
  return salt.toString("hex") + ":" + hash.toString("hex");
}
export function verifyPin(pin, stored) {
  try {
    const [saltHex, hashHex] = String(stored || "").split(":");
    const actual = crypto.scryptSync(String(pin), Buffer.from(saltHex, "hex"), 32, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(hashHex, "hex");
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}
export function ipHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return crypto.createHmac("sha256", secret()).update(ip).digest("hex");
}
export const validPin = (pin) => /^\d{4,6}$/.test(String(pin || ""));
