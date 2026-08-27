const STORE_KEY = 'xiaomantin-v0.1';

const defaults = {
  fields: {
    'field-a': { name: '南边小圃', crop: null, stage: 0, watered: false },
    'field-b': { name: '石阶菜畦', crop: null, stage: 0, watered: false }
  },
  inventory: {},
  timeline: [
    '06:42　他替你看过南边小圃。',
    '08:10　山里的风把晾着的布巾吹歪了一角。',
    '10:26　狸花猫从石阶上慢吞吞地走过去。'
  ]
};

const crops = {
  strawberry: { name: '草莓', seed: '🍓', stages: ['·', '˙', '♧', '●'], yield: 3 },
  cabbage: { name: '青菜', seed: '🥬', stages: ['·', '˙', '♧', '❀'], yield: 4 },
  tomato: { name: '番茄', seed: '🍅', stages: ['·', '˙', '♧', '●'], yield: 3 },
  radish: { name: '萝卜', seed: '🌱', stages: ['·', '˙', '♧', '◆'], yield: 4 }
};

let state = loadState();

const sheet = document.getElementById('bottomSheet');
const sheetContent = document.getElementById('sheetContent');
const backdrop = document.getElementById('sheetBackdrop');

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY));
    return parsed ? { ...defaults, ...parsed, fields: { ...defaults.fields, ...parsed.fields } } : structuredClone(defaults);
  } catch {
    return structuredClone(defaults);
  }
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function openSheet(html) {
  sheetContent.innerHTML = html;
  backdrop.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('open'));
}

function closeSheet() {
  sheet.classList.remove('open');
  setTimeout(() => { backdrop.hidden = true; }, 220);
}

backdrop.addEventListener('click', closeSheet);

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 220);
  }, 1400);
}

function addTimeline(text) {
  state.timeline.unshift(text);
  state.timeline = state.timeline.slice(0, 30);
  saveState();
  document.getElementById('todayLine').textContent = state.timeline[0];
}

function renderField(id) {
  const field = state.fields[id];
  const target = id === 'field-a' ? document.getElementById('cropA') : document.getElementById('cropB');
  if (!field.crop) {
    target.innerHTML = id === 'field-a' ? '· · · ·<br>· · · ·<br>· · · ·' : '· · ·<br>· · ·<br>· · ·';
    return;
  }
  const crop = crops[field.crop];
  const symbol = crop.stages[Math.min(field.stage, crop.stages.length - 1)];
  target.innerHTML = id === 'field-a'
    ? `${symbol} ${symbol} ${symbol} ${symbol}<br>${symbol} ${symbol} ${symbol} ${symbol}<br>${symbol} ${symbol} ${symbol} ${symbol}`
    : `${symbol} ${symbol} ${symbol}<br>${symbol} ${symbol} ${symbol}<br>${symbol} ${symbol} ${symbol}`;
}

function renderAll() {
  renderField('field-a');
  renderField('field-b');
  document.getElementById('todayLine').textContent = state.timeline[0] || '今日无甚大事，院中很好。';
}

function fieldSheet(id) {
  const field = state.fields[id];
  if (!field.crop) {
    openSheet(`
      <h2 class="sheet-title">${field.name}</h2>
      <p class="sheet-sub">土已经翻松了。挑一种种子，种下今天的小事。</p>
      <div class="seed-list">
        ${Object.entries(crops).map(([key, crop]) => `
          <button class="seed-card" data-seed="${key}" data-field="${id}">
            <b>${crop.seed} ${crop.name}</b>
            <small>适合春日 · 生长 3 次照料</small>
          </button>`).join('')}
      </div>
    `);
    return;
  }

  const crop = crops[field.crop];
  const mature = field.stage >= 3;
  openSheet(`
    <h2 class="sheet-title">${field.name}</h2>
    <p class="sheet-sub">${crop.name} · ${mature ? '已经成熟' : `生长第 ${field.stage + 1} 阶段`} · ${field.watered ? '今天浇过水了' : '土有一点干'}</p>
    <div class="action-grid">
      <button class="action-btn" data-action="water" data-field="${id}"><b>浇水</b><span>${field.watered ? '今天已经照料过' : '让土壤湿润一点'}</span></button>
      <button class="action-btn" data-action="care" data-field="${id}"><b>照料</b><span>看看长势如何</span></button>
      <button class="action-btn" data-action="harvest" data-field="${id}" ${mature ? '' : 'disabled'}><b>收获</b><span>${mature ? '装进小篓' : '还要再等等'}</span></button>
    </div>
  `);
}

document.getElementById('gardenMap').addEventListener('click', (event) => {
  const scene = event.target.closest('[data-zone]');
  if (!scene) return;
  const zone = scene.dataset.zone;
  if (zone.startsWith('field-')) return fieldSheet(zone);
  if (zone === 'house') {
    openSheet('<h2 class="sheet-title">小屋</h2><p class="sheet-sub">窗里有一点暖光。以后这里会放做饭、布置和两个人的日常。</p><div class="empty-state">第一版先留一扇门，等我们慢慢把屋子住起来。</div>');
  } else if (zone === 'pond') {
    openSheet('<h2 class="sheet-title">池塘</h2><p class="sheet-sub">水面很静，荷叶边停着一只小虫。</p><div class="empty-state">后续可以加入钓鱼、莲花、天气倒影和随机小事件。</div>');
  } else if (zone === 'flowers') {
    openSheet('<h2 class="sheet-title">花圃</h2><p class="sheet-sub">春风从花架里穿过去。</p><div class="empty-state">这里以后可以种花、剪枝、插瓶，也可以送给 Char。</div>');
  }
});

