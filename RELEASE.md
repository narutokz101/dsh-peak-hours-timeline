# 上架清单

目标：让 `dsh-peak-hours-timeline` 出现在插件市场（dshmarket / 插件页「发现」）。

市场条目来自精选列表 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)，
它同时发布成一份 DSH 市场索引。所以上架 = **发 npm + 建 GitHub 仓库 + 提一个 PR**。

仓库与所有者已定：`narutokz101/dsh-peak-hours-timeline`。

## 当前状态

本包里已完成的部分：

- 包名、`license`、`author`、`repository`、`homepage`、`bugs`、`keywords`、`engines.dsh` 都已填好；
- `private` 已移除，`prepublishOnly` 会先跑测试；
- `cordis.patch.yml` 指向新包名；
- 市场卡片图标 `assets/icon-180.png`（180×180 位图）；
- `npm test` 覆盖时段规则与一次真实渲染。

卡在这里、需要你账号的部分：

| 前置条件 | 实测状态 |
| --- | --- |
| `git` 命令 | 未安装（PATH 里没有） |
| npm 登录态 | `npm whoami` → `ENEEDAUTH` |
| GitHub 仓库 | 还不存在 |
| 仓库创建满 1 天 | CI 会检查，今天建的仓明天才过 |

## 1. 建仓并推送

先装 Git for Windows，然后：

```powershell
cd E:\DPwork\dsh-peak-hours
git init
git add -A
git commit -m "feat: DeepSeek peak and off-peak billing timeline under the composer"
git branch -M main
git remote add origin https://github.com/narutokz101/dsh-peak-hours-timeline.git
git push -u origin main
```

推完在 GitHub 仓库页给它加 topic **`dsh-plugin`**（列表评审会看）。

## 2. 发 npm

```powershell
cd E:\DPwork\dsh-peak-hours
npm login          # 需要你操作，浏览器里完成
npm test           # 应输出 ALL CHECKS PASSED / RENDER CHECKS PASSED
npm pack --dry-run # 确认清单里有 client.js、cordis.patch.yml、locale、docs、assets、LICENSE
npm publish
```

两个已知坑：

- **`dsh plugin add` 不会装 24 小时内发布的版本**。想马上试自己这版，写明确版本
  （`dsh plugin add dsh-peak-hours-timeline@1.0.0`）。
- 依赖里不要出现需要构建脚本的原生模块，否则会让整个 profile 后续安装都以
  `ERR_PNPM_IGNORED_BUILDS` 失败。本插件零依赖，不涉及。

## 3. 给列表提 PR

在 awesome-dsh-plugin 仓库里**只新增一个文件** `data/plugins/narutokz101__dsh-peak-hours-timeline.yml`：

```yaml
url: https://github.com/narutokz101/dsh-peak-hours-timeline
name: narutokz101/dsh-peak-hours-timeline
category: usage
description:
  en: 'Adds a billing-clock strip under the message composer: the current DeepSeek rate window, the deepseek-flash output price right now, a 24-hour timeline with peak windows shaded and a marker at the current time, and a countdown to the next switch. Opening it gives a one-line verdict on whether waiting pays off, a seven-day outlook of mini timelines where each day''s peak hours are labelled, and the full peak and off-peak price table for deepseek-flash and deepseek-v4-pro. Peak is Beijing time 09:00-12:00 and 14:00-18:00 Monday to Friday, excluding Chinese public holidays; holidays are covered through 2027 and the panel warns once that data runs out. Client-only, no network requests, no session data.'
  zh: '在消息输入框下方加一条计费时钟：当前 DeepSeek 计费时段、deepseek-flash 的实时输出单价、把高峰区间着色的 24 小时时间轴与当前时刻游标，以及距下次切换的倒计时。点开有一条「要不要等到非高峰」的结论、七列迷你时间轴组成的未来七天视图（每列标出当天高峰时长），以及 deepseek-flash 与 deepseek-v4-pro 的完整峰谷价目表。高峰为北京时间周一至周五 9:00–12:00、14:00–18:00，不含中国法定节假日；节假日覆盖到 2027 年，覆盖期结束后面板会提示。纯客户端，不发网络请求、不读会话数据。'
icon: https://raw.githubusercontent.com/narutokz101/dsh-peak-hours-timeline/main/assets/icon-180.png
```

会被 CI 直接打回的形式问题，逐条核对过：

- 文件名 = `url` 推出的 slug：`narutokz101__dsh-peak-hours-timeline.yml`。
- `description.en` 单行、句号结尾；**含冒号加空格必须加引号**（已加，`dsh-peak-hours` 里没有冒号）。
- `category: usage`，是列表里的取值。
- `icon` 是 GitHub 图床上的位图，不是 SVG。

可选自查（跑的就是 CI 那套校验）：

```powershell
git clone https://github.com/awesome-dsh-plugin/awesome-dsh-plugin
cd awesome-dsh-plugin
npm ci
node scripts/generate-readme.mjs
```

## 4. 上架后验证

1. 插件页 →「市场 / 发现」页签，搜 `dsh-peak-hours-timeline`，卡片应带标题、描述、图标。
2. 点安装，装的是 npm 上的包。
3. 刷新页面，输入框下方出现那条时间轴。

## 与已有条目的差异（PR 里可以直接用）

列表里已有 `run666888/dsh-peak-hours`（分类 `usage`）：底栏角标 + 悬停详情卡 + 设置页用量费用对比，节假日覆盖 2026 年。

本条目与它的差别，都能对着代码核实：

- 24 小时时间轴**常驻**，且每个时段直接标出该时段的 `deepseek-flash` 输出价（不是悬停才出）；
- **未来七天视图**：七列迷你时间轴，每列标出当天高峰时长，点选切换详情；
- 一条**结论式建议**（「现在提交 / 等到 X 点，同样的量只要一半」），而不只是状态与倒计时；
- 节假日覆盖 **2026–2027**，覆盖期结束后在面板里明确提示「之后工作日一律按高峰判断」；
- 距边界 10 分钟内的**临界警戒**标签。

列表评审规则是「重复条目里谁更好留谁」，先到只是平局时的排序依据；差异不够时维护者仍可能不收。
