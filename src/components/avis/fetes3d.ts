import * as THREE from "three";

/**
 * Les pièces communes des décors de fêtes : ce qui tombe, ce qui brille, ce qui
 * éclate. Tout bouge dans la carte graphique (un seul nombre envoyé par image) :
 * le processeur du téléphone n'a rien à recalculer.
 */

export const AMPOULES = {
  noel: ["#ff4b3e", "#ffc247", "#3fdc86", "#74cbff"],
  nouvelan: ["#ffd76a", "#fff6dd", "#ffb13d", "#ffe9a8"],
} as const;

export type Jetable = { dispose(): void };

/** Un dessin dans une case de 128 px, centré en (0,0), rayon utile 56. */
export type Motif = (g: CanvasRenderingContext2D) => void;

const temps = (m: THREE.ShaderMaterial, t: number) => {
  m.uniforms.t.value = t;
};

/**
 * Ce qui tombe devant la scène (flocons, confettis, papiers…). Placé directement
 * à l'écran, avec une vraie profondeur : le sujet en cache une partie.
 */
export function chute(o: {
  nombre: number;
  motifs: Motif[];
  /** Taille en points d'écran, du plus loin au plus près. */
  taille: [number, number];
  /** Distances à la caméra, de près à loin. */
  profondeur: [number, number];
  vitesse?: number;
  /** Les papiers tournent et se plient ; la neige non. */
  volette?: boolean;
  /** De 0 à 1 : force des motifs du côté du texte (à gauche sur ordinateur). */
  coteTexte?: number;
  opacite?: number;
  /** Vers le haut (lucioles, poussière) plutôt que vers le bas. */
  monte?: boolean;
  /** Décor de saison : le visiteur peut le couper depuis le petit compagnon. */
  saison?: boolean;
}) {
  const C = 128;
  const c = document.createElement("canvas");
  c.width = C * o.motifs.length;
  c.height = C;
  const g = c.getContext("2d")!;
  o.motifs.forEach((m, i) => {
    g.save();
    g.beginPath();
    g.rect(i * C + 2, 0, C - 4, C);
    g.clip();
    g.translate(i * C + C / 2, C / 2);
    m(g);
    g.restore();
  });
  const atlas = new THREE.CanvasTexture(c);
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  const geo = new THREE.BufferGeometry();
  const graine = new Float32Array(o.nombre * 4);
  for (let i = 0; i < graine.length; i++) graine[i] = Math.random();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(o.nombre * 3), 3));
  geo.setAttribute("graine", new THREE.BufferAttribute(graine, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      t: { value: 0 },
      atlas: { value: atlas },
      nb: { value: o.motifs.length },
      taille: { value: new THREE.Vector2(...o.taille) },
      prof: { value: new THREE.Vector2(...o.profondeur) },
      vitesse: { value: (o.vitesse ?? 1) * (o.monte ? -1 : 1) },
      volette: { value: o.volette ? 1 : 0 },
      cote: { value: o.coteTexte ?? 1 },
      force: { value: o.opacite ?? 0.9 },
      densite: { value: 1 },
    },
    vertexShader: `
      attribute vec4 graine;
      uniform float t, vitesse, volette, cote, force, densite, nb;
      uniform vec2 taille, prof;
      varying float vA, vAng, vPli, vM;
      void main() {
        float pres = graine.z * graine.z;
        float z = -mix(prof.y, prof.x, pres);
        float y = 1.08 - mod(graine.y * 2.16 + t * vitesse * mix(.035, .12, pres), 2.16);
        float x = (graine.x * 2. - 1.) * 1.05 + sin(t * (.35 + graine.w * .5) + graine.w * 40.) * .035;
        vec4 p = projectionMatrix * vec4(0., 0., z, 1.);
        gl_Position = vec4(x, y, p.z / p.w, 1.);
        gl_PointSize = mix(taille.x, taille.y, pres) * densite;
        vA = force * mix(.55, 1., pres) * mix(cote, 1., smoothstep(-.15, .35, x)) * smoothstep(1.08, .95, abs(y));
        vAng = volette * (graine.w * 6.28 + t * (graine.x - .5) * 1.6);
        vPli = mix(1., cos(t * (1. + graine.w * 1.4) + graine.y * 6.28), volette);
        vM = floor(graine.w * nb * .9999);
      }`,
    fragmentShader: `
      uniform sampler2D atlas; uniform float nb;
      varying float vA, vAng, vPli, vM;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float a = cos(vAng), b = sin(vAng);
        p = mat2(a, -b, b, a) * p;
        p.x /= max(.16, abs(vPli));
        if (abs(p.x) > .49 || abs(p.y) > .49) discard;
        vec4 k = texture2D(atlas, vec2((vM + p.x + .5) / nb, .5 - p.y));
        if (k.a * vA < .015) discard;
        gl_FragColor = vec4(k.rgb * mix(.72, 1., step(0., vPli)), k.a * vA);
      }`,
  });
  const objet = new THREE.Points(geo, mat);
  objet.frustumCulled = false;
  objet.renderOrder = 20;
  objet.onBeforeRender = (r) => {
    mat.uniforms.densite.value = r.getPixelRatio();
  };
  const jetables: Jetable[] = [atlas, geo, mat];
  if (o.saison) {
    const lire = () => {
      try {
        objet.visible = localStorage.getItem("neige-coupee") !== "1";
      } catch {}
    };
    lire();
    window.addEventListener("neige-change", lire);
    jetables.push({ dispose: () => window.removeEventListener("neige-change", lire) });
  }
  return { objet, jetables, animer: (t: number) => temps(mat, t), force: (v: number) => void (mat.uniforms.force.value = v) };
}

