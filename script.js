(function () {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const carPrompt = document.getElementById("car-prompt");
  const hudStage = document.getElementById("hud-stage");
  const cabinetLabel = document.getElementById("cabinet-label");
  const stageDots = document.getElementById("stage-dots");
  const driveBtn = document.getElementById("drive-btn");
  const nextCarBtn = document.getElementById("next-car-btn");

  const windowsMap = {
    1: document.getElementById("win-about"),
    2: document.getElementById("win-about-detail"),
    3: document.getElementById("win-education"),
    4: document.getElementById("win-projects"),
    5: document.getElementById("win-experience"),
  };

  const attackHud = document.getElementById("attack-hud");
  const hpFill = document.getElementById("hp-fill");
  const hitCounter = document.getElementById("hit-counter");

  const linksModal = document.getElementById("links-modal");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalClose = document.getElementById("modal-close");
  const modalAvatarImg = document.getElementById("modal-avatar-img");
  const openLinksBtn = document.getElementById("open-links-btn");
  const headerAvatarSlot = document.getElementById("header-avatar-slot");

  const TOTAL_STAGES = 6;
  const MAX_HITS = 8; // Car destroys after 8 hits (within 7-10 range) and resets!
  const stageTitles = [
    "STAGE 00 // TOUCH THE CAR TO START",
    "STAGE 01 // ABOUT_ME.TXT",
    "STAGE 02 // ABOUT_DETAIL.TXT",
    "STAGE 03 // EDUCATION.LOG",
    "STAGE 04 // PROJECTS.EXE",
    "STAGE 05 // EXPERIENCE.LOG",
    "STAGE 06 // TECH STACK ATTACK!",
  ];

  if (stageDots) {
    for (let i = 1; i <= TOTAL_STAGES; i++) {
      const dot = document.createElement("span");
      dot.className = "stage-dot";
      dot.dataset.stage = String(i);
      stageDots.appendChild(dot);
    }
  }

  // ---------------- Modal & Smooth Profile Move to Header Slot ----------------
  function openLinksModal() {
    if (!linksModal) return;
    if (headerAvatarSlot) headerAvatarSlot.classList.add("is-flying");
    linksModal.hidden = false;
  }

  function closeLinksModalWithFly() {
    if (!linksModal || linksModal.hidden) return;

    if (!modalAvatarImg || !headerAvatarSlot) {
      linksModal.hidden = true;
      return;
    }

    const startRect = modalAvatarImg.getBoundingClientRect();
    const endRect = headerAvatarSlot.getBoundingClientRect();

    const flyImg = document.createElement("img");
    flyImg.src = modalAvatarImg.src;
    flyImg.alt = "";
    flyImg.className = "flying-avatar";
    flyImg.style.left = `${startRect.left}px`;
    flyImg.style.top = `${startRect.top}px`;
    flyImg.style.width = `${startRect.width}px`;
    flyImg.style.height = `${startRect.height}px`;
    document.body.appendChild(flyImg);

    headerAvatarSlot.classList.add("is-flying");
    linksModal.hidden = true;

    const dx = endRect.left + 2 - startRect.left;
    const dy = endRect.top + 2 - startRect.top;
    const scaleX = (endRect.width - 4) / startRect.width;
    const scaleY = (endRect.height - 4) / startRect.height;

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        flyImg.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`;
      });
    });

    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      headerAvatarSlot.classList.remove("is-flying");
      flyImg.remove();
    };

    flyImg.addEventListener("transitionend", cleanup, { once: true });
    window.setTimeout(cleanup, 620);
  }

  [openLinksBtn, headerAvatarSlot].forEach((btn) => {
    if (btn) btn.addEventListener("click", openLinksModal);
  });
  if (modalClose) modalClose.addEventListener("click", closeLinksModalWithFly);
  if (modalBackdrop) modalBackdrop.addEventListener("click", closeLinksModalWithFly);

  // ---------------- Pixel City + Car + Smooth Falling Tech Destruction ----------------
  const W = 480;
  const H = 250;
  if (canvas) {
    canvas.width = W;
    canvas.height = H;
  }

  let currentStage = 0; // 0..6
  let popupOpen = false;
  let pendingPopupTimer = null;
  let scrollDistance = 0;
  let targetScroll = 0;
  let isBoosting = false;
  let boostTimer = 0;
  let wheelPhase = 0;
  let frameTick = 0;

  // Car sits squarely in the middle of the road across all stages
  let carX = 206;
  let targetCarX = 206;
  const roadY = 210;

  // Destruction state during Stage 6
  let carHits = 0;
  let carDestroyed = false;
  let resetCountdown = 0;
  let impactFlash = 0;
  let carShake = 0;

  const sparks = [];
  const smokePuffs = [];
  const debrisPieces = [];
  const fallingTechs = [];
  const hitTexts = [];

  const techLogos = [
    { label: "PYTHON", short: "PY", bg: "#3776ab", fg: "#ffd343" },
    { label: "REACT", short: "REACT", bg: "#20232a", fg: "#61dafb" },
    { label: "TYPESCRIPT", short: "TS", bg: "#3178c6", fg: "#ffffff" },
    { label: "FLASK", short: "FLASK", bg: "#111827", fg: "#f8fafc" },
    { label: "LANGCHAIN", short: "CHAIN", bg: "#14532d", fg: "#86efac" },
    { label: "CHROMADB", short: "VEC", bg: "#7c2d12", fg: "#fdba74" },
    { label: "POSTGRES", short: "PGSQL", bg: "#336791", fg: "#ffffff" },
    { label: "DOCKER", short: "DOCK", bg: "#0db7ed", fg: "#ffffff" },
    { label: "STREAMLIT", short: "ST", bg: "#ff4b4b", fg: "#ffffff" },
    { label: "TAILWIND", short: "TW", bg: "#0f172a", fg: "#38bdf8" },
  ];

  let techCycleIndex = 0;

  const stars = Array.from({ length: 30 }, (_, i) => ({
    x: (i * 53 + 19) % W,
    y: (i * 29 + 11) % 108,
    phase: i * 0.7,
  }));

  const buildings = [
    { x: 14, w: 36, h: 146, color: "#3d2273", win: "#5ce1e6", spire: true },
    { x: 70, w: 42, h: 88, color: "#58247d", win: "#ff66c4", spire: false },
    { x: 138, w: 34, h: 60, color: "#4c1d73", win: "#a855f7", shop: true },
    { x: 204, w: 46, h: 128, color: "#351e69", win: "#5ce1e6", spire: true },
    { x: 278, w: 38, h: 80, color: "#68268c", win: "#ff66c4", spire: false },
    { x: 344, w: 48, h: 136, color: "#4b1f78", win: "#5ce1e6", spire: false },
    { x: 418, w: 36, h: 94, color: "#391e6b", win: "#c084fc", shop: true },
  ];

  function updateAttackHUD() {
    const remainingRatio = Math.max(0, (MAX_HITS - carHits) / MAX_HITS);
    if (hpFill) {
      hpFill.style.width = `${Math.round(remainingRatio * 100)}%`;
      hpFill.style.backgroundColor =
        remainingRatio > 0.5 ? "#5ce1e6" : remainingRatio > 0.25 ? "#ff6b35" : "#ef4444";
    }
    if (hitCounter) {
      hitCounter.textContent = `${carHits}/${MAX_HITS}`;
    }
  }

  function syncStageUI() {
    if (hudStage) hudStage.textContent = `0${currentStage}/0${TOTAL_STAGES}`;
    if (cabinetLabel) cabinetLabel.textContent = stageTitles[currentStage] || stageTitles[0];

    Object.keys(windowsMap).forEach((key) => {
      const el = windowsMap[key];
      if (el) el.hidden = !popupOpen || Number(key) !== currentStage;
    });

    if (attackHud) attackHud.hidden = currentStage !== 6;
    if (carPrompt) {
      const showPrompt = !popupOpen && currentStage < 6 && !carDestroyed;
      carPrompt.classList.toggle("hidden", !showPrompt);
    }

    if (stageDots) {
      stageDots.querySelectorAll(".stage-dot").forEach((dot, idx) => {
        const stageNum = idx + 1;
        dot.classList.toggle("active", stageNum === currentStage);
        dot.classList.toggle("done", stageNum < currentStage);
      });
    }

    targetCarX = 206;
    updateAttackHUD();
  }

  function closeStagePopup() {
    popupOpen = false;
    syncStageUI();
  }

  function resetSimulation() {
    window.clearTimeout(pendingPopupTimer);
    currentStage = 0;
    popupOpen = false;
    carHits = 0;
    carDestroyed = false;
    resetCountdown = 0;
    impactFlash = 0;
    carShake = 0;
    fallingTechs.length = 0;
    debrisPieces.length = 0;
    hitTexts.length = 0;
    smokePuffs.length = 0;
    syncStageUI();
  }

  function spawnSpark(x, y, color) {
    sparks.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 3.8,
      vy: (Math.random() - 0.85) * 2.4,
      life: 18 + Math.floor(Math.random() * 14),
      color: color || (Math.random() > 0.45 ? "#ff9e00" : "#ff6b35"),
    });
  }

  function spawnSmoke(x, y, dark) {
    smokePuffs.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: -0.35 + (Math.random() - 0.5) * 0.4,
      vy: -0.45 - Math.random() * 0.45,
      size: 4 + Math.floor(Math.random() * 4),
      life: 28 + Math.floor(Math.random() * 18),
      color: dark ? "#475569" : "#94a3b8",
    });
  }

  function explodeCar(cx, cy) {
    carDestroyed = true;
    resetCountdown = 110; // ~1.8s before clean reset to Stage 0
    carShake = 14;
    const partColors = ["#0063B2", "#9CC3D5", "#ff6b35", "#38bdf8", "#080414", "#ef4444"];

    for (let i = 0; i < 24; i++) {
      debrisPieces.push({
        x: cx + 10 + Math.random() * 44,
        y: cy - 16 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 5.2,
        vy: -2.5 - Math.random() * 3.6,
        w: 4 + Math.floor(Math.random() * 5),
        h: 3 + Math.floor(Math.random() * 4),
        color: partColors[i % partColors.length],
      });
    }

    for (let s = 0; s < 28; s++) {
      spawnSpark(cx + 32, cy - 14, s % 2 === 0 ? "#ff6b35" : "#ef4444");
    }

    hitTexts.push({
      text: "CAR DESTROYED! RESETTING...",
      x: cx + 32,
      y: cy - 42,
      life: 85,
      color: "#ef4444",
    });
  }

  let nextTechTimer = 0;
  let lastFrameTime = 0;

  function spawnTechDrop() {
    if (carHits >= MAX_HITS || carDestroyed) return;
    const tech = techLogos[techCycleIndex % techLogos.length];
    techCycleIndex++;
    const offset = (Math.random() - 0.5) * 34;
    fallingTechs.push({
      tech,
      startX: targetCarX + 32 + offset,
      x: targetCarX + 32 + offset,
      y: -18,
      vy: 56, // px/sec smooth fall
      age: 0,
      swayPhase: Math.random() * Math.PI * 2,
      hit: false,
    });
  }

  function triggerCarDrive() {
    if (carDestroyed) return;

    window.clearTimeout(pendingPopupTimer);
    popupOpen = false;
    currentStage = currentStage >= TOTAL_STAGES ? 0 : currentStage + 1;
    if (currentStage === 0) {
      resetSimulation();
      return;
    }

    targetScroll += 210;
    isBoosting = true;
    boostTimer = 42;

    if (currentStage === 6) {
      carHits = 0;
      carDestroyed = false;
      fallingTechs.length = 0;
      debrisPieces.length = 0;
      hitTexts.length = 0;
      techCycleIndex = 0;
      nextTechTimer = 0.25;
    } else {
      fallingTechs.length = 0;
      hitTexts.length = 0;
      const stageForPopup = currentStage;
      pendingPopupTimer = window.setTimeout(() => {
        if (currentStage === stageForPopup) {
          popupOpen = true;
          syncStageUI();
        }
      }, 360);
    }

    for (let i = 0; i < 16; i++) {
      spawnSpark(carX - 6, roadY - 8);
    }

    syncStageUI();
  }

  function isPointOnCar(clientX, clientY) {
    if (!canvas || carDestroyed) return false;
    const rect = canvas.getBoundingClientRect();
    const lx = ((clientX - rect.left) / rect.width) * W;
    const ly = ((clientY - rect.top) / rect.height) * H;
    return lx >= carX - 24 && lx <= carX + 82 && ly >= roadY - 38 && ly <= roadY + 12;
  }

  if (canvas) {
    canvas.addEventListener("pointermove", (e) => {
      canvas.style.cursor = isPointOnCar(e.clientX, e.clientY) ? "pointer" : "default";
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (isPointOnCar(e.clientX, e.clientY)) {
        triggerCarDrive();
      }
    });
  }

  [carPrompt, driveBtn, nextCarBtn].forEach((btn) => {
    if (btn) btn.addEventListener("click", triggerCarDrive);
  });

  document.querySelectorAll(".rpg-close-btn").forEach((closeBtn) => {
    closeBtn.addEventListener("click", closeStagePopup);
  });

  document.addEventListener("keydown", (e) => {
    const modalOpen = linksModal && !linksModal.hidden;
    if (modalOpen) {
      if (e.key === "Escape") closeLinksModalWithFly();
      return;
    }
    if (popupOpen && e.key === "Escape") {
      closeStagePopup();
      return;
    }
    if (e.key === "ArrowRight") triggerCarDrive();
  });

  function px(x, y, w, h, color) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawCloud(cx, cy) {
    px(cx, cy, 34, 6, "#8b3dff");
    px(cx + 6, cy - 5, 22, 5, "#b347ff");
    px(cx + 12, cy - 9, 12, 4, "#e066ff");
    px(cx + 2, cy + 4, 30, 3, "#5a24a8");
  }

  function drawCar(cx, cy, boosting) {
    if (carDestroyed) return;

    const shakeX = carShake > 0 ? (frameTick % 2 === 0 ? -2 : 2) : 0;
    const idleBob = frameTick % 28 < 14 ? 0 : -1;
    const boostBob = boosting ? (frameTick % 4 < 2 ? -1 : 0) : idleBob;
    const x = cx + shakeX;
    const y = cy + boostBob + (carHits >= 5 && frameTick % 6 < 3 ? 1 : 0);

    // Exhaust fire (weakens as car takes heavy damage)
    const flameLen = boosting ? 30 + (frameTick % 10) : Math.max(4, 11 - carHits) + (frameTick % 4);
    px(x - flameLen, y - 10, flameLen, 6, "#ef4444");
    px(x - flameLen * 0.72, y - 11, flameLen * 0.72, 7, "#ff6b35");
    px(x - flameLen * 0.45, y - 9, flameLen * 0.45, 4, "#fb923c");
    px(x - 5, y - 9, 5, 3, "#fffbeb");

    // Exhaust & spoiler (bent/missing at high damage)
    px(x - 3, y - 10, 5, 4, "#94a3b8");
    if (carHits < 6) {
      px(x + 1, y - (carHits >= 3 ? 22 : 24), 9, 3, "#ff6b35");
      px(x + 3, y - 21, 3, 5, "#004e8c");
    }

    // Main car body (darkens slightly as damage increases)
    const bodyColor =
      impactFlash > 0
        ? "#5ce1e6"
        : carHits >= 6
          ? "#1e3a5f"
          : carHits >= 3
            ? "#004d8c"
            : "#0063B2";

    px(x + 2, y - 16, 62, 10, bodyColor);
    px(x + 6, y - 18, 52, 3, carHits >= 5 ? "#64748b" : "#38bdf8");
    px(x + 14, y - 25, 26, 8, "#004c8c");
    px(x + 18, y - 23, 18, 5, carHits >= 3 ? "#475569" : "#9CC3D5");

    // Progressive cracks & dents
    if (carHits >= 2) {
      px(x + 24, y - 23, 2, 4, "#080414");
      px(x + 26, y - 21, 3, 1, "#080414");
    }
    if (carHits >= 4) {
      px(x + 42, y - 16, 4, 3, "#080414");
      px(x + 14, y - 14, 6, 2, "#080414");
    }
    if (carHits >= 6) {
      px(x + 48, y - 19, 12, 2, "#ff6b35"); // popped burning hood
      px(x + 30, y - 15, 5, 4, "#ef4444");
    }

    // Trim & flickering headlight
    px(x + 4, y - 12, 58, 2, carHits >= 5 ? "#64748b" : "#9CC3D5");
    if (carHits < 4 || frameTick % 8 < 4) {
      px(x + 62, y - 14, 4, 4, "#e0f2fe");
    }

    // Pixel wheels
    const wheelSpin = Math.floor(wheelPhase) % 2;
    [x + 11, x + 46].forEach((wx, idx) => {
      const wobble = carHits >= 5 && idx === 1 ? 1 : 0;
      px(wx, y - 8 + wobble, 11, 10, "#080414");
      px(wx + 2, y - 6 + wobble, 7, 6, "#475569");
      px(wx + 4 + wheelSpin, y - 4 + wobble, 2, 2, "#9CC3D5");
    });

    // Continuous smoke when damaged
    if (carHits >= 2 && frameTick % Math.max(4, 14 - carHits) === 0) {
      spawnSmoke(x + 48, y - 20, carHits >= 5);
    }
  }

  function drawTechIcon(drop) {
    if (!ctx) return;
    const x = drop.x - 17;
    const y = drop.y - 9;
    const w = 34;
    const h = 17;

    // Soft vertical fall trail for silky smooth motion perception
    ctx.fillStyle = "rgba(92, 225, 230, 0.16)";
    ctx.fillRect(x + 6, y - 10, w - 12, 10);

    // Sub-pixel smooth tech icon card
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = drop.tech.bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(x, y, w, 2);

    ctx.fillStyle = drop.tech.fg;
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(drop.tech.short, drop.x, drop.y);
  }

  function renderFrame(now) {
    if (!ctx) return;
    const timestamp = now || performance.now();
    const dt = lastFrameTime ? Math.min(0.05, (timestamp - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = timestamp;
    frameTick++;

    // Gentle continuous idle cruise + smooth turbo camera scroll
    if (!carDestroyed && !popupOpen) {
      targetScroll += 14 * dt;
    }
    const diff = targetScroll - scrollDistance;
    if (Math.abs(diff) > 0.3) {
      scrollDistance += diff * 0.12;
      wheelPhase += Math.max(0.08, diff * 0.03);
    } else {
      scrollDistance = targetScroll;
    }

    // Smooth car horizontal glide between stages
    const boostOffset = isBoosting ? Math.min(18, boostTimer * 0.5) : 0;
    carX += (targetCarX + boostOffset - carX) * 0.14;

    if (boostTimer > 0) {
      boostTimer--;
      if (boostTimer % 2 === 0 && !carDestroyed) {
        spawnSpark(carX - 4, roadY - 9);
      }
      if (boostTimer === 0) isBoosting = false;
    }

    if (impactFlash > 0) impactFlash--;
    if (carShake > 0) carShake--;

    if (carDestroyed) {
      resetCountdown--;
      if (resetCountdown <= 0) {
        resetSimulation();
      }
    }

    // 1. Night Sky
    px(0, 0, W, 78, "#171033");
    px(0, 78, W, 64, "#21164a");
    px(0, 142, W, 68, "#2b1c5e");

    stars.forEach((s) => {
      const sx = ((s.x - scrollDistance * 0.08) % W + W) % W;
      const bright = Math.sin(frameTick * 0.07 + s.phase) > 0;
      px(sx, s.y, 2, 2, bright ? "#ffffff" : "#7c5cff");
    });

    drawCloud(((64 - scrollDistance * 0.16) % (W + 80) + W + 80) % (W + 80) - 40, 34);
    drawCloud(((330 - scrollDistance * 0.16) % (W + 80) + W + 80) % (W + 80) - 40, 26);

    // 2. Skyline
    const span = 480;
    buildings.forEach((b) => {
      const bx = ((b.x - scrollDistance * 0.48) % span + span) % span - 30;
      const by = roadY - b.h;
      px(bx, by, b.w, b.h, b.color);
      px(bx, by, b.w, 3, "#9d4edd");

      if (b.spire) {
        px(bx + b.w / 2 - 4, by - 14, 8, 14, "#5ce1e6");
        px(bx + b.w / 2 - 1, by - 22, 2, 8, "#ff6b35");
      }

      for (let wy = by + 8; wy < roadY - 12; wy += 9) {
        for (let wx = bx + 5; wx < bx + b.w - 6; wx += 8) {
          if ((wx + wy) % 3 !== 0) px(wx, wy, 4, 5, b.win);
        }
      }

      if (b.shop) {
        px(bx - 2, roadY - 20, b.w + 4, 5, "#5ce1e6");
        px(bx + 6, roadY - 14, 12, 14, "#ff66c4");
      }
    });

    [95, 315].forEach((lx) => {
      const sx = ((lx - scrollDistance * 0.72) % span + span) % span;
      px(sx, roadY - 34, 2, 34, "#ff66c4");
      px(sx - 2, roadY - 36, 8, 3, "#5ce1e6");
      px(sx - 6, roadY - 33, 14, 14, "rgba(92, 225, 230, 0.16)");
    });

    // 3. Checkered Pixel Road
    px(0, roadY, W, 5, "#a855f7");
    px(0, roadY + 5, W, H - roadY - 5, "#26124d");
    const tileOffset = Math.floor(scrollDistance) % 16;
    for (let rx = -tileOffset; rx < W; rx += 16) {
      px(rx, roadY + 10, 8, 4, "#ff6b35");
      px(rx + 8, roadY + 10, 8, 4, "#7c3aed");
      px(rx, roadY + 21, 8, 4, "#5ce1e6");
    }

    // 4. Smoke puffs behind/above car
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const sm = smokePuffs[i];
      sm.x += sm.vx;
      sm.y += sm.vy;
      sm.life--;
      px(sm.x, sm.y, sm.size, sm.size, sm.color);
      if (sm.life <= 0) smokePuffs.splice(i, 1);
    }

    // 5. Car
    drawCar(carX, roadY, isBoosting);

    // 6. Stage 6: Silky-smooth delta-time falling tech stack icons -> gradual destruction -> reset
    if (currentStage === 6 && !carDestroyed) {
      nextTechTimer -= dt;
      if (nextTechTimer <= 0 && carHits < MAX_HITS) {
        spawnTechDrop();
        nextTechTimer = 0.62;
      }

      for (let i = fallingTechs.length - 1; i >= 0; i--) {
        const drop = fallingTechs[i];
        drop.age += dt;
        drop.vy += 26 * dt; // gentle smooth gravity
        drop.y += drop.vy * dt;
        drop.x = drop.startX + Math.sin(drop.swayPhase + drop.age * 2.5) * 7;

        // Check smooth collision with car body
        if (!drop.hit && drop.y >= roadY - 25 && drop.x >= carX && drop.x <= carX + 64) {
          drop.hit = true;
          carHits = Math.min(MAX_HITS, carHits + 1);
          impactFlash = 6;
          carShake = 6;
          updateAttackHUD();

          for (let s = 0; s < 10; s++) {
            spawnSpark(drop.x, roadY - 22, drop.tech.fg);
          }

          hitTexts.push({
            text: `${drop.tech.label}!`,
            x: drop.x,
            y: roadY - 34,
            life: 38,
            color: drop.tech.fg,
          });

          fallingTechs.splice(i, 1);

          if (carHits >= MAX_HITS) {
            explodeCar(carX, roadY);
          }
          continue;
        }

        drawTechIcon(drop);

        if (drop.y > H + 20) {
          fallingTechs.splice(i, 1);
        }
      }
    }

    // 7. Exploding debris pieces
    for (let i = debrisPieces.length - 1; i >= 0; i--) {
      const d = debrisPieces[i];
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.22;
      if (d.y > roadY) {
        d.y = roadY;
        d.vy *= -0.4;
        d.vx *= 0.8;
      }
      px(d.x, d.y, d.w, d.h, d.color);
    }

    // 8. Hit & Explosion Labels
    for (let i = hitTexts.length - 1; i >= 0; i--) {
      const ht = hitTexts[i];
      ht.y -= 0.55;
      ht.life--;
      ctx.fillStyle = ht.color;
      ctx.font = 'bold 7px "Press Start 2P", monospace';
      ctx.textAlign = "center";
      ctx.fillText(ht.text, Math.round(ht.x), Math.round(ht.y));
      if (ht.life <= 0) hitTexts.splice(i, 1);
    }

    // 9. Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life--;
      px(sp.x, sp.y, 3, 3, sp.color);
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    window.requestAnimationFrame(renderFrame);
  }

  syncStageUI();
  window.requestAnimationFrame(renderFrame);
})();