sheetContent.addEventListener('click', (event) => {
  const seed = event.target.closest('[data-seed]');
  if (seed) {
    const fieldId = seed.dataset.field;
    const cropKey = seed.dataset.seed;
    state.fields[fieldId] = { ...state.fields[fieldId], crop: cropKey, stage: 0, watered: false };
    addTimeline(`刚刚　你在${state.fields[fieldId].name}种下了${crops[cropKey].name}。`);
    saveState();
    renderField(fieldId);
    closeSheet();
    toast('种子已经埋进土里了');
    return;
  }

  const action = event.target.closest('[data-action]');
  if (!action) return;
  const fieldId = action.dataset.field;
  const field = state.fields[fieldId];
  const crop = crops[field.crop];

  if (action.dataset.action === 'water') {
    if (field.watered) return toast('今天已经浇过水啦');
    field.watered = true;
    field.stage = Math.min(field.stage + 1, 3);
    addTimeline(`刚刚　你给${field.name}的${crop.name}浇了水。`);
    saveState();
    renderField(fieldId);
    fieldSheet(fieldId);
    toast('叶子好像精神了一点');
  }

  if (action.dataset.action === 'care') {
    const lines = [
      '叶缘很完整，今天长势很好。',
      '土还是松的，风吹过时叶子轻轻晃。',
      '有一株偷偷比旁边长高了一点。'
    ];
    toast(lines[Math.floor(Math.random() * lines.length)]);
  }

  if (action.dataset.action === 'harvest' && field.stage >= 3) {
    state.inventory[field.crop] = (state.inventory[field.crop] || 0) + crop.yield;
    addTimeline(`刚刚　${field.name}的${crop.name}成熟了，你收进了小篓。`);
    state.fields[fieldId] = { ...field, crop: null, stage: 0, watered: false };
    saveState();
    renderField(fieldId);
    closeSheet();
    toast(`收获了 ${crop.yield} 份${crop.name}`);
  }
});

document.getElementById('charMarker').addEventListener('click', () => {
  openSheet(`
    <h2 class="sheet-title">屋檐下面</h2>
    <p class="sheet-sub">他坐在矮凳上剥豆子，听见脚步声才抬头。</p>
    <div class="timeline-item">“回来了？”</div>
    <div class="timeline-item">“南边那块地我早上看过了，没什么事。”</div>
  `);
});

document.getElementById('openTimeline').addEventListener('click', () => {
  openSheet(`
    <h2 class="sheet-title">庭中小事</h2>
    <p class="sheet-sub">不是任务，只是这座院子今天发生过的事情。</p>
    <div class="timeline">${state.timeline.map(item => `<div class="timeline-item">${item}</div>`).join('')}</div>
  `);
});

document.getElementById('weatherBtn').addEventListener('click', () => {
  openSheet('<h2 class="sheet-title">今日天气</h2><p class="sheet-sub">晴 · 微风 · 适合晾晒和翻土。</p><div class="timeline-item">后续这里会接真实的庭院天气系统：雨天自动浇水，夜晚窗灯亮起，季节也会改变可种作物。</div>');
});

document.querySelector('.bottom-nav').addEventListener('click', (event) => {
  const item = event.target.closest('.nav-item');
  if (!item) return;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el === item));

  if (item.dataset.tab === 'garden') return;
  if (item.dataset.tab === 'basket') {
    const entries = Object.entries(state.inventory);
    openSheet(`
      <h2 class="sheet-title">小篓</h2>
      <p class="sheet-sub">今天从院子里收下来的东西。</p>
      <div class="inventory-list">
        ${entries.length ? entries.map(([key, count]) => `<div class="inventory-row"><span>${crops[key].seed} ${crops[key].name}</span><b>× ${count}</b></div>`).join('') : '<div class="empty-state">篓子还是空的。等第一茬菜成熟吧。</div>'}
      </div>
    `);
  }
  if (item.dataset.tab === 'phenology') {
    openSheet('<h2 class="sheet-title">物候册</h2><p class="sheet-sub">春三日 · 山中物候</p><div class="timeline"><div class="timeline-item">绣球将醒</div><div class="timeline-item">青菜宜种</div><div class="timeline-item">草莓进入花期</div></div>');
  }
  if (item.dataset.tab === 'journal') {
    openSheet('<h2 class="sheet-title">庭中记</h2><p class="sheet-sub">以后这里会保存 USER 与 Char 真正值得留下来的共同记忆。</p><div class="empty-state">第一版还没有写下大事。院子才刚刚开始。</div>');
  }
});

renderAll();
