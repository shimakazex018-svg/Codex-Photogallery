const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");

const rootDir = __dirname;

function resolveConfiguredPath(value, fallback) {
  if (!value) return fallback;
  return path.isAbsolute(value) ? value : path.resolve(rootDir, value);
}

const photosDir = resolveConfiguredPath(process.env.PHOTOS_DIR, path.join(rootDir, "photos"));
const dataDir = resolveConfiguredPath(process.env.DATA_DIR, path.join(rootDir, "data"));
const thumbnailsDir = resolveConfiguredPath(process.env.THUMBNAILS_DIR, path.join(dataDir, "video-thumbnails"));
const imageThumbnailsDir = path.join(dataDir, "thumbnails");
const hlsDir = resolveConfiguredPath(process.env.HLS_DIR, path.join(dataDir, "hls"));
const highlightDir = path.join(dataDir, "highlight-carousel");
const galleryFile = path.join(dataDir, "gallery.json");
const highlightFile = path.join(dataDir, "highlight-carousel.json");
const videoMetadataFile = path.join(dataDir, "video-metadata.json");
const port = Number(process.env.PORT || 48101);
const host = process.env.HOST || "0.0.0.0";
const ffmpegPath = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobePath = process.env.FFPROBE_PATH || (path.basename(ffmpegPath).toLowerCase().startsWith("ffmpeg") ? path.join(path.dirname(ffmpegPath), process.platform === "win32" ? "ffprobe.exe" : "ffprobe") : "ffprobe");
const videoPosterSources = new Map();
const imageThumbnailSources = new Map();
let videoMetadataCache = null;
let videoMetadataDirty = false;
let videoMetadataProbeStartedAt = 0;
const videoMetadataProbeBudgetMs = 10000;
const videoMetadataProbeTimeoutMs = 5000;

const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"]);
const videoExtensions = new Set([".mp4", ".webm", ".mov", ".m4v", ".ogv"]);
const staticAssetExtensions = new Set([".css", ".js"]);
const oneWeekSeconds = 7 * 24 * 60 * 60;
const highlightSelectionVersion = 2;
const maxHighlightDimensionReads = 360;

function ensureFolders() {
  fs.mkdirSync(photosDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(thumbnailsDir, { recursive: true });
  fs.mkdirSync(imageThumbnailsDir, { recursive: true });
  fs.mkdirSync(hlsDir, { recursive: true });
  fs.mkdirSync(highlightDir, { recursive: true });
}

function hasExtension(fileName, extensions) {
  return extensions.has(path.extname(fileName).toLowerCase());
}

function isImage(fileName) {
  return hasExtension(fileName, imageExtensions);
}

function isVideo(fileName) {
  return hasExtension(fileName, videoExtensions);
}

function toUrl(filePath) {
  const relative = path.relative(photosDir, filePath).split(path.sep).map(encodeURIComponent).join("/");
  return `/photos/${relative}`;
}

function toRootUrl(filePath) {
  const relative = path.relative(rootDir, filePath).split(path.sep).map(encodeURIComponent).join("/");
  return `/${relative}`;
}

function toHighlightUrl(filePath) {
  const relative = path.relative(highlightDir, filePath).split(path.sep).map(encodeURIComponent).join("/");
  return `/highlight-carousel/${relative}`;
}

function readJpegDimensions(buffer) {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2) return null;
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      return {
        width: buffer.readUInt16BE(offset + 7),
        height: buffer.readUInt16BE(offset + 5),
      };
    }
    offset += 2 + length;
  }
  return null;
}

function readImageDimensions(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(128 * 1024);
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    const header = buffer.subarray(0, bytesRead);
    if (header.length >= 24 && header.toString("ascii", 1, 4) === "PNG") {
      return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
    }
    if (header.length >= 10 && header[0] === 0xff && header[1] === 0xd8) {
      return readJpegDimensions(header);
    }
    if (header.length >= 10 && header.toString("ascii", 0, 3) === "GIF") {
      return { width: header.readUInt16LE(6), height: header.readUInt16LE(8) };
    }
    if (header.length >= 30 && header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP") {
      const type = header.toString("ascii", 12, 16);
      if (type === "VP8X") return { width: 1 + header.readUIntLE(24, 3), height: 1 + header.readUIntLE(27, 3) };
      if (type === "VP8 " && header.length >= 30) return { width: header.readUInt16LE(26) & 0x3fff, height: header.readUInt16LE(28) & 0x3fff };
      if (type === "VP8L" && header.length >= 25) {
        const bits = header.readUInt32LE(21);
        return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
      }
    }
  } catch (error) {
    return null;
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
  return null;
}

