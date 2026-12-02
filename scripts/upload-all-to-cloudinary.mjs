import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const CLOUD_NAME = "l44x18ko";
const API_KEY = "688438879653592";
const API_SECRET = "u9E9m2cfyOzwF3UVVS1ei-Ul6Ck";

const IMAGES_DIR = path.resolve("apps/website/frontend/public/images");
const MAPPING_FILE = path.resolve("scripts/cloudinary-mapping.json");

// Load existing mapping if any
let mapping = {};
if (fs.existsSync(MAPPING_FILE)) {
  try {
    mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
  } catch (e) {
    mapping = {};
  }
}

function getAllFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      // Skip brand/ directory as requested (keep logo local)
      if (file.toLowerCase() === "brand") continue;
      getAllFiles(filePath, fileList);
    } else {
      if (file === ".gitkeep") continue;
      fileList.push(filePath);
    }
  }
  return fileList;
}

async function uploadFile(filePath) {
  const relativeFromImages = path.relative(IMAGES_DIR, filePath).replace(/\\/g, "/");
  const originalUrlPath = `/images/${relativeFromImages}`;
  const encodedUrlPath = `/images/${encodeURI(relativeFromImages)}`;

  if (mapping[originalUrlPath]) {
    console.log(`[SKIP] Already uploaded: ${originalUrlPath}`);
    return;
  }

  const subfolder = path.dirname(relativeFromImages).replace(/\\/g, "/");
  const folder = subfolder === "." ? "fillcart" : `fillcart/${subfolder}`;
  const baseName = path.parse(filePath).name;
  const cleanPublicId = baseName.replace(/[^a-zA-Z0-9_-]/g, "_");

  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&public_id=${cleanPublicId}&timestamp=${timestamp}${API_SECRET}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const fileBuffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
  };
  const mimeType = mimeTypes[ext] || "application/octet-stream";
  const fileObj = new File([fileBuffer], path.basename(filePath), { type: mimeType });

  const formData = new FormData();
  formData.append("file", fileObj);
  formData.append("api_key", API_KEY);
  formData.append("timestamp", timestamp.toString());
  formData.append("folder", folder);
  formData.append("public_id", cleanPublicId);
  formData.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`;
  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const data = await response.json();
  if (data.secure_url) {
    mapping[originalUrlPath] = data.secure_url;
    if (encodedUrlPath !== originalUrlPath) {
      mapping[encodedUrlPath] = data.secure_url;
    }
    fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
    console.log(`[UPLOADED] ${originalUrlPath} -> ${data.secure_url}`);
  } else {
    console.error(`[ERROR] Failed to upload ${originalUrlPath}:`, data.error?.message || data);
  }
}

async function main() {
  const allFiles = getAllFiles(IMAGES_DIR);
  console.log(`Found ${allFiles.length} images to upload to Cloudinary...`);

  // Concurrency worker pool
  const CONCURRENCY = 4;
  let index = 0;

  async function worker() {
    while (index < allFiles.length) {
      const currentIndex = index++;
      const file = allFiles[currentIndex];
      try {
        await uploadFile(file);
      } catch (err) {
        console.error(`[WORKER ERROR] for ${file}:`, err.message);
      }
    }
  }

  const workers = Array.from({ length: CONCURRENCY }, () => worker());
  await Promise.all(workers);

  console.log("\nAll uploads completed!");
  console.log(`Total mapped: ${Object.keys(mapping).length}`);
}

main().catch(console.error);
