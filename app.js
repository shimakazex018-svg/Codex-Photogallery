const text = {
  refreshing: "\u6b63\u5728\u5237\u65b0\u56fe\u7247\u76ee\u5f55...",
  synced: "\u5df2\u540c\u6b65",
  modelUnit: "\u4f4d\u6a21\u7279\u3002",
  openViaServer: "\u8bf7\u901a\u8fc7\u672c\u5730\u670d\u52a1\u6253\u5f00\u7f51\u9875\uff1a\u5728\u8fd9\u4e2a\u76ee\u5f55\u8fd0\u884c node server.js\uff0c\u7136\u540e\u8bbf\u95ee http://localhost:5177",
  cannotRead: "\u7f51\u9875\u5df2\u52a0\u8f7d\uff0c\u4f46\u8fd8\u4e0d\u80fd\u76f4\u63a5\u8bfb\u53d6\u672c\u5730\u56fe\u7247\u76ee\u5f55\u3002",
  home: "\u9996\u9875",
  waitingImage: "\u7b49\u5f85\u56fe\u7247",
  noImages: "\u8fd8\u6ca1\u6709\u53d1\u73b0\u56fe\u7247\u3002\u8bf7\u628a\u56fe\u7247\u6216\u89c6\u9891\u653e\u8fdb photos \u6587\u4ef6\u5939\uff1aphotos / \u6a21\u7279\u540d / \u4f5c\u54c1\u540d / \u56fe\u7247\u6216\u89c6\u9891\u3002",
  works: "\u4e2a\u4f5c\u54c1",
  noWorksSuffix: " \u4e0b\u9762\u8fd8\u6ca1\u6709\u4f5c\u54c1\u6587\u4ef6\u5939\u3002",
  photos: "\u5f20\u56fe\u7247",
  videos: "\u6bb5\u89c6\u9891",
  all: "\u5168\u90e8",
  imagesOnly: "\u4ec5\u56fe\u7247",
  videosOnly: "\u4ec5\u89c6\u9891",
  media: "\u5a92\u4f53",
  detailEmpty: "\u8fd9\u4e2a\u4f5c\u54c1\u91cc\u8fd8\u6ca1\u6709\u8be6\u60c5\u56fe\u7247\u6216\u89c6\u9891\u3002<br />\u8bf7\u653e\u5165 001.jpg\u3001002.jpg \u6216 video.mp4 \u8fd9\u6837\u7684\u6587\u4ef6\uff0ccover.jpg \u53ea\u4f5c\u4e3a\u5c01\u9762\u3002",
  noImagesInFilter: "\u5f53\u524d\u4f5c\u54c1\u6ca1\u6709\u53ef\u663e\u793a\u7684\u56fe\u7247\u3002",
  noVideosInFilter: "\u5f53\u524d\u4f5c\u54c1\u6ca1\u6709\u53ef\u663e\u793a\u7684\u89c6\u9891\u3002",
  modelMissing: "\u6ca1\u6709\u627e\u5230\u8fd9\u4e2a\u6a21\u7279\uff0c\u53ef\u80fd\u662f\u6587\u4ef6\u5939\u540d\u79f0\u5df2\u7ecf\u6539\u8fc7\u3002",
  workMissing: "\u6ca1\u6709\u627e\u5230\u8fd9\u4e2a\u4f5c\u54c1\uff0c\u53ef\u80fd\u662f\u4f5c\u54c1\u6587\u4ef6\u5939\u540d\u79f0\u5df2\u7ecf\u6539\u8fc7\u3002",
  noSearchResults: "\u6ca1\u6709\u627e\u5230\u5339\u914d\u7ed3\u679c\u3002",
};

const state = {
  gallery: { models: [] },
  columns: Number(localStorage.getItem("galleryColumns") || 4),
  coverFit: localStorage.getItem("galleryCoverFit") || "crop",
  mediaFilter: localStorage.getItem("galleryMediaFilter") || "all",
  lazyLoading: localStorage.getItem("galleryLazyLoading") !== "off",
  theme: localStorage.getItem("galleryTheme") || "day",
  modelSort: localStorage.getItem("galleryModelSort") || "name",
  workSort: localStorage.getItem("galleryWorkSort") || "name",
  recentViews: readRecentViews(),
  favorites: readFavorites(),
  searchQuery: "",
  toolbarCollapsed: localStorage.getItem("galleryToolbarCollapsed") === "true",
  highlightIndex: 0,
  highlightTimer: null,
  lightboxImages: [],
  detailImages: [],
  renderedImageCount: 0,
  imageBatchObserver: null,
  imageBatchScrollHandler: null,
  lightboxIndex: 0,
  lightboxScale: 1,
  lightboxX: 0,
  lightboxY: 0,
  lightboxPointerId: null,
  lightboxDragging: false,
  lightboxDragStartX: 0,
  lightboxDragStartY: 0,
  lightboxDragOriginX: 0,
  lightboxDragOriginY: 0,
  lightboxControlsTimer: null,
};

const view = document.querySelector("#view");
const statusEl = document.querySelector("#status");
const crumbs = document.querySelector("#crumbs");
const refreshButton = document.querySelector("#refreshButton");
const topButton = document.querySelector("#topButton");
const toolbarToggle = document.querySelector("#toolbarToggle");
const columnButtons = [...document.querySelectorAll("[data-columns]")];
const coverFitToggle = document.querySelector("#coverFitToggle");
const lazyLoadingToggle = document.querySelector("#lazyLoadingToggle");
const themeToggle = document.querySelector("#themeToggle");
const searchBox = document.querySelector("#searchBox");
const sortToggle = document.querySelector("#sortToggle");
const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightboxImage");
const closeLightbox = document.querySelector("#closeLightbox");
const prevImage = document.querySelector("#prevImage");
const nextImage = document.querySelector("#nextImage");
const zoomOutImage = document.querySelector("#zoomOutImage");
const zoomResetImage = document.querySelector("#zoomResetImage");
const zoomInImage = document.querySelector("#zoomInImage");
const openImagePath = document.querySelector("#openImagePath");

const modelSortOptions = [
  { mode: "name", label: "名称" },
  { mode: "works", label: "作品数" },
  { mode: "images", label: "图片数" },
  { mode: "mtime", label: "最近" },
];

const workSortOptions = [
  { mode: "name", label: "名称" },
  { mode: "images", label: "图片数" },
  { mode: "videos", label: "视频数" },
  { mode: "mtime", label: "最近" },
];

const favoritePayloads = new Map();

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function setStatus(message) {
  statusEl.textContent = message || "";
}

