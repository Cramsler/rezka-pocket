import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const dataDir = await mkdtemp(path.join(tmpdir(), "rezka-pocket-test-"));
const child = spawn(process.execPath, ["server/index.mjs", "--production"], {
  env: { ...process.env, PORT: "0", HOST: "127.0.0.1", DATA_DIR: dataDir },
  stdio: ["ignore", "pipe", "pipe"],
});
const url = await new Promise((resolve, reject) => {
  const timer = setTimeout(
    () => reject(new Error("Server failed to start")),
    10000,
  );
  child.stdout.on("data", (b) => {
    const m = b.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
    if (m) {
      clearTimeout(timer);
      resolve(m[0]);
    }
  });
  child.on("error", reject);
});
after(async () => {
  child.kill();
  await once(child, "exit");
  for (const name of ["session-key", "sessions"])
    await unlink(path.join(dataDir, name)).catch(() => {});
  await rmdir(dataDir);
});
test("anonymous session and account routes have no private response cache", async () => {
  let r = await fetch(url + "/api/session");
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), { authenticated: false });
  for (const route of [
    "/api/catalog",
    "/api/detail?path=/series/drama/92793-glubina-2026.html",
  ]) {
    r = await fetch(url + route);
    assert.equal(r.status, 401);
    assert.equal(typeof (await r.json()).error, "string");
  }
});
test("rejects cross-origin mutation before contacting the source", async () => {
  const r = await fetch(url + "/api/logout", {
    method: "POST",
    headers: {
      Origin: "https://evil.test",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(r.status, 403);
});
test("rejects empty login locally and logs out without source credentials", async () => {
  let r = await fetch(url + "/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(r.status, 400);
  r = await fetch(url + "/api/logout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.deepEqual(await r.json(), { ok: true });
});
