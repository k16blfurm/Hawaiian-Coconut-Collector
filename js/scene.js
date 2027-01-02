import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Hawaiian Clicker — 3D scene (v2)
// A richer tropical island diorama: shadows, textured sand/grass, vivid sky,
// animated ocean, palms with coconuts, rocks & coral, a glowing harvest orb.
// Camera: drag to orbit, shift/right-drag to pan, scroll to zoom.
// Placement: buy a building -> ghost preview follows the cursor -> click to place.
// ---------------------------------------------------------------------------

export function createScene(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffe3c0, 160, 1500);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);

  // --- camera orbit state ---------------------------------------------------
  const orbit = { theta: 0.6, phi: 0.38, radius: 36, target: new THREE.Vector3(0, 2, 0) };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function placeCamera() {
    const { theta, phi, radius, target } = orbit;
    camera.position.set(
      target.x + radius * Math.cos(phi) * Math.sin(theta),
      target.y + radius * Math.sin(phi),
      target.z + radius * Math.cos(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }
  placeCamera();

  // --- lights ---------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x1f5f5b, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe8c0, 2.2);
  sun.position.set(40, 55, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fdcff, 0.5);
  fill.position.set(-30, 25, -20);
  scene.add(fill);
  const glow = new THREE.PointLight(0xffcf7a, 2.4, 45);
  glow.position.set(0, 7, 0);
  scene.add(glow);

  // --- procedural canvas textures (large-scale detail that survives render scale) ---
  function grainTexture(base, dark, light, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
    // medium blobs for visible variation
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const r = 8 + Math.random() * 22;
      ctx.fillStyle = Math.random() < 0.5 ? dark : light;
      ctx.globalAlpha = 0.10 + Math.random() * 0.18;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // fine grain on top
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < size * size * 0.03; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      ctx.fillStyle = Math.random() < 0.5 ? dark : light;
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    ctx.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const sandTex = grainTexture('#e8d5a5', '#a8865a', '#faf2dc');
  sandTex.repeat.set(3, 3);
  const grassTex = grainTexture('#4a8f4c', '#2d6a34', '#63b566');
  grassTex.repeat.set(3, 3);

  // --- sky dome (day/night gradient + drifting clouds + sun + stars, in-shader) ---
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTop: { value: new THREE.Vector3(0.20, 0.42, 0.78) },
      uMid: { value: new THREE.Vector3(0.45, 0.62, 0.86) },
      uHor: { value: new THREE.Vector3(1.00, 0.80, 0.58) },
      uSunDir: { value: new THREE.Vector3(-0.55, 0.10, -0.80).normalize() },
      uSunColor: { value: new THREE.Vector3(1.0, 0.93, 0.80) },
      uSunIntensity: { value: 1.0 },
      uStarIntensity: { value: 0.0 },
      uDaylight: { value: 1.0 },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTop, uMid, uHor;
      uniform vec3 uSunDir, uSunColor;
      uniform float uSunIntensity, uStarIntensity, uDaylight;
      varying vec3 vPos;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        float a=hash(i), b=hash(i+vec2(1.0,0.0)), c=hash(i+vec2(0.0,1.0)), d=hash(i+vec2(1.0,1.0));
        vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
      }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.0+17.0; a*=0.5; } return v; }
      void main(){
        vec3 n = normalize(vPos);
        float h = n.y*0.5+0.5;
        vec3 col = mix(uHor, uMid, smoothstep(0.0,0.45,h));
        col = mix(col, uTop, smoothstep(0.45,0.9,h));
        // drifting clouds in the upper sky (dimmer at night)
        vec2 uv = vPos.xz/70.0 + vec2(uTime*0.03, uTime*0.012);
        float c = fbm(uv);
        float cloud = smoothstep(0.40,0.60,c) * smoothstep(0.30,0.55,h);
        col = mix(col, vec3(1.0,0.98,0.95), cloud*0.85*(0.35+0.65*uDaylight));
        // sun glow — rises and sets, fades out at night
        float d = distance(n, uSunDir);
        col += uSunColor * smoothstep(0.40,0.0,d) * 0.55 * uSunIntensity;
        col = mix(col, uSunColor, smoothstep(0.13,0.0,d) * uSunIntensity);
        // stars — night only, sparse, twinkling
        vec2 p = (n.xz*0.5 + vec2(n.y)) * 30.0;
        vec2 cell = floor(p);
        vec2 f = fract(p);
        float cellRnd = hash(cell);
        float hasStar = step(0.97, cellRnd);
        vec2 starPos = vec2(hash(cell+1.0), hash(cell+2.0));
        float dist = length(f - starPos);
        float star = hasStar * smoothstep(0.16, 0.0, dist);
        star *= (0.55 + 0.45*sin(uTime*3.0 + cellRnd*50.0));
        star *= smoothstep(0.0, 0.45, n.y) * uStarIntensity;
        col += vec3(0.90,0.95,1.05) * star;
        gl_FragColor = vec4(col,1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat);
  scene.add(sky);

  // --- ocean (animated shader water, turquoise + foam + glints) --------------
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDaylight: { value: 1.0 } },
    vertexShader: `
      uniform float uTime;
      varying float vElev; varying vec2 vUv; varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec3 p = position;
        float e = sin(p.x*0.05 + uTime*1.2)*0.7 + sin(p.y*0.075 + uTime*0.8)*0.5
                + sin((p.x+p.y)*0.02 + uTime*0.5)*0.4;
        p.z += e; vElev = e;
        vec4 wp = modelMatrix * vec4(p,1.0); vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uDaylight;
      varying float vElev; varying vec2 vUv; varying vec3 vWorld;
      void main(){
        vec3 deep = vec3(0.015,0.10,0.30);
        vec3 mid  = vec3(0.05,0.38,0.55);
        vec3 shal = vec3(0.20,0.62,0.72);
        float t = clamp(vElev*0.5+0.5, 0.0, 1.0);
        vec3 col = mix(deep, mid, smoothstep(0.0,0.6,t));
        col = mix(col, shal, smoothstep(0.6,1.0,t));
        col *= (0.35 + 0.65*uDaylight);               // darker, moodier water at night
        // foam on wave crests
        float foam = smoothstep(0.75, 1.1, vElev);
        col = mix(col, vec3(0.92,0.97,1.0), foam*0.55*(0.35+0.65*uDaylight));
        // sun glints / sparkles (fade out at night)
        float sp = sin(vWorld.x*0.2+uTime*2.2)*sin(vWorld.z*0.22-uTime*1.6);
        float glint = smoothstep(0.86,1.0, sp*0.5+0.5);
        col += vec3(1.0,0.85,0.55)*glint*0.25*uDaylight;
        gl_FragColor = vec4(col,1.0);
      }`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 150, 150), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.4;
  scene.add(water);

  // --- island (growable sand ring + grass center) ----------------------------
  let islandRadius = 20;             // grass radius (placement area)
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, color: 0xffffff, roughness: 1 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 1 });
  const sand = new THREE.Mesh(new THREE.CircleGeometry(30, 64), sandMat);
  sand.rotation.x = -Math.PI / 2; sand.position.y = -0.5;
  sand.receiveShadow = true;
  scene.add(sand);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(islandRadius, 64), grassMat);
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.28;
  grass.receiveShadow = true;
  scene.add(grass);
  function growIsland(amount) {
    const oldR = islandRadius;
    islandRadius += amount;
    grass.geometry.dispose();
    grass.geometry = new THREE.CircleGeometry(islandRadius, 64);
    sand.geometry.dispose();
    sand.geometry = new THREE.CircleGeometry(islandRadius + 10, 64); // sand ring tracks the island so water never shows beneath it
    scatterRocksOnNewLand(oldR, islandRadius);   // the fresh land gets a few random rocks
    layoutDefense();   // re-position the defense garrison around the new shore
  }
  // sprinkle 1–2 new rocks across the ring of land that was just added
  function scatterRocksOnNewLand(innerR, outerR) {
    const n = 1 + Math.floor(Math.random() * 2);
    let placed = 0, tries = 0;
    while (placed < n && tries < 30) {
      tries++;
      const a = Math.random() * Math.PI * 2;
      const r = innerR + 1 + Math.random() * Math.max(1, outerR - innerR - 2);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.9 + Math.random() * 1.1;
      let ok = true;
      for (const b of blockedSpots) if (Math.hypot(x - b.x, z - b.z) < b.r + s + 2) { ok = false; break; }
      if (ok) for (const p of placedPositions) if (Math.hypot(x - p.x, z - p.z) < 4 + s) { ok = false; break; }
      if (ok) { rock(x, z, s); placed++; }
    }
  }

  // --- distant hills / volcano ------------------------------------------------
  function hill(x, z, r, h, color) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.position.set(x, h / 2 - 2, z);
    scene.add(m); return m;
  }
  hill(-200, -260, 44, 54, 0x3a6f45);
  hill(180, -300, 52, 66, 0x2f5d3c);
  const volcano = hill(40, -380, 56, 74, 0x4a3b31);
  const crater = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 16), new THREE.MeshBasicMaterial({ color: 0xff6a3a }));
  crater.position.set(40, 68, -380);
  scene.add(crater);

  // --- palms (better: tapered trunk, crown of fronds, coconuts) --------------
  function makePalmGroup(s = 1) {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.36 * s, 5.6 * s, 10), trunkMat);
    trunk.position.y = 2.8 * s; trunk.castShadow = true;
    g.add(trunk);
    // crown of fronds angled outward + down
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x3f8d40, roughness: 0.9 });
    const frondGeo = new THREE.ConeGeometry(1.9 * s, 3.0 * s, 6);
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(frondGeo, frondMat);
      const a = (i / 8) * Math.PI * 2;
      f.position.set(Math.cos(a) * 1.4 * s, 5.6 * s + 0.2, Math.sin(a) * 1.4 * s);
      f.rotation.z = Math.cos(a) * 0.6; f.rotation.x = -Math.sin(a) * 0.6;
      f.castShadow = true;
      g.add(f);
    }
    // coconuts hanging at the crown edge (visible from above)
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x7a5a30, roughness: 0.7 });
    for (let i = 0; i < 5; i++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.34 * s, 12, 12), cocoMat);
      const a = (i / 5) * Math.PI * 2 + 0.4;
      coco.position.set(Math.cos(a) * 1.5 * s, 5.0 * s, Math.sin(a) * 1.5 * s);
      coco.castShadow = true;
      g.add(coco);
    }
    return g;
  }
  function addPalm(x, z, s = 1) {
    const g = makePalmGroup(s);
    g.position.set(x, 0, z);
    scene.add(g); return g;
  }
  // (island starts clear — palms come from placed buildings & the sacred grove)

  // --- distant islands out on the horizon (other lands — for the wars ahead) --
  const rivalIslands = [];
  function farIsland(x, z, s) {
    const g = new THREE.Group();
    const sandD = new THREE.Mesh(new THREE.CircleGeometry(7 * s, 32), sandMat);
    sandD.rotation.x = -Math.PI / 2; sandD.position.y = -0.5; g.add(sandD);
    const grassD = new THREE.Mesh(new THREE.CircleGeometry(5.5 * s, 32), grassMat);
    grassD.rotation.x = -Math.PI / 2; grassD.position.y = -0.28; g.add(grassD);
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 3 * s;
      const p = makePalmGroup(0.45 * s);
      p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      g.add(p);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    rivalIslands.push(g);
    return g;
  }
  farIsland(430, -320, 1.0);
  farIsland(-520, 260, 1.3);
  farIsland(320, 540, 0.8);
  farIsland(-380, -540, 1.1);
  farIsland(640, 140, 0.9);
  // a captured rival flies your banner over it
  function markRivalCaptured(i) {
    const g = rivalIslands[i];
    if (!g) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.8 }));
    pole.position.set(0, 2.2, 0); g.add(pole);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xd9a441, side: THREE.DoubleSide, roughness: 0.7 }));
    banner.position.set(0.9, 3.6, 0); g.add(banner);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }

  // --- rocks & coral (base decorations, colorful + prominent) ------------------
  const blockedSpots = [];  // decorations that block building placement (rocks & coral)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a9a94, roughness: 1 });
  function rock(x, z, s) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), rockMat);
    m.position.set(x, s * 0.5, z);
    m.rotation.set(Math.random(), Math.random(), Math.random());
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); blockedSpots.push({ x, z, r: s }); return m;
  }
  rock(-24, 12, 1.8); rock(22, 8, 1.4); rock(-16, -18, 2.0); rock(18, -16, 1.2); rock(4, 22, 1.5);
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xff7a6a, roughness: 0.8 });
  function coral(x, z, s) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 10), coralMat);
    m.position.set(x, s * 0.4, z); m.scale.y = 0.8;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); blockedSpots.push({ x, z, r: s }); return m;
  }
  coral(-28, 4, 1.0); coral(28, 0, 0.9); coral(8, 27, 1.1); coral(-6, -26, 0.8);

  // flowers (revealed by island "bloom" upgrade)
  const flowerGroup = new THREE.Group();
  scene.add(flowerGroup);
  function bloomFlowers() {
    const colors = [0xff6fb0, 0xffd24a, 0xff8a5a, 0xc06fff];
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * (islandRadius - 3);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.7 }));
      f.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r);
      flowerGroup.add(f);
    }
  }
  // sacred grove (revealed by "sacred grove" upgrade) — a ring of tall palms + torii-like marker
  const groveGroup = new THREE.Group();
  scene.add(groveGroup);
  function addGrove() {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = addPalm(Math.cos(a) * (islandRadius - 4), Math.sin(a) * (islandRadius - 4), 1.1);
      groveGroup.add(p);
    }
    const marker = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.2, 64, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.6, roughness: 0.3, emissive: 0x8a5a10, emissiveIntensity: 0.3 }));
    marker.position.set(0, 4.5, 0);
    groveGroup.add(marker);
  }

  // --- ambient life: NPC boats sailing the ocean + birds circling the island ---
  // (pure decoration — makes the world feel alive; never blocks clicks)
  const boatHullMat = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
  const boatSailMat = new THREE.MeshStandardMaterial({ color: 0xf0e6d0, side: THREE.DoubleSide, roughness: 0.9 });
  function makeBoat() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.8), boatHullMat);
    hull.position.y = 0.18; g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), boatSailMat);
    mast.position.y = 0.95; g.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), boatSailMat);
    sail.position.set(0.3, 0.95, 0); g.add(sail);
    return g;
  }
  const boats = [];
  for (let i = 0; i < 3; i++) {
    const b = makeBoat();
    b.userData = {
      angle: (i / 3) * Math.PI * 2 + Math.random() * 1.5,
      offset: 11 + (i % 2) * 6,            // distance beyond the island edge
      speed: 0.05 + (i % 3) * 0.02,        // radians per second
      bobPhase: Math.random() * Math.PI * 2,
    };
    scene.add(b); boats.push(b);
  }

  const birdBodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 });
  const birdWingMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8, side: THREE.DoubleSide });
  function makeBird() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), birdBodyMat);
    body.rotation.x = Math.PI / 2;          // point forward (+z)
    g.add(body);
    const wingGeo = new THREE.PlaneGeometry(0.85, 0.3);
    const wingL = new THREE.Mesh(wingGeo, birdWingMat); wingL.position.set(-0.42, 0, 0); g.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, birdWingMat); wingR.position.set(0.42, 0, 0); g.add(wingR);
    g.userData.wings = [wingL, wingR];
    return g;
  }
  const birds = [];
  for (let i = 0; i < 5; i++) {
    const bird = makeBird();
    Object.assign(bird.userData, {
      angle: Math.random() * Math.PI * 2,
      orbitFrac: 0.30 + Math.random() * 0.55,   // orbit tracks the island as it grows
      speed: 0.12 + Math.random() * 0.14,
      altitude: 5.5 + Math.random() * 4,
      flapPhase: Math.random() * Math.PI * 2,
      flapSpeed: 7 + Math.random() * 5,
    });
    scene.add(bird); birds.push(bird);
  }

  // --- player character (replaces the harvest orb) ----------------------------
  // A little low-poly islander. Walk with WASD / arrow keys; the camera follows you.
  const character = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf5ecdd, roughness: 0.9 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x9a2a2a, roughness: 0.9 }); // red lāʻau
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 16), skinMat);
  head.position.y = 1.62; head.castShadow = true; character.add(head);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.66, 12), shirtMat);
  torso.position.y = 1.12; torso.castShadow = true; character.add(torso);
  const lava = new THREE.Mesh(new THREE.ConeGeometry(0.40, 0.72, 12), lavaMat);
  lava.position.y = 0.52; lava.castShadow = true; character.add(lava);
  const armGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.46, 8);
  const armL = new THREE.Mesh(armGeo, skinMat); armL.position.set(-0.34, 1.10, 0); armL.rotation.z = 0.35; armL.castShadow = true; character.add(armL);
  const armR = new THREE.Mesh(armGeo, skinMat); armR.position.set(0.34, 1.10, 0); armR.rotation.z = -0.35; armR.castShadow = true; character.add(armR);
  character.position.set(0, 0, 0);
  character.userData.isCharacter = true;
  scene.add(character);

  // movement state (WASD / arrows) — relative to where the camera is looking,
  // so "forward" always means away from the camera, whatever the orbit angle.
  const keys = {};
  window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.key === ' ' && !e.repeat) triggerJump(); });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  // virtual d-pad input (touch devices) — merges with keyboard movement
  const touchMove = { f: 0, s: 0 };
  function setTouchMove(f, s) { touchMove.f = f; touchMove.s = s; }
  let charBobT = 0;
  let jumpT = -1;                    // >= 0 while airborne (space-bar jump)
  const JUMP_DUR = 0.55, JUMP_H = 1.5;
  function triggerJump() { if (jumpT < 0) jumpT = 0; }
  const _ct = new THREE.Vector3();
  const _look = new THREE.Vector3();   // camera's horizontal facing
  const _right = new THREE.Vector3();  // camera's horizontal right
  const _move = new THREE.Vector3();
  const WORLD_UP = new THREE.Vector3(0, 1, 0);
  // --- character collision: rocks / coral / placed buildings block walking -----
  const CHAR_R = 0.6, BUILDING_R = 1.5;
  function collides(x, z) {
    for (const b of blockedSpots) if (Math.hypot(x - b.x, z - b.z) < b.r + CHAR_R) return true;
    for (const p of placedPositions) if (Math.hypot(x - p.x, z - p.z) < BUILDING_R + CHAR_R) return true;
    return false;
  }
  function updateCharacter(dt) {
    // forward = camera -> orbit target, flattened to the ground plane
    _look.subVectors(orbit.target, camera.position);
    _look.y = 0;
    if (_look.lengthSq() < 1e-6) _look.set(-Math.sin(orbit.theta), 0, -Math.cos(orbit.theta));
    _look.normalize();
    _right.crossVectors(_look, WORLD_UP).normalize();

    _move.set(0, 0, 0);
    if (keys['w'] || keys['arrowup']) _move.add(_look);          // forward (into the screen)
    if (keys['s'] || keys['arrowdown']) _move.sub(_look);        // back (toward the camera)
    if (keys['d'] || keys['arrowright']) _move.add(_right);      // strafe right
    if (keys['a'] || keys['arrowleft']) _move.sub(_right);       // strafe left
    _move.addScaledVector(_look, touchMove.f);                   // virtual d-pad (touch)
    _move.addScaledVector(_right, touchMove.s);

    if (_move.lengthSq() > 1e-6) {
      _move.normalize();
      const running = !!keys['shift'];                 // hold Shift to run
      const speed = (running ? 9.5 : 5.5) * dt;
      let nx = character.position.x + _move.x * speed;
      let nz = character.position.z + _move.z * speed;
      const d = Math.hypot(nx, nz), maxR = islandRadius - 1.5;
      if (d > maxR) { nx *= maxR / d; nz *= maxR / d; }
      // rocks / coral / buildings block walking — slide along them, never pass through
      if (!collides(character.position.x, character.position.z) && collides(nx, nz)) {
        if (!collides(nx, character.position.z)) nz = character.position.z;       // slide on x
        else if (!collides(character.position.x, nz)) nx = character.position.x;  // slide on z
        else { nx = character.position.x; nz = character.position.z; }            // fully blocked
      }
      character.position.x = nx; character.position.z = nz;
      character.rotation.y = Math.atan2(_move.x, _move.z);
    }
    // vertical: jump arc (space) wins; else walk-bob; else settle to the ground
    if (jumpT >= 0) {
      jumpT += dt;
      const k = jumpT / JUMP_DUR;
      if (k >= 1) { jumpT = -1; character.position.y = 0; }
      else character.position.y = Math.sin(Math.PI * Math.min(1, k)) * JUMP_H;
    } else if (_move.lengthSq() > 1e-6) {
      charBobT += dt * (keys['shift'] ? 14 : 9);       // faster bob when running
      character.position.y = Math.abs(Math.sin(charBobT)) * 0.10;
    } else {
      character.position.y *= 0.85;
    }
    // camera gently follows the character
    _ct.set(character.position.x, 2, character.position.z);
    orbit.target.lerp(_ct, Math.min(1, dt * 3));
    placeCamera();
  }

  // --- particles (burst on click) ---------------------------------------------
  const particles = [];
  function burst(pos, n = 14) {
    const geo = new THREE.SphereGeometry(0.12, 8, 8);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 3;
      m.userData.vel = new THREE.Vector3(Math.cos(a) * sp, 1.5 + Math.random() * 3, Math.sin(a) * sp);
      m.userData.life = 0.9 + Math.random() * 0.4;
      scene.add(m); particles.push(m);
    }
  }
  // --- visible workers (little figures that work each placed building) --------
  const WORKER_COLORS = {
    palm: 0xd9a441, taro: 0x7fb069, canoe: 0x4aa3d9, fishpond: 0x3a8fa0,
    farm: 0xa0764a, village: 0xc06a8a,
  };
  const workerSkinMat = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.8 });
  const workerShirtMat = new THREE.MeshStandardMaterial({ color: 0xf5ecdd, roughness: 0.9 });
  const workerSkirtMats = {};
  function workerSkirtMat(color) {
    if (!workerSkirtMats[color]) workerSkirtMats[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    return workerSkirtMats[color];
  }
  function makeWorkerFigure(color) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), workerSkinMat);
    head.position.y = 0.78; head.castShadow = true; g.add(head);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.4, 10), workerShirtMat);
    torso.position.y = 0.52; torso.castShadow = true; g.add(torso);
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 10), workerSkirtMat(color));
    skirt.position.y = 0.22; skirt.castShadow = true; g.add(skirt);
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6);
    const armL = new THREE.Mesh(armGeo, workerSkinMat); armL.position.set(-0.18, 0.5, 0); armL.rotation.z = 0.4; armL.castShadow = true; g.add(armL);
    const armR = new THREE.Mesh(armGeo, workerSkinMat); armR.position.set(0.18, 0.5, 0); armR.rotation.z = -0.4; armR.castShadow = true; g.add(armR);
    return g;
  }
  const workerFigures = [];
  // Place hired workers around the buildings of their type (they face the building
  // and bob as they work). Called whenever the worker count or building layout changes.
  function syncWorkers(workersByType) {
    for (const w of workerFigures) scene.remove(w.mesh);
    workerFigures.length = 0;
    const byType = {};
    for (const g of buildingGroups) {
      const t = g.userData.type;
      (byType[t] || (byType[t] = [])).push(g);
    }
    for (const type in workersByType) {
      const W = workersByType[type];
      const buildings = byType[type];
      if (!buildings || !buildings.length || W <= 0) continue;
      const N = buildings.length;
      for (let k = 0; k < W; k++) {
        const b = buildings[k % N];
        const angle = (k / W) * Math.PI * 2;
        const r = 2.3;
        const mesh = makeWorkerFigure(WORKER_COLORS[type] || 0xd9a441);
        const wx = b.position.x + Math.cos(angle) * r;
        const wz = b.position.z + Math.sin(angle) * r;
        mesh.position.set(wx, 0, wz);
        mesh.rotation.y = Math.atan2(b.position.x - wx, b.position.z - wz);
        mesh.userData.phase = Math.random() * Math.PI * 2;
        scene.add(mesh);
        workerFigures.push({ mesh });
      }
    }
  }

  // --- building prop builders (return a group at origin) ----------------------
  function makeTaro() {
    const g = new THREE.Group();
    const plot = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 3), new THREE.MeshStandardMaterial({ color: 0x4a6f3a, roughness: 1 }));
    plot.position.y = 0.15; plot.receiveShadow = true; g.add(plot);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8d40, roughness: 0.9 });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 6), leafMat);
      leaf.position.set((i % 3) * 1.0 - 1.0, 0.7, Math.floor(i / 3) * 1.2 - 0.6);
      leaf.castShadow = true; g.add(leaf);
    }
    return g;
  }
  function makeCanoe() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 1), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 }));
    hull.position.y = 0.3; hull.castShadow = true; g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0xd9c9a8 }));
    mast.position.y = 1.4; mast.castShadow = true; g.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), new THREE.MeshStandardMaterial({ color: 0xf0e6d0, side: THREE.DoubleSide }));
    sail.position.set(0.4, 1.6, 0); g.add(sail);
    return g;
  }
  function makeFishpond() {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.3, 12, 32), new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 1 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.3; rim.castShadow = true; g.add(rim);
    const wIn = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshStandardMaterial({ color: 0x2a6f8f, roughness: 0.4 }));
    wIn.rotation.x = -Math.PI / 2; wIn.position.y = 0.28; g.add(wIn);
    return g;
  }
  function makeFarm() {
    const g = new THREE.Group();
    const plot = new THREE.Mesh(new THREE.BoxGeometry(4, 0.25, 3), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1 }));
    plot.position.y = 0.12; plot.receiveShadow = true; g.add(plot);
    const cropMat = new THREE.MeshStandardMaterial({ color: 0x5a9d4a, roughness: 0.9 });
    for (let i = 0; i < 5; i++) {
      const crop = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 6), cropMat);
      crop.position.set(i * 0.8 - 1.6, 0.6, 0); crop.castShadow = true; g.add(crop);
    }
    return g;
  }
  function makeVillage() {
    const g = new THREE.Group();
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 0.9 }));
    house.position.y = 0.8; house.castShadow = true; g.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2, 1.4, 4), new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 0.9 }));
    roof.position.y = 2.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    return g;
  }
  // --- defense structures (physical garrison around the island) ---------------
  function makeTower() {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.7), wood); base.position.y = 0.25; g.add(base);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.2, 1.35), wood); mid.position.y = 1.1; g.add(mid);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 1.15), wood); top.position.y = 2.05; g.add(top);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 0.9 })); roof.position.y = 2.75; roof.rotation.y = Math.PI / 4; g.add(roof);
    return g;
  }
  function makeWarrior() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.8 });
    const tunic = new THREE.MeshStandardMaterial({ color: 0x7a2a2a, roughness: 0.9 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skin); head.position.y = 0.85; g.add(head);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.45, 10), tunic); torso.position.y = 0.55; g.add(torso);
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.6 })); spear.position.set(0.22, 1.0, 0); spear.rotation.z = 0.15; g.add(spear);
    return g;
  }
  function makeKahuna() {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 1 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), stone); base.position.y = 0.2; g.add(base);
    const statue = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.6), stone); statue.position.y = 1.0; g.add(statue);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), stone); head.position.y = 1.85; g.add(head);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffd24a, emissiveIntensity: 0.6 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat); eyeL.position.set(-0.12, 1.85, 0.28); g.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat); eyeR.position.set(0.12, 1.85, 0.28); g.add(eyeR);
    return g;
  }
  function makeRifleman() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.8 });
    const tunic = new THREE.MeshStandardMaterial({ color: 0x3a5a3a, roughness: 0.9 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skin); head.position.y = 0.85; g.add(head);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.45, 10), tunic); torso.position.y = 0.55; g.add(torso);
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.5 })); rifle.position.set(0.3, 0.95, 0); rifle.rotation.z = -0.2; g.add(rifle);
    return g;
  }
  function makeCannon() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, metalness: 0.6, roughness: 0.4 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.9), wood); carriage.position.y = 0.25; g.add(carriage);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.3, 12), metal); barrel.rotation.z = Math.PI / 2; barrel.position.set(0.35, 0.75, 0); g.add(barrel);
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), wood); w1.position.set(-0.4, 0.3, 0.5); w1.rotation.x = Math.PI / 2; g.add(w1);
    const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), wood); w2.position.set(-0.4, 0.3, -0.5); w2.rotation.x = Math.PI / 2; g.add(w2);
    return g;
  }
  function makeWarShip() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 1.0), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 })); hull.position.y = 0.25; g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xd9c9a8 })); mast.position.y = 1.6; g.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), new THREE.MeshStandardMaterial({ color: 0xf0e6d0, side: THREE.DoubleSide })); sail.position.set(0.4, 1.8, 0); g.add(sail);
    return g;
  }
  const PROP_BUILDERS = {
    palm: () => makePalmGroup(1),
    taro: makeTaro,
    canoe: makeCanoe,
    fishpond: makeFishpond,
    farm: makeFarm,
    village: makeVillage,
    tower: makeTower,
    warrior: makeWarrior,
    kahuna: makeKahuna,
    rifleman: makeRifleman,
    cannon: makeCannon,
    ship: makeWarShip,
  };
  function buildProp(type, pos) {
    const b = PROP_BUILDERS[type];
    if (!b) return null;
    const g = b();
    g.position.set(pos.x, pos.y, pos.z);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    return g;
  }

  // --- placed buildings bookkeeping ------------------------------------------
  const placedPositions = [];
  const buildingGroups = [];   // for click-to-collect raycasting
  const popping = [];
  function addBuildingAt(type, pos, instant = false) {
    const p = new THREE.Vector3(pos.x || 0, pos.y || 0, pos.z || 0);
    const g = buildProp(type, p);
    if (!g) return null;
    g.userData.type = type;
    scene.add(g);
    buildingGroups.push(g);
    placedPositions.push(p);
    if (instant) g.scale.setScalar(1);
    else { g.scale.setScalar(0.01); popping.push({ obj: g, t: 0 }); }
    return g;
  }
  let slotIndex = 0;
  function nextSlot() {
    const ring = Math.floor(slotIndex / 10), i = slotIndex % 10;
    const a = (i / 10) * Math.PI * 2 + ring * 0.35;
    const r = 6 + ring * 5;
    slotIndex++;
    return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  function addBuilding(type, instant = false) { return addBuildingAt(type, nextSlot(), instant); }

  // --- defense garrison (physical structures, re-laid out as the island grows) --
  const defenseGroups = [];
  let defenseCounts = {};
  function layoutDefense() {
    for (const g of defenseGroups) scene.remove(g);
    defenseGroups.length = 0;
    const units = [];
    for (const type of Object.keys(defenseCounts)) {
      for (let i = 0; i < (defenseCounts[type] || 0); i++) units.push(type);
    }
    const n = units.length;
    units.forEach((type, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.35;
      const isShip = (type === 'ship');
      const r = isShip ? islandRadius + 6 : Math.max(4, islandRadius - 6);
      const g = buildProp(type, new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      if (g) { scene.add(g); defenseGroups.push(g); }
    });
  }
  function setDefenseCounts(counts) { defenseCounts = counts || {}; layoutDefense(); }

  // --- random island events (travelers / drifting canoes / gifts) -------------
  // They wash up at a random spot on the island; the player walks over and clicks
  // to meet them (a traveler joins a crew or works free; a canoe/gift gives ʻai).
  const eventMarkers = [];
  function makeEventMarker(kind, x, z) {
    const g = new THREE.Group();
    if (kind === 'traveler') {
      const skin = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.8 });
      const shirt = new THREE.MeshStandardMaterial({ color: 0x4aa3d9, roughness: 0.9 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skin); head.position.y = 0.85; g.add(head);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.45, 10), shirt); torso.position.y = 0.55; g.add(torso);
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 10), shirt); skirt.position.y = 0.24; g.add(skirt);
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.6 })); staff.position.set(0.22, 0.95, 0); g.add(staff);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ color: 0xffd24a, side: THREE.DoubleSide })); flag.position.set(0.37, 1.35, 0); g.add(flag);
    } else if (kind === 'canoe') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 0.7), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 })); hull.position.y = 0.2; g.add(hull);
      const cargo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.7 })); cargo.position.y = 0.52; g.add(cargo);
    } else if (kind === 'raider') {
      const skin = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.8 });
      const tunic = new THREE.MeshStandardMaterial({ color: 0x8a1a1a, roughness: 0.9 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skin); head.position.y = 0.85; g.add(head);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.45, 10), tunic); torso.position.y = 0.55; g.add(torso);
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 10), tunic); skirt.position.y = 0.24; g.add(skirt);
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.6 })); spear.position.set(0.24, 1.0, 0); spear.rotation.z = 0.2; g.add(spear);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xd9d9d9, metalness: 0.6, roughness: 0.3 })); tip.position.set(0.39, 1.72, 0); g.add(tip);
    } else { // gift
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: 0xff6fb0, roughness: 0.7 })); box.position.y = 0.28; g.add(box);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.62), new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.6 })); ribbon.position.y = 0.28; g.add(ribbon);
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffd24a })); bow.position.y = 0.56; g.add(bow);
    }
    g.position.set(x, 0, z);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function spawnEvent(kind, life = 45) {
    let x = 0, z = 0, ok = false;
    for (let tries = 0; tries < 25 && !ok; tries++) {
      const a = Math.random() * Math.PI * 2;
      // visitors wash up along the shore — and the shore moves out as the island grows
      const r = Math.max(3, islandRadius - 2 - Math.random() * 4);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      ok = true;
      for (const b of blockedSpots) if (Math.hypot(x - b.x, z - b.z) < b.r + 2) { ok = false; break; }
      if (ok) for (const q of placedPositions) if (q.distanceTo(new THREE.Vector3(x, 0, z)) < 4.5) { ok = false; break; }
    }
    const g = makeEventMarker(kind, x, z);
    g.userData.isEvent = true;
    g.userData.kind = kind;
    if (kind === 'raider') g.userData.life = life;   // raiders loot, then leave on their own
    scene.add(g);
    eventMarkers.push(g);
  }
  function removeEvent(mesh) {
    const i = eventMarkers.indexOf(mesh);
    if (i >= 0) eventMarkers.splice(i, 1);
    scene.remove(mesh);
  }
  function eventCount() { return eventMarkers.length; }
  function raiderCount() { return eventMarkers.filter(m => m.userData.kind === 'raider').length; }
  function clearRaiders() {
    for (let i = eventMarkers.length - 1; i >= 0; i--) {
      if (eventMarkers[i].userData.kind === 'raider') removeEvent(eventMarkers[i]);
    }
  }

  // --- weather & volcano events (storms / tsunamis / eruptions) ----------------
  // game.js decides WHEN weather strikes and what it does to the economy; this
  // only paints it. Visuals animate in render() and clean themselves up.
  let weather = { kind: null, t: 0, duration: 0, group: null, rain: null, wave: null };
  let volcanoErupting = false;
  function clearWeatherVisuals() {
    if (weather.group) { scene.remove(weather.group); weather.group = null; }
    weather.rain = null; weather.wave = null;
  }
  function startWeather(kind, duration) {
    clearWeatherVisuals();
    weather.kind = kind; weather.t = 0; weather.duration = duration;
    const g = new THREE.Group();
    weather.group = g;
    const spread = islandRadius + 12;
    if (kind === 'storm') {
      // dark clouds + falling rain over the island
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 1 });
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 5, 12, 12), cloudMat);
        c.position.set((Math.random() - 0.5) * spread * 1.2, 42 + Math.random() * 8, (Math.random() - 0.5) * spread * 1.2);
        g.add(c);
      }
      const rainMat = new THREE.MeshBasicMaterial({ color: 0x9ab6d9, transparent: true, opacity: 0.7 });
      const rainGeo = new THREE.BoxGeometry(0.06, 0.7, 0.06);
      weather.rain = [];
      for (let i = 0; i < 110; i++) {
        const d = new THREE.Mesh(rainGeo, rainMat);
        d.position.set((Math.random() - 0.5) * spread * 2, Math.random() * 34 + 6, (Math.random() - 0.5) * spread * 2);
        d.userData.speed = 16 + Math.random() * 10;
        g.add(d); weather.rain.push(d);
      }
    } else if (kind === 'tsunami') {
      // a white-capped wave ring swelling out across the island
      const waveMat = new THREE.MeshBasicMaterial({ color: 0xbfe3f5, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
      const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.25, 10, 64), waveMat);
      wave.rotation.x = -Math.PI / 2;
      wave.position.y = 0.6;
      g.add(wave); weather.wave = wave;
    } else if (kind === 'volcano') {
      // the far peak lights up and spits lava + ash
      volcanoErupting = true;
      crater.material.color.set(0xff2a12);
      crater.scale.setScalar(1.7);
      const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true });
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.3, 8, 8), lavaMat.clone());
        m.position.set(40 + (Math.random() - 0.5) * 5, 66, -380 + (Math.random() - 0.5) * 5);
        const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 3;
        m.userData.vel = new THREE.Vector3(Math.cos(a) * sp, 9 + Math.random() * 7, Math.sin(a) * sp);
        m.userData.life = 1.8 + Math.random();
        scene.add(m); particles.push(m);
      }
      const ashMat = new THREE.MeshBasicMaterial({ color: 0x555560, transparent: true, opacity: 0.8 });
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.5, 8, 8), ashMat.clone());
        m.position.set(40 + (Math.random() - 0.5) * 8, 70 + Math.random() * 8, -380 + (Math.random() - 0.5) * 8);
        m.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3);
        m.userData.life = 2.6 + Math.random() * 2;
        scene.add(m); particles.push(m);
      }
    }
    scene.add(g);
  }
  function stopWeather() {
    clearWeatherVisuals();
    if (volcanoErupting) { crater.material.color.set(0xff6a3a); crater.scale.setScalar(1); volcanoErupting = false; }
    weather.kind = null; weather.t = 0; weather.duration = 0;
  }
  function updateWeather(dt) {
    if (!weather.kind) return;
    weather.t += dt;
    if (weather.kind === 'storm' && weather.rain) {
      for (const d of weather.rain) {
        d.position.y -= d.userData.speed * dt;
        if (d.position.y < 0) d.position.y = 36 + Math.random() * 8;
      }
    } else if (weather.kind === 'tsunami' && weather.wave) {
      const k = Math.min(1, weather.t / weather.duration);
      const s = 0.3 + Math.sin(k * Math.PI) * 2.4;
      weather.wave.scale.set(s, s, s);
      weather.wave.material.opacity = 0.5 * Math.sin(k * Math.PI);
    }
    if (weather.t >= weather.duration) stopWeather();
  }

  // --- placement (ghost preview) ---------------------------------------------
  let placementType = null, ghost = null, ghostValid = false;
  function makeGhost(type) {
    const g = buildProp(type, new THREE.Vector3(0, 0, 0));
    if (!g) return null;
    const mats = [];
    g.traverse(o => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.transparent = true; o.material.opacity = 0.5; o.material.depthWrite = false;
        mats.push(o.material);
      }
    });
    g.userData.mats = mats;
    g.visible = false;
    scene.add(g);
    return g;
  }
  function tintGhost(valid) {
    if (!ghost) return;
    const hex = valid ? 0x35e06a : 0xff4545;
    for (const m of ghost.userData.mats) { m.emissive.setHex(hex); m.emissiveIntensity = 0.6; }
  }
  function startPlacement(type) {
    cancelPlacement(true);
    placementType = type;
    ghost = makeGhost(type);
    ghostValid = false;
  }
  function cancelPlacement(silent = false) {
    const had = !!ghost;
    if (ghost) { scene.remove(ghost); ghost = null; }
    placementType = null; ghostValid = false;
    if (had && !silent && opts.onCancelPlacement) opts.onCancelPlacement();
  }
  function updatePlacement(cx, cy) {
    if (!ghost) return;
    camera.updateMatrixWorld();
    pointer.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(grass);
    if (hits.length) {
      const p = hits[0].point;
      const dCenter = Math.hypot(p.x, p.z);
      let overlap = false;
      for (const q of placedPositions) if (q.distanceTo(new THREE.Vector3(p.x, 0, p.z)) < 4) { overlap = true; break; }
      if (!overlap) for (const b of blockedSpots) if (Math.hypot(p.x - b.x, p.z - b.z) < b.r + 3) { overlap = true; break; }
      ghostValid = (dCenter > 4.5) && (dCenter < islandRadius - 1.5) && !overlap;
      ghost.visible = true;
      ghost.position.set(p.x, 0, p.z);
      tintGhost(ghostValid);
    } else {
      ghost.visible = false; ghostValid = false;
    }
  }
  function confirmPlacement() {
    if (!ghost || !ghostValid) return false;
    const type = placementType;
    const pos = ghost.position.clone();
    addBuildingAt(type, pos, false);
    cancelPlacement(true);          // silent — onPlaced notifies the game instead
    if (opts.onPlaced) opts.onPlaced(type, pos);
    return true;
  }

  // --- pointer interaction (click vs drag, orbit/zoom, collect, place) --------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragging = false, dragged = false, downX = 0, downY = 0, lastX = 0, lastY = 0, downButton = 0, downShift = false;
  const DRAG_THRESHOLD = 6;

  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    downButton = e.button; downShift = e.shiftKey;
    downX = lastX = e.clientX; downY = lastY = e.clientY;
    dragged = false; dragging = true;
    // if placing, position the ghost at the press point so a single click can place
    if (placementType) updatePlacement(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    // placement ghost follows the cursor whenever placement is active
    if (placementType) updatePlacement(e.clientX, e.clientY);

    if (!dragging) {
      canvas.style.cursor = placementType ? 'crosshair' : 'grab';
      return;
    }
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > DRAG_THRESHOLD) dragged = true;
    orbitCamera(dx, dy);
    lastX = e.clientX; lastY = e.clientY;
  });

  function orbitCamera(dx, dy) {
    orbit.theta -= dx * 0.005;
    orbit.phi = clamp(orbit.phi + dy * 0.004, 0.08, 1.25);
    placeCamera();
  }

  window.addEventListener('pointerup', (e) => {
    const wasDragging = dragging; dragging = false;
    if (dragged || !wasDragging) return;
    // It was a click (no real drag):
    if (placementType) {
      confirmPlacement();
    } else {
      // click the character to forage, or a placed building to collect from it
      camera.updateMatrixWorld(); character.updateMatrixWorld();
      for (const g of buildingGroups) g.updateMatrixWorld(); // renders may lag; keep matrices fresh
      pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([character].concat(buildingGroups).concat(eventMarkers), true);
      if (hits.length) {
        let obj = hits[0].object;
        let kind = null, type = null, evKind = null;
        while (obj) {
          if (obj.userData.type) { kind = 'building'; type = obj.userData.type; break; }
          if (obj.userData.isCharacter) { kind = 'character'; break; }
          if (obj.userData.isEvent) { kind = 'event'; evKind = obj.userData.kind; break; }
          obj = obj.parent;
        }
        if (kind === 'character') {
          burst(character.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
          if (opts.onHarvestClick) opts.onHarvestClick(e.clientX, e.clientY);
        } else if (kind === 'building') {
          burst(obj.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
          if (opts.onBuildingClick) opts.onBuildingClick(type, e.clientX, e.clientY);
        } else if (kind === 'event') {
          burst(obj.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
          removeEvent(obj);
          if (opts.onEventClick) opts.onEventClick(evKind, e.clientX, e.clientY);
        }
      }
    }
  });

  // right-click (no drag) cancels placement
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2 && !dragged && placementType) cancelPlacement();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && placementType) cancelPlacement();
  });

  // zoom
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    orbit.radius = clamp(orbit.radius + e.deltaY * 0.02, 16, 160);
    placeCamera();
  }, { passive: false });

  // --- resize ------------------------------------------------------------------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --- day / night cycle --------------------------------------------------------
  // timeOfDay in [0,1): 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset.
  // game.js owns the clock and calls this each frame; it repaints sky, sun, stars,
  // lights and ocean. This is the foundation the survival mechanics will hang off.
  const sstep = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const SKY_TOP = [[0.09,0.12,0.22],[0.32,0.26,0.42],[0.20,0.42,0.78]]; // night, twilight, day
  const SKY_MID = [[0.12,0.15,0.28],[0.52,0.42,0.48],[0.45,0.62,0.86]];
  const SKY_HOR = [[0.16,0.18,0.32],[1.00,0.56,0.36],[0.98,0.78,0.58]];
  const SUN_COL = [[0.62,0.68,0.92],[1.00,0.62,0.45],[1.00,0.93,0.80]];
  const _sd = new THREE.Vector3();
  function blend3(pal, wN, wT, wD) {
    return [wN*pal[0][0] + wT*pal[1][0] + wD*pal[2][0],
            wN*pal[0][1] + wT*pal[1][1] + wD*pal[2][1],
            wN*pal[0][2] + wT*pal[1][2] + wD*pal[2][2]];
  }
  function setTimeOfDay(t) {
    const sunElev = -Math.cos(t * Math.PI * 2);            // -1 midnight .. +1 noon
    const wN = 1 - sstep(-0.2, 0.15, sunElev);
    const wD = sstep(0.15, 0.55, sunElev);
    const wT = Math.max(0, 1 - wN - wD);
    const daylight = wD + wT * 0.6 + wN * 0.25; // small floor so night isn't pitch black
    // sky gradient, sun, stars
    const top = blend3(SKY_TOP, wN, wT, wD), mid = blend3(SKY_MID, wN, wT, wD), hor = blend3(SKY_HOR, wN, wT, wD);
    skyMat.uniforms.uTop.value.set(top[0], top[1], top[2]);
    skyMat.uniforms.uMid.value.set(mid[0], mid[1], mid[2]);
    skyMat.uniforms.uHor.value.set(hor[0], hor[1], hor[2]);
    _sd.set(-0.55, sunElev * 0.75 + 0.10, -0.80).normalize();
    const sunCol = blend3(SUN_COL, wN, wT, wD);
    skyMat.uniforms.uSunDir.value.copy(_sd);
    skyMat.uniforms.uSunColor.value.set(sunCol[0], sunCol[1], sunCol[2]);
    skyMat.uniforms.uSunIntensity.value = sstep(-0.15, 0.10, sunElev);
    skyMat.uniforms.uStarIntensity.value = wN;
    skyMat.uniforms.uDaylight.value = daylight;
    // ocean
    waterMat.uniforms.uDaylight.value = daylight;
    // lights — bright warm day, orange dawn/dusk, dim cool night
    sun.intensity = wN * 0.55 + wT * 1.3 + wD * 2.2;
    sun.color.setRGB(sunCol[0], sunCol[1], sunCol[2]);
    const hc = blend3(SKY_MID, wN, wT, wD);
    hemi.intensity = wN * 0.50 + wT * 0.55 + wD * 0.85;
    hemi.color.setRGB(hc[0], hc[1], hc[2]);
    fill.intensity = 0.28 + wD * 0.35;
  }

  // --- frame -------------------------------------------------------------------
  let t = 0;
  function render(dt) {
    t += dt;
    waterMat.uniforms.uTime.value = t;
    skyMat.uniforms.uTime.value = t;

    // character movement + camera follow
    updateCharacter(dt);

    // workers bob gently as they work at their building
    for (const w of workerFigures) {
      const s = Math.sin(t * 2.5 + w.mesh.userData.phase);
      w.mesh.position.y = Math.abs(s) * 0.12;
    }

    // NPC boats sail the ocean around the island; birds circle above it (flapping)
    for (const b of boats) {
      const u = b.userData;
      u.angle += u.speed * dt;
      const r = islandRadius + u.offset, a = u.angle;
      b.position.set(Math.cos(a) * r, -1.0 + Math.sin(t * 1.3 + u.bobPhase) * 0.15, Math.sin(a) * r);
      b.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));   // face the direction of travel
    }
    for (const bird of birds) {
      const u = bird.userData;
      u.angle += u.speed * dt;
      const a = u.angle;
      const r = Math.max(4, islandRadius * u.orbitFrac);   // birds circle over the (growing) island
      bird.position.set(Math.cos(a) * r, u.altitude + Math.sin(t * 0.8 + u.flapPhase) * 0.5, Math.sin(a) * r);
      bird.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      const flap = Math.sin(t * u.flapSpeed + u.flapPhase) * 0.5;
      u.wings[0].rotation.z = flap;
      u.wings[1].rotation.z = -flap;
    }

    // raiders loot the island, then sail away on their own when their life runs out
    for (let i = eventMarkers.length - 1; i >= 0; i--) {
      const m = eventMarkers[i];
      if (m.userData.kind === 'raider') {
        m.userData.life -= dt;
        if (m.userData.life <= 0) removeEvent(m);
      }
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.userData.life -= dt;
      if (p.userData.life <= 0) { scene.remove(p); particles.splice(i, 1); continue; }
      p.position.addScaledVector(p.userData.vel, dt);
      p.userData.vel.y -= dt * 4;
      p.material.opacity = Math.max(0, p.userData.life);
    }

    // pop-in animation for new props
    for (let i = popping.length - 1; i >= 0; i--) {
      const it = popping[i];
      it.t += dt * 2.2;
      const k = Math.min(1, it.t);
      it.obj.scale.setScalar(1 - Math.pow(1 - k, 3));
      if (k >= 1) popping.splice(i, 1);
    }

    updateWeather(dt);   // rain falls, tsunami swells, volcano burns down

    renderer.render(scene, camera);
  }

  return {
    render,
    addBuilding, addBuildingAt,
    startPlacement, cancelPlacement, confirmPlacement,
    growIsland, bloomFlowers, addGrove,
    syncWorkers,
    setTimeOfDay,
    spawnEvent, eventCount, raiderCount, clearRaiders,
    setDefenseCounts,
    startWeather, stopWeather, markRivalCaptured,
    setTouchMove, jump: () => triggerJump(),
    getIslandRadius: () => islandRadius,
  };
}