function setColumns(count) {
  state.columns = count;
  localStorage.setItem("galleryColumns", String(count));
  document.documentElement.style.setProperty("--columns", count);
  columnButtons.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.columns) === count);
  });
}

function setCoverFit(mode) {
  const nextMode = mode === "original" ? "original" : "crop";
  state.coverFit = nextMode;
  localStorage.setItem("galleryCoverFit", nextMode);
  document.documentElement.classList.toggle("cover-fit-original", nextMode === "original");
  coverFitToggle.textContent = nextMode === "original" ? "\u5b8c\u6574\u56fe" : "\u540c\u5c3a\u5bf8";
  coverFitToggle.classList.add("active");
  coverFitToggle.setAttribute("aria-label", nextMode === "original" ? "\u5207\u6362\u4e3a\u540c\u5c3a\u5bf8" : "\u5207\u6362\u4e3a\u5b8c\u6574\u56fe");
}

function setMediaFilter(mode, rerender = true) {
  const nextMode = ["all", "images", "videos"].includes(mode) ? mode : "all";
  state.mediaFilter = nextMode;
  localStorage.setItem("galleryMediaFilter", nextMode);
  if (rerender) render();
}

function setLazyLoading(enabled, rerender = true) {
  state.lazyLoading = Boolean(enabled);
  localStorage.setItem("galleryLazyLoading", state.lazyLoading ? "on" : "off");
  document.documentElement.classList.toggle("lazy-loading-off", !state.lazyLoading);
  lazyLoadingToggle.textContent = state.lazyLoading ? "\u5f00" : "\u5173";
  lazyLoadingToggle.classList.toggle("active", state.lazyLoading);
  lazyLoadingToggle.setAttribute("aria-label", state.lazyLoading ? "\u5173\u95ed\u61d2\u52a0\u8f7d" : "\u5f00\u542f\u61d2\u52a0\u8f7d");
  if (rerender) render();
}

function setTheme(mode) {
  const nextMode = mode === "night" ? "night" : "day";
  state.theme = nextMode;
  localStorage.setItem("galleryTheme", nextMode);
  document.documentElement.classList.toggle("theme-night", nextMode === "night");
  themeToggle.textContent = nextMode === "night" ? "\u591c\u95f4" : "\u767d\u5929";
  themeToggle.classList.toggle("active", nextMode === "night");
  themeToggle.setAttribute("aria-label", nextMode === "night" ? "\u5207\u6362\u4e3a\u767d\u5929\u6a21\u5f0f" : "\u5207\u6362\u4e3a\u591c\u95f4\u6a21\u5f0f");
}

function normalizeSearch(value) {
  return String(value || "").trim().toLowerCase();
}

function searchableText(...values) {
  return normalizeSearch(values.filter(Boolean).join(" "));
}

function matchesSearch(values, query = state.searchQuery) {
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;
  return searchableText(...values).includes(normalizedQuery);
}

function currentSortScope() {
  return parseRoute().modelId ? "works" : "models";
}

function sortOptionsForScope(scope) {
  return scope === "works" ? workSortOptions : modelSortOptions;
}

function sortModeForScope(scope) {
  return scope === "works" ? state.workSort : state.modelSort;
}

function updateSortToggle() {
  const scope = currentSortScope();
  const mode = sortModeForScope(scope);
  const option = sortOptionsForScope(scope).find((item) => item.mode === mode) || sortOptionsForScope(scope)[0];
  sortToggle.textContent = option.label;
  sortToggle.classList.add("active");
  sortToggle.setAttribute("aria-label", `切换排序方式，当前按${option.label}排序`);
}

function setSortMode(scope, mode, rerender = true) {
  const options = sortOptionsForScope(scope);
  const nextMode = options.some((item) => item.mode === mode) ? mode : options[0].mode;
  if (scope === "works") {
    state.workSort = nextMode;
    localStorage.setItem("galleryWorkSort", nextMode);
  } else {
    state.modelSort = nextMode;
    localStorage.setItem("galleryModelSort", nextMode);
  }
  updateSortToggle();
  if (rerender) render();
}

function cycleSortMode() {
  const scope = currentSortScope();
  const options = sortOptionsForScope(scope);
  const currentMode = sortModeForScope(scope);
  const currentIndex = Math.max(0, options.findIndex((item) => item.mode === currentMode));
  const nextMode = options[(currentIndex + 1) % options.length].mode;
  setSortMode(scope, nextMode);
}

function compareText(a, b) {
  return String(a || "").localeCompare(String(b || ""), "zh-Hans-CN", { numeric: true });
}

function stableSorted(items, compare) {
  return [...items]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => compare(a.item, b.item) || a.index - b.index)
    .map(({ item }) => item);
}

function sortModels(models) {
  return stableSorted(models, (a, b) => {
    if (state.modelSort === "works") return ((b.count || 0) + (b.nestedCount || 0)) - ((a.count || 0) + (a.nestedCount || 0));
    if (state.modelSort === "images") return (b.totalImageCount || b.imageCount || 0) - (a.totalImageCount || a.imageCount || 0);
    if (state.modelSort === "mtime") return (b.mtime || 0) - (a.mtime || 0);
    return compareText(a.name || a.folder, b.name || b.folder);
  });
}

function sortWorks(works) {
  return stableSorted(works, (a, b) => {
    if (state.workSort === "images") return (b.totalImageCount || b.count || b.imageCount || 0) - (a.totalImageCount || a.count || a.imageCount || 0);
    if (state.workSort === "videos") return (b.totalVideoCount || b.videoCount || 0) - (a.totalVideoCount || a.videoCount || 0);
    if (state.workSort === "mtime") return (b.mtime || 0) - (a.mtime || 0);
    return compareText(a.title || a.folder, b.title || b.folder);
  });
}

function sortSearchWorkResults(results) {
  const sortedWorks = sortWorks(results.map(({ work }) => work));
  const rank = new Map(sortedWorks.map((work, index) => [work, index]));
  return stableSorted(results, (a, b) => (rank.get(a.work) || 0) - (rank.get(b.work) || 0));
}

function setSearchQuery(value) {
  state.searchQuery = normalizeSearch(value);
  render();
}

function setToolbarCollapsed(collapsed) {
  state.toolbarCollapsed = collapsed;
  localStorage.setItem("galleryToolbarCollapsed", String(collapsed));
  document.body.classList.toggle("toolbar-collapsed", collapsed);
  toolbarToggle.setAttribute("aria-expanded", String(!collapsed));
  toolbarToggle.setAttribute("aria-label", collapsed ? "\u663e\u793a\u9876\u90e8\u914d\u7f6e" : "\u9690\u85cf\u9876\u90e8\u914d\u7f6e");
}

