// Lore Book (public viewer)
// Pages are authored via /admin into content/lore/pages.json

const state = {
  pages: [],
  idx: 0,
  mobileSide: 0,
  turnSfx: new Audio("assets/sfx/page-turn-8bit.mp3"),
};

const elLeft = document.querySelector(".lore-left");
const elRight = document.querySelector(".lore-right");
const elPg = document.querySelector(".lore-pg");
const btnPrev = document.querySelector(".lore-prev");
const btnNext = document.querySelector(".lore-next");
const latestBtn = document.getElementById("latestEntryBtn");

const modal = document.getElementById("loreModal");
const modalBody = document.getElementById("loreModalBody");

function isMobile(){
  return window.matchMedia("(max-width: 768px)").matches;
}

function safeText(t){
  return (t ?? "").toString();
}

function cleanSrc(src){
  return safeText(src).replace(/^\/+/, "");
}

/* ===========================
   🔥 LINKIFY FUNCTION
=========================== */
function linkify(text){
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  return safeText(text).replace(urlPattern, function(url){
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });
}

function normalizePages(raw){
  const arr = Array.isArray(raw?.pages) ? raw.pages : [];
  arr.sort((a,b)=> (Number(a.pg||0) - Number(b.pg||0)));
  return arr.map((p,i)=> ({
    pg: Number(p.pg || (i+1)),
    blocks: Array.isArray(p.blocks) ? p.blocks : []
  }));
}

function ensurePageExists(targetIdx){
  while(state.pages.length <= targetIdx){
    const pg = state.pages.length + 1;
    state.pages.push({ pg, blocks: [] });
  }
}

function render(){

  ensurePageExists(state.idx);
  const page = state.pages[state.idx];
  const blocks = page.blocks || [];

  elLeft.innerHTML = "";
  elRight.innerHTML = "";

  if(isMobile()){

    const sideToShow = state.mobileSide === 0 ? "left" : "right";

    const filtered = blocks.filter(b =>
      sideToShow === "left"
        ? b.side !== "right"
        : b.side === "right"
    );

    for(const b of filtered){
      elLeft.appendChild(renderBlock(b));
    }

    elRight.style.display = "none";
    elLeft.style.display = "block";

  } else {

    for(const b of blocks){
      const side = (b.side === "right") ? elRight : elLeft;
      side.appendChild(renderBlock(b));
    }

    elRight.style.display = "block";
    elLeft.style.display = "block";
  }

  if(page.pg === 1 && (!isMobile() || state.mobileSide === 0) && window.mountCommunityLive){
    const title = elLeft.querySelector(".lore-text");
    if(title){ title.style.whiteSpace = "normal"; title.style.textAlign = "center"; }
    window.mountCommunityLive(elLeft);
  }

  if(!elLeft.children.length){
    elLeft.appendChild(placeholder());
  }

  elPg.textContent = "PG " + page.pg;
}

function placeholder(){
  const d = document.createElement("div");
  d.className = "lore-block lore-placeholder";
  d.textContent = "";
  return d;
}

function renderBlock(b){

  const wrap = document.createElement("div");
  wrap.className = "lore-block";

  const text = safeText(b.text);

  // 🔥 FIX: support both src AND media_file
  const src = cleanSrc(b.src || b.media_file || "");

  const caption = safeText(b.caption);

  if(text){
    const p = document.createElement("div");
    p.className = text.trim().length > 180 ? "lore-text lore-prose" : "lore-text";
    p.innerHTML = linkify(text);
    wrap.appendChild(p);
  }

  if(src){

    const ext = src.split(".").pop().toLowerCase();

    if(["jpg","jpeg","png","webp","gif","svg"].includes(ext)){
      const img = document.createElement("img");
      img.className = "lore-thumb";
      img.loading = "lazy";
      img.src = src;
      img.alt = caption || "Image";

      img.addEventListener("click", ()=> 
        openMedia({kind:"image", src: img.src, caption})
      );

      wrap.appendChild(img);
    }

    else if(["mp4","webm","mov"].includes(ext)){
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lore-video-tile pixel-btn";
      btn.textContent = "PLAY";

      btn.addEventListener("click", ()=> 
        openMedia({kind:"video", src, caption})
      );

      wrap.appendChild(btn);
    }

    else if(["mp3","wav","ogg"].includes(ext)){
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = src;
      audio.className = "lore-audio";
      wrap.appendChild(audio);
    }
  }

  if(caption){
    const c = document.createElement("div");
    c.className = "lore-caption";
    c.textContent = caption;
    wrap.appendChild(c);
  }

  return wrap;
}

function openMedia(m){
  modalBody.innerHTML = "";
  modal.setAttribute("aria-hidden","false");
  modal.classList.add("open");

  if(m.kind === "image"){
    const img = document.createElement("img");
    img.src = m.src;
    img.className = "lore-modal-media";
    img.alt = safeText(m.caption || "Image");
    modalBody.appendChild(img);
  } else {
    const vid = document.createElement("video");
    vid.src = m.src;
    vid.className = "lore-modal-media";
    vid.controls = true;
    vid.autoplay = true;
    vid.playsInline = true;
    vid.addEventListener("ended", ()=> closeModal());
    modalBody.appendChild(vid);
  }

  if(m.caption){
    const cap = document.createElement("div");
    cap.className = "lore-modal-caption";
    cap.textContent = safeText(m.caption);
    modalBody.appendChild(cap);
  }
}

function closeModal(){
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden","true");
  const v = modalBody.querySelector("video");
  if(v){ try{ v.pause(); }catch(e){} }
  modalBody.innerHTML = "";
}

function playTurn(){
  try{
    state.turnSfx.currentTime = 0;
    state.turnSfx.play();
  }catch(e){}
}

function prev(){
  if(isMobile()){
    if(state.mobileSide === 1){
      state.mobileSide = 0;
    } else if(state.idx > 0){
      state.idx -= 1;
      state.mobileSide = 1;
    }
  } else {
    if(state.idx > 0){
      state.idx -= 1;
    }
  }
  playTurn();
  render();
}

function next(){
  if(isMobile()){
    if(state.mobileSide === 0){
      state.mobileSide = 1;
    } else {
      state.idx += 1;
      state.mobileSide = 0;
    }
  } else {
    state.idx += 1;
  }

  ensurePageExists(state.idx);
  playTurn();
  render();
}

btnPrev?.addEventListener("click", prev);
btnNext?.addEventListener("click", next);

latestBtn?.addEventListener("click", () => {
  latestBtn.classList.add("lore-flash");
  setTimeout(() => {
    latestBtn.classList.remove("lore-flash");
  }, 400);

  if(state.pages.length > 0){
    state.idx = state.pages.length - 1;
    state.mobileSide = 0;
    playTurn();
    render();
  }
});

async function boot(){
  try{
    const res = await fetch("content/lore/pages.json", {cache:"no-store"});
    const raw = await res.json();
    state.pages = normalizePages(raw);
  }catch(err){
    state.pages = [{pg:1, blocks:[]}];
    console.warn("Lore pages.json not found or invalid", err);
  }
  state.idx = 0;
  state.mobileSide = 0;
  render();
}

boot();
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

/* Rebuild the spread only when the layout changes, keeping an open message draft. */

window.matchMedia("(max-width: 768px)").addEventListener("change", (event) => {

  if (!state.pages.length) return;

  const community = elLeft.querySelector(".community-scroll");

  if (community) community.remove();

  if (event.matches) state.mobileSide = 0;

  render();

  const replacement = elLeft.querySelector(".community-scroll");

  if (community && replacement) replacement.replaceWith(community);

});
