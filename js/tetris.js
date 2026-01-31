
(() => {
  const {$, clamp, beep, updateBestMax, getScore, formatDate} = Arcade;

  const cv = $("#cv");
  const ctx = cv.getContext("2d");
  const nextCv = $("#next");
  const nctx = nextCv.getContext("2d");

  const startBtn = $("#startBtn");
  const pauseBtn = $("#pauseBtn");
  const scoreEl = $("#score");
  const levelEl = $("#level");
  const linesEl = $("#lines");
  const bestLine = $("#bestLine");

  const btnLeft = $("#btnLeft");
  const btnRight = $("#btnRight");
  const btnRot = $("#btnRot");
  const btnDown = $("#btnDown");
  const btnDrop = $("#btnDrop");

  const COLS = 10, ROWS = 20;
  const BLOCK = 32;
  const OFFX = 20, OFFY = 20;

  cv.width = OFFX*2 + COLS*BLOCK;
  cv.height = OFFY*2 + ROWS*BLOCK;

  const shapes = {
    I: [[1,1,1,1]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1]],
    S: [[0,1,1],[1,1,0]],
    Z: [[1,1,0],[0,1,1]],
    J: [[1,0,0],[1,1,1]],
    L: [[0,0,1],[1,1,1]],
  };
  const order = ["I","O","T","S","Z","J","L"];

  function key(){ return "score:tetris"; }
  function loadBest(){
    const s = getScore(key());
    if(!s) { bestLine.textContent="—"; return; }
    bestLine.textContent = `${s.score} • ${formatDate(s.date)}`;
  }

  let board = [];
  let cur = null;
  let next = null;
  let dropMs = 650;
  let acc = 0;
  let last = 0;
  let running=false;
  let paused=false;

  let score=0, lines=0, level=1;

  function newBoard(){
    board = Array.from({length:ROWS}, ()=>Array(COLS).fill(0));
  }

  function clone(m){ return m.map(r=>r.slice()); }

  function rotate(mat){
    const h = mat.length, w = mat[0].length;
    const out = Array.from({length:w}, ()=>Array(h).fill(0));
    for(let r=0;r<h;r++){
      for(let c=0;c<w;c++){
        out[c][h-1-r] = mat[r][c];
      }
    }
    return out;
  }

  function spawnPiece(type){
    const mat = clone(shapes[type]);
    return {
      type,
      mat,
      x: Math.floor(COLS/2) - Math.ceil(mat[0].length/2),
      y: -1
    };
  }

  function randPiece(){
    // simple bag-ish shuffle: pick random
    const t = order[Math.floor(Math.random()*order.length)];
    return spawnPiece(t);
  }

  function collides(p, ox=0, oy=0, mat=p.mat){
    for(let r=0;r<mat.length;r++){
      for(let c=0;c<mat[0].length;c++){
        if(!mat[r][c]) continue;
        const x = p.x + c + ox;
        const y = p.y + r + oy;
        if(x<0 || x>=COLS || y>=ROWS) return true;
        if(y>=0 && board[y][x]) return true;
      }
    }
    return false;
  }

  function merge(p){
    for(let r=0;r<p.mat.length;r++){
      for(let c=0;c<p.mat[0].length;c++){
        if(!p.mat[r][c]) continue;
        const x = p.x + c;
        const y = p.y + r;
        if(y>=0) board[y][x] = p.type;
      }
    }
  }

  function clearLines(){
    let cleared = 0;
    for(let r=ROWS-1;r>=0;r--){
      if(board[r].every(v=>v!==0)){
        board.splice(r,1);
        board.unshift(Array(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if(cleared){
      // classic-ish scoring: 1=100,2=300,3=500,4=800 multiplied by level
      const pts = [0,100,300,500,800][cleared] * level;
      score += pts;
      lines += cleared;
      beep({freq: 720, dur:0.04, gain:0.04});
      const newLevel = 1 + Math.floor(lines/10);
      if(newLevel !== level){
        level = newLevel;
        dropMs = Math.max(120, 650 - (level-1)*45);
        beep({freq: 920, dur:0.05, gain:0.04});
      }
      syncUI();
    }
  }

  function hardDrop(){
    if(!running || paused) return;
    let d=0;
    while(!collides(cur, 0, 1)) { cur.y++; d++; }
    score += d*2;
    lockPiece();
    beep({freq: 640, dur:0.03, gain:0.03});
    syncUI();
  }

  function lockPiece(){
    merge(cur);
    clearLines();
    cur = next;
    next = randPiece();
    if(collides(cur,0,0)){
      gameOver();
    }
  }

  function move(dx){
    if(!running || paused) return;
    if(!collides(cur, dx, 0)){
      cur.x += dx;
      beep({freq: 320, dur:0.015, gain:0.02});
    }
  }

  function softDrop(){
    if(!running || paused) return;
    if(!collides(cur, 0, 1)){
      cur.y += 1;
      score += 1;
      syncUI();
    } else {
      lockPiece();
    }
  }

  function rot(){
    if(!running || paused) return;
    const r = rotate(cur.mat);
    // basic wall kicks: try shifts
    const kicks = [0, -1, 1, -2, 2];
    for(const k of kicks){
      if(!collides(cur, k, 0, r)){
        cur.mat = r;
        cur.x += k;
        beep({freq: 520, dur:0.02, gain:0.03});
        return;
      }
    }
  }

  function syncUI(){
    scoreEl.textContent = String(score);
    levelEl.textContent = String(level);
    linesEl.textContent = String(lines);
  }

  function reset(){
    newBoard();
    score=0; lines=0; level=1;
    dropMs=650; acc=0; last=0;
    cur = randPiece();
    next = randPiece();
    running=true;
    paused=false;
    pauseBtn.textContent = "PAUSE";
    syncUI();
    draw();
    requestAnimationFrame(loop);
  }

  function togglePause(){
    paused = !paused;
    pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
    beep({freq: paused ? 220 : 520, dur:0.05, gain:0.04});
    draw();
  }

  function gameOver(){
    running=false;
    const improved = updateBestMax(key(), score);
    loadBest();
    beep({freq: 180, dur:0.12, gain:0.05});
    alert(`Game Over!\nScore: ${score}${improved ? "\n\nNEW BEST!" : ""}`);
  }

  // Rendering (simple: use alpha-based colors)
  function colorOf(type){
    const map = {
      I:"rgba(76,255,195,0.8)",
      O:"rgba(255,223,76,0.8)",
      T:"rgba(230,240,255,0.85)",
      S:"rgba(76,255,195,0.55)",
      Z:"rgba(255,76,122,0.65)",
      J:"rgba(230,240,255,0.55)",
      L:"rgba(255,223,76,0.6)"
    };
    return map[type] || "rgba(255,255,255,0.7)";
  }

  function drawBlock(x,y,type){
    ctx.fillStyle = colorOf(type);
    ctx.fillRect(OFFX+x*BLOCK+1, OFFY+y*BLOCK+1, BLOCK-2, BLOCK-2);
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.strokeRect(OFFX+x*BLOCK+1, OFFY+y*BLOCK+1, BLOCK-2, BLOCK-2);
  }

  function draw(){
    ctx.clearRect(0,0,cv.width,cv.height);

    // frame
    ctx.fillStyle = "rgba(5,8,20,1)";
    ctx.fillRect(0,0,cv.width,cv.height);

    // grid
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "rgba(230,240,255,0.08)";
    for(let x=0;x<=COLS;x++) ctx.fillRect(OFFX+x*BLOCK, OFFY, 1, ROWS*BLOCK);
    for(let y=0;y<=ROWS;y++) ctx.fillRect(OFFX, OFFY+y*BLOCK, COLS*BLOCK, 1);
    ctx.globalAlpha = 1;

    // board
    for(let y=0;y<ROWS;y++){
      for(let x=0;x<COLS;x++){
        const v = board[y][x];
        if(v) drawBlock(x,y,v);
      }
    }
    // current
    if(cur){
      for(let r=0;r<cur.mat.length;r++){
        for(let c=0;c<cur.mat[0].length;c++){
          if(!cur.mat[r][c]) continue;
          const x = cur.x + c;
          const y = cur.y + r;
          if(y>=0) drawBlock(x,y,cur.type);
        }
      }
    }

    // paused overlay
    if(paused){
      ctx.fillStyle = "rgba(5,8,20,0.72)";
      ctx.fillRect(0,0,cv.width,cv.height);
      ctx.fillStyle = "rgba(230,240,255,0.9)";
      ctx.font = "18px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", cv.width/2, cv.height/2);
    }

    drawNext();
  }

  function drawNext(){
    nctx.clearRect(0,0,nextCv.width,nextCv.height);
    nctx.fillStyle = "rgba(5,8,20,1)";
    nctx.fillRect(0,0,nextCv.width,nextCv.height);

    const mat = next.mat;
    const bs = 26;
    const ox = Math.floor((nextCv.width - mat[0].length*bs)/2);
    const oy = Math.floor((nextCv.height - mat.length*bs)/2);

    for(let r=0;r<mat.length;r++){
      for(let c=0;c<mat[0].length;c++){
        if(!mat[r][c]) continue;
        nctx.fillStyle = colorOf(next.type);
        nctx.fillRect(ox+c*bs+1, oy+r*bs+1, bs-2, bs-2);
        nctx.strokeStyle = "rgba(255,255,255,0.10)";
        nctx.strokeRect(ox+c*bs+1, oy+r*bs+1, bs-2, bs-2);
      }
    }
  }

  function loop(t){
    if(!running) return;
    requestAnimationFrame(loop);
    if(paused){ draw(); return; }
    if(!last) last = t;
    const dt = clamp((t-last), 0, 50);
    last = t;
    acc += dt;
    if(acc >= dropMs){
      acc = 0;
      if(!collides(cur,0,1)){
        cur.y += 1;
      } else {
        lockPiece();
      }
    }
    draw();
  }

  // Input
  window.addEventListener("keydown", (e) => {
    if(e.key==="ArrowLeft") { e.preventDefault(); move(-1); }
    if(e.key==="ArrowRight"){ e.preventDefault(); move(1); }
    if(e.key==="ArrowUp"){ e.preventDefault(); rot(); }
    if(e.key==="ArrowDown"){ e.preventDefault(); softDrop(); }
    if(e.key===" "){ e.preventDefault(); hardDrop(); }
    if(e.key.toLowerCase()==="p") togglePause();
  });

  btnLeft.addEventListener("click", ()=>move(-1));
  btnRight.addEventListener("click", ()=>move(1));
  btnRot.addEventListener("click", rot);
  btnDown.addEventListener("click", softDrop);
  btnDrop.addEventListener("click", hardDrop);

  startBtn.addEventListener("click", reset);
  pauseBtn.addEventListener("click", togglePause);

  loadBest();
  reset();
})();