async function loadGallery(showMessage = false) {
  if (showMessage) setStatus(text.refreshing);

  try {
    const response = await fetch("/api/gallery", { cache: "no-store" });
    if (!response.ok) throw new Error("gallery api failed");
    state.gallery = await response.json();
    setStatus(`${text.synced} ${state.gallery.models.length} ${text.modelUnit}`);
    render();
  } catch (error) {
    setStatus(text.openViaServer);
    renderEmpty(text.cannotRead);
  }
}

function modelById(id) {
  return state.gallery.models.find((model) => model.id === id);
}

function workById(model, workId) {
  if (!model || !workId.length) return null;
  let works = model.works || [];
  let current = null;
  for (const folder of workId) {
    current = works.find((work) => work.folder === folder);
    if (!current) return null;
    works = current.works || [];
  }
  return current;
}

function collectionByPath(parts) {
  if (!parts.length) return null;
  let children = state.gallery.collections || [];
  let current = null;
  for (const part of parts) {
    current = children.find((collection) => collection.folder === part || collection.id === part);
    if (!current) return null;
    children = current.children || [];
  }
  return current;
}

function encodeHash(parts) {
  return `#/${parts.map(encodeURIComponent).join("/")}`;
}

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  return {
    modelId: parts[0] || "",
    workId: parts.slice(1),
  };
}

function renderCrumbs(model, work) {
  const items = [`<a href="#/">${text.home}</a>`];
  if (model) items.push(`<a href="${encodeHash([model.id])}">${escapeHtml(model.name)}</a>`);
  if (work) {
    const parts = work.id.split("/");
    parts.shift();
    const last = parts.pop();
    parts.reduce((pathParts, part) => {
      pathParts.push(part);
      items.push(`<a href="${encodeHash([model.id, ...pathParts])}">${escapeHtml(titleFromName(part))}</a>`);
      return pathParts;
    }, []);
    if (last) items.push(`<strong>${escapeHtml(work.title)}</strong>`);
  }
  crumbs.innerHTML = items.join(" / ");
}

function renderCollectionCrumbs(collection) {
  const items = [`<a href="#/">${text.home}</a>`];
  if (collection) {
    const parts = collection.pathParts || collection.id.split("/");
    parts.forEach((part, index) => {
      const href = encodeHash(parts.slice(0, index + 1));
      const title = index === parts.length - 1 ? collection.title : titleFromName(part);
      items.push(index === parts.length - 1 ? `<strong>${escapeHtml(title)}</strong>` : `<a href="${href}">${escapeHtml(title)}</a>`);
    });
  }
  crumbs.innerHTML = items.join(" / ");
}

function titleFromName(name) {
  return name.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function coverHtml(src, label) {
  if (!src) return `<div class="empty-cover">${escapeHtml(label || text.waitingImage)}</div>`;
  return `<img src="${src}" alt="${escapeHtml(label || "")}" loading="lazy" />`;
}

function readRecentViews() {
  try {
    const items = JSON.parse(localStorage.getItem("galleryRecentViews") || "[]");
    return Array.isArray(items) ? items.filter((item) => item && item.hash && item.title).slice(0, 10) : [];
  } catch (error) {
    return [];
  }
}

function saveRecentViews() {
  localStorage.setItem("galleryRecentViews", JSON.stringify(state.recentViews.slice(0, 10)));
}

function readFavorites() {
  try {
    const items = JSON.parse(localStorage.getItem("galleryFavorites") || "[]");
    return Array.isArray(items) ? items.filter((item) => item && item.id && item.hash && item.title).slice(0, 100) : [];
  } catch (error) {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem("galleryFavorites", JSON.stringify(state.favorites.slice(0, 100)));
}

function mediaCover(primaryCover, images = [], videos = []) {
  return primaryCover || (images[0] || {}).thumb || (images[0] || {}).src || (videos[0] || {}).poster || "";
}

function findWorkByHash(workHash, works = []) {
  for (const work of works) {
    if (encodeHash(work.id.split("/")) === workHash) return work;
    const nested = findWorkByHash(workHash, work.works || []);
    if (nested) return nested;
  }
  return null;
}

function storedItemCover(item) {
  for (const model of state.gallery.models || []) {
    if (encodeHash([model.id]) === item.hash) return model.coverThumb || model.cover || item.cover || "";
    const work = findWorkByHash(item.hash, model.works || []);
    if (work) return work.coverThumb || work.cover || item.cover || "";
  }
  return item.cover || "";
}

function favoriteId(type, hash) {
  return `${type}:${hash}`;
}

function isFavorited(id) {
  return state.favorites.some((item) => item.id === id);
}

function favoriteButtonHtml(item) {
  const active = isFavorited(item.id);
  favoritePayloads.set(item.id, item);
  return `
    <button class="favorite-button${active ? " active" : ""}" type="button"
      data-favorite-id="${escapeHtml(item.id)}"
      aria-pressed="${active ? "true" : "false"}">
      ${active ? "\u5df2\u6536\u85cf" : "\u6536\u85cf"}
    </button>
  `;
}

function toggleFavorite(item) {
  if (isFavorited(item.id)) {
    state.favorites = state.favorites.filter((entry) => entry.id !== item.id);
  } else {
    state.favorites = [{ ...item, favoritedAt: Date.now() }, ...state.favorites.filter((entry) => entry.id !== item.id)].slice(0, 100);
  }
  saveFavorites();
  render();
}

function renderFavorites() {
  if (!state.favorites.length) return "";
  return `
    <section class="favorite-section" aria-label="\u6536\u85cf">
      <div class="section-heading">\u6536\u85cf</div>
      <div class="compact-grid">
        ${state.favorites
          .map(
            (item) => `
              <div class="favorite-card">
                <a class="compact-card compact-link" href="${item.hash}">
                  <div class="compact-cover">${coverHtml(storedItemCover(item), item.title)}</div>
                  <div class="compact-info">
                    <h2>${escapeHtml(item.title)}</h2>
                    <p>${escapeHtml(item.type === "model" ? "\u6a21\u7279" : "\u4f5c\u54c1")}${item.meta ? ` / ${escapeHtml(item.meta)}` : ""}</p>
                  </div>
                </a>
                <button class="favorite-remove" type="button" data-favorite-remove="${escapeHtml(item.id)}" aria-label="\u53d6\u6d88\u6536\u85cf">×</button>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function recordRecentView(item) {
  const recent = {
    title: item.title,
    meta: item.meta || "",
    hash: item.hash,
    cover: item.cover || "",
    visitedAt: Date.now(),
  };
  state.recentViews = [recent, ...state.recentViews.filter((entry) => entry.hash !== recent.hash)].slice(0, 10);
  saveRecentViews();
}

function modelFavoriteItem(model) {
  return {
    id: favoriteId("model", encodeHash([model.id])),
    type: "model",
    title: model.name,
    meta: modelMeta(model),
    hash: encodeHash([model.id]),
    cover: mediaCover(model.coverThumb || model.cover, model.images || [], model.videos || []),
  };
}

function workFavoriteItem(model, work) {
  return {
    id: favoriteId("work", encodeHash(work.id.split("/"))),
    type: "work",
    title: work.title,
    meta: `${model.name} / ${workMeta(work)}`,
    hash: encodeHash(work.id.split("/")),
    cover: mediaCover(work.coverThumb || work.cover, work.images || [], work.videos || []),
  };
}

function collectionFavoriteItem(collection) {
  const hash = encodeHash(collection.pathParts || collection.id.split("/"));
  return {
    id: favoriteId(collection.level === 1 ? "model" : "collection", hash),
    type: collection.level === 1 ? "model" : "work",
    title: collection.title,
    meta: collectionMeta(collection),
    hash,
    cover: collection.coverThumb || collection.cover || "",
  };
}

function bindFavoriteButtons() {
  view.querySelectorAll("[data-favorite-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = favoritePayloads.get(button.dataset.favoriteId);
      if (item) toggleFavorite(item);
    });
  });

  view.querySelectorAll("[data-favorite-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.favoriteRemove;
      state.favorites = state.favorites.filter((item) => item.id !== id);
      saveFavorites();
      render();
    });
  });
}

