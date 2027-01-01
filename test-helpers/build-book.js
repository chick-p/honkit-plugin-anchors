import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);

/**
 * @param {object} options
 * @param {string} options.pluginDir
 * @param {object} options.bookJson
 * @param {Record<string, string>} options.files
 * @returns {Map<string, string>}
 */
export function buildBook({ pluginDir, bookJson, files }) {
  const honkitDir = path.dirname(require.resolve("honkit/package.json"));
  const { name: pluginName } = JSON.parse(
    fs.readFileSync(path.join(pluginDir, "package.json"), "utf8"),
  );
  const bookDir = fs.mkdtempSync(path.join(os.tmpdir(), "honkit-book-"));

  try {
    const sources = { ...files, "book.json": JSON.stringify(bookJson) };
    for (const [file, content] of Object.entries(sources)) {
      const filePath = path.join(bookDir, file);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, content);
    }

    const nodeModulesDir = path.join(bookDir, "node_modules");
    const pluginLink = path.join(nodeModulesDir, pluginName);
    fs.mkdirSync(path.dirname(pluginLink), { recursive: true });
    fs.symlinkSync(path.resolve(pluginDir), pluginLink, "dir");

    execFileSync(
      process.execPath,
      [path.join(honkitDir, "bin/honkit.js"), "build", bookDir],
      {
        cwd: bookDir,
        // HonKit resolves plugins from its own location, not from the book.
        env: { ...process.env, NODE_PATH: nodeModulesDir },
        stdio: "pipe",
      },
    );

    const outputDir = path.join(bookDir, "_book");
    return new Map(
      fs
        .readdirSync(outputDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => {
          const filePath = path.join(entry.parentPath, entry.name);
          return [
            path.relative(outputDir, filePath),
            fs.readFileSync(filePath, "utf8"),
          ];
        }),
    );
  } finally {
    fs.rmSync(bookDir, { recursive: true, force: true });
  }
}

/**
 * @param {string} html
 * @returns {string}
 */
export function extractPageContent(html) {
  const openTag = '<section class="normal markdown-section">';
  const start = html.indexOf(openTag);
  // The page content itself may contain <section> elements.
  const end = html.lastIndexOf("</section>");
  if (start === -1 || end === -1) {
    throw new Error("Page content is not found in the HTML");
  }
  return html.slice(start + openTag.length, end).trim();
}
