import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildIndex, MAX_RESULTS, searchIndex } from "../public/search.js";
import { createPreviewServer } from "../scripts/serve.js";

const sample = JSON.parse(await readFile(new URL("../examples/catalog.json", import.meta.url), "utf8"));

const network = { title: "Network setup", url: "https://docs.example/network", tags: ["Wi-Fi", "setup"] };
const account = { title: "Create an account", url: "https://docs.example/account", description: "Account setup and network support." };
const index = buildIndex({ allowedHosts: ["docs.example"], entries: [account, network] });
const titles = query => searchIndex(index, query).results.map(entry => entry.title);

test("ranks titles ahead of descriptions and supports prefixes", () => {
  assert.deepEqual(titles("NETW"), [network.title, account.title]);
  assert.deepEqual(titles("wi-fi"), [network.title]);
  assert.deepEqual(titles("network account"), [account.title]);
});

test("requires every term and handles blank or punctuation-only queries", () => {
  for (const query of ["network library", "", "   ", "?!", "unmatched"]) assert.deepEqual(titles(query), []);
});

test("only indexes HTTPS links on exact configured hosts and deduplicates by URL", () => {
  const entries = [
    network,
    { ...network, title: "Duplicate network entry" },
    { title: "Other host", url: "https://unlisted.example/network" },
    { title: "Unlisted subdomain", url: "https://other.docs.example/network" },
    { title: "Insecure URL", url: "http://docs.example/network" },
    { title: "Nonstandard port", url: "https://docs.example:8443/network" },
    { title: "Broken URL", url: "not a URL" },
    { title: "Relative URL", url: "/network" },
    { title: "", url: "https://docs.example/empty" },
  ];
  const checked = buildIndex({ allowedHosts: ["DOCS.EXAMPLE"], entries });
  assert.equal(checked.skipped, entries.length - 1);
  assert.deepEqual(checked.entries.map(entry => entry.url), [network.url]);
  assert.throws(() => buildIndex({ allowedHosts: ["*.example"], entries: [] }), TypeError);
});

test("caps displayed results without losing the match count", () => {
  const entries = Array.from({ length: MAX_RESULTS + 2 }, (_, i) => ({ title: `Reference ${i}`, url: `https://docs.example/reference/${i}` }));
  const matches = searchIndex(buildIndex({ allowedHosts: ["docs.example"], entries }), "reference");
  assert.equal(matches.total, entries.length);
  assert.equal(matches.results.length, MAX_RESULTS);
});

test("the example catalog is searchable", () => {
  const demo = buildIndex(sample);
  assert.equal(demo.skipped, 0);
  assert.equal(searchIndex(demo, "library").total, 1);
});

test("the preview serves the app and catalog on localhost", async t => {
  const server = createPreviewServer();
  server.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, "listening");
  const origin = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Search approved sites/);
  const module = await fetch(`${origin}/app.js`, { method: "HEAD" });
  assert.match(module.headers.get("content-type"), /text\/javascript/);
  const catalog = await fetch(`${origin}/catalog.json`);
  assert.match(catalog.headers.get("content-type"), /application\/json/);
  assert.doesNotThrow(() => buildIndex(sample));
  const live = buildIndex(await catalog.json());
  assert.equal(live.skipped, 0);
  assert.equal((await fetch(`${origin}/not-a-page`)).status, 404);
});