function renderRecentViews() {
  if (!state.recentViews.length) return "";
  return `
    <section class="recent-section" aria-label="\u6700\u8fd1\u89c2\u770b">
      <div class="section-heading">\u6700\u8fd1\u89c2\u770b</div>
      <div class="compact-grid">
        ${state.recentViews
          .map(
            (item) => `
              <a class="compact-card compact-link" href="${item.hash}">
                <div class="compact-cover">${coverHtml(storedItemCover(item), item.title)}</div>
                <div class="compact-info">
                  <h2>${escapeHtml(item.title)}</h2>
                  ${item.meta ? `<p>${escapeHtml(item.meta)}</p>` : ""}
                </div>
              </a>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function workMeta(work) {
  const parts = [`${work.count || 0} ${text.photos}`];
  if (work.videoCount) parts.push(`${work.videoCount} ${text.videos}`);
  if (work.childCount) parts.push(`${work.childCount} ${text.works}`);
  return parts.join(" / ");
}

function collectionMeta(collection) {
  const parts = [];
  if ((collection.children || []).length) parts.push(`${collection.children.length} ${text.works}`);
  if (collection.imageCount) parts.push(`${collection.imageCount} ${text.photos}`);
  if (collection.videoCount) parts.push(`${collection.videoCount} ${text.videos}`);
  return parts.length ? parts.join(" / ") : `0 ${text.works}`;
}

function formatDuration(seconds) {
  const total = Math.round(Number(seconds || 0));
  if (!total) return "";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`;
}

function formatFileSize(bytes) {
  const size = Number(bytes || 0);
  if (!size) return "";
  if (size >= 1024 * 1024 * 1024) return `${(size / 1024 / 1024 / 1024).toFixed(1)}GB`;
  if (size >= 1024 * 1024) return `${Math.round(size / 1024 / 1024)}MB`;
  if (size >= 1024) return `${Math.round(size / 1024)}KB`;
  return `${size}B`;
}

function videoMeta(video) {
  const parts = [];
  const duration = formatDuration(video.duration);
  if (duration) parts.push(duration);
  if (video.width && video.height) parts.push(`${video.width}x${video.height}`);
  const size = formatFileSize(video.size);
  if (size) parts.push(size);
  if (video.codec) parts.push(String(video.codec).toUpperCase());
  return parts.join(" / ");
}

function modelMeta(model) {
  if (model.count) return `${model.count} ${text.works}`;
  const parts = [];
  if (model.imageCount) parts.push(`${model.imageCount} ${text.photos}`);
  if (model.videoCount) parts.push(`${model.videoCount} ${text.videos}`);
  return parts.length ? parts.join(" / ") : `0 ${text.works}`;
}

function collectSearchWorks(model, works = model.works || [], results = []) {
  for (const work of works) {
    results.push({ model, work, pathParts: work.id.split("/") });
    collectSearchWorks(model, work.works || [], results);
  }
  return results;
}

function collectAllSearchWorks(models = state.gallery.models) {
  return models.flatMap((model) => collectSearchWorks(model));
}

function renderHighlightCarousel() {
  const highlights = Array.isArray(state.gallery.highlights) ? state.gallery.highlights : [];
  if (!highlights.length) return "";

  return `
    <section class="highlight-carousel" aria-label="\u4eae\u70b9\u56fe\u7247">
      <div class="highlight-track">
        ${highlights
          .map(
            (item) => `
              <a class="highlight-card" href="${item.href}">
                <img src="${item.src}" alt="${escapeHtml(item.title || item.model || "")}" loading="lazy" />
              </a>
            `,
          )
          .join("")}
      </div>
      <div class="highlight-progress" aria-hidden="true"><span></span></div>
    </section>
  `;
}

function renderModelGrid(models) {
  return `
    <div class="grid">
      ${models
        .map(
          (model) => `
            <a class="model-card" href="${encodeHash([model.id])}">
              <div class="cover">
                ${coverHtml(model.coverThumb || model.cover, model.name)}
                <span class="badge">${escapeHtml(model.name)}</span>
              </div>
              <h2 class="model-title">${escapeHtml(model.name)}</h2>
              <div class="meta">
                <span>${modelMeta(model)}</span>
              </div>
            </a>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderSearchWorkGrid(results) {
  return `
    <div class="grid">
      ${results
        .map(
          ({ model, work, pathParts }) => `
            <a class="work-card" href="${encodeHash(pathParts)}">
              <div class="cover">
                ${coverHtml(work.coverThumb || work.cover, work.title)}
                <span class="badge">${escapeHtml(model.name)}</span>
              </div>
              <div class="work-info">
                <h2 class="work-title">${escapeHtml(work.title)}</h2>
                <div class="meta"><span>${escapeHtml(model.name)} / ${workMeta(work)}</span></div>
              </div>
            </a>
          `,
        )
        .join("")}
    </div>
  `;
}

function setupHighlightCarousel() {
  clearHighlightCarouselTimer();

  const carousel = document.querySelector(".highlight-carousel");
  const track = document.querySelector(".highlight-track");
  const cards = [...document.querySelectorAll(".highlight-card")];
  const progress = document.querySelector(".highlight-progress span");
  if (!carousel || !track || cards.length <= 1) return;
  const intervalMs = 10000;
  const now = Date.now();
  state.highlightIndex = Math.floor(now / intervalMs) % cards.length;

  const centerActiveCard = () => {
    const card = cards[state.highlightIndex];
    if (!card) return;

    const carouselCenter = carousel.clientWidth / 2;
    const cardCenter = card.offsetLeft + card.offsetWidth / 2;
    track.style.transform = `translateX(${carouselCenter - cardCenter}px)`;
  };

  const restartProgress = (elapsedMs = 0) => {
    if (!progress) return;
    progress.classList.remove("running", "resuming");
    progress.style.animationDuration = "";
    progress.style.transform = "scaleX(0)";
    void progress.offsetWidth;
    if (elapsedMs > 0) {
      progress.style.transform = `scaleX(${Math.min(0.99, elapsedMs / intervalMs)})`;
      progress.style.animationDuration = `${Math.max(1, intervalMs - elapsedMs)}ms`;
      progress.classList.add("resuming");
    } else {
      progress.classList.add("running");
    }
  };

  const advance = () => {
    state.highlightIndex = (state.highlightIndex + 1) % cards.length;
    centerActiveCard();
    restartProgress();
  };

  centerActiveCard();
  const elapsedMs = now % intervalMs;
  restartProgress(elapsedMs);
  state.highlightTimer = setTimeout(() => {
    advance();
    state.highlightTimer = setInterval(advance, intervalMs);
  }, Math.max(1, intervalMs - elapsedMs));
}

function clearHighlightCarouselTimer() {
  clearTimeout(state.highlightTimer);
  clearInterval(state.highlightTimer);
  state.highlightTimer = null;
}

function clearImageBatchLoading() {
  state.imageBatchObserver?.disconnect();
  state.imageBatchObserver = null;
  if (state.imageBatchScrollHandler) {
    window.removeEventListener("scroll", state.imageBatchScrollHandler);
    state.imageBatchScrollHandler = null;
  }
  state.detailImages = [];
  state.renderedImageCount = 0;
}

function renderModels() {
  renderCrumbs();

  if (!state.gallery.models.length) {
    renderEmpty(text.noImages);
    return;
  }

  if (state.searchQuery) {
    const models = sortModels(state.gallery.models.filter((model) => matchesSearch([model.name, model.folder, model.id])));
    const workResults = sortSearchWorkResults(collectAllSearchWorks().filter(({ work }) => matchesSearch([work.title, work.folder, work.id])));
    const hasResults = models.length || workResults.length;

    view.innerHTML = `
      <div class="search-summary">${escapeHtml(state.searchQuery)} / ${models.length} ${text.modelUnit} / ${workResults.length} ${text.works}</div>
      ${hasResults ? `
        ${models.length ? `<section class="search-section"><h2>模特</h2>${renderModelGrid(models)}</section>` : ""}
        ${workResults.length ? `<section class="search-section"><h2>作品</h2>${renderSearchWorkGrid(workResults)}</section>` : ""}
      ` : `<div class="empty-state">${text.noSearchResults}</div>`}
    `;
    return;
  }

  view.innerHTML = `
    ${renderHighlightCarousel()}
    ${renderFavorites()}
    ${renderRecentViews()}
    ${renderModelGrid(sortModels(state.gallery.models))}
  `;
  setupHighlightCarousel();
  bindFavoriteButtons();
}

function renderWorks(model) {
  renderCrumbs(model);

  if (!model.works.length && ((model.images || []).length || (model.videos || []).length)) {
    recordRecentView({
      title: model.name,
      meta: modelMeta(model),
      hash: encodeHash([model.id]),
      cover: mediaCover(model.cover, model.images || [], model.videos || []),
    });
    renderMediaDetail({
      title: model.name,
      meta: modelMeta(model),
      actions: favoriteButtonHtml(modelFavoriteItem(model)),
      images: model.images || [],
      videos: model.videos || [],
      poster: model.cover,
      emptyMessage: text.detailEmpty,
    });
    return;
  }

  if (!model.works.length) {
    view.innerHTML = `
      <section class="detail-header">
        <div class="title-row">
          <h1 class="view-title">Tag: ${escapeHtml(model.name)}</h1>
          ${favoriteButtonHtml(modelFavoriteItem(model))}
        </div>
      </section>
      <div class="empty-state">${model.name}${text.noWorksSuffix}</div>
    `;
    bindFavoriteButtons();
    return;
  }

  const workResults = state.searchQuery
    ? sortSearchWorkResults(collectSearchWorks(model).filter(({ work }) => matchesSearch([work.title, work.folder, work.id])))
    : [];

  view.innerHTML = `
    <section class="detail-header">
      <div class="title-row">
        <h1 class="view-title">Tag: ${escapeHtml(model.name)}</h1>
        ${favoriteButtonHtml(modelFavoriteItem(model))}
      </div>
    </section>
    ${state.searchQuery ? `
      <div class="search-summary">${escapeHtml(state.searchQuery)} / ${workResults.length} ${text.works}</div>
      ${workResults.length ? renderSearchWorkGrid(workResults) : `<div class="empty-state">${text.noSearchResults}</div>`}
    ` : renderWorkGrid(model, sortWorks(model.works), [model.id])}
  `;
  bindFavoriteButtons();
}

function renderCollection(collection) {
  renderCollectionCrumbs(collection);

  const children = sortWorks(collection.children || []);
  const images = collection.images || [];
  const videos = collection.videos || [];
  const hasChildren = children.length > 0;
  const hasMedia = images.length > 0 || videos.length > 0;
  const favorite = favoriteButtonHtml(collectionFavoriteItem(collection));

  if (!hasChildren && hasMedia) {
    recordRecentView({
      title: collection.title,
      meta: collectionMeta(collection),
      hash: encodeHash(collection.pathParts || collection.id.split("/")),
      cover: mediaCover(collection.coverThumb || collection.cover, images, videos),
    });
    renderMediaDetail({
      title: collection.level === 1 ? `Tag: ${collection.title}` : collection.title,
      meta: collectionMeta(collection),
      actions: favorite,
      images,
      videos,
      poster: collection.cover,
      emptyMessage: text.detailEmpty,
    });
    return;
  }

  if (!hasChildren && !hasMedia) {
    view.innerHTML = `
      <section class="detail-header">
        <div class="title-row">
          <h1 class="view-title">${collection.level === 1 ? `Tag: ${escapeHtml(collection.title)}` : escapeHtml(collection.title)}</h1>
          ${favorite}
        </div>
      </section>
      <div class="empty-state">${escapeHtml(collection.title)}${text.noWorksSuffix}</div>
    `;
    bindFavoriteButtons();
    return;
  }

  const mediaFilter = videos.length ? state.mediaFilter : "all";
  const showImages = mediaFilter === "all" || mediaFilter === "images";
  const showVideos = mediaFilter === "all" || mediaFilter === "videos";
  const visibleImages = showImages ? images : [];
  const visibleVideos = showVideos ? videos : [];
  state.detailImages = visibleImages;
  state.lightboxImages = visibleImages.map((image) => image.src);

  view.innerHTML = `
    <section class="detail-header">
      <div class="title-row">
        <h1 class="view-title">${collection.level === 1 ? `Tag: ${escapeHtml(collection.title)}` : escapeHtml(collection.title)}</h1>
        ${favorite}
      </div>
      <div class="detail-meta">${escapeHtml(collectionMeta(collection))}</div>
      ${videos.length ? renderMediaFilter({ videos }) : ""}
    </section>
    ${hasChildren ? renderCollectionGrid(children) : ""}
    ${hasChildren && hasMedia ? `<section class="collection-media-section">` : ""}
    ${hasMedia ? `${renderVideos(visibleVideos, collection.cover)}${renderImages(visibleImages)}` : ""}
    ${hasChildren && hasMedia ? `</section>` : ""}
  `;
  bindDetailMediaControls(mediaFilter);
  bindFavoriteButtons();
}

function renderWorkGrid(model, works, pathParts) {
  return `
    <div class="grid">
      ${works
        .map(
          (work) => `
            <a class="work-card" href="${encodeHash([...pathParts, work.folder])}">
              <div class="cover">
                ${coverHtml(work.coverThumb || work.cover, work.title)}
                <span class="badge">${escapeHtml(model.name)}</span>
              </div>
              <div class="work-info">
                <h2 class="work-title">${escapeHtml(work.title)}</h2>
                <div class="meta"><span>${workMeta(work)}</span></div>
              </div>
            </a>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderCollectionGrid(collections) {
  return `
    <div class="grid">
      ${collections
        .map(
          (collection) => `
            <a class="work-card" href="${encodeHash(collection.pathParts || collection.id.split("/"))}">
              <div class="cover">
                ${coverHtml(collection.coverThumb || collection.cover, collection.title)}
                <span class="badge">${escapeHtml(collection.pathParts?.[0] ? titleFromName(collection.pathParts[0]) : collection.title)}</span>
              </div>
              <div class="work-info">
                <h2 class="work-title">${escapeHtml(collection.title)}</h2>
                <div class="meta"><span>${collectionMeta(collection)}</span></div>
              </div>
            </a>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderMediaFilter(work) {
  const videos = work.videos || [];
  if (!videos.length) return "";

  return `
    <div class="media-filter" aria-label="${text.media}">
      <span>${text.media}</span>
      <button type="button" data-media-filter="all">${text.all}</button>
      <button type="button" data-media-filter="images">${text.imagesOnly}</button>
      <button type="button" data-media-filter="videos">${text.videosOnly}</button>
    </div>
  `;
}

function renderVideos(videos, poster) {
  if (!videos.length) return "";
  return `
    <div class="video-stack">
      ${videos
        .map(
          (video) => `
            <figure class="video-item">
              <video ${state.lazyLoading ? `data-src="${video.src}" preload="none"` : `src="${video.src}" preload="metadata"`} ${video.poster || poster ? `poster="${video.poster || poster}"` : ""} controls></video>
              <figcaption>
                <span>${escapeHtml(video.title)}</span>
                ${videoMeta(video) ? `<small>${escapeHtml(videoMeta(video))}</small>` : ""}
              </figcaption>
            </figure>
          `,
        )
        .join("")}
    </div>
  `;
}

const imageBatchSize = 50;

function renderImageButtons(images, startIndex = 0) {
  return images
    .map(
      (image, index) => `
        <button type="button" data-image-index="${startIndex + index}">
          <img src="${image.previewThumb || image.thumb || image.src}" alt="${escapeHtml(image.title)}" loading="${state.lazyLoading ? "lazy" : "eager"}" />
        </button>
      `,
    )
    .join("");
}

function renderImages(images) {
  if (!images.length) return "";
  const initialImages = state.lazyLoading ? images.slice(0, imageBatchSize) : images;
  state.renderedImageCount = initialImages.length;
  return `
    <div class="photo-stack">
      ${renderImageButtons(initialImages)}
    </div>
    ${images.length > state.renderedImageCount ? `<div class="image-batch-sentinel" id="imageBatchSentinel" aria-hidden="true"></div>` : ""}
  `;
}

function bindDetailMediaControls(filter) {
  view.querySelectorAll("[data-media-filter]").forEach((button) => {
    button.classList.toggle("active", button.dataset.mediaFilter === filter);
    button.addEventListener("click", () => setMediaFilter(button.dataset.mediaFilter));
  });

  view.querySelectorAll("[data-image-index]").forEach((button) => {
    button.addEventListener("click", () => openLightbox(Number(button.dataset.imageIndex)));
  });

  setupImageBatchLoading();

  view.querySelectorAll("video[data-src]").forEach((video) => {
    const loadVideo = () => {
      if (!video.src) {
        video.src = video.dataset.src;
        video.load();
      }
    };

    video.addEventListener("pointerdown", loadVideo, { once: true });
    video.addEventListener("play", loadVideo, { once: true });
  });
}

function bindImageButtons(container) {
  container.querySelectorAll("[data-image-index]").forEach((button) => {
    button.addEventListener("click", () => openLightbox(Number(button.dataset.imageIndex)));
  });
}

function appendImageBatch() {
  const stack = view.querySelector(".photo-stack");
  const sentinel = view.querySelector("#imageBatchSentinel");
  if (!stack || !sentinel) return;

  const nextImages = state.detailImages.slice(state.renderedImageCount, state.renderedImageCount + imageBatchSize);
  if (!nextImages.length) {
    state.imageBatchObserver?.disconnect();
    state.imageBatchObserver = null;
    if (state.imageBatchScrollHandler) {
      window.removeEventListener("scroll", state.imageBatchScrollHandler);
      state.imageBatchScrollHandler = null;
    }
    sentinel.remove();
    return;
  }

  const fragment = document.createElement("template");
  fragment.innerHTML = renderImageButtons(nextImages, state.renderedImageCount);
  const nodes = fragment.content;
  bindImageButtons(nodes);
  stack.append(nodes);
  state.renderedImageCount += nextImages.length;

  if (state.renderedImageCount >= state.detailImages.length) {
    state.imageBatchObserver?.disconnect();
    state.imageBatchObserver = null;
    if (state.imageBatchScrollHandler) {
      window.removeEventListener("scroll", state.imageBatchScrollHandler);
      state.imageBatchScrollHandler = null;
    }
    sentinel.remove();
  }
}

function setupImageBatchLoading() {
  state.imageBatchObserver?.disconnect();
  state.imageBatchObserver = null;
  if (state.imageBatchScrollHandler) {
    window.removeEventListener("scroll", state.imageBatchScrollHandler);
    state.imageBatchScrollHandler = null;
  }

  const sentinel = view.querySelector("#imageBatchSentinel");
  if (!sentinel || state.renderedImageCount >= state.detailImages.length) return;

  if (!("IntersectionObserver" in window)) {
    state.imageBatchScrollHandler = () => {
      const sentinelRect = sentinel.getBoundingClientRect();
      if (sentinelRect.top < window.innerHeight + 900) appendImageBatch();
    };
    window.addEventListener("scroll", state.imageBatchScrollHandler, { passive: true });
    return;
  }

  state.imageBatchObserver = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) appendImageBatch();
  }, { rootMargin: "900px 0px" });
  state.imageBatchObserver.observe(sentinel);
}

function renderMediaDetail({ title, meta, actions = "", images, videos, poster, emptyMessage }) {
  const hasVideos = videos.length > 0;
  const filter = hasVideos ? state.mediaFilter : "all";
  const showImages = filter === "all" || filter === "images";
  const showVideos = filter === "all" || filter === "videos";
  const visibleImages = showImages ? images : [];
  const visibleVideos = showVideos ? videos : [];
  state.detailImages = visibleImages;
  state.lightboxImages = visibleImages.map((image) => image.src);

  const message = filter === "videos" ? text.noVideosInFilter : filter === "images" ? text.noImagesInFilter : emptyMessage;

  view.innerHTML = `
    <section class="detail-header">
      <div class="title-row">
        <h1 class="view-title">${escapeHtml(title)}</h1>
        ${actions}
      </div>
      <div class="detail-meta">${escapeHtml(meta)}</div>
      ${renderMediaFilter({ videos })}
    </section>
    ${visibleVideos.length || visibleImages.length ? `${renderVideos(visibleVideos, poster)}${renderImages(visibleImages)}` : `<div class="empty-state">${message}</div>`}
  `;

  bindDetailMediaControls(filter);
  bindFavoriteButtons();
}

function renderDetail(model, work) {
  renderCrumbs(model, work);

  const images = work.images || [];
  const videos = work.videos || [];
  const childWorks = work.works || [];

  if (!images.length && !videos.length && childWorks.length) {
    view.innerHTML = `
      <section class="detail-header">
        <div class="title-row">
          <h1 class="view-title">${escapeHtml(work.title)}</h1>
          ${favoriteButtonHtml(workFavoriteItem(model, work))}
        </div>
        <div class="detail-meta">${escapeHtml(model.name)} / ${childWorks.length} ${text.works}</div>
      </section>
      ${renderWorkGrid(model, sortWorks(childWorks), work.id.split("/"))}
    `;
    bindFavoriteButtons();
    return;
  }

  recordRecentView({
    title: work.title,
    meta: `${model.name} / ${workMeta(work)}`,
    hash: encodeHash(work.id.split("/")),
    cover: mediaCover(work.cover, images, videos),
  });
  renderMediaDetail({
    title: work.title,
    meta: `${model.name} / ${workMeta(work)}`,
    actions: favoriteButtonHtml(workFavoriteItem(model, work)),
    images,
    videos,
    poster: work.cover,
    emptyMessage: text.detailEmpty,
  });
}

function renderEmpty(message) {
  view.innerHTML = `<div class="empty-state">${message}</div>`;
}

function render() {
  clearHighlightCarouselTimer();
  clearImageBatchLoading();
  updateSortToggle();
  const { modelId, workId } = parseRoute();

  if (modelId && Array.isArray(state.gallery.collections)) {
    const collection = collectionByPath([modelId, ...workId]);
    if (collection) {
      renderCollection(collection);
      return;
    }
  }

  const model = modelById(modelId);
  const work = workById(model, workId);

  if (!modelId) {
    renderModels();
    return;
  }

  if (!model) {
    renderCrumbs();
    renderEmpty(text.modelMissing);
    return;
  }

  if (!workId.length) {
    renderWorks(model);
    return;
  }

  if (!work) {
    renderCrumbs(model);
    renderEmpty(text.workMissing);
    return;
  }

  renderDetail(model, work);
}

function openLightbox(index) {
  state.lightboxIndex = index;
  updateLightbox();
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
  showLightboxControls();
}

function updateLightbox() {
  const src = state.lightboxImages[state.lightboxIndex];
  lightboxImage.src = src || "";
  resetLightboxZoom();
}

function stepLightbox(direction) {
  if (!state.lightboxImages.length) return;
  state.lightboxIndex = (state.lightboxIndex + direction + state.lightboxImages.length) % state.lightboxImages.length;
  updateLightbox();
  showLightboxControls();
}

function hideLightbox() {
  lightbox.classList.remove("open");
  lightbox.classList.remove("controls-hidden", "dragging");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImage.src = "";
  clearTimeout(state.lightboxControlsTimer);
  resetLightboxZoom();
}

function clampLightboxScale(value) {
  return Math.min(5, Math.max(1, value));
}

function clampLightboxPan() {
  if (state.lightboxScale <= 1) {
    state.lightboxX = 0;
    state.lightboxY = 0;
    return;
  }

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const scaledWidth = lightboxImage.offsetWidth * state.lightboxScale;
  const scaledHeight = lightboxImage.offsetHeight * state.lightboxScale;
  if (!scaledWidth || !scaledHeight) return;

  if (scaledWidth > viewportWidth) {
    const maxX = (scaledWidth - viewportWidth) / 2;
    state.lightboxX = Math.min(maxX, Math.max(-maxX, state.lightboxX));
  } else {
    state.lightboxX = 0;
  }

  if (scaledHeight > viewportHeight) {
    const maxY = (scaledHeight - viewportHeight) / 2;
    state.lightboxY = Math.min(maxY, Math.max(-maxY, state.lightboxY));
  } else {
    state.lightboxY = 0;
  }
}

function applyLightboxTransform() {
  clampLightboxPan();
  lightboxImage.style.transform = `translate(${state.lightboxX}px, ${state.lightboxY}px) scale(${state.lightboxScale})`;
  lightbox.classList.toggle("zoomed", state.lightboxScale > 1);
}

function resetLightboxZoom() {
  state.lightboxScale = 1;
  state.lightboxX = 0;
  state.lightboxY = 0;
  state.lightboxPointerId = null;
  state.lightboxDragging = false;
  lightbox.classList.remove("zoomed", "dragging");
  applyLightboxTransform();
}

function zoomLightbox(factor) {
  const nextScale = clampLightboxScale(state.lightboxScale * factor);
  state.lightboxScale = nextScale;
  if (nextScale === 1) {
    state.lightboxX = 0;
    state.lightboxY = 0;
  }
  applyLightboxTransform();
  showLightboxControls();
}

function handleLightboxWheel(event) {
  if (!lightbox.classList.contains("open")) return;
  event.preventDefault();
  zoomLightbox(event.deltaY < 0 ? 1.12 : 1 / 1.12);
}

function showLightboxControls() {
  if (!lightbox.classList.contains("open")) return;
  lightbox.classList.remove("controls-hidden");
  clearTimeout(state.lightboxControlsTimer);
  state.lightboxControlsTimer = setTimeout(() => {
    lightbox.classList.add("controls-hidden");
  }, 5000);
}

function startLightboxDrag(event) {
  showLightboxControls();
  if (state.lightboxScale <= 1) return;
  event.preventDefault();
  state.lightboxDragging = true;
  state.lightboxPointerId = event.pointerId;
  state.lightboxDragStartX = event.clientX;
  state.lightboxDragStartY = event.clientY;
  state.lightboxDragOriginX = state.lightboxX;
  state.lightboxDragOriginY = state.lightboxY;
  lightbox.classList.add("dragging");
  lightboxImage.setPointerCapture(event.pointerId);
}

function moveLightboxDrag(event) {
  showLightboxControls();
  if (!state.lightboxDragging || state.lightboxPointerId !== event.pointerId) return;
  state.lightboxX = state.lightboxDragOriginX + event.clientX - state.lightboxDragStartX;
  state.lightboxY = state.lightboxDragOriginY + event.clientY - state.lightboxDragStartY;
  applyLightboxTransform();
}

function endLightboxDrag(event) {
  if (state.lightboxPointerId !== event.pointerId) return;
  state.lightboxDragging = false;
  state.lightboxPointerId = null;
  lightbox.classList.remove("dragging");
  showLightboxControls();
}

async function openCurrentImagePath() {
  const src = state.lightboxImages[state.lightboxIndex];
  if (!src) return;
  showLightboxControls();

  try {
    const response = await fetch("/api/open-photo-path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ src }),
    });

    if (!response.ok) {
      const message = await response.text();
      alert(message || "\u65e0\u6cd5\u6253\u5f00\u56fe\u7247\u5b58\u653e\u8def\u5f84\u3002");
    }
  } catch (error) {
    alert("\u65e0\u6cd5\u6253\u5f00\u56fe\u7247\u5b58\u653e\u8def\u5f84\u3002");
  }
}

columnButtons.forEach((button) => {
  button.addEventListener("click", () => setColumns(Number(button.dataset.columns)));
});

coverFitToggle.addEventListener("click", () => setCoverFit(state.coverFit === "original" ? "crop" : "original"));

lazyLoadingToggle.addEventListener("click", () => setLazyLoading(!state.lazyLoading));
themeToggle.addEventListener("click", () => setTheme(state.theme === "night" ? "day" : "night"));
searchBox.addEventListener("input", () => setSearchQuery(searchBox.value));
searchBox.addEventListener("search", () => setSearchQuery(searchBox.value));
sortToggle.addEventListener("click", cycleSortMode);

refreshButton.addEventListener("click", () => loadGallery(true));
topButton.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
toolbarToggle.addEventListener("click", () => setToolbarCollapsed(!state.toolbarCollapsed));
window.addEventListener("hashchange", render);
closeLightbox.addEventListener("click", hideLightbox);
prevImage.addEventListener("click", () => stepLightbox(-1));
nextImage.addEventListener("click", () => stepLightbox(1));
zoomOutImage.addEventListener("click", () => zoomLightbox(1 / 1.25));
zoomResetImage.addEventListener("click", () => {
  resetLightboxZoom();
  showLightboxControls();
});
zoomInImage.addEventListener("click", () => zoomLightbox(1.25));
openImagePath.addEventListener("click", openCurrentImagePath);
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) hideLightbox();
});
lightbox.addEventListener("wheel", handleLightboxWheel, { passive: false });
lightbox.addEventListener("pointermove", showLightboxControls);
lightbox.addEventListener("pointerdown", showLightboxControls);
lightboxImage.addEventListener("pointerdown", startLightboxDrag);
lightboxImage.addEventListener("pointermove", moveLightboxDrag);
lightboxImage.addEventListener("pointerup", endLightboxDrag);
lightboxImage.addEventListener("pointercancel", endLightboxDrag);
window.addEventListener("keydown", (event) => {
  if (!lightbox.classList.contains("open")) return;
  showLightboxControls();
  if (event.key === "Escape") hideLightbox();
  if (event.key === "ArrowLeft") stepLightbox(-1);
  if (event.key === "ArrowRight") stepLightbox(1);
  if (event.key === "+" || event.key === "=") zoomLightbox(1.25);
  if (event.key === "-") zoomLightbox(1 / 1.25);
  if (event.key === "0") {
    resetLightboxZoom();
    showLightboxControls();
  }
});

setColumns(state.columns);
setCoverFit(state.coverFit);
setMediaFilter(state.mediaFilter, false);
setLazyLoading(state.lazyLoading, false);
setTheme(state.theme);
setSortMode("models", state.modelSort, false);
setSortMode("works", state.workSort, false);
setToolbarCollapsed(state.toolbarCollapsed);
loadGallery(true);
