import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webDir = path.resolve(__dirname, "..");

const STRICT_INDEX_HTML =
  "<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'\"><title>晚安小记</title><link rel=\"stylesheet\" href=\"/app.css\"><script defer src=\"/app.js\"></script></head><body><div id=\"app\"></div></body></html>";

function parseOutDir(argv) {
  let rawOutDir = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out-dir") {
      if (i + 1 >= argv.length || !argv[i + 1]) {
        throw new Error("Missing path value after --out-dir");
      }
      rawOutDir = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--out-dir=")) {
      rawOutDir = arg.slice("--out-dir=".length);
      if (!rawOutDir) {
        throw new Error("Missing path value after --out-dir=");
      }
    }
  }
  if (!rawOutDir) {
    return path.resolve(webDir, "../android-app/app/src/main/assets/app");
  }
  return path.resolve(process.cwd(), rawOutDir);
}

function buildAppCss(outDir) {
  const chunksDir = path.join(webDir, ".next", "static", "chunks");
  if (!existsSync(chunksDir)) {
    throw new Error(
      `未找到 ${chunksDir}，请先运行 pnpm build 生成 Next.js 静态 CSS 产物。`,
    );
  }
  const cssFiles = readdirSync(chunksDir)
    .filter((name) => name.endsWith(".css"))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  if (cssFiles.length === 0) {
    throw new Error(
      `在 ${chunksDir} 中未找到 *.css 文件，请先运行 pnpm build。`,
    );
  }

  const merged = cssFiles
    .map((file) => readFileSync(path.join(chunksDir, file), "utf-8"))
    .join("\n")
    .replace(/\u00b7/g, "-");

  const outCssPath = path.join(outDir, "app.css");
  writeFileSync(outCssPath, merged, "utf-8");
  return { outCssPath, sourceCount: cssFiles.length };
}

function runWebpack(outDir) {
  const require = createRequire(import.meta.url);
  const { webpack } = require("next/dist/compiled/webpack/webpack");
  const browserCryptoPath = path.join(webDir, "src/sleep-apk/browser-crypto.ts");

  const compiler = webpack({
    mode: "production",
    target: ["web", "es2020"],
    context: webDir,
    devtool: false,
    entry: path.join(webDir, "src/sleep-apk/entry.tsx"),
    output: {
      path: outDir,
      filename: "app.js",
      publicPath: "/",
      clean: false,
    },
    optimization: {
      splitChunks: false,
      runtimeChunk: false,
      minimize: false,
    },
    resolve: {
      extensions: [".tsx", ".ts", ".jsx", ".js", ".json"],
      alias: {
        "@/lib/sleep-app/store$": path.join(webDir, "src/sleep-apk/browser-store.ts"),
        "@/lib/visitor$": path.join(webDir, "src/sleep-apk/browser-visitor.ts"),
        "next/server$": path.join(webDir, "src/sleep-apk/browser-next-server.ts"),
        "node:crypto$": browserCryptoPath,
        "crypto$": browserCryptoPath,
        "@": path.join(webDir, "src"),
      },
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          exclude: /node_modules/,
          use: [path.join(webDir, "scripts/ts-loader.cjs")],
        },
      ],
    },
    plugins: [
      new webpack.NormalModuleReplacementPlugin(/^node:crypto$/, browserCryptoPath),
      new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
      new webpack.DefinePlugin({
        "process.env.NODE_ENV": JSON.stringify("production"),
        "process.env.CANVAS_API_BASE_URL": JSON.stringify(""),
        "process.env.CANVAS_ACCESS_TOKEN": JSON.stringify(""),
        "process.env.SLEEP_RESEARCH_EXPORT_SALT": JSON.stringify(""),
        "process.env": "{}",
      }),
    ],
    performance: {
      hints: false,
    },
  });

  return new Promise((resolve, reject) => {
    compiler.run((err, stats) => {
      const closeAndFinish = (finalErr) => {
        compiler.close((closeErr) => {
          if (finalErr) {
            reject(finalErr);
          } else if (closeErr) {
            reject(closeErr);
          } else {
            resolve(stats);
          }
        });
      };

      if (err) {
        closeAndFinish(err);
        return;
      }
      if (!stats) {
        closeAndFinish(new Error("Webpack finished without stats object"));
        return;
      }
      if (stats.hasErrors()) {
        const info = stats.toJson({ all: false, errors: true });
        const messages = (info.errors || []).map((e) => e.message).join("\n\n");
        closeAndFinish(new Error(`Android offline bundle webpack failed:\n${messages}`));
        return;
      }
      closeAndFinish(null);
    });
  });
}

