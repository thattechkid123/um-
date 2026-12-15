export const MAX_QUERY_LENGTH = 160;
export const MAX_RESULTS = 50;

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function terms(value) {
  return value.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function hostname(value) {
  const host = typeof value === "string" ? value.trim().toLowerCase() : "";
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (!host || host.length > 253 || !host.split(".").every(label => validLabel.test(label))) {
    throw new TypeError("Use exact hostnames in allowedHosts, with no schemes, paths, or wildcards.");
  }
  return host;
}

function approvedUrl(value, allowedHosts) {
  if (typeof value !== "string" || !/^https:\/\//i.test(value) || /[\\\s]/u.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || !allowedHosts.has(url.hostname)) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function buildIndex(catalog) {
  if (!catalog || !Array.isArray(catalog.allowedHosts) || !Array.isArray(catalog.entries)) {
    throw new TypeError("Provide allowedHosts and entries arrays.");
  }
  const allowedHosts = new Set(catalog.allowedHosts.map(hostname));
  const seen = new Set();
  const entries = [];
  for (const entry of catalog.entries) {
    const title = text(entry?.title, 160);
    const url = approvedUrl(entry?.url, allowedHosts);
    if (!title || !url || seen.has(url.href)) continue;
    const description = text(entry.description, 500);
    const tags = Array.isArray(entry.tags) ? entry.tags.slice(0, 20).map(tag => text(tag, 48)).join(" ") : "";
    seen.add(url.href);
    entries.push({
      title,
      url: url.href,
      hostname: url.hostname,
      description,
      titleTerms: terms(title),
      tagTerms: terms(tags),
      descriptionTerms: terms(description),
      hostTerms: terms(url.hostname),
    });
  }
  return { entries, skipped: catalog.entries.length - entries.length };
}

function weight(field, token, exact, prefix) {
  if (field.includes(token)) return exact;
  return field.some(word => word.startsWith(token)) ? prefix : 0;
}

export function searchIndex(index, query) {
  const tokens = [...new Set(terms(text(query, MAX_QUERY_LENGTH)))];
  if (!tokens.length) return { results: [], total: 0 };
  const ranked = [];
  for (const entry of index.entries) {
    let score = 0;
    for (const token of tokens) {
      const points = Math.max(
        weight(entry.titleTerms, token, 12, 8),
        weight(entry.tagTerms, token, 6, 4),
        weight(entry.descriptionTerms, token, 3, 1),
        weight(entry.hostTerms, token, 3, 1),
      );
      if (!points) {
        score = 0;
        break;
      }
      score += points;
    }
    if (score) ranked.push({ entry, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return { total: ranked.length, results: ranked.slice(0, MAX_RESULTS).map(match => match.entry) };
}
