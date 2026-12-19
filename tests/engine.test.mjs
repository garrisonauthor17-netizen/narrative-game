import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import '../src/engine.js';

const Engine = globalThis.NGEngine;
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../data/story.js', import.meta.url), 'utf8'), sandbox);
const story = sandbox.window.NG_STORY;

test('故事数据通过结构校验', () => {
  assert.deepEqual(Engine.validateStory(story), []);
});

test('初始状态与默认 Flag', () => {
  const state = Engine.createState(story);
  assert.deepEqual(Object.keys(state.vars).sort(), ['charm', 'distract', 'fear', 'pharm_lore', 'social']);
  assert.deepEqual(Object.values(state.vars).sort((a, b) => a - b), [12, 20, 40, 56, 16].sort((a, b) => a - b));
  assert.equal(state.flags.has_dog, true);
  assert.equal(state.flags.flag_hide, false);
  assert.equal(state.flags.lie_diuretic, false);
  assert.equal(state.flags.flag_feed, false);
  assert.equal(state.flags.exam_result, 'pending');
});

test('进入序章节点：章节底噪 + onEnter 来源记账', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  assert.equal(state.vars.fear, 16, '12 + 4');
  assert.equal(state.fearSources['门锁'], 4);
  assert.equal(state.fearSources['章节底噪'], undefined, '初始恐惧 12 高于序章底噪 8，不应记账');
});

test('textByTone 按恐惧选择变体并保留兜底', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  const calm = Engine.selectText(Engine.getNode(story, 'prologue_01'), state, story);
  assert.equal(calm.id, 'calm');
  state.vars.fear = 70;
  const high = Engine.selectText(Engine.getNode(story, 'prologue_01'), state, story);
  assert.ok(high.text.length >= 3);
  assert.notDeepEqual(high.text, calm.text);
});

test('数值增量、Flag 写入、章节底噪与结局判定', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  const before = state.vars.social;
  Engine.choose(state, story, 'pro_hide');
  assert.equal(state.flags.flag_hide, true);
  assert.equal(state.vars.social, before - 8);
  assert.equal(state.nodeId, 'prologue_02');
  assert.equal(state.fearSources['门锁'], 4);
  assert.equal(state.fearSources['暴露'], 10);
  assert.equal(state.fearSources['关系'], 3);
  assert.equal(state.vars.fear, 29, '16 + 10（藏匿）→ 26，进入 prologue_02 后 onEnter +3 → 29；序章底噪 8 不触发');
});

test('章节跳转抬高恐惧底噪并记录差额', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  Engine.enterNode(state, story, 'ch4_stub');
  assert.ok(state.vars.fear >= 52);
  assert.equal(state.vars.fear, 52);
  assert.equal(state.fearSources['章节底噪'], 36, '16 → 52 的差额记入章节底噪');
});

test('锁死选项：charm>=70 才可用；不满足时给出 lockedHint', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  let items = Engine.getChoices(state, Engine.getNode(story, 'prologue_01'), story);
  const locked = items.find((item) => item.id === 'pro_act');
  assert.equal(locked.locked, true);
  assert.ok(locked.lockedHint.includes('笑'));
  state.vars.charm = 75;
  items = Engine.getChoices(state, Engine.getNode(story, 'prologue_01'), story);
  assert.equal(items.find((item) => item.id === 'pro_act').locked, false);
});

test('墙外终端：解锁链、每条只结算一次、药理可达结局门槛', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  let view = Engine.getWallView(state, story, []);
  assert.deepEqual(view.available.map((post) => post.id), ['wf_001', 'wf_004', 'wf_005']);
  assert.equal(Engine.applyWallPost(state, story, 'wf_001', []).applied, true);
  assert.equal(Engine.applyWallPost(state, story, 'wf_001', []).reason, 'read');
  view = Engine.getWallView(state, story, []);
  assert.ok(view.available.some((post) => post.id === 'wf_002'), '药理达到 24 后解锁 wf_002');
  assert.equal(view.available.find((post) => post.id === 'wf_001').read, true);
  Engine.applyWallPost(state, story, 'wf_002', []);
  Engine.applyWallPost(state, story, 'wf_003', []);
  assert.equal(state.vars.pharm_lore, 16 + 8 + 9 + 8);
  assert.equal(state.fearSources['刷帖 · 黑话'], 2);
  assert.equal(state.fearSources['刷帖 · 确认'], 4);
  assert.equal(state.fearSources['刷帖 · 副作用'], 3);
  assert.ok(Engine.getWallView(state, story, []).available.some((post) => post.id === 'wf_003'));
});

