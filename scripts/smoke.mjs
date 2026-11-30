#!/usr/bin/env node
/**
 * Light smoke: local static checks already ran via `npm run check`.
 * Then curl live API health + posts probe (no secrets, read-only).
 */

const API_BASE = process.env.API_BASE_URL || "https://api.muonnoi.org";
const HEALTH_URL = `${API_BASE}/api/health`;
const POSTS_URL = `${API_BASE}/api/posts`;

async function getJson(url) {
  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" }
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

function fail(msg) {
  console.error("SMOKE FAIL:", msg);
  process.exit(1);
}

const health = await getJson(HEALTH_URL);
if (!health.ok) fail(`${HEALTH_URL} → HTTP ${health.status}`);
if (!health.body || health.body.ok !== true) {
  fail(`${HEALTH_URL} → body.ok !== true: ${JSON.stringify(health.body)}`);
}
console.log("health OK:", HEALTH_URL, health.body.service || "");

const posts = await getJson(POSTS_URL);
if (!posts.ok) fail(`${POSTS_URL} → HTTP ${posts.status}`);
if (!posts.body || posts.body.ok !== true || !Array.isArray(posts.body.data)) {
  fail(`${POSTS_URL} → invalid payload`);
}
console.log("posts OK:", POSTS_URL, `(${posts.body.data.length} items)`);

console.log("smoke PASS");
