import { buildIndex, MAX_QUERY_LENGTH, searchIndex } from "./search.js";

const form = document.getElementById("search-form");
const fields = document.getElementById("search-fields");
const input = document.getElementById("query");
const status = document.getElementById("status");
const note = document.getElementById("catalog-note");
const results = document.getElementById("results");

function resultElement(entry) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  const host = document.createElement("span");
  link.href = entry.url;
  link.rel = "noreferrer";
  link.textContent = entry.title;
  host.className = "result-host";
  host.textContent = entry.hostname;
  item.append(link, host);
  if (entry.description) {
    const description = document.createElement("p");
    description.textContent = entry.description;
    item.append(description);
  }
  return item;
}

function startSearch(index) {
  function render() {
    results.replaceChildren();
    results.hidden = true;
    if (!index.entries.length) {
      status.textContent = "No approved sites are configured yet.";
      return;
    }
    if (!input.value.trim()) {
      status.textContent = "Enter a topic or page title to search.";
      return;
    }
    const matches = searchIndex(index, input.value);
    if (!matches.total) {
      status.textContent = "No matches. Try a shorter keyword or a different topic.";
      return;
    }
    status.textContent = matches.results.length < matches.total
      ? `Showing ${matches.results.length} of ${matches.total} results.`
      : `${matches.total} ${matches.total === 1 ? "result" : "results"}.`;
    results.append(...matches.results.map(resultElement));
    results.hidden = false;
  }

  function searchFromAddress() {
    const params = new URLSearchParams(window.location.hash.slice(1));
    input.value = (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH);
    render();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const page = new URL(window.location.href);
    if (page.hash.startsWith("#q=")) {
      page.hash = "";
      window.history.replaceState(window.history.state, "", page);
    }
    render();
  });
  window.addEventListener("hashchange", searchFromAddress);
  fields.disabled = false;
  searchFromAddress();
}

try {
  const response = await fetch(new URL("./catalog.json", import.meta.url), { redirect: "error" });
  if (!response.ok) throw new Error("Catalog request failed");
  const index = buildIndex(await response.json());
  if (index.skipped) {
    note.textContent = "Some catalog entries were skipped. Check the catalog for invalid, unapproved, or duplicate links.";
    note.hidden = false;
  }
  startSearch(index);
} catch {
  status.textContent = "The approved catalog couldn't be loaded. Reload the page or contact your site administrator.";
}
