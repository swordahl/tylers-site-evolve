
const player = document.getElementById("player");
const trackList = document.getElementById("trackList");
const trackSearch = document.getElementById("trackSearch");
const yearSelect = document.getElementById("yearSelect");
const trackTitle = document.getElementById("trackTitle");
const activeGem = document.getElementById("activeGem");
const playPause = document.getElementById("playPause");
const seekBar = document.getElementById("seekBar");
const currentTime = document.getElementById("currentTime");
const duration = document.getElementById("duration");
const playbackStatus = document.getElementById("playbackStatus");
const trackCount = document.getElementById("trackCount");

let TRACKS = [];
let visibleTracks = [];
let activeTrack = null;

// ========================================
// MUSIC LIBRARY
// ========================================

async function loadTracks() {
  try {
    const response = await fetch(
      "/assets/playlist.m3u",
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Playlist unavailable");
    }

    const text = await response.text();

    TRACKS = parseM3U(text);

    populateYears();
    renderTracks();

  } catch (error) {
    trackList.textContent = "Music library unavailable.";
    console.error(error);
  }
}

function parseM3U(text) {
  const lines = text.split(/\r?\n/);
  const tracks = [];
  const seen = new Set();

  let metadataTitle = "";
  let metadataDuration = null;

  for (const raw of lines) {
    const line = raw.trim();

    if (line.startsWith("#EXTINF:")) {
      const match = line.match(/^#EXTINF:([^,]*),(.*)$/);

      if (match) {
        metadataDuration = Number(match[1]);
        metadataTitle = match[2].trim();
      }

      continue;
    }

    if (!line || line.startsWith("#")) continue;

    const filename = line
      .replace(/\\/g, "/")
      .split("/")
      .pop();

    if (!filename || !/\.(mp3|wav|ogg|m4a)$/i.test(filename)) {
      continue;
    }

    if (seen.has(filename)) {
      metadataTitle = "";
      metadataDuration = null;
      continue;
    }

    seen.add(filename);

    const title = metadataTitle ||
      filename.replace(/\.(mp3|wav|ogg|m4a)$/i, "");

    const yearMatch = filename.match(
      /(?:^|[\s_\-([])((?:19|20)\d{2})(?=$|[\s_\-)\].])/
    );

    tracks.push({
      id: filename,
      title: title,
      file: "/assets/tracks/" + encodeURIComponent(filename),
      year: yearMatch ? yearMatch[1] : "unknown",
      duration: metadataDuration > 0
        ? metadataDuration
        : null
    });

    metadataTitle = "";
    metadataDuration = null;
  }

  return tracks;
}

// ========================================
// UNIQUE IRIDESCENT GEMS
// ========================================

function hashString(value) {
  let hash = 0;

  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(31, hash) + value.charCodeAt(i);
    hash |= 0;
  }

  return hash >>> 0;
}

let gemCounter = 0;

function createGem(track) {
  const hash = hashString(track.id);
  const hue = hash % 360;
  const shape = hash % 6;
  const uid = "gem" + (++gemCounter);

  const shapes = [
    "50,2 58,35 95,50 58,59 50,98 42,59 5,50 42,35",
    "48,2 76,24 96,18 78,50 89,68 57,76 27,98 34,62 5,43 29,30",
    "50,3 86,25 97,54 70,88 35,98 4,58 17,23",
    "50,0 57,35 84,12 68,42 100,50 67,59 86,88 57,69 50,100 41,67 12,88 32,58 0,50 34,40 12,12 42,34",
    "50,1 83,32 92,56 50,99 8,56 17,32",
    "29,5 76,16 98,45 67,92 19,81 2,43"
  ];

  const points = shapes[shape];

  const vertices = points.split(" ").map(point =>
    point.split(",").map(Number)
  );

  const facets = vertices.map((point, i) => {
    const next = vertices[(i + 1) % vertices.length];

    return `
      <polygon
        points="${point.join(",")} ${next.join(",")} 50,50"
        fill="hsl(${(hue + i * 37) % 360}, 85%, ${35 + (i % 4) * 15}%)"
        fill-opacity="${0.35 + (i % 3) * 0.2}"
        stroke="rgba(220,240,255,.55)"
        stroke-width=".65"
      />
    `;
  }).join("");

  return `
    <svg
      class="track-gem"
      viewBox="-10 -10 120 120"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="${uid}"
          x1="0%" y1="0%"
          x2="100%" y2="100%"
        >
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="18%" stop-color="hsl(${hue},100%,70%)"/>
          <stop offset="35%" stop-color="#7eeeff"/>
          <stop offset="50%" stop-color="#e4baff"/>
          <stop offset="65%" stop-color="#fff0ae"/>
          <stop offset="82%" stop-color="hsl(${hue},90%,35%)"/>
          <stop offset="100%" stop-color="#e8ffff"/>
        </linearGradient>

        <radialGradient id="${uid}shine">
          <stop offset="0%" stop-color="white" stop-opacity=".95"/>
          <stop offset="100%" stop-color="white" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <polygon
        points="${points}"
        fill="url(#${uid})"
        fill-opacity=".65"
        stroke="url(#${uid})"
        stroke-width="2"
      />

      ${facets}

      <circle
        cx="50" cy="50" r="19"
        fill="url(#${uid}shine)"
      />

      <path
        d="M50 34 L52 48 L66 50 L52 52 L50 66 L48 52 L34 50 L48 48 Z"
        fill="white"
        opacity=".85"
      />
    </svg>
  `;
}

