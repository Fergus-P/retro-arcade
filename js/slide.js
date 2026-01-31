
(() => {
  const {$, $all, beep, updateBestMin, getScore, formatDate} = Arcade;

  const boardEl = $("#board");
  const sizeSel = $("#sizeSel");
  const modeSel = $("#modeSel");
  const movesEl = $("#moves");
  const timeEl = $("#time");
  const bestLine = $("#bestLine");
  const newBtn = $("#newBtn");
  const shuffleBtn = $("#shuffleBtn");

  let n = 4;
  let mode = "numbers";
  let tiles = [];
  let blank = 0;
  let moves = 0;
  let startTs = null;
  let timerId = null;
  let running = false;

  function key(){
    return `score:slide:${n}:${mode}`;
  }

  function loadBest(){
    const s = getScore(key());
    if(!s){
      bestLine.textContent = "—";
      return;
    }
    // stored as {value: totalSeconds, moves, ...}
    const mm = Math.floor(s.value / 60);
    const ss = String(s.value % 60).padStart(2,"0");
    bestLine.textContent = `${s.moves} moves • ${mm}:${ss} • ${formatDate(s.date)}`;
  }

  function formatTime(sec){
    const m = Math.floor(sec/60);
    const s = String(sec%60).padStart(2,"0");
    return `${m}:${s}`;
  }

  function tick(){
    if(!running || startTs === null) return;
    const sec = Math.floor((performance.now() - startTs)/1000);
    timeEl.textContent = formatTime(sec);
  }

  function startTimer(){
    if(running) return;
    running = true;
    startTs = performance.now();
    timerId = setInterval(tick, 250);
  }

  function stopTimer(){
    running = false;
    if(timerId) clearInterval(timerId);
    timerId = null;
  }

  function solved(){
    for(let i=0;i<tiles.length-1;i++){
      if(tiles[i] !== i+1) return false;
    }
    return tiles[tiles.length-1] === 0;
  }

  function render(){
    boardEl.innerHTML = "";
    boardEl.style.gridTemplateColumns = `repeat(${n}, 1fr)`;

    const imageUrl = mode.startsWith("preset") ? `../assets/images/${mode}.svg` : null;

    for(let i=0;i<tiles.length;i++){
      const v = tiles[i];
      const cell = document.createElement("div");
      cell.className = "sp-tile" + (v===0 ? " blank" : "");
      cell.dataset.idx = String(i);

      if(v!==0){
        if(mode==="numbers"){
          const span = document.createElement("span");
          span.className = "num";
          span.textContent = String(v);
          cell.appendChild(span);
        } else {
          cell.classList.add("image");
          const r = Math.floor((v-1)/n);
          const c = (v-1)%n;
          cell.style.backgroundImage = `url(${imageUrl})`;
          cell.style.backgroundSize = `${n*100}% ${n*100}%`;
          cell.style.backgroundPosition = `${(c/(n-1))*100}% ${(r/(n-1))*100}%`;
        }
        cell.addEventListener("click", () => tryMove(i));
        cell.addEventListener("touchstart", () => {}, {passive:true});
      }
      boardEl.appendChild(cell);
    }
  }

  function neighbors(idx){
    const r = Math.floor(idx/n), c = idx%n;
    const out = [];
    if(r>0) out.push(idx-n);
    if(r<n-1) out.push(idx+n);
    if(c>0) out.push(idx-1);
    if(c<n-1) out.push(idx+1);
    return out;
  }

  function tryMove(idx){
    if(!neighbors(idx).includes(blank)) return;
    if(!running) startTimer();

    [tiles[idx], tiles[blank]] = [tiles[blank], tiles[idx]];
    blank = idx;
    moves++;
    movesEl.textContent = String(moves);
    beep({freq:520, dur:0.04, gain:0.03});
    render();

    if(solved()){
      stopTimer();
      const total = Math.floor((performance.now() - startTs)/1000);
      const improved = updateBestMin(key(), total, {moves});
      beep({freq:880, dur:0.09, gain:0.05});
      setTimeout(() => beep({freq:660, dur:0.08, gain:0.04}), 100);
      alert(`Solved!\nMoves: ${moves}\nTime: ${formatTime(total)}${improved ? "\n\nNEW BEST!" : ""}`);
      loadBest();
    }
  }

  function newGame(){
    n = parseInt(sizeSel.value,10);
    mode = modeSel.value;
    moves = 0;
    movesEl.textContent = "0";
    timeEl.textContent = "0:00";
    stopTimer();
    startTs = null;

    // solved state: 1..N-1, 0
    tiles = [];
    for(let i=1;i<n*n;i++) tiles.push(i);
    tiles.push(0);
    blank = tiles.length-1;

    // Shuffle by making random legal moves from solved, ensures solvable
    const steps = n*n*40;
    for(let k=0;k<steps;k++){
      const opts = neighbors(blank);
      const pick = opts[Math.floor(Math.random()*opts.length)];
      [tiles[pick], tiles[blank]] = [tiles[blank], tiles[pick]];
      blank = pick;
    }
    // Avoid accidental solved after shuffle
    if(solved()){
      const opts = neighbors(blank);
      const pick = opts[0];
      [tiles[pick], tiles[blank]] = [tiles[blank], tiles[pick]];
      blank = pick;
    }

    render();
    loadBest();
  }

  function shuffleMore(){
    stopTimer();
    startTs = null;
    moves = 0;
    movesEl.textContent = "0";
    timeEl.textContent = "0:00";
    const steps = n*n*20;
    for(let k=0;k<steps;k++){
      const opts = neighbors(blank);
      const pick = opts[Math.floor(Math.random()*opts.length)];
      [tiles[pick], tiles[blank]] = [tiles[blank], tiles[pick]];
      blank = pick;
    }
    render();
    loadBest();
    beep({freq:300, dur:0.06, gain:0.04});
  }

  // Keyboard arrows move the blank (i.e. slide tiles)
  window.addEventListener("keydown", (e) => {
    const r = Math.floor(blank/n), c = blank%n;
    let target = null;
    if(e.key === "ArrowUp" && r < n-1) target = blank + n;
    if(e.key === "ArrowDown" && r > 0) target = blank - n;
    if(e.key === "ArrowLeft" && c < n-1) target = blank + 1;
    if(e.key === "ArrowRight" && c > 0) target = blank - 1;
    if(target !== null){
      e.preventDefault();
      tryMove(target);
    }
  });

  newBtn.addEventListener("click", newGame);
  shuffleBtn.addEventListener("click", shuffleMore);
  sizeSel.addEventListener("change", newGame);
  modeSel.addEventListener("change", newGame);

  newGame();
})();
