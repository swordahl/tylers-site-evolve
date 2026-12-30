// ====== DARK RAINBOW COLOR ENGINE ======
function darkRainbow(h, s=0.88, l=0.39) {
  return `hsl(${h},${s*100}%,${l*100}%)`;
}

// ====== SPARKLE INTRO FADE-IN ======
const sparkleOverlay = document.getElementById('sparkle-overlay');
function sparkleIntro() {
  const ctx = document.createElement('canvas');
  ctx.width = window.innerWidth;
  ctx.height = window.innerHeight;
  ctx.style.width = "100vw";
  ctx.style.height = "100vh";
  ctx.style.position = "absolute";
  ctx.style.left = "0"; ctx.style.top = "0";
  ctx.style.pointerEvents = "none";
  ctx.style.zIndex = "1000000";
  sparkleOverlay.appendChild(ctx);
  const c = ctx.getContext('2d');
  let tick=0;
  function sparkleStep() {
    c.clearRect(0,0,ctx.width,ctx.height);
    for(let i=0; i<110; i++) {
      let t = (tick+i*19)*0.015, x = ctx.width*(Math.sin(t+i)*.53+.51), y = ctx.height*(Math.cos(t+i*0.7)*.37+.51);
      let size = 2+Math.abs(Math.sin(t*2.5+i)*13);
      let a = 0.25+Math.abs(Math.sin(t+i)*0.38);
      c.save();
      c.globalAlpha = a*(1-Math.max(0,(tick-120)/64));
      c.beginPath();
      let h = (tick*2 + i*13)%360;
      c.arc(x, y, size, 0, Math.PI*2);
      c.fillStyle = darkRainbow(h,0.67,0.49);
      c.shadowColor = darkRainbow(h,0.64,0.62);
      c.shadowBlur = 16;
      c.fill(); c.restore();
    }
    tick++;
    if(tick < 190) requestAnimationFrame(sparkleStep);
    else {
      sparkleOverlay.style.opacity = 0;
      setTimeout(()=>sparkleOverlay.remove(), 1700);
    }
  }
  sparkleStep();
}
window.addEventListener('DOMContentLoaded', sparkleIntro);

// ====== BIG CURSOR WITH TRAIL ======
const bigCursor = document.getElementById('big-cursor');
const cursorTrail = document.getElementById('cursor-trail');
let trailParticles = [], cursorHue = 0;
document.body.addEventListener('mousemove', e => {
  bigCursor.style.left = (e.clientX - 35) + 'px';
  bigCursor.style.top = (e.clientY - 35) + 'px';
  bigCursor.style.opacity = "1";
  // Trail particles
  for(let i=0;i<2;i++){
    trailParticles.push({
      x: e.clientX-10+Math.random()*15,
      y: e.clientY-10+Math.random()*15,
      size: 12+Math.random()*10,
      alpha: 0.64,
      hue: (cursorHue+Math.random()*65)%360
    });
  }
});
setInterval(() => { bigCursor.style.opacity = "1"; }, 1000);
function animateTrail() {
  cursorHue = (cursorHue+2)%360;
  cursorTrail.innerHTML = '';
  trailParticles = trailParticles.filter(p => p.alpha > 0.07);
  for(let p of trailParticles) {
    let d = document.createElement('div');
    d.style.position = "fixed";
    d.style.left = (p.x-p.size/2)+"px";
    d.style.top = (p.y-p.size/2)+"px";
    d.style.width = d.style.height = p.size+"px";
    d.style.borderRadius = "50%";
    d.style.background = darkRainbow(p.hue,0.87,0.28+0.09*Math.random());
    d.style.boxShadow = `0 0 18px ${darkRainbow(p.hue,0.85,0.5)}, 0 0 44px ${darkRainbow((p.hue+50)%360,0.97,0.51)}`;
    d.style.opacity = p.alpha;
    d.style.pointerEvents = "none";
    cursorTrail.appendChild(d);
    p.size *= 0.98; p.alpha *= 0.85;
    p.y += 0.8*(Math.random()-0.5);
    p.x += 0.8*(Math.random()-0.5);
    p.hue = (p.hue+1.1)%360;
  }
  requestAnimationFrame(animateTrail);
}
animateTrail();
document.body.addEventListener('mouseleave', () => { bigCursor.style.opacity = "0"; });

// ====== DARK RAINBOW RUNES IN ALL ZONES ======
function rainbowRunes(anim, className, count, r) {
  anim.innerHTML = '';
  for(let i=0; i<count; i++) {
    let el = document.createElement('div');
    el.className = className;
    el.textContent = ['ᚠ','ᛉ','ᛟ','ᚨ','ᛗ','ᚺ','ᛃ'][i % 7];
    let angle = (i/count) * Math.PI * 2;
    el.style.left = `${50 + r*Math.cos(angle)}%`;
    el.style.top  = `${50 + r*Math.sin(angle)}%`;
    el.style.animationDelay = `${i*0.38}s`;
    anim.appendChild(el);
    let hue = (i*54)%360;
    setInterval(()=>{el.style.color=darkRainbow((hue+Date.now()/18)%360,0.89,0.36+0.17*Math.sin(Date.now()/700+i));},60);
  }
}
rainbowRunes(document.getElementById('rune-anim'), 'rune', 7, 38);

