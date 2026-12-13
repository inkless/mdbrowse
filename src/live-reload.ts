import { type FSWatcher, watch } from "node:fs";
import type { Server } from "node:http";
import { relative, sep } from "node:path";
import { type WebSocket, WebSocketServer } from "ws";
import { DEFAULT_IGNORED_DIRS } from "./tree.js";

const WS_PATH = "/__mdbrowse_livereload";
const DEBOUNCE_MS = 50;

/**
 * Client snippet served inline in every rendered HTML page when live
 * reload is enabled. Connects to the websocket and reloads only when a
 * changed path is one the page depends on: its own source file, any
 * same-origin subresource it loaded (images, CSS, JS, fetched data), or —
 * for directory listings — a direct child of the listed directory.
 * Auto-reconnects on disconnect (helps when the server restarts).
 *
 * `__DEPS__` is replaced per page with a JSON `{ files, dirs }` of URL
 * paths (see `PageDeps`).
 */
const CLIENT_TEMPLATE = `
<script>
(function () {
  var path = ${JSON.stringify(WS_PATH)};
  var deps = __DEPS__;
  try { performance.setResourceTimingBufferSize(2000); } catch (e) {}
  function decode(p) {
    try { return decodeURIComponent(p); } catch (e) { return p; }
  }
  function watchedFiles() {
    var set = {};
    deps.files.forEach(function (f) { set[f] = true; });
    try {
      performance.getEntriesByType("resource").forEach(function (entry) {
        var u = new URL(entry.name, location.href);
        if (u.origin === location.origin) set[decode(u.pathname)] = true;
      });
    } catch (e) {}
    return set;
  }
  function affected(paths) {
    if (!paths) return true;
    var files = watchedFiles();
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (files[p]) return true;
      var parent = p.slice(0, p.lastIndexOf("/") + 1);
      if (deps.dirs.indexOf(parent) !== -1) return true;
    }
    return false;
  }
  function connect() {
    var url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;
    var ws = new WebSocket(url);
    ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg && msg.type === "change" && affected(msg.paths)) location.reload();
    };
    ws.onclose = function () {
      setTimeout(connect, 500);
    };
  }
  connect();
})();
</script>
`;

/**
 * What a rendered page shows, as absolute filesystem paths. A change to one
 * of `files`, or to a direct child of one of `dirs`, reloads the page.
 */
export interface PageDeps {
  files?: string[];
  dirs?: string[];
}

/** Message broadcast on changes. `paths: null` means "unknown — reload everything". */
export interface ChangeMessage {
  type: "change";
  paths: string[] | null;
}

export interface LiveReloadHandle {
  /**
   * Inject the client before `</body>` (or anywhere in the page) when reload
   * is on. `deps` lists what the page shows; it only reloads when those change.
   */
  injectInto(html: string, deps: PageDeps): string;
  /** Stop watcher and websocket server. */
  close(): Promise<void>;
}

export interface LiveReloadOptions {
  /** Also reload on changes under dotfiles / `DEFAULT_IGNORED_DIRS`. */
  all?: boolean;
}

/**
 * Wire a recursive `fs.watch` + a websocket server onto an existing
 * http.Server and broadcast the changed URL paths (a `ChangeMessage`) to
 * every connected client when anything under `directory` changes. Each page
 * decides for itself whether the change affects it, so editing one file
 * doesn't reload tabs showing other files.
 *
 * Native recursive `fs.watch` is used instead of chokidar because chokidar
 * holds one file descriptor per watched file on macOS, which hits EMFILE on
 * large trees (tens of thousands of files). The native watcher uses a single
 * FSEvents stream on macOS / ReadDirectoryChangesW on Windows, and inotify
 * watches (not fds) on Linux.
 *
 * `attachLiveReload(http, dir)` is called *after* the http server is
 * listening but before the URL is opened in a browser, so the very first
 * page load already has the websocket endpoint available.
 */
export function attachLiveReload(
  httpServer: Server,
  directory: string,
  options: LiveReloadOptions = {},
): LiveReloadHandle {
  const all = options.all ?? false;
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    if (!req.url) return;
    if (!req.url.startsWith(WS_PATH)) return;
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  function broadcast(paths: string[] | null): void {
    const message = JSON.stringify({ type: "change", paths } satisfies ChangeMessage);
    for (const client of wss.clients) {
      if (client.readyState === 1 /* OPEN */) {
        try {
          client.send(message);
        } catch {
          /* client died; keep going */
        }
      }
    }
  }

  // Editors often emit several events per save (write + rename + chmod),
  // and bulk operations touch many files; coalesce them into one message.
  let timer: NodeJS.Timeout | null = null;
  let pending: Set<string> | null = new Set();
  function scheduleBroadcast(filename: string | null): void {
    if (filename === null) pending = null;
    else pending?.add(toUrlPath(filename));
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const paths = pending ? [...pending] : null;
      pending = new Set();
      broadcast(paths);
    }, DEBOUNCE_MS);
  }

  let watcher: FSWatcher | null = null;
  try {
    watcher = watch(directory, { recursive: true, persistent: false }, (_event, filename) => {
      const name = filename ? filename.toString() : null;
      if (name && !all && isIgnoredPath(name)) return;
      scheduleBroadcast(name);
    });
    watcher.on("error", (err) => {
      console.warn(`[mdbrowse] live reload watcher error, auto-reload disabled: ${err.message}`);
      watcher?.close();
      watcher = null;
    });
  } catch (err) {
    console.warn(
      `[mdbrowse] could not start live reload watcher, auto-reload disabled: ${(err as Error).message}`,
    );
  }

  return {
    injectInto(html: string, deps: PageDeps): string {
      return injectBeforeBodyClose(html, clientSnippet(directory, deps));
    },
    async close(): Promise<void> {
      if (timer) clearTimeout(timer);
      watcher?.close();
      watcher = null;
      await new Promise<void>((ok) => {
        for (const client of wss.clients as Set<WebSocket>) {
          try {
            client.terminate();
          } catch {
            /* ignore */
          }
        }
        wss.close(() => ok());
      });
    },
  };
}

export function clientSnippet(directory: string, deps: PageDeps): string {
  const toUrl = (p: string) => toUrlPath(relative(directory, p));
  const json = JSON.stringify({
    files: (deps.files ?? []).map(toUrl),
    dirs: (deps.dirs ?? []).map((d) => {
      const url = toUrl(d);
      return url.endsWith("/") ? url : `${url}/`;
    }),
  }).replace(/</g, "\\u003c");
  return CLIENT_TEMPLATE.replace("__DEPS__", () => json);
}

/** Watcher-relative filesystem path → URL path (`docs\\a.md` → `/docs/a.md`). */
export function toUrlPath(relPath: string): string {
  return `/${relPath.split(sep).join("/").replace(/^\/+/, "")}`;
}

function injectBeforeBodyClose(html: string, snippet: string): string {
  const idx = html.lastIndexOf("</body>");
  if (idx === -1) return html + snippet;
  return html.slice(0, idx) + snippet + html.slice(idx);
}

/**
 * True when any segment of the watcher-relative `filename` is a dotfile or
 * one of `DEFAULT_IGNORED_DIRS` — the same entries the sidebar hides.
 */
export function isIgnoredPath(filename: string): boolean {
  return filename
    .split(/[\\/]/)
    .some((seg) => seg.startsWith(".") || DEFAULT_IGNORED_DIRS.has(seg));
}
