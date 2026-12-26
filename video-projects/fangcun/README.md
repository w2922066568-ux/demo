# 方寸 · 指尖解压

## 打开试玩

解压后用 Chrome 或 Edge 打开 `build/index.html`。这个文件可以单独复制，模型、交互、缩略图和音效都包含在里面。第一次触摸、点击或按键后，浏览器会开启音频。默认使用 WebGL 2，无法初始化时切换到 Canvas 轻量画面。

| 数字键 | 玩具 | 操作 |
| --- | --- | --- |
| 1 | 光阑 | 拨外圈可滑行，轻点两侧逐格拨，按中心急停并闭合光圈，松开回弹。 |
| 2 | 磁吸推牌 | 上下推到五处吸合位置，轻点可滑到另一端。 |
| 3 | 双稳拨杆 | 向左或向右拨过中点，也可以直接点按。 |
| 4 | 弹簧拉栓 | 下拉手柄或按住蓄力，松手弹回。 |
| 5 | 翻转泡泡 | 逐个按或划过连按，按满七颗后会依次弹回。 |

按空格操作当前玩具，用方向键或滚轮控制动作。按 M 静音，按 F 切换专注模式，按 Esc 关闭面板或退出专注模式。

右上角的滑杆按钮可以调音色、力度、回弹或惯性。配色和音色按玩具分别保存。音量和静音状态共用。计数在切换时保留，刷新页面后重新开始。触感振动取决于设备和浏览器的支持。电脑上的反馈来自画面和声音。

## 互动程序

- `src/instrument.js`、`src/geometry.js`、`src/materials.js` 管理三维镜头、九叶光圈、加工表面和光照。
- `src/shift.js`、`src/latch.js`、`src/coil.js`、`src/pop.js` 是另外四件玩具的几何结构。
- `src/motion.js` 和 `src/mechanisms.js` 处理齿位、手势、回弹、越过中点和声音事件。
- `src/audio.js` 通过 Web Audio 播放 `assets/sound.json` 中的 PCM 素材。页面没有背景音乐。
- `src/main.js`、`src/index.html`、`src/style.css`、`src/collection.css` 管理交互和界面。

开发使用 Node.js 22 或更新版本和 npm。以下命令在工程根目录执行。单独试玩不需要安装开发依赖。

```sh
npm ci
npm test
npm run build
npm run preview
```

打开 [本地试玩页](http://127.0.0.1:41736/) 查看打包结果。按 Ctrl+C 可停止服务。Three.js 遵循 MIT 许可证，许可文本已内嵌在 HTML，并随工程附带。

## 介绍片

成片为 3:4 竖幅，1620 × 2160，60 帧每秒，共 38.4 秒。开头根据提供的三张截图重新绘制。输入框内的句子是“最近我的压力好大，给我狠狠解压！”。音乐使用用户提供的《Light Particle》片段，玩具动作与拟音来自同一套互动逻辑。

| 成片时间 | 原曲时间 | 画面 |
| --- | --- | --- |
| 0.00 | 27.60 | 桌面输入框与打字 |
| 3.60 | 31.20 | 模型菜单打开 |
| 6.00 | 33.60 | 长按无穷符号 |
| 8.40 | 36.00 | Persistent 落位 |
| 10.20 | 37.80 | “呼”声，穿过无穷符号 |
| 10.80 | 38.40 | 光阑随第一记低音落稳 |
| 15.60 | 43.20 | 磁吸推牌 |
| 20.40 | 48.00 | 双稳拨杆 |
| 25.20 | 52.80 | 弹簧拉栓 |
| 30.00 | 57.60 | 翻转泡泡 |
| 34.80 | 62.40 | 五件合影 |
| 38.40 | 66.00 | 结束 |

`film/score.js` 保存动作轨迹、打字时刻和镜头时长。开场、立体无穷符号、产品镜头分别在 `film/intro.js`、`film/infinity.js`、`film/products.js`。文字随系统字体渲染，制作环境使用 Windows 的微软雅黑、Segoe UI 和 Bahnschrift。

### 重新导出

1. 运行 `npm run film`，在浏览器中打开 [正式渲染页](http://127.0.0.1:41747/?mode=renders&w=1620&sound=1)。浏览器将图片序列和同步拟音写入本地工程的 `work/movie` 目录。预留约 10 GB，等页面显示 done 为 true。
2. 如需预览少量关键帧，使用 [预览页](http://127.0.0.1:41747/?mode=proof&w=810&sound=1)。预览不会改写正式帧。渲染完成后，按 Ctrl+C 停止本地服务。
3. 使用安装了 numpy、scipy 和 imageio-ffmpeg 的 Python 运行以下命令。

```sh
python film/mix.py
python film/encode.py master
python film/encode.py share
python tools/verify.py
```

`work/movie/bed18.wav` 是用户提供的原曲从 18 秒起的工作片段，混音按成片时间轴再次精确截取。`work/movie/foley.wav` 和 `cues.json` 由渲染器生成。修改原始拟音切片时，运行 `python tools/prepare_sound.py` 并重新构建网页。

程序拟音和视频的键盘声、转场声由 Sound 生成并剪辑。互动工具没有加载或引用外部网站的模型、代码、视频或声音。参考视频没有随工程包分发。

