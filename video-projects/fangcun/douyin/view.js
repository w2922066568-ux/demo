import {
  AmbientLight, CanvasTexture, Color, DirectionalLight, LinearFilter, Mesh, MeshBasicMaterial,
  OrthographicCamera, Plane, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Vector2,
  Vector3, WebGLRenderer,
} from 'three';
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { centeredBand, drawFittedText, isPointInteractive, placeCenteredHitbox, resolveSafeRegions, safeBox as computeSafeBox } from './safe-layout.js';

function viewportRect(width, height) {
  return { left: 0, top: 0, right: width, bottom: height };
}

// 避开宿主控件，同时优先取以屏幕水平中轴对称的可用矩形，避免 3D 主体与居中 HUD 因右侧互动列无故左偏。
function safeBox(regions, width, height, scene = 'feed') {
  return computeSafeBox(regions, null, scene, {
    minWidth: Math.min(160, width * 0.45),
    minHeight: Math.min(140, height * 0.45),
    fallbackToSafe: true,
  });
}

// 冻结静态节点子树的世界矩阵，避免每帧重复计算静止舞台元素的变换。
function freezeStatic(root) {
  if (typeof dy !== 'undefined' && typeof dy?.platform?.freezeStaticHierarchy === 'function') {
    dy.platform.freezeStaticHierarchy(root);
    return;
  }
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj.userData && obj.userData.dynamic) return;
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  });
}

