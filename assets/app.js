(() => {
  "use strict";

  const W = 1080;
  const H = 1080;
  const STORE_KEY = "memeFoundry.v1";
  const WALL_KEY = "memeFoundry.wall.v1";
  const MAX_WALL = 12;

  const TEMPLATES = [
    { id: "sun", name: "Sunburn", src: "templates/sun.svg" },
    { id: "checker", name: "Checkers", src: "templates/checker.svg" },
    { id: "eye", name: "The Eye", src: "templates/eye.svg" },
    { id: "pigeon", name: "Pigeon", src: "templates/pigeon.svg" },
    { id: "cat", name: "The Cat", src: "templates/cat.svg" },
    { id: "brain", name: "Big Brain", src: "templates/brain.svg" },
    { id: "speed", name: "Zero to 100", src: "templates/speed.svg" },
    { id: "grid", name: "Note to Self", src: "templates/grid.svg" },
    { id: "void", name: "The Void", src: "templates/void.svg" }
  ];

  const FONT_STACKS = {
    anton: '"Anton", Impact, "Arial Black", sans-serif',
    archivo: '"Archivo Black", Impact, "Arial Black", sans-serif',
    serif: '"Instrument Serif", Georgia, serif'
  };

  const FILLS = [
    { value: "#FBF6EA", name: "Paper" },
    { value: "#FFFFFF", name: "White" },
    { value: "#17130F", name: "Ink" },
    { value: "#F2542D", name: "Orange" },
    { value: "#2549D8", name: "Blue" },
    { value: "#F7C948", name: "Yellow" }
  ];

  const STROKES = [...FILLS, { value: "none", name: "No outline" }];

  const DEFAULT_STYLE = {
    font: "anton",
    size: 88,
    fill: "#FBF6EA",
    stroke: "#17130F",
    strokeWidth: 12,
    caps: true
  };

  const DEFAULT_LAYERS = {
    top: { text: "ME EXPLAINING\nTHE LORE", x: 540, y: 120 },
    bottom: { text: "AT 2 IN THE MORNING", x: 540, y: 946 }
  };

  const CAPTIONS = [
    ["ME EXPLAINING\nTHE LORE", "AT 2 IN THE MORNING"],
    ["NOBODY:", "ME: I HAVE A GREAT IDEA"],
    ["THIS IS FINE", "EVERYTHING IS FINE"],
    ["WHEN THE CODE\nCOMPILES", "ON THE FIRST TRY"],
    ["I HAVE DONE\nNOTHING WRONG", "EVER"],
    ["MY BRAIN AT 3AM", "LET'S START A BUSINESS"],
    ["ME: I'LL BE\nQUICK", "TWO HOURS LATER"],
    ["POV: YOU SAID\n\"ONE MORE EPISODE\"", "IT IS NOW 4AM"],
    ["I WAS TOLD\nTHERE WOULD BE SNACKS", "THERE WERE NO SNACKS"],
    ["THAT'S THE\nWHOLE POINT", "THAT'S THE POINT"],
    ["NEW YEAR,\nNEW ME", "SAME ME, NEW CALENDAR"],
    ["WORKS ON\nMY MACHINE", "SHIP IT"]
  ];

  const els = {
    canvas: document.getElementById("memeCanvas"),
    dropZone: document.getElementById("dropZone"),
    plateGrid: document.getElementById("plateGrid"),
    plateName: document.getElementById("plateName"),
    uploadPlate: document.getElementById("uploadPlate"),
    uploadMain: document.getElementById("uploadMain"),
    uploadChange: document.getElementById("uploadChange"),
    uploadInput: document.getElementById("uploadInput"),
    uploadPreview: document.getElementById("uploadPreview"),
    topText: document.getElementById("topText"),
    bottomText: document.getElementById("bottomText"),
    fontSelect: document.getElementById("fontSelect"),
    caseToggle: document.getElementById("caseToggle"),
    caseLabel: document.getElementById("caseLabel"),
    sizeRange: document.getElementById("sizeRange"),
    sizeOut: document.getElementById("sizeOut"),
    strokeRange: document.getElementById("strokeRange"),
    strokeOut: document.getElementById("strokeOut"),
    fillSwatches: document.getElementById("fillSwatches"),
    strokeSwatches: document.getElementById("strokeSwatches"),
    posGroup: document.getElementById("posGroup"),
    activeTag: document.getElementById("activeTag"),
    downloadBtn: document.getElementById("downloadBtn"),
    copyBtn: document.getElementById("copyBtn"),
    saveBtn: document.getElementById("saveBtn"),
    diceBtn: document.getElementById("diceBtn"),
    surpriseBtn: document.getElementById("surpriseBtn"),
    resetBtn: document.getElementById("resetBtn"),
    wallGrid: document.getElementById("wallGrid"),
    wallCount: document.getElementById("wallCount"),
    wallEmpty: document.getElementById("wallEmpty"),
    toast: document.getElementById("toast")
  };

  const ctx = els.canvas.getContext("2d");
  const imageCache = new Map();

  let customImage = null;
  let uploadUrl = null;
  let activeLayerId = "top";
  let dragState = null;
  let rafId = 0;
  let toastTimer = 0;
  let saveTimer = 0;
  let wall = loadWall();

  const state = loadState();

  function freshState() {
    return {
      template: "sun",
      layers: {
        top: { ...DEFAULT_LAYERS.top },
        bottom: { ...DEFAULT_LAYERS.bottom }
      },
      style: { ...DEFAULT_STYLE }
    };
  }

  function loadState() {
    const base = freshState();
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!raw || typeof raw !== "object") return base;

      if (TEMPLATES.some((t) => t.id === raw.template)) base.template = raw.template;
      if (raw.layers && typeof raw.layers === "object") {
        for (const id of ["top", "bottom"]) {
          const saved = raw.layers[id];
          if (!saved || typeof saved !== "object") continue;
          if (typeof saved.text === "string") base.layers[id].text = saved.text.slice(0, 160);
          if (Number.isFinite(saved.x)) base.layers[id].x = saved.x;
          if (Number.isFinite(saved.y)) base.layers[id].y = saved.y;
        }
      }
      if (raw.style && typeof raw.style === "object") {
        const s = raw.style;
        if (FONT_STACKS[s.font]) base.style.font = s.font;
        if (Number.isFinite(s.size)) base.style.size = clamp(s.size, 48, 150);
        if (typeof s.fill === "string") base.style.fill = s.fill;
        if (typeof s.stroke === "string") base.style.stroke = s.stroke;
        if (Number.isFinite(s.strokeWidth)) base.style.strokeWidth = clamp(s.strokeWidth, 0, 26);
        if (typeof s.caps === "boolean") base.style.caps = s.caps;
      }
    } catch {
      return base;
    }
    if (base.template === "upload") base.template = "sun";
    return base;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function normalizeText(text) {
    return state.style.caps ? text.toUpperCase() : text;
  }

  function fontString(size) {
    return `${size}px ${FONT_STACKS[state.style.font]}`;
  }

  function wrapLines(context, text, size, maxWidth) {
    context.font = fontString(size);
    const lines = [];
    for (const paragraph of text.split("\n")) {
      if (!paragraph.trim()) {
        lines.push("");
        continue;
      }
      let line = "";
      for (const word of paragraph.trim().split(/\s+/)) {
        const test = line ? `${line} ${word}` : word;
        if (context.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  function layoutLayer(context, layer) {
    const text = normalizeText(layer.text);
    if (!text.trim()) {
      return { empty: true, lines: [], size: 0, blockH: 0, width: 0, lineH: 1 };
    }

    const maxWidth = W * 0.9;
    const maxHeight = H * 0.62;
    const lineH = state.style.font === "archivo" ? 1.1 : 1.06;
    let size = state.style.size;
    let result = { lines: [], size, blockH: 0, width: 0, lineH };

    while (true) {
      const lines = wrapLines(context, text, size, maxWidth);
      context.font = fontString(size);
      const width = Math.max(0, ...lines.map((line) => context.measureText(line).width));
      const blockH = lines.length * size * lineH;
      result = { lines, size, blockH, width, lineH };
      if ((width <= maxWidth && blockH <= maxHeight) || size <= 22) break;
      size = Math.max(22, size - 2);
    }

    return { ...result, empty: false };
  }

  function positionedBox(box, layer) {
    const minY = Math.min(box.blockH / 2 + 20, H / 2);
    const maxY = Math.max(H - box.blockH / 2 - 20, H / 2);
    return {
      ...box,
      cx: clamp(layer.x, 0, W),
      cy: clamp(layer.y, minY, maxY)
    };
  }

  function drawCover(context, img) {
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    context.drawImage(img, (W - width) / 2, (H - height) / 2, width, height);
  }

  function drawScene(context, overlay) {
    context.clearRect(0, 0, W, H);
    context.fillStyle = "#F3EBD9";
    context.fillRect(0, 0, W, H);

    const img = state.template === "upload" ? customImage : imageCache.get(state.template);
    if (img && img.naturalWidth) drawCover(context, img);

    let selectedBox = null;
    for (const id of ["top", "bottom"]) {
      const layer = state.layers[id];
      const box = layoutLayer(context, layer);
      if (box.empty) continue;
      const placed = positionedBox(box, layer);

      context.save();
      context.font = fontString(box.size);
      context.textAlign = "center";
      context.textBaseline = "middle";

      const strokeWidth = state.style.strokeWidth * (box.size / Math.max(1, state.style.size));
      if (state.style.stroke !== "none" && strokeWidth > 0.5) {
        context.lineWidth = strokeWidth;
        context.strokeStyle = state.style.stroke;
        context.lineJoin = "round";
        context.miterLimit = 2;
      }

      const step = box.size * box.lineH;
      const startY = placed.cy - box.blockH / 2 + step / 2;
      box.lines.forEach((line, index) => {
        const y = startY + index * step;
        if (state.style.stroke !== "none" && strokeWidth > 0.5) {
          context.strokeText(line, placed.cx, y);
        }
        context.fillStyle = state.style.fill;
        context.fillText(line, placed.cx, y);
      });
      context.restore();

      if (id === activeLayerId) selectedBox = { ...placed, id };
    }

    if (overlay && selectedBox) drawSelection(context, selectedBox);
  }

  function drawSelection(context, box) {
    const padX = 18;
    const padY = 16;
    const x = box.cx - box.width / 2 - padX;
    const y = box.cy - box.blockH / 2 - padY;
    const width = box.width + padX * 2;
    const height = box.blockH + padY * 2;

    context.save();
    context.strokeStyle = "#F2542D";
    context.lineWidth = 5;
    context.setLineDash([16, 10]);
    context.strokeRect(x, y, width, height);
    context.setLineDash([]);

    const handle = 15;
    context.fillStyle = "#F2542D";
    context.strokeStyle = "#17130F";
    context.lineWidth = 3;
    for (const [hx, hy] of [
      [x, y],
      [x + width, y],
      [x, y + height],
      [x + width, y + height]
    ]) {
      context.fillRect(hx - handle / 2, hy - handle / 2, handle, handle);
      context.strokeRect(hx - handle / 2, hy - handle / 2, handle, handle);
    }

    const label = box.id.toUpperCase();
    context.font = '700 22px ui-monospace, "SFMono-Regular", Menlo, monospace';
    const chipWidth = context.measureText(label).width + 26;
    const chipHeight = 36;
    const chipX = x;
    let chipY = y - chipHeight - 10;
    if (chipY < 8) chipY = y + height + 10;
    context.fillStyle = "#F2542D";
    context.fillRect(chipX, chipY, chipWidth, chipHeight);
    context.strokeStyle = "#17130F";
    context.lineWidth = 3;
    context.strokeRect(chipX, chipY, chipWidth, chipHeight);
    context.fillStyle = "#FBF6EA";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(label, chipX + 13, chipY + chipHeight / 2 + 1);
    context.restore();
  }

  function requestRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      render();
    });
  }

  function render() {
    drawScene(ctx, true);
    updateAria();
  }

  function updateAria() {
    const template = TEMPLATES.find((t) => t.id === state.template);
    const name = template ? template.name : "Your image";
    const top = state.layers.top.text.replace(/\s+/g, " ").trim() || "empty";
    const bottom = state.layers.bottom.text.replace(/\s+/g, " ").trim() || "empty";
    els.canvas.setAttribute(
      "aria-label",
      `Meme preview on the ${name} plate. Top line: ${top}. Bottom line: ${bottom}.`
    );
  }

  function layerBoxes() {
    return ["top", "bottom"]
      .map((id) => {
        const box = layoutLayer(ctx, state.layers[id]);
        if (box.empty) return null;
        return { ...positionedBox(box, state.layers[id]), id };
      })
      .filter(Boolean);
  }

  function hitTest(x, y) {
    const boxes = layerBoxes();
    for (let i = boxes.length - 1; i >= 0; i -= 1) {
      const box = boxes[i];
      if (
        x >= box.cx - box.width / 2 - 24 &&
        x <= box.cx + box.width / 2 + 24 &&
        y >= box.cy - box.blockH / 2 - 24 &&
        y <= box.cy + box.blockH / 2 + 24
      ) {
        return box;
      }
    }
    return null;
  }

  function flushState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* storage may be full or blocked */
    }
  }

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushState, 250);
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 2800);
  }

  function setActiveLayer(id, rerender = true) {
    activeLayerId = id;
    els.activeTag.textContent = id === "top" ? "Top" : "Bottom";
    if (rerender) requestRender();
  }

  function setPosActive(pos) {
    els.posGroup.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.pos === pos);
    });
  }

  function buildPlates() {
    TEMPLATES.forEach((template, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "plate";
      button.dataset.id = template.id;
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `${template.name} template`);

      const img = document.createElement("img");
      img.src = template.src;
      img.alt = "";
      img.draggable = false;

      const name = document.createElement("span");
      name.className = "plate-name";
      const label = document.createElement("span");
      label.textContent = template.name;
      const num = document.createElement("span");
      num.className = "plate-num";
      num.textContent = String(index + 1).padStart(2, "0");
      name.append(label, num);

      button.append(img, name);
      button.addEventListener("click", () => selectTemplate(template.id));
      els.plateGrid.append(button);
    });
  }

  function syncPlates() {
    els.plateGrid.querySelectorAll(".plate").forEach((button) => {
      const isActive = button.dataset.id === state.template;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    els.uploadPlate.classList.toggle("is-active", state.template === "upload");

    const template = TEMPLATES.find((t) => t.id === state.template);
    els.plateName.textContent = template ? template.name : "Your image";
  }

  function selectTemplate(id) {
    if (id === "upload" && !customImage) {
      toast("Drop an image first — or hit the upload plate.");
      els.uploadInput.click();
      return;
    }
    state.template = id;
    syncPlates();
    requestRender();
    persist();
    const template = TEMPLATES.find((t) => t.id === id);
    toast(template ? `Plate: ${template.name}.` : "Your image is on the slab.");
  }

  function buildSwatches(container, list, kind) {
    list.forEach((swatch) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "swatch";
      button.dataset.value = swatch.value;
      button.setAttribute("aria-label", swatch.name);
      button.setAttribute("aria-pressed", "false");
      button.title = swatch.name;
      button.style.setProperty("--swatch", swatch.value === "none" ? "transparent" : swatch.value);
      button.style.setProperty("--check", swatch.value === "#17130F" ? "#FBF6EA" : "#17130F");

      button.addEventListener("click", () => {
        if (kind === "fill") {
          state.style.fill = swatch.value;
        } else if (swatch.value === "none") {
          state.style.stroke = "none";
          state.style.strokeWidth = 0;
          els.strokeRange.value = "0";
          els.strokeOut.textContent = "0";
        } else {
          state.style.stroke = swatch.value;
          if (state.style.strokeWidth === 0) {
            state.style.strokeWidth = 12;
            els.strokeRange.value = "12";
            els.strokeOut.textContent = "12";
          }
        }
        syncSwatches();
        requestRender();
        persist();
      });

      container.append(button);
    });
  }

  function syncSwatches() {
    els.fillSwatches.querySelectorAll(".swatch").forEach((button) => {
      const isActive = button.dataset.value === state.style.fill;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    els.strokeSwatches.querySelectorAll(".swatch").forEach((button) => {
      const isActive =
        state.style.stroke === "none"
          ? button.dataset.value === "none"
          : button.dataset.value === state.style.stroke && state.style.strokeWidth > 0;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function applyStateToUI() {
    els.topText.value = state.layers.top.text;
    els.bottomText.value = state.layers.bottom.text;
    els.fontSelect.value = state.style.font;
    els.sizeRange.value = String(state.style.size);
    els.sizeOut.textContent = String(state.style.size);
    els.strokeRange.value = String(state.style.strokeWidth);
    els.strokeOut.textContent = String(state.style.strokeWidth);
    els.caseToggle.setAttribute("aria-checked", String(state.style.caps));
    els.caseLabel.textContent = state.style.caps ? "Caps" : "Normal";
    setActiveLayer(activeLayerId, false);
    syncSwatches();
    syncPlates();
    setPosActive(null);
    requestRender();
  }

  function moveActiveLayer(position) {
    const layer = state.layers[activeLayerId];
    const box = layoutLayer(ctx, layer);
    const margin = 56;
    layer.x = 540;
    if (position === "top") layer.y = margin + box.blockH / 2;
    else if (position === "bottom") layer.y = H - margin - box.blockH / 2;
    else layer.y = H / 2;
    setPosActive(position);
    requestRender();
    persist();
  }

  function useFile(file) {
    const looksLikeImage =
      file && ((file.type && file.type.startsWith("image/")) || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name || ""));
    if (!looksLikeImage) {
      toast("That file is not an image.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast("That image is over 15 MB. Trim it down first.");
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      customImage = img;
      if (uploadUrl) URL.revokeObjectURL(uploadUrl);
      uploadUrl = url;
      els.uploadPreview.src = url;
      els.uploadPreview.hidden = false;
      els.uploadPlate.classList.add("has-image");
      els.uploadChange.hidden = false;
      state.template = "upload";
      syncPlates();
      requestRender();
      persist();
      toast("Your image is on the slab.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("That image would not open. Try a PNG or JPG.");
    };
    img.src = url;
  }

  function openUploadPicker() {
    els.uploadInput.value = "";
    els.uploadInput.click();
  }

  function exportCanvas(size) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    context.scale(size / W, size / W);
    drawScene(context, false);
    return canvas;
  }

  function fileName() {
    const slug = (state.layers.top.text || "meme")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    return `meme-foundry-${slug || "meme"}.png`;
  }

  function downloadMeme() {
    const canvas = exportCanvas(W);
    canvas.toBlob((blob) => {
      if (!blob) {
        toast("Export failed. Try another image.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName();
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("PNG saved. Go start something.");
    }, "image/png");
  }

  async function copyMeme() {
    const blob = await new Promise((resolve) => {
      exportCanvas(W).toBlob(resolve, "image/png");
    });
    if (!blob) {
      toast("Nothing to copy yet.");
      return;
    }
    if (!navigator.clipboard || !window.ClipboardItem) {
      toast("This browser will not copy images. Use Download.");
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Image copied. Paste it anywhere.");
    } catch {
      toast("Clipboard said no. Use Download instead.");
    }
  }

  function pinToWall() {
    const canvas = exportCanvas(440);
    let url;
    try {
      url = canvas.toDataURL("image/jpeg", 0.82);
    } catch {
      toast("Could not pin that image.");
      return;
    }

    const alt =
      `${state.layers.top.text} ${state.layers.bottom.text}`.replace(/\s+/g, " ").trim() || "Meme";
    wall.unshift({ id: Date.now().toString(36), url, alt, at: Date.now() });
    while (wall.length > MAX_WALL) wall.pop();

    let stored = false;
    while (!stored && wall.length) {
      try {
        localStorage.setItem(WALL_KEY, JSON.stringify(wall));
        stored = true;
      } catch {
        wall.pop();
      }
    }
    if (!stored) {
      wall = [];
      toast("The wall is full. Clear a few pins first.");
      renderWall();
      return;
    }
    renderWall();
    toast("Pinned to the wall.");
  }

  function loadWall() {
    try {
      const parsed = JSON.parse(localStorage.getItem(WALL_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.url === "string" &&
            typeof item.at === "number"
        )
        .slice(0, MAX_WALL);
    } catch {
      return [];
    }
  }

  function renderWall() {
    els.wallGrid.textContent = "";
    els.wallCount.textContent = `${wall.length} pinned`;
    els.wallEmpty.hidden = wall.length > 0;

    for (const item of wall) {
      const card = document.createElement("article");
      card.className = "wall-card";
      card.dataset.id = item.id;

      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.alt || "Pinned meme";
      img.loading = "lazy";

      const meta = document.createElement("div");
      meta.className = "wall-meta";

      const date = document.createElement("span");
      date.className = "wall-date";
      date.textContent = new Date(item.at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric"
      });

      const actions = document.createElement("div");
      actions.className = "wall-actions";

      const download = document.createElement("a");
      download.className = "icon-btn";
      download.href = item.url;
      download.download = `meme-foundry-${item.id}.jpg`;
      download.textContent = "↓";
      download.title = "Download";
      download.setAttribute("aria-label", "Download pinned meme");

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "icon-btn";
      remove.dataset.remove = item.id;
      remove.textContent = "×";
      remove.title = "Remove";
      remove.setAttribute("aria-label", "Remove pinned meme");

      actions.append(download, remove);
      meta.append(date, actions);
      card.append(img, meta);
      els.wallGrid.append(card);
    }
  }

  function removeFromWall(id) {
    wall = wall.filter((item) => item.id !== id);
    try {
      localStorage.setItem(WALL_KEY, JSON.stringify(wall));
    } catch {
      /* keep the in-memory wall usable even if storage fails */
    }
    renderWall();
    toast("Pin removed.");
  }

  function randomCaption() {
    const [top, bottom] = pick(CAPTIONS);
    state.layers.top.text = top;
    state.layers.bottom.text = bottom;
    els.topText.value = top;
    els.bottomText.value = bottom;
    requestRender();
    persist();
    toast("New caption, same energy.");
  }

  function surprise() {
    const template = pick(TEMPLATES);
    const [top, bottom] = pick(CAPTIONS);
    const palette = pick([
      ["#FBF6EA", "#17130F"],
      ["#17130F", "#FBF6EA"],
      ["#F2542D", "#17130F"],
      ["#F7C948", "#17130F"],
      ["#FBF6EA", "#2549D8"]
    ]);

    state.template = template.id;
    state.layers.top = { text: top, x: 540, y: 128 };
    state.layers.bottom = { text: bottom, x: 540, y: 944 };
    state.style.font = pick(["anton", "archivo"]);
    state.style.size = randomInt(84, 104);
    state.style.fill = palette[0];
    state.style.stroke = palette[1];
    state.style.strokeWidth = 12;
    state.style.caps = true;

    activeLayerId = "top";
    applyStateToUI();
    persist();
    toast(`Fresh plate: ${template.name}.`);
  }

  function resetType() {
    state.style = { ...DEFAULT_STYLE };
    state.layers.top.x = DEFAULT_LAYERS.top.x;
    state.layers.top.y = DEFAULT_LAYERS.top.y;
    state.layers.bottom.x = DEFAULT_LAYERS.bottom.x;
    state.layers.bottom.y = DEFAULT_LAYERS.bottom.y;
    activeLayerId = "top";
    applyStateToUI();
    persist();
    toast("Type reset. Text stays put.");
  }

  function canvasPoint(event) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H
    };
  }

  function bindEvents() {
    els.topText.addEventListener("input", () => {
      state.layers.top.text = els.topText.value;
      setActiveLayer("top");
      requestRender();
      persist();
    });
    els.topText.addEventListener("focus", () => setActiveLayer("top"));
    els.bottomText.addEventListener("input", () => {
      state.layers.bottom.text = els.bottomText.value;
      setActiveLayer("bottom");
      requestRender();
      persist();
    });
    els.bottomText.addEventListener("focus", () => setActiveLayer("bottom"));

    els.fontSelect.addEventListener("change", () => {
      state.style.font = els.fontSelect.value;
      requestRender();
      persist();
    });

    els.caseToggle.addEventListener("click", () => {
      state.style.caps = !state.style.caps;
      els.caseToggle.setAttribute("aria-checked", String(state.style.caps));
      els.caseLabel.textContent = state.style.caps ? "Caps" : "Normal";
      requestRender();
      persist();
    });

    els.sizeRange.addEventListener("input", () => {
      state.style.size = Number(els.sizeRange.value);
      els.sizeOut.textContent = els.sizeRange.value;
      requestRender();
      persist();
    });

    els.strokeRange.addEventListener("input", () => {
      state.style.strokeWidth = Number(els.strokeRange.value);
      els.strokeOut.textContent = els.strokeRange.value;
      if (state.style.strokeWidth > 0 && state.style.stroke === "none") {
        state.style.stroke = "#17130F";
      }
      syncSwatches();
      requestRender();
      persist();
    });

    els.posGroup.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-pos]");
      if (!button) return;
      moveActiveLayer(button.dataset.pos);
    });

    els.diceBtn.addEventListener("click", randomCaption);
    els.surpriseBtn.addEventListener("click", surprise);
    els.resetBtn.addEventListener("click", resetType);
    els.downloadBtn.addEventListener("click", downloadMeme);
    els.copyBtn.addEventListener("click", copyMeme);
    els.saveBtn.addEventListener("click", pinToWall);

    els.uploadMain.addEventListener("click", () => {
      if (customImage) selectTemplate("upload");
      else openUploadPicker();
    });
    els.uploadChange.addEventListener("click", (event) => {
      event.stopPropagation();
      openUploadPicker();
    });
    els.uploadInput.addEventListener("change", () => {
      const file = els.uploadInput.files && els.uploadInput.files[0];
      if (file) useFile(file);
    });

    els.dropZone.addEventListener("dragenter", (event) => {
      event.preventDefault();
      els.dropZone.classList.add("is-dragover");
    });
    els.dropZone.addEventListener("dragover", (event) => {
      event.preventDefault();
      els.dropZone.classList.add("is-dragover");
    });
    els.dropZone.addEventListener("dragleave", (event) => {
      if (!els.dropZone.contains(event.relatedTarget)) {
        els.dropZone.classList.remove("is-dragover");
      }
    });
    els.dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      els.dropZone.classList.remove("is-dragover");
      const file = event.dataTransfer && event.dataTransfer.files[0];
      if (file) useFile(file);
    });
    window.addEventListener("dragover", (event) => event.preventDefault());
    window.addEventListener("drop", (event) => event.preventDefault());

    els.canvas.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const point = canvasPoint(event);
      const hit = hitTest(point.x, point.y);
      els.canvas.focus({ preventScroll: true });
      if (!hit) return;
      setActiveLayer(hit.id);
      dragState = { id: hit.id, dx: point.x - hit.cx, dy: point.y - hit.cy };
      els.canvas.setPointerCapture(event.pointerId);
      els.canvas.classList.add("is-dragging");
      setPosActive(null);
      event.preventDefault();
    });

    els.canvas.addEventListener("pointermove", (event) => {
      const point = canvasPoint(event);
      if (!dragState) {
        els.canvas.style.cursor = hitTest(point.x, point.y) ? "grab" : "default";
        return;
      }
      const layer = state.layers[dragState.id];
      layer.x = point.x - dragState.dx;
      layer.y = point.y - dragState.dy;
      requestRender();
    });

    const endDrag = (event) => {
      if (!dragState) return;
      dragState = null;
      els.canvas.classList.remove("is-dragging");
      if (event && event.pointerId != null && els.canvas.hasPointerCapture(event.pointerId)) {
        els.canvas.releasePointerCapture(event.pointerId);
      }
      persist();
    };
    els.canvas.addEventListener("pointerup", endDrag);
    els.canvas.addEventListener("pointercancel", endDrag);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    els.canvas.addEventListener("dblclick", (event) => {
      const point = canvasPoint(event);
      const hit = hitTest(point.x, point.y);
      if (!hit) return;
      setActiveLayer(hit.id);
      (hit.id === "top" ? els.topText : els.bottomText).focus();
    });

    els.canvas.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 32 : 8;
      let dx = 0;
      let dy = 0;
      if (event.key === "ArrowLeft") dx = -step;
      else if (event.key === "ArrowRight") dx = step;
      else if (event.key === "ArrowUp") dy = -step;
      else if (event.key === "ArrowDown") dy = step;
      if (!dx && !dy) return;
      event.preventDefault();
      const layer = state.layers[activeLayerId];
      layer.x += dx;
      layer.y += dy;
      setPosActive(null);
      requestRender();
      persist();
    });

    window.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        downloadMeme();
      }
    });

    els.wallGrid.addEventListener("click", (event) => {
      const remove = event.target.closest("button[data-remove]");
      if (remove) removeFromWall(remove.dataset.remove);
    });

    window.addEventListener("pagehide", flushState);
  }

  function preloadTemplates() {
    for (const template of TEMPLATES) {
      const img = new Image();
      img.onload = () => {
        imageCache.set(template.id, img);
        requestRender();
      };
      img.src = template.src;
    }
  }

  function loadFonts() {
    if (!document.fonts) return;
    Promise.all([
      document.fonts.load('92px "Anton"'),
      document.fonts.load('92px "Archivo Black"'),
      document.fonts.load('92px "Instrument Serif"'),
      document.fonts.load('400 92px "Archivo"')
    ])
      .catch(() => {})
      .finally(() => requestRender());
    document.fonts.ready.then(requestRender).catch(() => {});
  }

  function init() {
    buildPlates();
    buildSwatches(els.fillSwatches, FILLS, "fill");
    buildSwatches(els.strokeSwatches, STROKES, "stroke");
    bindEvents();
    renderWall();
    applyStateToUI();
    preloadTemplates();
    loadFonts();
  }

  init();
})();
