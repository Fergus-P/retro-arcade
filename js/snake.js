
(() => {
  const {$, clamp, beep, updateBestMax, getScore, formatDate} = Arcade;

  const cv = $("#cv");
  const ctx = cv.getContext("2d");
  const startBtn = $("#startBtn");
  const pauseBtn = $("#pauseBtn");
  const tapPause = $("#tapPause");
  const scoreEl = $("#score");
  const speedEl = $("#speed");
  const bestLine = $("#bestLine");

  const W = cv.width, H = cv.height;
  const grid = 24;
  const cell = W / grid;

  let snake = [];
  let dir = {x:1,y:0};
  let nextDir = {x:1,y:0};
  let food = {x: 10, y: 10};
  let score = 0;
  let tickMs = 140;
  let running = false;
  let paused = false;
  let timer = null;

  function key(){ return "score:snake"; }
  function loadBest(){
    const s = getScore(key());
    if(!s) { bestLine.textContent="—"; return; }
    bestLine.textContent = `${s.score} • ${formatDate(s.date)}`;
  }

  function randCell(){
    return Math.floor(Math.random()*grid);
  }
  function placeFood(){
    let tries=0;
    do{
      food.x = randCell();
      food.y = randCell();
      tries++;
    } while(snake.some(p=>p.x===food.x && p.y===food.y) && tries < 999);
  }

  function reset(){
    snake = [{x:12,y:12},{x:11,y:12},{x:10,y:12}];
    dir = {x:1,y:0};
    nextDir = {x:1,y:0};
    score=0;
    tickMs=140;
    running=true;
    paused=false;
    placeFood();
    syncUI();
    draw();
    runLoop();
  }

  function syncUI(){
    scoreEl.textContent = String(score);
    speedEl.textContent = `${(140/tickMs).toFixed(2)}×`;
  }

  function runLoop(){
    if(timer) clearInterval(timer);
    timer = setInterval(() => {
      if(!running || paused) return;
      step();
      draw();
    }, tickMs);
  }

  function setDir(nx, ny){
    // prevent reversing
    if(nx === -dir.x && ny === -dir.y) return;
    nextDir = {x:nx, y:ny};
  }

  function step(){
    dir = nextDir;
    const head = snake[0];
    const nh = {x: head.x + dir.x, y: head.y + dir.y};

    // wrap? classic is walls; we'll do walls for retro tension
    if(nh.x<0 || nh.x>=grid || nh.y<0 || nh.y>=grid){
      die();
      return;
    }
    if(snake.some(p=>p.x===nh.x && p.y===nh.y)){
      die();
      return;
    }

    snake.unshift(nh);

    if(nh.x===food.x && nh.y===food.y){
      score += 10;
      beep({freq:740, dur:0.04, gain:0.04});
      placeFood();
      // speed up gently
      tickMs = Math.max(60, tickMs - 2);
      syncUI();
      runLoop();
    } else {
      snake.pop();
    }
  }

  function die(){
    running=false;
    if(timer) clearInterval(timer);
    timer=null;
    beep({freq:180, dur:0.10, gain:0.05});
    const improved = updateBestMax(key(), score);
    loadBest();
    alert(`Game Over!\nScore: ${score}${improved ? "\n\nNEW BEST!" : ""}`);
  }

  function draw(){
    ctx.clearRect(0,0,W,H);

    // background grid
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "rgba(230,240,255,0.08)";
    for(let i=0;i<=grid;i++){
      ctx.fillRect(i*cell,0,1,H);
      ctx.fillRect(0,i*cell,W,1);
    }
    ctx.globalAlpha = 1;

    // food
    ctx.fillStyle = "rgba(255,223,76,0.85)";
    ctx.fillRect(food.x*cell+2, food.y*cell+2, cell-4, cell-4);

    // snake
    for(let i=0;i<snake.length;i++){
      const p = snake[i];
      const a = 0.55 + (1 - i/snake.length)*0.35;
      ctx.fillStyle = `rgba(76,255,195,${a})`;
      ctx.fillRect(p.x*cell+2, p.y*cell+2, cell-4, cell-4);
    }

    if(paused){
      ctx.fillStyle = "rgba(5,8,20,0.72)";
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle = "rgba(230,240,255,0.9)";
      ctx.font = "16px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", W/2, H/2);
    }
  }

  function togglePause(){
    paused = !paused;
    pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
    beep({freq: paused ? 220 : 520, dur:0.05, gain:0.04});
    draw();
  }

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    const k = e.key;
    if(k==="ArrowUp" || k==="w" || k==="W") setDir(0,-1);
    if(k==="ArrowDown" || k==="s" || k==="S") setDir(0,1);
    if(k==="ArrowLeft" || k==="a" || k==="A") setDir(-1,0);
    if(k==="ArrowRight" || k==="d" || k==="D") setDir(1,0);
    if(k.toLowerCase()==="p") togglePause();
  });

  // On-screen D-pad
  document.querySelectorAll("button[data-dir]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const d = btn.dataset.dir;
      if(d==="up") setDir(0,-1);
      if(d==="down") setDir(0,1);
      if(d==="left") setDir(-1,0);
      if(d==="right") setDir(1,0);
    });
  });

  startBtn.addEventListener("click", reset);
  pauseBtn.addEventListener("click", togglePause);
  tapPause.addEventListener("click", togglePause);

  loadBest();
  reset();
})();
