import {
  defaultXAnimalConfig,
  keycapAnimals,
  keycapAnimalsByKey,
  xAccentColorOptions,
  xBaseColorOptions,
  xBaseTypeOptions,
  xFaceOptions,
  xMotionOptions,
} from "./animals.js";
import { createSoundLab } from "./audio.js";

const STORAGE = {
  stats: "keycap-animals:stats:v1",
  date: "keycap-animals:date:v1",
  xConfig: "keycap-animals:x-config:v1",
  sound: "keycap-animals:sound:v1",
};

const ALPHA_KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const FIXED_KEYS = keycapAnimals.map((animal) => animal.key);
const xBaseColors = Object.fromEntries(xBaseColorOptions.map((item) => [item.value, item]));
const xAccentColors = Object.fromEntries(xAccentColorOptions.map((item) => [item.value, item]));
const editableSelector = "input, textarea, select, button, [contenteditable='true']";

const elements = {
  todayLabel: document.querySelector("#todayLabel"),
  totalCount: document.querySelector("#totalCount"),
  lastKey: document.querySelector("#lastKey"),
  soundMode: document.querySelector("#soundMode"),
  volume: document.querySelector("#volume"),
  muteSound: document.querySelector("#muteSound"),
  resetToday: document.querySelector("#resetToday"),
  resetAll: document.querySelector("#resetAll"),
  animalGrid: document.querySelector("#animalGrid"),
  topList: document.querySelector("#topList"),
  detailTitle: document.querySelector("#detailTitle"),
  detailAnimal: document.querySelector("#detailAnimal"),
  detailToday: document.querySelector("#detailToday"),
  detailTotal: document.querySelector("#detailTotal"),
  detailState: document.querySelector("#detailState"),
  detailMotion: document.querySelector("#detailMotion"),
  xPreview: document.querySelector("#xPreview"),
  xForm: document.querySelector("#xForm"),
  xName: document.querySelector("#xName"),
  xBaseType: document.querySelector("#xBaseType"),
  xBaseColor: document.querySelector("#xBaseColor"),
  xAccentColor: document.querySelector("#xAccentColor"),
  xFace: document.querySelector("#xFace"),
  xMotion: document.querySelector("#xMotion"),
  resetX: document.querySelector("#resetX"),
};

const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const createEmptyStats = () =>
  Object.fromEntries(
    ALPHA_KEYS.map((key) => [
      key,
      {
        key,
        todayCount: 0,
        totalCount: 0,
        topCount: 0,
        lastPressedAt: undefined,
        unlockedBadges: [],
      },
    ]),
  );

const normalizeStats = (storedStats = {}) => {
  const stats = createEmptyStats();

  for (const key of ALPHA_KEYS) {
    if (!storedStats[key]) continue;
    stats[key] = {
      ...stats[key],
      ...storedStats[key],
      key,
      todayCount: Number(storedStats[key].todayCount) || 0,
      totalCount: Number(storedStats[key].totalCount) || 0,
      topCount: Number(storedStats[key].topCount) || 0,
      unlockedBadges: Array.isArray(storedStats[key].unlockedBadges)
        ? storedStats[key].unlockedBadges
        : [],
    };
  }

  return stats;
};

const nowIso = () => new Date().toISOString();

const currentDate = localDateKey();
const storedDate = localStorage.getItem(STORAGE.date);
const state = {
  date: currentDate,
  stats: normalizeStats(readJson(STORAGE.stats, {})),
  xConfig: {
    ...defaultXAnimalConfig,
    ...readJson(STORAGE.xConfig, {}),
  },
  selectedKey: "A",
  lastKey: "",
  pressedUntil: new Map(),
};

if (!state.xConfig.createdAt) {
  state.xConfig.createdAt = nowIso();
  state.xConfig.updatedAt = state.xConfig.createdAt;
}

if (storedDate !== currentDate) {
  Object.values(state.stats).forEach((item) => {
    item.todayCount = 0;
  });
  localStorage.setItem(STORAGE.date, currentDate);
  writeJson(STORAGE.stats, state.stats);
}

const soundSettings = {
  mode: "animal",
  volume: 0.38,
  muted: false,
  ...readJson(STORAGE.sound, {}),
};
const soundLab = createSoundLab(soundSettings);