export function createView(canvas) {
  const title = document.title;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.autoClear = false;
  const scene = new Scene();
  scene.background = new Color('#e8effb');
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  camera.position.z = 12;
  const ambient = new AmbientLight('#d7e4ff', 2.1);
  const key = new DirectionalLight('#fff2dc', 2.8);
  key.position.set(-3, 5, 7);
  scene.add(ambient, key);
  const plate = new Mesh(
    new PlaneGeometry(6.8, 6.8),
    new MeshBasicMaterial({ color: '#f5f8ff' }),
  );
  plate.position.z = -0.3;
  scene.add(plate);
  freezeStatic(ambient);
  freezeStatic(key);
  freezeStatic(plate);

  function createHudTexture(source) {
    const next = new CanvasTexture(source);
    next.colorSpace = SRGBColorSpace;
    next.minFilter = LinearFilter;
    next.generateMipmaps = false;
    return next;
  }

  const hudCanvas = document.createElement('canvas');
  // 初始占位尺寸，layout() 按当前主画布实际像素尺寸同步并在尺寸变更时重建纹理，避免横屏/切页拉伸发糊。
  hudCanvas.width = 720;
  hudCanvas.height = 1560;
  const hud = hudCanvas.getContext('2d');
  let texture = createHudTexture(hudCanvas);
  const overlay = new Scene();
  const overlayCamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
  overlayCamera.position.z = 1;
  const overlayMesh = new Mesh(
    new PlaneGeometry(2, 2),
    new MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }),
  );
  overlay.add(overlayMesh);
  freezeStatic(overlayMesh);

  function syncHudSurfaceSize(targetW, targetH) {
    const nextW = Math.min(2048, Math.max(1, Math.round(targetW)));
    const nextH = Math.min(2048, Math.max(1, Math.round(targetH)));
    if (hudCanvas.width === nextW && hudCanvas.height === nextH) return;
    texture.dispose();
    hudCanvas.width = nextW;
    hudCanvas.height = nextH;
    texture = createHudTexture(hudCanvas);
    overlayMesh.material.map = texture;
    overlayMesh.material.needsUpdate = true;
  }

  const pointer = new Vector2();
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 0, 1), -0.44);
  const HUD_MIN_INTERVAL = 80;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let box;
  let lastRegions = null;
  let entryRect = null;
  let headerBand;
  let footerRect;
  let captionRect = null;
  let layoutRev = 0;
  let font = 'sans-serif';
  let lastHudKey = '';
  let lastHudDrawAt = 0;
  let hudTimer = null;
  let pendingHud = null;
  let contextLost = false;

  const onContextLost = (event) => {
    event?.preventDefault?.();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    texture.needsUpdate = true;
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(overlay, overlayCamera);
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  function paintHud(label, message, key, now, progress, entry, nextEntryRect) {
    entryRect = nextEntryRect;
    hud.setTransform(hudCanvas.width / width, 0, 0, hudCanvas.height / height, 0, 0);
    hud.clearRect(0, 0, width, height);
    const topBand = headerBand || { left: box.left, top: box.top, right: box.right, width: box.right - box.left, cx: (box.left + box.right) / 2 };
    const headerAvailable = Math.max(40, topBand.width - 18);
    const footer = footerRect || { x: box.left + 9, y: box.bottom - 47, width: Math.max(44, box.right - box.left - 18), height: 44, cx: (box.left + box.right) / 2 };
    const captionY = entryRect ? Math.min(footer.y, entryRect.y - 6 - footer.height) : footer.y;
    captionRect = { x: footer.x, y: captionY, width: footer.width, height: footer.height };
    hud.textAlign = 'center';
    hud.textBaseline = 'middle';
    hud.fillStyle = '#263c73';
    hud.font = `600 13px ${font}`;
    hud.fillText(label, topBand.cx, topBand.top + 20, headerAvailable);
    hud.fillStyle = '#14244b';
    hud.font = `700 34px ${font}`;
    hud.fillText(title, topBand.cx, topBand.top + 55, headerAvailable);
    if (typeof progress === 'number' && progress >= 0 && progress < 1) {
      const barW = Math.min(footer.width - 24, 240);
      const barH = 10;
      const barX = footer.cx - barW / 2;
      const barY = captionY - 19;
      hud.fillStyle = 'rgba(20, 36, 75, 0.22)';
      hud.fillRect(barX, barY, barW, barH);
      hud.fillStyle = '#263c73';
      hud.fillRect(barX, barY, Math.max(8, barW * Math.min(1, progress)), barH);
    }
    hud.fillStyle = '#263c73';
    hud.fillRect(footer.x, captionY, footer.width, footer.height);
    hud.fillStyle = '#ffffff';
    drawFittedText(hud, message, footer.cx, captionY + footer.height / 2, Math.max(24, footer.width - 16), Math.max(18, footer.height - 6), {
      fontSize: 15,
      minFontSize: 11,
      fontWeight: '500',
      fontFamily: font,
      lineHeight: 1.18,
      maxLines: 2,
    });
    if (entryRect) entry.draw(hud, entryRect, font, drawFittedText);
    texture.needsUpdate = true;
    lastHudKey = key;
    lastHudDrawAt = now;
  }

  function flushPendingHud() {
    hudTimer = null;
    if (!pendingHud || !box || !width || !height) return;
    const next = pendingHud;
    pendingHud = null;
    if (next.key === lastHudKey) return;
    paintHud(next.label, next.message, next.key, performance.now(), next.progress, next.entry, next.entryRect);
  }

  return {
    scene,
    freezeStatic,
    setFont(value) { font = value; },
    layout(snapshot, scene = 'feed') {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      if (width !== w || height !== h || pixelRatio !== ratio) {
        width = w;
        height = h;
        pixelRatio = ratio;
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        syncHudSurfaceSize(width * pixelRatio, height * pixelRatio);
      }
      const vp = viewportRect(width, height);
      const regions = resolveSafeRegions(vp, snapshot, scene);
      lastRegions = regions;
      box = safeBox(regions, width, height, scene);
      // 顶部标题与底部可点击条直接复用已解析的 regions，并基于外层 safe 区间独立避让居中
      const safe = regions.safe;
      headerBand = centeredBand(safe.top, safe.top + 78, regions);
      footerRect = placeCenteredHitbox({
        width: Math.max(120, Math.min(safe.right - safe.left - 18, width * 0.72)),
        height: 44,
        preferredY: safe.bottom - 25,
        hardMinWidth: 120,
        bottomGap: 3,
      }, regions);
      captionRect = footerRect;
      layoutRev += 1;
      // 真机切页时 onSafeAreaChange 常晚于 onWindowResize ~100–200ms 到达；
      // 每次重排清空 HUD 缓存键与待发节流帧，确保新安全区必定触发贴图重绘。
      lastHudKey = '';
      pendingHud = null;
      if (hudTimer !== null) {
        clearTimeout(hudTimer);
        hudTimer = null;
      }
      const cx = (box.left + box.right) / 2;
      const stageTop = safe.top + 78;
      const feedEntryReserve = scene === 'feed' ? Math.max(66, width * 124 / 720) : 0;
      // 提示条被挤出原位（纵向移到避让带上方）时，3D 舞台仍按原位底边排布，避免舞台被压扁到不可见
      const footerAnchorY = footerRect.reason === 'fit' || footerRect.reason === 'narrowed'
        ? footerRect.y
        : Math.max(footerRect.y, safe.bottom - 25 - footerRect.height / 2);
      const stageBottom = Math.max(stageTop + 40, footerAnchorY - 16 - feedEntryReserve);
      const cy = (stageTop + stageBottom) / 2;
      const scale = Math.max(1, Math.min((box.right - box.left - 24) / 6.8, (stageBottom - stageTop - 16) / 6.8));
      camera.left = -cx / scale;
      camera.right = (width - cx) / scale;
      camera.top = cy / scale;
      camera.bottom = (cy - height) / scale;
      camera.updateProjectionMatrix();
    },
    drawHud(label, message, { immediate = false, progress = null, entry = null } = {}) {
      if (!box || !width || !height) return;
      const entryHeight = Math.max(48, width * 88 / 720);
      const entryWidth = Math.min(186, box.right - box.left - 18);
      const entryBottomMargin = Math.max(18, Math.round(width * 36 / 720));
      // 收窄下限只取触控下限（88 设计像素折合 CSS 像素）与最短文案「进入」所需宽，窄屏优先原位收窄而非纵向跳位
      const entryHardMin = Math.min(entryWidth, Math.max(60, Math.round(width * 88 / 720)));
      let nextEntryRect = null;
      if (entry && entryWidth >= entryHeight) {
        if (lastRegions) {
          const safe = lastRegions.safe;
          const placed = placeCenteredHitbox({
            width: entryWidth,
            height: entryHeight,
            preferredY: safe.bottom - entryHeight / 2 - entryBottomMargin,
            hardMinWidth: entryHardMin,
            minHeight: entryHeight,
            bottomGap: entryBottomMargin,
          }, lastRegions);
          nextEntryRect = { x: placed.x, y: placed.y, width: placed.width, height: placed.height };
        } else {
          nextEntryRect = { x: (box.left + box.right - entryWidth) / 2, y: box.bottom - entryHeight - entryBottomMargin, width: entryWidth, height: entryHeight };
        }
      }
      entryRect = nextEntryRect;
      if (footerRect) {
        const nextCaptionY = entryRect ? Math.min(footerRect.y, entryRect.y - 6 - footerRect.height) : footerRect.y;
        captionRect = { x: footerRect.x, y: nextCaptionY, width: footerRect.width, height: footerRect.height };
      }
      const pct = typeof progress === 'number' ? Math.round(progress * 100) : '';
      const key = `${label}\n${message}\n${pct}\n${font}\n${width}x${height}\n${layoutRev}\n${nextEntryRect ? Boolean(entry.pressed) : ''}`;
      // 内容与布局均未变化时跳过重绘，避免重复上传整张 CanvasTexture。
      if (key === lastHudKey) {
        if (hudTimer !== null) {
          clearTimeout(hudTimer);
          hudTimer = null;
        }
        pendingHud = null;
        return;
      }
      const now = performance.now();
      const elapsed = now - lastHudDrawAt;
      if (immediate || lastHudDrawAt === 0 || elapsed >= HUD_MIN_INTERVAL) {
        if (hudTimer !== null) {
          clearTimeout(hudTimer);
          hudTimer = null;
        }
        pendingHud = null;
        paintHud(label, message, key, now, progress, entry, nextEntryRect);
        return;
      }
      pendingHud = { label, message, key, progress, entry, entryRect: nextEntryRect };
      if (hudTimer === null) {
        hudTimer = setTimeout(flushPendingHud, Math.max(0, HUD_MIN_INTERVAL - elapsed));
      }
    },
    input(event, point) {
      const uv = pointerToCanvasUV(event, canvas);
      if (!uv || !box || !width || !height) return { inside: false, footer: false, entryHit: false };
      const x = uv.x * width;
      const y = uv.y * height;
      pointer.set(uv.x * 2 - 1, 1 - uv.y * 2);
      ray.setFromCamera(pointer, camera);
      ray.ray.intersectPlane(plane, point);
      // 全屏/自由点击按原始 safeArea 排除 avoidAreas 判定（不做左右对称裁剪）；按钮 entryHit / footer 仍按各自对称居中矩形独立命中。
      const inside = lastRegions
        ? isPointInteractive({ x, y }, lastRegions)
        : (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
      const entryHit = Boolean(entryRect && x >= entryRect.x && x <= entryRect.x + entryRect.width &&
        y >= entryRect.y && y <= entryRect.y + entryRect.height);
      const hitFooter = captionRect || footerRect;
      const footer = Boolean(
        hitFooter && x >= hitFooter.x && x <= hitFooter.x + hitFooter.width &&
        y >= hitFooter.y && y <= hitFooter.y + hitFooter.height,
      );
      return { inside, footer, entryHit };
    },
    render() {
      if (contextLost) return;
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(overlay, overlayCamera);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      if (hudTimer !== null) {
        clearTimeout(hudTimer);
        hudTimer = null;
      }
      pendingHud = null;
      texture.dispose();
      plate.geometry.dispose();
      plate.material.dispose();
      overlayMesh.geometry.dispose();
      overlayMesh.material.dispose();
      renderer.dispose();
    },
  };
}