// ====== Quest Scroll with typewriter, V prompt ======
let introState = 0;
const runeZone = document.getElementById('rune-zone');
const scrollPopup = document.getElementById('scroll-popup');
const scrollType = document.getElementById('scroll-type');
const pressV = document.getElementById('press-v');
const sfx = document.getElementById('sfx');

runeZone.onclick = () => {
  if(introState !== 0) return;
  introState = 1;
  sfx.src = 'assets/audio/grimoire-click.mp3'; sfx.currentTime = 0; sfx.play();
  scrollPopup.style.opacity = 1;
  scrollPopup.style.pointerEvents = 'auto';
  typewriter(
    `Deep Within<br>The Dungeons Of<br>&nbsp;&nbsp;&nbsp;&nbsp;The Sentia,<br>There waits a shop..`,
    scrollType, 33,
    () => setTimeout(() => {
      scrollPopup.style.opacity = 0;
      scrollPopup.style.pointerEvents = 'none';
      setTimeout(() => {
        scrollType.innerHTML = '';
        pressV.style.opacity = 1;
        introState = 2;
      }, 900);
    }, 6000)
  );
};
function typewriter(text, el, speed, cb) {
  el.innerHTML = ''; let i = 0;
  function write() {
    if(i <= text.length) {
      el.innerHTML = text.slice(0,i).replace(/\n/g,'<br>');
      i++;
      setTimeout(write, speed);
    } else if (cb) cb();
  }
  write();
}

// Green flash
function flashGreen() {
  const gf = document.getElementById('green-flash');
  gf.style.opacity = 1;
  setTimeout(() => { gf.style.opacity = 0; }, 640);
}

// ====== VIDEO/SCENE SEQUENCE LOGIC ======
const cinema = document.getElementById('cinema');
const cinemaText = document.getElementById('cinema-text');
const scenes = [
  {
    video: 'opening-scene.mp4',
    audio: 'opening.mp3',
    text: '(V) to climb the Sentia',
    audioWithVideo: false
  },
  {
    video: 'sword-scene.mp4',
    audio: 'sword-scene.mp3',
    text: '(V) Claim the Sword',
    audioWithVideo: false
  },
  {
    video: 'shop-scene.mp4',
    audio: null,
    text: '(V) Enter the Grim Shop',
    audioWithVideo: true
  }
];
let sceneIdx = 0, canAdvance = false, scenePromptTimeout = null;
function playScene(idx) {
  sceneIdx = idx; canAdvance = false; cinemaText.style.opacity = 0;
  cinema.style.display = "block";
  cinema.src = 'assets/video/' + scenes[idx].video;
  cinema.currentTime = 0;
  cinema.load();
  cinema.muted = !scenes[idx].audioWithVideo;
  cinema.volume = scenes[idx].audioWithVideo ? 1 : 0;
  setTimeout(() => { cinema.play(); }, 400);

  // AUDIO LOGIC FIX FOR OPENING.MP3
  if(idx === 0) {
    // Do NOT touch sfx for opening.mp3—let it keep playing.
  } else if(scenes[idx].audio && !scenes[idx].audioWithVideo) {
    sfx.src = 'assets/audio/' + scenes[idx].audio;
    sfx.currentTime = 0; sfx.play();
  } else {
    sfx.pause(); sfx.currentTime = 0;
  }
  if(scenePromptTimeout) clearTimeout(scenePromptTimeout);
  scenePromptTimeout = setTimeout(() => {
    cinemaText.textContent = scenes[idx].text;
    cinemaText.style.opacity = 1;
    canAdvance = true;
  }, 15000);
}
function stopScene() {
  cinema.pause();
  cinema.style.display = "none";
  cinemaText.style.opacity = 0;
  sfx.pause(); sfx.currentTime = 0;
  if(scenePromptTimeout) clearTimeout(scenePromptTimeout);
  canAdvance = false;
}

// ====== SHOP POPUP + DARK RAINBOW RUNES ======
const shopPopup = document.getElementById('shop-popup');
const shopRunes = document.getElementById('shop-runes');
const shirtImg = document.getElementById('shirt-img');
const phoneInput = document.getElementById('phone-input');
const phoneSubmit = document.getElementById('phone-submit');
const blackout = document.getElementById('blackout');
const awaitScroll = document.getElementById('await-scroll');
let shirtIdx = 0;
function showShopPopup() {
  stopScene();
  shopPopup.style.display = "block";
  rainbowRunes(shopRunes, 'shop-popup-rune', 11, 48);
  shirtImg.src = "assets/images/border1.jpg";
  shirtIdx = 0;
  phoneInput.style.display = "none"; phoneInput.value = "";
  phoneSubmit.style.display = "none";
  phoneSubmit.disabled = false;
  phoneSubmit.textContent = "Submit (P)";
  phoneSubmit.onclick = handlePhone;
}

