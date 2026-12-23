import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* Le film KSP. Tout dépend du défilement : on peut avancer, revenir, sauter.
   1 lettres en briques  2 l'immeuble monte  3 la façade est lavée  4 la livraison part  5 la route et ses panneaux  6 « On y va ? » en briques */

/**
 * Moteur de l'animation : aucune dépendance à React ni au reste du site.
 *
 * @param {HTMLElement} root  élément `.film` ; ses repères sont les attributs `data-film`
 * @param {{ font?: string, onChapter?: (index: number) => void }} [options]
 *   font : famille de la police large (textures des mots géants) ; onChapter : 0 gérer, 1 nettoyer, 2 livrer, -1 ailleurs
 */
export async function mountFilm(root, { font = 'Archivo Variable, Arial', onChapter } = {}) {
  const $ = (name) => root.querySelector(`[data-film="${name}"]`),
    film = root,
    stage = $('stage');
  const abort = new AbortController(),
    { signal } = abort,
    observers = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) root.classList.add('calm');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    canvas.remove();
    throw error;
  }
  await Promise.race([
    document.fonts.load(`900 80px ${font}`),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});

  const small = innerWidth < 820 || (navigator.hardwareConcurrency || 8) < 4;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    lin = (x, a, b) => clamp((x - a) / (b - a)),
    ease = (x) => x * x * (3 - 2 * x),
    out3 = (x) => 1 - (1 - x) ** 3,
    mix = (a, b, t) => a + (b - a) * t;
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe9e4e0, 22, 118);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  /* ---------- Matières dessinées ---------- */
  function tex(w, h, draw, rep, data) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (!data) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    if (rep) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...rep);
    }
    return t;
  }
  const grain = (g, w, h, a, n = 9000, sz = 2) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '40,30,20'},${hash(i + 5) * a})`;
      g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 1 + hash(i + 3) * sz, 1 + hash(i + 4) * sz);
    }
  };
  const blotch = (g, w, h, col, a, n) => {
    for (let i = 0; i < n; i++) {
      const x = hash(i + 70) * w,
        y = hash(i + 71) * h,
        r = 30 + hash(i + 72) * w * 0.22,
        q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${col},${a * hash(i + 73)})`);
      q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  const slabs = tex(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = '#D9D2C8';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          g.fillStyle = `rgba(${hash(i * 7 + j) > 0.5 ? '255,250,240' : '120,105,90'},${0.05 + hash(i + j * 9) * 0.12})`;
          g.fillRect(i * 256, j * 256, 256, 256);
        }
      blotch(g, w, h, '110,95,80', 0.16, 60);
      grain(g, w, h, 0.16, 16000);
      g.strokeStyle = 'rgba(80,68,56,.55)';
      g.lineWidth = 4;
      for (let i = 0; i <= 4; i++) {
        g.strokeRect(i * 256, -9, 0, h + 20);
        g.strokeRect(-9, i * 256, w + 20, 0);
      }
    },
    [26, 26],
  );
  const asphalt = tex(
    1024,
    512,
    (g, w, h) => {
      g.fillStyle = '#4A4E57';
      g.fillRect(0, 0, w, h);
      blotch(g, w, h, '25,28,34', 0.3, 40);
      grain(g, w, h, 0.3, 26000, 1.6);
      g.fillStyle = '#EDEAE2';
      g.fillRect(120, 246, 420, 15);
      g.fillRect(0, 22, w, 8);
      g.fillRect(0, h - 30, w, 8);
      grain(g, w, h, 0.1, 4000);
    },
    [22, 1],
  );
  const room = (seed) => (g, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = (i * w) / n,
          y = (j * h) / n,
          W = w / n,
          H = h / n,
          k = hash(seed + i * 5 + j * 13),
          q = g.createLinearGradient(0, y, 0, y + H);
        q.addColorStop(0, k > 0.25 ? '#FFD38A' : '#7E8FA8');
        q.addColorStop(1, k > 0.25 ? '#E08E3C' : '#46566F');
        g.fillStyle = q;
        g.fillRect(x, y, W, H);
        g.fillStyle = 'rgba(70,40,20,.5)';
        g.fillRect(x + W * 0.1, y + H * 0.68, W * (0.25 + k * 0.3), H * 0.32);
        g.fillRect(x + W * 0.66, y + H * (0.4 + k * 0.2), W * 0.16, H * 0.6);
        g.fillStyle = 'rgba(255,250,235,.72)';
        if (k > 0.45) g.fillRect(x, y, W * 0.2, H);
        if (k < 0.7) g.fillRect(x + W * 0.82, y, W * 0.18, H);
        g.fillStyle = '#FFF6DC';
        g.beginPath();
        g.arc(x + W * 0.5, y + H * 0.2, W * 0.045, 0, 7);
        g.fill();
      }
  };
  const rooms = tex(1024, 1024, room(3));
  const cityT = tex(256, 512, (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 4; i++) {
        const k = hash(i * 3 + j * 17);
        g.fillStyle = k > 0.8 ? '#F3DDB8' : k > 0.35 ? '#A9B7C8' : '#B9C4D1';
        g.fillRect(i * 64 + 14, j * 64 + 16, 36, 32);
        g.fillStyle = 'rgba(60,50,40,.25)';
        g.fillRect(i * 64 + 8, j * 64 + 49, 48, 4);
      }
  });
  const brickB = tex(256, 128, (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    blotch(g, w, h, '90,45,30', 0.5, 26);
    grain(g, w, h, 0.5, 2600, 3);
  });

  /* ---------- Ciel, lumière, sol, ville ---------- */
  const skyU = { t: { value: 0 }, time: { value: 0 } };
  const skyM = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,time;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 zen=mix(vec3(.07,.38,.86),vec3(.10,.34,.80),t),mid=mix(vec3(.42,.71,.98),vec3(.86,.67,.72),t),hor=mix(vec3(.93,.94,.94),vec3(1.,.76,.50),t);vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,zen,smoothstep(.12,.72,y));
  vec3 s=normalize(vec3(-.62,.34,.5));vec3 s2=normalize(vec3(-.75,.13,-.62));float g=max(dot(v,s2),0.);c+=vec3(1.,.72,.42)*(pow(g,9.)*.35+pow(g,220.)*1.2);
  vec2 q=v.xz/(v.y+.16)*1.15+vec2(time*.012+t*.7,t*.25);float k=fbm(q+fbm(q*1.6)*.7);float m=smoothstep(.52,.78,k)*smoothstep(.02,.2,y);float l=smoothstep(.45,.95,fbm(q+vec2(-.14,.1)));vec3 cl=mix(vec3(1.),mix(vec3(.72,.78,.88),vec3(.80,.55,.60),t),l);cl=mix(cl,cl*vec3(1.05,.88,.78),t);c=mix(c,cl,m*.92);gl_FragColor=vec4(pow(clamp(c,0.,1.6),vec3(2.2)),1.);
  #include <colorspace_fragment>
  }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), skyM);
  sky.renderOrder = -10;
  scene.add(sky);
  {
    const s = new THREE.Scene(),
      dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), skyM.clone());
    dome.material.uniforms = { t: { value: 0.45 }, time: { value: 3 } };
    dome.material.toneMapped = false;
    const gr = new THREE.Mesh(
      new THREE.CircleGeometry(49, 40),
      new THREE.MeshBasicMaterial({ color: 0xb9ab98 }),
    );
    gr.rotation.x = -Math.PI / 2;
    gr.position.y = -1.5;
    s.add(dome, gr);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0.02, 0.1, 100).texture;
    scene.environmentIntensity = 0.78;
  }
  const sun = new THREE.DirectionalLight(0xffe2bc, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -9, near: 1, far: 48 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.layers.enable(1);
  scene.add(sun, sun.target);
  const world = new THREE.Group(),
    mesh = (geo, mat, x = 0, y = 0, z = 0, p = world, cast = true) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = cast;
      o.receiveShadow = true;
      p.add(o);
      return o;
    },
    std = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  scene.add(world);
  const RZ = 6.6; // axe de la rue
  const plaza = mesh(
    new THREE.PlaneGeometry(320, 320),
    std(0xffffff, 0.82, { map: slabs }),
    0,
    0,
    0,
    world,
    false,
  );
  plaza.rotation.x = -Math.PI / 2;
  const street = mesh(
    new THREE.PlaneGeometry(260, 3.9),
    std(0xffffff, 0.9, { map: asphalt }),
    0,
    0.012,
    RZ,
    world,
    false,
  );
  street.rotation.x = -Math.PI / 2;
  for (const z of [RZ - 2.05, RZ + 2.05])
    mesh(new THREE.BoxGeometry(260, 0.09, 0.16), std(0xe8e1d6, 0.8), 0, 0.045, z);
  {
    const n = small ? 190 : 420,
      g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    const c = new THREE.InstancedMesh(g, std(0xffffff, 0.8, { map: cityT }), n),
      o = new THREE.Object3D(),
      col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (hash(i) - 0.5) * 4.1 - Math.PI / 2,
        d = 38 + hash(i + 2) ** 1.2 * 84,
        far = d / 122;
      o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      const w = 3 + hash(i + 3) * 4.5;
      o.scale.set(w, 2 + hash(i + 4) ** 2.4 * (4 + far * 12), 3 + hash(i + 5) * 4);
      o.rotation.y = Math.round(hash(i + 6) * 3) * 0.12;
      o.updateMatrix();
      c.setMatrixAt(i, o.matrix);
      c.setColorAt(
        i,
        col.set(['#F4EDE2', '#E9D7C0', '#DDE3EA', '#F1E2CF', '#E3C6A8'][Math.floor(hash(i + 8) * 5)]),
      );
    }
    world.add(c);
  }
  /* Palmiers : palmes découpées dans une texture, courbées par leur poids */
  const palmT = tex(512, 128, (g) => {
    g.lineCap = 'round';
    for (let i = 0; i < 92; i++) {
      const x = 14 + i * 5.2,
        l = Math.sin(Math.min(1, (i + 6) / 60) * Math.PI * 0.5) * (1 - Math.max(0, i - 55) / 48) * 58;
      for (const s of [-1, 1]) {
        g.strokeStyle = `hsl(${104 + hash(i) * 26},${38 + hash(i + 2) * 22}%,${20 + hash(i + 3) * 17}%)`;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(x, 64);
        g.quadraticCurveTo(x + 14, 64 + s * l * 0.5, x + 27, 64 + s * l);
        g.stroke();
      }
    }
    g.strokeStyle = '#7C8A45';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(496, 64);
    g.stroke();
  });
  const palmM = std(0xffffff, 0.62, { map: palmT, side: THREE.DoubleSide, alphaTest: 0.35 }),
    trunkM = std(0x8d7358, 0.95),
    fronds = [];
  for (let i = 0; i < 17; i++) {
    const g = new THREE.PlaneGeometry(2.3, 0.74, 9, 2);
    g.rotateX(-Math.PI / 2);
    g.translate(1.15, 0, 0);
    const p = g.attributes.position,
      up = 0.75 - (i % 3) * 0.5,
      dr = 0.3 + hash(i) * 0.14;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        z = p.getZ(j);
      p.setY(j, x * up * 0.62 - x * x * dr - Math.abs(z) * 0.42);
      p.setX(j, x * (1 - 0.06 * x));
    }
    g.rotateY(i * 2.4);
    g.computeVertexNormals();
    fronds.push(g);
  }
  const crown = mergeGeometries(fronds);
  const palm = (x, z, h, s = 1) => {
    const p = new THREE.Group(),
      lean = (hash(x * 3 + z) - 0.5) * 0.8,
      cv = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(),
        new THREE.Vector3(lean * 0.2, h * 0.5, 0),
        new THREE.Vector3(lean, h, 0),
      );
    mesh(new THREE.TubeGeometry(cv, 12, 0.1, 9), trunkM, 0, 0, 0, p);
    const c = mesh(crown, palmM, lean, h, 0, p);
    c.rotation.y = x * 7;
    p.position.set(x, 0, z);
    p.scale.setScalar(s);
    world.add(p);
  };
  for (const a of [
    [-8.4, -1.6, 3.5],
    [-10.6, -4.4, 4.6],
    [7.2, -1.2, 4.3],
    [9.4, 1.6, 3.4],
    [13.5, -2.6, 4.8],
    [-13, -1.4, 4.1],
    [-17, -4, 4.6],
    [18, 0.6, 4],
    [24, -3, 4.4],
    [-22, 0.4, 3.9],
  ])
    palm(...a);

  /* ---------- L'immeuble, étage par étage, avec une couche de poussière lavable ---------- */
  const dirt = { amt: { value: 0 }, wy: { value: 9 } };
  const dusty = (m, k) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uAmt = dirt.amt;
      s.uniforms.uWy = dirt.wy;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace(
          '#include <project_vertex>',
          'vW=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vW;uniform float uAmt,uWy;float dh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float dn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\nfloat dd=dn(vW*vec3(2.6,.7,2.6))*.55+dn(vW*7.)*.3+dn(vW*21.)*.15;float dk=uAmt*step(vW.y,uWy+dn(vW*3.)*.12)*smoothstep(.12,.62,dd+${k});diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.31,.21)*(.65+dd*.7),dk*.86);diffuseColor.a=mix(diffuseColor.a,1.,dk*.9);roughnessFactor=mix(roughnessFactor,.96,dk);`,
        );
    };
    m.customProgramCacheKey = () => 'd' + k;
    return m;
  };
  const plaster = dusty(std(0xf6f3ec, 0.72), 0.2),
    conc = dusty(std(0xd8d3ca, 0.7), 0.2),
    metal = dusty(std(0x24324a, 0.35, { metalness: 0.7 }), 0.1),
    blueM = dusty(std(0x1746b0, 0.45), 0.15),
    greenM = dusty(std(0x007a4a, 0.5), 0.15),
    glass = dusty(
      new THREE.MeshStandardMaterial({
        color: 0x9fc2e6,
        roughness: 0.04,
        metalness: 0.92,
        transparent: true,
        opacity: 0.3,
        envMapIntensity: 1.5,
      }),
      0.28,
    ),
    inside = new THREE.MeshBasicMaterial({ map: rooms, toneMapped: false }),
    rail = dusty(
      new THREE.MeshStandardMaterial({
        color: 0xbfe0ea,
        roughness: 0.06,
        metalness: 0.5,
        transparent: true,
        opacity: 0.34,
      }),
      0.2,
    );
  const BW = 5,
    BD = 3.2,
    FH = 1.02,
    NF = 6,
    floors = [],
    tower = new THREE.Group();
  tower.position.set(0, 0.06, -0.6);
  scene.add(tower);
  const box = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return g;
  };
  for (let f = 0; f < NF; f++) {
    const G = new THREE.Group(),
      con = [],
      pla = [],
      met = [],
      gla = [],
      ral = [],
      ins = [],
      gre = [],
      bays = 4,
      bw = BW / bays,
      fz = BD / 2;
    con.push(box(BW + 0.5, 0.11, BD + 1.05, 0, 0.055, 0.28));
    pla.push(
      box(BW, FH - 0.11, 0.16, 0, FH / 2 + 0.05, -fz + 0.08),
      box(0.16, FH - 0.11, BD, BW / 2 - 0.08, FH / 2 + 0.05, 0),
    );
    for (let b = 0; b <= bays; b++)
      pla.push(
        box(
          b % bays ? 0.2 : 0.26,
          FH - 0.11,
          0.24,
          -BW / 2 + b * bw + (b === 0 ? 0.13 : b === bays ? -0.13 : 0),
          FH / 2 + 0.05,
          fz - 0.12,
        ),
      );
    for (let b = 0; b < bays; b++) {
      const x = -BW / 2 + (b + 0.5) * bw,
        w = bw - 0.2,
        u = new THREE.PlaneGeometry(w, FH - 0.13);
      u.translate(x, FH / 2 + 0.05, fz - 0.42);
      const q = u.attributes.uv,
        ox = Math.floor(hash(f * 9 + b) * 4) / 4,
        oy = Math.floor(hash(f * 5 + b * 3) * 4) / 4;
      for (let i = 0; i < 4; i++) q.setXY(i, ox + q.getX(i) * 0.25, oy + q.getY(i) * 0.25);
      ins.push(u);
      gla.push(box(w, FH - 0.15, 0.02, x, FH / 2 + 0.05, fz - 0.16));
      met.push(
        box(0.035, FH - 0.12, 0.05, x, FH / 2 + 0.05, fz - 0.14),
        box(w, 0.035, 0.05, x, FH - 0.05, fz - 0.14),
      );
    }
    for (let s = 0; s < 3; s++) {
      const z = -BD / 2 + ((s + 0.5) * BD) / 3,
        u = new THREE.PlaneGeometry(BD / 3 - 0.3, FH - 0.3);
      u.rotateY(-Math.PI / 2);
      u.translate(-BW / 2 + 0.3, FH / 2 + 0.05, z);
      const q = u.attributes.uv;
      for (let i = 0; i < 4; i++) q.setXY(i, 0.25 * s + q.getX(i) * 0.25, 0.5 + q.getY(i) * 0.25);
      ins.push(u);
      gla.push(box(0.02, FH - 0.3, BD / 3 - 0.3, -BW / 2 + 0.07, FH / 2 + 0.05, z));
      pla.push(box(0.16, FH - 0.11, 0.3, -BW / 2 + 0.08, FH / 2 + 0.05, z - BD / 6 + 0.02));
    }
    pla.push(
      box(0.16, FH - 0.11, 0.16, -BW / 2 + 0.08, FH / 2 + 0.05, BD / 2 - 0.08),
      box(0.16, 0.13, BD, -BW / 2 + 0.08, 0.17, 0),
      box(0.16, 0.13, BD, -BW / 2 + 0.08, FH - 0.06, 0),
    );
    if (f) {
      ral.push(
        box(BW + 0.3, 0.34, 0.02, 0, 0.3, fz + 0.74),
        box(0.02, 0.34, 0.7, -BW / 2 - 0.16, 0.3, fz + 0.4),
      );
      met.push(
        box(BW + 0.36, 0.03, 0.05, 0, 0.48, fz + 0.74),
        box(0.05, 0.03, 0.76, -BW / 2 - 0.16, 0.48, fz + 0.38),
      );
      for (let i = 0; i <= 6; i++) met.push(box(0.025, 0.38, 0.025, -BW / 2 + (i * BW) / 6, 0.29, fz + 0.72));
    }
    for (let i = 0; i < 13; i++)
      gre.push(box(0.05, FH - 0.11, 0.2, BW / 2 - 1.16 + i * 0.09, FH / 2 + 0.05, fz + (f ? 0.1 : 0.02)));
    const M = (l, m) => l.length && mesh(mergeGeometries(l), m, 0, 0, 0, G);
    M(con, conc);
    M(pla, plaster);
    M(met, metal);
    M(gre, greenM);
    const I = M(ins, inside);
    I.castShadow = I.receiveShadow = false;
    const a = M(gla, glass);
    a.castShadow = false;
    const r = M(ral, rail);
    if (r) r.castShadow = false;
    G.position.y = f * FH;
    tower.add(G);
    floors.push(G);
  }
  {
    const R = new THREE.Group();
    mesh(
      mergeGeometries([box(BW + 0.5, 0.16, BD + 1.05, 0, 0.08, 0.28), box(1.5, 0.75, 1.3, 1.2, 0.5, -0.5)]),
      plaster,
      0,
      0,
      0,
      R,
    );
    mesh(box(BW + 0.56, 0.07, BD + 1.11, 0, 0.19, 0.28), blueM, 0, 0, 0, R);
    const sp = std(0x17294f, 0.12, { metalness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const s = mesh(new THREE.BoxGeometry(0.62, 0.03, 1), sp, -2 + i * 0.7, 0.42, -0.3, R);
      s.rotation.x = 0.38;
    }
    R.position.y = NF * FH;
    tower.add(R);
    floors.push(R);
  }
  /* Grue */
  const crane = new THREE.Group(),
    yel = std(0xe9ae1e, 0.5);
  {
    const l = [];
    const bar = (a, b, t = 0.05) => {
        const d = new THREE.Vector3().subVectors(b, a),
          g = new THREE.BoxGeometry(t, d.length(), t);
        g.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
        );
        const m = a.clone().add(b).multiplyScalar(0.5);
        g.translate(m.x, m.y, m.z);
        l.push(g);
      },
      V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const [x, z] of [
      [-0.2, -0.2],
      [0.2, -0.2],
      [0.2, 0.2],
      [-0.2, 0.2],
    ])
      bar(V(x, 0, z), V(x, 9.4, z));
    for (let i = 0; i < 20; i++) {
      const y = i * 0.47,
        s = i % 2 ? 1 : -1;
      bar(V(-0.2 * s, y, 0.2), V(0.2 * s, y + 0.47, 0.2), 0.03);
      bar(V(0.2, y, -0.2 * s), V(0.2, y + 0.47, 0.2 * s), 0.03);
      bar(V(-0.2, y, 0.2 * s), V(-0.2, y + 0.47, -0.2 * s), 0.03);
    }
    mesh(mergeGeometries(l), yel, 0, 0, 0, crane);
    const jib = new THREE.Group();
    l.length = 0;
    bar(V(-2.6, 0, 0.17), V(7, 0, 0.17));
    bar(V(-2.6, 0, -0.17), V(7, 0, -0.17));
    bar(V(-2.6, 0.42, 0), V(6.8, 0.42, 0));
    for (let i = 0; i < 20; i++) {
      const x = -2.6 + i * 0.48;
      bar(V(x, 0, 0.17), V(x + 0.24, 0.42, 0), 0.03);
      bar(V(x + 0.24, 0.42, 0), V(x + 0.48, 0, -0.17), 0.03);
    }
    l.push(box(1, 0.6, 0.5, -2.3, -0.35, 0), box(0.5, 0.55, 0.5, 0.1, -0.32, 0.35));
    mesh(mergeGeometries(l), yel, 0, 0, 0, jib);
    const rope = mesh(new THREE.BoxGeometry(0.02, 1, 0.02), std(0x222222), 4.4, -1, 0, jib);
    jib.position.y = 9.5;
    crane.add(jib);
    crane.userData = { jib, rope };
    crane.position.set(5, 0, -3.6);
    scene.add(crane);
  }
  /* Nacelle de nettoyage et ses deux agents */
  const lift = new THREE.Group();
  {
    const al = std(0xd5dce4, 0.35, { metalness: 0.6 }),
      l = [box(4.1, 0.06, 0.6, 0, 0, 0)];
    for (const z of [-0.28, 0.28]) for (const y of [0.26, 0.5]) l.push(box(4.1, 0.035, 0.035, 0, y, z));
    for (let i = 0; i <= 6; i++)
      for (const z of [-0.28, 0.28]) l.push(box(0.035, 0.5, 0.035, -2.03 + i * 0.677, 0.25, z));
    mesh(mergeGeometries(l), al, 0, 0, 0, lift);
    for (const x of [-1.9, 1.9])
      mesh(new THREE.BoxGeometry(0.018, 12, 0.018), std(0x333333), x, 6, 0, lift, false);
    const suit = std(0x00784a, 0.75),
      skin = std(0x5a3825, 0.6),
      hat = std(0xf0b420, 0.4),
      navy = std(0x16294c, 0.8),
      cap = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 12);
    lift.userData.arms = [];
    for (const [x, a] of [
      [-1, 0],
      [0.95, 1.4],
    ]) {
      const w = new THREE.Group();
      mesh(cap(0.052, 0.24), navy, -0.06, 0.2, 0, w);
      mesh(cap(0.052, 0.24), navy, 0.06, 0.2, 0, w);
      mesh(cap(0.1, 0.22), suit, 0, 0.5, 0, w).scale.z = 0.75;
      mesh(new THREE.SphereGeometry(0.07, 18, 14), skin, 0, 0.75, 0, w);
      const h = mesh(new THREE.SphereGeometry(0.082, 18, 10, 0, 7, 0, 1.6), hat, 0, 0.765, 0, w);
      h.scale.set(1, 0.9, 1.12);
      const arm = new THREE.Group();
      arm.position.set(0.1, 0.62, 0);
      mesh(cap(0.034, 0.24), suit, 0, 0.05, -0.13, arm).rotation.x = -1.15;
      const p = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7), al, 0, 0.3, -0.28, arm);
      p.rotation.x = -0.35;
      mesh(new THREE.BoxGeometry(0.34, 0.05, 0.04), std(0x1746b0), 0, 0.63, -0.4, arm);
      w.add(arm);
      w.position.set(x, 0.03, 0.02);
      w.scale.setScalar(1.12);
      w.rotation.y = a * 0.1;
      lift.add(w);
      lift.userData.arms.push(arm);
    }
  }
  lift.position.set(-0.2, 0, 2.35);
  scene.add(lift);
  const dropT = tex(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,255,255,1)');
    q.addColorStop(0.35, 'rgba(235,247,255,.7)');
    q.addColorStop(1, 'rgba(220,240,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const ND = small ? 260 : 720,
    dropG = new THREE.BufferGeometry();
  dropG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ND * 3), 3));
  const drops = new THREE.Points(
    dropG,
    new THREE.PointsMaterial({ map: dropT, size: 0.13, transparent: true, depthWrite: false, opacity: 0.85 }),
  );
  drops.frustumCulled = false;
  scene.add(drops);

  /* ---------- Grands mots dans le ciel, derrière l'immeuble ---------- */
  const word = (s, y, z, w, col = '#fff') => {
    const t = tex(2048, 512, (g) => {
      g.fillStyle = col;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      try {
        g.fontStretch = 'extra-expanded';
      } catch {}
      g.font = `900 100px ${font}`;
      const k = 1960 / g.measureText(s).width;
      g.font = `900 ${Math.min(470, 100 * k)}px ${font}`;
      g.fillText(s, 1024, 275);
    });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w / 4),
      new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.position.set(0, y, z);
    m.renderOrder = -5;
    scene.add(m);
    return m;
  };
  const W1 = word('GÉRER', 7.4, -9, 24),
    W2 = word('NETTOYER', 6.4, -7, 27, '#007A4A'),
    W3 = word('LIVRER', 6.2, -9, 25);

  /* ---------- Briques de terre rouge ---------- */
  const bw = small ? 0.3 : 0.235,
    bh = bw * 0.42,
    bd = bw * 0.5,
    B = [bw, bh, bd];
  const brickGeo = new RoundedBoxGeometry(bw * 0.965, bh * 0.93, bd * 0.96, 1, bh * 0.1);
  function wall(draw, w, ph, width, depth, sc = 1) {
    const bw = B[0] * sc,
      bh = B[1] * sc,
      bd = B[2] * sc;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = ph;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = g.strokeStyle = '#000';
    draw(g);
    const px = g.getImageData(0, 0, w, ph).data,
      s = width / w,
      on = (x, y) => {
        const X = Math.round(x / s),
          Y = Math.round(ph - y / s);
        return X >= 0 && X < w && Y >= 0 && Y < ph && px[(Y * w + X) * 4 + 3] > 120;
      },
      out = [],
      ny = Math.ceil((ph * s) / bh);
    for (let j = 0; j < ny; j++) {
      const y = (j + 0.5) * bh,
        off = j % 2 ? bw / 2 : 0;
      for (let i = -1; i < width / bw + 1; i++) {
        let x = i * bw + off + bw / 2,
          sx = 1;
        const L = on(x - bw * 0.27, y),
          Rr = on(x + bw * 0.27, y);
        if (!L && !Rr) continue;
        if (L !== Rr) {
          sx = 0.5;
          x += (L ? -1 : 1) * bw * 0.25;
        }
        const edge = sx < 1 || !on(x - bw, y) || !on(x + bw, y) || !on(x, y + bh) || !on(x, y - bh);
        for (let k = 0; k < depth; k++)
          if (edge || k === 0 || k === depth - 1)
            out.push([x - width / 2, y, (k - (depth - 1) / 2) * bd, sx]);
      }
    }
    return out;
  }
  const K = 'M273 215H335V325L430 215H491L396 340L495 468H420L335 357V468H273Z',
    P =
      'M742 215H845C905 215 940 252 940 296.5C940 341 905 378 845 378H806V468H742ZM806 265H842C865 265 878 279 878 296.5C878 314 865 328 842 328H806Z',
    S =
      'M680 291C680 263.4 650 241 613 241C576 241 546 263.4 546 291C546 324 580 333 613 341C646 349 680 358 680 391C680 418.6 650 441 613 441C576 441 546 418.6 546 391';
  const ksp = (g) => {
    g.fill(new Path2D(K));
    g.fill(new Path2D(P), 'evenodd');
    g.lineWidth = 58;
    g.stroke(new Path2D(S));
  };
  const VX = -1.4;
  const L0 = wall(
    (g) => {
      g.translate(-268, -215);
      ksp(g);
    },
    676,
    255,
    9.2,
    small ? 6 : 8,
  ).map(([x, y, z, s]) => [x, y, z + 1.2, s]);
  const L1 = [];
  {
    const n = L0.length;
    for (let i = 0; i < n; i++) {
      const f = Math.floor(hash(i + 50) * NF),
        side = hash(i + 51) > 0.3;
      L1.push(
        side
          ? [(hash(i + 52) - 0.5) * BW, f * FH + hash(i + 53) * FH, BD / 2 - 0.7, 1]
          : [-BW / 2, f * FH + hash(i + 53) * FH, (hash(i + 52) - 0.5) * BD - 0.6, 1],
      );
    }
  }
  let L2 = [];
  const NB = Math.max(L0.length, 200),
    bricks = new THREE.InstancedMesh(brickGeo, std(0xffffff, 0.86, { map: brickB }), NB);
  bricks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bricks.castShadow = bricks.receiveShadow = true;
  bricks.frustumCulled = false;
  bricks.layers.enable(1);
  scene.add(bricks);
  {
    const c = new THREE.Color();
    for (let i = 0; i < NB; i++) {
      c.setHSL(0.033 + hash(i + 2) * 0.02, 0.5 + hash(i + 4) * 0.18, 0.33 + hash(i + 6) * 0.17);
      bricks.setColorAt(i, c);
    }
  }
  L0.sort((a, b) => a[1] + hash(a[0] * 9) * 0.5 - b[1] - hash(b[0] * 9) * 0.5);
  L1.sort((a, b) => a[1] - b[1]);
  const BM = bricks.instanceMatrix.array;
  function put(i, x, y, z, rx, ry, rz, s, sx) {
    const m = i * 16,
      a = Math.cos(rx),
      b = Math.sin(rx),
      c = Math.cos(ry),
      d = Math.sin(ry),
      e = Math.cos(rz),
      f = Math.sin(rz),
      q = s * sx;
    BM[m] = c * e * q;
    BM[m + 1] = (a * f + b * e * d) * q;
    BM[m + 2] = (b * f - a * e * d) * q;
    BM[m + 4] = -c * f * s;
    BM[m + 5] = (a * e - b * f * d) * s;
    BM[m + 6] = (b * e + a * f * d) * s;
    BM[m + 8] = d * s;
    BM[m + 9] = -b * c * s;
    BM[m + 10] = a * c * s;
    BM[m + 12] = x;
    BM[m + 13] = y;
    BM[m + 14] = z;
    BM[m + 15] = 1;
  }
  function bricksAt(p, intro) {
    const fall = lin(p, T.fall[0], T.fall[1]),
      fly = lin(p, T.fly[0], T.fly[1]),
      sign = lin(p, ...T.sign),
      push = ptr.on;
    for (let i = 0; i < NB; i++) {
      const r1 = hash(i + 0.1),
        r2 = hash(i + 1.7),
        r3 = hash(i + 4.3);
      if (sign > 0) {
        const b = L2[i];
        if (!b) {
          put(i, 0, -9, 0, 0, 0, 0, 0, 1);
          continue;
        }
        const q = clamp(sign * 1.7 - ((b[0] - L2.x0) / L2.w) * 0.45 - b[1] * 0.12 - r1 * 0.12),
          e = out3(q),
          w = Math.sin(Math.PI * q);
        put(
          i,
          mix(VX - 2.6 - r2, b[0], e),
          mix(1.5, b[1], e) + w * (1.2 + r3 * 1.6),
          b[2] + w * (r2 - 0.5) * 1.6,
          w * (r1 - 0.5) * 9,
          w * (r2 - 0.5) * 9,
          w * (r3 - 0.5) * 9,
          q > 0.01 ? L2.sc : 0,
          b[3],
        );
        continue;
      }
      const b = L0[i],
        g = L1[i];
      if (!b) {
        put(i, 0, -9, 0, 0, 0, 0, 0, 1);
        continue;
      }
      let x = b[0],
        y = b[1],
        z = b[2],
        rx = 0,
        ry = 0,
        rz = 0,
        s = 1;
      if (intro < 1) {
        const q = clamp(intro * 1.6 - (b[1] / 3.6) * 0.45 - r1 * 0.15),
          e = 1 - out3(q);
        y += e * (5 + r2 * 4);
        x += e * (r3 - 0.5) * 3;
        z += e * (r1 - 0.5) * 3;
        rx = e * r1 * 5;
        rz = e * (r2 - 0.5) * 6;
        s = clamp(q * 6);
      }
      if (fall > 0) {
        const t = Math.max(0, fall * 1.75 - ((4.8 - b[0]) / 9.6) * 0.62 - (3.5 - b[1]) * 0.045) * 1.5;
        if (t > 0) {
          const vx = (r1 - 0.62) * 2.7,
            vz = (r2 - 0.28) * 3.4,
            vy = 1 + r3 * 1.5,
            yf = bh * 0.5 + r3 * r1 * 0.62 * Math.exp(-((x + vx * 0.7) ** 2) * 0.02),
            g0 = 7;
          let ty = y + vy * t - (g0 * t * t) / 2,
            land = (vy + Math.sqrt(vy * vy + 2 * g0 * Math.max(0, y - yf))) / g0;
          const u = Math.min(t, land);
          x += vx * u;
          z += vz * u;
          y = t < land ? ty : yf;
          const k = Math.min(1, t / land);
          rx = (r1 - 0.5) * 7 * k;
          ry = (r2 - 0.5) * 7 * k;
          rz = (r3 - 0.5) * 6 * k;
          if (t >= land) {
            rx = Math.round(rx / Math.PI) * Math.PI + (r2 - 0.5) * 0.7;
            rz = Math.round(rz / Math.PI) * Math.PI + (r1 - 0.5) * 0.7;
          }
        }
      }
      if (fly > 0) {
        const d = (g[1] / 6.4) * 0.62 + r1 * 0.13,
          q = clamp((fly - d) * 4),
          e = ease(q),
          w = Math.sin(Math.PI * q),
          th = r2 * 6.3 + q * 5;
        x = mix(x, g[0], e) + Math.cos(th) * w * (1.3 + r3 * 1.6);
        y = mix(y, g[1], e) + w * 1.1;
        z = mix(z, g[2], e) + Math.sin(th) * w * (1.3 + r3);
        rx += q * (r1 - 0.5) * 12;
        ry += q * (r3 - 0.5) * 12;
        s = 1 - lin(q, 0.82, 1);
      }
      if (push > 0.01) {
        const dx = x - hit.x,
          dy = y - hit.y,
          dd = dx * dx + dy * dy,
          f = Math.exp(-dd * 1.5) * push;
        if (f > 0.015) {
          const l = Math.sqrt(dd) + 0.15;
          x += (dx / l) * f * 0.45;
          y += (dy / l) * f * 0.45;
          z += f * (0.5 + r1 * 0.9);
          rx += f * (r2 - 0.5) * 3;
          ry += f * (r3 - 0.5) * 3;
        }
      }
      put(i, x, Math.max(y, bh * 0.45), z, rx, ry, rz, s, b[3]);
    }
    bricks.instanceMatrix.needsUpdate = true;
  }
  const dustG = new THREE.BufferGeometry(),
    NP = small ? 40 : 90;
  dustG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const puffT = tex(128, 128, (g) => {
      const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, 'rgba(226,190,160,.5)');
      q.addColorStop(1, 'rgba(226,190,160,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
    }),
    puffM = new THREE.PointsMaterial({
      map: puffT,
      size: 3.4,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }),
    puff = new THREE.Points(dustG, puffM);
  puff.frustumCulled = false;
  scene.add(puff);

  /* ---------- Le véhicule ---------- */
  const van = new THREE.Group(),
    paint = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      envMapIntensity: 1.35,
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    }),
    paintB = new THREE.MeshPhysicalMaterial({
      color: 0x1746b0,
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    }),
    dark = std(0x1c2230, 0.6),
    tyre = std(0x16181d, 0.88),
    rim = std(0xc9d0da, 0.22, { metalness: 0.9 }),
    vglass = new THREE.MeshStandardMaterial({
      color: 0x1a2a40,
      roughness: 0.04,
      metalness: 0.85,
      envMapIntensity: 1.5,
    }),
    va = (g, m, x, y, z, p = van) => mesh(g, m, x, y, z, p);
  va(new RoundedBoxGeometry(3.7, 1.95, 1.72, 4, 0.07), paint, -0.95, 1.68, 0);
  va(new RoundedBoxGeometry(3.72, 0.3, 1.74, 3, 0.05), paintB, -0.95, 0.86, 0);
  for (const x of [-2.78, 0.88])
    for (const z of [-0.86, 0.86]) va(new RoundedBoxGeometry(0.09, 1.96, 0.06, 2, 0.02), rim, x, 1.68, z);
  va(new THREE.BoxGeometry(0.03, 1.7, 1.5), dark, -2.815, 1.66, 0);
  for (const z of [-0.37, 0.37]) va(new RoundedBoxGeometry(0.05, 1.66, 0.7, 2, 0.02), paint, -2.83, 1.66, z);
  for (const z of [-0.08, 0.08]) va(new THREE.BoxGeometry(0.03, 0.5, 0.03), rim, -2.87, 1.45, z);
  {
    const s = new THREE.Shape();
    s.moveTo(0, 0.1);
    s.lineTo(1.5, 0.1);
    s.quadraticCurveTo(1.72, 0.1, 1.74, 0.3);
    s.lineTo(1.72, 0.72);
    s.quadraticCurveTo(1.7, 0.9, 1.5, 0.98);
    s.lineTo(1.28, 1.06);
    s.lineTo(0.86, 1.74);
    s.quadraticCurveTo(0.76, 1.88, 0.58, 1.88);
    s.lineTo(0, 1.88);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.46,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 6,
      curveSegments: 20,
    });
    g.translate(0, 0, -0.73);
    va(g, paint, 1.02, 0.46, 0);
    const w = new THREE.Shape();
    w.moveTo(0.16, 1.06);
    w.lineTo(1.1, 1.06);
    w.lineTo(0.74, 1.64);
    w.quadraticCurveTo(0.68, 1.72, 0.56, 1.72);
    w.lineTo(0.16, 1.72);
    w.closePath();
    for (const z of [0.812, -0.832])
      va(new THREE.ExtrudeGeometry(w, { depth: 0.02, bevelEnabled: false }), vglass, 1.02, 0.46, z);
    const ws = va(new RoundedBoxGeometry(0.05, 0.86, 1.36, 2, 0.02), vglass, 2.175, 1.875, 0);
    ws.rotation.z = 0.555;
    va(new RoundedBoxGeometry(0.03, 0.5, 0.012, 1, 0.004), dark, 1.32, 1.1, 0.815);
    va(new RoundedBoxGeometry(0.2, 0.035, 0.03, 2, 0.01), dark, 1.52, 1.38, 0.825);
    va(new RoundedBoxGeometry(0.1, 0.28, 0.16, 3, 0.04), dark, 2.12, 1.62, 0.95);
    va(new RoundedBoxGeometry(0.1, 0.28, 0.16, 3, 0.04), dark, 2.12, 1.62, -0.95);
    const lampM = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff1d0,
      emissiveIntensity: 1.4,
      roughness: 0.1,
    });
    for (const z of [-0.6, 0.6]) va(new RoundedBoxGeometry(0.1, 0.18, 0.36, 3, 0.05), lampM, 2.81, 1.02, z);
    va(new RoundedBoxGeometry(0.06, 0.2, 0.8, 2, 0.03), dark, 2.82, 1.02, 0);
    va(new RoundedBoxGeometry(0.24, 0.26, 1.72, 3, 0.08), dark, 2.75, 0.62, 0);
    va(
      new THREE.BoxGeometry(0.04, 0.14, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xe0301e, emissive: 0x9a1508 }),
      -2.84,
      0.86,
      0.78,
    );
  }
  va(new RoundedBoxGeometry(5.3, 0.2, 1.3, 2, 0.05), dark, -0.05, 0.56, 0);
  va(new RoundedBoxGeometry(1.7, 0.28, 1.74, 2, 0.05), dark, 0.1, 0.5, 0);
  const wheels = [];
  for (const x of [-1.85, 1.95])
    for (const z of [0.74, -0.74]) {
      const w = new THREE.Group();
      w.position.set(x, 0.44, z);
      van.add(w);
      const c = va(new THREE.CylinderGeometry(0.5, 0.5, 1.76, 30, 1, true, -1.7, 3.4), dark, x, 0.5, 0);
      c.rotation.x = Math.PI / 2;
      c.visible = false;
      const t = va(new THREE.TorusGeometry(0.33, 0.112, 18, 44), tyre, 0, 0, 0, w);
      t.scale.z = 1.25;
      const d = va(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 36), rim, 0, 0, 0, w);
      d.rotation.x = Math.PI / 2;
      const h = va(new THREE.CylinderGeometry(0.235, 0.235, 0.18, 36), dark, 0, 0, 0, w);
      h.rotation.x = Math.PI / 2;
      for (let a = 0; a < 6; a++) {
        const s = va(
          new RoundedBoxGeometry(0.075, 0.24, 0.2, 2, 0.02),
          rim,
          Math.sin(a * 1.0472) * 0.13,
          Math.cos(a * 1.0472) * 0.13,
          0,
          w,
        );
        s.rotation.z = -a * 1.0472;
      }
      wheels.push(w);
    }
  const lt = tex(1400, 700, (g) => {
    g.scale(1.75, 1.75);
    g.translate(-206, -176);
    g.fillStyle = g.strokeStyle = '#0F2850';
    ksp(g);
    g.fillRect(290, 500, 240, 34);
    g.fillStyle = '#008651';
    g.fillRect(540, 500, 280, 34);
    g.fillStyle = '#D4A018';
    g.fill(new Path2D('M830 488L916 517L830 546Z'));
  });
  for (const [z, r] of [
    [0.868, 0],
    [-0.868, Math.PI],
  ]) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.45),
      new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.4 }),
    );
    m.position.set(-0.95, 1.83, z);
    m.rotation.y = r;
    van.add(m);
  }
  van.position.z = RZ;
  scene.add(van);
  van.traverse((o) => o.layers.enable(1));
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 20),
    new THREE.ShadowMaterial({ color: 0x0a1426, opacity: 0.4 }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(0, 0.015, RZ);
  shade.receiveShadow = true;
  shade.layers.set(1);
  scene.add(shade);
  /* Cartons qui embarquent */
  const cardT = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#C99A63';
      g.fillRect(0, 0, w, h);
      grain(g, w, h, 0.14, 2600);
      g.fillStyle = 'rgba(238,214,170,.85)';
      g.fillRect(108, 0, 40, h);
      g.fillStyle = 'rgba(60,35,15,.6)';
      g.fillRect(24, 190, 56, 36);
    }),
    parcels = [
      [0.62, -6.1, 0.1],
      [0.5, -6.9, 0.25],
      [0.42, -6.2, 0.72, 0.62],
      [0.55, -7.6, -0.1],
      [0.36, -6.95, 0.3, 0.5],
      [0.46, -5.45, 0.5],
    ].map(([s, x, dz, y = 0], i) => {
      const m = mesh(
        new RoundedBoxGeometry(s * 1.2, s, s, 2, 0.015),
        std(0xffffff, 0.8, { map: cardT }),
        x,
        y + s / 2,
        RZ + dz,
        scene,
      );
      m.userData = { x, y: y + s / 2, z: RZ + dz, r: hash(i) - 0.5 };
      return m;
    });

  /* ---------- Le rideau incliné qui efface la ville et dévoile les panneaux ---------- */
  const curtain = new THREE.Scene(),
    cU = { x: { value: 2 }, k: { value: 0 } };
  curtain.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        uniforms: cU,
        transparent: true,
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          'varying vec2 u;uniform float x,k;void main(){if(u.x<x+k*u.y)discard;gl_FragColor=vec4(0.);}',
      }),
    ),
  );
  curtain.children[0].frustumCulled = false;
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /* ---------- Le récit ---------- */
  const T = {
    fall: [0.03, 0.1],
    fly: [0.095, 0.185],
    crane: [0.075, 0.24],
    dust: [0.24, 0.275],
    wash: [0.285, 0.375],
    pack: [0.425, 0.47],
    go: [0.468, 0.505],
    road: [0.5, 0.53],
    drive: [0.51, 0.88],
    leave: [0.885, 0.92],
    sign: [0.89, 0.955],
  };
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 400),
    K34 = 2 * Math.tan((17 * Math.PI) / 180),
    v3 = new THREE.Vector3(),
    v4 = new THREE.Vector3();
  const shots = [
    // p, œil, cible
    [0, [-4.2, 1.1, 14.6], [-0.05, 1.05, 0]],
    [0.035, [-1.2, 0.9, 13.4], [0, 1.35, 0]],
    [0.1, [5.4, 1.15, 12.6], [0.2, 1.9, 0]],
    [0.19, [-8.2, 1.2, 14.2], [-0.6, 3.7, -0.6]],
    [0.245, [-4, 0.7, 15.6], [-0.9, 4.1, -0.6]],
    [0.285, [-6.4, 6.6, 8.6], [-1.6, 5, 1]],
    [0.375, [-6.4, 2.6, 9.6], [-1.7, 1.9, 1]],
    [0.425, [-12.6, 1.9, 15.8], [-3.4, 1.7, RZ - 1]],
    [0.468, [-9.8, 1.5, 17.4], [-2.6, 1.75, RZ]],
    [0.505, [VX, 0, 0], [VX, 0, 0]],
  ];
  let W = 1,
    H = 1,
    asp = 1,
    p = 0,
    goal = 0,
    intro = 0,
    t0 = 0,
    dirty = true,
    visible = true,
    trackW = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, ton: 0 },
    hit = new THREE.Vector3(0, -99, 0),
    ray = new THREE.Raycaster(),
    plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.7);
  const GROUND = 0.86,
    routeH = () => Math.max(11.2, 6.9 / asp);
  function camera() {
    const hv = routeH(),
      dv = hv / K34,
      S9 = shots[9];
    S9[1] = [VX, hv * (GROUND - 0.5) + 0.55, RZ + dv];
    S9[2] = [VX, hv * (GROUND - 0.5) - 0.02, RZ];
    let i = 0;
    while (i < 8 && p > shots[i + 1][0]) i++;
    const a = shots[i],
      b = shots[i + 1],
      t = ease(lin(p, a[0], b[0])),
      far = asp < 1.25 ? Math.min(2.5, 1.25 / asp) : 1;
    v3.set(...a[1]).lerp(v4.set(...b[1]), t);
    const l = new THREE.Vector3(...a[2]).lerp(v4.set(...b[2]), t),
      r = i === 8 ? t : 0,
      k = mix(far, 1, r);
    v3.sub(l).multiplyScalar(k).add(l);
    v3.x += ptr.x * 0.55 * (1 - r * 0.8);
    v3.y = Math.max(0.35, v3.y - ptr.y * 0.25 * (1 - r));
    if (k > 1.2) l.y += (k - 1) * -0.35;
    cam.position.copy(v3);
    cam.lookAt(l);
    const sx = asp > 1.05 ? 0.13 * ease(lin(p, 0.1, 0.19)) * (1 - ease(lin(p, 0.4, 0.425))) : 0;
    cam.setViewOffset(
      W,
      H,
      -sx * W,
      asp < 1.05 ? H * mix(-0.04, 0.1, lin(p, 0.09, 0.17)) * (1 - r) : 0,
      W,
      H,
    );
    const sxx = mix(0, VX, ease(lin(p, 0.4, 0.47))),
      szz = mix(0, RZ, ease(lin(p, 0.4, 0.47)));
    sun.position.set(sxx - 10, 13, szz + 11);
    sun.target.position.set(sxx, 1.5, szz);
  }
  const say = [
      ['s0', -1, 0.03],
      ['s1', 0.165, 0.24],
      ['s2', 0.285, 0.372],
      ['s3', 0.415, 0.468],
      ['s4', 0.945, 2],
    ],
    track = $('track'),
    road = $('road'),
    pans = [...track.children];
  let last = -2;
  function world3d(time) {
    tower.visible = p > T.fly[0];
    const g = lin(p, ...T.fly);
    floors.forEach((f, i) => {
      const q = out3(lin(g, 0.1 + i * 0.115, 0.3 + i * 0.115));
      f.visible = q > 0;
      f.position.y = i * FH + (1 - q) * 2.2;
      f.scale.setScalar(mix(0.9, 1, q));
    });
    const c = ease(lin(p, T.crane[0], 0.1)) * (1 - ease(lin(p, 0.215, T.crane[1])));
    crane.visible = c > 0;
    crane.position.y = (c - 1) * 11;
    crane.userData.jib.rotation.y = 2.3 + g * 1.5;
    crane.userData.rope.scale.y = 2 + Math.sin(g * 9);
    crane.userData.rope.position.y = -crane.userData.rope.scale.y / 2;
    inside.color.setScalar(mix(0.16, 1.45, ease(lin(p, 0.18, 0.222))));
    dirt.amt.value = ease(lin(p, ...T.dust)) * (1 - lin(p, 0.39, 0.4));
    const wy = mix(6.9, -0.4, lin(p, ...T.wash));
    dirt.wy.value = p < T.wash[0] ? 99 : wy;
    const on = p > 0.268 && p < 0.4;
    lift.visible = on;
    lift.position.y = Math.max(0.12, wy - 0.72);
    lift.userData.arms.forEach((a, i) => {
      a.rotation.z = Math.sin(time * 3.4 + i * 2) * 0.5;
    });
    drops.visible = on && p > T.wash[0] && p < T.wash[1];
    if (drops.visible) {
      const a = dropG.attributes.position.array;
      for (let i = 0; i < ND; i++) {
        const r = hash(i + 0.3),
          k = (time * (0.5 + r * 0.5) + hash(i + 7)) % 1;
        a[i * 3] = (hash(i + 2) - 0.5) * 4.6 - 0.2;
        a[i * 3 + 1] = wy - k * k * (1 + r * 3.4) + 0.1;
        a[i * 3 + 2] = 1.15 + hash(i + 5) * 0.5 + k * 0.5 * r;
      }
      dropG.attributes.position.needsUpdate = true;
    }
    const d = lin(p, 0.035, 0.17),
      po = d > 0 && d < 1 ? Math.sin(Math.PI * d) : 0;
    puff.visible = po > 0;
    puffM.opacity = po * 0.55;
    if (po) {
      const a = dustG.attributes.position.array;
      for (let i = 0; i < NP; i++) {
        a[i * 3] = (hash(i) - 0.5) * (9 + d * 7);
        a[i * 3 + 1] = 0.2 + hash(i + 3) * (0.6 + d * 3);
        a[i * 3 + 2] = 0.8 + (hash(i + 6) - 0.3) * 4;
      }
      dustG.attributes.position.needsUpdate = true;
    }
    for (const [w, a, b, x0, x1] of [
      [W1, 0.155, 0.262, 5, -8],
      [W2, 0.262, 0.4, 8, -8],
      [W3, 0.392, 0.505, 7, -9],
    ]) {
      const k = lin(p, a, b);
      w.visible = k > 0 && k < 1;
      w.material.opacity = clamp(k * 7) * clamp((1 - k) * 7);
      w.position.x = mix(x0, x1, k);
      if (w === W2) w.position.y = mix(5.6, 2.7, ease(lin(p, 0.285, 0.375)));
    }
    const vi = out3(lin(p, 0.385, 0.43)),
      go = lin(p, ...T.leave);
    van.visible = p > 0.384 && p < T.leave[1];
    van.position.x = VX - (1 - vi) * 18 + go * go * 18;
    const dist = van.position.x + ((lin(p, T.go[0], T.drive[1]) * (trackW + W * 1.6)) / H) * routeH();
    wheels.forEach((w) => {
      w.rotation.z = -dist / 0.44;
    });
    van.position.y = p > T.go[0] && p < T.leave[1] ? Math.abs(Math.sin(dist * 1.7)) * 0.014 : 0;
    parcels.forEach((m, i) => {
      const q = clamp(lin(p, ...T.pack) * 1.7 - i * 0.13),
        e = ease(q),
        u = m.userData;
      m.visible = p > 0.37 && q < 1;
      m.position.set(mix(u.x, VX - 2.6, e), mix(u.y, 1.7, e) + Math.sin(Math.PI * q) * 1.5, mix(u.z, RZ, e));
      m.rotation.set(q * 4 * u.r, u.r + q * 5, q * 3 * u.r);
      m.scale.setScalar(1 - lin(q, 0.75, 1) * 0.7);
    });
    skyU.t.value = ease(lin(p, 0.08, 0.46)) * 0.85;
    skyU.time.value = time + p * 60;
  }
  function dom() {
    for (const [id, a, b] of say) $(id).classList.toggle('on', p >= a && p < b);
    const d = lin(p, ...T.drive),
      x = mix(W * 1.06, -trackW - W * 0.03, d),
      up = ease(lin(p, ...T.road));
    track.style.transform = `translate3d(${x}px,0,0)`;
    track.style.visibility = d > 0 ? 'visible' : 'hidden';
    road.style.transform = `translateY(${(1 - up) * 101}%)`;
    road.style.setProperty('--x', x + 'px');
    if (d > 0)
      for (const e of pans) {
        const l = e.offsetLeft + x;
        e.classList.toggle('on', l < W * 0.72 && l + e.offsetWidth > W * 0.1);
      }
    const slant = pans[0].offsetWidth
        ? (parseFloat(getComputedStyle(track).getPropertyValue('--s')) / 100) * H
        : 0,
      g = H * GROUND;
    cU.k.value = ((slant / W) * H) / g;
    cU.x.value = d > 0 ? (x + pans[0].offsetLeft) / W - ((slant / W) * (1 - GROUND) * H) / g : 2;
    stage.classList.toggle('over', d > 0.02 || p > 0.52);
    const cur = p > 0.52 ? -1 : p > 0.4 ? 2 : p > 0.262 ? 1 : p > 0.13 ? 0 : -1;
    if (cur !== last) {
      onChapter?.(cur);
      last = cur;
    }
  }
  function size() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    asp = W / H;
    cam.aspect = asp;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    trackW = track.scrollWidth;
    const w = Math.min(14, routeH() * asp * 0.84),
      sc = asp < 1 ? 0.5 : 0.78;
    L2 = wall(
      (g) => {
        try {
          g.fontStretch = 'extra-expanded';
        } catch {}
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.font = `900 100px ${font}`;
        g.font = `900 ${(100 * 980) / g.measureText('ON Y VA ?').width}px ${font}`;
        g.fillText('ON Y VA ?', 500, 196);
      },
      1000,
      200,
      w,
      asp < 1 ? 5 : 4,
      sc,
    ).map(([x, y, z, s]) => [x + VX, y - 0.02, z + RZ + 0.1, s]);
    L2.sort((a, b) => a[1] - b[1]);
    if (L2.length > NB) {
      const f = L2.filter((b) => b[2] > RZ + 0.1);
      L2 = f.length > NB ? f.slice(0, NB) : f;
    }
    L2.x0 = VX - w / 2;
    L2.w = w;
    L2.sc = sc;
    dirty = true;
  }
  {
    const o = new ResizeObserver(size);
    o.observe(stage);
    observers.push(o);
  }
  size();
  /* La scène colle sous l'en-tête du site : `top` vaut la hauteur de cet en-tête (0 s'il flotte). */
  const top = () => parseFloat(getComputedStyle(stage).top) || 0;
  const read = () => {
    const r = film.getBoundingClientRect();
    goal = clamp((top() - r.top) / Math.max(1, r.height - stage.offsetHeight));
  };
  addEventListener('scroll', read, { passive: true, signal });
  addEventListener('resize', read, { signal });
  read();
  p = goal;
  {
    const o = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    o.observe(stage);
    observers.push(o);
  }
  if (matchMedia('(hover:hover)').matches) {
    addEventListener(
      'pointermove',
      (e) => {
        ptr.tx = (e.clientX / innerWidth) * 2 - 1;
        ptr.ty = ((e.clientY - top()) / H) * 2 - 1;
        ptr.ton = 1;
      },
      { passive: true, signal },
    );
    document.addEventListener(
      'pointerleave',
      () => {
        ptr.ton = 0;
      },
      { signal },
    );
  }
  if (!reduced)
    track.addEventListener(
      'focusin',
      (e) => {
        if (!e.target.matches(':focus-visible')) return;
        const x = -e.target.closest('.pan').offsetLeft,
          d = (W * 1.06 - x) / (W * 1.04 + trackW);
        stage.scrollLeft = 0;
        scrollTo({
          top:
            scrollY +
            film.getBoundingClientRect().top -
            top() +
            mix(T.drive[0], T.drive[1], d) * (film.offsetHeight - stage.offsetHeight),
        });
      },
      { signal },
    );

  let prev = 0;
  function draw(time) {
    bricks.visible = p < T.fly[1] || p > T.sign[0];
    world3d(time);
    camera();
    cam.updateMatrixWorld();
    if (ptr.on > 0.01) {
      ray.setFromCamera({ x: ptr.x, y: -ptr.y }, cam);
      ray.ray.intersectPlane(plane, hit);
    }
    if (p < T.fly[1] + 0.01 || p > T.sign[0] - 0.01) bricksAt(p, intro);
    const city = p < 0.56 && cU.x.value > -0.4;
    renderer.shadowMap.needsUpdate = true;
    renderer.clear();
    shade.visible = p > T.drive[0];
    if (city) {
      cam.layers.set(0);
      renderer.render(scene, cam);
      if (p > T.drive[0]) {
        renderer.render(curtain, ortho);
        renderer.clearDepth();
      }
    }
    if (p > T.drive[0]) {
      const f = scene.fog;
      scene.fog = null;
      cam.layers.set(1);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, cam);
      scene.fog = f;
    }
  }
  function frame(now) {
    const dt = Math.min((now - prev) / 1000, 0.1);
    prev = now;
    if (!visible) return;
    if (reduced) {
      if (dirty) {
        p = 0;
        intro = 1;
        draw(0);
        dirty = false;
        root.classList.add('ready');
      }
      return;
    }
    if (!t0) {
      t0 = now;
      root.classList.add('ready');
    }
    const i0 = intro;
    intro = clamp((now - t0 - 200) / 2600);
    const k = 1 - Math.exp(-dt * 6.5),
      p0 = p;
    p += (goal - p) * k;
    if (Math.abs(goal - p) < 1e-5) p = goal;
    const o = ptr.x + ptr.y + ptr.on;
    ptr.x += (ptr.tx - ptr.x) * k;
    ptr.y += (ptr.ty - ptr.y) * k;
    ptr.on += (ptr.ton * (p < 0.03 && intro >= 1 ? 1 : 0) - ptr.on) * k;
    if (
      p === p0 &&
      intro === i0 &&
      Math.abs(o - ptr.x - ptr.y - ptr.on) < 1e-4 &&
      !dirty &&
      !(p > 0.268 && p < 0.4) &&
      p > 0.5
    )
      return;
    dirty = false;
    dom();
    draw(now / 1000);
  }
  renderer.setAnimationLoop(frame);
  return {
    /** Avancement affiché, de 0 à 1. */
    get progress() {
      return p;
    },
    /** Arrête le rendu et libère la carte graphique (changement de page). */
    dispose() {
      abort.abort();
      observers.forEach((o) => o.disconnect());
      renderer.setAnimationLoop(null);
      for (const group of [scene, curtain])
        group.traverse((o) => {
          o.geometry?.dispose();
          for (const m of [o.material].flat()) {
            if (!m) continue;
            for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
            m.dispose();
          }
        });
      renderer.dispose();
      canvas.remove();
      root.classList.remove('ready', 'calm');
    },
  };
}