// ========================================
// YEAR SELECTOR
// ========================================

function populateYears() {
  const years = [...new Set(
    TRACKS.map(track => track.year)
  )].sort((a, b) => {
    if (a === "unknown") return 1;
    if (b === "unknown") return -1;
    return Number(b) - Number(a);
  });

  yearSelect.innerHTML = "";

  yearSelect.add(new Option("ALL", "all"));

  years.forEach(year => {
    yearSelect.add(new Option(
      year === "unknown" ? "UNKNOWN" : year,
      year
    ));
  });
}

function changeYear(direction) {
  const count = yearSelect.options.length;

  if (!count) return;

  yearSelect.selectedIndex =
    (yearSelect.selectedIndex + direction + count) % count;

  renderTracks();
}

document.getElementById("prevYear")
  .addEventListener("click", () => changeYear(-1));

document.getElementById("nextYear")
  .addEventListener("click", () => changeYear(1));

yearSelect.addEventListener("change", renderTracks);

// ========================================
// SEARCH AND TRACK BULLETIN
// ========================================

trackSearch.addEventListener("input", renderTracks);

function renderTracks() {
  const query = trackSearch.value.toLowerCase().trim();
  const selectedYear = yearSelect.value;

  visibleTracks = TRACKS.filter(track => {
    const matchesSearch =
      track.title.toLowerCase().includes(query);

    const matchesYear =
      selectedYear === "all" ||
      track.year === selectedYear;

    return matchesSearch && matchesYear;
  });

  trackList.replaceChildren();

  if (!visibleTracks.length) {
    const empty = document.createElement("div");

    empty.className = "empty-state";
    empty.textContent = "No tracks found.";

    trackList.appendChild(empty);
  }

  visibleTracks.forEach((track, index) => {
    const row = document.createElement("button");

    row.className = "track-row";
    row.type = "button";
    row.dataset.trackId = track.id;

    if (activeTrack?.id === track.id) {
      row.classList.add("active");
    }

    const gem = document.createElement("span");
    gem.innerHTML = createGem(track);

    const number = document.createElement("span");
    number.className = "track-number";
    number.textContent = String(index + 1).padStart(2, "0");

    const title = document.createElement("span");
    title.className = "track-name";
    title.textContent = track.title;

    const time = document.createElement("span");
    time.className = "track-duration";
    time.textContent = track.duration
      ? formatTime(track.duration)
      : "—";

    row.append(gem, number, title, time);

    row.addEventListener("click", () => {
      if (activeTrack?.id === track.id) {
        togglePlayback();
      } else {
        playTrack(track);
      }
    });

    trackList.appendChild(row);
  });

  trackCount.textContent =
    `${visibleTracks.length} TRACKS`;
}

// ========================================
// PLAYBACK
// ========================================

async function playTrack(track) {
  if (!track) return;

  activeTrack = track;

  player.pause();
  player.src = track.file;

  trackTitle.textContent = track.title;
  activeGem.innerHTML = createGem(track);

  seekBar.value = 0;
  currentTime.textContent = "0:00";
  duration.textContent = "0:00";

  renderTracks();

  try {
    initializeVisualizer();

    if (audioContext?.state === "suspended") {
      await audioContext.resume();
    }

    await player.play();

  } catch (error) {
    playbackStatus.textContent = "PLAYBACK ERROR";
    console.error(error);
  }
}

async function togglePlayback() {
  if (!activeTrack) {
    playTrack(visibleTracks[0]);
    return;
  }

  if (player.paused) {
    try {
      if (audioContext?.state === "suspended") {
        await audioContext.resume();
      }

      await player.play();

    } catch (error) {
      playbackStatus.textContent = "PLAYBACK ERROR";
    }

  } else {
    player.pause();
  }
}

