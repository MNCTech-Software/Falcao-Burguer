import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const rootDir = process.cwd();
const isGitHubPages = process.env.GITHUB_ACTIONS === "true";
const basePath = "/Falcao-Burguer";

const apiDir = path.join(rootDir, "src", "app", "api");
const apiBackupDir = path.join(rootDir, ".api-backup-static-build");
const nextTypesDir = path.join(rootDir, ".next", "types");
const outDir = path.join(rootDir, "out");

function runNextBuild() {
  const nextBin = require.resolve("next/dist/bin/next");
  const result = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function patchStaticPwaAssets() {
  if (!fs.existsSync(outDir)) return;

  // Garante que GitHub Pages sirva arquivos de _next/ sem passar pelo Jekyll
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");

  // Ajusta manifest.json para respeitar o basePath /Falcao-Burguer
  const manifestPath = path.join(outDir, "manifest.json");
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const prefix = (value) => {
      if (typeof value !== "string" || !value.startsWith("/")) return value;
      if (value === "/") return `${basePath}/`;
      if (value.startsWith(`${basePath}/`)) return value;
      return `${basePath}${value}`;
    };

    manifest.start_url = `${basePath}/`;
    manifest.scope = `${basePath}/`;

    if (Array.isArray(manifest.icons)) {
      manifest.icons = manifest.icons.map((icon) => ({
        ...icon,
        src: prefix(icon.src),
      }));
    }

    if (Array.isArray(manifest.shortcuts)) {
      manifest.shortcuts = manifest.shortcuts.map((shortcut) => ({
        ...shortcut,
        url:
          shortcut.url === "/admin"
            ? `${basePath}/admin/`
            : prefix(shortcut.url),
        icons: Array.isArray(shortcut.icons)
          ? shortcut.icons.map((icon) => ({
              ...icon,
              src: prefix(icon.src),
            }))
          : shortcut.icons,
      }));
    }

    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  }

  // Garante sw.js com prefixo explícito para GitHub Pages
  const swPath = path.join(outDir, "sw.js");
  if (fs.existsSync(swPath)) {
    const swContent = `const CACHE_NAME = "falcao-burguer-pages-v1";
const STATIC_ASSETS = [
  "${basePath}/manifest.json",
  "${basePath}/logo.png",
  "${basePath}/icon-192.png",
  "${basePath}/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.pathname.includes("/api/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && url.origin === self.location.origin) {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
`;
    fs.writeFileSync(swPath, swContent);
  }
}

function restoreApiDir() {
  if (fs.existsSync(apiBackupDir) && !fs.existsSync(apiDir)) {
    fs.renameSync(apiBackupDir, apiDir);
  }
}

if (!isGitHubPages) {
  runNextBuild();
  process.exit(0);
}

// Modo prévia estática no GitHub Pages (GITHUB_ACTIONS=true)
let apiMoved = false;

const handleSignal = (signal) => {
  restoreApiDir();
  process.exit(signal === "SIGINT" ? 130 : 143);
};

process.on("SIGINT", handleSignal);
process.on("SIGTERM", handleSignal);

try {
  if (fs.existsSync(apiBackupDir)) {
    throw new Error(
      `Diretório temporário ${apiBackupDir} já existe. Restaure ou remova antes de rodar o build.`
    );
  }

  // Remove tipos gerados de builds anteriores para evitar referência a /api durante export estático
  if (fs.existsSync(nextTypesDir)) {
    fs.rmSync(nextTypesDir, { recursive: true, force: true });
  }

  if (fs.existsSync(apiDir)) {
    fs.renameSync(apiDir, apiBackupDir);
    apiMoved = true;
  }

  runNextBuild();
  patchStaticPwaAssets();
} finally {
  if (apiMoved) {
    restoreApiDir();
  }
}