const saveStats = () => {
  localStorage.setItem(STORAGE.date, state.date);
  writeJson(STORAGE.stats, state.stats);
};

const saveXConfig = () => {
  state.xConfig.updatedAt = nowIso();
  writeJson(STORAGE.xConfig, state.xConfig);
};

const saveSound = () => {
  writeJson(STORAGE.sound, {
    mode: elements.soundMode.value,
    volume: Number(elements.volume.value) / 100,
    muted: elements.muteSound.checked,
  });
};

const createOptionNodes = (select, options) => {
  select.replaceChildren(
    ...options.map((option) => {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = `${option.labelEn} / ${option.labelJa}`;
      return node;
    }),
  );
};

const xDefinition = () => {
  const base = xBaseColors[state.xConfig.baseColor] ?? xBaseColorOptions[0];
  const accent = xAccentColors[state.xConfig.accentColor] ?? xAccentColorOptions[0];
  const baseType = state.xConfig.baseType;

  return {
    key: "X",
    animal: state.xConfig.name.trim() || "X Buddy",
    labelJa: "カスタム",
    labelEn: state.xConfig.name.trim() || "X Buddy",
    role: "ユーザー専用の相棒枠",
    palette: {
      base: base.color,
      sub: base.value === "night" || base.value === "slate" ? "#F7F6EF" : "#FFFFFF",
      accent: accent.color,
      text: base.text,
    },
    traits: [baseType, state.xConfig.face, state.xConfig.motion],
    motions: {
      idle: `${state.xConfig.motion}で待機`,
      pressed: "あなたのXが軽く弾む",
      active: `${state.xConfig.face}の表情で反応`,
      top: "相棒のアクセントが光る",
      sleepy: "そっと休む",
    },
    visualType: baseType,
  };
};

const getVisibleDefinitions = () => [...keycapAnimals, xDefinition()];

const getDisplayStats = (key) => state.stats[key] ?? createEmptyStats()[key];

const getTopEntries = () =>
  getVisibleDefinitions()
    .map((definition) => ({ definition, stats: getDisplayStats(definition.key) }))
    .sort((a, b) => b.stats.todayCount - a.stats.todayCount || a.definition.key.localeCompare(b.definition.key));

const getStateName = (definition, topKeys) => {
  const stats = getDisplayStats(definition.key);
  const recent = state.pressedUntil.get(definition.key) > performance.now();

  if (recent) return "pressed";
  if (topKeys[0] === definition.key && stats.todayCount > 0) return "top";
  if (topKeys.includes(definition.key) && stats.todayCount > 0) return "active";
  if (stats.todayCount === 0) return "sleepy";
  return "idle";
};

const applyPalette = (element, definition) => {
  element.style.setProperty("--animal-base", definition.palette.base);
  element.style.setProperty("--animal-sub", definition.palette.sub);
  element.style.setProperty("--animal-accent", definition.palette.accent);
  element.style.setProperty("--animal-text", definition.palette.text);
};

const animalParts = (definition, compact = false) => {
  const type = definition.visualType;
  const faceClass = definition.key === "X" ? ` face-${state.xConfig.face}` : "";
  const letter = compact ? "" : `<span class="letter">${definition.key}</span>`;
  const commonFace = `
    ${letter}
    <span class="face${faceClass}">
      <span class="eye left"></span>
      <span class="eye right"></span>
      <span class="mouth"></span>
    </span>
  `;

  let features = "";

  if (type === "ears" || type === "fluffy") {
    features += `<span class="ears"><span class="part"></span><span class="part"></span></span>`;
  }
  if (type === "round" || type === "penguin") {
    features += `<span class="round-ears"><span class="part"></span><span class="part"></span></span>`;
  }
  if (type === "horn") {
    features += `<span class="horn part"></span><span class="round-ears"><span class="part"></span><span class="part"></span></span>`;
  }
  if (type === "trunk") {
    features += `<span class="round-ears"><span class="part"></span><span class="part"></span></span><span class="trunk part"></span>`;
  }
  if (type === "tail" || type === "fox") {
    features += `<span class="ears"><span class="part"></span><span class="part"></span></span><span class="tail part"></span>`;
  }
  if (type === "spikes") {
    features += `<span class="spikes"></span>`;
  }
  if (type === "penguin" || type === "wing") {
    features += `<span class="wings"><span class="part"></span><span class="part"></span></span><span class="belly"></span>`;
  }
  if (type === "peek") {
    features += `<span class="belly"></span>`;
  }
  if (type === "coil") {
    features += `<span class="coil"></span><span class="tongue part"></span>`;
  }

  return `
    <div class="animal-figure">
      ${features}
      <span class="keycap-body"></span>
      ${commonFace}
    </div>
  `;
};