/** Un disque doux : neige, lucioles, poussière dorée. */
export const doux =
  (couleur: string): Motif =>
  (g) => {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 56);
    r.addColorStop(0, couleur);
    r.addColorStop(0.42, couleur);
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.beginPath();
    g.arc(0, 0, 56, 0, 6.2832);
    g.fill();
  };

/** Des ampoules : un cœur vif et son halo, qui s'allument chacune à leur tour. */
export function lumieres(points: THREE.Vector3[], couleurs: readonly string[], o: { taille: number; clignote?: number; halo?: number }) {
  const n = points.length;
  const pos = new Float32Array(n * 3);
  const teinte = new Float32Array(n * 3);
  const phase = new Float32Array(n);
  const k = new THREE.Color();
  points.forEach((p, i) => {
    p.toArray(pos, i * 3);
    k.set(couleurs[i % couleurs.length]).convertLinearToSRGB().toArray(teinte, i * 3);
    phase[i] = (i * 2.399) % 6.2832;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("teinte", new THREE.BufferAttribute(teinte, 3));
  geo.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, taille: { value: o.taille }, haut: { value: 800 }, force: { value: 1 }, clignote: { value: o.clignote ?? 0.6 }, halo: { value: o.halo ?? 0.55 } },
    vertexShader: `
      attribute vec3 teinte; attribute float phase;
      uniform float t, taille, haut, force, clignote;
      varying vec3 vC; varying float vF;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(taille * haut * projectionMatrix[1][1] * .5 / -mv.z, 2., 160.);
        float v = pow(.5 + .5 * sin(t * 1.7 + phase), 1.6);
        vF = force * mix(1., v, clignote);
        vC = teinte;
      }`,
    fragmentShader: `
      uniform float halo;
      varying vec3 vC; varying float vF;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float coeur = smoothstep(.34, .2, d);
        float h = pow(max(0., 1. - d), 2.4) * halo;
        float a = (coeur + h) * vF;
        if (a < .01) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.), coeur * .55), a);
      }`,
  });
  const objet = new THREE.Points(geo, mat);
  objet.renderOrder = 8;
  const v = new THREE.Vector2();
  objet.onBeforeRender = (r) => {
    mat.uniforms.haut.value = r.getDrawingBufferSize(v).y;
  };
  return { objet, jetables: [geo, mat] as Jetable[], animer: (t: number) => temps(mat, t), force: (x: number) => void (mat.uniforms.force.value = x) };
}

/** Un fil qui pend entre deux points, en `n` morceaux. */
export function feston(a: THREE.Vector3, b: THREE.Vector3, n: number, creux: number): THREE.Vector3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const p = a.clone().lerp(b, u);
    p.y -= creux * 4 * u * (1 - u);
    return p;
  });
}

