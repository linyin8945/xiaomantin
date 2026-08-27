(() => {
  "use strict";

  const PLUGIN_ID = "xiaomantin-coop";
  const APP_ID = "xiaomantin-coop-game";
  const STYLE_ID = "xiaomantin-coop-style";
  const SAVE_KEY = "coop-save-v0.2";

  const state = {
    roche:null, container:null, root:null, canvas:null, ctx:null,
    raf:0, running:false, lastTime:0, currentLevel:0, levelWon:false,
    deaths:0, unlocked:1, selectedCharacter:null, characters:[], world:null,
    keys:{left:false,right:false,jump:false}, touch:{left:false,right:false,jump:false},
    listeners:[], messageTimer:0, resetting:false
  };

  const levels = [
    {
      name:"第一关 · 一起上去", hint:"先往上走。门前需要一个人踩住花朵机关。",
      width:390, height:1560,
      spawn:{user:[74,1400],char:[142,1400]}, exit:{x:270,y:110,w:78,h:82},
      platforms:[[0,1480,390,80],[25,1345,150,22],[215,1230,145,22],[42,1095,145,22],[205,965,155,22],[28,825,145,22],[215,690,145,22],[42,550,150,22],[210,410,150,22],[40,275,155,22],[220,190,145,22]],
      hazards:[[176,1460,48,20],[175,1075,30,20],[175,805,38,20],[175,530,35,20]],
      pressure:{x:246,y:390,w:55,h:18}, door:{x:185,y:190,w:24,h:130}, key:{x:92,y:235,r:14}, requireKey:true
    },
    {
      name:"第二关 · 分开一下", hint:"有些路不在同一边。别急，等队友跟上。",
      width:390, height:1720,
      spawn:{user:[66,1560],char:[138,1560]}, exit:{x:34,y:100,w:82,h:84},
      platforms:[[0,1640,390,80],[30,1510,135,22],[220,1390,140,22],[32,1260,135,22],[218,1125,142,22],[35,985,138,22],[212,845,150,22],[38,705,142,22],[214,565,146,22],[34,430,145,22],[215,295,145,22],[28,185,148,22]],
      hazards:[[165,1620,55,20],[170,1240,48,20],[170,965,42,20],[172,685,42,20],[176,410,38,20]],
      pressure:{x:77,y:410,w:58,h:18}, door:{x:185,y:185,w:24,h:120}, key:{x:285,y:250,r:14}, requireKey:true
    },
    {
      name:"第三关 · 别丢下我", hint:"最后一段机关更密。两个人都到门口才算赢。",
      width:390, height:1900,
      spawn:{user:[70,1740],char:[145,1740]}, exit:{x:255,y:92,w:90,h:86},
      platforms:[[0,1820,390,80],[28,1685,145,22],[215,1565,145,22],[35,1435,138,22],[220,1305,140,22],[28,1170,150,22],[212,1035,150,22],[35,900,142,22],[218,765,142,22],[30,630,145,22],[212,495,148,22],[38,360,142,22],[218,230,145,22],[30,175,145,22]],
      hazards:[[175,1800,40,20],[172,1415,45,20],[174,1150,38,20],[175,880,42,20],[175,610,37,20],[176,340,40,20]],
      pressure:{x:248,y:475,w:58,h:18}, door:{x:185,y:175,w:24,h:120}, key:{x:95,y:315,r:14}, requireKey:true
    }
  ];

  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[ch]));
  const listen=(el,type,fn,opts)=>{if(!el)return;el.addEventListener(type,fn,opts);state.listeners.push(()=>el.removeEventListener(type,fn,opts));};
  const clearListeners=()=>state.listeners.splice(0).forEach(fn=>{try{fn();}catch{}});
  const storageGet=async(key,fallback)=>{try{return (await state.roche?.storage?.get?.(key)) ?? fallback;}catch{return fallback;}};
  const storageSet=async(key,value)=>{try{await state.roche?.storage?.set?.(key,value);}catch{}};

  async function loadCharacters(){
    try{
      const r = await state.roche?.character?.list?.();
      const list = Array.isArray(r) ? r : (r?.items || r?.characters || []);
      state.characters = list.filter(Boolean);
    }catch{state.characters=[];}
  }

  function injectStyle(){
    document.getElementById(STYLE_ID)?.remove();
    const style=document.createElement("style"); style.id=STYLE_ID;
    style.textContent=`
      .xmcoop{position:relative;width:100%;height:100%;min-height:100%;overflow:hidden;background:#fffaf2;color:#514b56;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
      .xmcoop *{box-sizing:border-box}.xmcoop button{font:inherit}
      .xm-home{position:absolute;inset:0;overflow:auto;background:linear-gradient(#fffaf2 0%,#fff4e4 38%,#edf8e8 100%);padding:calc(16px + env(safe-area-inset-top)) 16px calc(26px + env(safe-area-inset-bottom))}
      .xm-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}.xm-back{width:42px;height:42px;border:1px solid #eadfd6;border-radius:15px;background:rgba(255,255,255,.78);font-size:22px;color:#665d65}.xm-top-title{font-size:13px;font-weight:700;letter-spacing:.08em}.xm-placeholder{width:42px}
      .xm-hero{padding:20px 18px 18px;border:1px solid rgba(216,190,171,.45);border-radius:28px;background:rgba(255,255,255,.72);box-shadow:0 16px 45px rgba(171,139,117,.12);position:relative;overflow:hidden}.xm-hero:after{content:"";position:absolute;width:130px;height:130px;border-radius:50%;right:-45px;top:-50px;background:#f6dfcf;opacity:.55}.xm-kicker{font-size:10px;letter-spacing:.18em;color:#b58f78;font-weight:700}.xm-title{font-family:"Songti SC",serif;font-size:34px;margin:4px 0 6px;color:#51494f}.xm-sub{font-size:12px;line-height:1.7;color:#81777e;max-width:300px}
      .xm-duo-card{margin-top:14px;padding:14px;border:1px solid #eaded2;border-radius:22px;background:#fffdfa;display:flex;align-items:center;gap:12px}.xm-duo-avatar{width:54px;height:54px;border-radius:19px;background:linear-gradient(145deg,#ffd7c6,#f6b7bb);display:grid;place-items:center;overflow:hidden;font-weight:800;color:#fff;box-shadow:0 8px 20px rgba(203,145,145,.18)}.xm-duo-avatar.char{background:linear-gradient(145deg,#d8e9ff,#a9c6f5)}.xm-duo-avatar img{width:100%;height:100%;object-fit:cover}.xm-duo-info{flex:1;min-width:0}.xm-duo-info b{display:block;font-size:13px}.xm-duo-info span{display:block;margin-top:3px;font-size:10px;color:#9a8f95;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xm-choose{border:0;border-radius:13px;background:#f2ebe5;color:#6e6268;font-size:11px;padding:9px 11px}.xm-plus{font-size:16px;color:#c9a79e}
      .xm-section-title{font-size:12px;font-weight:700;margin:18px 4px 9px}.xm-levels{display:grid;gap:10px}.xm-level{width:100%;border:1px solid #eadfd7;border-radius:20px;background:rgba(255,255,255,.82);padding:14px;text-align:left;color:#5e555b}.xm-level:disabled{opacity:.42}.xm-level b{display:block;font-size:13px}.xm-level span{display:block;font-size:10px;line-height:1.5;color:#968a90;margin-top:5px}.xm-start{width:100%;margin-top:13px;border:0;border-radius:18px;background:#6f8f72;color:white;font-weight:800;padding:14px;box-shadow:0 10px 24px rgba(94,133,98,.18)}.xm-start:disabled{background:#c9d3c6;box-shadow:none}
      .xm-modal{position:absolute;inset:0;z-index:70;background:rgba(92,76,77,.18);backdrop-filter:blur(5px);display:flex;align-items:flex-end}.xm-sheet{width:100%;max-height:74%;overflow:auto;background:#fffdf8;border-radius:28px 28px 0 0;padding:10px 16px calc(22px + env(safe-area-inset-bottom));box-shadow:0 -22px 60px rgba(91,73,65,.16)}.xm-handle{width:38px;height:5px;border-radius:999px;background:#e7dcd5;margin:0 auto 12px}.xm-sheet h2{font-size:18px;margin:0 0 4px}.xm-sheet p{font-size:11px;color:#9b8f94;margin:0 0 12px}.xm-char-list{display:grid;gap:9px}.xm-char-row{display:flex;align-items:center;gap:10px;border:1px solid #eee3dc;background:#fffaf6;border-radius:17px;padding:10px;width:100%;text-align:left;color:#5b5358}.xm-char-row img,.xm-char-fallback{width:46px;height:46px;border-radius:16px;object-fit:cover;background:#d8e9ff;display:grid;place-items:center;font-weight:800;color:#6f86a8}.xm-char-row b{display:block;font-size:13px}.xm-char-row span{display:block;font-size:10px;color:#9e9398;margin-top:3px}
      .xm-game{position:absolute;inset:0;background:#f7fbef}.xm-canvas{display:block;width:100%;height:100%}.xm-game-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:calc(10px + env(safe-area-inset-top)) 12px 8px;pointer-events:none}.xm-game-back{pointer-events:auto;width:40px;height:40px;border:1px solid rgba(112,109,101,.14);border-radius:14px;background:rgba(255,255,255,.78);color:#615b61;font-size:20px;backdrop-filter:blur(10px)}.xm-hud{padding:8px 11px;border:1px solid rgba(112,109,101,.12);border-radius:999px;background:rgba(255,255,255,.76);font-size:10px;color:#6f686d;backdrop-filter:blur(10px)}
      .xm-msg{position:absolute;left:50%;top:calc(62px + env(safe-area-inset-top));transform:translateX(-50%);max-width:78%;padding:9px 12px;border-radius:14px;background:rgba(255,253,248,.92);border:1px solid #ebdfd7;font-size:11px;color:#756a70;opacity:0;transition:.2s;pointer-events:none;text-align:center;box-shadow:0 10px 24px rgba(118,98,88,.1)}.xm-msg.show{opacity:1}
      .xm-controls{position:absolute;left:0;right:0;bottom:0;height:118px;pointer-events:none;background:linear-gradient(transparent,rgba(248,249,239,.72))}.xm-left-controls{position:absolute;left:max(15px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));display:flex;gap:10px;pointer-events:auto}.xm-right-controls{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));pointer-events:auto}.xm-btn{width:58px;height:58px;border-radius:21px;border:1px solid rgba(107,115,100,.15);background:rgba(255,255,255,.8);color:#61715f;font-size:22px;font-weight:800;box-shadow:0 10px 24px rgba(98,113,91,.12);backdrop-filter:blur(12px)}.xm-btn.jump{width:64px;height:64px;border-radius:24px;background:rgba(255,238,224,.9);color:#b7796f}.xm-btn.is-down{transform:scale(.94);background:#e8f1df}
      .xm-win{position:absolute;inset:0;z-index:60;display:grid;place-items:center;padding:22px;background:rgba(252,247,238,.72);backdrop-filter:blur(8px)}.xm-win-card{width:100%;max-width:330px;padding:22px;border:1px solid #eadfd7;border-radius:26px;background:#fffdf8;text-align:center;box-shadow:0 24px 60px rgba(107,90,81,.15)}.xm-win-card h2{margin:0 0 7px;font-size:22px}.xm-win-card p{font-size:11px;line-height:1.7;color:#8d8288}.xm-win-card button{width:100%;border:0;border-radius:15px;padding:12px;margin-top:8px;background:#6f8f72;color:#fff;font-weight:700}.xm-win-card button.alt{background:#efe8e2;color:#655c62}
    `;
    document.head.appendChild(style);
  }

  function avatarMarkup(char, cls=""){
    const name=char?.handle||char?.name||"Char"; const img=char?.avatar;
    return `<div class="xm-duo-avatar ${cls}">${img?`<img src="${esc(img)}" alt="">`:esc(name.slice(0,1).toUpperCase())}</div>`;
  }

  function renderHome(){
    stopGame(); clearListeners();
    const char=state.selectedCharacter; const charName=char?(char.handle||char.name||"Char"):"还没有选择队友";
    state.root.innerHTML=`<div class="xm-home">
      <div class="xm-top"><button class="xm-back" data-close>‹</button><div class="xm-top-title">一起过关</div><div class="xm-placeholder"></div></div>
      <section class="xm-hero"><div class="xm-kicker">CO-OP ADVENTURE</div><h1 class="xm-title">一起过关</h1><div class="xm-sub">竖屏双人合作闯关。你控制自己的小团子，队友会跟着你、踩机关、拿钥匙，一起到达终点。</div></section>
      <div class="xm-duo-card">${avatarMarkup(null)}<div class="xm-plus">＋</div>${avatarMarkup(char,"char")}<div class="xm-duo-info"><b>${esc(charName)}</b><span>${char?"当前合作队友 · 随时可以更换":"先选一个 Char 才能开始游戏"}</span></div><button class="xm-choose" data-choose>${char?"更换":"选择"}</button></div>
      <div class="xm-section-title">关卡</div><div class="xm-levels">${levels.map((lv,i)=>`<button class="xm-level" data-level="${i}" ${i>=state.unlocked?"disabled":""}><b>${esc(lv.name)}</b><span>${i<state.unlocked?esc(lv.hint):"完成上一关后解锁"}</span></button>`).join("")}</div>
      <button class="xm-start" data-start ${char?"":"disabled"}>${char?`开始第 ${Math.min(state.unlocked,levels.length)} 关`:"先选择 Char"}</button>
    </div>`;
    listen(state.root.querySelector("[data-close]"),"click",()=>state.roche?.ui?.closeApp?.());
    listen(state.root.querySelector("[data-choose]"),"click",openCharacterPicker);
    state.root.querySelectorAll("[data-level]").forEach(btn=>listen(btn,"click",()=>{if(!state.selectedCharacter)return openCharacterPicker();startLevel(Number(btn.dataset.level));}));
    listen(state.root.querySelector("[data-start]"),"click",()=>{if(!state.selectedCharacter)return openCharacterPicker();startLevel(Math.max(0,Math.min(state.unlocked-1,levels.length-1)));});
  }

  function openCharacterPicker(){
    const modal=document.createElement("div"); modal.className="xm-modal";
    modal.innerHTML=`<section class="xm-sheet"><div class="xm-handle"></div><h2>选择你的队友</h2><p>这里不会自动替你选 Char。你点谁，谁才会进入游戏。</p><div class="xm-char-list">${state.characters.length?state.characters.map(c=>{const n=c.handle||c.name||"未命名角色";return `<button class="xm-char-row" data-char="${esc(c.id)}">${c.avatar?`<img src="${esc(c.avatar)}" alt="">`:`<div class="xm-char-fallback">${esc(n.slice(0,1))}</div>`}<div><b>${esc(n)}</b><span>${esc(c.bio||c.name||"")}</span></div></button>`;}).join(""):`<div class="xm-char-row"><div class="xm-char-fallback">?</div><div><b>没有读取到角色</b><span>请先在 Roche 中创建角色。</span></div></div>`}</div></section>`;
    state.root.appendChild(modal);
    listen(modal,"click",e=>{if(e.target===modal)modal.remove();});
    modal.querySelectorAll("[data-char]").forEach(btn=>listen(btn,"click",async()=>{const id=btn.dataset.char;state.selectedCharacter=state.characters.find(c=>String(c.id)===String(id))||null;await storageSet(SAVE_KEY,{unlocked:state.unlocked,deaths:state.deaths,characterId:state.selectedCharacter?.id||""});modal.remove();renderHome();}));
  }

  function makePlayer(x,y,type){return{x,y,w:46,h:58,vx:0,vy:0,speed:type==="char"?165:185,jump:520,onGround:false,type,atExit:false,facing:1};}

  function startLevel(index){
    clearListeners(); state.currentLevel=index; state.levelWon=false; state.resetting=false;
    const lv=levels[index]; state.world={level:lv,user:makePlayer(...lv.spawn.user,"user"),char:makePlayer(...lv.spawn.char,"char"),keyCollected:false,pressureOn:false,cameraY:Math.max(0,lv.height-(state.root.clientHeight||700)),lastUserY:lv.spawn.user[1]};
    state.root.innerHTML=`<div class="xm-game"><canvas class="xm-canvas"></canvas><div class="xm-game-top"><button class="xm-game-back" data-game-back>‹</button><div class="xm-hud">${esc(lv.name)} · 失败 ${state.deaths} 次</div></div><div class="xm-msg"></div><div class="xm-controls"><div class="xm-left-controls"><button class="xm-btn" data-control="left">←</button><button class="xm-btn" data-control="right">→</button></div><div class="xm-right-controls"><button class="xm-btn jump" data-control="jump">↑</button></div></div></div>`;
    state.canvas=state.root.querySelector("canvas"); state.ctx=state.canvas.getContext("2d");
    listen(state.root.querySelector("[data-game-back]"),"click",renderHome); bindControls(); resizeCanvas(); showMessage(lv.hint,2200);
    state.running=true;state.lastTime=performance.now();state.raf=requestAnimationFrame(loop);
  }

  function bindControls(){
    const set=(key,val,btn)=>{state.touch[key]=val;btn?.classList.toggle("is-down",val);};
    state.root.querySelectorAll("[data-control]").forEach(btn=>{const key=btn.dataset.control;listen(btn,"pointerdown",e=>{e.preventDefault();set(key,true,btn)});listen(btn,"pointerup",e=>{e.preventDefault();set(key,false,btn)});listen(btn,"pointercancel",()=>set(key,false,btn));listen(btn,"pointerleave",()=>set(key,false,btn));});
    listen(window,"resize",resizeCanvas);
  }

  function resizeCanvas(){if(!state.canvas)return;const r=state.canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);state.canvas.width=Math.max(1,Math.floor(r.width*dpr));state.canvas.height=Math.max(1,Math.floor(r.height*dpr));state.canvas._dpr=dpr;state.canvas._cw=r.width;state.canvas._ch=r.height;}
  const rects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  function solids(w){const arr=w.level.platforms.map(p=>({x:p[0],y:p[1],w:p[2],h:p[3]}));if(!w.pressureOn)arr.push(w.level.door);return arr;}

  function movePlayer(p,dt,w,inputX,jump){p.vx=inputX*p.speed;if(inputX)p.facing=inputX;p.vy+=1400*dt;if(jump&&p.onGround){p.vy=-p.jump;p.onGround=false;}p.x+=p.vx*dt;for(const s of solids(w))if(rects(p,s)){if(p.vx>0)p.x=s.x-p.w;else if(p.vx<0)p.x=s.x+s.w;}p.y+=p.vy*dt;p.onGround=false;for(const s of solids(w))if(rects(p,s)){if(p.vy>0){p.y=s.y-p.h;p.vy=0;p.onGround=true;}else if(p.vy<0){p.y=s.y+s.h;p.vy=0;}}p.x=Math.max(0,Math.min(w.level.width-p.w,p.x));if(p.y>w.level.height+120)return killAndReset("掉下去啦");for(const hz of w.level.hazards){const h={x:hz[0],y:hz[1],w:hz[2],h:hz[3]};if(rects(p,h))return killAndReset(p.type==="user"?"你碰到刺啦":"队友碰到刺啦");}}

  function aiInput(w){const c=w.char,u=w.user,lv=w.level;let tx=u.x+(u.x<195?58:-58);const nearPressure=Math.abs(u.y-lv.pressure.y)<210||u.y<lv.pressure.y;if(!w.pressureOn&&nearPressure&&u.y<lv.pressure.y+180)tx=lv.pressure.x+5;let dir=Math.abs(tx-c.x)<12?0:(tx>c.x?1:-1);let jump=false;if(c.onGround){const targetAbove=u.y<c.y-80||lv.pressure.y<c.y-60;const obstacle=solids(w).some(s=>dir>0?s.x>c.x&&s.x<c.x+78&&s.y<c.y+c.h:s.x+s.w<c.x+c.w&&s.x+s.w>c.x-78&&s.y<c.y+c.h);if(targetAbove||obstacle||Math.random()<.015)jump=true;}return{dir,jump};}

  function update(dt){const w=state.world;if(!w||state.levelWon)return;const left=state.keys.left||state.touch.left,right=state.keys.right||state.touch.right,jump=state.keys.jump||state.touch.jump;movePlayer(w.user,dt,w,(right?1:0)-(left?1:0),jump);state.keys.jump=false;state.touch.jump=false;const ai=aiInput(w);movePlayer(w.char,dt,w,ai.dir,ai.jump);const pr=w.level.pressure;w.pressureOn=rects(w.char,{x:pr.x,y:pr.y-8,w:pr.w,h:pr.h+14})||rects(w.user,{x:pr.x,y:pr.y-8,w:pr.w,h:pr.h+14});const k=w.level.key;if(!w.keyCollected){const kr={x:k.x-k.r,y:k.y-k.r,w:k.r*2,h:k.r*2};if(rects(w.user,kr)||rects(w.char,kr)){w.keyCollected=true;showMessage("拿到钥匙啦！",1100);}}const ex=w.level.exit;w.user.atExit=rects(w.user,ex);w.char.atExit=rects(w.char,ex);if(w.user.atExit&&w.char.atExit&&(!w.level.requireKey||w.keyCollected))winLevel();else if(w.user.atExit&&!w.char.atExit)showMessage("等等队友，两个人都要到。",900);const ch=state.canvas?._ch||700;const target=Math.max(0,Math.min(w.level.height-ch,w.user.y-ch*.55));w.cameraY+=(target-w.cameraY)*Math.min(1,dt*5);}

  function roundRect(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}

  function render(){const c=state.canvas,ctx=state.ctx,w=state.world;if(!c||!ctx||!w)return;const dpr=c._dpr||1,cw=c._cw||390,ch=c._ch||700;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);const sky=ctx.createLinearGradient(0,0,0,ch);sky.addColorStop(0,"#fff7e8");sky.addColorStop(.55,"#edf8e8");sky.addColorStop(1,"#e5f2dc");ctx.fillStyle=sky;ctx.fillRect(0,0,cw,ch);ctx.globalAlpha=.55;for(let i=0;i<15;i++){ctx.fillStyle=i%2?"#ffffff":"#f8dedd";ctx.beginPath();ctx.arc((i*97)%cw,55+(i*83)%Math.max(120,ch-180),2+(i%3),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;ctx.save();ctx.translate(0,-w.cameraY);
    for(const p of w.level.platforms){ctx.fillStyle="#d5c3a8";roundRect(ctx,p[0],p[1],p[2],p[3],10);ctx.fillStyle="#8fb67f";roundRect(ctx,p[0],p[1]-5,p[2],9,6);for(let x=p[0]+14;x<p[0]+p[2]-8;x+=34){ctx.fillStyle="#f6d7d2";ctx.beginPath();ctx.arc(x,p[1]-10,3,0,Math.PI*2);ctx.fill();}}
    for(const h of w.level.hazards){ctx.fillStyle="#e9a3a0";for(let x=h[0];x<h[0]+h[2];x+=16){ctx.beginPath();ctx.moveTo(x,h[1]+h[3]);ctx.lineTo(x+8,h[1]);ctx.lineTo(x+16,h[1]+h[3]);ctx.fill();}}
    const pr=w.level.pressure;ctx.fillStyle=w.pressureOn?"#91b982":"#f1c68f";roundRect(ctx,pr.x,pr.y,pr.w,pr.h,8);ctx.fillStyle="#fff6ea";ctx.font="14px sans-serif";ctx.fillText("✿",pr.x+19,pr.y+14);
    if(!w.pressureOn){const d=w.level.door;ctx.fillStyle="#c8a8cf";roundRect(ctx,d.x,d.y,d.w,d.h,10);ctx.fillStyle="#f5e9f6";ctx.fillRect(d.x+7,d.y+10,5,d.h-20);}
    if(!w.keyCollected){const k=w.level.key;ctx.strokeStyle="#d9aa52";ctx.lineWidth=5;ctx.beginPath();ctx.arc(k.x,k.y,9,0,Math.PI*2);ctx.moveTo(k.x+9,k.y);ctx.lineTo(k.x+25,k.y);ctx.lineTo(k.x+25,k.y+8);ctx.stroke();}
    const ex=w.level.exit;ctx.fillStyle="#fffdf7";roundRect(ctx,ex.x,ex.y,ex.w,ex.h,20);ctx.strokeStyle="#80aa80";ctx.lineWidth=4;ctx.strokeRect(ex.x+7,ex.y+7,ex.w-14,ex.h-14);ctx.fillStyle="#6f966f";ctx.font="bold 11px sans-serif";ctx.fillText("一起到这里",ex.x+10,ex.y+47);
    drawCutePlayer(ctx,w.char,false);drawCutePlayer(ctx,w.user,true);ctx.restore();}

  function drawCutePlayer(ctx,p,isUser){const charName=state.selectedCharacter?.handle||state.selectedCharacter?.name||"Char";const label=isUser?"你":charName;ctx.save();ctx.translate(p.x,p.y);const body=isUser?"#f4b9b8":"#a9c8ed",ear=isUser?"#ffd9d5":"#d8e9fa",ink="#5d5960";ctx.fillStyle="rgba(101,90,88,.12)";ctx.beginPath();ctx.ellipse(23,58,18,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=ear;ctx.beginPath();ctx.ellipse(12,10,10,16,-.35,0,Math.PI*2);ctx.ellipse(34,10,10,16,.35,0,Math.PI*2);ctx.fill();ctx.fillStyle=body;ctx.beginPath();ctx.arc(23,23,22,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fffaf7";ctx.beginPath();ctx.ellipse(23,28,17,14,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=ink;ctx.beginPath();ctx.arc(16,23,2.2,0,Math.PI*2);ctx.arc(30,23,2.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(23,29,5,0.1,Math.PI-.1);ctx.stroke();ctx.fillStyle=body;roundRect(ctx,8,39,30,18,9);ctx.fillStyle="#fff";ctx.font="bold 9px sans-serif";ctx.textAlign="center";ctx.fillText(isUser?"YOU":"AI",23,51);ctx.fillStyle="#6f666b";ctx.font="bold 10px sans-serif";ctx.fillText(label.length>6?label.slice(0,6)+"…":label,23,-8);ctx.restore();}

  function loop(now){if(!state.running)return;const dt=Math.min(.028,(now-state.lastTime)/1000||.016);state.lastTime=now;update(dt);render();state.raf=requestAnimationFrame(loop);}
  function stopGame(){state.running=false;cancelAnimationFrame(state.raf);state.raf=0;state.keys={left:false,right:false,jump:false};state.touch={left:false,right:false,jump:false};}
  function showMessage(msg,ms=1400){clearTimeout(state.messageTimer);const el=state.root?.querySelector(".xm-msg");if(!el)return;el.textContent=msg;el.classList.add("show");state.messageTimer=setTimeout(()=>el.classList.remove("show"),ms);}
  function killAndReset(reason){if(state.resetting)return;state.resetting=true;state.deaths++;showMessage(reason,700);setTimeout(()=>startLevel(state.currentLevel),650);}
  async function winLevel(){if(state.levelWon)return;state.levelWon=true;stopGame();state.unlocked=Math.max(state.unlocked,Math.min(levels.length,state.currentLevel+2));await storageSet(SAVE_KEY,{unlocked:state.unlocked,deaths:state.deaths,characterId:state.selectedCharacter?.id||""});const name=state.selectedCharacter?.handle||state.selectedCharacter?.name||"队友";const next=state.currentLevel<levels.length-1;const wrap=document.createElement("div");wrap.className="xm-win";wrap.innerHTML=`<section class="xm-win-card"><h2>一起过关啦</h2><p>你和 ${esc(name)} 都到达了终点。这一关算你们共同完成。</p><button data-next>${next?"下一关":"回到选关"}</button><button class="alt" data-home>返回主页</button></section>`;state.root.appendChild(wrap);listen(wrap.querySelector("[data-next]"),"click",()=>next?startLevel(state.currentLevel+1):renderHome());listen(wrap.querySelector("[data-home]"),"click",renderHome);}

  async function mount(container,roche){state.roche=roche;state.container=container;injectStyle();await loadCharacters();const save=await storageGet(SAVE_KEY,{unlocked:1,deaths:0,characterId:""});state.unlocked=Math.max(1,Number(save?.unlocked)||1);state.deaths=Number(save?.deaths)||0;state.selectedCharacter=state.characters.find(c=>String(c.id)===String(save?.characterId||""))||null;container.replaceChildren();const root=document.createElement("div");root.className="xmcoop";container.appendChild(root);state.root=root;renderHome();}
  async function unmount(container){stopGame();clearTimeout(state.messageTimer);clearListeners();document.getElementById(STYLE_ID)?.remove();container?.replaceChildren?.();state.root=null;state.container=null;state.roche=null;}

  window.RochePlugin.register({id:PLUGIN_ID,name:"一起过关",version:"0.2.0",apps:[{id:APP_ID,name:"一起过关",icon:"gamepad",iconImage:"",mount,unmount}]});
})();