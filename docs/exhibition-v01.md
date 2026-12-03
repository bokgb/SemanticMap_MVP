# 日语展出版 V0.1

独立入口：`exhibition.html`。目标为2026年12月5日展出，单次体验预计5～8分钟，尚未经过观众计时验证。原生 HTML/CSS/JS，没有新增依赖或迁移框架。

手机访问地址（发布完成后可用）：<https://semantic-map-mvp.vercel.app/exhibition.html>。首页与原实验入口保持原样。

## 启动

在项目目录运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-exhibition.ps1
```

打开 <http://127.0.0.1:8001/exhibition.html>，游玩时保持终端开启。`ExecutionPolicy Bypass` 仅允许本次进程运行项目脚本，不修改系统的脚本执行设置。端口已占用时可传入 `-Port 8002`，并打开对应地址。不要直接双击 HTML 文件。

启动脚本优先使用当前环境已有的 `GEMINI_API_KEY` 或 `GEMINI_DEV_PROXY`；都未配置时，通过现有的 `https://semantic-map-mvp.vercel.app/api/gemini` 接口识别和判定。没有复制、显示或保存密钥。单独执行 `npm run dev` 仍沿用原项目启动方式；未配置 AI 时可用明确标记的示例和备用判定完成体验。

## 本版规则和自主决定

- 开场须收集3件物品。相机、相册和明确标记的样例均可使用。
- 背包5格；初始3次拍摄机会。进入每一关（包括第一关）各加1次，总计最多6次；剩余次数累积。没有额外创意奖励。
- 只有确认入包或确认替换时扣1次。识别失败、超时、取消或取消满包替换均不扣次数。
- 三关固定为「古びた遺跡」「魔物の洞窟」「精霊の祭壇」。依次选择对象、动词，再选背包道具或拍新道具。
- AI 返回结构化的成功／部分成功／失败、结果叙述、ポコ反馈和道具变化。程序校验返回值，控制实际进度，不允许 AI 修改拍摄次数或跳关。
- 成功直接通关；同关两次部分成功也能通关。两次尝试后可选择「ポコと協力して進む」，避免卡住。失败保留道具；成功和部分成功支持保留、消耗、转化、损坏。
- 照片识别最多等15秒；行动和回信最多等12秒。识别不可用时让玩家重试或选样例；行动不可用时采用小型备用规则；回信不可用时从真实冒险记录生成备用回信。备用内容在画面中明确标记。
- 结尾保存实际行动记录，允许写最多300字的日语留言，经历封装、寄达、收信。寄信是游戏内流程。回信包含本次使用过的道具和行动。
- 随时可保存并刷新恢复；右上重置会先确认，随后清除本展示版照片、冒险和信件，适合交给下一位观众。
- 场景使用 CSS 绘制，状态随进度变化；ポコ SVG、样例照片、语音及音效来自现有项目。照片沿用原流程：本地压缩为 JPEG，经 `/api/gemini` 传送。信件代码原本与实验存档耦合，因此展示版重新接入同样的写信、送信、回信流程，没有调用实验存储。

## 改动边界

主要新增 `exhibition.html`、`exhibition.css`、`exhibition.js`、`exhibition-core.js`、`assets/exhibition-poco.svg`、两份验证脚本和启动脚本。

原有共享文件仅修改两处：`game-audio.js` 允许入口指定自己的声音设置键，默认仍使用原键；`scripts/generate-mobile-preview.js` 追加三张展示版预览，保留此前未提交的修改。

本版进度键为 `semantic-map-adventure-exhibition-v01`，声音键为 `semantic-map-adventure-sound-v01`。没有接入研究上报、定位或原游戏进度。原 `index.html`、`experiment.html`、数据库与原 API 实现均未修改。

## 实际验证

```powershell
node scripts/verify-exhibition-adventure.js
node scripts/verify-exhibition-ai.js
npm run preview:mobile
```

第二条须在8001端口已启动可用 AI 的服务器。通过 `TEST_ORIGIN` 可改测试地址。两份脚本分别为可重复的规则与浏览器异常测试、会请求真实 AI 的冒烟测试。

已通过：

- 规则和浏览器：初始3件、每关次数累积、5格、满包取消与替换、识别失败不扣次数、三种结果、部分成功累计、协助保护、道具消耗与转化、刷新恢复、信件编辑与寄送、错误结构回退、超时与取消、存储空间不足仍可游玩、重置不改原游戏与研究记录。
- 显示：320、390、768、1440宽度无横向溢出；长记录弹窗滚到底后，标题、关闭和底部按钮仍可操作。检查了实际手机尺寸截图和桌面截图。
- 真实 AI：浏览器上传照片，经本地代理及现有线上接口完成识别、四次行动判断和回信，6次请求全部返回200。识别为「ボールペン」；遗迹两次部分成功，魔物接受面包并消耗，精灵关成功，最终得到 AI 回信。
- 回信额外复验：补充对象信息，区分“用笔调查石碑”和“调查笔”，再次收到真实 AI 回信。原项目的 `node scripts/verify-game-audio.js` 也已通过。
- `npm run preview:mobile` 实际完成，生成 `screenshots/mobile-preview.html`，包含新入口三张预览及原有页面。

验证报告与截图位于 `work/exhibition-adventure/`：`report.json` 为规则和浏览器测试，`live-ai-report.json` 为真实 AI。手机预览位于 `screenshots/mobile-preview.html`。

## 尚未验证

真实 iPhone／Android 相机权限、系统相册与 HEIC 兼容性、展场网络和多人同时使用、观众5～8分钟完成率。线上 HTTPS 入口将在发布后另行检查。AI 对任意物品的判定有变化；本次真实测试只覆盖笔、面包和花，其他情况由结构校验、协助和备用规则保证能够继续。
