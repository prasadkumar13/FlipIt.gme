import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// ============================================================================
// 1. SUPABASE CONFIG (Global Live Leaderboard)
// ============================================================================
const SUPABASE_URL = "https://nwlkaxtexnenpuwnyuim.supabase.co";
const SUPABASE_KEY = "sb_publishable_Vv_4aByW3mXBac6l2YdIQg_y6p6Ygf9";

async function fetchLeaderboard() {
  const url = `${SUPABASE_URL}/rest/v1/scores?select=username,moves,time_seconds&order=moves.asc,time_seconds.asc&limit=10`;
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

async function saveScore(username, moves, timeSeconds) {
  const url = `${SUPABASE_URL}/rest/v1/scores`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      username,
      moves,
      time_seconds: timeSeconds,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
}

// ============================================================================
// 2. AXON-STYLE GPU PARTICLE CLOUD + FLUID SPLAT SIMULATION
// ============================================================================
function initAxonBackground() {
  const canvas = document.getElementById("axon-canvas");
  if (!canvas) return null;

  const isMobile = window.innerWidth < 760 || window.matchMedia("(pointer: coarse)").matches;
  const PARTICLE_COUNT = isMobile ? 16384 : 131072;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 5.4);

  const SIM_RES = 128;
  const rtOptions = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
  };
  let fluidA = new THREE.WebGLRenderTarget(SIM_RES, SIM_RES, rtOptions);
  let fluidB = new THREE.WebGLRenderTarget(SIM_RES, SIM_RES, rtOptions);

  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const splatMat = new THREE.ShaderMaterial({
    uniforms: {
      uTarget: { value: null },
      uPoint: { value: new THREE.Vector2(0.5, 0.5) },
      uForce: { value: new THREE.Vector2(0, 0) },
      uRadius: { value: 0.045 },
      uColorMix: { value: 0.0 },
      uEnergy: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTarget;
      uniform vec2 uPoint;
      uniform vec2 uForce;
      uniform float uRadius;
      uniform float uColorMix;
      uniform float uEnergy;

      void main() {
        vec4 base = texture2D(uTarget, vUv);
        vec2 diff = vUv - uPoint;
        float dist2 = dot(diff, diff);
        float splat = exp(-dist2 / max(uRadius * uRadius, 0.0001));

        vec2 vel = base.xy + uForce * splat;
        float whiteE = min(1.5, base.z + splat * uEnergy * (1.0 - uColorMix));
        float lavE   = min(1.5, base.w + splat * uEnergy * uColorMix);

        gl_FragColor = vec4(clamp(vel, -4.0, 4.0), whiteE, lavE);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const advectMat = new THREE.ShaderMaterial({
    uniforms: {
      uSource: { value: null },
      uTexel: { value: new THREE.Vector2(1 / SIM_RES, 1 / SIM_RES) },
      uDt: { value: 0.016 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uSource;
      uniform vec2 uTexel;
      uniform float uDt;

      void main() {
        vec4 cur = texture2D(uSource, vUv);
        vec2 backUv = clamp(vUv - cur.xy * uDt * 0.22, 0.0, 1.0);
        vec4 adv = texture2D(uSource, backUv);

        vec4 n = texture2D(uSource, clamp(backUv + vec2(0.0, uTexel.y), 0.0, 1.0));
        vec4 s = texture2D(uSource, clamp(backUv - vec2(0.0, uTexel.y), 0.0, 1.0));
        vec4 e = texture2D(uSource, clamp(backUv + vec2(uTexel.x, 0.0), 0.0, 1.0));
        vec4 w = texture2D(uSource, clamp(backUv - vec2(uTexel.x, 0.0), 0.0, 1.0));
        vec4 diffused = mix(adv, (n + s + e + w) * 0.25, 0.14);

        diffused.xy *= 0.965;
        diffused.zw *= 0.955;
        gl_FragColor = diffused;
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const simScene = new THREE.Scene();
  const simQuad = new THREE.Mesh(quadGeo, advectMat);
  simScene.add(simQuad);

  function applySplat(uvX, uvY, fx, fy, radius, colorMix, energy) {
    splatMat.uniforms.uTarget.value = fluidA.texture;
    splatMat.uniforms.uPoint.value.set(uvX, uvY);
    splatMat.uniforms.uForce.value.set(fx, fy);
    splatMat.uniforms.uRadius.value = radius;
    splatMat.uniforms.uColorMix.value = colorMix;
    splatMat.uniforms.uEnergy.value = energy;

    simQuad.material = splatMat;
    renderer.setRenderTarget(fluidB);
    renderer.render(simScene, orthoCam);
    renderer.setRenderTarget(null);

    const tmp = fluidA;
    fluidA = fluidB;
    fluidB = tmp;
  }

  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const seeds = new Float32Array(PARTICLE_COUNT * 3);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.45 + Math.pow(Math.random(), 0.72) * 2.45;
    const heightSpread = (Math.random() - 0.5) * 1.45 * (0.4 + 0.6 * (radius / 3.9));

    positions[i3] = Math.cos(angle) * radius * 1.18;
    positions[i3 + 1] = Math.sin(angle) * radius * 0.78 + heightSpread * 0.35;
    positions[i3 + 2] = heightSpread + (Math.random() - 0.5) * 0.9;

    seeds[i3] = Math.random();
    seeds[i3 + 1] = Math.random();
    seeds[i3 + 2] = Math.random() > 0.62 ? 1.0 : 0.0;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));

  const particleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFluid: { value: fluidA.texture },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform sampler2D uFluid;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vLavender;
      varying float vEnergy;

      void main() {
        vec3 pos = position;

        float angle = uTime * (0.04 + aSeed.x * 0.035);
        float c = cos(angle);
        float s = sin(angle);
        pos.xy = mat2(c, -s, s, c) * pos.xy;
        pos.z += sin(uTime * 0.7 + aSeed.y * 6.2831) * 0.14;

        vec4 clip = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        vec2 screenUv = clamp((clip.xy / max(clip.w, 0.001)) * 0.5 + 0.5, 0.0, 1.0);
        vec4 fluid = texture2D(uFluid, screenUv);

        pos.xy += fluid.xy * (0.38 + aSeed.x * 0.35);
        pos.z += (fluid.z + fluid.w) * 0.25 * (aSeed.y - 0.5);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float centerDist = length(pos.xy * vec2(0.85, 1.25));
        float hollowFade = smoothstep(0.95, 1.75, centerDist);

        float energy = clamp(fluid.z + fluid.w, 0.0, 1.5);
        vAlpha = hollowFade * (0.28 + aSeed.y * 0.36 + energy * 0.35);
        vLavender = clamp(aSeed.z + fluid.w * 0.85 - fluid.z * 0.25, 0.0, 1.0);
        vEnergy = energy;

        float baseSize = (isinf(mvPosition.z) ? 1.0 : (5.5 / max(-mvPosition.z, 0.8))) * uPixelRatio;
        gl_PointSize = clamp(baseSize * (0.65 + aSeed.x * 0.65 + energy * 0.45), 1.0, 6.5);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      varying float vLavender;
      varying float vEnergy;

      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        if (r > 0.5) discard;

        float glow = smoothstep(0.5, 0.05, r);
        vec3 whiteCol = vec3(0.95, 0.96, 1.0);
        vec3 lavCol = vec3(0.667, 0.533, 1.0);
        vec3 col = mix(whiteCol, lavCol, vLavender);
        col += vec3(0.15, 0.1, 0.25) * vEnergy;

        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(particleGeo, particleMat);
  scene.add(points);

  let lastPointer = null;
  function handlePointerMove(clientX, clientY) {
    const uvX = clientX / window.innerWidth;
    const uvY = 1.0 - clientY / window.innerHeight;
    if (lastPointer) {
      const dx = (uvX - lastPointer.x) * 28.0;
      const dy = (uvY - lastPointer.y) * 28.0;
      if (Math.abs(dx) + Math.abs(dy) > 0.001) {
        applySplat(uvX, uvY, dx, dy, 0.05, 0.45, 0.55);
      }
    }
    lastPointer = { x: uvX, y: uvY };
  }

  window.addEventListener("mousemove", (e) => handlePointerMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches[0]) handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    particleMat.uniforms.uPixelRatio.value = pr;
  });

  let rafId = null;
  let lastTime = performance.now();
  let simTime = 0;

  function animate(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    simTime += dt;

    advectMat.uniforms.uSource.value = fluidA.texture;
    advectMat.uniforms.uDt.value = dt;
    simQuad.material = advectMat;
    renderer.setRenderTarget(fluidB);
    renderer.render(simScene, orthoCam);
    renderer.setRenderTarget(null);

    const tmp = fluidA;
    fluidA = fluidB;
    fluidB = tmp;

    particleMat.uniforms.uTime.value = simTime;
    particleMat.uniforms.uFluid.value = fluidA.texture;
    renderer.render(scene, camera);

    rafId = requestAnimationFrame(animate);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && rafId === null) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  });

  rafId = requestAnimationFrame(animate);

  return {
    splatAtPanel(isLavender = false) {
      const panel = document.getElementById("game-panel");
      let uvX = 0.5;
      let uvY = 0.5;
      if (panel) {
        const rect = panel.getBoundingClientRect();
        uvX = (rect.left + rect.width * 0.5) / window.innerWidth;
        uvY = 1.0 - (rect.top + rect.height * 0.5) / window.innerHeight;
      }
      const angle = Math.random() * Math.PI * 2;
      applySplat(
        uvX,
        uvY,
        Math.cos(angle) * 1.6,
        Math.sin(angle) * 1.6,
        0.08,
        isLavender ? 0.92 : 0.12,
        0.75
      );
    },
    celebrateBurst() {
      const panel = document.getElementById("game-panel");
      let uvX = 0.5;
      let uvY = 0.5;
      if (panel) {
        const rect = panel.getBoundingClientRect();
        uvX = (rect.left + rect.width * 0.5) / window.innerWidth;
        uvY = 1.0 - (rect.top + rect.height * 0.5) / window.innerHeight;
      }
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        applySplat(
          uvX + Math.cos(angle) * 0.04,
          uvY + Math.sin(angle) * 0.04,
          Math.cos(angle) * 3.2,
          Math.sin(angle) * 3.2,
          0.11,
          i % 2 === 0 ? 0.9 : 0.1,
          1.3
        );
      }
    },
  };
}

// ============================================================================
// 3. FLIPIT.GME — 7 PROGRESSIVE LEVELS (3x3 TO 9x9) + LIVE LEADERBOARD
// ============================================================================
const EMOJI_POOL = [
  "🦊", "🐼", "🦁", "🐸", "🦋", "🐙", "🦄", "🐝",
  "🐢", "🐬", "🍓", "🍉", "🍒", "🍍", "🥑", "🥨",
  "🧁", "🍿", "🌮", "🍣", "⚽", "🏀", "🎯", "🎮",
  "🎸", "🎨", "🎭", "🎬", "🚀", "🛸", "🌈", "⚡",
  "❄️", "🔥", "🌊", "💎", "🔮", "🪐", "🧭", "👑",
];

const TOTAL_LEVELS = 7; // Level 1 = 3x3 ... Level 7 = 9x9

const board = document.getElementById("game-board");
const levelSelectEl = document.getElementById("level-select");
const levelDisplayEl = document.getElementById("level-display");
const movesCountEl = document.getElementById("moves-count");
const timerDisplayEl = document.getElementById("timer-display");
const restartBtn = document.getElementById("restart-btn");
const winBanner = document.getElementById("win-banner");
const winMessage = document.getElementById("win-message");
const saveStatusEl = document.getElementById("save-status");
const nextLevelBtn = document.getElementById("next-level-btn");
const playAgainBtn = document.getElementById("play-again-btn");

const namePrompt = document.getElementById("name-prompt");
const usernameInput = document.getElementById("username-input");
const startGameBtn = document.getElementById("start-game-btn");
const nameError = document.getElementById("name-error");
const playerNameDisplay = document.getElementById("player-name-display");
const changeNameBtn = document.getElementById("change-name-btn");
const leaderboardList = document.getElementById("leaderboard-list");
const refreshScoresBtn = document.getElementById("refresh-scores-btn");

const axonSim = initAxonBackground();

let playerName = localStorage.getItem("flipit_username") || "";
let currentLevel = 1;
let totalRunMoves = 0;
let totalRunSeconds = 0;

let firstCard = null;
let secondCard = null;
let isLocked = false;
let levelMoves = 0;
let matchedPairs = 0;
let requiredPairs = 4;
let levelSeconds = 0;
let timerId = null;
let timerStarted = false;

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getGridSize(level) {
  return level + 2; // Level 1 -> 3, Level 2 -> 4, ..., Level 7 -> 9
}

function applyGridSizing(gridSize) {
  board.style.setProperty("--grid-cols", String(gridSize));
  const gap = gridSize >= 8 ? "0.28rem" : gridSize >= 6 ? "0.38rem" : "0.55rem";
  const emojiSize =
    gridSize >= 9
      ? "clamp(0.95rem, 3.2vw, 1.25rem)"
      : gridSize >= 7
      ? "clamp(1.1rem, 3.8vw, 1.45rem)"
      : gridSize >= 5
      ? "clamp(1.35rem, 4.5vw, 1.85rem)"
      : "clamp(1.65rem, 6vw, 2.3rem)";
  const backSize = gridSize >= 8 ? "0.9rem" : gridSize >= 6 ? "1.05rem" : "1.35rem";

  board.style.setProperty("--grid-gap", gap);
  board.style.setProperty("--card-emoji-size", emojiSize);
  board.style.setProperty("--card-back-size", backSize);
}

function startTimer() {
  if (timerStarted) return;
  timerStarted = true;
  timerId = setInterval(() => {
    levelSeconds++;
    timerDisplayEl.textContent = `${totalRunSeconds + levelSeconds}s`;
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function createCardElement(emoji, index) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.dataset.emoji = emoji;
  card.dataset.index = String(index);
  card.setAttribute("aria-label", "Hidden card");

  card.innerHTML = `
    <span class="card-inner">
      <span class="card-face card-back">?</span>
      <span class="card-face card-front">${emoji}</span>
    </span>
  `;

  card.addEventListener("click", () => handleCardClick(card));
  return card;
}

function createBonusCenterTile(index) {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.className = "card bonus-tile";
  tile.dataset.index = String(index);
  tile.disabled = true;
  tile.setAttribute("aria-label", "AXON center core");
  tile.innerHTML = `
    <span class="card-inner">
      <span class="card-face card-back">✦</span>
      <span class="card-face card-front">✦</span>
    </span>
  `;
  return tile;
}

async function renderLeaderboard() {
  leaderboardList.innerHTML = '<li class="leaderboard-empty">Loading scores...</li>';
  try {
    const rows = await fetchLeaderboard();
    leaderboardList.innerHTML = "";
    if (!rows.length) {
      leaderboardList.innerHTML = '<li class="leaderboard-empty">No scores yet. Complete all 7 levels!</li>';
      return;
    }

    rows.forEach((row, idx) => {
      const li = document.createElement("li");
      li.className = "leaderboard-item";

      const rank = document.createElement("span");
      rank.className = "lb-rank";
      rank.textContent = `#${idx + 1}`;

      const user = document.createElement("span");
      user.className = "lb-user";
      user.textContent = row.username;

      const mv = document.createElement("span");
      mv.className = "lb-moves";
      mv.textContent = `${row.moves}m`;

      const tm = document.createElement("span");
      tm.className = "lb-time";
      tm.textContent = `${row.time_seconds}s`;

      li.append(rank, user, mv, tm);
      leaderboardList.appendChild(li);
    });
  } catch (err) {
    leaderboardList.innerHTML = "";
    const li = document.createElement("li");
    li.className = "leaderboard-empty";
    li.textContent = `Could not load leaderboard (${err.message})`;
    leaderboardList.appendChild(li);
  }
}

async function handleLevelWin() {
  stopTimer();
  totalRunMoves += levelMoves;
  totalRunSeconds += levelSeconds;
  axonSim?.celebrateBurst();

  if (currentLevel < TOTAL_LEVELS) {
    const gridSize = getGridSize(currentLevel);
    winMessage.textContent = `Level ${currentLevel} (${gridSize}×${gridSize}) cleared in ${levelMoves} moves & ${levelSeconds}s!`;
    saveStatusEl.textContent = `Run total: ${totalRunMoves} moves · ${totalRunSeconds}s`;
    nextLevelBtn.classList.remove("hidden");
    playAgainBtn.textContent = "Restart Run";
    winBanner.classList.remove("hidden");
    return;
  }

  // Level 7 completed — save full 7-level run to global leaderboard
  nextLevelBtn.classList.add("hidden");
  playAgainBtn.textContent = "Play Again";
  winMessage.textContent = `${playerName} conquered all 7 levels in ${totalRunMoves} moves & ${totalRunSeconds}s!`;
  saveStatusEl.textContent = "Saving 7-level run to global leaderboard...";
  winBanner.classList.remove("hidden");

  try {
    await saveScore(playerName, totalRunMoves, totalRunSeconds);
    saveStatusEl.textContent = "Score saved live!";
    await renderLeaderboard();
  } catch (err) {
    saveStatusEl.textContent = `Could not save score: ${err.message}`;
  }
}

function handleCardClick(card) {
  if (isLocked) return;
  if (card === firstCard) return;
  if (card.classList.contains("matched") || card.classList.contains("bonus-tile")) return;

  startTimer();
  card.classList.add("flipped");
  card.setAttribute("aria-label", card.dataset.emoji);
  axonSim?.splatAtPanel(false);

  if (!firstCard) {
    firstCard = card;
    return;
  }

  secondCard = card;
  levelMoves++;
  movesCountEl.textContent = String(totalRunMoves + levelMoves);

  if (firstCard.dataset.emoji === secondCard.dataset.emoji) {
    firstCard.classList.add("matched");
    secondCard.classList.add("matched");
    firstCard.disabled = true;
    secondCard.disabled = true;
    matchedPairs++;
    resetTurn();
    axonSim?.splatAtPanel(false);

    if (matchedPairs === requiredPairs) {
      handleLevelWin();
    }
  } else {
    isLocked = true;
    axonSim?.splatAtPanel(true);
    setTimeout(() => {
      firstCard.classList.remove("flipped");
      secondCard.classList.remove("flipped");
      firstCard.setAttribute("aria-label", "Hidden card");
      secondCard.setAttribute("aria-label", "Hidden card");
      resetTurn();
    }, 800);
  }
}

function resetTurn() {
  firstCard = null;
  secondCard = null;
  isLocked = false;
}

function loadLevel(level) {
  stopTimer();
  resetTurn();
  currentLevel = level;
  levelMoves = 0;
  matchedPairs = 0;
  levelSeconds = 0;
  timerStarted = false;

  const gridSize = getGridSize(level);
  const totalCells = gridSize * gridSize;
  const hasCenterBonus = totalCells % 2 === 1;
  requiredPairs = Math.floor(totalCells / 2);

  levelDisplayEl.textContent = `${level}/${TOTAL_LEVELS} (${gridSize}×${gridSize})`;
  if (levelSelectEl) {
    levelSelectEl.value = String(level);
  }
  movesCountEl.textContent = String(totalRunMoves);
  timerDisplayEl.textContent = `${totalRunSeconds}s`;
  winBanner.classList.add("hidden");
  nextLevelBtn.classList.add("hidden");
  saveStatusEl.textContent = "";

  applyGridSizing(gridSize);

  // Pick a fresh random subset of emojis for this level
  const levelEmojis = shuffle(EMOJI_POOL).slice(0, requiredPairs);
  const deck = shuffle([...levelEmojis, ...levelEmojis]);

  board.innerHTML = "";
  const centerIndex = Math.floor(totalCells / 2);
  let deckIdx = 0;

  for (let i = 0; i < totalCells; i++) {
    if (hasCenterBonus && i === centerIndex) {
      board.appendChild(createBonusCenterTile(i));
    } else {
      board.appendChild(createCardElement(deck[deckIdx++], i));
    }
  }
}

function startNewRun() {
  totalRunMoves = 0;
  totalRunSeconds = 0;
  loadLevel(1);
}

function showNamePrompt() {
  stopTimer();
  namePrompt.classList.remove("hidden");
  board.classList.add("hidden");
  winBanner.classList.add("hidden");
  usernameInput.value = playerName;
  usernameInput.focus();
}

function submitUsername() {
  const cleaned = usernameInput.value.trim();
  if (!cleaned) {
    nameError.textContent = "Please enter a username (1–24 characters).";
    nameError.classList.remove("hidden");
    return;
  }
  nameError.classList.add("hidden");
  playerName = cleaned;
  localStorage.setItem("flipit_username", playerName);
  playerNameDisplay.textContent = playerName;
  namePrompt.classList.add("hidden");
  board.classList.remove("hidden");
  startNewRun();
}

startGameBtn.addEventListener("click", submitUsername);
usernameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitUsername();
});
changeNameBtn.addEventListener("click", showNamePrompt);
restartBtn.addEventListener("click", () => {
  if (!playerName) {
    showNamePrompt();
    return;
  }
  startNewRun();
});
nextLevelBtn.addEventListener("click", () => {
  if (currentLevel < TOTAL_LEVELS) {
    loadLevel(currentLevel + 1);
  }
});
levelSelectEl?.addEventListener("change", () => {
  if (!playerName) {
    showNamePrompt();
    return;
  }
  totalRunMoves = 0;
  totalRunSeconds = 0;
  loadLevel(Number(levelSelectEl.value));
});
playAgainBtn.addEventListener("click", startNewRun);
refreshScoresBtn.addEventListener("click", renderLeaderboard);

if (playerName) {
  playerNameDisplay.textContent = playerName;
  namePrompt.classList.add("hidden");
  board.classList.remove("hidden");
  startNewRun();
} else {
  showNamePrompt();
}

renderLeaderboard();
