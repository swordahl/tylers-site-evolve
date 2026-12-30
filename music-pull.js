(() => {
  const gem = document.getElementById("eyeGem");
  const panel = document.getElementById("pullPanel");
  const pull = document.getElementById("pullSong");
  const close = document.getElementById("closePull");
  const status = document.getElementById("pullStatus");
  let file = null;
  let flight = null;
  function dismissFile() { if (flight) flight.cancel(); flight = null; if (file) file.remove(); file = null; }
  function setPanel(open) { panel.hidden = !open; gem.setAttribute("aria-expanded", String(open)); }
  gem.addEventListener("click", () => { if (!panel.hidden) { dismissFile(); status.textContent = ""; setPanel(false); } else setPanel(true); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { dismissFile(); status.textContent = ""; setPanel(false); gem.focus(); } });
  close.addEventListener("click", () => { dismissFile(); status.textContent = ""; setPanel(false); gem.focus(); });
  pull.addEventListener("click", () => {
    if (!TRACKS.length) { status.textContent = "Songs are still loading."; return; }
    dismissFile();
    const song = TRACKS[Math.floor(Math.random() * TRACKS.length)];
    file = document.createElement("button");
    file.type = "button"; file.className = "song-file"; file.innerHTML = pull.innerHTML;
    file.setAttribute("aria-label", "Play the random song");
    document.body.appendChild(file);
    status.textContent = "Click the flying file to play";
    const origin = gem.getBoundingClientRect();
    const maxX = Math.max(16, innerWidth - 74), maxY = Math.max(16, innerHeight - 84);
    const bound = (v, max) => Math.min(max, Math.max(16, v));
    const sx = bound(origin.left, maxX), sy = bound(origin.top, maxY);
    const x1 = bound(innerWidth * .62, maxX), y1 = bound(innerHeight * .24, maxY);
    const x2 = bound(innerWidth * .80, maxX), y2 = bound(innerHeight * .55, maxY);
    const x3 = bound(innerWidth * .55, maxX), y3 = bound(innerHeight * .66, maxY);
    const frame = (x, y, angle = 0, scale = 1) => ({ transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})` });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      file.style.transform = `translate(${x1}px, ${y1}px)`;
    } else {
      const intro = file.animate([frame(sx, sy, 0, .2), frame(x1, y1, -8)], { duration: 950, easing: "ease-out", fill: "forwards" });
      intro.onfinish = () => {
        if (!file || !file.isConnected) return;
        flight = file.animate([frame(x1, y1, -8), frame(x2, y2, 10), frame(x3, y3, -6), frame(x1, y1, -8)], { duration: 8000, iterations: Infinity, easing: "ease-in-out" });
        if (document.activeElement === file) flight.pause();
      };
      file.addEventListener("focus", () => { if (flight) flight.pause(); });
      file.addEventListener("blur", () => { if (flight) flight.play(); });
    }
    file.addEventListener("click", () => { dismissFile(); status.textContent = ""; setPanel(false); playTrack(song); });
  });
})();
