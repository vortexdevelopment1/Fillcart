import fs from "node:fs";
import path from "node:path";

const MAPPING_FILE = path.resolve("scripts/cloudinary-mapping.json");
const SRC_DIR = path.resolve("apps/website/frontend/src");
const IMAGES_DIR = path.resolve("apps/website/frontend/public/images");

if (!fs.existsSync(MAPPING_FILE)) {
  console.error("Mapping file does not exist yet!");
  process.exit(1);
}

const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
const sortedKeys = Object.keys(mapping).sort((a, b) => b.length - a.length);

function getSourceFiles(dir, list = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getSourceFiles(fullPath, list);
    } else if (/\.(jsx?|tsx?|html|css|json)$/i.test(entry.name)) {
      list.push(fullPath);
    }
  }
  return list;
}

const files = getSourceFiles(SRC_DIR);
const indexHtml = path.resolve("apps/website/frontend/index.html");
if (fs.existsSync(indexHtml)) files.push(indexHtml);

let updatedFilesCount = 0;
let totalReplacements = 0;

for (const file of files) {
  let content = fs.readFileSync(file, "utf-8");
  let modified = false;

  for (const key of sortedKeys) {
    // Preserve brand logo and icons as requested by user
    if (key.includes("brand") || key.includes("icons") || key.includes("logo")) continue;

    if (content.includes(key)) {
      const url = mapping[key];
      content = content.replaceAll(key, url);
      modified = true;
      totalReplacements++;
    }
  }

  if (modified) {
    fs.writeFileSync(file, content, "utf-8");
    updatedFilesCount++;
    console.log(`[UPDATED] ${path.relative(".", file)}`);
  }
}

console.log(`\nReplaced ${totalReplacements} image references across ${updatedFilesCount} files.`);

// Delete uploaded local files
console.log("\nDeleting uploaded images from public/images (keeping brand/logo and icons)...");
let deletedCount = 0;

function deleteLocalImages(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.toLowerCase() === "brand" || entry.name.toLowerCase() === "icons") {
        console.log(`[PRESERVED] ${path.relative(".", fullPath)} (brand/icons preserved)`);
        continue;
      }
      deleteLocalImages(fullPath);
      try {
        const remaining = fs.readdirSync(fullPath);
        if (remaining.length === 0) {
          fs.rmdirSync(fullPath);
        }
      } catch (e) {}
    } else {
      if (entry.name === ".gitkeep") continue;
      fs.unlinkSync(fullPath);
      deletedCount++;
    }
  }
}

if (fs.existsSync(IMAGES_DIR)) {
  deleteLocalImages(IMAGES_DIR);
}

console.log(`Deleted ${deletedCount} local image files from frontend public/images.`);
