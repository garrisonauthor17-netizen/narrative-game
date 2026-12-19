# 生存还是毁灭 · SURVIVE / OR / DESTROY

网页端心理惊悚文字冒险的 **可运行 MVP（v0.1.0-mvp）**：数据驱动节点引擎、五维数值与隐患 Flag、墙外社群终端（wall_feed）、自动 / 手动存档、四种结局收束槽位与演示跳转。当前只搭骨架，序章有 2 个可玩节点，第 1–6 章为可推进的占位节点，完整剧情按章节逐步填入 `data/story.json`。

> 本作含心理压力、家庭与校园冲突、物质使用等虚构描写，不构成任何医疗或用药建议。如果你正处在现实危机中，请优先联系身边可信任的人或当地紧急援助。

![游戏界面（桌面）](docs/screenshots/game-desktop.png)

## 运行方式

**方式一：直接打开（零依赖）**

双击 `index.html` 即可。数据以 `data/story.js`（UMD 包装）加载，`file://` 下也能运行；不需要构建、联网或安装依赖。

**方式二：本地静态服务（推荐，存档按 origin 隔离更稳定）**

需要 Node.js ≥ 20：

```bash
npm start                # 等价于 node scripts/serve.mjs，默认 http://127.0.0.1:4173
PORT=8080 npm start      # 改端口（Windows PowerShell：$env:PORT=8080; npm start）
```

也可以用任意静态服务器（如 `python -m http.server`）托管仓库根目录。游戏无外部依赖、无外部字体 / 图片 / 音频请求。

## 当前已完成内容

- **序章可玩**：`prologue_01`（埋药与门锁没电）→ `prologue_02`（来电），含按恐惧值切换的 `textByTone` 文本、锁死选项（`charm ≥ 70` 的“拆掉门锁”）、Flag 写入与章节底噪。
- **章节骨架**：第 1 章（闪回）至第 6 章（结局收束）各有一个占位节点，可一路推进到 `ending_gate` 完成结算；章节下限恐惧底噪依次为 8 / 18 / 28 / 40 / 52 / 64 / 72。
- **核心数值（0–100）**：`fear` 恐惧、`distract` 分心、`charm` 容貌 / 状态、`social` 社交 / 羁绊、`pharm_lore` 药理 / 黑话。
- **Flag 槽位**：`has_dog`（默认 true）、`flag_hide`、`lie_diuretic`、`flag_feed`、`exam_result`（`pending / passed / streamed / unknown`），以及 `ending_break_free`、`ending_scarred`、`ending_lucky`、`ending_dark` 四个结局记录槽。
- **动态 HUD**：顶栏显示章节进度与核心数值，移动端收起为紧凑读数；“状态”抽屉展示完整数值、Flag 和可切换的声音 / 减弱动态偏好。
- **数值驱动演出**：`fear` 通过 CSS 变量驱动背景暗角、轻微抖动、正文紧迫感与打字机节奏；高恐惧或低社交时选项可置灰、扭曲，并显示 `lockedHint`。支持“减弱动态效果”（同时尊重系统 `prefers-reduced-motion`）。
- **墙外社群终端 `wall_feed`**：独立浮层，帖子按 `requires` 逐条解锁、每条只结算一次；药理 / 黑话链（`wf_001 → wf_002 → wf_003`）与第 1 章解锁的 `wf_006` 可把药理抬到 45，达成“破局生还”的认知门槛。已预留并实现运行时注入接口 `window.NarrativeGame.injectWallPost(...)`。
- **四种结局收束槽位**：在 `ending_gate` 按优先级判定——黑暗线收束 → 破局生还 → 带伤续行 → 侥幸幸存（兜底）。结局页给出数值结算、已收录结局槽与条件说明。
- **存档 / 读档**：每次选择、读帖后自动存档（`ng.mvp.auto.v1`）；另有 3 个手动存档位（`ng.mvp.slot.1.v1`–`ng.mvp.slot.3.v1`），支持覆盖、读取、删除与损坏存档兜底。结局图鉴与偏好存于 `ng.mvp.meta.v1`。
- **演示 / 测试入口**：标题页与游戏内菜单均可打开，支持直接跳到 7 个章节（使用 `devPresets` 对应预设）和不写入存档 / 图鉴的四结局预览。
- **无障碍与操作**：数字键 `1–9` 选择选项，`空格` 跳过打字，`Esc` 关闭浮层；浮层带 `role="dialog"` 与焦点圈定，正文打字完成后恢复可读标签；打字过程中选项禁用。
- **零依赖音效**：`src/sound.js` 用 WebAudio 现场合成（默认关闭，可在状态抽屉开启），不加载任何音频文件。