function assertBundleArtifacts(outDir) {
  const htmlPath = path.join(outDir, "index.html");
  const cssPath = path.join(outDir, "app.css");
  const jsPath = path.join(outDir, "app.js");

  for (const filePath of [htmlPath, cssPath, jsPath]) {
    if (!existsSync(filePath)) {
      throw new Error(`Missing expected bundle artifact: ${filePath}`);
    }
  }

  const htmlSize = statSync(htmlPath).size;
  const cssSize = statSync(cssPath).size;
  const jsSize = statSync(jsPath).size;

  if (cssSize <= 20 * 1024) {
    throw new Error(`app.css is too small (${cssSize} bytes, expected > 20KB)`);
  }
  if (jsSize <= 120 * 1024) {
    throw new Error(`app.js is too small (${jsSize} bytes, expected > 120KB)`);
  }

  const htmlText = readFileSync(htmlPath, "utf-8");
  const cssText = readFileSync(cssPath, "utf-8");
  const jsText = readFileSync(jsPath, "utf-8");

  for (const [label, text] of [
    ["index.html", htmlText],
    ["app.css", cssText],
    ["app.js", jsText],
  ]) {
    if (text.includes("\u00b7")) {
      throw new Error(`Forbidden U+00B7 middle dot found in ${label}`);
    }
  }

  if (jsText.includes("node:fs") || jsText.includes("node:path")) {
    throw new Error("Unresolved node:fs or node:path reference found in app.js");
  }

  return { htmlSize, cssSize, jsSize };
}

async function main() {
  const outDir = parseOutDir(process.argv.slice(2));
  mkdirSync(outDir, { recursive: true });

  const { sourceCount } = buildAppCss(outDir);
  await runWebpack(outDir);

  // Remove webpack-extracted license sidecar if present so assets/app only ships core files.
  const licenseSidecar = path.join(outDir, "app.js.LICENSE.txt");
  if (existsSync(licenseSidecar)) {
    rmSync(licenseSidecar, { force: true });
  }

  // Minify app.js via Next.js built-in terser (Next 16.5 removed terser-webpack-plugin wrapper).
  const require = createRequire(import.meta.url);
  const terser = require("next/dist/compiled/terser");
  const jsPath = path.join(outDir, "app.js");
  const unminifiedJs = readFileSync(jsPath, "utf-8");
  const minified = await terser.minify(unminifiedJs, {
    ecma: 2020,
    compress: {
      passes: 2,
    },
    mangle: true,
    format: {
      comments: false,
    },
  });
  if (!minified || typeof minified.code !== "string" || !minified.code) {
    throw new Error("Terser minification returned empty output for app.js");
  }

  // Re-escape any literal U+00B7 unescaped by minifier from "\u00b7" guardrail checks.
  const finalJs = minified.code.includes("\u00b7")
    ? minified.code.replace(/\u00b7/g, "\\u00b7")
    : minified.code;
  writeFileSync(jsPath, finalJs, "utf-8");

  writeFileSync(path.join(outDir, "index.html"), STRICT_INDEX_HTML, "utf-8");

  const { htmlSize, cssSize, jsSize } = assertBundleArtifacts(outDir);
  console.log(
    `ANDROID_BUNDLE_READY outDir=${outDir} cssChunks=${sourceCount} index.html=${htmlSize}B app.css=${cssSize}B app.js=${jsSize}B`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
