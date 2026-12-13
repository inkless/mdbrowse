import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { clientSnippet, isIgnoredPath, toUrlPath } from "./live-reload.js";
import { type ServerHandle, serveMarkdown } from "./server.js";

let dir: string;
let handle: ServerHandle;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "mdbrowse-live-"));
  writeFileSync(join(dir, "README.md"), "# v1\n");
  handle = await serveMarkdown(null, {
    directory: dir,
    port: 0,
    browser: false,
    reload: true,
  });
});

afterEach(async () => {
  if (handle) await handle.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("live reload", () => {
  it("injects the client snippet when reload is enabled", async () => {
    const res = await fetch(handle.url);
    const body = await res.text();
    expect(body).toContain("__mdbrowse_livereload");
    expect(body).toContain("location.reload");
  });

  it("embeds the page's own file in the client snippet", async () => {
    const res = await fetch(handle.url);
    const body = await res.text();
    expect(body).toContain('"files":["/README.md"]');
  });

  it("broadcasts the changed path over the websocket on file change", async () => {
    const wsUrl = handle.url.replace(/^http/, "ws").replace(/README\.md$/, "");
    const ws = new WebSocket(`${wsUrl}__mdbrowse_livereload`);

    await new Promise<void>((ok, fail) => {
      ws.on("open", () => ok());
      ws.on("error", fail);
    });

    const reloadPromise = new Promise<string>((ok) => {
      ws.on("message", (data) => ok(data.toString()));
    });

    // Give the watcher a moment to start, then write.
    await new Promise((r) => setTimeout(r, 100));
    mkdirSync(join(dir, "docs"));
    await new Promise((r) => setTimeout(r, 100));
    writeFileSync(join(dir, "docs", "guide.md"), "# v2\n");

    const message = await Promise.race([
      reloadPromise,
      new Promise<string>((_, fail) =>
        setTimeout(() => fail(new Error("timeout waiting for reload")), 5000),
      ),
    ]);

    const parsed = JSON.parse(message);
    expect(parsed.type).toBe("change");
    // The docs/ mkdir may land in the same or an earlier batch.
    const later = await new Promise<string[]>((ok) => {
      if (parsed.paths.includes("/docs/guide.md")) ok(parsed.paths);
      ws.on("message", (data) => {
        const next = JSON.parse(data.toString());
        if (next.paths.includes("/docs/guide.md")) ok(next.paths);
      });
    });
    expect(later).toContain("/docs/guide.md");
    ws.close();
  }, 10_000);
});

describe("client snippet deps", () => {
  it("converts filesystem paths to URL paths", () => {
    const snippet = clientSnippet("/srv/root", {
      files: ["/srv/root/docs/a b.md"],
      dirs: ["/srv/root", "/srv/root/docs"],
    });
    expect(snippet).toContain('"files":["/docs/a b.md"]');
    expect(snippet).toContain('"dirs":["/","/docs/"]');
  });

  it("escapes markup in embedded paths", () => {
    const snippet = clientSnippet("/srv/root", { files: ["/srv/root/</script>.md"] });
    expect(snippet).not.toContain("</script>.md");
  });

  it("maps watcher-relative names to URL paths", () => {
    expect(toUrlPath("README.md")).toBe("/README.md");
    expect(toUrlPath("docs/guide.md")).toBe("/docs/guide.md");
  });
});

describe("live reload ignore rules", () => {
  it("ignores dotfiles and conventional build/dep dirs", () => {
    expect(isIgnoredPath("node_modules/foo/README.md")).toBe(true);
    expect(isIgnoredPath("pkg/node_modules/foo/index.js")).toBe(true);
    expect(isIgnoredPath(".git/index")).toBe(true);
    expect(isIgnoredPath("docs/.DS_Store")).toBe(true);
    expect(isIgnoredPath("dist/out.js")).toBe(true);
    expect(isIgnoredPath("docs\\node_modules\\a.md")).toBe(true);
  });

  it("does not ignore regular files", () => {
    expect(isIgnoredPath("README.md")).toBe(false);
    expect(isIgnoredPath("docs/guide.md")).toBe(false);
    expect(isIgnoredPath("distribution/notes.md")).toBe(false);
  });

  it("does not broadcast for changes inside node_modules", async () => {
    mkdirSync(join(dir, "node_modules"));
    const wsUrl = handle.url.replace(/^http/, "ws").replace(/README\.md$/, "");
    const ws = new WebSocket(`${wsUrl}__mdbrowse_livereload`);
    await new Promise<void>((ok, fail) => {
      ws.on("open", () => ok());
      ws.on("error", fail);
    });
    let received = false;
    ws.on("message", () => {
      received = true;
    });

    await new Promise((r) => setTimeout(r, 100));
    writeFileSync(join(dir, "node_modules", "x.md"), "# ignored\n");
    await new Promise((r) => setTimeout(r, 500));

    expect(received).toBe(false);
    ws.close();
  });
});

describe("live reload disabled", () => {
  it("does not inject the snippet when reload:false", async () => {
    await handle.close();
    handle = await serveMarkdown(null, {
      directory: dir,
      port: 0,
      browser: false,
      reload: false,
    });
    const res = await fetch(handle.url);
    const body = await res.text();
    expect(body).not.toContain("__mdbrowse_livereload");
  });
});