![墙外社群终端（手机）](docs/screenshots/wall-mobile.png)

## 目录结构

```text
index.html                 页面骨架与三个屏幕容器
styles.css                 全部样式、响应式布局与恐惧驱动 CSS 变量
data/story.json            剧情数据源（唯一需要编辑的剧情文件）
data/story.js              由 build-data.mjs 生成的浏览器可加载版本（提交）
scripts/build-data.mjs     校验 story.json 并生成 story.js；--check 用于 CI / 测试
scripts/serve.mjs          零依赖静态服务器
src/engine.js              纯状态机（UMD：浏览器 window.NGEngine / Node import）
src/ui.js                  渲染、交互、存档、墙外终端与演示面板
src/sound.js               WebAudio 合成音效
tests/engine.test.mjs      node:test 引擎测试（13 条）
docs/screenshots/          README 配图
```

## 数据模型与扩展方式

剧情全部在 `data/story.json` 中修改，改完执行：

```bash
npm run build     # 校验数据并生成 data/story.js
npm test          # 校验同步 + 13 条引擎测试
```

### 节点

```json
{
  "id": "chapter3_scene1",
  "chapter": 3,
  "scene": "第 3 章 · 高一",
  "title": "场景标题",
  "tags": ["场景标签"],
  "onEnter": { "varsDelta": { "fear": 2 }, "fearSource": "进入场景" },
  "textByTone": [
    { "id": "calm", "label": "还能自嘲", "when": { "var": "fear", "lt": 25 }, "text": ["第一段", "第二段"] },
    { "id": "overload", "label": "过载", "when": {}, "text": ["兜底变体"] }
  ],
  "choices": [
    {
      "id": "choice_id",
      "label": "选项文案",
      "hint": "补充说明",
      "distort": true,
      "goto": "下一个节点 id",
      "requires": { "all": [{ "var": "social", "gte": 40 }] },
      "lockedHint": "条件不满足时显示的贴死提示",
      "effects": {
        "varsDelta": { "fear": 3, "social": -2 },
        "fearSource": "恐惧来源标签",
        "setFlags": { "flag_hide": true }
      }
    }
  ]
}
```

- 也可用简单 `text: [...]` 代替 `textByTone`（占位节点即如此）。
- 条件 `requires` 支持：`var + eq / neq / gt / gte / lt / lte`、`flag + eq / neq / truthy`、`chapter + eq / neq / gt / gte / lt / lte`、`always`、`not`、`all`、`any`。`textByTone` 按数组顺序匹配第一个 `when` 成立的变体，最后一项应留空条件 `{}` 作兜底。
- `varsDelta`、`setFlags` 同时适用于 `onEnter`、`choices[].effects`、`wallFeed.posts[].effects` 与 `endings[].effects`。
- 章节上的 `fearFloor` 在该章节内作为恐惧下限持续生效（进入更低章节时解除）。
- 每章在 `chapters[].nodeId` 标记入口节点；`startNode` 是序章入口。

### 结局

`data/story.json → endings[]` 每项包含 `id`（`break_free / scarred / lucky / dark`）、`slot`（1–4）、`priority`、`title`、`subtitle`、`conditionHint`、`condition` 与 `effects`。`ending_gate` 节点带 `"resolveEnding": true`，引擎按 `priority` 从高到低取第一个满足 `condition` 的结局，并写入 `state.ending` 与 `flags.ending_<id>`。新增结局需同步在 `flags` 中登记 `ending_<id>` 槽位。

### 墙外终端注入接口

浏览器控制台或后续章节脚本均可调用：

```js
window.NarrativeGame.injectWallPost({
  id: 'live_2026_001',
  tag: '#新帖',
  handle: '@某人',
  body: '帖子正文（必填）',
  requires: { all: [{ "var": "pharm_lore", gte: 24 }, { "chapter": { "gte": 2 } }] },
  effects: { varsDelta: { fear: 3, distract: 2, pharm_lore: 1 }, fearSource: '刷帖 · 新帖' }
});
// 成功返回 { ok: true, post }；id 重复或校验失败返回 { ok: false, error }
```

