
(() => {
  const {$, clamp, beep, updateBestMax, getScore, formatDate} = Arcade;

  const cv = $("#cv");
  const ctx = cv.getContext("2d");
  const diffSel = $("#diffSel");
  const startBtn = $("#startBtn");
  const pauseBtn = $("#pauseBtn");
  const scoreEl = $("#score");
  const livesEl = $("#lives");
  const levelEl = $("#level");
  const speedEl = $("#speed");
  const bestLine = $("#bestLine");

  const W = cv.width, H = cv.height;

  let raf = 0;
  let last = 0;
  let running = false;
  let paused = false;
  let launched = false;

  let score = 0;
  let lives = 3;
  let level = 1;

  let paddle = {x: W/2, w: 110, h: 14, y: H-28};
  let ball = {x: W/2, y: H-45, vx: 0, vy: 0, r: 6};
  let bricks = [];
  let baseSpeed = 240; // px/s
  let speedMult = 1.0;

  function key(){ return "score:breakout"; }

  function loadBest(){
    const s = getScore(key());
    if(!s) { bestLine.textContent = "—"; return; }
    bestLine.textContent = `${s.score} • ${formatDate(s.date)}`;
  }

  function reset(){
    cancelAnimationFrame(raf);
    last = 0;
    running = true;
    paused = false;
    launched = false;

    score = 0;
    lives = 3;
    level = 1;

    const d = parseInt(diffSel.value,10);
    // initial difficulty: affects baseSpeed, paddle width, and first pattern
    baseSpeed = [210, 240, 270][d];
    paddle.w = [130, 110, 95][d];
    speedMult = 1.0;

    ball.x = W/2; ball.y = H-45; ball.vx = 0; ball.vy = 0;

    genBricks();
    syncUI();
    loadBest();
    raf = requestAnimationFrame(loop);
  }

  function syncUI(){
    scoreEl.textContent = String(score);
    livesEl.textContent = String(lives);
    levelEl.textContent = String(level);
    speedEl.textContent = `${speedMult.toFixed(2)}×`;
  }

  function genBricks(){
    bricks = [];
    const cols = 10;
    const bw = (W - 60) / cols;
    const bh = 18;
    const left = 30;
    const top = 40;

    // Pattern changes with level: holes, stagger, and tougher rows
    const pattern = level % 4;
    const rows = clamp(4 + Math.floor(level/2), 4, 9);

    for(let r=0;r<rows;r++){
      for(let c=0;c<cols;c++){
        let skip = false;
        if(pattern === 1) skip = (r+c)%3===0;
        if(pattern === 2) skip = (c%2===0 && r%2===1);
        if(pattern === 3) skip = (c===r%cols) || (c===cols-1-(r%cols));
        if(skip) continue;

        const hp = 1 + Math.floor(level/4) + (r>rows-3 ? 1 : 0); // a bit tougher near top
        bricks.push({
          x: left + c*bw,
          y: top + r*(bh+8),
          w: bw-8,
          h: bh,
          hp
        });
      }
    }
  }

  function launch(){
    if(launched) return;
    launched = true;
    const ang = (-Math.PI/4) + (Math.random()*Math.PI/8);
    const sp = baseSpeed * speedMult;
    ball.vx = Math.cos(ang)*sp;
    ball.vy = Math.sin(ang)*sp;
    beep({freq:720, dur:0.05, gain:0.05});
  }

  // Input: keyboard + pointer
  let leftHeld=false, rightHeld=false;
  window.addEventListener("keydown", (e) => {
    if(e.key==="ArrowLeft") leftHeld=true;
    if(e.key==="ArrowRight") rightHeld=true;
    if(e.key===" "){ e.preventDefault(); launch(); }
    if(e.key.toLowerCase()==="p"){ togglePause(); }
  });
  window.addEventListener("keyup", (e) => {
    if(e.key==="ArrowLeft") leftHeld=false;
    if(e.key==="ArrowRight") rightHeld=false;
  });

  function setPaddleFromClientX(x){
    const rect = cv.getBoundingClientRect();
    const u = (x - rect.left) / rect.width;
    paddle.x = clamp(u*W, paddle.w/2+10, W - paddle.w/2 - 10);
  }
  cv.addEventListener("pointerdown", (e) => {
    cv.setPointerCapture(e.pointerId);
    setPaddleFromClientX(e.clientX);
    if(!launched) launch();
  });
  cv.addEventListener("pointermove", (e) => {
    if(e.buttons) setPaddleFromClientX(e.clientX);
  });

  function togglePause(){
    paused = !paused;
    pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
    beep({freq: paused ? 220 : 520, dur:0.05, gain:0.04});
  }

  pauseBtn.addEventListener("click", togglePause);
  startBtn.addEventListener("click", reset);

  function step(dt){
    // Paddle motion
    const px = 420 * dt;
    if(leftHeld) paddle.x -= px;
    if(rightHeld) paddle.x += px;
    paddle.x = clamp(paddle.x, paddle.w/2+10, W - paddle.w/2 - 10);

    if(!launched){
      ball.x = paddle.x;
      ball.y = paddle.y - 12;
      return;
    }

    // Ball movement
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Walls
    if(ball.x - ball.r < 10){ ball.x = 10+ball.r; ball.vx *= -1; beep({freq:300, dur:0.02, gain:0.02}); }
    if(ball.x + ball.r > W-10){ ball.x = W-10-ball.r; ball.vx *= -1; beep({freq:300, dur:0.02, gain:0.02}); }
    if(ball.y - ball.r < 10){ ball.y = 10+ball.r; ball.vy *= -1; beep({freq:360, dur:0.02, gain:0.02}); }

    // Paddle collision
    const px0 = paddle.x - paddle.w/2, px1 = paddle.x + paddle.w/2;
    const py0 = paddle.y, py1 = paddle.y + paddle.h;
    if(ball.y + ball.r >= py0 && ball.y + ball.r <= py1 && ball.x >= px0 && ball.x <= px1 && ball.vy > 0){
      ball.y = py0 - ball.r;
      // change angle based on hit position
      const t = (ball.x - paddle.x) / (paddle.w/2);
      const ang = (-Math.PI/2) + t * (Math.PI/3); // -90deg +- 60deg
      const sp = baseSpeed * speedMult;
      ball.vx = Math.cos(ang) * sp;
      ball.vy = Math.sin(ang) * sp;
      beep({freq:520, dur:0.03, gain:0.03});
    }

    // Brick collisions (AABB)
    for(let i=0;i<bricks.length;i++){
      const b = bricks[i];
      if(ball.x+ball.r < b.x || ball.x-ball.r > b.x+b.w || ball.y+ball.r < b.y || ball.y-ball.r > b.y+b.h) continue;
      // reflect based on penetration
      const cx = clamp(ball.x, b.x, b.x+b.w);
      const cy = clamp(ball.y, b.y, b.y+b.h);
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      if(Math.abs(dx) > Math.abs(dy)) ball.vx *= -1;
      else ball.vy *= -1;

      b.hp -= 1;
      score += 10;
      if(b.hp <= 0){
        bricks.splice(i,1);
        score += 15;
        beep({freq:760, dur:0.03, gain:0.04});
      } else {
        beep({freq:620, dur:0.02, gain:0.03});
      }
      syncUI();
      break;
    }

    // Lose life
    if(ball.y - ball.r > H){
      lives -= 1;
      launched = false;
      ball.vx = 0; ball.vy = 0;
      beep({freq:180, dur:0.12, gain:0.05});
      if(lives <= 0){
        gameOver();
      }
      syncUI();
    }

    // Level cleared
    if(bricks.length === 0){
      level += 1;
      // difficulty ramp:
      speedMult *= 1.08;
      paddle.w = Math.max(62, paddle.w * 0.95);
      launched = false;
      ball.vx = 0; ball.vy = 0;
      genBricks();
      beep({freq:920, dur:0.06, gain:0.05});
      syncUI();
    }
  }

  function draw(){
    ctx.clearRect(0,0,W,H);

    // backdrop stars
    ctx.globalAlpha = 0.8;
    for(let i=0;i<40;i++){
      const x = (i*97)%W;
      const y = (i*53)%H;
      ctx.fillStyle = "rgba(230,240,255,0.12)";
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;

    // bricks
    bricks.forEach((b) => {
      const a = clamp(b.hp/3, .3, 1);
      ctx.fillStyle = `rgba(76,255,195,${0.22 + a*0.18})`;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    });

    // paddle
    ctx.fillStyle = "rgba(255,223,76,0.65)";
    ctx.fillRect(paddle.x - paddle.w/2, paddle.y, paddle.w, paddle.h);

    // ball
    ctx.fillStyle = "rgba(230,240,255,0.9)";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
    ctx.fill();

    if(!launched){
      ctx.fillStyle = "rgba(230,240,255,0.45)";
      ctx.font = "12px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      ctx.fillText("TAP / SPACE TO LAUNCH", W/2, H/2);
    }

    if(paused){
      ctx.fillStyle = "rgba(5,8,20,0.7)";
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle = "rgba(230,240,255,0.9)";
      ctx.font = "14px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", W/2, H/2);
    }
  }

  function gameOver(){
    running = false;
    cancelAnimationFrame(raf);
    const improved = updateBestMax(key(), score);
    loadBest();
    alert(`Game Over!\nScore: ${score}${improved ? "\n\nNEW BEST!" : ""}`);
  }

  function loop(t){
    raf = requestAnimationFrame(loop);
    if(!running) return;
    if(paused){ draw(); return; }
    if(!last) last = t;
    const dt = clamp((t-last)/1000, 0, 0.03);
    last = t;
    step(dt);
    draw();
  }

  loadBest();
  reset();
})();
