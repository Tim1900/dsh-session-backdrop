# dsh-session-backdrop

给每个会话一张自己的背景图 + 一圈彩色边框，切换会话一眼可辨。适用于 DeepSeek Harness（DSH）Web 界面。

Per-conversation background image and colored border for the DeepSeek Harness Web UI.

## 功能

- **按会话独立**：每个会话各自记住自己的背景图、边框颜色、各项参数，切回去还在
- **背景图**：内置一张柔和渐变默认图；可换成自己的图片（自动压缩到 1600px 宽）
- **整片通铺**：可让背景铺到输入框周围与底部状态栏，输入框仍保持白底圆角
- **边框**：16 色预设 + 自定义取色，可与会话背景独立开关
- **图像调整**：淡化、亮度、对比度、饱和度、模糊、缩放、水平/垂直位置、铺满/完整/拉伸
- **文字始终清晰**：亮度/对比度/饱和度/模糊是烘焙进图片的，不会把文字一起糊掉

## 安装

```bash
dsh plugin --profile <你的 profile 名> add dsh-session-backdrop
```

或在 DSH 桌面端的 **插件 → 添加插件** 里填入 `dsh-session-backdrop`。

安装后需要**完全退出 DSH 再打开**，客户端模块才会加载。

## 使用

1. 点窗口**右下角的调色板按钮**，或按 `Ctrl+Alt+Shift+B`
2. 勾「聊天区背景图（对当前会话）」，选图片、调参数
3. 勾「四边色框」并选颜色（可与背景独立）
4. 切到别的会话 → 各会话的配置各自独立

## 数据存在哪里

全部存在本机浏览器 `localStorage`，键名 `dsh.session-strip.v7`：

- 每个会话一条记录，键是该会话的 uuid
- 图片是压缩后的 JPEG data URL（约 200KB/张）
- 浏览器单站点约 5MB 上限，因此大约能存 **20 张图**

设置不上传任何服务器。

## 已知限制

- 图片会被压到 1600px 宽、JPEG 0.82；追求原图画质需要改 `build.py` 里的上限
- 调整亮度/模糊等参数时会用 canvas 重算图片，有约 0.2 秒延迟
- 模糊值越大处理越慢
- 「整片通铺」依赖 DSH 内部容器的透明化，属实验特性；DSH 大版本升级后可能需要适配

## 开发

```bash
python build.py      # 生成默认背景并内嵌，产出 client.js
```

- `client.template.js` 是客户端源码，`__BG_DATA_URL__` 是默认背景占位符
- `client.js` 是构建产物（已提交，安装时直接使用）

## 许可证

MIT
