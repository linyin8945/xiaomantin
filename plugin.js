(() => {
  "use strict";

  const PLUGIN_ID = "xiaomantin-coop";
  const APP_ID = "xiaomantin-coop-game";
  const STYLE_ID = "xiaomantin-coop-style";
  const SAVE_KEY = "coop-save-v0.2";

  const state = {
    roche: null,
    container: null,
    root: null,
    canvas: null,
    ctx: null,
    raf: 0,
    running: false,
    lastTime: 0,
    currentLevel: 0,
    levelWon: false,
    resetting: false,
    deaths: 0,
    unlocked: 1,
    selectedCharacter: null,
    characters: [],
    world: null,
    held: { left:false, right:false },
    jumpQueued: false,
    listeners: [],
    messageTimer: 0
  };

  const levels = [
    {
      name: "第一关 · 一起上去",
      hint: "左右移动，点右下角跳跃。队友会稳定跟着你，不会再乱撞。",
      width: 390,
      height: 1460,
      spawn: { user:[58,1310], char:[132,1310] },
      exit: { x:270, y:92, w:78, h:82 },
      platforms: [
        [0,1390,390,70], [24,1260,160,24], [205,1140,160,24],
        [36,1018,155,24], [210,895,155,24], [28,770,158,24],
        [205,645,158,24], [36,520,155,24], [208,395,155,24],
        [34,270,158,24], [216,165,150,24]
      ],
      hazards: [[176,1370,44,20],[176,998,30,20],[176,750,30,20]],
      pressure: { x:250, y:375, w:54, h:18 },
      door: { x:188, y:165, w:24, h:125 },
      key: { x:87, y:228, r:13 },
      requireKey: true
    },
    {
      name: "第二关 · 分开一下",
      hint: "你走上方，队友会在需要时回去踩住机关。",
      width: 390,
      height: 1600,
      spawn: { user:[58,1450], char:[132,1450] },
      exit: { x:34, y:90, w:82, h:84 },
      platforms: [
        [0,1530,390,70],[30,1400,150,24],[210,1275,150,24],[32,1150,150,24],
        [208,1025,150,24],[34,900,150,24],[210,775,150,24],[35,650,150,24],
        [208,525,150,24],[34,400,150,24],[210,275,150,24],[28,165,150,24]
      ],
      hazards: [[170,1510,50,20],[173,1130,44,20],[173,880,44,20]],
      pressure: { x:74, y:380, w:56, h:18 },
      door: { x:186, y:165, w:24, h:120 },
      key: { x:285, y:235, r:13 },
      requireKey: true
    },
    {
      name: "第三关 · 别丢下我",
      hint: "最后一关机关更密，但队友不会因为碰刺让你整局重开。",
      width: 390,
      height: 1760,
      spawn: { user:[58,1610], char:[132,1610] },
      exit: { x:258, y:90, w:88, h:84 },
      platforms: [
        [0,1690,390,70],[28,1560,150,24],[210,1435,150,24],[34,1310,150,24],
        [210,1185,150,24],[30,1060,150,24],[210,935,150,24],[34,810,150,24],
        [210,685,150,24],[30,560,150,24],[210,435,150,24],[34,310,150,24],
        [215,190,150,24]
      ],
      hazards: [[173,1670,44,20],[173,1290,40,20],[173,1040,40,20],[173,790,40,20]],
      pressure: { x:252, y:415, w:56, h:18 },
      door: { x:188, y:190, w:24, h:120 },
      key: { x:91, y:268, r:13 },
      requireKey: true
    }
  ];

  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[ch]));
  const listen = (el,type,fn,opts) => { if(!el) return; el.addEventListener(type,fn,opts); state.listeners.push(()=>el.removeEventListener(type,fn,opts)); };
  const clearListeners = () => state.listeners.splice(0).forEach(fn=>{ try{fn();}catch{} });
  const storageGet = async (key,fallback) => { try { return (await state.roche?.storage?.get?.(key)) ?? fallback; } catch { return fallback; } };
  const storageSet = async (key,value) => { try { await state.roche?.storage?.set?.(key,value); } catch {} };

  async function loadCharacters(){
    try{
      const r = await state.roche?.character?.list?.();
      state.characters = (Array.isArray(r) ? r : (r?.items || r?.characters || [])).filter(Boolean);
    }catch{ state.characters = []; }
  }

  function injectStyle(){
    document.getElementById(STYLE_ID)?.remove();
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .xmcoop{position:relative;width:100%;height:100%;min-height:100%;overflow:hidden;background:#fffaf2;color:#514b56;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
      .xmcoop *{box-sizing:border-box}.xmcoop button{font:inherit;-webkit-tap-highlight-color:transparent}
      .xm-home{position:absolute;inset:0;overflow:auto;background:linear-gradient(#fffaf2,#fff5e8 42%,#eef8ea);padding:calc(16px + env(safe-area-inset-top)) 16px calc(26px + env(safe-area-inset-bottom))}
      .xm-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}.xm-back{width:42px;height:42px;border:1px solid #eadfd6;border-radius:15px;background:rgba(255,255,255,.82);font-size:22px;color:#665d65}.xm-top-title{font-size:13px;font-weight:700;letter-spacing:.08em}.xm-placeholder{width:42px}
      .xm-hero{padding:20px 18px;border:1px solid #eadfd6;border-radius:28px;background:rgba(255,255,255,.78);box-shadow:0 16px 45px rgba(171,139,117,.1)}.xm-kicker{font-size:10px;letter-spacing:.18em;color:#b58f78;font-weight:700}.xm-title{font-family:"Songti SC",serif;font-size:34px;margin:4px 0 6px}.xm-sub{font-size:12px;line-height:1.7;color:#81777e}
      .xm-duo-card{margin-top:14px;padding:14px;border:1px solid #eaded2;border-radius:22px;background:#fffdfa;display:flex;align-items:center;gap:10px}.xm-duo-avatar{width:50px;height:50px;border-radius:18px;background:linear-gradient(145deg,#ffd7c6,#f6b7bb);display:grid;place-items:center;overflow:hidden;font-weight:800;color:#fff}.xm-duo-avatar.char{background:linear-gradient(145deg,#d8e9ff,#a9c6f5)}.xm-duo-avatar img{width:100%;height:100%;object-fit:cover}.xm-duo-info{flex:1;min-width:0}.xm-duo-info b{display:block;font-size:13px}.xm-duo-info span{display:block;margin-top:3px;font-size:10px;color:#9a8f95}.xm-choose{border:0;border-radius:13px;background:#f2ebe5;color:#6e6268;font-size:11px;padding:9px 11px}.xm-plus{font-size:16px;color:#c9a79e}
      .xm-section-title{font-size:12px;font-weight:700;margin:18px 4px 9px}.xm-levels{display:grid;gap:10px}.xm-level{width:100%;border:1px solid #eadfd7;border-radius:20px;background:rgba(255,255,255,.84);padding:14px;text-align:left;color:#5e555b}.xm-level:disabled{opacity:.42}.xm-level b{display:block;font-size:13px}.xm-level span{display:block;font-size:10px;line-height:1.5;color:#968a90;margin-top:5px}.xm-start{width:100%;margin-top:13px;border:0;border-radius:18px;background:#78a27b;color:white;font-weight:800;padding:14px}.xm-start:disabled{background:#c9d3c6}
      .xm-modal{position:absolute;inset:0;z-index:70;background:rgba(92,76,77,.18);backdrop-filter:blur(5px);display:flex;align-items:flex-end}.xm-sheet{width:100%;max-height:74%;overflow:auto;background:#fffdf8;border-radius:28px 28px 0 0;padding:10px 16px calc(22px + env(safe-area-inset-bottom))}.xm-handle{width:38px;height:5px;border-radius:999px;background:#e7dcd5;margin:0 auto 12px}.xm-sheet h2{font-size:18px;margin:0 0 4px}.xm-sheet p{font-size:11px;color:#9b8f94;margin:0 0 12px}.xm-char-list{display:grid;gap:9px}.xm-char-row{display:flex;align-items:center;gap:10px;border:1px solid #eee3dc;background:#fffaf6;border-radius:17px;padding:10px;width:100%;text-align:left;color:#5b5358}.xm-char-row img,.xm-char-fallback{width:46px;height:46px;border-radius:16px;object-fit:cover;background:#d8e9ff;display:grid;place-items:center;font-weight:800;color:#6f86a8}.xm-char-row b{display:block;font-size:13px}.xm-char-row span{display:block;font-size:10px;color:#9e9398;margin-top:3px}
      .xm-game{position:absolute;inset:0;background:#f8f8ed}.xm-canvas{display:block;width:100%;height:100%;touch-action:none}.xm-game-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:calc(10px + env(safe-area-inset-top)) 12px 8px;pointer-events:none;z-index:20}.xm-game-back{pointer-events:auto;width:40px;height:40px;border:1px solid rgba(112,109,101,.14);border-radius:14px;background:rgba(255,255,255,.86);color:#615b61;font-size:20px}.xm-hud{padding:8px 11px;border:1px solid rgba(112,109,101,.12);border-radius:999px;background:rgba(255,255,255,.84);font-size:10px;color:#6f686d}
      .xm-msg{position:absolute;left:50%;top:calc(62px + env(safe-area-inset-top));transform:translateX(-50%);max-width:78%;padding:9px 12px;border-radius:14px;background:rgba(255,253,248,.96);border:1px solid #ebdfd7;font-size:11px;color:#756a70;opacity:0;transition:.18s;pointer-events:none;text-align:center;z-index:21}.xm-msg.show{opacity:1}
      .xm-controls{position:absolute;left:0;right:0;bottom:0;height:132px;pointer-events:none;z-index:25}.xm-left-controls{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(22px,env(safe-area-inset-bottom));display:flex;gap:12px;pointer-events:auto}.xm-right-controls{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));pointer-events:auto}.xm-btn{width:68px;height:68px;border-radius:24px;border:1px solid rgba(107,115,100,.16);background:rgba(255,255,255,.92);color:#61715f;font-size:28px;font-weight:800;box-shadow:0 10px 24px rgba(98,113,91,.14);touch-action:none}.xm-btn.jump{width:72px;height:72px;border-radius:26px;background:#fff0e6;color:#bd7d72}.xm-btn.is-down{transform:scale(.92);background:#e7f1df}
      .xm-win{position:absolute;inset:0;z-index:60;display:grid;place-items:center;padding:22px;background:rgba(252,247,238,.78);backdrop-filter:blur(8px)}.xm-win-card{width:100%;max-width:330px;padding:22px;border:1px solid #eadfd7;border-radius:26px;background:#fffdf8;text-align:center}.xm-win-card h2{margin:0 0 7px;font-size:22px}.xm-win-card p{font-size:11px;line-height:1.7;color:#8d8288}.xm-win-card button{width:100%;border:0;border-radius:15px;padding:12px;margin-top:8px;background:#78a27b;color:#fff;font-weight:700}.xm-win-card button.alt{background:#efe8e2;color:#655c62}
    `;
    document.head.appendChild(style);
  }

  function avatarMarkup(char, cls=""){
    const name = char?.handle || char?.name || "Char";
    return `<div class="xm-duo-avatar ${cls}">${char?.avatar ? `<img src="${esc(char.avatar)}" alt="">` : esc(name.slice(0,1).toUpperCase())}</div>`;
  }

  function renderHome(){
    stopGame(); clearListeners();
    const char = state.selectedCharacter;
    const charName = char ? (char.handle || char.name || "Char") : "还没有选择队友";
    state.root.innerHTML = `<div class="xm-home">
      <div class="xm-top"><button class="xm-back" data-close>‹</button><div class="xm-top-title">一起过关</div><div class="xm-placeholder"></div></div>
      <section class="xm-hero"><div class="xm-kicker">CO-OP ADVENTURE</div><h1 class="xm-title">一起过关</h1><div class="xm-sub">竖屏双人合作闯关。你控制自己的小团子，Char 是合作队友。现在移动和跳跃都按手机触控重新做过。</div></section>
      <div class="xm-duo-card">${avatarMarkup(null)}<div class="xm-plus">＋</div>${avatarMarkup(char,"char")}<div class="xm-duo-info"><b>${esc(charName)}</b><span>${char ? "当前合作队友 · 可以更换" : "先选一个 Char 才能开始"}</span></div><button class="xm-choose" data-choose>${char ? "更换" : "选择"}</button></div>
      <div class="xm-section-title">关卡</div>
      <div class="xm-levels">${levels.map((lv,i)=>`<button class="xm-level" data-level="${i}" ${(!char || i>=state.unlocked)?"disabled":""}><b>${esc(lv.name)}</b><span>${i<state.unlocked?esc(lv.hint):"尚未解锁"}</span></button>`).join("")}</div>
      <button class="xm-start" data-start ${char?"":"disabled"}>${char?"继续闯关":"先选择队友"}</button>
    </div>`;
    listen(state.root.querySelector("[data-close]"),"click",()=>state.roche?.ui?.closeApp?.());
    listen(state.root.querySelector("[data-choose]"),"click",openCharacterPicker);
    state.root.querySelectorAll("[data-level]").forEach(btn=>listen(btn,"click",()=>startLevel(Number(btn.dataset.level))));
    listen(state.root.querySelector("[data-start]"),"click",()=>startLevel(Math.max(0,Math.min(state.unlocked-1,levels.length-1))));
  }

  function openCharacterPicker(){
    const modal = document.createElement("div"); modal.className="xm-modal";
    modal.innerHTML = `<section class="xm-sheet"><div class="xm-handle"></div><h2>选择合作队友</h2><p>只有你点选后，角色才会进入游戏。</p><div class="xm-char-list">${state.characters.length ? state.characters.map((c,i)=>{const n=c.handle||c.name||`角色 ${i+1}`;return `<button class="xm-char-row" data-char="${i}">${c.avatar?`<img src="${esc(c.avatar)}" alt="">`:`<span class="xm-char-fallback">${esc(n.slice(0,1))}</span>`}<span><b>${esc(n)}</b><span>${esc(c.bio||c.name||"Roche 角色")}</span></span></button>`;}).join("") : `<div style="padding:24px;text-align:center;font-size:12px;color:#968a90">没有读取到可用角色。</div>`}</div></section>`;
    state.root.appendChild(modal);
    modal.querySelectorAll("[data-char]").forEach(btn=>listen(btn,"click",async()=>{state.selectedCharacter=state.characters[Number(btn.dataset.char)]||null;await storageSet(SAVE_KEY,{unlocked:state.unlocked,deaths:state.deaths,selectedCharacterId:state.selectedCharacter?.id||state.selectedCharacter?.characterId||""});modal.remove();renderHome();}));
    listen(modal,"click",e=>{if(e.target===modal)modal.remove();});
  }

  function makePlayer(x,y,type){
    return {x,y,w:44,h:58,vx:0,vy:0,speed:type==="user"?185:145,jump:470,onGround:false,type,atExit:false,aiJumpCooldown:0,lastSafeX:x,lastSafeY:y};
  }

  function startLevel(index){
    if(!state.selectedCharacter) return openCharacterPicker();
    stopGame(); clearListeners();
    state.currentLevel=index; state.levelWon=false; state.resetting=false; state.jumpQueued=false; state.held={left:false,right:false};
    const lv=levels[index];
    state.world={level:lv,user:makePlayer(...lv.spawn.user,"user"),char:makePlayer(...lv.spawn.char,"char"),keyCollected:false,pressureOn:false,cameraY:Math.max(0,lv.height-760),charTargetLock:0};
    state.root.innerHTML=`<div class="xm-game"><canvas class="xm-canvas"></canvas><div class="xm-game-top"><button class="xm-game-back" data-home>‹</button><div class="xm-hud">${esc(lv.name)} · 失败 ${state.deaths} 次</div></div><div class="xm-msg"></div><div class="xm-controls"><div class="xm-left-controls"><button class="xm-btn" data-control="left">←</button><button class="xm-btn" data-control="right">→</button></div><div class="xm-right-controls"><button class="xm-btn jump" data-control="jump">↑</button></div></div></div>`;
    state.canvas=state.root.querySelector("canvas"); state.ctx=state.canvas.getContext("2d"); resizeCanvas(); bindGameControls();
    listen(state.root.querySelector("[data-home]"),"click",renderHome);
    showMessage(lv.hint,2200); state.running=true; state.lastTime=performance.now(); state.raf=requestAnimationFrame(loop);
  }

  function bindGameControls(){
    const pressMove=(key,down,btn)=>{state.held[key]=down;btn?.classList.toggle("is-down",down);};
    state.root.querySelectorAll('[data-control="left"],[data-control="right"]').forEach(btn=>{
      const key=btn.dataset.control;
      listen(btn,"pointerdown",e=>{e.preventDefault();try{btn.setPointerCapture(e.pointerId);}catch{}pressMove(key,true,btn);},{passive:false});
      const up=e=>{e?.preventDefault?.();pressMove(key,false,btn);};
      listen(btn,"pointerup",up,{passive:false}); listen(btn,"pointercancel",up,{passive:false});
      listen(btn,"touchstart",e=>{e.preventDefault();pressMove(key,true,btn);},{passive:false});
      listen(btn,"touchend",e=>{e.preventDefault();pressMove(key,false,btn);},{passive:false});
    });
    const jumpBtn=state.root.querySelector('[data-control="jump"]');
    const queueJump=e=>{e.preventDefault();state.jumpQueued=true;jumpBtn.classList.add("is-down");setTimeout(()=>jumpBtn?.classList.remove("is-down"),90);};
    listen(jumpBtn,"pointerdown",queueJump,{passive:false}); listen(jumpBtn,"touchstart",queueJump,{passive:false});
    const kd=e=>{if(e.key==="ArrowLeft")state.held.left=true;if(e.key==="ArrowRight")state.held.right=true;if(e.key==="ArrowUp"||e.key===" ")state.jumpQueued=true;};
    const ku=e=>{if(e.key==="ArrowLeft")state.held.left=false;if(e.key==="ArrowRight")state.held.right=false;};
    listen(window,"keydown",kd);listen(window,"keyup",ku);listen(window,"resize",resizeCanvas);
  }

  function resizeCanvas(){
    if(!state.canvas)return; const r=state.canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);state.canvas.width=Math.max(1,Math.floor(r.width*dpr));state.canvas.height=Math.max(1,Math.floor(r.height*dpr));state.canvas._dpr=dpr;state.canvas._cw=r.width;state.canvas._ch=r.height;
  }

  const rects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  function solids(w){const arr=w.level.platforms.map(p=>({x:p[0],y:p[1],w:p[2],h:p[3]}));if(!w.pressureOn)arr.push(w.level.door);return arr;}

  function movePlayer(p,dt,w,input,jump){
    p.vx=input*p.speed; p.vy+=1120*dt;
    if(jump&&p.onGround){p.vy=-p.jump;p.onGround=false;}
    p.x+=p.vx*dt;
    for(const s of solids(w))if(rects(p,s)){if(p.vx>0)p.x=s.x-p.w;else if(p.vx<0)p.x=s.x+s.w;}
    p.y+=p.vy*dt;p.onGround=false;
    for(const s of solids(w))if(rects(p,s)){if(p.vy>0){p.y=s.y-p.h;p.vy=0;p.onGround=true;p.lastSafeX=p.x;p.lastSafeY=p.y;}else if(p.vy<0){p.y=s.y+s.h;p.vy=0;}}
    p.x=Math.max(0,Math.min(w.level.width-p.w,p.x));
  }

  function nextPlatformAbove(p,w){
    const feet=p.y+p.h;
    return w.level.platforms.map(a=>({x:a[0],y:a[1],w:a[2],h:a[3]})).filter(s=>s.y<feet-35&&s.y>feet-180).sort((a,b)=>b.y-a.y)[0]||null;
  }

  function aiInput(w,dt){
    const c=w.char,u=w.user,lv=w.level;c.aiJumpCooldown=Math.max(0,c.aiJumpCooldown-dt);
    let targetX=u.x;
    if(u.y < lv.door.y+160 && !w.pressureOn) targetX=lv.pressure.x+lv.pressure.w/2-c.w/2;
    else if(w.pressureOn && u.y < lv.door.y+170) targetX=lv.pressure.x+lv.pressure.w/2-c.w/2;
    else {
      const above=nextPlatformAbove(c,w);
      if(u.y<c.y-65&&above) targetX=Math.max(above.x+10,Math.min(above.x+above.w-c.w-10,u.x));
      else targetX=u.x+(u.x>195?-55:55);
    }
    const dx=targetX-c.x; let dir=Math.abs(dx)<18?0:(dx>0?1:-1); let jump=false;
    const above=nextPlatformAbove(c,w);
    if(c.onGround&&c.aiJumpCooldown===0&&above&&u.y<c.y-45){
      const desired=Math.max(above.x+8,Math.min(above.x+above.w-c.w-8,targetX));
      if(Math.abs(c.x-desired)<40){jump=true;c.aiJumpCooldown=.55;}else dir=desired>c.x?1:-1;
    }
    return{dir,jump};
  }

  function respawnChar(w){w.char.x=Math.max(10,Math.min(w.level.width-w.char.w,w.user.x+58));w.char.y=Math.max(40,w.user.y-8);w.char.vx=0;w.char.vy=0;showMessage("队友重新跟上来了",650);}

  function update(dt){
    const w=state.world;if(!w||state.levelWon)return;
    const dir=(state.held.right?1:0)-(state.held.left?1:0);const jump=state.jumpQueued;state.jumpQueued=false;
    movePlayer(w.user,dt,w,dir,jump);
    const ai=aiInput(w,dt);movePlayer(w.char,dt,w,ai.dir,ai.jump);

    const pr=w.level.pressure;w.pressureOn=rects(w.char,{x:pr.x,y:pr.y-8,w:pr.w,h:pr.h+16})||rects(w.user,{x:pr.x,y:pr.y-8,w:pr.w,h:pr.h+16});
    const k=w.level.key;if(!w.keyCollected){const kr={x:k.x-k.r,y:k.y-k.r,w:k.r*2,h:k.r*2};if(rects(w.user,kr)||rects(w.char,kr)){w.keyCollected=true;showMessage("钥匙拿到了！",900);}}

    for(const hz of w.level.hazards){const h={x:hz[0],y:hz[1],w:hz[2],h:hz[3]};if(rects(w.user,h))return killAndReset("你碰到刺啦");if(rects(w.char,h))respawnChar(w);}
    if(w.user.y>w.level.height+120)return killAndReset("掉下去了");if(w.char.y>w.level.height+120)respawnChar(w);
    if(Math.abs(w.char.y-w.user.y)>340)respawnChar(w);

    const ex=w.level.exit;w.user.atExit=rects(w.user,ex);w.char.atExit=rects(w.char,ex);if(w.user.atExit&&w.char.atExit&&(!w.level.requireKey||w.keyCollected))winLevel();
    else if(w.user.atExit&&!w.char.atExit)showMessage("等等队友，两个人一起到门口",700);

    const ch=state.canvas?._ch||760;const maxY=Math.max(0,w.level.height-ch);const target=Math.max(0,Math.min(maxY,w.user.y-ch*.68));w.cameraY+=(target-w.cameraY)*Math.min(1,dt*5.5);
  }

  function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function render(){
    const c=state.canvas,ctx=state.ctx,w=state.world;if(!c||!ctx||!w)return;const dpr=c._dpr||1,cw=c._cw||390,ch=c._ch||760;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
    const bg=ctx.createLinearGradient(0,0,0,ch);bg.addColorStop(0,"#fff8e8");bg.addColorStop(.52,"#f8fae9");bg.addColorStop(1,"#eaf7e7");ctx.fillStyle=bg;ctx.fillRect(0,0,cw,ch);
    ctx.save();ctx.translate(0,-w.cameraY);
    ctx.globalAlpha=.6;for(let i=0;i<24;i++){ctx.fillStyle=i%2?"#f5cbd0":"#ffffff";ctx.beginPath();ctx.arc((i*73)%390,80+(i*137)%w.level.height,3+(i%2),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    for(const p of w.level.platforms){ctx.fillStyle="#d8c5a5";roundRect(ctx,p[0],p[1],p[2],p[3],9);ctx.fillStyle="#82b77c";roundRect(ctx,p[0],p[1]-7,p[2],9,7);for(let x=p[0]+14;x<p[0]+p[2]-8;x+=32){ctx.fillStyle="#f0bfc5";ctx.beginPath();ctx.arc(x,p[1]-13,3,0,Math.PI*2);ctx.fill();}}
    for(const h of w.level.hazards){ctx.fillStyle="#ef9aa3";for(let x=h[0];x<h[0]+h[2];x+=16){ctx.beginPath();ctx.moveTo(x,h[1]+h[3]);ctx.lineTo(x+8,h[1]);ctx.lineTo(x+16,h[1]+h[3]);ctx.fill();}}
    const pr=w.level.pressure;ctx.fillStyle=w.pressureOn?"#86b77d":"#f0c36d";roundRect(ctx,pr.x,pr.y,pr.w,pr.h,7);
    if(!w.pressureOn){const d=w.level.door;ctx.fillStyle="#b8a6d8";roundRect(ctx,d.x,d.y,d.w,d.h,9);}
    if(!w.keyCollected){const k=w.level.key;ctx.strokeStyle="#e3b547";ctx.lineWidth=5;ctx.beginPath();ctx.arc(k.x,k.y,9,0,Math.PI*2);ctx.moveTo(k.x+9,k.y);ctx.lineTo(k.x+27,k.y);ctx.stroke();}
    const ex=w.level.exit;ctx.fillStyle="#fffdf8";roundRect(ctx,ex.x,ex.y,ex.w,ex.h,20);ctx.strokeStyle="#78a27b";ctx.lineWidth=4;ctx.strokeRect(ex.x+8,ex.y+8,ex.w-16,ex.h-16);
    drawPlayer(ctx,w.char,"char");drawPlayer(ctx,w.user,"user");ctx.restore();
  }

  function drawPlayer(ctx,p,type){
    const isUser=type==="user",body=isUser?"#f3a9b5":"#a9c6f4",hood=isUser?"#ffd0d6":"#d3e2ff";ctx.save();ctx.translate(p.x,p.y);
    ctx.fillStyle="rgba(99,91,90,.12)";ctx.beginPath();ctx.ellipse(p.w/2,p.h+4,20,6,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=hood;ctx.beginPath();ctx.arc(10,11,11,0,Math.PI*2);ctx.arc(p.w-10,11,11,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=body;roundRect(ctx,2,8,p.w-4,p.h-10,18);
    ctx.fillStyle="#fffaf5";ctx.beginPath();ctx.arc(p.w/2,25,15,0,Math.PI*2);ctx.fill();ctx.fillStyle="#5f5960";ctx.beginPath();ctx.arc(p.w/2-6,23,2.2,0,Math.PI*2);ctx.arc(p.w/2+6,23,2.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#5f5960";ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(p.w/2,28,5,0.12*Math.PI,.88*Math.PI);ctx.stroke();
    ctx.fillStyle="#665f65";ctx.font="600 10px -apple-system,sans-serif";const label=isUser?"你":(state.selectedCharacter?.handle||state.selectedCharacter?.name||"队友");ctx.textAlign="center";ctx.fillText(label,p.w/2,-7);ctx.restore();
  }

  function loop(now){if(!state.running)return;const dt=Math.min(.025,(now-state.lastTime)/1000||.016);state.lastTime=now;update(dt);render();state.raf=requestAnimationFrame(loop);}
  function stopGame(){state.running=false;cancelAnimationFrame(state.raf);state.raf=0;state.held={left:false,right:false};state.jumpQueued=false;}
  function showMessage(msg,ms=1200){clearTimeout(state.messageTimer);const el=state.root?.querySelector(".xm-msg");if(!el)return;el.textContent=msg;el.classList.add("show");state.messageTimer=setTimeout(()=>el.classList.remove("show"),ms);}
  function killAndReset(reason){if(state.resetting)return;state.resetting=true;state.deaths++;showMessage(reason,500);setTimeout(()=>{state.resetting=false;startLevel(state.currentLevel);},520);}

  async function winLevel(){
    if(state.levelWon)return;state.levelWon=true;stopGame();state.unlocked=Math.max(state.unlocked,Math.min(levels.length,state.currentLevel+2));await storageSet(SAVE_KEY,{unlocked:state.unlocked,deaths:state.deaths,selectedCharacterId:state.selectedCharacter?.id||state.selectedCharacter?.characterId||""});const charName=state.selectedCharacter?.handle||state.selectedCharacter?.name||"队友",hasNext=state.currentLevel<levels.length-1;const wrap=document.createElement("div");wrap.className="xm-win";wrap.innerHTML=`<section class="xm-win-card"><h2>过关啦</h2><p>你和 ${esc(charName)} 一起到达了终点。</p><button data-next>${hasNext?"下一关":"回到选关"}</button><button class="alt" data-home>返回主页</button></section>`;state.root.appendChild(wrap);listen(wrap.querySelector("[data-next]"),"click",()=>hasNext?startLevel(state.currentLevel+1):renderHome());listen(wrap.querySelector("[data-home]"),"click",renderHome);
  }

  async function mount(container,roche){
    state.roche=roche;state.container=container;await loadCharacters();const save=await storageGet(SAVE_KEY,{unlocked:1,deaths:0,selectedCharacterId:""});state.unlocked=Math.max(1,Number(save?.unlocked)||1);state.deaths=Number(save?.deaths)||0;const savedId=String(save?.selectedCharacterId||"");state.selectedCharacter=savedId?state.characters.find(c=>String(c.id||c.characterId||"")===savedId)||null:null;injectStyle();container.replaceChildren();state.root=document.createElement("div");state.root.className="xmcoop";container.appendChild(state.root);renderHome();
  }
  async function unmount(container){stopGame();clearTimeout(state.messageTimer);clearListeners();document.getElementById(STYLE_ID)?.remove();container?.replaceChildren?.();state.root=null;state.container=null;state.roche=null;}

  window.RochePlugin.register({id:PLUGIN_ID,name:"一起过关",version:"0.2.1",apps:[{id:APP_ID,name:"一起过关",icon:"gamepad",iconImage:"",mount,unmount}]});
})();