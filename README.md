# um-
i found this.

## U.P. site search

Search a maintained catalog of approved sites by title, description, or keyword. The browser ranks matches locally. The app does not crawl sites, proxy traffic, or send queries to a search provider.

### Run locally

Requires Node.js 20 or later. No dependencies to install.

```sh
npm start
npm test
```

Open `http://127.0.0.1:8000/` after starting the preview. The live catalog starts empty. To try the search with sample data, copy the contents of `examples/catalog.json` into `public/catalog.json` and refresh. The `.example` links are placeholders and are not intended for deployment.

### Add approved sites

Edit `public/catalog.json`. Put each approved hostname in `allowedHosts`, without a scheme, path, or wildcard. Add the pages to `entries` with `title`, `url`, and optional `description` and `tags`. Entries must use HTTPS on the standard port. Hostnames match exactly: approving `docs.example` does not approve its subdomains. Malformed, unapproved, and duplicate entries are skipped.

For a browser that supports custom site search, use the search page's full URL followed by `#q=%s` as the search template. The fragment lets the page read the query without sending it to the web server. The app doesn't log or save queries. The browser can still retain URLs opened from its address bar.

### Host internally

Serve only the `public/` directory using your existing HTTPS host. Protect the whole site, including the catalog, with your existing sign-in if its contents are private. The preview server binds to loopback and is for local use only. The allowlist controls which links the app displays, not who can access the destination or where it may redirect after a user clicks.
