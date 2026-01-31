
(() => {
  const {$, $all, beep, updateBestMin, getScore, formatDate} = Arcade;

  const diffSel = $("#diffSel");
  const newBtn = $("#newBtn");
  const flagModeBtn = $("#flagModeBtn");

  const gridEl = $("#grid");
  const minesEl = $("#mines");
  const flagsEl = $("#flags");
  const timeEl = $("#time");
  const bestLine = $("#bestLine");

  const settings = {
    easy:   {w:16, h:16, ratio:0.15},
    medium: {w:32, h:32, ratio:0.18},
    hard:   {w:64, h:64, ratio:0.20},
  };

  let W=16, H=16, M=40;
  let mines = new Set();
  let revealed = new Set();
  let flagged = new Set();
  let counts = [];
  let started = false;
  let startTs = null;
  let timerId = null;
  let gameOver = false;
  let flagMode = false;

  function key(){ return `score:mines:${diffSel.value}`; }

  function loadBest(){
    const s = getScore(key());
    if(!s){ bestLine.textContent = "—"; return; }
    const mm = Math.floor(s.value/60);
    const ss = String(s.value%60).padStart(2,"0");
    bestLine.textContent = `${mm}:${ss} • ${formatDate(s.date)}`;
  }

  function formatTime(sec){
    const m = Math.floor(sec/60);
    const s = String(sec%60).padStart(2,"0");
    return `${m}:${s}`;
  }

  function tick(){
    if(!started || gameOver) return;
    const sec = Math.floor((performance.now() - startTs)/1000);
    timeEl.textContent = formatTime(sec);
  }

  function startTimer(){
    if(started) return;
    started = true;
    startTs = performance.now();
    timerId = setInterval(tick, 250);
  }
  function stopTimer(){
    if(timerId) clearInterval(timerId);
    timerId = null;
  }

  function idx(x,y){ return y*W + x; }
  function inb(x,y){ return x>=0 && y>=0 && x<W && y<H; }

  function neighbors(x,y){
    const out = [];
    for(let dy=-1;dy<=1;dy++){
      for(let dx=-1;dx<=1;dx++){
        if(dx===0 && dy===0) continue;
        const nx=x+dx, ny=y+dy;
        if(inb(nx,ny)) out.push([nx,ny]);
      }
    }
    return out;
  }

  function gen(){
    const s = settings[diffSel.value];
    W = s.w; H = s.h;
    M = Math.floor(W*H*s.ratio);
    minesEl.textContent = String(M);
    flagsEl.textContent = "0";
    timeEl.textContent = "0:00";

    mines = new Set();
    revealed = new Set();
    flagged = new Set();
    counts = Array(W*H).fill(0);

    started = false;
    startTs = null;
    stopTimer();
    gameOver = false;

    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = `repeat(${W}, 22px)`;

    // Pre-create cells
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        const cell = document.createElement("div");
        cell.className = "ms-cell";
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.oncontextmenu = (e) => { e.preventDefault(); toggleFlag(x,y); };

        // long-press to flag
        let lp = null;
        cell.addEventListener("pointerdown", (e) => {
          if(gameOver) return;
          cell.setPointerCapture(e.pointerId);
          lp = setTimeout(() => {
            toggleFlag(x,y);
            lp = null;
          }, 420);
        });
        cell.addEventListener("pointerup", () => {
          if(lp){ clearTimeout(lp); lp=null; }
        });
        cell.addEventListener("pointercancel", () => {
          if(lp){ clearTimeout(lp); lp=null; }
        });

        cell.addEventListener("click", () => {
          if(gameOver) return;
          if(flagMode) { toggleFlag(x,y); return; }
          reveal(x,y);
        });

        gridEl.appendChild(cell);
      }
    }

    loadBest();
  }

  function placeMines(excludeX, excludeY){
    // Place mines after first click so first click is safe, also keep its neighbors safe.
    const safe = new Set();
    safe.add(idx(excludeX, excludeY));
    neighbors(excludeX, excludeY).forEach(([nx,ny]) => safe.add(idx(nx,ny)));

    while(mines.size < M){
      const x = Math.floor(Math.random()*W);
      const y = Math.floor(Math.random()*H);
      const id = idx(x,y);
      if(safe.has(id)) continue;
      mines.add(id);
    }

    // compute counts
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        const id = idx(x,y);
        if(mines.has(id)){ counts[id] = -1; continue; }
        let c=0;
        for(const [nx,ny] of neighbors(x,y)){
          if(mines.has(idx(nx,ny))) c++;
        }
        counts[id] = c;
      }
    }
  }

  function cellEl(x,y){
    return gridEl.children[idx(x,y)];
  }

  function toggleFlag(x,y){
    if(gameOver) return;
    const id = idx(x,y);
    if(revealed.has(id)) return;
    startTimer();
    if(flagged.has(id)){
      flagged.delete(id);
      cellEl(x,y).classList.remove("flagged");
      cellEl(x,y).textContent = "";
      beep({freq:260, dur:0.02, gain:0.03});
    } else {
      flagged.add(id);
      cellEl(x,y).classList.add("flagged");
      cellEl(x,y).textContent = "⚑";
      beep({freq:520, dur:0.02, gain:0.03});
    }
    flagsEl.textContent = String(flagged.size);
  }

  function reveal(x,y){
    const id = idx(x,y);
    if(flagged.has(id) || revealed.has(id)) return;

    if(!started){
      placeMines(x,y);
      startTimer();
    }

    if(mines.has(id)){
      boom(x,y);
      return;
    }

    floodReveal(x,y);
    checkWin();
  }

  function floodReveal(x,y){
    const stack = [[x,y]];
    while(stack.length){
      const [cx,cy] = stack.pop();
      const id = idx(cx,cy);
      if(revealed.has(id) || flagged.has(id)) continue;
      revealed.add(id);

      const el = cellEl(cx,cy);
      el.classList.add("revealed");
      const c = counts[id];
      if(c > 0){
        el.textContent = String(c);
      } else {
        el.textContent = "";
        // expand
        for(const [nx,ny] of neighbors(cx,cy)){
          const nid = idx(nx,ny);
          if(!revealed.has(nid) && !mines.has(nid)) stack.push([nx,ny]);
        }
      }
    }
    beep({freq:360, dur:0.02, gain:0.02});
  }

  function boom(x,y){
    gameOver = true;
    stopTimer();
    // reveal all mines
    mines.forEach((id) => {
      const cx = id % W;
      const cy = Math.floor(id / W);
      const el = cellEl(cx,cy);
      el.classList.add("mine");
      el.textContent = "✹";
    });
    cellEl(x,y).textContent = "💥";
    beep({freq:140, dur:0.14, gain:0.06});
    alert("Boom! You hit a mine.");
  }

  function checkWin(){
    const safeTotal = W*H - M;
    if(revealed.size >= safeTotal){
      gameOver = true;
      stopTimer();
      const total = Math.floor((performance.now() - startTs)/1000);
      const improved = updateBestMin(key(), total);
      loadBest();
      beep({freq:880, dur:0.08, gain:0.05});
      setTimeout(()=>beep({freq:660, dur:0.08, gain:0.04}), 100);
      alert(`You win!\nTime: ${formatTime(total)}${improved ? "\n\nNEW BEST!" : ""}`);
    }
  }

  function toggleFlagMode(){
    flagMode = !flagMode;
    flagModeBtn.textContent = `FLAG MODE: ${flagMode ? "ON" : "OFF"}`;
    beep({freq: flagMode ? 660 : 220, dur:0.05, gain:0.04});
  }

  newBtn.addEventListener("click", gen);
  diffSel.addEventListener("change", gen);
  flagModeBtn.addEventListener("click", toggleFlagMode);

  gen();
})();
