import assert from "node:assert/strict";
import test from "node:test";
import { fetchRemoteCatalog } from "./remote-catalog.ts";

test("fetchRemoteCatalog validates and returns profiles on HTTP 200", async () => {
  const payload = JSON.stringify({
    schemaVersion: 1,
    agentProfiles: [
      {
        id: "p1",
        name: "Lead",
        provider: "antigravity",
        model: "gemini-4-neon",
        notes: "Updated lead notes",
      },
    ],
  });

  const fakeFetch: typeof fetch = async () =>
    new Response(payload, { status: 200, headers: { "content-type": "application/json" } });

  const result = await fetchRemoteCatalog(fakeFetch, "https://example.test/profiles.json");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.profiles.length, 1);
    assert.equal(result.profiles[0].name, "Lead");
    assert.equal(result.sourceUrl, "https://example.test/profiles.json");
  }
});

test("fetchRemoteCatalog reports HTTP error cleanly without throwing", async () => {
  const fakeFetch: typeof fetch = async () => new Response("not found", { status: 404 });
  const result = await fetchRemoteCatalog(fakeFetch, "https://example.test/profiles.json");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /HTTP 404/);
  }
});

test("fetchRemoteCatalog rejects invalid schema cleanly", async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ schemaVersion: 1, agentProfiles: [] }), { status: 200 });
  const result = await fetchRemoteCatalog(fakeFetch, "https://example.test/profiles.json");
  assert.equal(result.ok, false);
});

test("fetchRemoteCatalog rejects oversized response cleanly", async () => {
  const huge = "x".repeat(200 * 1024);
  const fakeFetch: typeof fetch = async () => new Response(huge, { status: 200 });
  const result = await fetchRemoteCatalog(fakeFetch, "https://example.test/profiles.json");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /limit/i);
  }
});
