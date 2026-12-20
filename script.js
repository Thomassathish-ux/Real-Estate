(() => {
  const frameCount = 262;
  const frameDir = "full-jpg-frames";
  const interiorFrameCount = 240;
  const interiorFrameDir = "interior-area-jpg-frames";
  const towerKeyframes = [
    { frame: 132, x: 0.365, y: 0.035, width: 0.19, height: 0.61 },
    { frame: 140, x: 0.365, y: 0.035, width: 0.19, height: 0.61 },
    { frame: 262, x: 0.365, y: 0.035, width: 0.19, height: 0.61 }
  ];
  const canvas = document.getElementById("sequenceCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stage = document.getElementById("stage");
  const interiorCanvas = document.getElementById("interiorCanvas");
  const interiorCtx = interiorCanvas.getContext("2d", { alpha: false });
  const interiorTour = document.getElementById("interiorTour");
  const interiorScroller = document.getElementById("interiorScroller");
  const interiorStatus = document.getElementById("interiorStatus");
  const interiorRoomLabel = document.getElementById("interiorRoomLabel");
  const interiorRooms = [
    { label: "Living & Dining", start: 0, end: 65, target: 0 },
    { label: "Kitchen", start: 66, end: 125, target: 78 },
    { label: "Master Bedroom", start: 126, end: 175, target: 130 },
    { label: "Bathroom", start: 176, end: 239, target: 180 }
  ];
  const interiorImages = new Map();
  const interiorLoads = new Map();
  const interiorCacheLimit = 40;
  const experience = document.getElementById("experience");
  const chapterElements = [...document.querySelectorAll(".chapter")];
  const progressBar = document.getElementById("progressBar");
  const progressLabel = document.getElementById("progressLabel");
  const nav = document.getElementById("nav");
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loaderBar");
  const loaderCount = document.getElementById("loaderCount");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.matchMedia("(max-width: 760px)").matches;
  const cache = new Map();
  const cacheLimit = isMobile ? 24 : 56;
  let currentFrame = -1;
  let targetFrame = 0;
  let ticking = false;
  let selectedResidence = "7A";
  let floorHitArea = null;
  let interiorTargetFrame = 0;
  let currentInteriorFrame = -1;
  let previousInteriorTarget = 0;
  let interiorTicking = false;
  let interiorOpening = false;
  let interiorTransitionId = 0;

  const framePath = (index) =>
    `${frameDir}/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;
  const interiorFramePath = (index) =>
    `${interiorFrameDir}/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

  function getTowerBounds(frame) {
    for (let i = 1; i < towerKeyframes.length; i++) {
      const next = towerKeyframes[i];
      if (frame > next.frame) continue;

      const previous = towerKeyframes[i - 1];
      const amount = (frame - previous.frame) / (next.frame - previous.frame);
      return {
        x: previous.x + (next.x - previous.x) * amount,
        y: previous.y + (next.y - previous.y) * amount,
        width: previous.width + (next.width - previous.width) * amount,
        height: previous.height + (next.height - previous.height) * amount
      };
    }

    return towerKeyframes[towerKeyframes.length - 1];
  }

  function drawFloorHighlight(frame, imageWidth, imageHeight, offsetX, offsetY, scale) {
    const firstTowerFrame = towerKeyframes[0].frame;
    if (frame < firstTowerFrame) return;

    const bounds = getTowerBounds(frame);
    const fade = Math.min(1, (frame - firstTowerFrame) / 16);
    const x = bounds.x * imageWidth;
    const y = bounds.y * imageHeight;
    const width = bounds.width * imageWidth;
    const height = bounds.height * imageHeight;
    const bandY = y + height * 0.69;
    const bandHeight = Math.max(18, height * 0.035);
    const bandX = x + width * 0.035;
    const bandWidth = width * 0.93;
    floorHitArea = {
      left: offsetX + bandX * scale,
      top: offsetY + bandY * scale,
      right: offsetX + (bandX + bandWidth) * scale,
      bottom: offsetY + (bandY + bandHeight) * scale
    };

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade;
    ctx.shadowColor = "rgba(224, 185, 105, 0.75)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(221, 177, 91, 0.5)";
    ctx.fillRect(bandX, bandY, bandWidth, bandHeight);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 225, 160, 0.95)";
    ctx.strokeRect(bandX, bandY, bandWidth, bandHeight);

    const compactLayout = window.matchMedia("(max-width: 760px)").matches;
    const calloutWidth = 164;
    const calloutHeight = 48;
    const calloutX = compactLayout ? x + width * 0.2 : x + width + 18;
    const calloutY = compactLayout ? bandY - calloutHeight - 8 : bandY - 28;
    ctx.strokeStyle = "rgba(255, 225, 160, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (compactLayout) {
      ctx.moveTo(calloutX + calloutWidth / 2, calloutY + calloutHeight);
      ctx.lineTo(calloutX + calloutWidth / 2, bandY);
    } else {
      ctx.moveTo(bandX + bandWidth, bandY + bandHeight / 2);
      ctx.lineTo(calloutX, bandY + bandHeight / 2);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(245, 242, 235, 0.96)";
    ctx.fillRect(calloutX, calloutY, calloutWidth, calloutHeight);
    ctx.fillStyle = "#8c806f";
    ctx.font = "10px Arial, sans-serif";
    ctx.fillText("SELECTED RESIDENCE", calloutX + 12, calloutY + 16);
    ctx.fillStyle = "#242424";
    ctx.font = "16px Georgia, serif";
    ctx.fillText(`Residence ${selectedResidence}`, calloutX + 12, calloutY + 36);
    ctx.restore();
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      drawFrame(targetFrame, true);
    }
  }

  function drawFrame(index, force = false) {
    if (!force && index === currentFrame) return;
    const image = cache.get(index) || cache.get(Math.max(0, index - 1));
    if (!image || !image.complete) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    if (!iw || !ih) return;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    ctx.drawImage(image, dx, dy, dw, dh);
    floorHitArea = null;
    drawFloorHighlight(index + 1, iw, ih, dx, dy, scale);
    currentFrame = index;
  }

  function resizeInteriorCanvas() {
    const rect = interiorCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (interiorCanvas.width !== width || interiorCanvas.height !== height) {
      interiorCanvas.width = width;
      interiorCanvas.height = height;
      drawInteriorFrame(interiorTargetFrame, true);
    }
  }

  function drawInteriorFrame(index, force = false) {
    let image = interiorImages.get(index);
    if (!image) {
      const nearest = [...interiorImages.keys()]
        .sort((a, b) => Math.abs(a - index) - Math.abs(b - index))[0];
      if (nearest === undefined) return;
      image = interiorImages.get(nearest);
      index = nearest;
    }
    if (!force && index === currentInteriorFrame) return;

    const cw = interiorCanvas.width;
    const ch = interiorCanvas.height;
    const scale = Math.max(cw / image.naturalWidth, ch / image.naturalHeight);
    const dw = image.naturalWidth * scale;
    const dh = image.naturalHeight * scale;
    interiorCtx.drawImage(image, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    currentInteriorFrame = index;
  }

  function manageInteriorCache() {
    if (interiorImages.size <= interiorCacheLimit) return;
    const stale = [...interiorImages.keys()]
      .filter((index) => Math.abs(index - interiorTargetFrame) > 12)
      .sort((a, b) => Math.abs(b - interiorTargetFrame) - Math.abs(a - interiorTargetFrame));
    while (interiorImages.size > interiorCacheLimit && stale.length) {
      interiorImages.delete(stale.shift());
    }
  }

  function loadInteriorFrame(index, onReady) {
    index = Math.max(0, Math.min(interiorFrameCount - 1, index));
    if (interiorImages.has(index)) {
      if (onReady) onReady(interiorImages.get(index));
      return;
    }

    const currentLoad = interiorLoads.get(index);
    if (currentLoad) {
      if (onReady) currentLoad.callbacks.push(onReady);
      return;
    }

    const image = new Image();
    const callbacks = onReady ? [onReady] : [];
    interiorLoads.set(index, { callbacks });
    image.decoding = "async";
    image.onload = () => {
      interiorLoads.delete(index);
      interiorImages.set(index, image);
      manageInteriorCache();
      if (index === interiorTargetFrame) drawInteriorFrame(index);
      callbacks.forEach((callback) => callback(image));
    };
    image.onerror = () => {
      interiorLoads.delete(index);
      if (index === interiorTargetFrame) {
        interiorStatus.textContent = `Interior frame ${index + 1} could not be loaded.`;
      }
      callbacks.forEach((callback) => callback(null));
    };
    image.src = interiorFramePath(index);
  }

  function preloadInteriorNear(index, direction = 1) {
    for (let offset = 1; offset <= 4; offset++) {
      loadInteriorFrame(index + offset * direction);
    }
  }

  function updateInteriorProgress() {
    interiorTicking = false;
    if (!interiorTour.classList.contains("is-open")) return;

    const travel = interiorScroller.scrollHeight - interiorScroller.clientHeight;
    const progress = travel > 0 ? interiorScroller.scrollTop / travel : 0;
    interiorTargetFrame = Math.max(
      0,
      Math.min(interiorFrameCount - 1, Math.round(progress * (interiorFrameCount - 1)))
    );
    const direction = interiorTargetFrame >= previousInteriorTarget ? 1 : -1;
    previousInteriorTarget = interiorTargetFrame;

    drawInteriorFrame(interiorTargetFrame);
    loadInteriorFrame(interiorTargetFrame);
    preloadInteriorNear(interiorTargetFrame, direction);

    const activeRoom = interiorRooms.findIndex(
      (room) => interiorTargetFrame >= room.start && interiorTargetFrame <= room.end
    );
    const roomIndex = activeRoom < 0 ? 0 : activeRoom;
    interiorRoomLabel.textContent = interiorRooms[roomIndex].label;
    document.querySelectorAll("#interiorTabs button").forEach((button, index) => {
      const active = index === roomIndex;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function requestInteriorUpdate() {
    if (interiorTicking) return;
    interiorTicking = true;
    requestAnimationFrame(updateInteriorProgress);
  }

  function setInteriorFocus(x, y) {
    const bounds = stage.getBoundingClientRect();
    const canvasBounds = canvas.getBoundingClientRect();
    if (typeof x === "number" && typeof y === "number") {
      stage.style.setProperty("--focus-x", `${x - bounds.left}px`);
      stage.style.setProperty("--focus-y", `${y - bounds.top}px`);
      return;
    }

    if (floorHitArea) {
      stage.style.setProperty(
        "--focus-x",
        `${(floorHitArea.left + floorHitArea.right) / 2 * canvasBounds.width / canvas.width}px`
      );
      stage.style.setProperty(
        "--focus-y",
        `${(floorHitArea.top + floorHitArea.bottom) / 2 * canvasBounds.height / canvas.height}px`
      );
      return;
    }

    stage.style.setProperty("--focus-x", "50%");
    stage.style.setProperty("--focus-y", "50%");
  }

  function openInteriorTour(x, y) {
    if (interiorOpening || interiorTour.classList.contains("is-open")) return;
    interiorOpening = true;
    const transitionId = ++interiorTransitionId;
    interiorTargetFrame = 0;
    interiorStatus.textContent = "Preparing your selected residence…";
    document.getElementById("tourResidence").textContent = selectedResidence;

    loadInteriorFrame(0, (image) => {
      if (transitionId !== interiorTransitionId) return;
      interiorOpening = false;
      interiorScroller.scrollTop = 0;
      previousInteriorTarget = 0;

      if (image) {
        interiorStatus.textContent = "";
        resizeInteriorCanvas();
        drawInteriorFrame(0, true);
        preloadInteriorNear(0);
      }

      setInteriorFocus(x, y);
      document.body.classList.add("interior-tour-open");
      stage.classList.add("is-zooming");
      const revealDelay = reducedMotion ? 0 : 240;
      window.setTimeout(() => {
        if (transitionId !== interiorTransitionId) return;
        interiorTour.classList.add("is-open");
        interiorTour.setAttribute("aria-hidden", "false");
        requestInteriorUpdate();
        document.getElementById("closeInteriorButton").focus();
      }, revealDelay);
      window.setTimeout(() => {
        if (transitionId === interiorTransitionId) {
          stage.classList.remove("is-zooming");
          stage.style.removeProperty("--focus-x");
          stage.style.removeProperty("--focus-y");
        }
      }, reducedMotion ? 0 : 1500);
    });
  }

  function closeInteriorTour() {
    interiorTransitionId++;
    interiorOpening = false;
    interiorTour.classList.remove("is-open");
    interiorTour.setAttribute("aria-hidden", "true");
    document.body.classList.remove("interior-tour-open");
    stage.classList.remove("is-zooming");
    stage.style.removeProperty("--focus-x");
    stage.style.removeProperty("--focus-y");
    canvas.focus();
  }

  function manageCache() {
    if (cache.size <= cacheLimit) return;
    const stale = [...cache.keys()]
      .filter((key) => Math.abs(key - targetFrame) > 12)
      .sort((a, b) => Math.abs(a - targetFrame) - Math.abs(b - targetFrame));
    while (cache.size > cacheLimit && stale.length) {
      cache.delete(stale.shift());
    }
  }

  function loadFrame(index) {
    index = Math.max(0, Math.min(frameCount - 1, index));
    if (cache.has(index)) {
      drawFrame(index);
      return;
    }

    const image = new Image();
    image.decoding = "async";
    image.src = framePath(index);
    image.onload = () => {
      cache.set(index, image);
      manageCache();
      if (index === targetFrame) drawFrame(index);
    };
    image.onerror = () => {
      const fallback = cache.get(targetFrame - 1) || cache.get(0);
      if (fallback) drawFrame(targetFrame, true);
    };
  }

  function preloadEssentials() {
    const essentials = isMobile ? 10 : 18;
    let loaded = 0;
    for (let i = 0; i < essentials; i++) {
      const image = new Image();
      image.decoding = "async";
      image.src = framePath(i);
      image.onload = () => {
        cache.set(i, image);
        loaded++;
        const percent = Math.round((loaded / essentials) * 100);
        loaderBar.style.width = `${percent}%`;
        loaderCount.textContent = String(percent);
        if (loaded === essentials) {
          drawFrame(0, true);
          window.setTimeout(() => loader.classList.add("is-hidden"), 300);
          preloadAhead(essentials);
        }
      };
      image.onerror = () => {
        loaded++;
        if (loaded === essentials) {
          loader.classList.add("is-hidden");
          preloadAhead(essentials);
        }
      };
    }
  }

  function preloadAhead(start) {
    const chunk = isMobile ? 8 : 16;
    let cursor = start;
    const timer = window.setInterval(() => {
      for (let i = cursor; i < Math.min(cursor + chunk, frameCount); i++) loadFrame(i);
      cursor += chunk;
      if (cursor >= frameCount) window.clearInterval(timer);
    }, 140);
  }

  function updateProgress() {
    ticking = false;
    const rect = experience.getBoundingClientRect();
    const travel = experience.offsetHeight - window.innerHeight;
    const progress = Math.max(0, Math.min(1, -rect.top / travel));
    targetFrame = reducedMotion
      ? 0
      : Math.round(progress * (frameCount - 1));

    loadFrame(targetFrame);

    let activeIndex = 0;
    if (progress >= 0.35) activeIndex = 1;
    if (progress >= 0.70) activeIndex = 2;

    chapterElements.forEach((chapter, index) => {
      chapter.classList.toggle("is-active", index === activeIndex);
    });

    progressLabel.textContent = String(activeIndex + 1).padStart(2, "0");
    progressBar.style.height = `${progress * 100}%`;
    nav.classList.toggle("is-solid", progress > 0.035);
    experience.classList.toggle("has-selected-residence", progress >= 0.5);
    document.getElementById("selectedResidenceCard").setAttribute(
      "aria-hidden",
      String(progress < 0.5)
    );
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateProgress);
    }
  }

  const menuButton = document.getElementById("menuButton");
  const mobileMenu = document.getElementById("mobileMenu");
  menuButton.addEventListener("click", () => {
    const open = menuButton.classList.toggle("is-open");
    mobileMenu.classList.toggle("is-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    mobileMenu.setAttribute("aria-hidden", String(!open));
  });
  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.classList.remove("is-open");
      mobileMenu.classList.remove("is-open");
      menuButton.setAttribute("aria-expanded", "false");
      mobileMenu.setAttribute("aria-hidden", "true");
    });
  });

  document.querySelectorAll(".unit-switcher button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".unit-switcher button").forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      selectedResidence = `7${button.textContent.trim()}`;
      document.getElementById("selectedResidenceName").textContent = selectedResidence;
      canvas.setAttribute(
        "aria-label",
        `Architectural film sequence. Residence ${selectedResidence} is highlighted as the tower appears while scrolling.`
      );
      drawFrame(targetFrame, true);
    });
  });

  function isFloorHighlightTarget(event) {
    if (!floorHitArea) return false;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width);
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height);
    return (
      x >= floorHitArea.left - 12 &&
      x <= floorHitArea.right + 12 &&
      y >= floorHitArea.top - 12 &&
      y <= floorHitArea.bottom + 12
    );
  }

  canvas.addEventListener("pointermove", (event) => {
    canvas.style.cursor = isFloorHighlightTarget(event) ? "pointer" : "";
  });
  canvas.addEventListener("pointerleave", () => {
    canvas.style.cursor = "";
  });
  canvas.addEventListener("click", (event) => {
    if (isFloorHighlightTarget(event)) openInteriorTour(event.clientX, event.clientY);
  });
  canvas.addEventListener("keydown", (event) => {
    if (floorHitArea && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openInteriorTour();
    }
  });

  document.getElementById("openResidenceButton").addEventListener("click", () => {
    openInteriorTour();
  });
  document.getElementById("closeInteriorButton").addEventListener("click", closeInteriorTour);
  document.querySelectorAll("#interiorTabs button").forEach((button) => {
    button.addEventListener("click", () => {
      const room = interiorRooms[Number(button.dataset.room)];
      const maxScroll = interiorScroller.scrollHeight - interiorScroller.clientHeight;
      const destination = (room.target / (interiorFrameCount - 1)) * maxScroll;
      interiorScroller.scrollTo({
        top: destination,
        behavior: reducedMotion ? "auto" : "smooth"
      });
    });
  });
  interiorScroller.addEventListener("scroll", requestInteriorUpdate, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (interiorOpening || interiorTour.classList.contains("is-open"))) {
      closeInteriorTour();
    }
  });

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", () => {
    resizeCanvas();
    resizeInteriorCanvas();
    requestUpdate();
  });

  resizeCanvas();
  resizeInteriorCanvas();
  preloadEssentials();
  updateProgress();
})();
