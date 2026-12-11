const fs = require("node:fs");
const path = require("node:path");

const rootDirectory = path.resolve(__dirname, "..");
const sourceDirectory = path.join(rootDirectory, "src");
const outputFile = path.join(rootDirectory, "codebase.txt");
const includedExtensions = new Set([".js", ".jsx", ".css"]);

function collectSourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return collectSourceFiles(entryPath);
    }

    return entry.isFile() && includedExtensions.has(path.extname(entry.name))
      ? [entryPath]
      : [];
  });
}

const files = collectSourceFiles(sourceDirectory).sort((left, right) =>
  path.relative(sourceDirectory, left).localeCompare(
    path.relative(sourceDirectory, right)
  )
);

const bundle = files
  .map((filePath) => {
    const relativePath = path
      .relative(rootDirectory, filePath)
      .split(path.sep)
      .join("/");

    return `===== ${relativePath} =====\n${fs.readFileSync(filePath, "utf8")}`;
  })
  .join("\n");

fs.writeFileSync(outputFile, bundle, "utf8");
console.log(`Exported ${files.length} source files to ${path.relative(rootDirectory, outputFile)}.`);