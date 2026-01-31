
/* Retro Arcade common helpers */
const Arcade = (() => {
  const LS = window.localStorage;

  function $(sel, root=document){ return root.querySelector(sel); }
  function $all(sel, root=document){ return [...root.querySelectorAll(sel)]; }

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  // Simple beep SFX using WebAudio (no external files).
  let audioCtx = null;
  let sfxEnabled = true;

  function loadSfxEnabled(){
    const v = LS.getItem("arcade:sfx");
    if(v === null) return true;
    return v === "1";
  }
  function setSfxEnabled(on){
    sfxEnabled = !!on;
    LS.setItem("arcade:sfx", sfxEnabled ? "1" : "0");
    const el = $("#sfxToggle");
    if(el) el.checked = sfxEnabled;
  }
  function initAudio(){
    if(audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if(!Ctx) return;
    audioCtx = new Ctx();
  }
  function beep({freq=440, dur=0.06, type="square", gain=0.05} = {}){
    if(!sfxEnabled) return;
    initAudio();
    if(!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  // High score helpers (stores either best-max or best-min depending on mode)
  function getScore(key){
    const raw = LS.getItem(key);
    if(!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  function setScore(key, obj){
    LS.setItem(key, JSON.stringify(obj));
  }

  function updateBestMax(key, score, meta={}){
    const current = getScore(key);
    if(!current || score > current.score){
      setScore(key, {score, date: new Date().toISOString(), ...meta});
      return true;
    }
    return false;
  }
  function updateBestMin(key, value, meta={}){
    const current = getScore(key);
    if(!current || value < current.value){
      setScore(key, {value, date: new Date().toISOString(), ...meta});
      return true;
    }
    return false;
  }

  function formatDate(iso){
    if(!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString() + " " + d.toLocaleTimeString().slice(0,5);
  }

  function wireTopbar(){
    sfxEnabled = loadSfxEnabled();
    const t = $("#sfxToggle");
    if(t){
      t.checked = sfxEnabled;
      t.addEventListener("change", () => {
        setSfxEnabled(t.checked);
        beep({freq: t.checked ? 660 : 220, dur: 0.05, gain: 0.04});
      });
    }
    // Unlock audio on first interaction for mobile
    const unlock = () => {
      initAudio();
      if(audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, {once:true});
    window.addEventListener("keydown", unlock, {once:true});
  }

  return {
    $, $all, clamp,
    beep,
    getScore, setScore, updateBestMax, updateBestMin, formatDate,
    wireTopbar
  };
})();
document.addEventListener("DOMContentLoaded", () => Arcade.wireTopbar());
