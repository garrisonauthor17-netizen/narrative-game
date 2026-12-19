/* 《生存还是毁灭》数据驱动节点引擎 —— 纯逻辑，无 DOM 依赖。浏览器挂到 window.NGEngine，Node 测试直接 import。 */
(function (root) {
  'use strict';

  const OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'];

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function isEmptyObject(value) {
    return isPlainObject(value) && Object.keys(value).length === 0;
  }

  function compareOps(actual, spec) {
    if (typeof actual !== 'number' || Number.isNaN(actual)) return false;
    for (const op of OPS) {
      if (!(op in spec)) continue;
      const expected = spec[op];
      if (op === 'eq' && !(actual === expected)) return false;
      if (op === 'neq' && !(actual !== expected)) return false;
      if (op === 'gt' && !(actual > expected)) return false;
      if (op === 'gte' && !(actual >= expected)) return false;
      if (op === 'lt' && !(actual < expected)) return false;
      if (op === 'lte' && !(actual <= expected)) return false;
    }
    return true;
  }

  function checkCondition(cond, state, story) {
    if (cond == null) return true;
    if (!isPlainObject(cond)) return false;
    if ('always' in cond) return cond.always !== false;
    if (Array.isArray(cond.all)) {
      if (!cond.all.every((child) => checkCondition(child, state, story))) return false;
    }
    if (Array.isArray(cond.any)) {
      if (cond.any.length === 0 || !cond.any.some((child) => checkCondition(child, state, story))) return false;
    }
    if (cond.not !== undefined) {
      if (checkCondition(cond.not, state, story)) return false;
    }
    if ('var' in cond) {
      if (!compareOps(state.vars[cond.var], cond)) return false;
    }
    if ('flag' in cond) {
      const value = state.flags[cond.flag];
      if ('eq' in cond && !(value === cond.eq)) return false;
      if ('neq' in cond && !(value !== cond.neq)) return false;
      if ('truthy' in cond && Boolean(value) !== Boolean(cond.truthy)) return false;
    }
    if ('chapter' in cond) {
      if (!compareOps(Number(state.chapter), cond.chapter)) return false;
    }
    return true;
  }

  function normalizeText(text) {
    if (Array.isArray(text)) return text.filter((line) => typeof line === 'string' && line.length > 0);
    if (typeof text === 'string' && text.length > 0) return [text];
    return [];
  }

  function getNode(story, nodeId) {
    return story.nodes.find((node) => node.id === nodeId) || null;
  }

  function getChapter(story, chapterId) {
    return story.chapters.find((chapter) => chapter.id === chapterId) || null;
  }

  function getEnding(story, endingId) {
    return story.endings.find((ending) => ending.id === endingId) || null;
  }

  function getVarMeta(story, varId) {
    return story.vars.find((item) => item.id === varId) || null;
  }

  function getFlagMeta(story, flagId) {
    return story.flags.find((item) => item.id === flagId) || null;
  }

  function getToneLevel(state, story) {
    const fear = Number(state.vars.fear) || 0;
    const levels = story.toneLevels || [];
    return levels.find((level) => fear <= level.max) || levels[levels.length - 1] || { id: 'calm', label: '低鸣', max: 100 };
  }

  function setFlagChecked(state, story, flagId, value) {
    const meta = getFlagMeta(story, flagId);
    if (!meta) return false;
    if (meta.type === 'boolean') {
      state.flags[flagId] = Boolean(value);
      return true;
    }
    if (meta.type === 'enum') {
      const allowed = (meta.options || []).some((option) => option.value === value);
      if (!allowed) return false;
    }
    state.flags[flagId] = value;
    return true;
  }

  function applyEffects(state, effects, story, fallbackFearSource) {
    if (!isPlainObject(effects)) return state;
    if (isPlainObject(effects.varsDelta)) {
      for (const [varId, rawDelta] of Object.entries(effects.varsDelta)) {
        const meta = getVarMeta(story, varId);
        if (!meta || typeof rawDelta !== 'number' || !Number.isFinite(rawDelta)) continue;
        const before = Number(state.vars[varId]) || 0;
        const after = clamp(before + rawDelta, meta.min ?? 0, meta.max ?? 100);
        const actual = after - before;
        state.vars[varId] = after;
        if (varId === 'fear' && actual !== 0) {
          const source = effects.fearSource || fallbackFearSource || '未分类';
          state.fearSources[source] = (state.fearSources[source] || 0) + actual;
        }
      }
    }
    if (isPlainObject(effects.setFlags)) {
      for (const [flagId, value] of Object.entries(effects.setFlags)) {
        setFlagChecked(state, story, flagId, value);
      }
    }
    state.updatedAt = Date.now();
    return state;
  }

  function applyChapterFloor(state, story, chapterId) {
    const chapter = getChapter(story, chapterId);
    const floor = chapter && typeof chapter.fearFloor === 'number' ? clamp(chapter.fearFloor, 0, 100) : 0;
    if (state.vars.fear < floor) {
      const diff = floor - state.vars.fear;
      state.vars.fear = floor;
      state.fearSources['章节底噪'] = (state.fearSources['章节底噪'] || 0) + diff;
    }
  }

  function createState(story) {
    const now = Date.now();
    const vars = {};
    const flags = {};
    story.vars.forEach((meta) => { vars[meta.id] = meta.default; });
    story.flags.forEach((meta) => { flags[meta.id] = clone(meta.default); });
    return {
      version: story.meta.saveVersion || 1,
      nodeId: null,
      chapter: 0,
      vars,
      flags,
      ending: null,
      history: [],
      visited: {},
      wallRead: [],
      fearSources: {},
      startedAt: now,
      updatedAt: now
    };
  }

  function resolveEnding(state, story) {
    const ordered = [...story.endings].sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));
    return ordered.find((ending) => checkCondition(ending.condition, state, story)) || ordered[ordered.length - 1] || null;
  }

  function enterNode(state, story, nodeId) {
    const node = getNode(story, nodeId);
    if (!node) throw new Error(`Unknown node: ${nodeId}`);
    state.nodeId = nodeId;
    state.chapter = node.chapter ?? 0;
    state.ending = null;
    applyChapterFloor(state, story, state.chapter);
    applyEffects(state, node.onEnter, story, node.fearSource || '处境');
    state.visited[nodeId] = (state.visited[nodeId] || 0) + 1;
    if (node.resolveEnding) {
      const ending = resolveEnding(state, story);
      if (ending) {
        state.ending = ending.id;
        const slotFlag = `ending_${ending.id}`;
        if (getFlagMeta(story, slotFlag)) state.flags[slotFlag] = true;
        applyEffects(state, ending.effects, story, ending.fearSource || '结局');
      }
    }
    state.updatedAt = Date.now();
    return state;
  }

  function selectText(node, state, story) {
    if (Array.isArray(node.textByTone)) {
      for (const variant of node.textByTone) {
        if (checkCondition(variant.when, state, story)) {
          return {
            id: variant.id || 'tone',
            label: variant.label || '',
            text: normalizeText(variant.text)
          };
        }
      }
      if (node.text !== undefined) {
        return { id: 'default', label: node.toneLabel || '', text: normalizeText(node.text) };
      }
      return { id: 'empty', label: '', text: [] };
    }
    return { id: 'default', label: node.toneLabel || '', text: normalizeText(node.text) };
  }

  function getChoices(state, node, story) {
    const choices = Array.isArray(node.choices) ? node.choices : [];
    const visible = choices.filter((choice) => checkCondition(choice.showIf, state, story));
    return visible.map((choice) => {
      const locked = !checkCondition(choice.requires, state, story);
      return {
        id: choice.id,
        label: choice.label,
        hint: choice.hint || '',
        locked,
        lockedHint: locked ? (choice.lockedHint || '条件不足，这个选项现在走不通。') : '',
        distort: Boolean(choice.distort),
        choice
      };
    });
  }

  function choose(state, story, choiceId) {
    const node = getNode(story, state.nodeId);
    if (!node) throw new Error(`Unknown current node: ${state.nodeId}`);
    if (node.resolveEnding) throw new Error('This node resolves an ending and has no choices.');
    const choice = (node.choices || []).find((item) => item.id === choiceId);
    if (!choice) throw new Error(`Unknown choice "${choiceId}" in node "${node.id}".`);
    if (!checkCondition(choice.showIf, state, story)) throw new Error(`Choice "${choiceId}" is hidden.`);
    if (!checkCondition(choice.requires, state, story)) throw new Error(`Choice "${choiceId}" is locked.`);
    state.history.push({ nodeId: node.id, choiceId: choice.id, label: choice.label, at: Date.now() });
    applyEffects(state, choice.effects, story, node.fearSource || '选择');
    if (choice.setFlags && !choice.effects) {
      applyEffects(state, { setFlags: choice.setFlags }, story);
    }
    enterNode(state, story, choice.goto);
    return state;
  }

  function normalizeInjectedPost(raw) {
    if (!isPlainObject(raw)) throw new Error('注入帖必须是一个对象。');
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!/^[A-Za-z0-9_.-]{3,64}$/.test(id)) throw new Error('注入帖 id 需为 3–64 位字母、数字、下划线、点或短横线。');
    const body = typeof raw.body === 'string' ? raw.body.trim() : '';
    if (!body) throw new Error('注入帖 body 不能为空。');
    const post = {
      id,
      tag: typeof raw.tag === 'string' && raw.tag.trim() ? raw.tag.trim().slice(0, 24) : '#实时',
      handle: typeof raw.handle === 'string' && raw.handle.trim() ? raw.handle.trim().slice(0, 32) : '@live_feed',
      time: typeof raw.time === 'string' && raw.time.trim() ? raw.time.trim().slice(0, 12) : 'NOW',
      floor: typeof raw.floor === 'string' && raw.floor.trim() ? raw.floor.trim().slice(0, 16) : 'LIVE',
      body: body.slice(0, 2000),
      injected: true
    };
    if (raw.requires !== undefined) post.requires = clone(raw.requires);
    if (raw.effects !== undefined) {
      if (!isPlainObject(raw.effects)) throw new Error('注入帖 effects 必须是对象。');
      post.effects = {};
      if (raw.effects.varsDelta !== undefined) {
        if (!isPlainObject(raw.effects.varsDelta)) throw new Error('effects.varsDelta 必须是对象。');
        post.effects.varsDelta = {};
        for (const [key, value] of Object.entries(raw.effects.varsDelta)) {
          if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`effects.varsDelta.${key} 必须是数字。`);
          post.effects.varsDelta[key] = value;
        }
      }
      if (raw.effects.setFlags !== undefined) {
        if (!isPlainObject(raw.effects.setFlags)) throw new Error('effects.setFlags 必须是对象。');
        post.effects.setFlags = clone(raw.effects.setFlags);
      }
      if (typeof raw.effects.fearSource === 'string') post.effects.fearSource = raw.effects.fearSource.slice(0, 40);
    }
    return post;
  }

  function collectWallPosts(story, extraPosts) {
    const all = Array.isArray(story.wallFeed && story.wallFeed.posts) ? [...story.wallFeed.posts] : [];
    if (Array.isArray(extraPosts)) {
      for (const post of extraPosts) {
        if (!post || typeof post.id !== 'string') continue;
        const existing = all.findIndex((item) => item.id === post.id);
        if (existing >= 0) all[existing] = post;
        else all.push(post);
      }
    }
    return all;
  }

  function getWallView(state, story, extraPosts) {
    const all = collectWallPosts(story, extraPosts);
    const readSet = new Set(state.wallRead || []);
    const available = all
      .filter((post) => checkCondition(post.requires, state, story))
      .map((post) => ({ ...post, read: readSet.has(post.id) }));
    return {
      available,
      unread: available.filter((post) => !post.read).length,
      lockedCount: all.length - available.length,
      total: all.length
    };
  }

  function applyWallPost(state, story, postId, extraPosts) {
    const all = collectWallPosts(story, extraPosts);
    const post = all.find((item) => item.id === postId);
    if (!post) return { applied: false, reason: 'missing', state };
    if (!checkCondition(post.requires, state, story)) return { applied: false, reason: 'locked', state };
    const readSet = new Set(state.wallRead || []);
    if (readSet.has(post.id)) return { applied: false, reason: 'read', state };
    readSet.add(post.id);
    state.wallRead = Array.from(readSet);
    applyEffects(state, post.effects, story, post.fearSource || `刷帖 · ${post.tag || '帖子'}`);
    state.updatedAt = Date.now();
    return { applied: true, post, state };
  }

  function hydrateState(raw, story) {
    const source = isPlainObject(raw) && isPlainObject(raw.state) ? raw.state : raw;
    if (!isPlainObject(source)) return null;
    const node = getNode(story, source.nodeId);
    if (!node) return null;
    const fresh = createState(story);
    const state = fresh;
    state.nodeId = node.id;
    state.chapter = node.chapter ?? 0;
    if (isPlainObject(source.vars)) {
      for (const meta of story.vars) {
        const value = source.vars[meta.id];
        if (typeof value === 'number' && Number.isFinite(value)) {
          state.vars[meta.id] = clamp(value, meta.min ?? 0, meta.max ?? 100);
        }
      }
    }
    if (isPlainObject(source.flags)) {
      for (const meta of story.flags) {
        if (!(meta.id in source.flags)) continue;
        const value = source.flags[meta.id];
        if (meta.type === 'boolean') state.flags[meta.id] = Boolean(value);
        else if (meta.type === 'enum') {
          if ((meta.options || []).some((option) => option.value === value)) state.flags[meta.id] = value;
        } else {
          state.flags[meta.id] = value;
        }
      }
    }
    state.ending = null;
    if (isPlainObject(source.fearSources)) {
      for (const [key, value] of Object.entries(source.fearSources)) {
        if (typeof value === 'number' && Number.isFinite(value)) state.fearSources[key] = value;
      }
    }
    state.history = Array.isArray(source.history)
      ? source.history.filter((item) => isPlainObject(item) && typeof item.choiceId === 'string').slice(-500)
      : [];
    state.visited = {};
    if (isPlainObject(source.visited)) {
      for (const [key, value] of Object.entries(source.visited)) {
        if (typeof value === 'number' && Number.isFinite(value) && value >= 0) state.visited[key] = value;
      }
    }
    state.wallRead = Array.isArray(source.wallRead)
      ? Array.from(new Set(source.wallRead.filter((item) => typeof item === 'string')))
      : [];
    if (typeof source.startedAt === 'number') state.startedAt = source.startedAt;
    if (typeof source.updatedAt === 'number') state.updatedAt = source.updatedAt;
    if (node.resolveEnding) {
      const ending = getEnding(story, source.ending) || resolveEnding(state, story);
      if (ending) {
        state.ending = ending.id;
        const slotFlag = `ending_${ending.id}`;
        if (getFlagMeta(story, slotFlag)) state.flags[slotFlag] = true;
      }
    }
    return state;
  }

  function createPresetState(story, endingId) {
    const preset = story.devPresets && story.devPresets[endingId];
    if (!preset) throw new Error(`Unknown dev preset: ${endingId}`);
    const state = createState(story);
    if (isPlainObject(preset.vars)) {
      for (const [key, value] of Object.entries(preset.vars)) {
        const meta = getVarMeta(story, key);
        if (meta && typeof value === 'number') state.vars[key] = clamp(value, meta.min ?? 0, meta.max ?? 100);
      }
    }
    if (isPlainObject(preset.flags)) {
      for (const [key, value] of Object.entries(preset.flags)) setFlagChecked(state, story, key, value);
    }
    return state;
  }

  function describeState(state, story) {
    if (!state) return '尚无进度';
    if (state.ending) {
      const ending = getEnding(story, state.ending);
      return `结局 · ${ending ? ending.title : state.ending}`;
    }
    const chapter = getChapter(story, state.chapter);
    const node = getNode(story, state.nodeId);
    if (chapter && node) return `${chapter.label} · ${node.title}`;
    return node ? node.title : '未知位置';
  }

  /* ---------- 数据校验（测试与启动时使用） ---------- */

  function validateCondition(cond, ctx, path, errors) {
    if (cond == null) return;
    if (!isPlainObject(cond)) {
      errors.push(`${path}: 条件必须是对象`);
      return;
    }
    const keys = Object.keys(cond);
    const composite = ['all', 'any', 'not', 'always'];
    const leaf = ['var', 'flag', 'chapter'];
    const presentLeaf = leaf.filter((key) => key in cond);
    if (presentLeaf.length > 0) {
      if (presentLeaf.length > 1) errors.push(`${path}: 一个条件对象只能包含一种叶子条件`);
      if ('var' in cond) {
        if (!ctx.varIds.has(cond.var)) errors.push(`${path}: 未知数值 ${cond.var}`);
        const allowed = ['var', ...OPS];
        for (const key of keys) if (!allowed.includes(key)) errors.push(`${path}: 未知字段 ${key}`);
        const ops = OPS.filter((op) => op in cond);
        if (ops.length === 0) errors.push(`${path}: 数值条件缺少比较符`);
        for (const op of ops) if (typeof cond[op] !== 'number' || Number.isNaN(cond[op])) errors.push(`${path}.${op}: 必须是数字`);
      }
      if ('flag' in cond) {
        const meta = ctx.flagMap.get(cond.flag);
        if (!meta) errors.push(`${path}: 未知 Flag ${cond.flag}`);
        const allowed = ['flag', 'eq', 'neq', 'truthy'];
        for (const key of keys) if (!allowed.includes(key)) errors.push(`${path}: 未知字段 ${key}`);
        const ops = ['eq', 'neq', 'truthy'].filter((op) => op in cond);
        if (ops.length === 0) errors.push(`${path}: Flag 条件缺少比较符`);
        if (meta) {
          for (const op of ['eq', 'neq']) {
            if (!(op in cond)) continue;
            const value = cond[op];
            if (meta.type === 'boolean' && typeof value !== 'boolean') errors.push(`${path}.${op}: ${cond.flag} 应为布尔值`);
            if (meta.type === 'enum' && !(meta.options || []).some((item) => item.value === value)) errors.push(`${path}.${op}: ${cond.flag} 值不在枚举内`);
          }
        }
        if ('truthy' in cond && typeof cond.truthy !== 'boolean') errors.push(`${path}.truthy: 应为布尔值`);
      }
      if ('chapter' in cond) {
        if (!isPlainObject(cond.chapter)) errors.push(`${path}.chapter: 必须是对象`);
        else {
          for (const key of keys) if (key !== 'chapter') errors.push(`${path}: 未知字段 ${key}`);
          const ops = OPS.filter((op) => op in cond.chapter);
          if (ops.length === 0) errors.push(`${path}.chapter: 缺少比较符`);
          for (const op of ops) if (typeof cond.chapter[op] !== 'number') errors.push(`${path}.chapter.${op}: 必须是数字`);
          for (const key of Object.keys(cond.chapter)) if (!OPS.includes(key)) errors.push(`${path}.chapter: 未知比较符 ${key}`);
        }
      }
      return;
    }
    for (const key of keys) {
      if (!composite.includes(key)) {
        errors.push(`${path}: 未知条件字段 ${key}`);
        return;
      }
    }
    if ('always' in cond && typeof cond.always !== 'boolean') errors.push(`${path}.always: 应为布尔值`);
    for (const key of ['all', 'any']) {
      if (!(key in cond)) continue;
      if (!Array.isArray(cond[key])) errors.push(`${path}.${key}: 应为数组`);
      else cond[key].forEach((child, index) => validateCondition(child, ctx, `${path}.${key}[${index}]`, errors));
    }
    if ('not' in cond) validateCondition(cond.not, ctx, `${path}.not`, errors);
  }

  function validateEffects(effects, ctx, path, errors) {
    if (effects == null) return;
    if (!isPlainObject(effects)) {
      errors.push(`${path}: 效果必须是对象`);
      return;
    }
    for (const key of Object.keys(effects)) {
      if (!['varsDelta', 'setFlags', 'fearSource'].includes(key)) errors.push(`${path}: 未知效果字段 ${key}`);
    }
    if (effects.varsDelta !== undefined) {
      if (!isPlainObject(effects.varsDelta)) errors.push(`${path}.varsDelta: 应为对象`);
      else {
        for (const [key, value] of Object.entries(effects.varsDelta)) {
          if (!ctx.varIds.has(key)) errors.push(`${path}.varsDelta: 未知数值 ${key}`);
          if (typeof value !== 'number' || !Number.isFinite(value)) errors.push(`${path}.varsDelta.${key}: 应为数字`);
        }
      }
    }
    if (effects.setFlags !== undefined) {
      if (!isPlainObject(effects.setFlags)) errors.push(`${path}.setFlags: 应为对象`);
      else {
        for (const [key, value] of Object.entries(effects.setFlags)) {
          const meta = ctx.flagMap.get(key);
          if (!meta) {
            errors.push(`${path}.setFlags: 未知 Flag ${key}`);
            continue;
          }
          if (meta.type === 'boolean' && typeof value !== 'boolean') errors.push(`${path}.setFlags.${key}: 应为布尔值`);
          if (meta.type === 'enum' && !(meta.options || []).some((option) => option.value === value)) errors.push(`${path}.setFlags.${key}: 值不在枚举内`);
        }
      }
    }
    if (effects.fearSource !== undefined && typeof effects.fearSource !== 'string') errors.push(`${path}.fearSource: 应为字符串`);
  }

  function validateStory(story) {
    const errors = [];
    if (!isPlainObject(story)) return ['story 必须是对象'];
    if (!isPlainObject(story.meta)) errors.push('meta 缺失');
    const varIds = new Set();
    (story.vars || []).forEach((meta, index) => {
      if (!meta || typeof meta.id !== 'string') errors.push(`vars[${index}]: 缺少 id`);
      else if (varIds.has(meta.id)) errors.push(`vars: 重复 id ${meta.id}`);
      else varIds.add(meta.id);
      if (meta && (typeof meta.default !== 'number' || meta.default < 0 || meta.default > 100)) errors.push(`vars.${meta.id}: default 应在 0–100`);
    });
    const flagMap = new Map();
    (story.flags || []).forEach((meta, index) => {
      if (!meta || typeof meta.id !== 'string') errors.push(`flags[${index}]: 缺少 id`);
      else if (flagMap.has(meta.id)) errors.push(`flags: 重复 id ${meta.id}`);
      else flagMap.set(meta.id, meta);
    });
    const chapterIds = new Set();
    (story.chapters || []).forEach((chapter) => {
      if (chapterIds.has(chapter.id)) errors.push(`chapters: 重复 id ${chapter.id}`);
      chapterIds.add(chapter.id);
      if (typeof chapter.fearFloor !== 'number' || chapter.fearFloor < 0 || chapter.fearFloor > 100) errors.push(`chapter ${chapter.id}: fearFloor 非法`);
    });
    const nodeMap = new Map();
    (story.nodes || []).forEach((node, index) => {
      if (!node || typeof node.id !== 'string') errors.push(`nodes[${index}]: 缺少 id`);
      else if (nodeMap.has(node.id)) errors.push(`nodes: 重复 id ${node.id}`);
      else nodeMap.set(node.id, node);
    });
    const ctx = { varIds, flagMap };
    if (!nodeMap.has(story.startNode)) errors.push(`startNode 不存在: ${story.startNode}`);
    const endingIds = new Set();
    const endingSlots = new Set();
    (story.endings || []).forEach((ending) => {
      if (endingIds.has(ending.id)) errors.push(`endings: 重复 id ${ending.id}`);
      endingIds.add(ending.id);
      if (endingSlots.has(ending.slot)) errors.push(`endings: 重复 slot ${ending.slot}`);
      endingSlots.add(ending.slot);
      validateCondition(ending.condition, ctx, `endings.${ending.id}.condition`, errors);
      validateEffects(ending.effects, ctx, `endings.${ending.id}.effects`, errors);
      const slotFlag = flagMap.get(`ending_${ending.id}`);
      if (!slotFlag) errors.push(`endings.${ending.id}: 缺少槽位 Flag ending_${ending.id}`);
      if (!Array.isArray(ending.text) && typeof ending.text !== 'string') errors.push(`endings.${ending.id}: 缺少 text`);
      if (!Number.isFinite(ending.priority)) errors.push(`endings.${ending.id}: 缺少 priority`);
    });
    if (!(story.endings || []).some((ending) => ending.condition && ending.condition.always === true)) {
      errors.push('endings: 至少需要一个兜底结局（condition.always = true）');
    }
    if (story.chapters) {
      for (const chapter of story.chapters) {
        if (chapter.nodeId && !nodeMap.has(chapter.nodeId)) errors.push(`chapter ${chapter.id}: nodeId 不存在 ${chapter.nodeId}`);
      }
    }
    for (const node of story.nodes || []) {
      if (!chapterIds.has(node.chapter)) errors.push(`node ${node.id}: 未知章节 ${node.chapter}`);
      validateEffects(node.onEnter, ctx, `node ${node.id}.onEnter`, errors);
      if (node.textByTone !== undefined) {
        if (!Array.isArray(node.textByTone) || node.textByTone.length === 0) errors.push(`node ${node.id}: textByTone 应为非空数组`);
        else {
          node.textByTone.forEach((variant, index) => {
            validateCondition(variant.when, ctx, `node ${node.id}.textByTone[${index}].when`, errors);
            if (!variant.text) errors.push(`node ${node.id}.textByTone[${index}]: 缺少 text`);
          });
          const last = node.textByTone[node.textByTone.length - 1];
          if (node.text === undefined && last.when !== undefined && !isEmptyObject(last.when)) {
            errors.push(`node ${node.id}: textByTone 最后一个变体应为无条件兜底，或提供 node.text`);
          }
        }
      } else if (!node.text && !node.resolveEnding) {
        errors.push(`node ${node.id}: 缺少 text 或 textByTone`);
      }
      if (!node.resolveEnding) {
        if (!Array.isArray(node.choices) || node.choices.length === 0) errors.push(`node ${node.id}: 缺少 choices`);
        else {
          const choiceIds = new Set();
          node.choices.forEach((choice) => {
            if (!choice.id || choiceIds.has(choice.id)) errors.push(`node ${node.id}: choice id 缺失或重复 ${choice.id}`);
            choiceIds.add(choice.id);
            if (!nodeMap.has(choice.goto)) errors.push(`node ${node.id}/${choice.id}: goto 不存在 ${choice.goto}`);
            if (!choice.label) errors.push(`node ${node.id}/${choice.id}: 缺少 label`);
            validateCondition(choice.requires, ctx, `node ${node.id}/${choice.id}.requires`, errors);
            validateCondition(choice.showIf, ctx, `node ${node.id}/${choice.id}.showIf`, errors);
            validateEffects(choice.effects, ctx, `node ${node.id}/${choice.id}.effects`, errors);
          });
        }
      }
    }
    (story.wallFeed && story.wallFeed.posts || []).forEach((post) => {
      validateCondition(post.requires, ctx, `wall.${post.id}.requires`, errors);
      validateEffects(post.effects, ctx, `wall.${post.id}.effects`, errors);
      if (!post.id || !post.body) errors.push(`wall: 帖子缺少 id 或 body`);
    });
    if (!(story.nodes || []).some((node) => node.resolveEnding)) errors.push('nodes: 缺少结局判定节点（resolveEnding: true）');
    if (story.devPresets) {
      for (const [key, preset] of Object.entries(story.devPresets)) {
        if (!endingIds.has(key)) errors.push(`devPresets.${key}: 没有对应结局`);
        for (const varKey of Object.keys(preset.vars || {})) if (!varIds.has(varKey)) errors.push(`devPresets.${key}: 未知数值 ${varKey}`);
        for (const flagKey of Object.keys(preset.flags || {})) if (!flagMap.has(flagKey)) errors.push(`devPresets.${key}: 未知 Flag ${flagKey}`);
      }
    }
    return errors;
  }

  const Engine = {
    OPS,
    clone,
    clamp,
    checkCondition,
    applyEffects,
    applyChapterFloor,
    createState,
    enterNode,
    selectText,
    getChoices,
    choose,
    resolveEnding,
    normalizeInjectedPost,
    getWallView,
    applyWallPost,
    hydrateState,
    createPresetState,
    describeState,
    getNode,
    getChapter,
    getEnding,
    getToneLevel,
    validateStory
  };

  root.NGEngine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
