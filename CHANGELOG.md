# Changelog

All notable changes to `@inkless/mdbrowse` are documented in this file. From 0.2.3 onward this file is maintained automatically by [Release Please](https://github.com/googleapis/release-please) from Conventional Commit messages on `main`. The 0.1.0 → 0.2.2 entries below were backfilled by hand.

## [0.2.8](https://github.com/inkless/mdbrowse/compare/v0.2.7...v0.2.8) (2026-12-13)


### Bug Fixes

* avoid EMFILE in live reload on large directories ([#10](https://github.com/inkless/mdbrowse/issues/10)) ([a168fbb](https://github.com/inkless/mdbrowse/commit/a168fbbe9faeeba2f630e7833d3346101ac5b4e7))
* only reload tabs whose file or assets changed ([#11](https://github.com/inkless/mdbrowse/issues/11)) ([3ab3f5f](https://github.com/inkless/mdbrowse/commit/3ab3f5fd9e37d90f0a75218c14be6e0353d35284))
* pin Playwright jobs to Ubuntu 24.04 ([7890849](https://github.com/inkless/mdbrowse/commit/78908497193dfad2fa80aed4249d058bd9148b19))
* render HTML reports natively with relative assets ([e628df4](https://github.com/inkless/mdbrowse/commit/e628df48b3144382c5dac179674f432dc2f80a5b))

## [0.2.7](https://github.com/inkless/mdbrowse/compare/v0.2.6...v0.2.7) (2026-08-09)


### Bug Fixes

* improve file search relevance ([#7](https://github.com/inkless/mdbrowse/issues/7)) ([148aa8f](https://github.com/inkless/mdbrowse/commit/148aa8f44ff7787217829a0849c1ad0f12f85c09))

## [0.2.6](https://github.com/inkless/mdbrowse/compare/v0.2.5...v0.2.6) (2026-06-09)


### Features

* open search results in a new tab with Shift+Enter / Cmd+Click ([#4](https://github.com/inkless/mdbrowse/issues/4)) ([cc7fb89](https://github.com/inkless/mdbrowse/commit/cc7fb89f7d190b0d8cc06a26344290f34bed17cd))


### Bug Fixes

* use cmd/ctrl+enter to open search result in a new tab ([#6](https://github.com/inkless/mdbrowse/issues/6)) ([94ed892](https://github.com/inkless/mdbrowse/commit/94ed8927a270bd89731b2d92f18e462d11d80d84))

## [0.2.5](https://github.com/inkless/mdbrowse/compare/v0.2.4...v0.2.5) (2026-05-10)


### Features

* render source files with shiki highlighting and --code sidebar flag ([0303052](https://github.com/inkless/mdbrowse/commit/03030524930924881782c5b4ac5025106881b3e7))

## [0.2.4](https://github.com/inkless/mdbrowse/compare/v0.2.3...v0.2.4) (2026-05-04)


### Features

* **tree:** hide node_modules and other build dirs from sidebar by default ([5b259bc](https://github.com/inkless/mdbrowse/commit/5b259bcde6eaa0d60791d5a889a40c1859060fb5))


### Bug Fixes

* **search:** close the search modal on backdrop click ([ba23140](https://github.com/inkless/mdbrowse/commit/ba23140382ad34cbd0c47cdd29841a99e92d02fa))


### Documentation

* clarify mdbrowse serves the whole current directory, not just a file ([52a304a](https://github.com/inkless/mdbrowse/commit/52a304a686271938ec1559062bafa18fddf8a7ae))

## [0.2.3](https://github.com/inkless/mdbrowse/compare/v0.2.2...v0.2.3) (2026-05-04)


### Features

* **server:** fall back to next free port when requested one is busy ([54c2f9a](https://github.com/inkless/mdbrowse/commit/54c2f9ad75cf6b5762cdade318247b18f9b2ff08))
* **ui:** copy button on every shiki code block ([3ed3fc7](https://github.com/inkless/mdbrowse/commit/3ed3fc71aa48c123db098afaeb13578bf6f8aeb0))
* **ui:** copy markdown source to clipboard from a toolbar button ([5f72bc3](https://github.com/inkless/mdbrowse/commit/5f72bc324bdb59ad0af77831a567bb125ca6a36f))

## [0.2.2](https://github.com/inkless/mdbrowse/compare/v0.2.1...v0.2.2)

### Bug Fixes

- **ui:** reserve top space on mobile so the fixed toolbar (hamburger / search / width / theme) stops overlapping the page H1 below the 940px breakpoint ([437e59d](https://github.com/inkless/mdbrowse/commit/437e59d))

### Documentation

- lead `README.md` and the npm package description with the current feature set (sidebar, ⌘K search, live reload, synthetic dir listings, dual-theme shiki, programmatic API); demote the grip / go-grip lineage to a brief Heritage section ([c717d5f](https://github.com/inkless/mdbrowse/commit/c717d5f))

## [0.2.1](https://github.com/inkless/mdbrowse/compare/v0.1.0...v0.2.1)

The 0.2.0 tag was created but never published — `pnpm publish` doesn't perform npm-registry OIDC token exchange (only Sigstore provenance signing), so the release workflow's upload returned 404. 0.2.1 bundles the 0.2.0 changes with the workflow fixes and a few additional bug fixes.

### Features

- **search:** Cmd/Ctrl+K file search modal with fzf-style subsequence matching across filenames + folder names, native `<dialog>` for focus-trap + Esc, arrow-key navigation ([4e74577](https://github.com/inkless/mdbrowse/commit/4e74577))
- **server:** synthetic directory listing when a folder has no `README.md`, instead of a 404 dead-end ([6d765e0](https://github.com/inkless/mdbrowse/commit/6d765e0))

### Bug Fixes

- **server:** redirect-loop on directory URLs with a trailing slash ([66dc047](https://github.com/inkless/mdbrowse/commit/66dc047))
- **render:** stop heading text from rendering as a blue hyperlink (anchor mode `headerLink` → `linkInsideHeader`) ([c080406](https://github.com/inkless/mdbrowse/commit/c080406))
- **mermaid:** anchor zoom/pan toolbar to the diagram instead of the viewport ([bfa7d8b](https://github.com/inkless/mdbrowse/commit/bfa7d8b))
- **search:** respect explicit theme (`data-theme` on `<body>`) over system preference inside the modal ([8a0c250](https://github.com/inkless/mdbrowse/commit/8a0c250))

### CI

- switch to `npm publish` (npm 11.x via Node 24 LTS) for Trusted Publishing OIDC; previous `pnpm publish` couldn't exchange the GitHub OIDC token for an npm upload token ([d925221](https://github.com/inkless/mdbrowse/commit/d925221), [e60b007](https://github.com/inkless/mdbrowse/commit/e60b007), [2453890](https://github.com/inkless/mdbrowse/commit/2453890))
- add a separate Playwright e2e job, gated by `pnpm exec playwright install --with-deps chromium` ([0570d75](https://github.com/inkless/mdbrowse/commit/0570d75))

## [0.1.0](https://github.com/inkless/mdbrowse/releases/tag/v0.1.0)

First public release. Initial scope: feature-parity with [`go-grip`](https://github.com/inkless/go-grip) plus a folder-browser framing.

### Features

- **render:** GitHub-styled Markdown rendering via `markdown-it` 14 + anchor + task-lists + footnote + emoji (full GitHub set) + mathjax3 + custom mermaid client-render fence rule
- **plugins:** GitHub-flavored alerts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) with the real octicon SVGs; auto-linked `#NNN` issue references (when run inside a git repo); `<details>` state preservation across reloads via sessionStorage
- **highlight:** dual-theme syntax highlighting via [shiki](https://shiki.style) (`github-light` + `github-dark` via CSS variables; ~31 default langs preloaded; `createRendererWithHighlighting()` for reuse across requests)
- **server:** Node native HTTP server; `/static/*` from bundled assets, `/*.md` rendered on the fly, plain static fallback; path-traversal-safe; tiny Go-template subset interpreter for `layout.html`
- **tree:** file-tree sidebar that scans the served directory, sorts dirs first, filters dotfiles + non-md, highlights the current file, opens containing dirs by default
- **live-reload:** chokidar + ws on the same HTTP port (`/__mdbrowse_livereload`); auto-reconnect; gated by `--no-reload`
- **api:** typed programmatic API — `renderMarkdown`, `renderMarkdownWithHighlighting`, `serveMarkdown`, `createRendererWithHighlighting` — for embedding inside a Node service
- **cli:** `mdbrowse [options] [file]` with `--browser`, `--host`, `--port`, `--bounding-box`, `--no-reload` flags

### Distribution

- npm package published as `@inkless/mdbrowse` (binary command `mdbrowse`)
- Tag-triggered GitHub release workflow with `npm publish --access public --provenance` via Trusted Publishing OIDC (no `NPM_TOKEN` secret)
