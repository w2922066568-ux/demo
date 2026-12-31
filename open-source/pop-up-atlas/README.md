# Pop-up Atlas · 纸上漫游

纸艺 WebGL 互动漫游。[在线试玩](https://w2922066568-ux.github.io/demo/pop-up-atlas/)。

Node.js 20.19 或更新版本：

```sh
npm ci
npm run dev
```

构建：`npm run build`；随后 `npm start` 可预览，`node tools/standalone.mjs` 生成离线版本。需要 WebGL 2；WASD/方向键或点击书页移动，V 切镜头、M 静音。

`src/` 是可编辑程序，`public/` 包含运行模型与已公开美术，`model-source/build_atlas.py` 可用 Blender 后台重建模型。参考照片、评审材料和私有生产文件不随本次源码发布。

[许可范围](LICENSE.md)。Third-party Three.js license: `licenses/three-MIT.txt`.