function isInsideDir(parentDir, childPath) {
  const relative = path.relative(parentDir, childPath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function titleFromName(name) {
  return name.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function readVisibleDirectories(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN"))
    .map((entry) => entry.name);
}

function registerVideoPoster(filePath) {
  const stats = fs.statSync(filePath);
  const id = crypto
    .createHash("sha1")
    .update(`${filePath}|${stats.size}|${stats.mtimeMs}`)
    .digest("hex");
  videoPosterSources.set(id, filePath);
  return `/video-posters/${id}.jpg`;
}

function videoMetadataKey(filePath, stats = fs.statSync(filePath)) {
  return crypto
    .createHash("sha1")
    .update(`${filePath}|${stats.size}|${stats.mtimeMs}`)
    .digest("hex");
}

function loadVideoMetadataCache() {
  if (videoMetadataCache) return videoMetadataCache;
  try {
    const parsed = JSON.parse(fs.readFileSync(videoMetadataFile, "utf8"));
    videoMetadataCache = parsed && typeof parsed.items === "object" ? parsed.items : {};
  } catch (error) {
    videoMetadataCache = {};
  }
  return videoMetadataCache;
}

function saveVideoMetadataCache() {
  if (!videoMetadataDirty || !videoMetadataCache) return;
  fs.writeFileSync(videoMetadataFile, JSON.stringify({ generatedAt: new Date().toISOString(), items: videoMetadataCache }, null, 2), "utf8");
  videoMetadataDirty = false;
}

function readVideoMetadata(filePath, stats = fs.statSync(filePath)) {
  const key = videoMetadataKey(filePath, stats);
  const cache = loadVideoMetadataCache();
  if (cache[key]) return cache[key];
  if (!videoMetadataProbeStartedAt || Date.now() - videoMetadataProbeStartedAt > videoMetadataProbeBudgetMs) return null;

  const result = spawnSync(
    ffprobePath,
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "format=duration:stream=width,height,codec_name", "-of", "json", filePath],
    { encoding: "utf8", timeout: videoMetadataProbeTimeoutMs, windowsHide: true },
  );

  if (result.status !== 0 || !result.stdout) return null;

  try {
    const parsed = JSON.parse(result.stdout);
    const stream = (parsed.streams || [])[0] || {};
    const duration = Number(parsed.format?.duration || 0);
    const metadata = {
      duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
      width: Number(stream.width || 0),
      height: Number(stream.height || 0),
      codec: stream.codec_name || "",
    };
    cache[key] = metadata;
    videoMetadataDirty = true;
    return metadata;
  } catch (error) {
    return null;
  }
}

function registerImageThumbnail(filePath, width) {
  const stats = fs.statSync(filePath);
  const id = crypto
    .createHash("sha1")
    .update(`${filePath}|${stats.size}|${stats.mtimeMs}|${width}`)
    .digest("hex");
  imageThumbnailSources.set(`${width}/${id}`, filePath);
  return `/image-thumbnails/${width}/${id}.jpg`;
}

function decorateImage(media, filePath) {
  return {
    ...media,
    thumb: registerImageThumbnail(filePath, 480),
    previewThumb: registerImageThumbnail(filePath, 720),
    carouselThumb: registerImageThumbnail(filePath, 960),
  };
}

function readMedia(dir, matcher, decorate = null) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && matcher(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN", { numeric: true }))
    .map((name) => {
      const filePath = path.join(dir, name);
      const stats = fs.statSync(filePath);
      const media = {
        name,
        title: titleFromName(path.basename(name, path.extname(name))),
        src: toUrl(filePath),
        size: stats.size,
        mtime: stats.mtimeMs,
      };
      return decorate ? decorate(media, filePath) : media;
    });
}

function readImages(dir) {
  return readMedia(dir, isImage, decorateImage);
}

function readVideos(dir) {
  return readMedia(dir, isVideo, (video, filePath) => ({
    ...video,
    poster: registerVideoPoster(filePath),
    ...(readVideoMetadata(filePath) || {}),
  }));
}

function isCoverImage(image) {
  return path.basename(image.name, path.extname(image.name)).toLowerCase().includes("cover");
}

function pickCoverImage(images) {
  return images.find(isCoverImage);
}

function pickCover(images) {
  if (!images.length) return "";
  const cover = pickCoverImage(images);
  return (cover || images[0]).src;
}

function pickCoverThumb(images, field = "thumb") {
  if (!images.length) return "";
  const cover = pickCoverImage(images) || images[0];
  return cover[field] || cover.thumb || cover.src || "";
}

function pickNestedCoverThumb(works) {
  for (const work of works) {
    if (work.coverThumb) return work.coverThumb;
    const nestedCover = pickNestedCoverThumb(work.works || []);
    if (nestedCover) return nestedCover;
  }
  return "";
}

function orderGalleryImages(images) {
  const cover = pickCoverImage(images);
  if (!cover) return images;
  return [cover, ...images.filter((image) => image !== cover)];
}

function pickVideoCover(videos) {
  if (!videos.length) return "";
  return [...videos].sort((a, b) => (b.size || 0) - (a.size || 0))[0].poster || "";
}

function countNestedWorks(works) {
  return works.reduce((total, work) => total + 1 + countNestedWorks(work.works || []), 0);
}

function sumWorkMedia(works, key) {
  return works.reduce((total, work) => total + (work[key] || 0), 0);
}

function latestMtime(items, fallback = 0) {
  return items.reduce((latest, item) => Math.max(latest, item.mtime || 0), fallback);
}

function pickNestedCover(works) {
  for (const work of works) {
    if (work.cover) return work.cover;
    const nestedCover = pickNestedCover(work.works || []);
    if (nestedCover) return nestedCover;
  }
  return "";
}

function scanWork(parentFolders, workFolder, workDir) {
  const dirStats = fs.statSync(workDir);
  const allImages = readImages(workDir);
  const galleryImages = orderGalleryImages(allImages);
  const videos = readVideos(workDir);
  const childWorks = readVisibleDirectories(workDir).map((childFolder) => {
    const childDir = path.join(workDir, childFolder);
    return scanWork([...parentFolders, workFolder], childFolder, childDir);
  });
  const totalImageCount = galleryImages.length + sumWorkMedia(childWorks, "totalImageCount");
  const totalVideoCount = videos.length + sumWorkMedia(childWorks, "totalVideoCount");
  const mtime = latestMtime([...galleryImages, ...videos, ...childWorks], dirStats.mtimeMs);

  return {
    id: [...parentFolders, workFolder].join("/"),
    folder: workFolder,
    title: titleFromName(workFolder),
    cover: pickCover(allImages) || pickVideoCover(videos) || pickNestedCover(childWorks),
    coverThumb: pickCoverThumb(allImages) || pickVideoCover(videos) || pickNestedCoverThumb(childWorks),
    count: galleryImages.length,
    videoCount: videos.length,
    totalImageCount,
    totalVideoCount,
    mtime,
    childCount: childWorks.length,
    nestedCount: countNestedWorks(childWorks),
    images: galleryImages,
    videos,
    works: childWorks,
  };
}

function workToCollection(work, level = 2) {
  const pathParts = work.id.split("/");
  const children = (work.works || []).map((child) => workToCollection(child, level + 1));
  return {
    id: work.id,
    folder: work.folder,
    title: work.title,
    pathParts,
    level,
    images: work.images || [],
    videos: work.videos || [],
    children,
    cover: work.cover || "",
    coverThumb: work.coverThumb || "",
    imageCount: work.count || 0,
    videoCount: work.videoCount || 0,
    totalImageCount: work.totalImageCount || work.count || 0,
    totalVideoCount: work.totalVideoCount || work.videoCount || 0,
    descendantCount: children.reduce((total, child) => total + 1 + (child.descendantCount || 0), 0),
    mtime: work.mtime || 0,
  };
}

function modelToCollection(model) {
  const children = (model.works || []).map((work) => workToCollection(work, 2));
  return {
    id: model.id,
    folder: model.folder,
    title: model.name,
    pathParts: [model.id],
    level: 1,
    images: model.images || [],
    videos: model.videos || [],
    children,
    cover: model.cover || "",
    coverThumb: model.coverThumb || "",
    imageCount: model.imageCount || 0,
    videoCount: model.videoCount || 0,
    totalImageCount: model.totalImageCount || model.imageCount || 0,
    totalVideoCount: model.totalVideoCount || model.videoCount || 0,
    descendantCount: children.reduce((total, child) => total + 1 + (child.descendantCount || 0), 0),
    mtime: model.mtime || 0,
  };
}

function scanGallery() {
  ensureFolders();
  videoMetadataProbeStartedAt = Date.now();

  const models = readVisibleDirectories(photosDir).map((modelFolder) => {
    const modelDir = path.join(photosDir, modelFolder);
    const modelStats = fs.statSync(modelDir);
    const modelImages = orderGalleryImages(readImages(modelDir));
    const modelVideos = readVideos(modelDir);
    const works = readVisibleDirectories(modelDir).map((workFolder) => {
      const workDir = path.join(modelDir, workFolder);
      return scanWork([modelFolder], workFolder, workDir);
    });
    const totalImageCount = modelImages.length + sumWorkMedia(works, "totalImageCount");
    const totalVideoCount = modelVideos.length + sumWorkMedia(works, "totalVideoCount");
    const mtime = latestMtime([...modelImages, ...modelVideos, ...works], modelStats.mtimeMs);

    return {
      id: modelFolder,
      folder: modelFolder,
      name: titleFromName(modelFolder),
      cover: pickCover(modelImages) || pickVideoCover(modelVideos) || (works.find((work) => work.cover) || {}).cover || "",
      coverThumb: pickCoverThumb(modelImages) || pickVideoCover(modelVideos) || pickNestedCoverThumb(works),
      count: works.length,
      imageCount: modelImages.length,
      videoCount: modelVideos.length,
      totalImageCount,
      totalVideoCount,
      mtime,
      nestedCount: countNestedWorks(works),
      images: modelImages,
      videos: modelVideos,
      works,
    };
  });

  const gallery = {
    generatedAt: new Date().toISOString(),
    models,
    collections: models.map(modelToCollection),
  };

  gallery.highlights = ensureHighlightCarousel(gallery);

  saveVideoMetadataCache();
  fs.writeFileSync(galleryFile, JSON.stringify(gallery, null, 2), "utf8");
  return gallery;
}

function startOfHour(value = new Date()) {
  const date = new Date(value);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

function fileSafeHourKey(hourKey) {
  return hourKey.replace(/[^0-9]/g, "").slice(0, 10);
}

function hashForParts(parts) {
  return `#/${parts.map(encodeURIComponent).join("/")}`;
}

function collectHighlightCandidatesFromWork(model, work, candidates) {
  const parts = work.id.split("/");
  const href = hashForParts(parts);
  for (const image of work.images || []) {
    candidates.push({
      source: image.src,
      carouselThumb: image.carouselThumb,
      href,
      title: work.title,
      model: model.name,
    });
  }

  for (const childWork of work.works || []) {
    collectHighlightCandidatesFromWork(model, childWork, candidates);
  }
}

function collectHighlightCandidates(gallery) {
  const candidates = [];
  for (const model of gallery.models || []) {
    for (const image of model.images || []) {
      candidates.push({
        source: image.src,
        carouselThumb: image.carouselThumb,
        href: hashForParts([model.id]),
        title: model.name,
        model: model.name,
      });
    }

    for (const work of model.works || []) {
      collectHighlightCandidatesFromWork(model, work, candidates);
    }
  }
  return candidates;
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function bestHighlightGroup(candidates) {
  const enriched = [];
  const exactGroups = new Map();
  const shuffled = shuffleItems(candidates);
  for (const candidate of shuffled) {
    if (enriched.length >= maxHighlightDimensionReads) break;
    const sourcePath = photoUrlToPath(candidate.source);
    if (!sourcePath || !fs.existsSync(sourcePath)) continue;
    const dimensions = readImageDimensions(sourcePath);
    if (!dimensions || !dimensions.width || !dimensions.height) continue;
    const item = {
      ...candidate,
      sourcePath,
      width: dimensions.width,
      height: dimensions.height,
      exactKey: `${dimensions.width}x${dimensions.height}`,
      ratioKey: String(Math.round((dimensions.width / dimensions.height) * 100)),
    };
    enriched.push(item);
    if (!exactGroups.has(item.exactKey)) exactGroups.set(item.exactKey, []);
    exactGroups.get(item.exactKey).push(item);
    if (exactGroups.get(item.exactKey).length >= 20) return exactGroups.get(item.exactKey);
  }

  const pickGroup = (keyName) => {
    const groups = new Map();
    for (const item of enriched) {
      const key = item[keyName];
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return [...groups.values()].sort((a, b) => b.length - a.length)[0] || [];
  };

  const exactGroup = pickGroup("exactKey");
  if (exactGroup.length >= 20) return exactGroup;

  const ratioGroup = pickGroup("ratioKey");
  if (ratioGroup.length >= 20) return ratioGroup;

  return enriched;
}

function readStoredHighlights(hourKey) {
  try {
    const stored = JSON.parse(fs.readFileSync(highlightFile, "utf8"));
    const items = Array.isArray(stored.items) ? stored.items : [];
    const filesExist = items.every((item) => {
      const itemPath = path.normalize(path.join(highlightDir, path.basename(item.src || "")));
      return isInsideDir(highlightDir, itemPath) && fs.existsSync(itemPath);
    });
    if (stored.hourKey === hourKey && stored.version === highlightSelectionVersion && filesExist) return items;
  } catch (error) {
    return null;
  }
  return null;
}

function clearHighlightFolder() {
  if (!fs.existsSync(highlightDir)) return;
  for (const entry of fs.readdirSync(highlightDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    fs.rmSync(path.join(highlightDir, entry.name), { force: true });
  }
}

function ensureHighlightCarousel(gallery) {
  const hourKey = startOfHour();
  const storedItems = readStoredHighlights(hourKey);
  if (storedItems) return storedItems;

  clearHighlightFolder();
  const selected = shuffleItems(bestHighlightGroup(collectHighlightCandidates(gallery))).slice(0, 20);
  const items = [];

  const filePrefix = fileSafeHourKey(hourKey);
  selected.forEach((candidate, index) => {
    const sourcePath = candidate.sourcePath || photoUrlToPath(candidate.source);
    if (!sourcePath || !fs.existsSync(sourcePath)) return;

    const thumbId = path.basename(candidate.carouselThumb || "", ".jpg");
    const thumbPath = thumbId ? path.join(imageThumbnailsDir, "960", `${thumbId}.jpg`) : "";
    const copyPath =
      thumbPath && isInsideDir(imageThumbnailsDir, thumbPath) && generateImageThumbnail(sourcePath, thumbPath, 960)
        ? thumbPath
        : sourcePath;

    const extension = path.extname(copyPath).toLowerCase() || ".jpg";
    const fileName = `${filePrefix}-${String(index + 1).padStart(2, "0")}${extension}`;
    const targetPath = path.join(highlightDir, fileName);
    fs.copyFileSync(copyPath, targetPath);
    items.push({
      src: toHighlightUrl(targetPath),
      href: candidate.href,
      title: candidate.title,
      model: candidate.model,
      width: candidate.width,
      height: candidate.height,
    });
  });

  fs.writeFileSync(highlightFile, JSON.stringify({ generatedAt: new Date().toISOString(), hourKey, version: highlightSelectionVersion, items }, null, 2), "utf8");
  return items;
}

function scheduleHourlyGalleryRefresh() {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setHours(now.getHours() + 1, 0, 0, 0);
  const delay = Math.max(1000, nextHour.getTime() - now.getTime());

  setTimeout(() => {
    try {
      scanGallery();
      console.log(`Highlight carousel refreshed: ${new Date().toISOString()}`);
    } catch (error) {
      console.error("Highlight carousel refresh failed:", error);
    }
    scheduleHourlyGalleryRefresh();
  }, delay);
}

function sendJson(response, value) {
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

function sendText(response, status, message) {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  response.end(message);
}

function isLocalRequest(request) {
  const remoteAddress = request.socket.remoteAddress || "";
  return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remoteAddress);
}

function readRequestBody(request, callback) {
  let body = "";
  request.setEncoding("utf8");
  request.on("data", (chunk) => {
    body += chunk;
    if (body.length > 8192) request.destroy();
  });
  request.on("end", () => callback(body));
}

function photoUrlToPath(src) {
  const sourceUrl = new URL(src, "http://localhost");
  const decodedPath = decodeURIComponent(sourceUrl.pathname);
  if (!decodedPath.startsWith("/photos/")) return "";
  const filePath = path.normalize(path.join(photosDir, decodedPath.replace(/^\/photos\/?/, "")));
  return isInsideDir(photosDir, filePath) ? filePath : "";
}

function openPhotoPath(request, response) {
  if (request.method !== "POST") {
    sendText(response, 405, "Method not allowed");
    return;
  }

  if (!isLocalRequest(request)) {
    sendText(response, 403, "Opening local paths is only available from this server PC.");
    return;
  }

  readRequestBody(request, (body) => {
    let payload = {};
    try {
      payload = JSON.parse(body || "{}");
    } catch (error) {
      sendText(response, 400, "Invalid JSON");
      return;
    }

    const filePath = photoUrlToPath(payload.src || "");
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      sendText(response, 404, "Photo not found");
      return;
    }

    if (process.platform !== "win32") {
      sendJson(response, { ok: false, path: filePath, message: "Opening Explorer is only supported on Windows." });
      return;
    }

    try {
      const child = spawn("explorer.exe", ["/select,", filePath], {
        detached: true,
        stdio: "ignore",
      });
      child.unref();
      sendJson(response, { ok: true, path: filePath });
    } catch (error) {
      sendText(response, 500, "Failed to open Explorer");
    }
  });
}

function cacheControlFor(extension) {
  if (imageExtensions.has(extension) || videoExtensions.has(extension)) {
    return `public, max-age=${oneWeekSeconds}`;
  }

  if (staticAssetExtensions.has(extension)) {
    return "public, max-age=3600";
  }

  return "no-store";
}

function generateVideoPoster(sourcePath, posterPath) {
  if (fs.existsSync(posterPath)) return true;
  fs.mkdirSync(path.dirname(posterPath), { recursive: true });

  for (const second of ["5", "1", "0"]) {
    const result = spawnSync(
      ffmpegPath,
      ["-y", "-ss", second, "-i", sourcePath, "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", posterPath],
      { encoding: "utf8", timeout: 120000, windowsHide: true },
    );

    if (result.status === 0 && fs.existsSync(posterPath)) return true;
  }

  return false;
}

function generateImageThumbnail(sourcePath, thumbPath, width) {
  if (fs.existsSync(thumbPath)) return true;
  fs.mkdirSync(path.dirname(thumbPath), { recursive: true });

  const result = spawnSync(
    ffmpegPath,
    ["-y", "-i", sourcePath, "-vf", `scale=${width}:-2`, "-frames:v", "1", "-q:v", "5", thumbPath],
    { encoding: "utf8", timeout: 120000, windowsHide: true },
  );

  return result.status === 0 && fs.existsSync(thumbPath);
}

function sendFile(request, response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".avif": "image/avif",
    ".svg": "image/svg+xml",
    ".m3u8": "application/vnd.apple.mpegurl",
    ".ts": "video/mp2t",
    ".m4s": "video/iso.segment",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".m4v": "video/x-m4v",
    ".ogv": "video/ogg",
  };

  fs.stat(filePath, (error, stats) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    if (!stats.isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const contentType = contentTypes[extension] || "application/octet-stream";
    const baseHeaders = {
      "Content-Type": contentType,
      "Cache-Control": cacheControlFor(extension),
      "Accept-Ranges": "bytes",
    };

    const range = request.headers.range;
    if (range) {
      const match = range.match(/^bytes=(\d*)-(\d*)$/);
      if (!match) {
        response.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${stats.size}` });
        response.end();
        return;
      }

      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Number(match[2]) : stats.size - 1;

      if (start >= stats.size || end >= stats.size || start > end) {
        response.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${stats.size}` });
        response.end();
        return;
      }

      response.writeHead(206, {
        ...baseHeaders,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${stats.size}`,
      });

      if (request.method === "HEAD") {
        response.end();
        return;
      }

      fs.createReadStream(filePath, { start, end }).pipe(response);
      return;
    }

    response.writeHead(200, {
      ...baseHeaders,
      "Content-Type": contentTypes[extension] || "application/octet-stream",
      "Content-Length": stats.size,
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    fs.createReadStream(filePath).pipe(response);
  });
}

function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);

  if (requestUrl.pathname === "/api/gallery" || requestUrl.pathname === "/api/refresh") {
    sendJson(response, scanGallery());
    return;
  }

  if (requestUrl.pathname === "/api/open-photo-path") {
    openPhotoPath(request, response);
    return;
  }

  const decodedPath = decodeURIComponent(requestUrl.pathname);

  if (decodedPath === "/photos" || decodedPath.startsWith("/photos/")) {
    const mediaPath = path.normalize(path.join(photosDir, decodedPath.replace(/^\/photos\/?/, "")));

    if (!isInsideDir(photosDir, mediaPath)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }

    sendFile(request, response, mediaPath);
    return;
  }

  if (decodedPath === "/highlight-carousel" || decodedPath.startsWith("/highlight-carousel/")) {
    const mediaPath = path.normalize(path.join(highlightDir, decodedPath.replace(/^\/highlight-carousel\/?/, "")));

    if (!isInsideDir(highlightDir, mediaPath)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }

    sendFile(request, response, mediaPath);
    return;
  }

  if (decodedPath.startsWith("/video-posters/")) {
    const posterId = path.basename(decodedPath, ".jpg");
    const sourcePath = videoPosterSources.get(posterId);
    const posterPath = path.join(thumbnailsDir, `${posterId}.jpg`);

    if (!sourcePath || !isInsideDir(thumbnailsDir, posterPath)) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    if (!generateVideoPoster(sourcePath, posterPath)) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Poster unavailable");
      return;
    }

    sendFile(request, response, posterPath);
    return;
  }

  if (decodedPath.startsWith("/image-thumbnails/")) {
    const match = decodedPath.match(/^\/image-thumbnails\/(480|720|960)\/([a-f0-9]+)\.jpg$/);
    if (!match) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const width = Number(match[1]);
    const id = match[2];
    const sourcePath = imageThumbnailSources.get(`${width}/${id}`);
    const thumbPath = path.join(imageThumbnailsDir, String(width), `${id}.jpg`);

    if (!sourcePath || !isInsideDir(imageThumbnailsDir, thumbPath)) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    if (generateImageThumbnail(sourcePath, thumbPath, width)) {
      sendFile(request, response, thumbPath);
      return;
    }

    sendFile(request, response, sourcePath);
    return;
  }

  if (decodedPath === "/hls" || decodedPath.startsWith("/hls/")) {
    const hlsPath = path.normalize(path.join(hlsDir, decodedPath.replace(/^\/hls\/?/, "")));

    if (!isInsideDir(hlsDir, hlsPath)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }

    sendFile(request, response, hlsPath);
    return;
  }

  const requestedPath = decodedPath === "/" ? "/index.html" : decodedPath;
  const filePath = path.normalize(path.join(rootDir, requestedPath));

  if (!isInsideDir(rootDir, filePath)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  sendFile(request, response, filePath);
}

ensureFolders();
scanGallery();
scheduleHourlyGalleryRefresh();

http.createServer(handleRequest).listen(port, host, () => {
  console.log(`Photo gallery site started: http://localhost:${port}`);
  console.log(`Listening host: ${host}`);
  console.log(`Media folder: ${photosDir}`);
  console.log(`FFprobe path: ${ffprobePath}`);
});
