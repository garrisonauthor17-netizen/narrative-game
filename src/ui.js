/* 《生存还是毁灭》网页端交互层。依赖 data/story.js、src/engine.js、src/sound.js。 */
(function () {
  'use strict';

  const STORY = window.NG_STORY;
  const Engine = window.NGEngine;
  const Sound = window.NGSound || { setEnabled() {}, ui() {}, choice() {}, post() {}, save() {}, error() {}, ending() {} };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const topbar = $('#topbar');
  const titleScreen = $('#title-screen');
  const gameScreen = $('#game-screen');
  const endingScreen = $('#ending-screen');
  const wallOverlay = $('#wall-overlay');
  const drawerOverlay = $('#drawer-overlay');
  const modalOverlay = $('#modal-overlay');
  const toastStack = $('#toast-stack');

  if (!STORY || !Engine) {
    $('#title-screen').innerHTML = '<div style="padding:40px;font-family:serif">游戏数据或引擎未能加载。请确认通过本地服务器打开，或检查 data/story.js 是否已生成。</div>';
    return;
  }

  const STORY_ERRORS = Engine.validateStory(STORY);
  if (STORY_ERRORS.length) console.error('[narrative-game] 故事数据校验失败：', STORY_ERRORS);

  const KEYS = {
    auto: 'ng.mvp.auto.v1',
    slot: (n) => `ng.mvp.slot.${n}.v1`,
    meta: 'ng.mvp.meta.v1'
  };
  const VARS = new Map(STORY.vars.map((item) => [item.id, item]));
  const FLAGS = new Map(STORY.flags.map((item) => [item.id, item]));
  const ENDINGS_BY_SLOT = [...STORY.endings].sort((a, b) => a.slot - b.slot);
  const MAX_CHAPTER = STORY.chapters.reduce((max, chapter) => Math.max(max, chapter.id), 0);
  const GATE_NODE = STORY.nodes.find((node) => node.resolveEnding);
  const SLOT_IDS = ['1', '2', '3'];

  const app = {
    screen: 'title',
    overlay: null,
    state: null,
    preview: false,
    typing: false,
    typeTimer: null,
    runId: 0,
    skipTyping: null,
    pendingConfirm: null,
    injected: [],
    previousFocus: null,
    unlocked: {},
    prefs: { sound: false, reduceMotion: false }
  };

  /* ---------- 基础工具 ---------- */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function pad2(value) { return String(value).padStart(2, '0'); }
  function formatTime(ms) {
    if (!ms) return '时间未知';
    try {
      return new Date(ms).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch { return '时间未知'; }
  }
  function chapterStatusLabel(chapter) {
    return chapter.status === 'test' ? '可玩测试' : '结构占位';
  }
  function unlockedCount() {
    return ENDINGS_BY_SLOT.filter((ending) => app.unlocked && app.unlocked[ending.id]).length;
  }
  function effectiveReduceMotion() {
    if (app.prefs.reduceMotion) return true;
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
  }
  function scrollTop() {
    try { window.scrollTo({ top: 0, behavior: effectiveReduceMotion() ? 'auto' : 'smooth' }); } catch { window.scrollTo(0, 0); }
  }
  function focusNarrativeSoon() {
    window.requestAnimationFrame(() => {
      if (app.screen !== 'game' || app.overlay) return;
      const node = $('#narrative', gameScreen);
      if (node) node.focus({ preventScroll: true });
    });
  }

  /* ---------- 本地存储 ---------- */
  function storageGet(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      try { return JSON.parse(raw); } catch { return { __corrupt: true }; }
    } catch { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { toast('浏览器本地存储不可用，进度可能无法保存。', 'warn'); return false; }
  }
  function storageRemove(key) {
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  }
  function readInitialMeta() {
    const raw = storageGet(KEYS.meta);
    const unlocked = raw && typeof raw.unlocked === 'object' && !Array.isArray(raw.unlocked) ? raw.unlocked : {};
    const prefsRaw = raw && typeof raw.prefs === 'object' && raw.prefs ? raw.prefs : {};
    return {
      unlocked: { ...unlocked },
      prefs: { sound: Boolean(prefsRaw.sound), reduceMotion: Boolean(prefsRaw.reduceMotion) }
    };
  }
  function persistMeta() {
    storageSet(KEYS.meta, { unlocked: app.unlocked, prefs: app.prefs });
  }
  function unlockEnding(endingId) {
    if (!Engine.getEnding(STORY, endingId)) return false;
    if (app.unlocked[endingId]) return false;
    app.unlocked[endingId] = Date.now();
    persistMeta();
    return true;
  }
  function slotKey(where) { return where === 'auto' ? KEYS.auto : KEYS.slot(where); }
  function slotInfo(where) {
    const raw = storageGet(slotKey(where));
    if (raw === null) return { exists: false, valid: false };
    if (raw.__corrupt) return { exists: true, valid: false, broken: true };
    const payload = raw && raw.state ? raw : raw;
    const state = Engine.hydrateState(payload, STORY);
    if (!state) return { exists: true, valid: false, broken: true };
    return {
      exists: true,
      valid: true,
      state,
      savedAt: Number(raw.savedAt) || state.updatedAt || state.startedAt || Date.now(),
      location: Engine.describeState(state, STORY)
    };
  }
  function buildPayload() {
    return {
      version: STORY.meta.saveVersion || 1,
      storyVersion: STORY.meta.storyVersion || 1,
      savedAt: Date.now(),
      state: Engine.clone(app.state)
    };
  }
  function persistAuto() {
    if (!app.state || app.screen === 'title' || app.preview) return false;
    return storageSet(KEYS.auto, buildPayload());
  }

  /* ---------- Toast ---------- */
  function toast(message, tone) {
    if (!toastStack) return;
    const item = document.createElement('div');
    item.className = `toast tone-${tone || 'info'}`;
    item.textContent = message;
    while (toastStack.children.length >= 3) toastStack.removeChild(toastStack.firstElementChild);
    toastStack.appendChild(item);
    window.setTimeout(() => {
      item.classList.add('is-leaving');
      window.setTimeout(() => { if (item.parentNode) item.parentNode.removeChild(item); }, 280);
    }, 3300);
  }

  /* ---------- 氛围与偏好 ---------- */
  function applyBodyState() {
    let fear = 12;
    let social = 40;
    let level = STORY.toneLevels[0];
    if (app.state && app.screen !== 'title') {
      fear = Number(app.state.vars.fear) || 0;
      social = Number(app.state.vars.social) || 0;
      level = Engine.getToneLevel(app.state, STORY);
    }
    document.body.dataset.fearLevel = level.id;
    document.body.dataset.socialLow = String(social < 35);
    document.body.style.setProperty('--fear', String(clamp(fear / 100, 0, 1)));
    document.body.style.setProperty('--social', String(clamp(social / 100, 0, 1)));
  }
  function applyMotionPref() {
    document.documentElement.classList.toggle('reduce-motion', Boolean(app.prefs.reduceMotion));
    Sound.setEnabled(Boolean(app.prefs.sound));
  }

  /* ---------- 顶栏 HUD ---------- */
  function renderTopbar() {
    if (!app.state || app.screen !== 'game') {
      topbar.hidden = true;
      topbar.innerHTML = '';
      return;
    }
    const state = app.state;
    const chapter = Engine.getChapter(STORY, state.chapter) || STORY.chapters[0];
    const view = Engine.getWallView(state, STORY, app.injected);
    const stats = STORY.vars.map((meta) => {
      const value = Math.round(Number(state.vars[meta.id]) || 0);
      const low = meta.id === 'social' && value < 35;
      return `<div class="mini-stat ${low ? 'is-low' : ''}" data-stat="${esc(meta.id)}" title="${esc(meta.label)}：${value} / 100">
        <div class="mini-top"><span class="mini-short">${esc(meta.short || meta.label)}</span><span class="mini-val">${value}</span></div>
        <div class="mini-track"><i style="--v:${clamp(value, 0, 100)}"></i></div>
      </div>`;
    }).join('');
    topbar.hidden = false;
    topbar.innerHTML = `
      <button type="button" class="brand-btn" data-action="go-title" aria-label="回到标题画面" title="回到标题">
        <span class="brand-mark"><span>S/D</span></span>
        <span class="brand-name">${esc(STORY.meta.title)}</span>
      </button>
      <div class="top-chapter">
        <span class="chapter-count">CH ${pad2(chapter.id)} / ${pad2(MAX_CHAPTER)}</span>
        <span class="chapter-name">${esc(chapter.label)} · ${esc(chapter.title)}</span>
      </div>
      <div class="top-stats" aria-label="核心数值速览">${stats}</div>
      <div class="top-actions">
        <button type="button" class="top-btn" data-action="open-wall" aria-label="打开墙外社群终端，${view.unread} 条未读">
          <span class="long">墙外</span><span class="short">墙</span>
          <span class="badge ${view.unread === 0 ? 'is-zero' : ''}">${view.unread}</span>
        </button>
        <button type="button" class="top-btn" data-action="open-status" aria-label="打开状态面板"><span class="long">状态</span><span class="short">态</span></button>
        <button type="button" class="top-btn" data-action="open-save" aria-label="打开存档读档"><span class="long">存档</span><span class="short">存</span></button>
        <button type="button" class="top-btn" data-action="open-menu" aria-label="打开菜单"><span class="long">菜单</span><span class="short">≡</span></button>
      </div>`;
  }

  /* ---------- 标题画面 ---------- */
  function renderTitle() {
    const auto = slotInfo('auto');
    const unlocked = unlockedCount();
    const hasAuto = auto.exists;
    const primary = auto.valid
      ? `<button type="button" class="btn btn-primary" data-action="continue-game">继续游戏 <span aria-hidden="true">→</span></button>`
      : `<button type="button" class="btn btn-primary" data-action="new-game">开始游戏 <span aria-hidden="true">→</span></button>`;
    const secondary = hasAuto && auto.valid
      ? `<button type="button" class="btn" data-action="new-game">从头开始</button>`
      : '';
    let statusText;
    if (auto.valid) statusText = `<b>${esc(auto.location)}</b> · 自动存档 ${esc(formatTime(auto.savedAt))}`;
    else if (hasAuto) statusText = '<b>自动存档损坏</b> · 开始新游戏会覆盖它，手动存档不受影响';
    else statusText = '尚无自动存档 · 进度会在每次选择后自动写入浏览器本地';

    const chapters = [...STORY.chapters].sort((a, b) => a.id - b.id).map((chapter) => `
      <div class="ch-card ${chapter.status === 'test' ? 'is-test' : ''}">
        <div class="ch-num"><span aria-hidden="true"></span>CH ${pad2(chapter.id)}</div>
        <div class="ch-label">${esc(chapter.title)}</div>
        <div class="ch-sub">${esc(chapter.subtitle)}</div>
      </div>`).join('');

    titleScreen.innerHTML = `
      <div class="title-topline">
        <span><b>${esc(STORY.meta.kicker)}</b> · 数据驱动节点引擎</span>
        <span>PRIVATE BUILD // 2026</span>
      </div>
      <div class="title-grid">
        <div class="title-copy">
          <p class="eyebrow">${esc(STORY.meta.tagline)}</p>
          <h1 class="title-h1">
            <span>生存</span>
            <span class="title-or">还是</span>
            <span class="title-destroy">毁灭</span>
          </h1>
          <div class="title-en">${esc(STORY.meta.subtitle)}</div>
          <p class="title-tagline">${esc(STORY.meta.tagline)}</p>
          <p class="title-intro">${esc(STORY.meta.intro)}</p>
          <div class="title-actions">
            ${primary}
            ${secondary}
            <button type="button" class="btn" data-action="open-save">读取存档</button>
          </div>
          <p class="title-status">${statusText}</p>
          <div class="title-links">
            <button type="button" class="btn btn-ghost" data-action="open-gallery">结局图鉴 ${unlocked} / 4</button>
            <button type="button" class="btn btn-ghost" data-action="open-dev">演示 / 测试</button>
            <button type="button" class="btn btn-ghost" data-action="open-help">玩法说明</button>
          </div>
        </div>
        <aside class="title-art" aria-hidden="true">
          <div class="art-grid"></div>
          <div class="art-code">05:17<small>FEAR LEVEL // RISING</small></div>
          <div class="art-disc"></div>
          <div class="art-cross"></div>
          <div class="art-pill"><i></i><i></i><i></i><i></i></div>
          <div class="art-label">BACKGROUND FEAR<br>PROCESS: <b>RUNNING</b><br>EXIT CODE: ???</div>
          <div class="art-foot"><span>FIG. 01 — 走钢丝的人</span><b>DO NOT LOOK DOWN</b></div>
        </aside>
      </div>
      <div class="chapter-strip" aria-label="章节结构">${chapters}</div>
      <footer class="title-footer">
        <div class="note"><b>内容提示：</b>${esc(STORY.meta.contentNote)} ${esc(STORY.meta.crisisNote)}</div>
        <div class="version">${esc(STORY.meta.version)} · 零依赖静态前端</div>
      </footer>`;
  }

  /* ---------- 打字机 ---------- */
  function cancelTyping() {
    app.runId += 1;
    if (app.typeTimer) {
      window.clearTimeout(app.typeTimer);
      app.typeTimer = null;
    }
    app.typing = false;
    app.skipTyping = null;
  }
  function setChoiceButtonsEnabled(enabled) {
    const choicesEl = $('#choices', gameScreen);
    if (!choicesEl) return;
    choicesEl.classList.toggle('is-waiting', !enabled);
    $$('.choice', choicesEl).forEach((button) => {
      if (button.classList.contains('is-locked')) return;
      button.disabled = !enabled;
      button.setAttribute('aria-disabled', String(!enabled));
    });
  }
  function startTypewriter(container, lines, state, node, onFinish) {
    cancelTyping();
    const paragraphs = lines.length ? lines : ['（本节点暂无文本。）'];
    container.innerHTML = paragraphs.map((text, index) => `
      <div class="para-wrap" data-p="${index}">
        <span class="para-ghost" aria-hidden="true">${esc(text)}</span>
        <span class="para-typed" aria-hidden="true"></span>
      </div>`).join('');
    container.classList.remove('is-complete');
    container.classList.add('is-typing');
    const wraps = $$('.para-wrap', container);
    const fear = Number(state.vars.fear) || 0;
    const baseDelay = Math.round(clamp(16 - fear * 0.09, 6, 16));
    const skipBtn = $('#skip-typing', gameScreen);
    const nodeCode = $('#node-code', gameScreen);
    const runId = app.runId;
    let p = 0;
    let c = 0;
    let finished = false;

    function finish() {
      if (finished || runId !== app.runId) return;
      finished = true;
      if (app.typeTimer) { window.clearTimeout(app.typeTimer); app.typeTimer = null; }
      wraps.forEach((wrap, index) => {
        wrap.classList.remove('is-current');
        const typed = $('.para-typed', wrap);
        if (typed) typed.textContent = paragraphs[index];
      });
      container.classList.add('is-complete');
      container.classList.remove('is-typing');
      container.removeAttribute('aria-label');
      app.typing = false;
      app.skipTyping = null;
      if (skipBtn) skipBtn.hidden = true;
      setChoiceButtonsEnabled(true);
      if (typeof onFinish === 'function') onFinish();
    }

    app.typing = true;
    app.skipTyping = finish;
    container.setAttribute('aria-label', paragraphs.join('\n'));
    if (skipBtn) skipBtn.hidden = true;
    setChoiceButtonsEnabled(false);
    if (effectiveReduceMotion()) {
      finish();
      return;
    }
    if (skipBtn) skipBtn.hidden = false;
    if (nodeCode) nodeCode.textContent = `NODE // ${node.id} · 逐字输入中`;

    function tick() {
      if (runId !== app.runId || finished) return;
      const wrap = wraps[p];
      const typed = wrap ? $('.para-typed', wrap) : null;
      const text = paragraphs[p] || '';
      if (!wrap || !typed) { finish(); return; }
      if (c < text.length) {
        c += 1;
        typed.textContent = text.slice(0, c);
        wraps.forEach((item, index) => item.classList.toggle('is-current', index === p));
        const ch = text.charAt(c - 1);
        let delay = baseDelay;
        if (fear >= 35 && ((c * 7 + p * 11) % 13 === 0)) delay += 28;
        if ('。！？…'.includes(ch)) delay += 95;
        else if ('，、；：'.includes(ch)) delay += 36;
        app.typeTimer = window.setTimeout(tick, delay);
      } else {
        wrap.classList.remove('is-current');
        p += 1;
        c = 0;
        if (p >= paragraphs.length) { finish(); return; }
        app.typeTimer = window.setTimeout(tick, 110);
      }
    }
    app.typeTimer = window.setTimeout(tick, 45);
  }
  function skipTyping() {
    if (typeof app.skipTyping === 'function') app.skipTyping();
  }

  /* ---------- 选项 ---------- */
  function renderChoices() {
    const choicesEl = $('#choices', gameScreen);
    if (!choicesEl || !app.state) return;
    const node = Engine.getNode(STORY, app.state.nodeId);
    if (!node || node.resolveEnding) { choicesEl.innerHTML = ''; return; }
    const items = Engine.getChoices(app.state, node, STORY);
    const waiting = Boolean(app.typing);
    choicesEl.classList.toggle('is-waiting', waiting);
    if (!items.length) {
      choicesEl.innerHTML = '<p class="modal-lead">这个节点没有可用选项。请检查数据，或回到标题。</p>';
      return;
    }
    choicesEl.innerHTML = items.map((item, index) => {
      const disabled = item.locked || waiting;
      const hintHtml = item.hint ? `<span class="choice-hint">${esc(item.hint)}</span>` : '';
      const lockedHtml = item.locked ? `<span class="choice-locked-hint">${esc(item.lockedHint)}</span>` : '';
      return `<button type="button" class="choice ${item.locked ? 'is-locked' : ''} ${item.distort ? 'is-distorted' : ''}"
        data-choice-id="${esc(item.id)}" ${disabled ? 'disabled' : ''} aria-disabled="${disabled ? 'true' : 'false'}"
        ${item.locked ? `aria-label="${esc(`${item.label}（已锁死：${item.lockedHint}）`)}"` : ''}>
        <span class="choice-num">${pad2(index + 1)}</span>
        <span class="choice-main">
          <span class="choice-label">${esc(item.label)}</span>
          ${hintHtml}
          ${lockedHtml}
        </span>
        <span class="choice-arrow" aria-hidden="true">${item.locked ? '×' : '→'}</span>
      </button>`;
    }).join('');
  }
  function tryChooseIndex(index) {
    if (!app.state || app.screen !== 'game' || app.overlay || app.typing) return;
    const node = Engine.getNode(STORY, app.state.nodeId);
    if (!node || node.resolveEnding) return;
    const items = Engine.getChoices(app.state, node, STORY);
    const item = items[index];
    if (!item) return;
    if (item.locked) {
      toast(`选项锁死：${item.lockedHint}`, 'warn');
      Sound.error();
      return;
    }
    choose(item.id);
  }
  function choose(choiceId) {
    if (!app.state || app.screen !== 'game' || app.typing || app.overlay) return;
    const node = Engine.getNode(STORY, app.state.nodeId);
    if (!node || node.resolveEnding) return;
    const item = Engine.getChoices(app.state, node, STORY).find((entry) => entry.id === choiceId);
    if (!item) { toast('这个选项不存在。', 'error'); Sound.error(); return; }
    if (item.locked) { toast(`选项锁死：${item.lockedHint}`, 'warn'); Sound.error(); return; }
    Sound.choice();
    try {
      Engine.choose(app.state, STORY, choiceId);
    } catch (error) {
      toast(error.message, 'error');
      Sound.error();
      return;
    }
    if (app.state.ending) {
      persistAuto();
      showEnding(false);
    } else {
      persistAuto();
      renderAll();
      scrollTop();
      focusNarrativeSoon();
    }
  }

  /* ---------- 游戏正文 ---------- */
  function renderGame() {
    if (!app.state) { app.screen = 'title'; renderAll(); return; }
    if (app.state.ending) { app.screen = 'ending'; renderAll(); return; }
    const state = app.state;
    const node = Engine.getNode(STORY, state.nodeId);
    if (!node) { toast('当前节点不存在，已返回标题。', 'error'); app.screen = 'title'; renderAll(); return; }
    const chapter = Engine.getChapter(STORY, state.chapter) || STORY.chapters[0];
    const tone = Engine.selectText(node, state, STORY);
    const level = Engine.getToneLevel(state, STORY);
    const fear = Number(state.vars.fear) || 0;
    const social = Number(state.vars.social) || 0;
    const chaptersSorted = [...STORY.chapters].sort((a, b) => a.id - b.id);
    const rail = chaptersSorted.map((ch) => {
      const past = ch.id < state.chapter;
      const current = ch.id === state.chapter;
      return `<div class="rail-seg ${past ? 'is-past' : ''} ${current ? 'is-current' : ''}" title="${esc(`${ch.label} · ${ch.title}（${chapterStatusLabel(ch)}）`)}">
        <div class="rail-bar"></div><span class="rail-num">${pad2(ch.id)}</span>
      </div>`;
    }).join('');
    const tags = (node.tags || []).map((tag) => `<span class="tag">${esc(tag)}</span>`).join('');
    const warnings = [];
    if (fear >= 78) warnings.push('<span class="tag tag-warn">过载 · 选项正在变窄</span>');
    if (social < 35) warnings.push('<span class="tag tag-warn">低羁绊 · 部分选项会锁死</span>');
    const keyHints = `<span><kbd>1</kbd>–<kbd>9</kbd> 选择</span><span><kbd>空格</kbd> 跳过打字</span><span><kbd>Esc</kbd> 关闭浮层</span><span>点击正文可跳过打字</span>`;

    gameScreen.innerHTML = `
      <div class="chapter-rail" role="img" aria-label="章节进度：${esc(chapter.label)}，第 ${chapter.id + 1} / ${chaptersSorted.length} 章">${rail}</div>
      <article class="narrative ${fear >= 50 ? 'is-tremor' : ''}" id="narrative" tabindex="-1">
        <header class="scene-head">
          <div class="scene-kicker">
            <span class="scene-label">${esc(node.scene || `${chapter.label} · ${chapter.subtitle}`)}</span>
            <span class="tone-pill">${esc(level.label)} ${Math.round(fear)}</span>
          </div>
          <h1 class="scene-title">${esc(node.title || chapter.title)}</h1>
          <div class="scene-tags">${tags}${warnings.join('')}</div>
        </header>
        <div class="narrative-body" id="narrative-body" role="article"></div>
        <div class="narrative-foot">
          <button type="button" class="skip-btn" id="skip-typing" hidden>跳过打字 <span aria-hidden="true">▸▸</span></button>
          <span class="node-code" id="node-code">NODE // ${esc(node.id)}</span>
        </div>
        <div class="choices" id="choices"></div>
        <div class="keyhints" aria-hidden="true">${keyHints}</div>
      </article>`;
    renderChoices();
    const bodyEl = $('#narrative-body', gameScreen);
    const nodeCode = $('#node-code', gameScreen);
    const originalCode = `NODE // ${node.id} · ${tone.id} · ${tone.label || '正文'}`;
    startTypewriter(bodyEl, tone.text, state, node, () => {
      if (nodeCode) nodeCode.textContent = originalCode;
    });
  }

  /* ---------- 结局 ---------- */
  function renderEnding() {
    if (!app.state || !app.state.ending) { app.screen = 'title'; titleScreen.hidden = false; endingScreen.hidden = true; renderTitle(); return; }
    const state = app.state;
    const ending = Engine.getEnding(STORY, state.ending);
    if (!ending) { app.screen = 'title'; renderAll(); return; }
    const preview = Boolean(app.preview);
    const slots = ENDINGS_BY_SLOT.map((item) => {
      const current = item.id === ending.id;
      const on = current || Boolean(state.flags[`ending_${item.id}`]);
      return `<div class="ending-slot ${current ? 'is-current' : ''} ${on ? 'is-on' : ''}">
        <div class="slot-no">END ${pad2(item.slot)} / ${pad2(ENDINGS_BY_SLOT.length)}</div>
        <div class="slot-title">${esc(item.title)}</div>
      </div>`;
    }).join('');
    const stats = STORY.vars.map((meta) => `<span class="stat-pill" data-stat="${esc(meta.id)}">${esc(meta.label)} <b>${Math.round(Number(state.vars[meta.id]) || 0)}</b></span>`).join('');
    const paragraphs = (Array.isArray(ending.text) ? ending.text : [ending.text]).map((text) => `<p>${esc(text)}</p>`).join('');
    const actions = preview
      ? `<button type="button" class="btn btn-primary" data-action="go-title">返回标题</button>`
      : `<button type="button" class="btn btn-primary" data-action="go-title">回到标题</button>
         <button type="button" class="btn" data-action="new-game">从头开始</button>
         <button type="button" class="btn" data-action="open-save">读取存档</button>`;
    endingScreen.innerHTML = `
      <div class="ending-inner">
        <header class="ending-head">
          <div class="ending-kicker">
            <span>${esc(ending.kicker)}</span>
            ${preview
              ? '<span class="preview-chip">演示预览 · 不写入存档与图鉴</span>'
              : `<span class="preview-chip is-recorded">图鉴已收录 · ${unlockedCount()} / ${ENDINGS_BY_SLOT.length}</span>`}
          </div>
          <h1 class="ending-title">${esc(ending.title)}</h1>
          <div class="ending-sub">${esc(ending.subtitle || '')}</div>
        </header>
        <div class="ending-text">${paragraphs}</div>
        <div class="ending-slots" aria-label="四个结局槽位">${slots}</div>
        <div class="ending-stats" aria-label="结算数值">${stats}</div>
        <div class="ending-fear">FEAR BASELINE // ${Math.round(Number(state.vars.fear) || 0)} · 章节下限 ${pad2(Engine.getChapter(STORY, state.chapter)?.fearFloor ?? 0)} · 条件：${esc(ending.conditionHint || '')}</div>
        <div class="ending-actions">${actions}</div>
        <p class="ending-note">${esc(STORY.meta.crisisNote)}<br>${esc(STORY.meta.contentNote)}</p>
      </div>`;
  }

  /* ---------- 屏幕切换 ---------- */
  function showEnding(preview) {
    if (!app.state || !app.state.ending) { app.screen = 'title'; renderAll(); return; }
    app.screen = 'ending';
    app.preview = Boolean(preview);
    if (!app.preview) {
      const ending = Engine.getEnding(STORY, app.state.ending);
      const isNew = unlockEnding(app.state.ending);
      if (isNew && ending) toast(`结局图鉴解锁：${ending.title}（${unlockedCount()} / ${ENDINGS_BY_SLOT.length}）`, 'success');
    }
    renderAll();
    scrollTop();
    Sound.ending();
  }
  function renderAll() {
    if (app.screen === 'game' && (!app.state || app.state.ending)) {
      app.screen = app.state && app.state.ending ? 'ending' : 'title';
    }
    if (app.screen === 'ending' && (!app.state || !app.state.ending)) app.screen = 'title';
    titleScreen.hidden = app.screen !== 'title';
    gameScreen.hidden = app.screen !== 'game';
    endingScreen.hidden = app.screen !== 'ending';
    applyBodyState();
    renderTopbar();
    if (app.screen === 'title') {
      document.title = `${STORY.meta.title} · ${STORY.meta.subtitle}`;
      renderTitle();
    } else if (app.screen === 'game') {
      const node = app.state ? Engine.getNode(STORY, app.state.nodeId) : null;
      document.title = `${node ? node.title : STORY.meta.title} · ${STORY.meta.title}`;
      renderGame();
    } else {
      const ending = app.state && app.state.ending ? Engine.getEnding(STORY, app.state.ending) : null;
      document.title = `${ending ? ending.title : '结局'} · ${STORY.meta.title}`;
      renderEnding();
      if (!app.preview && ending) {
        // 载入旧结局存档时补齐图鉴
        if (!app.unlocked[ending.id]) unlockEnding(ending.id);
      }
    }
  }
  function loadStateIntoApp(state) {
    cancelTyping();
    app.state = state;
    app.preview = false;
    app.screen = state.ending ? 'ending' : 'game';
  }
  function doNewGame() {
    cancelTyping();
    closeOverlay();
    const state = Engine.createState(STORY);
    Engine.enterNode(state, STORY, STORY.startNode);
    app.state = state;
    app.preview = false;
    app.screen = 'game';
    persistAuto();
    renderAll();
    scrollTop();
    Sound.ui();
    focusNarrativeSoon();
  }
  function requestNewGame() {
    const auto = slotInfo('auto');
    const hasProgress = auto.exists || (app.state && app.state.ending);
    if (!hasProgress) { doNewGame(); return; }
    const body = app.screen === 'game'
      ? '当前进度已自动保存。从头开始会覆盖自动存档（手动存档位不受影响）。'
      : '已有自动存档。从头开始会覆盖自动存档（手动存档位不受影响）。';
    openConfirm({ title: '从头开始？', kicker: 'CONFIRM // NEW GAME', body, confirmLabel: '从头开始', onConfirm: doNewGame });
  }
  function goTitle() {
    cancelTyping();
    closeOverlay();
    app.screen = 'title';
    app.preview = false;
    app.state = null;
    renderAll();
    scrollTop();
  }
  function continueGame() {
    const info = slotInfo('auto');
    if (!info.valid) { toast('自动存档无法读取。', 'error'); Sound.error(); return; }
    closeOverlay();
    loadStateIntoApp(info.state);
    if (app.screen === 'ending') showEnding(false);
    else { renderAll(); scrollTop(); focusNarrativeSoon(); }
  }

  /* ---------- 存档 / 读档 ---------- */
  function saveSlot(where) {
    if (!SLOT_IDS.includes(String(where))) return;
    if (!app.state || app.screen === 'title' || app.preview) { toast('当前状态不能保存。', 'warn'); return; }
    const ok = storageSet(KEYS.slot(String(where)), buildPayload());
    if (ok) { toast(`已保存到存档位 ${pad2(where)}。`, 'success'); Sound.save(); refreshModalKeepingOpen(openSaveModal); }
  }
  function loadSlot(where) {
    const info = slotInfo(String(where));
    if (!info.valid) { toast('这个存档无法读取。', 'error'); Sound.error(); if (app.overlay === 'modal') openSaveModal(); return; }
    const key = slotKey(String(where));
    loadStateIntoApp(info.state);
    if (String(where) !== 'auto') {
      // 从手动存档读取后，同步为当前自动存档
      storageSet(KEYS.auto, buildPayload());
    }
    closeOverlay();
    toast(`已读取${String(where) === 'auto' ? '自动存档' : `存档位 ${pad2(where)}`}。`, 'success');
    if (app.screen === 'ending') showEnding(false); else { renderAll(); scrollTop(); focusNarrativeSoon(); }
    Sound.save();
  }
  function requestDeleteSlot(where) {
    if (!SLOT_IDS.includes(String(where))) return;
    openConfirm({
      title: `删除存档位 ${pad2(where)}？`,
      kicker: 'CONFIRM // DELETE SAVE',
      body: '删除后无法恢复。自动存档不受影响。',
      confirmLabel: '删除',
      onConfirm: () => {
        storageRemove(KEYS.slot(String(where)));
        toast(`已删除存档位 ${pad2(where)}。`, 'info');
        openSaveModal();
      }
    });
  }
  function renderSaveRow(where) {
    const info = slotInfo(String(where));
    const isAuto = where === 'auto';
    const label = isAuto ? '自动存档 AUTO' : `手动存档位 ${pad2(where)}`;
    const canSave = Boolean(app.state) && app.screen !== 'title' && !app.preview;
    if (!info.exists) {
      const saveBtn = isAuto ? '' : `<button type="button" class="btn btn-small" data-action="save-slot" data-slot="${where}" ${canSave ? '' : 'disabled'}>保存到此</button>`;
      return `<article class="save-slot is-empty ${isAuto ? 'is-auto' : ''}">
        <div class="save-info"><div class="save-top"><span class="slot-label">${label}</span></div><div class="slot-location">空存档位</div></div>
        <div class="save-actions">${saveBtn}</div>
      </article>`;
    }
    if (!info.valid) {
      const actions = `${isAuto ? '' : `<button type="button" class="btn btn-small" data-action="save-slot" data-slot="${where}" ${canSave ? '' : 'disabled'}>覆盖保存</button>`}
        <button type="button" class="btn btn-small btn-danger" data-action="delete-slot" data-slot="${where}">删除</button>`;
      return `<article class="save-slot is-broken ${isAuto ? 'is-auto' : ''}">
        <div class="save-info"><div class="save-top"><span class="slot-label">${label}</span></div><div class="slot-location">存档损坏，无法读取</div><div class="slot-meta">可以删除或覆盖这个槽位。</div></div>
        <div class="save-actions">${actions}</div>
      </article>`;
    }
    const metaText = `恐惧 ${info.state.vars.fear} · 分心 ${info.state.vars.distract} · 羁绊 ${info.state.vars.social} · 药理 ${info.state.vars.pharm_lore}`;
    const actions = `
      ${isAuto ? '' : `<button type="button" class="btn btn-small" data-action="save-slot" data-slot="${where}" ${canSave ? '' : 'disabled'}>覆盖保存</button>`}
      <button type="button" class="btn btn-small btn-primary" data-action="load-slot" data-slot="${where}">读取</button>
      ${isAuto ? '' : `<button type="button" class="btn btn-small btn-danger" data-action="delete-slot" data-slot="${where}">删除</button>`}`;
    return `<article class="save-slot ${isAuto ? 'is-auto' : ''}">
      <div class="save-info">
        <div class="save-top"><span class="slot-label">${label}</span><span class="slot-time">${esc(formatTime(info.savedAt))}</span></div>
        <div class="slot-location">${esc(info.location)}</div>
        <div class="slot-meta">${esc(metaText)}</div>
      </div>
      <div class="save-actions">${actions}</div>
    </article>`;
  }
  function openSaveModal() {
    const auto = slotInfo('auto');
    const canSave = Boolean(app.state) && app.screen !== 'title' && !app.preview;
    const lead = `进度会在进入节点、做出选择或读完帖子后自动写入“自动存档”。${canSave ? '当前进度可以保存到 3 个手动槽位。' : (app.screen === 'title' ? '当前在标题画面，只能读取已有存档。' : '演示预览不写入存档。')}`;
    const rows = [renderSaveRow('auto'), ...SLOT_IDS.map((id) => renderSaveRow(id))].join('');
    openModal(modalShell({
      title: '存档 / 读档', kicker: 'SAVE // LOAD',
      lead: esc(lead),
      body: `${rows}<p class="modal-lead" style="margin:14px 0 0">${auto.valid ? `自动存档位置：${esc(auto.location)}。` : '尚无有效的自动存档。'} 存档使用浏览器 localStorage，清除站点数据会一并删除。</p>`,
      actions: '<button type="button" class="btn btn-small" data-action="close-overlay">关闭</button>'
    }));
  }
  function refreshModalKeepingOpen(fn) {
    const wasOpen = app.overlay === 'modal';
    fn();
    if (!wasOpen) closeOverlay();
  }

  /* ---------- 结局图鉴 / 演示 / 帮助 / 菜单 ---------- */
  function openGallery() {
    const cards = ENDINGS_BY_SLOT.map((ending) => {
      const on = Boolean(app.unlocked && app.unlocked[ending.id]);
      const text = Array.isArray(ending.text) ? ending.text : [ending.text];
      const excerpt = text[0] ? `${text[0].slice(0, 96)}${text[0].length > 96 ? '…' : ''}` : '';
      return `<article class="gallery-card ${on ? 'is-unlocked' : 'is-locked'}">
        <div class="gallery-kicker">${esc(ending.kicker)}${on ? ' · UNLOCKED' : ' · LOCKED'}</div>
        <h3 class="gallery-title">${esc(ending.title)}</h3>
        <div class="gallery-sub">${esc(ending.subtitle || '')}</div>
        <p class="gallery-hint">${esc(ending.conditionHint || '')}</p>
        ${on ? `<p class="gallery-excerpt">${esc(excerpt)}</p><span class="gallery-state">已收录 · ${esc(formatTime(app.unlocked[ending.id]))}</span>` : '<span class="gallery-state">尚未抵达</span>'}
      </article>`;
    }).join('');
    openModal(modalShell({
      title: `结局图鉴 ${unlockedCount()} / ${ENDINGS_BY_SLOT.length}`,
      kicker: 'ENDING SLOTS // GALLERY',
      lead: '四个收束槽位预留在节点引擎中。正常通关会写入图鉴；标题页“演示 / 测试”里的结局预览不会写入。',
      body: `<div class="gallery-grid">${cards}</div>`,
      actions: '<button type="button" class="btn btn-small" data-action="close-overlay">关闭</button>',
      wide: true
    }));
  }
  function openDevModal() {
    const chapters = [...STORY.chapters].sort((a, b) => a.id - b.id).map((ch) => `
      <button type="button" class="dev-btn" data-action="jump-chapter" data-chapter="${ch.id}">
        <em>CH ${pad2(ch.id)} · ${esc(chapterStatusLabel(ch))} · 恐惧下限 ${ch.fearFloor}</em>
        <b>${esc(ch.label)} · ${esc(ch.title)}</b>
        <span>${esc(ch.focus || ch.subtitle || '')}</span>
      </button>`).join('');
    const endings = ENDINGS_BY_SLOT.map((ending) => `
      <button type="button" class="dev-btn is-ending" data-action="preview-ending" data-ending="${esc(ending.id)}">
        <em>${esc(ending.kicker)} · 预设数值预览</em>
        <b>${esc(ending.title)}</b>
        <span>${esc(ending.conditionHint || '')}</span>
      </button>`).join('');
    openModal(modalShell({
      title: '演示 / 测试入口', kicker: 'DEV // FIXTURE WORKFLOW',
      lead: '章节跳转保留当前游戏数值并写入自动存档；结局预览使用预设数值，不写入自动存档，也不解锁结局图鉴。',
      body: `<section class="dev-section"><h3>章节跳转</h3><p>当前可玩内容：序章 2 个测试节点；第 1–6 章为结构占位节点，可直接跳到第 6 章点击“走到结算”验证结局。</p><div class="dev-grid">${chapters}</div></section>
        <section class="dev-section"><h3>结局槽位预览</h3><p>用 devPresets 中的预设数值直接命中四个结局之一，验收结局文案、槽位 Flag 与结算画面。</p><div class="dev-grid">${endings}</div></section>`,
      actions: '<button type="button" class="btn btn-small" data-action="close-overlay">关闭</button>',
      wide: true
    }));
  }
  function openHelpModal() {
    const endings = ENDINGS_BY_SLOT.map((ending) => `<li><b>${esc(ending.title)}</b>：${esc(ending.conditionHint || '')}</li>`).join('');
    const flags = STORY.flags.filter((flag) => !flag.slot).map((flag) => `<li><code>${esc(flag.id)}</code> ${esc(flag.label)}${flag.description ? `：${esc(flag.description)}` : ''}</li>`).join('');
    const vars = STORY.vars.map((meta) => `<li><code>${esc(meta.id)}</code> ${esc(meta.label)}：${esc(meta.description || '')}</li>`).join('');
    openModal(modalShell({
      title: '玩法说明', kicker: 'HOW TO PLAY',
      body: `<div class="help-section"><h3>一轮游戏怎么走</h3><p>选择会立刻结算数值与 Flag，然后进入下一个节点。每次进入节点时，章节“恐惧下限”（fearFloor）会把恐惧抬到至少该值，并把差额记入“章节底噪”来源；越往后章节，底噪越高。</p></div>
        <div class="help-section"><h3>核心数值（0–100）</h3><ul>${vars}</ul></div>
        <div class="help-section"><h3>关键 Flag 与隐患</h3><ul>${flags}</ul></div>
        <div class="help-section"><h3>墙外社群终端</h3><p>顶栏“墙外”打开终端。每条帖子只结算一次：一般会涨药理 / 黑话，同时增加分心与恐惧；少数帖子能补社交或降低恐惧。条件满足时会解锁新帖。后续可通过 <code>NarrativeGame.injectWallPost(post)</code> 注入实时帖子（仅当前会话有效）。</p></div>
        <div class="help-section"><h3>四个结局槽位</h3><ul>${endings}</ul><p>判定顺序为：黑暗线（priority 10）→ 破局生还（20）→ 带伤续行（30）→ 侥幸幸存（40，兜底）。</p></div>
        <div class="help-section"><h3>存档与快捷键</h3><p>自动存档：<code>localStorage</code> 的 <code>ng.mvp.auto.v1</code>；手动存档 3 槽；结局图鉴与偏好存于 <code>ng.mvp.meta.v1</code>。</p><ul><li><kbd>1</kbd>–<kbd>9</kbd>：选择对应选项；锁死选项会提示原因。</li><li><kbd>空格</kbd> 或点击正文：跳过打字机。</li><li><kbd>Esc</kbd>：关闭当前浮层 / 弹窗。</li></ul></div>
        <div class="help-section"><h3>本轮 MVP 范围</h3><p>引擎、数值 / Flag、哑光 HUD、墙外终端、存档、四结局判定与槽位已完成；序章为 2 个最小测试节点，第 1–6 章为占位桥。完整剧情、真实细节、章节专属选择与结局文本将在后续逐章填入 <code>data/story.json</code>。</p></div>`,
      actions: '<button type="button" class="btn btn-small" data-action="close-overlay">明白了</button>',
      wide: true
    }));
  }
  function openMenuModal() {
    const items = [
      ['close-overlay', '返回游戏', '继续当前进度', ''],
      ['open-save', '存档 / 读档', '自动存档 + 3 个手动槽位', ''],
      ['open-status', '状态面板', '核心数值、恐惧来源与 Flag', ''],
      ['open-wall', '墙外社群终端', '刷帖（双刃剑）', ''],
      ['open-gallery', '结局图鉴', `${unlockedCount()} / ${ENDINGS_BY_SLOTS_TEXT()}`, ''],
      ['open-dev', '演示 / 测试', '章节跳转、四结局预览', ''],
      ['open-help', '玩法说明', '规则、快捷键与当前 MVP 范围', ''],
      ['go-title', '回到标题', '当前进度保留在自动存档', ''],
      ['new-game', '从头开始', '覆盖自动存档', 'is-danger']
    ];
    openModal(modalShell({
      title: '菜单', kicker: 'PAUSE // MENU',
      body: `<div class="menu-list">${items.map(([action, label, desc, cls]) => `<button type="button" class="menu-item ${cls}" data-action="${action}"><span>${label}</span><small>${esc(desc)}</small></button>`).join('')}</div>`,
      actions: '<button type="button" class="btn btn-small" data-action="close-overlay">关闭</button>'
    }));
  }
  function ENDINGS_BY_SLOTS_TEXT() { return ENDINGS_BY_SLOT.length; }

  /* ---------- 遮罩与焦点管理 ---------- */
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function activeOverlay() {
    if (app.overlay === 'wall') return wallOverlay;
    if (app.overlay === 'drawer') return drawerOverlay;
    if (app.overlay === 'modal') return modalOverlay;
    return null;
  }
  function syncOverlay() {
    wallOverlay.hidden = app.overlay !== 'wall';
    drawerOverlay.hidden = app.overlay !== 'drawer';
    modalOverlay.hidden = app.overlay !== 'modal';
    document.body.classList.toggle('overlay-open', Boolean(app.overlay));
  }
  function focusOverlay(root) {
    if (!root) return;
    const target = root.querySelector('[data-autofocus]') || root.querySelector(FOCUSABLE);
    if (target) target.focus({ preventScroll: true });
  }
  function openModal(html) {
    const wasOpen = app.overlay === 'modal';
    if (!wasOpen) app.previousFocus = document.activeElement;
    app.overlay = 'modal';
    modalOverlay.innerHTML = html;
    syncOverlay();
    focusOverlay(modalOverlay);
  }
  function openConfirm({ title, kicker, body, confirmLabel, onConfirm }) {
    app.pendingConfirm = onConfirm;
    openModal(modalShell({
      title, kicker: kicker || 'CONFIRM',
      body: `<p class="modal-lead">${esc(body)}</p>`,
      actions: `<button type="button" class="btn btn-small" data-action="close-overlay">取消</button>
        <button type="button" class="btn btn-small btn-danger" data-action="confirm-yes">${esc(confirmLabel)}</button>`
    }));
  }
  function closeOverlay() {
    if (!app.overlay) return;
    if (app.overlay === 'modal') app.pendingConfirm = null;
    app.overlay = null;
    syncOverlay();
    const prev = app.previousFocus;
    app.previousFocus = null;
    if (prev && prev.isConnected && !prev.disabled) {
      prev.focus({ preventScroll: true });
      return;
    }
    if (app.screen === 'game') {
      const fallback = $('#choices .choice:not(.is-locked):not([disabled])', gameScreen) || $('#narrative', gameScreen);
      if (fallback) fallback.focus({ preventScroll: true });
    }
  }
  function trapFocus(event) {
    const root = activeOverlay();
    if (!root) return;
    const focusables = $$(FOCUSABLE, root).filter((el) => el.offsetParent !== null && el.getAttribute('aria-hidden') !== 'true');
    if (!focusables.length) { event.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!root.contains(active)) { event.preventDefault(); first.focus(); return; }
    if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
  }
  function modalShell({ title, kicker, lead, body, actions, wide }) {
    return `<div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header class="modal-head">
        <div><p class="modal-kicker">${esc(kicker || 'SYSTEM')}</p><h2 class="modal-title" id="modal-title">${esc(title)}</h2></div>
        <button type="button" class="icon-btn" data-action="close-overlay" data-autofocus aria-label="关闭窗口">×</button>
      </header>
      <div class="modal-body">
        ${lead ? `<p class="modal-lead">${lead}</p>` : ''}
        ${body || ''}
        ${actions ? `<div class="modal-actions">${actions}</div>` : ''}
      </div>
    </div>`;
  }

  /* ---------- 状态抽屉 ---------- */
  function buildDrawerHtml() {
    const state = app.state;
    if (!state) return '';
    const stats = STORY.vars.map((meta) => {
      const value = Math.round(Number(state.vars[meta.id]) || 0);
      return `<div class="stat-block" data-stat="${esc(meta.id)}">
        <div class="stat-head"><span class="stat-name">${esc(meta.label)}<code>${esc(meta.id)}</code></span><span class="stat-value">${value}<b> / 100</b></span></div>
        <div class="stat-track"><i style="--v:${clamp(value, 0, 100)}"></i></div>
        <p class="stat-desc">${esc(meta.description || '')}</p>
      </div>`;
    }).join('');
    const sources = Object.entries(state.fearSources || {})
      .filter(([, value]) => typeof value === 'number' && value !== 0)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const maxAbs = Math.max(1, ...sources.map(([, value]) => Math.abs(value)));
    const sourcesHtml = sources.length
      ? sources.map(([name, value]) => `<div class="source-row">
          <span class="source-name">${esc(name)}</span>
          <span class="source-val ${value < 0 ? 'is-neg' : ''}">${value > 0 ? '+' : ''}${value}</span>
          <div class="source-bar ${value < 0 ? 'is-neg' : ''}"><i style="width:${Math.round(Math.abs(value) / maxAbs * 100)}%"></i></div>
        </div>`).join('')
      : '<p class="source-empty">尚未记录恐惧来源。</p>';
    const flagChips = STORY.flags.filter((flag) => !flag.slot).map((flag) => {
      const value = state.flags[flag.id];
      let display = String(value);
      let on = Boolean(value);
      if (flag.type === 'boolean') display = value ? '是' : '否';
      else if (flag.type === 'enum') {
        const option = (flag.options || []).find((item) => item.value === value);
        display = option ? option.label : String(value);
        on = Boolean(value) && value !== 'pending';
      }
      return `<span class="flag-chip ${on ? 'is-on' : ''}" title="${esc(flag.description || '')}">${esc(flag.label)} <b>${esc(display)}</b></span>`;
    }).join('');
    const slotChips = ENDINGS_BY_SLOT.map((ending) => {
      const on = Boolean(state.flags[`ending_${ending.id}`]);
      return `<div class="slot-chip ${on ? 'is-on' : ''}"><span>${esc(ending.title)}</span><span>${on ? 'ON' : 'OFF'}</span></div>`;
    }).join('');
    const switchRow = (pref, label, desc, on) => `<div class="pref-row">
      <div class="pref-label">${esc(label)}<small>${esc(desc)}</small></div>
      <button type="button" class="switch ${on ? 'is-on' : ''}" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}" data-action="toggle-pref" data-pref="${pref}"><span class="switch-knob"></span></button>
    </div>`;
    return `<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <header class="drawer-head">
        <div><p class="modal-kicker">HUD // STATUS</p><h2 class="modal-title" id="drawer-title">状态面板</h2></div>
        <button type="button" class="icon-btn" data-action="close-overlay" data-autofocus aria-label="关闭状态面板">×</button>
      </header>
      <div class="drawer-body">
        <p class="drawer-lead">数值范围 0–100。恐惧底噪随章节抬升；高恐惧与低羁绊会让部分选项置灰、扭曲或锁死。</p>
        <section class="drawer-section"><h3>核心数值 <small>0 — 100</small></h3>${stats}</section>
        <section class="drawer-section"><h3>恐惧来源 <small>累计增减</small></h3><div class="source-list">${sourcesHtml}</div></section>
        <section class="drawer-section"><h3>关键 Flag <small>现实锚点与隐患</small></h3><div class="flag-grid">${flagChips}</div><div class="slot-grid">${slotChips}</div></section>
        <section class="drawer-section"><h3>偏好 <small>本机保存</small></h3>
          ${switchRow('sound', '环境音效', '选择、刷帖与结局时的极简合成音', app.prefs.sound)}
          ${switchRow('reduceMotion', '减弱动态效果', '关闭抖动、打字机与过渡动画', app.prefs.reduceMotion)}
        </section>
      </div>
    </aside>`;
  }
  function openDrawer(focusPref) {
    if (!app.state) return;
    if (app.overlay !== 'drawer') app.previousFocus = document.activeElement;
    app.overlay = 'drawer';
    drawerOverlay.innerHTML = buildDrawerHtml();
    syncOverlay();
    if (focusPref) {
      const target = drawerOverlay.querySelector(`[data-pref="${focusPref}"]`);
      if (target) { target.focus({ preventScroll: true }); return; }
    }
    focusOverlay(drawerOverlay);
  }
  function togglePref(pref) {
    if (pref !== 'sound' && pref !== 'reduceMotion') return;
    app.prefs[pref] = !app.prefs[pref];
    persistMeta();
    if (pref === 'sound') {
      Sound.setEnabled(app.prefs.sound);
      if (app.prefs.sound) Sound.ui();
    }
    if (pref === 'reduceMotion') {
      applyMotionPref();
      if (app.prefs.reduceMotion && app.typing) skipTyping();
    }
    openDrawer(pref);
  }

  /* ---------- 墙外社群终端 ---------- */
  function effectChips(effects) {
    const chips = [];
    const deltas = effects && effects.varsDelta ? effects.varsDelta : {};
    Object.entries(deltas).forEach(([varId, delta]) => {
      const meta = VARS.get(varId);
      if (!meta || delta === 0) return;
      chips.push(`<span class="chip chip-${esc(varId)} ${delta < 0 ? 'chip-neg' : ''}">${esc(meta.label)} ${delta > 0 ? '+' : ''}${delta}</span>`);
    });
    const flags = effects && effects.setFlags ? effects.setFlags : {};
    Object.entries(flags).forEach(([flagId, value]) => {
      const meta = FLAGS.get(flagId);
      if (!meta) return;
      chips.push(`<span class="chip chip-flag">Flag · ${esc(meta.label)} → ${value === true ? '是' : value === false ? '否' : esc(String(value))}</span>`);
    });
    return chips.length ? chips.join('') : '<span class="chip">无数值变化</span>';
  }
  function effectSummary(effects) {
    const parts = [];
    const deltas = effects && effects.varsDelta ? effects.varsDelta : {};
    Object.entries(deltas).forEach(([varId, delta]) => {
      const meta = VARS.get(varId);
      if (meta && delta !== 0) parts.push(`${meta.label} ${delta > 0 ? '+' : ''}${delta}`);
    });
    const flags = effects && effects.setFlags ? effects.setFlags : {};
    Object.keys(flags).forEach((flagId) => {
      const meta = FLAGS.get(flagId);
      if (meta) parts.push(`${meta.label} → ${flags[flagId] === true ? '是' : flags[flagId] === false ? '否' : flags[flagId]}`);
    });
    return parts.length ? parts.join(' · ') : '无数值变化';
  }
  function renderWallPost(post) {
    const read = Boolean(post.read);
    return `<article class="wall-post ${read ? 'is-read' : 'is-unread'} ${post.injected ? 'is-injected' : ''}">
      <div class="post-top"><span class="post-tag">${esc(post.tag || '#帖子')}</span><span class="post-floor">${esc(post.floor || '')}</span></div>
      <div class="post-meta"><span class="post-handle">${esc(post.handle || '@anonymous')}</span><span class="post-time">${esc(post.time || '')}</span>${post.injected ? '<span class="live-tag">LIVE 注入</span>' : ''}${!read ? '<span class="post-time">· 未读</span>' : ''}</div>
      <p class="post-body">${esc(post.body)}</p>
      <div class="post-foot">
        <div class="effect-chips" aria-label="读完后的数值变化">${effectChips(post.effects)}</div>
        ${read ? '<span class="post-done">已读 · 已结算</span>' : `<button type="button" class="post-read-btn" data-wall-id="${esc(post.id)}">读完，记下 <span aria-hidden="true">→</span></button>`}
      </div>
    </article>`;
  }
  function renderWall(focusTarget) {
    if (!app.state) return;
    const view = Engine.getWallView(app.state, STORY, app.injected);
    const state = app.state;
    const readCount = view.available.filter((post) => post.read).length;
    const postsHtml = view.available.length
      ? view.available.map(renderWallPost).join('')
      : '<div class="wall-empty">信号丢失：当前没有可读的帖子。</div>';
    wallOverlay.innerHTML = `<section class="wall-shell" role="dialog" aria-modal="true" aria-labelledby="wall-title">
      <header class="wall-head">
        <div class="wall-toprow">
          <div>
            <p class="wall-signal"><span class="wall-dot" aria-hidden="true"></span>${esc(STORY.wallFeed.signal || 'WALL://OUTSIDE')}</p>
            <h2 class="wall-title" id="wall-title">${esc(STORY.wallFeed.title || '墙外社群终端')}</h2>
            <p class="wall-intro">${esc(STORY.wallFeed.intro || '')}</p>
          </div>
          <button type="button" class="icon-btn" data-action="close-overlay" data-autofocus aria-label="关闭墙外社群终端">×</button>
        </div>
      </header>
      <div class="wall-readout" aria-label="墙外终端当前读数">
        <span class="is-lore">药理 / 黑话 <b>${Math.round(state.vars.pharm_lore)}</b></span>
        <span class="is-distract">分心 <b>${Math.round(state.vars.distract)}</b></span>
        <span class="is-fear">恐惧 <b>${Math.round(state.vars.fear)}</b></span>
        <span class="is-readable">已读 ${readCount} / 可读 ${view.available.length} · 未读 ${view.unread}</span>
      </div>
      <div class="wall-posts" id="wall-posts">${postsHtml}</div>
      <footer class="wall-foot">
        <span>未解锁 <b>${view.lockedCount}</b> 条 · 每条只结算一次</span>
        <span>FEED MIRROR // 预留注入接口 <b>injectWallPost()</b></span>
      </footer>
    </section>`;
    syncOverlay();
    if (focusTarget === 'close' || !focusTarget) {
      focusOverlay(wallOverlay);
    } else {
      const target = wallOverlay.querySelector(`[data-wall-id="${focusTarget}"]`) || wallOverlay.querySelector('[data-autofocus]');
      if (target) target.focus({ preventScroll: true });
    }
  }
  function openWall() {
    if (!app.state) return;
    if (app.overlay !== 'wall') app.previousFocus = document.activeElement;
    app.overlay = 'wall';
    renderWall('close');
  }
  function readWallPost(postId) {
    if (!app.state) return;
    const result = Engine.applyWallPost(app.state, STORY, postId, app.injected);
    if (!result.applied) {
      const map = { read: '这条帖子已经结算过了。', locked: '这条帖子尚未解锁。', missing: '帖子不存在或已被移除。' };
      toast(map[result.reason] || '无法读取这条帖子。', 'warn');
      Sound.error();
      renderWall('close');
      return;
    }
    Sound.post();
    persistAuto();
    renderTopbar();
    renderChoices();
    applyBodyState();
    const view = Engine.getWallView(app.state, STORY, app.injected);
    const nextUnread = view.available.find((post) => !post.read);
    renderWall(nextUnread ? nextUnread.id : 'close');
    toast(`已记下：${effectSummary(result.post.effects)}`, 'success');
  }

  /* ---------- 演示跳转与 API ---------- */
  function jumpChapter(chapterId) {
    const chapter = Engine.getChapter(STORY, chapterId);
    if (!chapter || !chapter.nodeId) { toast('这个章节没有可跳转的节点。', 'error'); return; }
    closeOverlay();
    cancelTyping();
    let state = (app.state && app.screen === 'game' && !app.preview) ? app.state : Engine.createState(STORY);
    try {
      Engine.enterNode(state, STORY, chapter.nodeId);
    } catch (error) { toast(error.message, 'error'); return; }
    app.state = state;
    app.preview = false;
    app.screen = state.ending ? 'ending' : 'game';
    if (app.screen === 'ending') {
      persistAuto();
      showEnding(false);
    } else {
      persistAuto();
      renderAll();
      scrollTop();
      focusNarrativeSoon();
      toast(`演示跳转：${chapter.label} · ${chapter.title}（${chapterStatusLabel(chapter)}）`, 'info');
    }
  }
  function previewEnding(endingId) {
    const ending = Engine.getEnding(STORY, endingId);
    if (!ending || !GATE_NODE) { toast('这个结局槽位尚不可预览。', 'error'); return; }
    closeOverlay();
    cancelTyping();
    try {
      const state = Engine.createPresetState(STORY, endingId);
      Engine.enterNode(state, STORY, GATE_NODE.id);
      app.state = state;
      app.preview = true;
      showEnding(true);
    } catch (error) {
      toast(error.message, 'error');
      Sound.error();
    }
  }
  function injectWallPost(raw) {
    try {
      const post = Engine.normalizeInjectedPost(raw);
      const existing = new Set([
        ...((STORY.wallFeed && STORY.wallFeed.posts) || []).map((item) => item.id),
        ...app.injected.map((item) => item.id)
      ]);
      if (existing.has(post.id)) throw new Error(`帖子 id 已存在：${post.id}`);
      app.injected.push(post);
      if (app.state && app.screen === 'game') {
        renderTopbar();
        if (app.overlay === 'wall') renderWall('close');
      }
      return { ok: true, post: Engine.clone(post) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }
  window.NarrativeGame = {
    version: STORY.meta.version,
    injectWallPost,
    openWallFeed() {
      if (!app.state || app.screen !== 'game') return false;
      openWall();
      return true;
    },
    getState() { return app.state ? Engine.clone(app.state) : null; }
  };

  /* ---------- 全局事件 ---------- */
  function handleAction(action, target) {
    switch (action) {
      case 'continue-game': continueGame(); break;
      case 'new-game': requestNewGame(); break;
      case 'go-title': goTitle(); break;
      case 'open-wall': openWall(); break;
      case 'open-status': openDrawer(); break;
      case 'open-save': openSaveModal(); break;
      case 'open-menu': openMenuModal(); break;
      case 'open-gallery': openGallery(); break;
      case 'open-dev': openDevModal(); break;
      case 'open-help': openHelpModal(); break;
      case 'close-overlay': closeOverlay(); break;
      case 'skip-typing': skipTyping(); break;
      case 'save-slot': saveSlot(target.dataset.slot); break;
      case 'load-slot': loadSlot(target.dataset.slot); break;
      case 'delete-slot': requestDeleteSlot(target.dataset.slot); break;
      case 'confirm-yes': {
        const fn = app.pendingConfirm;
        closeOverlay();
        if (typeof fn === 'function') fn();
        break;
      }
      case 'jump-chapter': jumpChapter(Number(target.dataset.chapter)); break;
      case 'preview-ending': previewEnding(target.dataset.ending); break;
      case 'toggle-pref': togglePref(target.dataset.pref); break;
      default: break;
    }
  }

  document.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      event.preventDefault();
      handleAction(actionEl.dataset.action, actionEl);
      return;
    }
    const wallBtn = event.target.closest('[data-wall-id]');
    if (wallBtn) {
      event.preventDefault();
      readWallPost(wallBtn.dataset.wallId);
      return;
    }
    if (event.target.classList && event.target.classList.contains('overlay')) closeOverlay();
  });

  if (gameScreen) {
    gameScreen.addEventListener('click', (event) => {
      if (event.target.closest('#skip-typing')) { skipTyping(); return; }
      if (event.target.closest('#narrative-body') && app.typing) { skipTyping(); return; }
      const choiceEl = event.target.closest('[data-choice-id]');
      if (choiceEl) {
        if (choiceEl.disabled || choiceEl.classList.contains('is-locked')) return;
        choose(choiceEl.dataset.choiceId);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (app.overlay) { event.preventDefault(); closeOverlay(); }
      return;
    }
    if (app.overlay) {
      if (event.key === 'Tab') trapFocus(event);
      return;
    }
    if (app.screen !== 'game') return;
    if (event.code === 'Space' || event.key === ' ') {
      const target = event.target;
      const interactive = target && target.closest && target.closest('button, a, input, textarea, select, [contenteditable="true"]');
      if (app.typing && !interactive) { event.preventDefault(); skipTyping(); }
      return;
    }
    if (/^[1-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      tryChooseIndex(Number(event.key) - 1);
    }
  });

  /* ---------- 初始化 ---------- */
  function init() {
    const initialMeta = readInitialMeta();
    app.unlocked = initialMeta.unlocked;
    app.prefs = initialMeta.prefs;
    applyMotionPref();
    app.screen = 'title';
    app.overlay = null;
    syncOverlay();
    renderAll();
  }
  init();
})();
