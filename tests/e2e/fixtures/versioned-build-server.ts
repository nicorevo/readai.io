// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { createServer, type Server } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { build } from "vite";

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};

export class VersionedBuildServer {
  readonly origin: string;
  readonly requests: string[] = [];
  private activeVersion: "legacy" | "a" | "b" = "a";

  private constructor(
    private readonly outputRoot: string,
    private readonly server: Server,
    port: number,
  ) {
    this.origin = `http://127.0.0.1:${port}`;
  }

  static async start(outputRoot: string): Promise<VersionedBuildServer> {
    for (const version of ["a", "b"]) {
      await build({
        mode: "production",
        build: { outDir: resolve(outputRoot, version), emptyOutDir: true },
        envPrefix: "VITE_",
        define: { "import.meta.env.VITE_BUILD_ID": JSON.stringify(version) },
      });
    }
    await writeLegacyBuild(resolve(outputRoot, "legacy"));

    let instance: VersionedBuildServer;
    const server = createServer(async (request, response) => {
      await instance.respond(request.url ?? "/", response);
    });
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing fixture port");
    instance = new VersionedBuildServer(outputRoot, server, address.port);
    return instance;
  }

  deploy(version: "legacy" | "a" | "b"): void {
    this.activeVersion = version;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolveClose, reject) =>
      this.server.close((error) => error ? reject(error) : resolveClose()),
    );
  }

  private async respond(url: string, response: import("node:http").ServerResponse): Promise<void> {
    const pathname = new URL(url, this.origin).pathname;
    this.requests.push(`${this.activeVersion}:${pathname}`);
    const requested = pathname === "/" ? "index.html" : pathname.slice(1);
    const root = resolve(this.outputRoot, this.activeVersion);
    let filePath = resolve(root, requested);
    if (!filePath.startsWith(`${root}${sep}`) && filePath !== root) {
      response.writeHead(400).end();
      return;
    }
    try {
      if (!(await stat(filePath)).isFile()) filePath = resolve(root, "index.html");
      const extension = filePath.slice(filePath.lastIndexOf("."));
      response.writeHead(200, {
        "Cache-Control": "no-store",
        "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream",
      });
      response.end(await readFile(filePath));
    } catch {
      response.writeHead(404).end();
    }
  }
}

async function writeLegacyBuild(root: string): Promise<void> {
  await mkdir(root, { recursive: true });
  await Promise.all([
    writeFile(resolve(root, "index.html"), `<!doctype html><html data-build-id="legacy"><body><main>Legacy shell</main><script type="module" src="/legacy-main.js"></script></body></html>`),
    writeFile(resolve(root, "legacy-main.js"), `navigator.serviceWorker.register("/sw-cfe40d7e.js",{type:"module",updateViaCache:"none"}).then(()=>navigator.serviceWorker.ready).then(()=>{document.documentElement.dataset.registrationReady="true";});`),
    writeFile(resolve(root, "sw-cfe40d7e.js"), `const CACHE="ai-markdown-viewer-cache-v2";self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(["/","/index.html","/legacy-main.js"])).then(()=>self.skipWaiting())));self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));self.addEventListener("fetch",event=>{if(event.request.method==="GET"&&new URL(event.request.url).origin===self.location.origin)event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});`),
  ]);
}