test('注入帖子接口：校验 id/正文并参与解锁逻辑', () => {
  assert.throws(() => Engine.normalizeInjectedPost({ id: 'live_001', body: '' }), /body/);
  assert.throws(() => Engine.normalizeInjectedPost({ id: 'bad id!', body: 'ok' }), /id/);
  const post = Engine.normalizeInjectedPost({
    id: 'live_001', tag: '#实时', handle: '@night_bus', body: '测试注入帖',
    effects: { varsDelta: { pharm_lore: 3, distract: -1, fear: 1 }, setFlags: { flag_feed: true } }
  });
  assert.equal(post.id, 'live_001');
  assert.equal(post.effects.varsDelta.pharm_lore, 3);
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  const injected = [post];
  const result = Engine.applyWallPost(state, story, 'live_001', injected);
  assert.equal(result.applied, true);
  assert.equal(state.vars.pharm_lore, 19);
  assert.equal(state.flags.flag_feed, true);
  assert.equal(Engine.applyWallPost(state, story, 'live_001', injected).reason, 'read');
  const hidden = Engine.normalizeInjectedPost({ id: 'live_002', body: '未解锁', requires: { all: [{ var: 'pharm_lore', gte: 99 }] } });
  const view = Engine.getWallView(state, story, [...injected, hidden]);
  assert.ok(view.available.some((item) => item.id === 'live_001' && item.read));
  assert.ok(!view.available.some((item) => item.id === 'live_002'));
  assert.equal(view.lockedCount, 4);
});

test('四个结局槽位均可用预设值命中，且判定优先级正确', () => {
  const expected = [
    ['dark', 'ending_dark'],
    ['break_free', 'ending_break_free'],
    ['scarred', 'ending_scarred'],
    ['lucky', 'ending_lucky']
  ];
  for (const [preset, slotFlag] of expected) {
    const state = Engine.createPresetState(story, preset);
    Engine.enterNode(state, story, 'ending_gate');
    assert.equal(state.ending, preset, `preset ${preset}`);
    assert.equal(state.flags[slotFlag], true, `槽位 Flag ${slotFlag}`);
  }
});

test('结局判定顺序：黑暗线压过其他条件', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  state.vars = { ...state.vars, fear: 84, social: 70, pharm_lore: 60, charm: 80, distract: 10 };
  state.flags.flag_hide = false;
  const ending = Engine.resolveEnding(state, story);
  assert.equal(ending.id, 'dark');
});

test('存档序列化：hydrateState 往返一致，坏档返回 null', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  Engine.choose(state, story, 'pro_feed');
  const round = Engine.hydrateState(JSON.parse(JSON.stringify(state)), story);
  assert.ok(round);
  assert.deepEqual(round.vars, state.vars);
  assert.deepEqual(round.flags, state.flags);
  assert.equal(round.nodeId, state.nodeId);
  assert.equal(Engine.hydrateState(null, story), null);
  const tolerant = Engine.hydrateState({ ...JSON.parse(JSON.stringify(state)), vars: { ...state.vars, fear: 'x' } }, story);
  assert.ok(tolerant, '单个坏数值不应让整档不可读');
  assert.equal(tolerant.vars.fear, 12, '坏数值回退到默认值');
  assert.equal(Engine.hydrateState({ ...JSON.parse(JSON.stringify(state)), nodeId: 'missing_node' }, story), null);
});

test('正常路线可到结局节点并结算（破局生还演示线）', () => {
  const state = Engine.createState(story);
  Engine.enterNode(state, story, 'prologue_01');
  Engine.choose(state, story, 'pro_feed');
  Engine.choose(state, story, 'call_silent');
  for (const id of ['wf_001', 'wf_002', 'wf_003', 'wf_004', 'wf_005']) {
    assert.equal(Engine.applyWallPost(state, story, id, []).applied, true, id);
  }
  assert.ok(state.vars.pharm_lore >= 41, '读完前三条药理帖后为 41，还差第 1 章解锁的 wf_006');
  assert.ok(state.vars.social >= 58);
  for (const id of ['ch1_stub', 'ch2_stub', 'ch3_stub', 'ch4_stub', 'ch5_stub', 'ch6_stub']) {
    Engine.enterNode(state, story, id);
    if (id === 'ch1_stub') assert.equal(Engine.applyWallPost(state, story, 'wf_006', []).applied, true, '第 1 章解锁 wf_006');
  }
  assert.ok(state.vars.fear >= 64);
  assert.equal(state.vars.pharm_lore, 45);
  assert.equal(state.vars.social, 58);
  Engine.choose(state, story, 'ch6_resolve');
  assert.equal(state.ending, 'break_free');
  assert.equal(state.flags.ending_break_free, true);
  assert.equal(state.flags.ending_scarred, false);
  assert.equal(state.vars.fear, 66, '第 6 章底噪 72，破局结局 fear -6 → 66');
});