/** Un nœud de ruban posé à plat (deux boucles, deux pans), large d'environ 1,2. */
export function geoNoeud(): THREE.BufferGeometry {
  const pos: number[] = [];
  const ind: number[] = [];
  const bande = (points: THREE.Vector3[], largeur: (u: number) => number) => {
    const b = pos.length / 3;
    points.forEach((v, i) => {
      const l = largeur(i / (points.length - 1));
      pos.push(v.x, v.y, v.z - l, v.x, v.y, v.z + l);
      if (i < points.length - 1) ind.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2);
    });
  };
  for (const c of [-1, 1]) {
    const f = new THREE.CatmullRomCurve3([[0, 0.02], [0.2, 0.2], [0.46, 0.27], [0.6, 0.13], [0.42, 0.03], [0.2, 0.02], [0, 0.03]].map(([x, y]) => new THREE.Vector3(x * c, y, 0)));
    bande(f.getSpacedPoints(26), (u) => 0.055 + 0.075 * Math.sin(u * Math.PI));
    const p = new THREE.CatmullRomCurve3([[0, 0.03, 0], [0.16, 0.07, 0.2], [0.27, 0.02, 0.42], [0.42, 0.05, 0.62]].map(([x, y, z]) => new THREE.Vector3(x * c, y, z)));
    bande(p.getSpacedPoints(14), (u) => 0.05 + 0.035 * u);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

/** Feux d'artifice : chaque bouquet monte, éclate et retombe, l'un après l'autre. */
export function feux(centres: THREE.Vector3[], couleurs: readonly string[], o: { rayon: number; grains?: number; taille: number; periode?: number }) {
  const N = o.grains ?? 70;
  const n = centres.length * N;
  const pos = new Float32Array(n * 3);
  const dir = new Float32Array(n * 3);
  const teinte = new Float32Array(n * 3);
  const retard = new Float32Array(n);
  const k = new THREE.Color();
  const d = new THREE.Vector3();
  centres.forEach((c, b) => {
    for (let i = 0; i < N; i++) {
      const j = b * N + i;
      c.toArray(pos, j * 3);
      const y = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(1 - y * y);
      d.set(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r).multiplyScalar(o.rayon * (0.82 + ((i * 7) % 10) / 45));
      d.toArray(dir, j * 3);
      k.set(couleurs[(b + (i % 9 === 0 ? 1 : 0)) % couleurs.length]).convertLinearToSRGB().toArray(teinte, j * 3);
      retard[j] = b / centres.length;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("dir", new THREE.BufferAttribute(dir, 3));
  geo.setAttribute("teinte", new THREE.BufferAttribute(teinte, 3));
  geo.setAttribute("retard", new THREE.BufferAttribute(retard, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, periode: { value: o.periode ?? 5 }, taille: { value: o.taille }, haut: { value: 800 }, force: { value: 1 }, rayon: { value: o.rayon } },
    vertexShader: `
      attribute vec3 dir, teinte; attribute float retard;
      uniform float t, periode, taille, haut, force, rayon;
      varying vec3 vC; varying float vA;
      void main() {
        float u = fract(t / periode + retard);
        float e = clamp((u - .12) / .5, 0., 1.);
        vec3 p = position + dir * (1. - exp(-4.5 * e)) - vec3(0., rayon * .55 * e * e, 0.);
        p.y -= rayon * 2.6 * pow(max(0., 1. - u / .12), 1.5);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(taille * haut * projectionMatrix[1][1] * .5 / -mv.z * (1. - .55 * e), 1., 60.);
        vA = force * (u < .12 ? .35 : pow(1. - e, 1.3));
        vC = teinte;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float a = pow(max(0., 1. - d), 1.6) * vA;
        if (a < .01) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.), .35), a);
      }`,
  });
  const objet = new THREE.Points(geo, mat);
  objet.frustumCulled = false;
  objet.renderOrder = 6;
  const v = new THREE.Vector2();
  objet.onBeforeRender = (r) => {
    mat.uniforms.haut.value = r.getDrawingBufferSize(v).y;
  };
  return { objet, jetables: [geo, mat] as Jetable[], animer: (t: number) => temps(mat, t), force: (x: number) => void ((mat.uniforms.force.value = x), (objet.visible = x > 0.01)) };
}