const createAnimalCard = (definition, options = {}) => {
  const stats = getDisplayStats(definition.key);
  const topKeys = options.topKeys ?? [];
  const stateName = getStateName(definition, topKeys);
  const card = document.createElement("button");
  card.type = "button";
  card.className = [
    "animal-card",
    `is-${stateName}`,
    definition.key === "X" ? `motion-${state.xConfig.motion}` : "",
    topKeys.includes(definition.key) && stats.todayCount > 0 ? "is-top" : "",
    state.selectedKey === definition.key ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");
  card.dataset.key = definition.key;
  card.setAttribute("aria-label", `${definition.key} ${definition.labelEn}`);
  applyPalette(card, definition);
  card.innerHTML = `
    <span class="animal-meta">
      <span class="key-badge">${definition.key}</span>
      <span class="count-badge">${stats.todayCount} today</span>
    </span>
    <span class="animal-name">
      <strong>${definition.labelEn}</strong>
      <span>${definition.labelJa}</span>
    </span>
    ${animalParts(definition)}
    <span class="sparkle">✦</span>
  `;
  card.addEventListener("click", () => {
    state.selectedKey = definition.key;
    render();
  });

  return card;
};

const renderTopList = (topEntries) => {
  const nonZero = topEntries.filter((entry) => entry.stats.todayCount > 0).slice(0, 5);
  const visible = nonZero.length > 0 ? nonZero : topEntries.slice(0, 5);

  elements.topList.replaceChildren(
    ...visible.map(({ definition, stats }, index) => {
      const item = document.createElement("li");
      item.className = "top-item";
      item.innerHTML = `
        <span class="rank">${index + 1}</span>
        <span class="top-name">
          <strong>${definition.key} / ${definition.labelEn}</strong>
          <span>${definition.role}</span>
        </span>
        <span class="top-count">${stats.todayCount}</span>
      `;
      return item;
    }),
  );
};

const renderDetail = (topKeys) => {
  const definition =
    state.selectedKey === "X" ? xDefinition() : keycapAnimalsByKey[state.selectedKey] ?? keycapAnimals[0];
  const stats = getDisplayStats(definition.key);
  const stateName = getStateName(definition, topKeys);
  const detailBox = document.createElement("div");
  detailBox.className = [
    "detail-animal",
    `is-${stateName}`,
    definition.key === "X" ? `motion-${state.xConfig.motion}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  applyPalette(detailBox, definition);
  detailBox.innerHTML = animalParts(definition);

  elements.detailTitle.textContent = `${definition.key} / ${definition.labelEn}`;
  elements.detailAnimal.replaceChildren(detailBox);
  elements.detailToday.textContent = stats.todayCount;
  elements.detailTotal.textContent = stats.totalCount;
  elements.detailState.textContent = stateName;
  elements.detailMotion.textContent = definition.motions[stateName] ?? definition.motions.idle;
};

const renderXPreview = (topKeys) => {
  const preview = createAnimalCard(xDefinition(), { topKeys });
  elements.xPreview.replaceChildren(preview);
};

const render = () => {
  const topEntries = getTopEntries();
  const topKeys = topEntries.slice(0, 5).map((entry) => entry.definition.key);
  const totalToday = ALPHA_KEYS.reduce((sum, key) => sum + getDisplayStats(key).todayCount, 0);
  const totalAll = ALPHA_KEYS.reduce((sum, key) => sum + getDisplayStats(key).totalCount, 0);

  elements.todayLabel.textContent = state.date;
  elements.totalCount.textContent = `${totalToday} today / ${totalAll} all`;
  elements.lastKey.textContent = state.lastKey ? `Last ${state.lastKey}` : "Ready";
  elements.animalGrid.replaceChildren(
    ...keycapAnimals.map((definition) => createAnimalCard(definition, { topKeys })),
  );
  renderTopList(topEntries);
  renderDetail(topKeys);
  renderXPreview(topKeys);
};

const registerPress = (key) => {
  const stats = getDisplayStats(key);
  const wasTop = getTopEntries()[0]?.definition.key === key;
  const timestamp = nowIso();

  stats.todayCount += 1;
  stats.totalCount += 1;
  stats.lastPressedAt = timestamp;
  if (!wasTop && getTopEntries()[0]?.definition.key === key) {
    stats.topCount += 1;
  }

  state.stats[key] = stats;
  state.lastKey = key;
  state.selectedKey = FIXED_KEYS.includes(key) || key === "X" ? key : state.selectedKey;
  state.pressedUntil.set(key, performance.now() + 300);
  saveStats();
  soundLab.playKey(key);
  render();
  window.setTimeout(render, 320);
};

const handleKeydown = (event) => {
  if (event.repeat && event.key.length === 1) {
    return;
  }

  if (event.target?.closest?.(editableSelector)) {
    return;
  }

  const key = event.key.toUpperCase();
  if (!ALPHA_KEYS.includes(key)) return;

  registerPress(key);
};

const resetToday = () => {
  Object.values(state.stats).forEach((item) => {
    item.todayCount = 0;
  });
  state.lastKey = "";
  saveStats();
  render();
};

const resetAll = () => {
  state.stats = createEmptyStats();
  state.lastKey = "";
  saveStats();
  render();
};

const syncXForm = () => {
  elements.xName.value = state.xConfig.name;
  elements.xBaseType.value = state.xConfig.baseType;
  elements.xBaseColor.value = state.xConfig.baseColor;
  elements.xAccentColor.value = state.xConfig.accentColor;
  elements.xFace.value = state.xConfig.face;
  elements.xMotion.value = state.xConfig.motion;
};

const readXForm = () => {
  state.xConfig = {
    ...state.xConfig,
    name: elements.xName.value.trim() || "X Buddy",
    baseType: elements.xBaseType.value,
    baseColor: elements.xBaseColor.value,
    accentColor: elements.xAccentColor.value,
    face: elements.xFace.value,
    motion: elements.xMotion.value,
  };
};

const initialize = () => {
  createOptionNodes(elements.xBaseType, xBaseTypeOptions);
  createOptionNodes(elements.xBaseColor, xBaseColorOptions);
  createOptionNodes(elements.xAccentColor, xAccentColorOptions);
  createOptionNodes(elements.xFace, xFaceOptions);
  createOptionNodes(elements.xMotion, xMotionOptions);

  elements.soundMode.value = soundSettings.mode;
  elements.volume.value = Math.round(Number(soundSettings.volume) * 100);
  elements.muteSound.checked = Boolean(soundSettings.muted);
  soundLab.setMode(elements.soundMode.value);
  soundLab.setVolume(Number(elements.volume.value) / 100);
  soundLab.setMuted(elements.muteSound.checked);

  syncXForm();
  render();

  document.addEventListener("keydown", handleKeydown);
  elements.soundMode.addEventListener("change", () => {
    soundLab.setMode(elements.soundMode.value);
    saveSound();
  });
  elements.volume.addEventListener("input", () => {
    soundLab.setVolume(Number(elements.volume.value) / 100);
    saveSound();
  });
  elements.muteSound.addEventListener("change", () => {
    soundLab.setMuted(elements.muteSound.checked);
    saveSound();
  });
  elements.resetToday.addEventListener("click", resetToday);
  elements.resetAll.addEventListener("click", resetAll);
  elements.xForm.addEventListener("submit", (event) => {
    event.preventDefault();
    readXForm();
    saveXConfig();
    state.selectedKey = "X";
    render();
  });
  elements.xForm.addEventListener("input", () => {
    readXForm();
    render();
  });
  elements.xForm.addEventListener("change", () => {
    readXForm();
    render();
  });
  elements.resetX.addEventListener("click", () => {
    const createdAt = state.xConfig.createdAt || nowIso();
    state.xConfig = { ...defaultXAnimalConfig, createdAt, updatedAt: nowIso() };
    syncXForm();
    saveXConfig();
    render();
  });
};

initialize();
