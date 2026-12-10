/* ============================================================
   Themis — bölüm bölüm gezen 3B sahne
   Duraklar (data-cam):
     hero   → tam figür
     terazi → terazi yakın plan
     bas    → yüz / göz bandı yakın plan
     kilic  → kılıç yakın plan
     end    → tam figür, geri çekilmiş
   Etkileşim: sürükle → döndür · teraziye dokun → salınır
              fare → paralaks · ok tuşları → döndür
   ============================================================ */

import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* mobilde sahne hero içinde kendi panelinde çalışır (sabit arka plan değil) */
const NARROW = matchMedia('(max-width: 900px)');

const canvas = document.getElementById('themis');
const stage = document.getElementById('stage');
if (!canvas) throw new Error('canvas yok');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/* açık tema: kâğıt üstünde koyu bronz · koyu tema: gece üstünde açık mermer */
const PAL_LIGHT = {
  body:  { color: 0x6f5638, roughness: 0.5,  metalness: 0.18, env: 0.85 },
  brass: { color: 0xb3862f, roughness: 0.26, metalness: 0.95, env: 1.5 },
  cloth: { color: 0x7a6644, roughness: 0.9,  metalness: 0.04, env: 0.4 },
};
const PAL_DARK = {
  body:  { color: 0xcdbb9a, roughness: 0.58, metalness: 0.10, env: 0.75 },
  brass: { color: 0xe0b667, roughness: 0.24, metalness: 0.9,  env: 1.3 },
  cloth: { color: 0xa89a78, roughness: 0.9, metalness: 0.03, env: 0.35 },
};
function currentPalette() {
  return document.documentElement.dataset.theme === 'dark' ? PAL_DARK : PAL_LIGHT;
}

/* heykel ölçüleri (mesh'ten ölçüldü): tam yükseklik 1.0 */
/* at   = bakılan dünya noktası
   size = o bölgenin dünya yüksekliği (kareleme bunun üzerinden hesaplanır)
   h    = bölgenin ekran yüksekliğinin kaçta kaçını doldurduğu
   x    = ekran merkezine göre yatay konum (0.5 = orta) */
const ANCHOR = {
  hero:   { at: [0.02, 0.545, -0.01], size: 1.04, h: 0.84, x: 0.77 },  // tam figür
  terazi: { at: [-0.13, 0.72, 0.19], size: 0.42, h: 0.54, x: 0.80 },   // terazi kefeleri
  bas:    { at: [-0.014, 0.925, 0.05], size: 0.36, h: 0.52, x: 0.80 }, // baş
  kilic:  { at: [0.20, 0.34, -0.05], size: 0.40, h: 0.60, x: 0.78 },   // kılıç
  end:    { at: [0.02, 0.50, -0.01], size: 1.00, h: 0.78, x: 0.74 },   // tam figür, geri
};
/* mobil: panelde tam figür, ortada */
const MOBILE_POSE = { at: [0.02, 0.505, -0.01], size: 1.0, h: 0.92, x: 0.5 };

/* kamera yönü (hedeften kameraya): hafif sağdan, önden */
const VIEW_DIR = new THREE.Vector3(0.22, 0.08, 1).normalize();
const FOV = 32;
const PIVOT = new THREE.Vector3(-0.1304, 0.905, 0.1933);

function makeEnv(renderer, dark) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  if (dark) {
    g.addColorStop(0.00, '#8f9a86');
    g.addColorStop(0.38, '#4d5749');
    g.addColorStop(0.70, '#232b25');
    g.addColorStop(1.00, '#0b100d');
  } else {
    g.addColorStop(0.00, '#fffdf6');
    g.addColorStop(0.44, '#e6dcc6');
    g.addColorStop(0.66, '#a89b82');
    g.addColorStop(1.00, '#4a4235');
  }
  x.fillStyle = g; x.fillRect(0, 0, 32, 128);
  const blob = (cx, cy, r, col) => {
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = rg; x.fillRect(0, 0, 32, 128);
  };
  blob(11, 30, 26, dark ? 'rgba(255,238,200,.55)' : 'rgba(255,250,235,.95)');
  blob(26, 80, 20, dark ? 'rgba(150,190,205,.35)' : 'rgba(160,195,205,.45)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  return pmrem.fromEquirectangular(tex).texture;
}

