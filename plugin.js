(() => {
  "use strict";

  const PLUGIN_ID = "xiaomantin-coop";
  const APP_ID = "xiaomantin-coop-game";
  const STYLE_ID = "xiaomantin-coop-style";
  const SAVE_KEY = "coop-save-v0.1";

  const state = {
    roche: null,
    container: null,
    root: null,
    canvas: null,
    ctx: null,
    raf: 0,
    running: false,
    currentLevel: 0,
    deaths: 0,
    unlocked: 1,
    selectedCharacter: null,
    keys: { left:false, right:false, jump:false },
    touch: { left:false, right:false, jump:false },
    lastTime: 0,
    levelWon: false,
    messageTimer: 0,
    message: "",
    orientationWarning: null,
    listeners: []
  };

  const levels = [
    {
      name: "第一关 · 等我一下",
      hint: "你先过去，让他踩住机关。",
      width: 1800,
      spawn: { user:[120,360], char:[220,360] },
      exit: { x:1660, y:330, w:74, h:90 },
      platforms: [
        [0,450,1800,80], [360,370,180,24], [610,320,170,24], [920,365,200,24], [1260,300,170,24]
      ],
      hazards: [[790,430,120,20]],
      pressure: { x:285, y:424, w:56, h:18 },
      door: { x:1115, y:305, w:30, h:145 },
      key: { x:1330, y:260, r:15 },
      requireKey: true
    },
    {
      name: "第二关 · 分头走",
      hint: "你走上层，他从下面绕过去。",
      width: 2100,
      spawn: { user:[110,360], char:[230,360] },
      exit: { x:1950, y:330, w:74, h:90 },
      platforms: [
        [0,450,2100,80], [320,360,220,24], [620,285,220,24], [930,350,200,24], [1230,270,190,24], [1540,340,190,24]
      ],
      hazards: [[545,430,75,20],[1140,430,95,20],[1740,430,95,20]],
      pressure: { x:1460, y:424, w:56, h:18 },
      door: { x:1815, y:305, w:30, h:145 },
      key: { x:1005, y:310, r:15 },
      requireKey: true
    },
    {
      name: "第三关 · 一起到终点",
      hint: "别跑太快，最后的门需要两个人都到。",
      width: 2350,
      spawn: { user:[100,360], char:[210,360] },
      exit: { x:2190, y:330, w:90, h:90 },
      platforms: [
        [0,450,2350,80],[300,380,160,24],[540,320,160,24],[790,255,170,24],[1060,335,190,24],[1380,280,180,24],[1700,350,200,24]
      ],
      hazards: [[470,430,70,20],[700,430,90,20],[1260,430,120,20],[1910,430,150,20]],
      pressure: { x:1600, y:424, w:56, h:18 },
      door: { x:2040, y:300, w:30, h:150 },
      key: { x:860, y:215, r:15 },
      requireKey: true
    }
  ];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[ch]));

  function listen(el, type, fn, opts){ if(!el) return; el.addEventListener(type, fn, opts); state.listeners.push(()=>el.removeEventListener(type,fn,opts)); }
  function clearListeners(){ state.listeners.splice(0).forEach(fn=>{try{fn();}catch{}}); }

  async function storageGet(key, fallback){ try { const v = await state.roche?.storage?.get?.(key); return v ?? fallback; } catch { return fallback; } }
  async function storageSet(key, value){ try { await state.roche?.storage?.set?.(key,value); } catch {} }

  async function loadCharacter(){
    const api = state.roche?.character;
    if(!api) return null;
    const methods = ["list","getAll","listCharacters"];
    for(const m of methods){
      if(typeof api[m] !== "function") continue;
      try {
        const r = await api[m]();
        const list = Array.isArray(r) ? r : (r?.items || r?.characters || []);
        if(list.length) return list[0];
      } catch {}
    }
    return null;
  }

  function injectStyle(){
    document.getElementById(STYLE_ID)?.remove();
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .xmcoop{position:relative;width:100%;height:100%;min-height:100%;background:#111827;overflow:hidden;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
      .xmcoop *{box-sizing:border-box}
      .xmcoop-home{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#24385e 0,#172138 42%,#0f172a 100%);padding:20px}
      .xmcoop-card{width:min(760px,94vw);padding:28px 28px 24px;border:1px solid rgba(255,255,255,.12);border-radius:28px;background:rgba(12,18,32,.7);backdrop-filter:blur(18px);box-shadow:0 24px 90px rgba(0,0,0,.35)}
      .xmcoop-kicker{font-size:11px;letter-spacing:.2em;color:#93c5fd;text-transform:uppercase}
      .xmcoop-title{margin:8px 0 6px;font-size:clamp(28px,5vw,54px);line-height:1;font-weight:800}
      .xmcoop-sub{color:#cbd5e1;font-size:13px;line-height:1.7;max-width:620px}
      .xmcoop-duo{display:flex;align-items:center;gap:12px;margin:20px 0}
      .xmcoop-avatar{width:52px;height:52px;border-radius:18px;display:grid;place-items:center;font-weight:800;font-size:17px;background:linear-gradient(135deg,#fbbf24,#fb7185);box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)}
      .xmcoop-avatar.char{background:linear-gradient(135deg,#60a5fa,#818cf8)}
      .xmcoop-heart{opacity:.75}
      .xmcoop-levels{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}
      .xmcoop-level{border:1px solid rgba(255,255,255,.1);border-radius:18px;background:rgba(255,255,255,.06);padding:14px;color:#fff;text-align:left;min-height:88px}
      .xmcoop-level:disabled{opacity:.35}
      .xmcoop-level b{display:block;font-size:13px;margin-bottom:7px}.xmcoop-level span{font-size:10px;color:#94a3b8}
      .xmcoop-start{width:100%;margin-top:14px;border:0;border-radius:18px;background:#f8fafc;color:#111827;font-weight:800;padding:14px 18px;font-size:14px}
      .xmcoop-game{position:absolute;inset:0;background:#0b1020}
      .xmcoop-canvas{display:block;width:100%;height:100%}
      .xmcoop-hud{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 8px;pointer-events:none}
      .xmcoop-pill{padding:8px 12px;border-radius:999px;background:rgba(15,23,42,.72);border:1px solid rgba(255,255,255,.1);font-size:11px;backdrop-filter:blur(10px)}
      .xmcoop-controls{position:absolute;inset:0;pointer-events:none}
      .xmcoop-left{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:10px;pointer-events:auto}
      .xmcoop-right{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));pointer-events:auto}
      .xmcoop-btn{width:64px;height:64px;border-radius:22px;border:1px solid rgba(255,255,255,.16);background:rgba(15,23,42,.58);color:#fff;font-size:22px;font-weight:800;backdrop-filter:blur(12px);box-shadow:0 12px 30px rgba(0,0,0,.18)}
      .xmcoop-btn:active,.xmcoop-btn.is-down{transform:scale(.94);background:rgba(59,130,246,.45)}
      .xmcoop-msg{position:absolute;left:50%;top:18%;transform:translateX(-50%);max-width:72%;padding:10px 14px;border-radius:14px;background:rgba(15,23,42,.8);border:1px solid rgba(255,255,255,.1);font-size:12px;line-height:1.5;opacity:0;transition:.2s;pointer-events:none}.xmcoop-msg.show{opacity:1}
      .xmcoop-rotate{position:absolute;inset:0;z-index:40;display:none;place-items:center;padding:28px;text-align:center;background:#0f172a}.xmcoop-rotate strong{display:block;font-size:24px;margin-bottom:8px}.xmcoop-rotate p{font-size:13px;line-height:1.6;color:#cbd5e1}
      .xmcoop-win{position:absolute;inset:0;z-index:30;display:grid;place-items:center;background:rgba(2,6,23,.58);backdrop-filter:blur(8px)}
      .xmcoop-win-card{width:min(420px,86vw);padding:26px;border-radius:24px;background:#f8fafc;color:#0f172a;text-align:center}.xmcoop-win-card h2{margin:0 0 8px}.xmcoop-win-card p{font-size:12px;color:#64748b}.xmcoop-win-card button{width:100%;border:0;border-radius:15px;padding:13px;margin-top:10px;background:#111827;color:#fff;font-weight:700}
      @media (orientation:portrait){.xmcoop-rotate{display:grid}.xmcoop-game,.xmcoop-home{filter:blur(4px)}}
      @media (max-height:500px){.xmcoop-btn{width:56px;height:56px;border-radius:18px}.xmcoop-card{padding:18px 20px}.xmcoop-title{font-size:32px}.xmcoop-sub{font-size:11px}.xmcoop-level{min-height:68px;padding:10px}}
    `;
    document.head.appendChild(style);
  }

  function renderHome(){
    stopGame();
    const charName = state.selectedCharacter?.name || state.selectedCharacter?.handle || "Char";
    state.root.innerHTML = `
      <div class="xmcoop-home">
        <section class="xmcoop-card">
          <div class="xmcoop-kicker">CO-OP PLATFORMER</div>
          <h1 class="xmcoop-title">一起过关</h1>
          <div class="xmcoop-sub">横屏双人合作闯关。你负责操作主角，${esc(charName)} 会作为队友自己移动、等待、踩机关和跟你一起到终点。</div>
          <div class="xmcoop-duo"><div class="xmcoop-avatar">YOU</div><div class="xmcoop-heart">＋</div><div class="xmcoop-avatar char">${esc((charName||"C").slice(0,1))}</div></div>
          <div class="xmcoop-levels">
            ${levels.map((lv,i)=>`<button class="xmcoop-level" data-level="${i}" ${i>=state.unlocked?"disabled":""}><b>${esc(lv.name)}</b><span>${i<state.unlocked?esc(lv.hint):"尚未解锁"}</span></button>`).join("")}
          </div>
          <button class="xmcoop-start" data-start>开始第 ${Math.min(state.unlocked,levels.length)} 关</button>
        </section>
      </div>
      <div class="xmcoop-rotate"><div><strong>把手机横过来</strong><p>这个游戏只按横屏设计。旋转手机后会自动进入完整操作界面。</p></div></div>
    `;
    state.root.querySelectorAll("[data-level]").forEach(btn=>listen(btn,"click",()=>startLevel(Number(btn.dataset.level))));
    listen(state.root.querySelector("[data-start]"),"click",()=>startLevel(Math.max(0,Math.min(state.unlocked-1,levels.length-1))));
  }

  function makePlayer(x,y,color,type){
    return { x,y,w:34,h:46,vx:0,vy:0,speed:type==="char"?210:235,jump:560,onGround:false,color,type,alive:true,atExit:false };
  }

  function startLevel(index){
    state.currentLevel = index;
    state.levelWon = false;
    const level = levels[index];
    const world = {
      level,
      user: makePlayer(...level.spawn.user,"#fb7185","user"),
      char: makePlayer(...level.spawn.char,"#60a5fa","char"),
      keyCollected:false,
      pressureOn:false,
      cameraX:0,
      particles:[]
    };
    state.world = world;
    state.root.innerHTML = `
      <div class="xmcoop-game">
        <canvas class="xmcoop-canvas"></canvas>
        <div class="xmcoop-hud"><div class="xmcoop-pill">${esc(level.name)}</div><div class="xmcoop-pill">失败 ${state.deaths} 次</div></div>
        <div class="xmcoop-msg"></div>
        <div class="xmcoop-controls">
          <div class="xmcoop-left"><button class="xmcoop-btn" data-control="left">←</button><button class="xmcoop-btn" data-control="right">→</button></div>
          <div class="xmcoop-right"><button class="xmcoop-btn" data-control="jump">↑</button></div>
        </div>
      </div>
      <div class="xmcoop-rotate"><div><strong>把手机横过来</strong><p>横屏才能完整操作左右移动和跳跃。</p></div></div>
    `;
    state.canvas = state.root.querySelector("canvas");
    state.ctx = state.canvas.getContext("2d");
    bindGameControls();
    showMessage(level.hint,2200);
    state.running = true;
    state.lastTime = performance.now();
    resizeCanvas();
    state.raf = requestAnimationFrame(loop);
  }

  function bindGameControls(){
    const set = (key,val,btn)=>{ state.touch[key]=val; btn?.classList.toggle("is-down",val); };
    state.root.querySelectorAll("[data-control]").forEach(btn=>{
      const key = btn.dataset.control;
      listen(btn,"pointerdown",e=>{e.preventDefault();set(key,true,btn)});
      listen(btn,"pointerup",e=>{e.preventDefault();set(key,false,btn)});
      listen(btn,"pointercancel",()=>set(key,false,btn));
      listen(btn,"pointerleave",()=>set(key,false,btn));
    });
    const kd=e=>{ if(["ArrowLeft","ArrowRight","ArrowUp"," "].includes(e.key)) e.preventDefault(); if(e.key==="ArrowLeft")state.keys.left=true;if(e.key==="ArrowRight")state.keys.right=true;if(e.key==="ArrowUp"||e.key===" ")state.keys.jump=true; };
    const ku=e=>{ if(e.key==="ArrowLeft")state.keys.left=false;if(e.key==="ArrowRight")state.keys.right=false;if(e.key==="ArrowUp"||e.key===" ")state.keys.jump=false; };
    listen(window,"keydown",kd,{passive:false}); listen(window,"keyup",ku);
    listen(window,"resize",resizeCanvas);
  }

  function resizeCanvas(){
    if(!state.canvas) return;
    const rect = state.canvas.getBoundingClientRect();
    const dpr = Math.min(2,window.devicePixelRatio||1);
    state.canvas.width = Math.max(1,Math.floor(rect.width*dpr));
    state.canvas.height = Math.max(1,Math.floor(rect.height*dpr));
    state.canvas._dpr=dpr; state.canvas._cw=rect.width; state.canvas._ch=rect.height;
  }

  function rects(a,b){ return a.x < b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }

  function solidPlatforms(world){
    const arr = world.level.platforms.map(p=>({x:p[0],y:p[1],w:p[2],h:p[3]}));
    if(!world.pressureOn) arr.push(world.level.door);
    return arr;
  }

  function movePlayer(p,dt,world,inputX,jumpPressed){
    p.vx = inputX*p.speed;
    p.vy += 1450*dt;
    if(jumpPressed && p.onGround){ p.vy = -p.jump; p.onGround=false; }

    p.x += p.vx*dt;
    for(const s of solidPlatforms(world)) if(rects(p,s)){
      if(p.vx>0) p.x=s.x-p.w; else if(p.vx<0) p.x=s.x+s.w;
    }

    p.y += p.vy*dt; p.onGround=false;
    for(const s of solidPlatforms(world)) if(rects(p,s)){
      if(p.vy>0){p.y=s.y-p.h;p.vy=0;p.onGround=true;} else if(p.vy<0){p.y=s.y+s.h;p.vy=0;}
    }

    p.x=Math.max(0,Math.min(world.level.width-p.w,p.x));
    if(p.y>560) killAndReset("掉下去了");

    for(const hz of world.level.hazards){ const h={x:hz[0],y:hz[1],w:hz[2],h:hz[3]}; if(rects(p,h)) killAndReset(p.type==="user"?"你碰到陷阱了":"队友碰到陷阱了"); }
  }

  function aiInput(world,dt){
    const c=world.char,u=world.user,lv=world.level;
    let tx=u.x-70;
    const pressure=lv.pressure;
    const door=lv.door;
    if(!world.pressureOn && u.x > door.x-250){ tx=pressure.x+8; }
    else if(world.pressureOn && u.x < door.x+60){ tx=pressure.x+8; }
    else if(world.keyCollected && u.x>door.x+80){ tx=u.x-55; }

    let dir = Math.abs(tx-c.x)<10 ? 0 : (tx>c.x?1:-1);
    let jump=false;
    const aheadX = c.x + (dir>0?c.w+14:-14);
    const footY = c.y+c.h+4;
    const hasGroundAhead = solidPlatforms(world).some(s=>aheadX>=s.x&&aheadX<=s.x+s.w&&footY>=s.y-8&&footY<=s.y+16);
    if(dir!==0 && c.onGround && (!hasGroundAhead || Math.random()<0.012)) jump=true;
    if(c.onGround){
      const obstacle=solidPlatforms(world).find(s=>dir>0 ? s.x>c.x&&s.x<c.x+80&&s.y<c.y+c.h : s.x+s.w<c.x+c.w&&s.x+s.w>c.x-80&&s.y<c.y+c.h);
      if(obstacle) jump=true;
    }
    return {dir,jump};
  }

  function update(dt){
    const w=state.world;if(!w||state.levelWon)return;
    const left=state.keys.left||state.touch.left,right=state.keys.right||state.touch.right,jump=state.keys.jump||state.touch.jump;
    movePlayer(w.user,dt,w,(right?1:0)-(left?1:0),jump);
    state.keys.jump=false; state.touch.jump=false;

    const ai=aiInput(w,dt); movePlayer(w.char,dt,w,ai.dir,ai.jump);

    const pr=w.level.pressure;
    w.pressureOn = rects(w.char,{x:pr.x,y:pr.y-5,w:pr.w,h:pr.h+10}) || rects(w.user,{x:pr.x,y:pr.y-5,w:pr.w,h:pr.h+10});

    const k=w.level.key;
    if(!w.keyCollected){
      const keyRect={x:k.x-k.r,y:k.y-k.r,w:k.r*2,h:k.r*2};
      if(rects(w.user,keyRect)||rects(w.char,keyRect)){ w.keyCollected=true; showMessage("钥匙拿到了！",1200); }
    }

    const ex=w.level.exit;
    w.user.atExit=rects(w.user,ex); w.char.atExit=rects(w.char,ex);
    if(w.user.atExit && w.char.atExit && (!w.level.requireKey || w.keyCollected)) winLevel();
    else if(w.user.atExit && !w.char.atExit) showMessage("等等他，两个人都到终点才算过关。",900);

    const vw=state.canvas?._cw||800;
    const target=Math.max(0,Math.min(w.level.width-vw,w.user.x-vw*.38));
    w.cameraX += (target-w.cameraX)*Math.min(1,dt*5);
  }

  function drawRounded(ctx,x,y,w,h,r){
    r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }

  function render(){
    const c=state.canvas,ctx=state.ctx,w=state.world;if(!c||!ctx||!w)return;
    const dpr=c._dpr||1,cw=c._cw||800,ch=c._ch||450;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);

    const sky=ctx.createLinearGradient(0,0,0,ch);sky.addColorStop(0,"#0f1d3a");sky.addColorStop(.58,"#22365e");sky.addColorStop(1,"#172033");ctx.fillStyle=sky;ctx.fillRect(0,0,cw,ch);
    ctx.globalAlpha=.55;ctx.fillStyle="#93c5fd";for(let i=0;i<28;i++){const x=(i*173-w.cameraX*.12)% (cw+80);const y=35+(i*67)%180;ctx.beginPath();ctx.arc(x,y,1.2+(i%3),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;

    ctx.save();ctx.translate(-w.cameraX,0);
    ctx.fillStyle="#182238";for(let i=0;i<8;i++){const x=i*360-80;ctx.beginPath();ctx.moveTo(x,450);ctx.lineTo(x+150,180+(i%3)*35);ctx.lineTo(x+360,450);ctx.fill();}

    for(const p of w.level.platforms){ctx.fillStyle="#334155";drawRounded(ctx,p[0],p[1],p[2],p[3],8);ctx.fillStyle="#64748b";ctx.fillRect(p[0]+8,p[1]+3,p[2]-16,4);}
    for(const h of w.level.hazards){ctx.fillStyle="#ef4444";for(let x=h[0];x<h[0]+h[2];x+=18){ctx.beginPath();ctx.moveTo(x,h[1]+h[3]);ctx.lineTo(x+9,h[1]);ctx.lineTo(x+18,h[1]+h[3]);ctx.fill();}}

    const pr=w.level.pressure;ctx.fillStyle=w.pressureOn?"#22c55e":"#f59e0b";drawRounded(ctx,pr.x,pr.y,pr.w,pr.h,6);
    if(!w.pressureOn){const d=w.level.door;ctx.fillStyle="#7c3aed";drawRounded(ctx,d.x,d.y,d.w,d.h,8);ctx.fillStyle="#a78bfa";ctx.fillRect(d.x+7,d.y+8,5,d.h-16);}

    if(!w.keyCollected){const k=w.level.key;ctx.strokeStyle="#facc15";ctx.lineWidth=6;ctx.beginPath();ctx.arc(k.x,k.y,10,0,Math.PI*2);ctx.moveTo(k.x+10,k.y);ctx.lineTo(k.x+30,k.y);ctx.lineTo(k.x+30,k.y+10);ctx.stroke();}

    const ex=w.level.exit;ctx.fillStyle="#0f172a";drawRounded(ctx,ex.x,ex.y,ex.w,ex.h,18);ctx.strokeStyle="#34d399";ctx.lineWidth=4;ctx.strokeRect(ex.x+7,ex.y+7,ex.w-14,ex.h-14);ctx.fillStyle="#34d399";ctx.font="12px sans-serif";ctx.fillText("EXIT",ex.x+18,ex.y+49);

    drawPlayer(ctx,w.char,"CHAR");drawPlayer(ctx,w.user,"YOU");
    ctx.restore();
  }

  function drawPlayer(ctx,p,label){
    ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle=p.color;drawRounded(ctx,0,0,p.w,p.h,12);ctx.fillStyle="rgba(255,255,255,.92)";ctx.beginPath();ctx.arc(11,15,3,0,Math.PI*2);ctx.arc(23,15,3,0,Math.PI*2);ctx.fill();ctx.fillStyle="#0f172a";ctx.beginPath();ctx.arc(11,15,1.4,0,Math.PI*2);ctx.arc(23,15,1.4,0,Math.PI*2);ctx.fill();ctx.fillStyle="rgba(255,255,255,.85)";ctx.font="bold 9px sans-serif";ctx.fillText(label,3,-7);ctx.restore();
  }

  function loop(now){
    if(!state.running)return;
    const dt=Math.min(.028,(now-state.lastTime)/1000||.016);state.lastTime=now;
    update(dt);render();state.raf=requestAnimationFrame(loop);
  }

  function stopGame(){ state.running=false;cancelAnimationFrame(state.raf);state.raf=0;state.keys={left:false,right:false,jump:false};state.touch={left:false,right:false,jump:false}; }

  function showMessage(msg,ms=1400){
    state.message=msg;clearTimeout(state.messageTimer);const el=state.root?.querySelector(".xmcoop-msg");if(!el)return;el.textContent=msg;el.classList.add("show");state.messageTimer=setTimeout(()=>el.classList.remove("show"),ms);
  }

  function killAndReset(reason){
    if(state.resetting)return;state.resetting=true;state.deaths++;showMessage(reason,700);setTimeout(()=>{state.resetting=false;startLevel(state.currentLevel)},650);
  }

  async function winLevel(){
    if(state.levelWon)return;state.levelWon=true;stopGame();
    state.unlocked=Math.max(state.unlocked,Math.min(levels.length,state.currentLevel+2));
    await storageSet(SAVE_KEY,{unlocked:state.unlocked,deaths:state.deaths});
    const charName=state.selectedCharacter?.name||state.selectedCharacter?.handle||"他";
    const hasNext=state.currentLevel<levels.length-1;
    const wrap=document.createElement("div");wrap.className="xmcoop-win";wrap.innerHTML=`<section class="xmcoop-win-card"><h2>过关了</h2><p>你和 ${esc(charName)} 一起到达了终点。${state.currentLevel===0?"第一关的合作算是正式开始了。":"这一关也没把你们拆散。"}</p><button data-next>${hasNext?"下一关":"回到选关"}</button><button data-home style="background:#e2e8f0;color:#0f172a">返回主页</button></section>`;state.root.appendChild(wrap);
    listen(wrap.querySelector("[data-next]"),"click",()=>hasNext?startLevel(state.currentLevel+1):renderHome());
    listen(wrap.querySelector("[data-home]"),"click",renderHome);
  }

  async function mount(container,roche){
    state.roche=roche;state.container=container;state.selectedCharacter=await loadCharacter();
    const save=await storageGet(SAVE_KEY,{unlocked:1,deaths:0});state.unlocked=Math.max(1,Number(save?.unlocked)||1);state.deaths=Number(save?.deaths)||0;
    injectStyle();container.replaceChildren();const root=document.createElement("div");root.className="xmcoop";container.appendChild(root);state.root=root;renderHome();
    try{ if(screen.orientation?.lock && window.innerWidth>window.innerHeight) await screen.orientation.lock("landscape"); }catch{}
  }

  async function unmount(container){
    stopGame();clearTimeout(state.messageTimer);clearListeners();document.getElementById(STYLE_ID)?.remove();container?.replaceChildren?.();state.root=null;state.container=null;state.roche=null;
  }

  window.RochePlugin.register({
    id:PLUGIN_ID,
    name:"一起过关",
    version:"0.1.0",
    apps:[{id:APP_ID,name:"一起过关",icon:"gamepad",iconImage:"",mount,unmount}]
  });
})();
