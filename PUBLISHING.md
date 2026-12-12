# 发布指南

这个文件不随 npm 包分发（不在 `package.json` 的 `files` 里），只供维护者参考。

## 目录结构

```
session-backdrop/
├── package.json          # 包清单：dsh.bundle + dsh.client
├── cordis.patch.yml      # 插入插件行的补丁
├── index.js              # Host 侧（空实现，仅让 bundle 可安装）
├── client.js             # 构建产物：客户端模块（已内嵌默认背景）
├── client.template.js    # 客户端源码，__BG_DATA_URL__ 为背景占位符
├── build.py              # 生成默认背景并产出 client.js
├── pack.py               # 打成 npm 格式 .tgz（不需要 node）
├── icon.svg              # 插件图标（≤256 KiB）
├── locale/{en,zh}.json   # 标题/描述/详情文档路径
├── docs/DETAIL.md        # 英文详情（仅一张图）
├── docs/DETAIL.zh.md     # 中文详情
├── docs/preview.svg      # 详情配图（640×300）
├── README.md
├── LICENSE
└── dist/                 # 产物
```

## 发布前自检

```bash
python build.py      # 改了 client.template.js 后必须重跑
python pack.py       # 生成 dist/dsh-session-backdrop-<版本>.tgz
```

检查清单：

- [ ] `package.json` 的 `version` 已递增
- [ ] `client.js` 里的模块 id 与包名一致（`dsh-session-backdrop`）
- [ ] `locale/*.json` 的标题、描述与实际功能一致
- [ ] `docs/` 里声明的文档和配图都存在
- [ ] `.tgz` 内文件清单完整（package.json、client.js、cordis.patch.yml、locale、docs、icon）

## 方式一：发布到 npm（推荐，用户安装最省事）

需要先装 Node.js（本机目前没有）。

```bash
cd session-backdrop
npm login                      # 首次需要
npm publish --access public    # 免费账户也能发公开包
```

注意：

- 包名 `dsh-session-backdrop` 在 npm 上当前未被占用（已确认）
- 若名字被抢，改成 `@你的用户名/dsh-session-backdrop`，同时把 `client.js` 里的模块 id、`cordis.patch.yml` 的 `name` 一起改
- 发版后用户安装：`dsh plugin add dsh-session-backdrop`

## 方式二：发到 GitHub Releases（不需要 Node）

1. 建仓库，把 `session-backdrop/` 里的文件推上去
2. 打 tag `v1.0.0`，把 `dist/dsh-session-backdrop-1.0.0.tgz` 作为 release 附件上传
3. 用户安装：

```bash
dsh plugin add https://github.com/<用户名>/<仓库>/releases/download/v1.0.0/dsh-session-backdrop-1.0.0.tgz
```

这条路和你之前装 `dshmarket` 用的是同一种方式。

## 方式三：直接发文件

把 `.tgz` 传给对方，对方执行：

```bash
dsh plugin add <本地路径>/dsh-session-backdrop-1.0.0.tgz
```

或在 DSH 桌面端 **插件 → 添加插件** 里填本地路径 / 目录。

## 上架到插件市场

DSH 的插件市场是社区维护的索引，通常按 npm 包和 `dsh` 关键词收录：

- `package.json` 的 `keywords` 已含 `dsh`、`dsh-bundle`、`deepseek-harness`
- 发布到 npm 后，若市场未自动收录，按该市场的提交方式提 issue / PR 即可
- 你本机装的是 `dshmarket`，可以先在它的仓库里看收录规则

## 发版流程

1. 改代码 → `python build.py`
2. 递增 `package.json` 的 `version`
3. `python pack.py`
4. `npm publish` 或上传新 tag 的 release
5. 本地更新：`dsh plugin add dsh-session-backdrop@<新版本>`