function skipTrack(direction) {
  if (!visibleTracks.length) return;

  const index = visibleTracks.findIndex(
    track => track.id === activeTrack?.id
  );

  const nextIndex = index < 0
    ? (direction > 0 ? 0 : visibleTracks.length - 1)
    : (index + direction + visibleTracks.length)
      % visibleTracks.length;

  playTrack(visibleTracks[nextIndex]);
}

playPause.addEventListener("click", togglePlayback);

document.getElementById("prevTrack")
  .addEventListener("click", () => skipTrack(-1));

document.getElementById("nextTrack")
  .addEventListener("click", () => skipTrack(1));

player.addEventListener("play", () => {
  playPause.textContent = "Ⅱ";
  playbackStatus.textContent = "再生中 ▶";
});

player.addEventListener("pause", () => {
  playPause.textContent = "▶";
  playbackStatus.textContent = "一時停止";
});

player.addEventListener("ended", () => {
  skipTrack(1);
});

player.addEventListener("error", () => {
  playbackStatus.textContent = "PLAYBACK ERROR";
});

// ========================================
// PLAYBACK PROGRESS
// ========================================

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);

  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

player.addEventListener("loadedmetadata", () => {
  duration.textContent = formatTime(player.duration);

  if (activeTrack && Number.isFinite(player.duration)) {
    activeTrack.duration = player.duration;
    renderTracks();
  }
});

player.addEventListener("timeupdate", () => {
  currentTime.textContent = formatTime(player.currentTime);

  if (Number.isFinite(player.duration) && player.duration > 0) {
    seekBar.value =
      (player.currentTime / player.duration) * 100;
  }
});

seekBar.addEventListener("input", () => {
  if (Number.isFinite(player.duration)) {
    player.currentTime =
      (Number(seekBar.value) / 100) * player.duration;
  }
});

// ========================================
// IRIDESCENT AUDIO VISUALIZER
// ========================================

let audioContext = null;
let analyser = null;
let frequencyData = null;

const canvas = document.getElementById("visualizer");
const ctx = canvas.getContext("2d");

function initializeVisualizer() {
  if (audioContext) return;

  const AudioContext =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) return;

  audioContext = new AudioContext();

  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;

  const source = audioContext.createMediaElementSource(player);

  source.connect(analyser);
  analyser.connect(audioContext.destination);

  frequencyData = new Uint8Array(
    analyser.frequencyBinCount
  );

  drawVisualizer();
}

function drawVisualizer() {
  requestAnimationFrame(drawVisualizer);

  if (!analyser) return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (!width || !height) return;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  analyser.getByteFrequencyData(frequencyData);

  ctx.clearRect(0, 0, width, height);

  const bars = 48;
  const barWidth = width / bars;

  for (let i = 0; i < bars; i++) {
    const value = frequencyData[i] / 255;
    const barHeight = Math.max(1, value * height);

    const gradient = ctx.createLinearGradient(
      0, height - barHeight, 0, height
    );

    gradient.addColorStop(0, "#f4eaff");
    gradient.addColorStop(0.25, "#81dcff");
    gradient.addColorStop(0.5, "#bc8fff");
    gradient.addColorStop(0.75, "#e9bb86");
    gradient.addColorStop(1, "#292139");

    ctx.fillStyle = gradient;

    ctx.fillRect(
      i * barWidth,
      height - barHeight,
      Math.max(1, barWidth - 3),
      barHeight
    );
  }
}

// ========================================
// START
// ========================================

loadTracks();

// ========================================
// CRYSTAL GRAPHICS & MATCHING TEXTURES
// ========================================

const CRYSTAL_PATH = "/assets/crystal-assets/";

function getCrystalNumber(track) {
  return String(
    (hashString(track.id) % 10) + 1
  ).padStart(2, "0");
}

function createGem(track) {
  const number = getCrystalNumber(track);

  return `
    <img
      class="track-gem"
      src="${CRYSTAL_PATH}gems/gem-${number}.png"
      alt=""
      draggable="false"
    />
  `;
}

function applyCrystalTextures() {
  document.querySelectorAll(".track-row").forEach(row => {
    const track = TRACKS.find(
      t => t.id === row.dataset.trackId
    );

    if (!track) return;

    const number = getCrystalNumber(track);

    row.style.setProperty(
      "--track-crystal",
      `url("${CRYSTAL_PATH}textures/crystal-${number}.webp")`
    );
  });

  if (activeTrack) {
    const number = getCrystalNumber(activeTrack);

    document.body.style.setProperty(
      "--active-crystal",
      `url("${CRYSTAL_PATH}textures/crystal-${number}.webp")`
    );
  }
}

const crystalObserver = new MutationObserver(
  applyCrystalTextures
);

crystalObserver.observe(trackList, {
  childList: true
});