- 注入帖在内存中保存，仅影响当前会话；出现顺序在正文帖子之后，按 `requires` 解锁，`body` 最长 2000 字。
- 其他可用接口：`NarrativeGame.getState()` 返回当前状态深拷贝；`NarrativeGame.openWallFeed()` 在游戏界面打开终端。
- 若要把注入内容固化进游戏，请直接写入 `data/story.json → wallFeed.posts[]` 并重新 `npm run build`。

### 章节扩写流程

1. 在 `data/story.json` 的 `nodes` 中新增节点，替换对应 `chN_stub`（或把上一节点的 `goto` 指向新节点）。
2. 需要新帖时在 `wallFeed.posts` 增加条目，并用 `requires` 设置解锁门槛；需要新数值来源时写 `fearSource`。
3. 需要新 Flag 时先加到 `flags[]`，再在效果里写入；`exam_result` 在第 2 章正式结算。
4. 章节状态由 `placeholder` 改为 `test` / 正式后，可同步更新 `chapters[].status`。
5. 运行 `npm run build && npm test`，再在浏览器里从“演示 / 测试”跳到对应章节走查。

## 存档与调试

- 存档键：`ng.mvp.auto.v1`、`ng.mvp.slot.{1,2,3}.v1`、`ng.mvp.meta.v1`；清空浏览器站点数据或执行 `localStorage.clear()` 可重置全部进度。
- “演示 / 测试”面板的章节跳转使用 `devPresets` 的预设数值 + 少量起始值，章节跳转与结局预览会覆盖当前自动存档，但不会写入手动存档位；结局预览不会解锁图鉴。
- 故障排查：若直接双击时看到“游戏数据或引擎未能加载”，说明 `data/story.js` 缺失或损坏，执行 `npm run build` 重新生成。

## 测试与验证

```bash
npm test     # data/story.js 同步检查 + 13 条引擎测试
```

已完成的本地验证：

- 引擎单测 13/13 通过：数据校验、初始值、章节底噪与恐惧来源记账、`textByTone` 选择、锁死选项、墙外终端解锁链与单次结算、注入帖校验、四结局判定优先级、存档往返与坏档兜底、序章 → 全占位章节 → 破局生还演示线。
- 无头 Edge（CDP）端到端 70 项断言全部通过，控制台 0 报错：新游戏与打字锁定 → 跳过 → 锁死选项不可点 → 序章两节点 → 墙外终端解锁链 / 注入 / 单次结算 → 手动存档 → 刷新后继续 → 读档恢复 → 预览不入图鉴 → 章节跳转触发真实结局并收录 → 标题页图鉴持久化 → 状态抽屉偏好切换。
- 1440×1100 桌面与 390×844 手机视口截图走查：标题、正文、墙外终端、结局页均无横向溢出或关键控件遮挡。

## 初版大纲与当前状态

| 章节 | 标题 | 状态 |
| --- | --- | --- |
| 序章 | 埋药与门锁没电 | 可玩测试（2 个节点） |
| 第 1 章 | 认知溯源（小学 → 初二 · 闪回） | 结构占位 |
| 第 2 章 | 语言债与中考结算（初二下 → 初三） | 结构占位，`exam_result` 待接入 |
| 第 3 章 | 双重生活与社交起手（高一） | 结构占位 |
| 第 4 章 | 消耗战与暴露风险（高二） | 结构占位 |
| 第 5 章 | 高压与黑线预检定（高三上） | 结构占位 |
| 第 6 章 | 生存还是毁灭（高三下 · 结局收束） | 结构占位，已接结局判定 |

## 已知边界

- 本轮只交付框架与最小测试节点；第 1–6 章正文是占位文本，数值变化仅来自序章、章节底噪与现有帖子。
- 无账号系统、云存档或服务端；全部进度保存在当前浏览器本地。
- 无外部美术 / 字体 / 音频素材；只有 HTML/CSS 图形与 WebAudio 合成音效。
- 注入帖子不跨刷新持久化。

## 下一轮扩写前待确认

1. 序章铁盒里的具体物品、来源与“利尿剂”谎言的对象分别是什么？这决定 `lie_diuretic` 与后续 `exam_result` 的连锁条件。
2. 第 1 章闪回从哪个具体场景切入（哪位老师 / 哪次体育课 / 哪家医院），以及“第一次听见黑话”的场景由谁说出？
3. 中考分流结算希望采用什么规则（例如 `distract` 阈值 + 哪些 Flag 加减档），以及高一开局三种 `exam_result` 的分支权重？
