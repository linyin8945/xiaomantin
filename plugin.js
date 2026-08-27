(() => {
  "use strict";

  const PLUGIN_ID = "xiaomantin";
  const APP_ID = "xiaomantin-home";
  const STYLE_ID = "xiaomantin-style";

  const crops = {
    strawberry: { name: "草莓", icon: "🍓", yield: 3 },
    cabbage: { name: "青菜", icon: "🥬", yield: 4 },
    tomato: { name: "番茄", icon: "🍅", yield: 3 },
    radish: { name: "萝卜", icon: "🌱", yield: 4 }
  };

  const defaults = {
    fields: {
      a: { name: "南边小圃", crop: null, stage: 0, watered: false },
      b: { name: "石阶菜畦", crop: null, stage: 0, watered: false }
    },
    inventory: {},
    timeline: [
      "06:42　他替你看过南边小圃。",
      "08:10　山里的风把晾着的布巾吹歪了一角。",
      "10:26　狸花猫从石阶上慢吞吞地走过去。"
    ]
  };

  const app = { roche: null, container: null, state: null, listeners: [] };

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const esc = (v) => String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");

  async function load() {
    try {
      const value = await app.roche.storage.get("garden-state");
      app.state = value ? { ...clone(defaults), ...value, fields: { ...clone(defaults.fields), ...(value.fields || {}) } } : clone(defaults);
    } catch {
      app.state = clone(defaults);
    }
  }

  async function save() {
    try { await app.roche.storage.set("garden-state", app.state); } catch {}
  }

  function on(el, type, fn) {
    if (!el) return;
    el.addEventListener(type, fn);
    app.listeners.push(() => el.removeEventListener(type, fn));
  }

  function css() {
    return `
      .xmt-root{--ink:#344334;--muted:#748171;--paper:#fffdf3;--sage:#8caf7c;--cream:#f8f4df;min-height:100%;background:linear-gradient(#f7f3de,#dcebd0);color:var(--ink);font-family:ui-rounded,"SF Pro Rounded","PingFang SC",system-ui,sans-serif;position:relative;overflow:hidden}
      .xmt-root *{box-sizing:border-box}.xmt-root button{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
      .xmt-shell{min-height:100%;padding:18px 12px 86px;max-width:540px;margin:0 auto}
      .xmt-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:6px 8px 12px}.xmt-eyebrow,.xmt-motto{margin:0;color:var(--muted);font-size:11px}.xmt-title{margin:2px 0;font-family:"Songti SC",serif;font-size:28px;letter-spacing:.12em;font-weight:600}.xmt-weather{border:1px solid rgba(70,95,66,.14);background:rgba(255,255,255,.58);padding:8px 11px;border-radius:999px;font-size:11px}
      .xmt-map{position:relative;height:580px;border-radius:32px;overflow:hidden;background:linear-gradient(165deg,#dff0c9 0 27%,#bfdcae 27% 60%,#a9d4a5 60%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.55),0 16px 36px rgba(70,92,61,.12)}
      .xmt-map:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 20% 18%,rgba(255,255,255,.55) 0 2px,transparent 3px),radial-gradient(circle at 70% 26%,rgba(255,255,255,.35) 0 2px,transparent 3px);background-size:90px 90px,120px 120px;opacity:.55}
      .xmt-mountain{position:absolute;border-radius:55% 45% 40% 60%;background:linear-gradient(150deg,#91bd8e,#6f9f78);opacity:.72}.xmt-m1{width:220px;height:145px;left:-76px;top:20px;transform:rotate(-8deg)}.xmt-m2{width:230px;height:155px;right:-90px;top:90px;transform:rotate(12deg)}
      .xmt-stream{position:absolute;width:88px;height:690px;right:45px;top:-70px;border-radius:48%;transform:rotate(14deg);background:linear-gradient(90deg,rgba(255,255,255,.26),#a9ddd1,rgba(255,255,255,.3));opacity:.74}
      .xmt-scene{position:absolute;border:0;background:transparent;padding:0}.xmt-label{position:absolute;left:50%;transform:translateX(-50%);bottom:-25px;white-space:nowrap;font-size:10px;background:rgba(255,253,242,.86);padding:5px 8px;border-radius:999px;border:1px solid rgba(75,101,71,.12)}
      .xmt-house{width:138px;height:116px;right:22px;top:42px}.xmt-roof{position:absolute;width:120px;height:58px;left:8px;top:6px;background:#d5a464;border-radius:48% 48% 20% 20%;transform:rotate(5deg)}.xmt-body{position:absolute;left:23px;top:44px;width:92px;height:63px;border-radius:24px 24px 18px 18px;background:#f1d99f}.xmt-window{position:absolute;width:28px;height:28px;left:56px;top:65px;border-radius:10px;background:#9fcdd1;border:4px solid #7e9a72}
      .xmt-pond{width:132px;height:90px;right:8px;bottom:120px}.xmt-water{position:absolute;inset:8px 4px 5px;background:linear-gradient(160deg,#bfe6da,#8ecbc3);border-radius:52% 48% 60% 40%;box-shadow:inset 0 0 0 6px rgba(242,247,215,.5)}
      .xmt-flower{width:155px;height:66px;left:18px;top:168px;border-radius:32px;background:repeating-linear-gradient(145deg,rgba(115,154,92,.28) 0 14px,rgba(255,255,255,.08) 14px 26px);font-size:25px;padding-top:16px;color:#9276bd;letter-spacing:6px}
      .xmt-field{border-radius:24px;background:linear-gradient(#997052,#815f45);box-shadow:inset 0 0 0 5px rgba(255,248,210,.35),0 10px 20px rgba(88,65,47,.12)}.xmt-a{width:220px;height:146px;left:34px;top:278px;transform:rotate(-4deg)}.xmt-b{width:175px;height:126px;left:58px;bottom:46px;transform:rotate(5deg)}.xmt-crop{position:absolute;inset:18px;display:grid;place-items:center;line-height:2;letter-spacing:.38em;font-size:23px;color:#d9efb4;text-shadow:0 2px 0 #638058}
      .xmt-tree{position:absolute;font-size:66px;color:#6e9865}.xmt-t1{left:2px;top:220px}.xmt-t2{right:78px;bottom:8px}.xmt-char{position:absolute;right:70px;top:145px;border:0;background:transparent;display:flex;align-items:center;gap:6px}.xmt-dot{width:25px;height:25px;border-radius:50%;background:#738d69}.xmt-note{max-width:116px;padding:7px 9px;background:rgba(255,253,242,.88);border-radius:14px 14px 14px 5px;font-size:10px}
      .xmt-today{margin:14px 6px 0;padding:14px 15px;background:rgba(255,253,242,.9);border:1px solid rgba(111,96,62,.14);border-radius:20px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:10px}.xmt-kicker{margin:0 0 4px;font-family:"Songti SC",serif;font-size:12px}.xmt-today p:last-child{margin:0;color:#657262;font-size:11px;line-height:1.5}.xmt-link{border:0;background:transparent;color:#6e8d65;font-size:11px}
      .xmt-nav{position:absolute;left:0;right:0;bottom:0;height:72px;display:grid;grid-template-columns:repeat(4,1fr);background:rgba(250,250,240,.9);border-top:1px solid rgba(82,104,78,.1);backdrop-filter:blur(18px)}.xmt-nav button{border:0;background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#83907f}.xmt-nav button.active{color:#557b55}.xmt-nav span{font-size:18px}.xmt-nav small{font-size:10px}
      .xmt-backdrop{position:absolute;inset:0;background:rgba(43,56,42,.18);z-index:20}.xmt-sheet{position:absolute;z-index:30;left:0;right:0;bottom:0;max-height:72%;overflow:auto;background:#fffdf3;border-radius:28px 28px 0 0;padding:10px 18px 26px;box-shadow:0 -22px 60px rgba(55,70,51,.18)}.xmt-handle{width:40px;height:5px;margin:0 auto 12px;border-radius:999px;background:rgba(81,99,77,.18)}.xmt-sheet h2{margin:0;font-family:"Songti SC",serif;font-size:21px}.xmt-sub{margin:5px 0 16px;color:#788474;font-size:12px;line-height:1.55}.xmt-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.xmt-card,.xmt-action{border:1px solid rgba(84,108,79,.13);background:#f8f8eb;border-radius:17px;padding:12px;text-align:left}.xmt-card b,.xmt-action b{display:block;font-size:13px}.xmt-card small,.xmt-action small{color:#7c8878;font-size:10px}.xmt-actions{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.xmt-line{padding:11px 13px;border-left:3px solid #a5bd8c;background:#f8f8ed;border-radius:5px 15px 15px 5px;font-size:11px;line-height:1.55;margin-bottom:8px}.xmt-empty{padding:24px 8px;text-align:center;color:#7f8979;font-size:11px}.xmt-inv{display:flex;justify-content:space-between;padding:11px 13px;background:#f8f7ea;border-radius:14px;margin-bottom:8px}.xmt-toast{position:absolute;z-index:50;left:50%;bottom:86px;transform:translateX(-50%);padding:8px 12px;border-radius:999px;background:rgba(50,65,48,.9);color:#fff;font-size:10px}
    `;
  }

  function cropMarks(field, count) {
    if (!field.crop) return count === 4 ? "· · · ·<br>· · · ·<br>· · · ·" : "· · ·<br>· · ·<br>· · ·";
    const stages = ["·", "˙", "♧", "●"];
    const s = stages[Math.min(field.stage, 3)];
    const row = Array(count).fill(s).join(" ");
    return `${row}<br>${row}<br>${row}`;
  }

  function render() {
    const s = app.state;
    app.container.innerHTML = `
      <div class="xmt-root">
        <div class="xmt-shell">
          <header class="xmt-top"><div><p class="xmt-eyebrow">春三日 · 微风</p><h1 class="xmt-title">小满庭</h1><p class="xmt-motto">小满未满，日子正好。</p></div><button class="xmt-weather">☀︎ 晴</button></header>
          <section class="xmt-map">
            <div class="xmt-mountain xmt-m1"></div><div class="xmt-mountain xmt-m2"></div><div class="xmt-stream"></div>
            <button class="xmt-scene xmt-house" data-zone="house"><span class="xmt-roof"></span><span class="xmt-body"></span><span class="xmt-window"></span><span class="xmt-label">小屋</span></button>
            <button class="xmt-scene xmt-pond" data-zone="pond"><span class="xmt-water"></span><span class="xmt-label">池塘</span></button>
            <button class="xmt-scene xmt-flower" data-zone="flowers">✿ ✿ ✿<span class="xmt-label">花圃</span></button>
            <button class="xmt-scene xmt-field xmt-a" data-zone="a"><span class="xmt-crop">${cropMarks(s.fields.a,4)}</span><span class="xmt-label">南边小圃</span></button>
            <button class="xmt-scene xmt-field xmt-b" data-zone="b"><span class="xmt-crop">${cropMarks(s.fields.b,3)}</span><span class="xmt-label">石阶菜畦</span></button>
            <div class="xmt-tree xmt-t1">♧</div><div class="xmt-tree xmt-t2">♧</div>
            <button class="xmt-char"><span class="xmt-dot"></span><span class="xmt-note">他在屋檐下剥豆子</span></button>
          </section>
          <section class="xmt-today"><div><p class="xmt-kicker">庭中小事</p><p>${esc(s.timeline[0] || "今日无甚大事，院中很好。")}</p></div><button class="xmt-link" data-open="timeline">翻一翻</button></section>
        </div>
        <nav class="xmt-nav"><button class="active" data-tab="garden"><span>⌂</span><small>庭院</small></button><button data-tab="basket"><span>⌑</span><small>小篓</small></button><button data-tab="phenology"><span>❀</span><small>物候</small></button><button data-tab="journal"><span>〆</span><small>庭中记</small></button></nav>
      </div>`;
    bind();
  }

  function root() { return app.container.querySelector(".xmt-root"); }
  function closeSheet() { root()?.querySelector(".xmt-backdrop")?.remove(); root()?.querySelector(".xmt-sheet")?.remove(); }
  function openSheet(html) {
    closeSheet();
    root().insertAdjacentHTML("beforeend", `<div class="xmt-backdrop"></div><section class="xmt-sheet"><div class="xmt-handle"></div>${html}</section>`);
    on(root().querySelector(".xmt-backdrop"), "click", closeSheet);
    bindSheet();
  }
  function toast(text) {
    root().querySelector(".xmt-toast")?.remove();
    const el = document.createElement("div"); el.className="xmt-toast"; el.textContent=text; root().appendChild(el); setTimeout(()=>el.remove(),1400);
  }
  async function addTimeline(text) { app.state.timeline.unshift(text); app.state.timeline = app.state.timeline.slice(0,30); await save(); }

  function fieldSheet(id) {
    const field = app.state.fields[id];
    if (!field.crop) {
      openSheet(`<h2>${esc(field.name)}</h2><p class="xmt-sub">土已经翻松了。挑一种种子，种下今天的小事。</p><div class="xmt-grid">${Object.entries(crops).map(([k,c])=>`<button class="xmt-card" data-seed="${k}" data-field="${id}"><b>${c.icon} ${c.name}</b><small>适合春日 · 三次照料成熟</small></button>`).join("")}</div>`);
      return;
    }
    const c = crops[field.crop], mature = field.stage >= 3;
    openSheet(`<h2>${esc(field.name)}</h2><p class="xmt-sub">${c.name} · ${mature?"已经成熟":`生长第 ${field.stage+1} 阶段`} · ${field.watered?"今天浇过水了":"土有一点干"}</p><div class="xmt-actions"><button class="xmt-action" data-action="water" data-field="${id}"><b>浇水</b><small>${field.watered?"今天已经照料过":"让土壤湿润一点"}</small></button><button class="xmt-action" data-action="care" data-field="${id}"><b>照料</b><small>看看长势如何</small></button><button class="xmt-action" data-action="harvest" data-field="${id}" ${mature?"":"disabled"}><b>收获</b><small>${mature?"装进小篓":"还要再等等"}</small></button></div>`);
  }

  function bind() {
    const r = root();
    r.querySelectorAll("[data-zone]").forEach(el => on(el,"click",()=>{
      const z = el.dataset.zone;
      if (z === "a" || z === "b") return fieldSheet(z);
      if (z === "house") openSheet(`<h2>小屋</h2><p class="xmt-sub">窗里有一点暖光。</p><div class="xmt-empty">第一版先留一扇门，等我们慢慢把屋子住起来。</div>`);
      if (z === "pond") openSheet(`<h2>池塘</h2><p class="xmt-sub">水面很静，荷叶边停着一只小虫。</p><div class="xmt-empty">以后会加入钓鱼、莲花和天气倒影。</div>`);
      if (z === "flowers") openSheet(`<h2>花圃</h2><p class="xmt-sub">春风从花架里穿过去。</p><div class="xmt-empty">以后可以种花、剪枝、插瓶，也可以送给 Char。</div>`);
    }));
    on(r.querySelector(".xmt-char"),"click",()=>openSheet(`<h2>屋檐下面</h2><p class="xmt-sub">他坐在矮凳上剥豆子，听见脚步声才抬头。</p><div class="xmt-line">“回来了？”</div><div class="xmt-line">“南边那块地我早上看过了，没什么事。”</div>`));
    on(r.querySelector(".xmt-weather"),"click",()=>openSheet(`<h2>今日天气</h2><p class="xmt-sub">晴 · 微风 · 适合晾晒和翻土。</p><div class="xmt-line">后续这里会加入昼夜、雨天和季节变化。</div>`));
    on(r.querySelector("[data-open='timeline']"),"click",()=>openSheet(`<h2>庭中小事</h2><p class="xmt-sub">不是任务，只是这座院子今天发生过的事情。</p>${app.state.timeline.map(x=>`<div class="xmt-line">${esc(x)}</div>`).join("")}`));
    r.querySelectorAll("[data-tab]").forEach(btn=>on(btn,"click",()=>{
      if(btn.dataset.tab === "basket") {
        const entries = Object.entries(app.state.inventory);
        openSheet(`<h2>小篓</h2><p class="xmt-sub">今天从院子里收下来的东西。</p>${entries.length?entries.map(([k,n])=>`<div class="xmt-inv"><span>${crops[k].icon} ${crops[k].name}</span><b>× ${n}</b></div>`).join(""):`<div class="xmt-empty">篓子还是空的。等第一茬菜成熟吧。</div>`}`);
      }
      if(btn.dataset.tab === "phenology") openSheet(`<h2>物候册</h2><p class="xmt-sub">春三日 · 山中物候</p><div class="xmt-line">绣球将醒</div><div class="xmt-line">青菜宜种</div><div class="xmt-line">草莓进入花期</div>`);
      if(btn.dataset.tab === "journal") openSheet(`<h2>庭中记</h2><p class="xmt-sub">以后这里会保存 USER 与 Char 真正值得留下来的共同记忆。</p><div class="xmt-empty">院子才刚刚开始。</div>`);
    }));
  }

  function bindSheet() {
    const r = root();
    r.querySelectorAll("[data-seed]").forEach(btn=>on(btn,"click",async()=>{
      const id=btn.dataset.field,k=btn.dataset.seed; app.state.fields[id]={...app.state.fields[id],crop:k,stage:0,watered:false}; await addTimeline(`刚刚　你在${app.state.fields[id].name}种下了${crops[k].name}。`); await save(); render(); toast("种子已经埋进土里了");
    }));
    r.querySelectorAll("[data-action]").forEach(btn=>on(btn,"click",async()=>{
      const id=btn.dataset.field,f=app.state.fields[id],c=crops[f.crop],action=btn.dataset.action;
      if(action === "water") { if(f.watered) return toast("今天已经浇过水啦"); f.watered=true; f.stage=Math.min(f.stage+1,3); await addTimeline(`刚刚　你给${f.name}的${c.name}浇了水。`); await save(); render(); fieldSheet(id); toast("叶子好像精神了一点"); }
      if(action === "care") toast(["叶缘很完整，今天长势很好。","土还是松的，风吹过时叶子轻轻晃。","有一株偷偷比旁边长高了一点。"][Math.floor(Math.random()*3)]);
      if(action === "harvest" && f.stage>=3) { app.state.inventory[f.crop]=(app.state.inventory[f.crop]||0)+c.yield; await addTimeline(`刚刚　${f.name}的${c.name}成熟了，你收进了小篓。`); app.state.fields[id]={...f,crop:null,stage:0,watered:false}; await save(); render(); toast(`收获了 ${c.yield} 份${c.name}`); }
    }));
  }

  async function mount(container, roche) {
    app.container = container; app.roche = roche;
    let style = document.getElementById(STYLE_ID);
    if (!style) { style = document.createElement("style"); style.id = STYLE_ID; style.textContent = css(); document.head.appendChild(style); }
    await load(); render();
  }

  async function unmount(container) {
    app.listeners.splice(0).forEach(fn=>{ try{fn();}catch{} });
    container.replaceChildren();
    document.getElementById(STYLE_ID)?.remove();
    app.container = null; app.roche = null; app.state = null;
  }

  window.RochePlugin.register({
    id: PLUGIN_ID,
    name: "小满庭",
    version: "0.1.0",
    apps: [{ id: APP_ID, name: "小满庭", icon: "sprout", iconImage: "", async mount(container, roche){ await mount(container, roche); }, async unmount(container){ await unmount(container); } }]
  });
})();