function toggleShirt() {
  shirtIdx = 1 - shirtIdx;
  shirtImg.src = shirtIdx ? "assets/images/border2.jpg" : "assets/images/border1.jpg";
}

function showPreorder() {
  phoneInput.style.display = "block";
  phoneSubmit.style.display = "inline-block";
  phoneInput.focus();
  phoneSubmit.disabled = false;
  phoneSubmit.textContent = "Submit (P)";
  phoneSubmit.onclick = handlePhone;

  // Add P and Enter key shortcuts for submit
  document.onkeydown = function(ev) {
    if (
      shopPopup.style.display === "block" &&
      phoneInput.style.display === "block" &&
      (
        (ev.key === 'p' || ev.key === 'P') ||
        (ev.key === 'Enter')
      )
    ) {
      handlePhone();
    }
  }
}

function endWithAwait() {
  shopPopup.style.display = "none";
  blackout.style.display = "flex";
  setTimeout(() => { awaitScroll.style.opacity = 1; }, 350);
  document.onkeydown = null; // Remove key shortcut after submitting
}

// --- PHONE SUBMIT HANDLER: SAVE TO FORMSPREE ---
function handlePhone() {
  if(phoneInput.value.trim().length < 7) {
    phoneInput.style.boxShadow = "0 0 22px #f93a5c";
    setTimeout(()=>{phoneInput.style.boxShadow="";},700); return;
  }
  phoneSubmit.disabled = true;
  // Save to Formspree
  fetch('https://formspree.io/f/mrblebde', {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: phoneInput.value })
  });
  endWithAwait();
}

// ====== KEYBOARD CONTROLS & AUDIO CLAP ======
document.addEventListener('keydown', e => {
  // (V) on intro, only after V prompt appears
  if(introState === 2 && (e.key === 'v' || e.key === 'V')) {
    playClap();
    introState = 3; pressV.style.opacity = 0;
    document.getElementById('background').style.transition = 'opacity 0.7s';
    document.getElementById('background').style.opacity = 0;
    document.getElementById('rune-zone').style.opacity = 0;
    setTimeout(() => {
      flashGreen();
      if (sfx.src.indexOf('opening.mp3') === -1 || sfx.paused) {
        sfx.src = 'assets/audio/opening.mp3';
        sfx.currentTime = 0;
        sfx.play();
      }
      setTimeout(() => { playScene(0); }, 5000);
    }, 700);
    return;
  }
  // (V) to advance scenes, ONLY after prompt is visible
  if(document.getElementById('cinema').style.display === "block" && canAdvance && (e.key === 'v' || e.key === 'V')) {
    playClap();
    canAdvance = false; cinemaText.style.opacity = 0;
    if(sceneIdx < 2) {
      stopScene(); setTimeout(()=>{ playScene(sceneIdx+1); }, 700);
    } else {
      stopScene(); setTimeout(showShopPopup, 600);
    }
    return;
  }
  // Shop Popup: V toggles shirt, P shows preorder (but not while preorder input is open)
  if(shopPopup.style.display === "block" && phoneInput.style.display !== "block") {
    if(e.key === 'v' || e.key === 'V') { playClap(); toggleShirt(); return; }
    if(e.key === 'p' || e.key === 'P') { playClap(); showPreorder(); return; }
  }
});

function playClap() {
  let clap = new Audio('assets/audio/rotmg_clap.mp3');
  clap.volume = 1;
  clap.currentTime = 0;
  clap.play();
}

// ====== MOBILE/TAP SUPPORT ======
function mobileTriggerV() {
  // Advance from (V) prompt on intro
  if (introState === 2) {
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'v'}));
    return;
  }
  // Advance scene when prompt is visible
  if (document.getElementById('cinema').style.display === "block" && canAdvance) {
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'v'}));
    return;
  }
  // Shop popup: toggle shirt
  if (shopPopup.style.display === "block" && phoneInput.style.display !== "block") {
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'v'}));
    return;
  }
}

// Touch/tap on the whole screen triggers V logic if not on an input/button/textarea
window.addEventListener('touchend', function(e) {
  if (
    e.target.tagName !== "INPUT" &&
    e.target.tagName !== "BUTTON" &&
    e.target.tagName !== "TEXTAREA"
  ) {
    mobileTriggerV();
  }
});
// Mouse click for mobile screens as backup
window.addEventListener('click', function(e) {
  if(window.innerWidth <= 900) {
    if (
      e.target.tagName !== "INPUT" &&
      e.target.tagName !== "BUTTON" &&
      e.target.tagName !== "TEXTAREA"
    ) {
      mobileTriggerV();
    }
  }
});

// On page load, ensure submit handler is set:
if (phoneSubmit) {
  phoneSubmit.disabled = false;
  phoneSubmit.style.display = "inline-block";
  phoneSubmit.textContent = "Submit (P)";
  phoneSubmit.onclick = handlePhone;
}