async function boot() {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true,
    powerPreference: 'high-performance', preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  scene.environment = makeEnv(renderer, isDark());

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);

  const key = new THREE.DirectionalLight(0xfff3dd, 2.3);
  key.position.set(2.4, 3.6, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 14;
  const sc = 1.9;
  key.shadow.camera.left = -sc; key.shadow.camera.right = sc;
  key.shadow.camera.top = sc; key.shadow.camera.bottom = -sc;
  key.shadow.bias = -0.0012; key.shadow.normalBias = 0.012;
  scene.add(key);

  const hemi = new THREE.HemisphereLight(0xfff7e8, 0x6d6350, 0.85);
  scene.add(hemi);

  const rim = new THREE.DirectionalLight(0xa9c8d2, 1.0);
  rim.position.set(-2.8, 1.9, -2.4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffe6c0, 0.25);
  fill.position.set(-0.4, -1.2, 2.4);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShadowMaterial({ color: 0x1a1408, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const loader = new GLTFLoader();
  const [bodyG, scalesG, trimG, bandG, knotG] = await Promise.all([
    loader.loadAsync('assets/data/themis-body.glb'),
    loader.loadAsync('assets/data/themis-scales.glb'),
    loader.loadAsync('assets/data/themis-trim.glb'),
    loader.loadAsync('assets/data/themis-band.glb'),
    loader.loadAsync('assets/data/themis-knot.glb'),
  ]);

  const pick = (gltf) => {
    let m = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !m) m = o; });
    if (!m) throw new Error('mesh yok');
    m.geometry.computeVertexNormals();
    m.geometry.computeBoundingSphere();
    return m.geometry;
  };

  const pal = currentPalette();
  const mat = {
    body: new THREE.MeshStandardMaterial({
      color: pal.body.color, roughness: pal.body.roughness,
      metalness: pal.body.metalness, envMapIntensity: pal.body.env,
      vertexColors: true,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: pal.brass.color, roughness: pal.brass.roughness,
      metalness: pal.brass.metalness, envMapIntensity: pal.brass.env,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: pal.cloth.color, roughness: pal.cloth.roughness,
      metalness: pal.cloth.metalness, envMapIntensity: pal.cloth.env,
      flatShading: true,
    }),
  };
  const bandMat = mat.cloth.clone();
  bandMat.side = THREE.DoubleSide;

  const body = new THREE.Mesh(pick(bodyG), mat.body);
  const scales = new THREE.Mesh(pick(scalesG), mat.brass);
  const trim = new THREE.Mesh(pick(trimG), mat.brass);
  const band = new THREE.Mesh(pick(bandG), bandMat);
  const knot = new THREE.Mesh(pick(knotG), mat.cloth);
  for (const m of [body, scales, trim, band, knot]) {
    m.castShadow = true; m.receiveShadow = true;
  }

  const group = new THREE.Group();
  const yawGroup = new THREE.Group();
  const tiltGroup = new THREE.Group();
  yawGroup.add(tiltGroup);
  tiltGroup.add(body, trim, band, knot);
  group.add(yawGroup);
  scene.add(group);

  const hang = new THREE.Group();
  hang.position.copy(PIVOT);
  hang.add(scales);
  tiltGroup.add(hang);

  /* ---- durum ---- */
  const st = {
    px: 0, py: 0, tx: 0, ty: 0,
    yaw: 0, yawTarget: 0,
    tilt: 0, tiltVel: 0,
    sway: 0, swayVel: 0, swayX: 0, swayXVel: 0,
    progress: 0, stops: [], vh: 1, docH: 1, wantX: 0.5,
    dist: 2, focus: 0, focusTarget: 0,
  };
  const MAX_SWAY = 0.19;

  function measure() {
    st.vh = innerHeight;
    st.docH = Math.max(document.documentElement.scrollHeight, st.vh);
    const denom = Math.max(1, st.docH - st.vh);
    st.stops = [...document.querySelectorAll('[data-cam]')]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.cam,
          p: clamp((r.top + scrollY + r.height * 0.5 - st.vh * 0.5) / denom, 0, 1),
        };
      })
      .filter((s) => ANCHOR[s.id])
      .sort((a, b) => a.p - b.p);
    st.progress = clamp(scrollY / denom, 0, 1);
  }

  function poseAt(p) {
    const s = st.stops;
    if (!s.length) return ANCHOR.hero;
    if (p <= s[0].p) return ANCHOR[s[0].id];
    for (let i = 0; i < s.length - 1; i++) {
      if (p >= s[i].p && p <= s[i + 1].p) {
        const span = Math.max(1e-4, s[i + 1].p - s[i].p);
        const t = smooth(clamp((p - s[i].p) / span, 0, 1));
        const a = ANCHOR[s[i].id], b = ANCHOR[s[i + 1].id];
        return {
          at: [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t), lerp(a.at[2], b.at[2], t)],
          size: lerp(a.size, b.size, t),
          h: lerp(a.h, b.h, t),
          x: lerp(a.x, b.x, t),
        };
      }
    }
    return ANCHOR[s[s.length - 1].id];
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  let inited = false;

  function computeDesired() {
    const narrow = NARROW.matches;
    /* mobilde bölüm durakları yok: panelde tek, sağlam çerçeve */
    const pose = narrow ? MOBILE_POSE : poseAt(st.progress);
    const { at, size, h, x } = pose;

    const halfH = Math.tan((FOV * Math.PI / 180) / 2);
    /* bölgenin dünya boyutu / doluluk oranı = gereken görüş mesafesi */
    const dist = (size / Math.max(0.05, h)) * 0.5 / halfH;

    /* lens odağı bu mesafeden hesaplanır */
    st.dist = dist;

    desiredLook.set(at[0], at[1], at[2]);
    desiredPos.set(at[0], at[1], at[2]).addScaledVector(VIEW_DIR, Math.max(dist, 0.12));

    /* konuyu istenen yatay konuma it: projeksiyon penceresini kaydır */
    st.wantX = x;

    /* fare paralaksı */
    const par = REDUCED ? 0 : 1;
    desiredPos.x += st.px * 0.055 * par;
    desiredPos.y += -st.py * 0.035 * par;
    desiredLook.x += st.px * 0.02 * par;
    desiredLook.y += -st.py * 0.014 * par;

    applyViewOffset();
  }

  /* projeksiyon penceresi: konuyu ekranın istenen yatay oranına yerleştirir */
  function applyViewOffset() {
    const w = canvas.clientWidth || 1;
    const hgt = canvas.clientHeight || 1;
    const off = -(clamp(st.wantX || 0.5, 0.5, 0.92) - 0.5) * w;
    camera.setViewOffset(w, hgt, off, 0, w, hgt);
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyViewOffset();
    measure();
  }
  addEventListener('resize', resize, { passive: true });
  addEventListener('scroll', measure, { passive: true });

  const spring = (v, vel, k, d, dt, target = 0) => {
    const acc = -k * (v - target) - d * vel;
    vel += acc * dt; v += vel * dt;
    return [v, vel];
  };

  /* ---- işaretçi ---- */
  let dragging = false, dragX = 0, dragY = 0, dragDist = 0, downAt = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; dragDist = 0;
    dragX = e.clientX; dragY = e.clientY; downAt = performance.now();
    trackPointer(e);
    setFocus(true);
    /* sentetik/sınır durumlarda capture hata verebilir: akışı kesmesin */
    try {
      if (canvas.setPointerCapture && e.pointerId != null) {
        canvas.setPointerCapture(e.pointerId);
      }
    } catch (err) { /* yoksay */ }
  });
  /* imleç konumu canvas'a göre (mobilde panel tam ekran değil) */
  function trackPointer(e) {
    const r = canvas.getBoundingClientRect();
    st.tx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    st.ty = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
  }

  canvas.addEventListener('pointerenter', () => setFocus(true));
  canvas.addEventListener('pointerleave', () => { setFocus(false); });
  canvas.addEventListener('focus', () => setFocus(true));
  canvas.addEventListener('blur', () => setFocus(false));

  canvas.addEventListener('pointermove', (e) => {
    trackPointer(e);
    if (!dragging) return;
    const dx = e.clientX - dragX, dy = e.clientY - dragY;
    dragX = e.clientX; dragY = e.clientY;
    dragDist += Math.abs(dx) + Math.abs(dy);
    st.yawTarget += dx * 0.007;
    st.tiltVel -= dy * 0.004;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (performance.now() - downAt < 420 && dragDist < 10) pokeAt(e);
    /* fare üzerinde değilse odağı bırak (dokunmada hemen gevşet) */
    if (e.pointerType !== 'mouse') setFocus(false);
  });
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    setFocus(false);
  });

  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Adalet heykeli Themis, üç boyutlu. Ok tuşlarıyla döndürülebilir, boşluk tuşuyla terazisi salınır.');
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { st.yawTarget += 0.14; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { st.yawTarget -= 0.14; e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { poke(1.2, 1); e.preventDefault(); }
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pokeAt(e) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects([scales, trim, body], false);
    if (hits.length) {
      const p = new THREE.Vector3();
      hang.getWorldPosition(p).project(camera);
      poke(hits[0].object === scales ? 1.35 : 0.9, ndc.x >= p.x ? -1 : 1);
    }
  }

  function poke(strength = 1, dir = 1) {
    if (REDUCED) return;
    st.swayXVel += dir * (0.34 + Math.random() * 0.08) * strength;
    st.swayVel += (Math.random() - 0.5) * 0.16 * strength;
  }

  /* ---- kamera lensi: konu yaklaştıkça netleşir ----
     Gerçek lens gibi 1/mesafe: yakın plan neredeyse net,
     uzak plan belirgin bokeh. Ara mesafeler yumuşak geçer. */
  /* gerçek lens gibi: odak mesafesinden yakın olan tamamen net,
     uzaklaştıkça bulanıklık doğrusal artar */
  const LENS = {
    focusDist: 1.12,  // net bölgenin bittiği mesafe
    gain: 2.60,       // metre başına bulanıklık
    max: 4.60,        // tepe değer (sayfa okunur kalsın)
    floor: 0.12,      // en net hal
  };

  function applyLens(dt) {
    /* etkileşim odağı (sürükleme / üzerine gelme) yumuşakça uygulanır */
    st.focus += (st.focusTarget - st.focus) * (REDUCED ? 1 : Math.min(1, dt * 9));

    const d = Math.max(0.1, st.dist);
    /* odak mesafesinden uzaklaşma → bulanıklık */
    let blur = clamp((d - LENS.focusDist) * LENS.gain, LENS.floor, LENS.max);
    /* dokunma/sürükleme odağı: netliğe doğru çek */
    blur = lerp(blur, LENS.floor, st.focus * 0.94);
    /* mobil panel: biraz daha net (küçük ekran) */
    if (NARROW.matches) blur *= 0.78;

    canvas.style.filter = `blur(${blur.toFixed(2)}px)`;
    canvas.classList.toggle('is-sharp', blur < 1.2 || st.focus > 0.3);
  }

  function setFocus(on) { st.focusTarget = on ? 1 : 0; }

  /* ---- tema değişimi: malzeme, ortam, ışık ---- */
  let lastDark = isDark();
  function applyTheme() {
    const dark = isDark();
    if (dark === lastDark) return;
    lastDark = dark;
    const p = currentPalette();
    mat.body.color.setHex(p.body.color);
    mat.body.roughness = p.body.roughness;
    mat.body.metalness = p.body.metalness;
    mat.body.envMapIntensity = p.body.env;
    mat.brass.color.setHex(p.brass.color);
    mat.brass.roughness = p.brass.roughness;
    mat.brass.metalness = p.brass.metalness;
    mat.brass.envMapIntensity = p.brass.env;
    mat.cloth.color.setHex(p.cloth.color);
    mat.cloth.roughness = p.cloth.roughness;
    mat.cloth.envMapIntensity = p.cloth.env;
    bandMat.color.setHex(p.cloth.color);
    bandMat.roughness = p.cloth.roughness;
    bandMat.envMapIntensity = p.cloth.env;
    scene.environment = makeEnv(renderer, dark);
    key.intensity = dark ? 1.85 : 2.3;
    hemi.intensity = dark ? 0.55 : 0.85;
    fill.intensity = dark ? 0.18 : 0.25;
    ground.material.opacity = dark ? 0.3 : 0.16;
  }
  new MutationObserver(applyTheme).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-theme'],
  });

  /* sönüm: hakkımızda bitince sahne kaybolur */
  let stageVisible = true;
  function updateVisibility() {
    const about = document.getElementById('hakkimizda');
    const hide = about
      ? scrollY > about.offsetTop + about.offsetHeight - innerHeight * 0.25
      : false;
    if (hide !== !stageVisible) return;
    stageVisible = !hide;
    stage.classList.toggle('is-gone', hide);
  }

  resize();
  computeDesired();
  camPos.copy(desiredPos);
  camLook.copy(desiredLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  inited = true;

  let last = performance.now();
  let frames = 0;

  function loop(now) {
    const dt = (now - last) / 1000; last = now;
    const d = Math.min(dt, 0.05);

    updateVisibility();
    if (stageVisible) {
      st.px += (st.tx - st.px) * (REDUCED ? 1 : 0.05);
      st.py += (st.ty - st.py) * (REDUCED ? 1 : 0.05);

      computeDesired();
      applyLens(dt);
      const k = REDUCED ? 1 : 1 - Math.pow(0.0016, dt); // yumuşak takip
      camPos.lerp(desiredPos, k);
      camLook.lerp(desiredLook, k);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      const yawDesired = st.yawTarget + (REDUCED ? 0 : st.px * 0.13);
      st.yaw += (yawDesired - st.yaw) * (REDUCED ? 1 : 0.1);
      yawGroup.rotation.y = st.yaw;

      if (!REDUCED) {
        [st.tilt, st.tiltVel] = spring(st.tilt, st.tiltVel, 16, 1.1, d, st.px * 0.018);
        [st.sway, st.swayVel] = spring(st.sway, st.swayVel, 7, 0.7, d);
        [st.swayX, st.swayXVel] = spring(st.swayX, st.swayXVel, 6.2, 0.6, d);
        st.sway = clamp(st.sway, -MAX_SWAY, MAX_SWAY);
        st.swayX = clamp(st.swayX, -MAX_SWAY, MAX_SWAY);
      } else { st.tilt = 0; st.sway = 0; st.swayX = 0; }

      tiltGroup.rotation.x = st.tilt;
      hang.rotation.x = st.sway;
      hang.rotation.z = st.swayX;

      renderer.render(scene, camera);
      frames++;
    } else if (frames % 60 === 0) {
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.__themis = {
    poke: (s = 1.2, dir = 1) => poke(s, dir),
    state: () => ({
      progress: st.progress,
      stops: st.stops.map((s) => ({ id: s.id, p: +s.p.toFixed(3) })),
      camera: camera.position.toArray().map((v) => +v.toFixed(3)),
      look: camLook.toArray().map((v) => +v.toFixed(3)),
      yaw: +st.yaw.toFixed(3),
      blur: canvas.style.filter,
      focus: +st.focus.toFixed(2),
      dist: +st.dist.toFixed(2),
    }),
    goTo: (id) => {
      const el = document.querySelector(`[data-cam="${id}"]`);
      if (!el) return false;
      const root = document.documentElement;
      const prev = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, el.offsetTop + el.offsetHeight / 2 - innerHeight / 2);
      root.style.scrollBehavior = prev;
      return true;
    },
  };
}

boot().catch((err) => {
  console.error('[themis] sahne yüklenemedi:', err);
  if (stage) stage.style.display = 'none';
});
