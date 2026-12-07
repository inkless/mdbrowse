import { type FSWatcher, watch } from "node:fs";
import type { Server } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import { DEFAULT_IGNORED_DIRS } from "./tree.js";

const WS_PATH = "/__mdbrowse_livereload";
const DEBOUNCE_MS = 50;

/**
 * Client snippet served inline in every rendered HTML page when live
 * reload is enabled. Connects to the websocket; reloads on `reload`;
 * auto-reconnects on disconnect (helps when the server restarts).
 *
 * Inlined as a string instead of shipping a separate /static/ file so the
 * server can decide per-render whether to inject it (no JS shipped when
 * `--no-reload` is set).
 */
export const CLIENT_SNIPPET = `
<script>
(function () {
  var path = ${JSON.stringify(WS_PATH)};
  function connect() {
    var url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;
    var ws = new WebSocket(url);
    ws.onmessage = function (ev) {
      if (ev.data === "reload") location.reload();
    };
    ws.onclose = function () {
      setTimeout(connect, 500);
    };
  }
  connect();
})();
</script>
`;

export interface LiveReloadHandle {
  /** Inject before `</body>` (or anywhere in the page) when reload is on. */
  injectInto(html: string): string;
  /** Stop watcher and websocket server. */
  close(): Promise<void>;
}

export interface LiveReloadOptions {
  /** Also reload on changes under dotfiles / `DEFAULT_IGNORED_DIRS`. */
  all?: boolean;
}

/**
 * Wire a recursive `fs.watch` + a websocket server onto an existing
 * http.Server and broadcast `"reload"` to every connected client when
 * anything under `directory` changes. Mirrors `aarol/reload` in go-grip.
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

  function broadcast(): void {
    for (const client of wss.clients) {
      if (client.readyState === 1 /* OPEN */) {
        try {
          client.send("reload");
        } catch {
          /* client died; keep going */
        }
      }
    }
  }

  // Editors often emit several events per save (write + rename + chmod);
  // coalesce them into a single reload.
  let timer: NodeJS.Timeout | null = null;
  function scheduleBroadcast(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      broadcast();
    }, DEBOUNCE_MS);
  }

  let watcher: FSWatcher | null = null;
  try {
    watcher = watch(directory, { recursive: true, persistent: false }, (_event, filename) => {
      if (filename && !all && isIgnoredPath(filename.toString())) return;
      scheduleBroadcast();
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
    injectInto(html: string): string {
      return injectBeforeBodyClose(html, CLIENT_SNIPPET);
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
