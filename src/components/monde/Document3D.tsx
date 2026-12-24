"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { chute, feston, geoNoeud, type Jetable, type Motif } from "@/components/avis/fetes3d";
import { momentFetes } from "@/components/avis/saison";

import { lancerRythme } from "./rythme";

/**
 * The homepage hero object: one document on its way to an envelope.
 *
 *  0  The document, its pages fanned and curling behind it.
 *  1  The problem: it swells to 24.8 MB, pages fly loose, and it bounces off
 *     the envelope it should fit in. "TOO HEAVY".
 *  2  The fix: two violet plates close on it. Flash. It comes out slim.
 *  3  The tools orbit it.
 *  4  Ready: it slides into the envelope, the flap closes, the green seal.
 *
 * During the holidays everything festive is made of paper, like the subject:
 * cut-out snowflakes, a chain of paper rings, folded stars, and a ribbon on
 * the finished envelope.
 *
 * Everything is drawn on the spot; nothing to download.
 */

type Props = { state: React.RefObject<number>; onFail: () => void; lang?: string };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const W = 1.6;
const H = 2.26;
/** The envelope: just wide enough for the document at its normal size. */
const EW = 2.0;
const EH = 2.05;

const WORDS = {
  fr: { heavy: "TROP LOURD", big: "24,8 Mo", small: "1,2 Mo", file: "CV_candidature_final.pdf", job: "Comptable · Douala", to: "Dossier de candidature", limit: "2 Mo maximum" },
  en: { heavy: "TOO HEAVY", big: "24.8 MB", small: "1.2 MB", file: "CV_application_final.pdf", job: "Accountant · Douala", to: "Job application", limit: "2 MB maximum" },
};
type Words = (typeof WORDS)["fr"];

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function textureOf(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

type Face = { size: string; heavy: boolean; done: boolean };

/** The document's front: a CV with a photo, lines of text, and its file-size label. */
function drawFace(c: HTMLCanvasElement, f: Face, l: Words) {
  const g = c.getContext("2d")!;
  const w = c.width;
  const h = c.height;
  g.fillStyle = "#f7f5fb";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#5b21b6";
  g.fillRect(0, 0, w, 78);
  g.fillStyle = "#fff";
  g.font = "800 36px system-ui, sans-serif";
  g.fillText("PDF", 34, 52);
  g.font = "600 24px system-ui, sans-serif";
  g.globalAlpha = 0.85;
  g.fillText(l.file, 122, 49);
  g.globalAlpha = 1;
  // The photo: a simple portrait.
  g.save();
  g.beginPath();
  g.roundRect(34, 112, 140, 164, 14);
  g.clip();
  const grad = g.createLinearGradient(34, 112, 174, 276);
  grad.addColorStop(0, "#d9ccff");
  grad.addColorStop(1, "#8b5cf6");
  g.fillStyle = grad;
  g.fillRect(34, 112, 140, 164);
  g.fillStyle = "#1c1017";
  g.beginPath();
  g.ellipse(104, 172, 40, 44, 0, 0, 7);
  g.fill();
  g.fillStyle = "#7a4a33";
  g.beginPath();
  g.ellipse(104, 186, 26, 33, 0, 0, 7);
  g.fill();
  g.fillRect(93, 210, 22, 24);
  g.fillStyle = "#f2c94c";
  g.beginPath();
  g.ellipse(104, 282, 62, 52, 0, 0, 7);
  g.fill();
  g.restore();
  g.fillStyle = "#17131f";
  g.font = "800 34px system-ui, sans-serif";
  g.fillText("Aminatou B.", 200, 154);
  g.fillStyle = "#4b4658";
  g.font = "500 22px system-ui, sans-serif";
  g.fillText(l.job, 200, 190);
  g.fillStyle = "#6d28d9";
  g.fillRect(200, 212, 120, 5);
  // Lines of text.
  for (let i = 0; i < 11; i++) {
    const y = 316 + i * 30;
    g.fillStyle = i % 4 === 0 ? "#6d28d9" : "#b3aec2";
    g.beginPath();
    g.roundRect(34, y, (i % 4 === 0 ? 0.32 : i % 4 === 3 ? 0.6 : 0.9) * (w - 68), i % 4 === 0 ? 13 : 10, 5);
    g.fill();
  }
  // File-size label.
  g.fillStyle = f.heavy ? "#dc2626" : f.done ? "#15803d" : "#5b21b6";
  g.beginPath();
  g.roundRect(w - 256, h - 116, 222, 80, 40);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "800 40px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(f.size, w - 145, h - 62);
  g.textAlign = "left";
  // The red stamp.
  if (f.heavy) {
    g.save();
    g.translate(w / 2, h * 0.58);
    g.rotate(-0.28);
    g.fillStyle = "rgba(247,245,251,.72)";
    g.fillRect(-206, -58, 412, 116);
    g.strokeStyle = "rgba(200,24,24,.95)";
    g.lineWidth = 9;
    g.strokeRect(-200, -52, 400, 104);
    g.fillStyle = "rgba(200,24,24,.95)";
    g.font = "900 58px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText(l.heavy, 0, 21);
    g.restore();
  }
}

/** The front of the envelope: address, stamp, and the form's size limit. */
function envelopeFront(l: Words) {
  const [c, g] = canvasOf(640, 640);
  g.fillStyle = "#4c1d95";
  g.fillRect(0, 0, 640, 640);
  g.strokeStyle = "rgba(255,255,255,.12)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 640);
  g.lineTo(320, 330);
  g.lineTo(640, 640);
  g.stroke();
  g.fillStyle = "#f7f5fb";
  g.beginPath();
  g.roundRect(120, 452, 400, 130, 14);
  g.fill();
  g.textAlign = "center";
  g.fillStyle = "#17131f";
  g.font = "800 34px system-ui, sans-serif";
  g.fillText(l.to, 320, 508);
  g.fillStyle = "#6d28d9";
  g.font = "700 28px system-ui, sans-serif";
  g.fillText(l.limit, 320, 552);
  return textureOf(c);
}

/** A tool chip: a rounded tile with its short label. */
function chipTexture(label: string, bg: string) {
  const [c, g] = canvasOf(128, 128);
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(255,255,255,.14)";
  g.fillRect(0, 0, 128, 60);
  g.fillStyle = "#fff";
  g.font = `800 ${label.length > 3 ? 36 : 46}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 64, 68);
  return textureOf(c);
}

/** A sheet of paper with a real curl: the free corner lifts. */
function curledSheet(w: number, h: number, curl: number, twist: number) {
  const g = new THREE.PlaneGeometry(w, h, 14, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5;
    const v = p.getY(i) / h + 0.5;
    const d = Math.max(0, u * 0.6 + (1 - v) * twist - 0.35);
    p.setZ(i, curl * d * d * 2.4 + Math.sin(v * 3.1) * curl * 0.12);
    p.setX(i, p.getX(i) - curl * d * d * 0.35);
  }
  g.computeVertexNormals();
  return g;
}

/** A six-fold snowflake cut out of folded paper: the holes are real. */
const cutout =
  (seed: number, colour: string): Motif =>
  (g) => {
    g.fillStyle = colour;
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((k * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 4);
      g.lineTo(-9, -14);
      g.lineTo(-7 - seed * 3, -30);
      g.lineTo(-19, -38 - seed * 2);
      g.lineTo(-8, -40);
      g.lineTo(0, -58);
      g.lineTo(8, -40);
      g.lineTo(19, -38 - seed * 2);
      g.lineTo(7 + seed * 3, -30);
      g.lineTo(9, -14);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((k * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, -20);
      g.lineTo(-4, -28);
      g.lineTo(0, -38);
      g.lineTo(4, -28);
      g.closePath();
      g.fill();
      g.rotate(Math.PI / 6);
      g.beginPath();
      g.arc(0, -13 - seed, 3.4, 0, 7);
      g.fill();
      g.restore();
    }
    g.globalCompositeOperation = "source-over";
  };
const slip =
  (colour: string): Motif =>
  (g) => {
    g.fillStyle = colour;
    g.fillRect(-18, -34, 36, 68);
  };

/** A star folded from one sheet: every branch is a ridge. */
function foldedStar(points: number, R: number, r: number, depth: number) {
  const pos: number[] = [];
  const n = points * 2;
  const rim = (i: number) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    const l = i % 2 ? r : R;
    return [Math.cos(a) * l, Math.sin(a) * l, 0];
  };
  for (let i = 0; i < n; i++) {
    const a = rim(i);
    const b = rim(i + 1);
    pos.push(0, 0, depth, ...a, ...b, 0, 0, -depth, ...b, ...a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export default function Document3D({ state, onFail, lang = "fr" }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 760;
    const l = lang === "en" ? WORDS.en : WORDS.fr;
    const season = momentFetes();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail();
      return;
    }
    if (!renderer.getContext()) {
      onFail();
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !small;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const trash: Jetable[] = [];
    const keep = <T extends Jetable>(x: T) => (trash.push(x), x);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 9);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = keep(pmrem.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: small ? 128 : 256 }).texture);
    scene.environmentIntensity = 0.42;
    pmrem.dispose();
    const key = new THREE.DirectionalLight("#fff4e6", 2.3);
    key.position.set(3.2, 5, 7);
    key.castShadow = !small;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 6, top: 4, bottom: -4, near: 1, far: 18 });
    key.shadow.bias = -0.001;
    key.shadow.radius = 5;
    scene.add(key);
    const rim = new THREE.PointLight("#8b5cf6", 34, 20, 1.5);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    // A soft glow behind the object, in the colour of the section.
    const [cg, gg] = canvasOf(128, 128);
    const gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,.62)");
    gr.addColorStop(0.5, "rgba(255,255,255,.2)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = gr;
    gg.fillRect(0, 0, 128, 128);
    const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(9, 9)), keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(cg)), transparent: true, depthWrite: false, toneMapped: false })));
    glow.position.z = -2.6;
    glow.renderOrder = -5;
    scene.add(glow);
    const glows = ["#6d28d9", "#c02638", "#4d8a1f", "#5b2bb5", "#7c3aed"].map((c) => new THREE.Color(c));

    const hero = new THREE.Group();
    scene.add(hero);

    // ── The document: a thick page, its printed face, pages curling behind ──
    const bodyGeo = keep(new THREE.ExtrudeGeometry(roundedRect(W, H, 0.05), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 }));
    bodyGeo.translate(0, 0, -0.02);
    const paper = keep(new THREE.MeshStandardMaterial({ color: "#e6e2ee", roughness: 0.72, side: THREE.DoubleSide }));
    const doc = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, paper);
    const [canvas] = canvasOf(560, 790);
    let faceKey = "";
    const faceTex = keep(textureOf(canvas));
    const setFace = (f: Face) => {
      const k = `${f.size}|${f.heavy}|${f.done}`;
      if (k === faceKey) return;
      faceKey = k;
      drawFace(canvas, f, l);
      faceTex.needsUpdate = true;
    };
    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(W * 0.99, H * 0.99)), keep(new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 })));
    face.position.z = 0.032;
    body.castShadow = face.receiveShadow = true;
    doc.add(body, face);
    hero.add(doc);
    setFace({ size: l.big, heavy: false, done: false });

    const fan = [0, 1, 2, 3, 4].map((i) => {
      const m = new THREE.Mesh(keep(curledSheet(W, H, -0.22 - i * 0.05, 0.8 - i * 0.08)), paper);
      m.castShadow = m.receiveShadow = true;
      m.userData.i = i + 1;
      hero.add(m);
      return m;
    });

    // ── Loose pages for the problem ─────────────────────────────────────
    const nLoose = small ? 10 : 18;
    const loose = new THREE.InstancedMesh(keep(curledSheet(W * 0.46, H * 0.46, 0.3, 0.7)), paper, nLoose);
    const looseSeeds = Array.from({ length: nLoose }, (_, i) => ({
      a: (i / nLoose) * Math.PI * 2,
      r: 1.9 + (i % 3) * 0.45,
      y: ((i * 37) % 11) / 11 - 0.5,
      spin: 0.6 + ((i * 13) % 7) / 7,
    }));
    scene.add(loose);

    // ── The envelope ────────────────────────────────────────────────────
    const envelope = new THREE.Group();
    const violet = keep(new THREE.MeshStandardMaterial({ color: "#43188a", roughness: 0.66, side: THREE.DoubleSide }));
    const lining = keep(new THREE.MeshStandardMaterial({ color: "#a78bfa", roughness: 0.7, side: THREE.DoubleSide }));
    const back = new THREE.Mesh(keep(new THREE.PlaneGeometry(EW, EH)), lining);
    back.position.z = -0.09;
    const pocketShape = new THREE.Shape();
    pocketShape.moveTo(-EW / 2, -EH / 2);
    pocketShape.lineTo(EW / 2, -EH / 2);
    pocketShape.lineTo(EW / 2, EH / 2);
    pocketShape.lineTo(0, EH * 0.04);
    pocketShape.lineTo(-EW / 2, EH / 2);
    pocketShape.closePath();
    const pocketGeo = keep(new THREE.ShapeGeometry(pocketShape));
    {
      const p = pocketGeo.attributes.position;
      const uv = pocketGeo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / EW + 0.5, p.getY(i) / EH + 0.5);
    }
    const pocket = new THREE.Mesh(pocketGeo, keep(new THREE.MeshStandardMaterial({ map: keep(envelopeFront(l)), roughness: 0.66, side: THREE.DoubleSide })));
    pocket.position.z = 0.1;
    pocket.castShadow = pocket.receiveShadow = back.receiveShadow = true;
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-EW / 2, 0);
    flapShape.lineTo(EW / 2, 0);
    flapShape.lineTo(0.1, -EH * 0.56);
    flapShape.quadraticCurveTo(0, -EH * 0.6, -0.1, -EH * 0.56);
    flapShape.closePath();
    const hinge = new THREE.Group();
    hinge.position.set(0, EH / 2, 0.0);
    const flap = new THREE.Mesh(keep(new THREE.ShapeGeometry(flapShape)), violet);
    flap.castShadow = true;
    const flapIn = new THREE.Mesh(flap.geometry, lining);
    flapIn.position.z = -0.006;
    hinge.add(flap, flapIn);
    envelope.add(back, pocket, hinge);
    scene.add(envelope);

    // The green seal, once the flap is closed.
    const check = new THREE.Group();
    const scallop = new THREE.Shape();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = 0.34 + 0.022 * Math.cos(a * 18);
      scallop[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    const seal = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(scallop, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 })), keep(new THREE.MeshPhysicalMaterial({ color: "#15803d", roughness: 0.32, clearcoat: 0.8 })));
    seal.castShadow = true;
    const tick = new THREE.Shape();
    tick.moveTo(-0.17, 0.0);
    tick.lineTo(-0.05, -0.13);
    tick.lineTo(0.19, 0.13);
    tick.lineTo(0.14, 0.18);
    tick.lineTo(-0.05, -0.025);
    tick.lineTo(-0.12, 0.05);
    const tickMesh = new THREE.Mesh(keep(new THREE.ShapeGeometry(tick)), keep(new THREE.MeshBasicMaterial({ color: "#ffffff" })));
    tickMesh.position.z = 0.072;
    check.add(seal, tickMesh);
    check.position.set(0, -EH * 0.04, 0.15);
    envelope.add(check);

    // ── The press: two violet glass plates ──────────────────────────────
    // Real refraction draws the whole scene twice: phones get plain tinted glass.
    const glass = keep(
      small
        ? new THREE.MeshPhysicalMaterial({ color: "#8b5cf6", transparent: true, opacity: 0.42, roughness: 0.08, clearcoat: 1 })
        : new THREE.MeshPhysicalMaterial({ color: "#a78bfa", transmission: 1, thickness: 0.5, roughness: 0.08, ior: 1.45, clearcoat: 1, attenuationColor: new THREE.Color("#7c3aed"), attenuationDistance: 1.2 }),
    );
    const plateGeo = keep(new THREE.BoxGeometry(0.22, H * 1.35, 1.3));
    const plateL = new THREE.Mesh(plateGeo, glass);
    const plateR = new THREE.Mesh(plateGeo, glass);
    hero.add(plateL, plateR);
    const flash = new THREE.PointLight("#ffffff", 0, 8, 1.2);
    flash.position.set(0, 0, 1.2);
    hero.add(flash);

    // ── The tools, orbiting ─────────────────────────────────────────────
    const chipGeo = keep(new THREE.BoxGeometry(0.6, 0.6, 0.12));
    const chips = [
      ["PDF", "#6d28d9"], ["JPG", "#d9560b"], ["QR", "#3f3a52"], [lang === "en" ? "MB↓" : "Mo↓", "#15803d"],
      ["✍", "#be1d66"], ["A+B", "#1d4fd8"], ["✂", "#a86506"], ["DOC", "#0a7893"],
    ].map(([label, bg], i) => {
      const plain = keep(new THREE.MeshStandardMaterial({ color: bg, roughness: 0.35 }));
      const front = keep(new THREE.MeshPhysicalMaterial({ map: keep(chipTexture(label, bg)), roughness: 0.32, clearcoat: 0.8 }));
      const m = new THREE.Mesh(chipGeo, [plain, plain, plain, plain, front, front]);
      m.userData.a = (i / 8) * Math.PI * 2;
      hero.add(m);
      return m;
    });

    // ── The holidays, in paper ──────────────────────────────────────────
    const alive: Array<{ animer: (t: number) => void }> = [];
    const put = <T extends { objet: THREE.Object3D; jetables: Jetable[]; animer: (t: number) => void }>(x: T) => {
      trash.push(...x.jetables);
      alive.push(x);
      scene.add(x.objet);
      return x;
    };
    const chains = new THREE.Group();
    const stars: THREE.Group[] = [];
    let ribbon: THREE.Group | null = null;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const q2 = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    if (season) {
      const noel = season === "noel";
      // A chain of paper rings, looped one through the next.
      const rings = (noel ? ["#d3262f", "#f4f0ff", "#7c3aed", "#1f9d55", "#f2c94c"] : ["#e8b13a", "#f4f0ff", "#8b5cf6", "#ffd98a", "#c9b8ff"]).map((c) => new THREE.Color(c));
      const swag = (a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number, scale: number) => {
        const pts = new THREE.CatmullRomCurve3(feston(a, b, 24, sag)).getSpacedPoints(n);
        const ring = keep(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 22, 1, true));
        const mesh = new THREE.InstancedMesh(ring, keep(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide })), n);
        const T = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          T.copy(pts[i + 1]).sub(pts[i]).normalize();
          q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), T);
          // One ring faces us, the next is on edge.
          q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), i % 2 ? Math.PI / 2 + 0.25 : 0.35);
          q.multiply(q2);
          m4.compose(pts[i], q, one.clone().multiplyScalar(scale));
          mesh.setMatrixAt(i, m4);
          mesh.setColorAt(i, rings[i % rings.length]);
        }
        mesh.castShadow = !small;
        trash.push(mesh);
        chains.add(mesh);
      };
      if (small) {
        swag(new THREE.Vector3(-1.75, 2.62, -0.8), new THREE.Vector3(1.75, 2.62, -0.8), 19, 0.42, 0.86);
      } else {
        swag(new THREE.Vector3(-0.15, 2.5, -0.9), new THREE.Vector3(2.75, 2.5, -0.9), 19, 0.34, 1);
        swag(new THREE.Vector3(2.75, 2.5, -0.9), new THREE.Vector3(5.6, 2.5, -0.9), 19, 0.38, 1);
      }
      scene.add(chains);
      // Folded stars, hanging from a thread.
      const spots: Array<[number, number, number, number, number, string]> = small
        ? [[-1.28, 1.5, -0.6, 0.2, 8, noel ? "#f2c94c" : "#f4f0ff"], [1.32, 1.72, -0.6, 0.16, 5, noel ? "#d3262f" : "#e8b13a"]]
        : [[3.62, 1.15, -0.5, 0.33, 8, noel ? "#f2c94c" : "#f4f0ff"], [4.18, 0.2, 0.2, 0.22, 5, noel ? "#d3262f" : "#e8b13a"], [0.62, 1.5, -0.8, 0.2, 6, noel ? "#f4f0ff" : "#ffd98a"]];
      for (const [x, y, z, R, n, colour] of spots) {
        const pivot = new THREE.Group();
        const top = 3.2;
        pivot.position.set(x, top, z);
        const star = new THREE.Mesh(keep(foldedStar(n, R, R * 0.42, R * 0.34)), keep(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, flatShading: true, side: THREE.DoubleSide })));
        star.position.y = y - top;
        const thread = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.004, 0.004, top - y - R, 4)), keep(new THREE.MeshBasicMaterial({ color: "#cfc6e8" })));
        thread.position.y = -(top - y - R) / 2;
        pivot.add(star, thread);
        scene.add(pivot);
        stars.push(pivot);
      }
      // The ribbon around the finished envelope.
      ribbon = new THREE.Group();
      const satin = keep(new THREE.MeshPhysicalMaterial({ color: noel ? "#b3121d" : "#c98f1f", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.5, side: THREE.DoubleSide }));
      const bands = new THREE.Mesh(keep(mergeGeometries([new THREE.BoxGeometry(0.17, EH + 0.04, 0.3), new THREE.BoxGeometry(EW + 0.04, 0.17, 0.302).translate(0, 0.52, 0)])!), satin);
      const bow = new THREE.Mesh(keep(geoNoeud()), satin);
      bow.name = "bow";
      bow.rotation.x = Math.PI / 2;
      bow.position.set(0, 0.52, 0.16);
      bow.castShadow = true;
      ribbon.add(bands, bow);
      envelope.add(ribbon);
      const flakes = noel ? [cutout(0, "#ffffff"), cutout(1, "#e5dcff"), cutout(2, "#ffffff")] : [slip("#ffd98a"), slip("#ffffff"), slip("#a78bfa"), slip("#e8b13a")];
      put(chute({ nombre: small ? 26 : 58, motifs: flakes, taille: small ? [7, 20] : [8, 30], profondeur: [4.6, 14], vitesse: 0.9, volette: true, coteTexte: small ? 0.32 : 0.16, opacite: 0.9, saison: true }));
    }
    // The good news falls as slips of paper, all year round.
    const joy = put(chute({ nombre: small ? 34 : 76, motifs: ["#a78bfa", "#f2c94c", "#22c55e", "#ff7a8a"].map(slip), taille: small ? [6, 13] : [7, 18], profondeur: [4, 11], vitesse: 2, volette: true, coteTexte: small ? 0.5 : 0.2 }));

    // ── Every frame ─────────────────────────────────────────────────────
    let wide = true;
    const pointer = new THREE.Vector2();
    const aim = new THREE.Vector2();
    const onMove = (ev: PointerEvent) => aim.set((ev.clientX / window.innerWidth) * 2 - 1, (ev.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", onMove, { passive: true });
    const e = new THREE.Euler();

    const image = (s: number, dt: number, t: number) => {
      pointer.lerp(aim, 1 - Math.exp(-dt * 6));
      const heavy = smooth(0.55, 1.0, s) * (1 - smooth(1.9, 2.25, s));
      const press = smooth(1.75, 2.15, s) * (1 - smooth(2.35, 2.6, s));
      const slim = smooth(2.1, 2.35, s);
      const tools = smooth(2.65, 3.0, s) * (1 - smooth(3.55, 3.8, s));
      const ready = smooth(3.75, 3.98, s);

      setFace({ size: slim > 0.5 ? l.small : l.big, heavy: heavy > 0.5 && slim < 0.5, done: slim > 0.5 });
      const n = Math.min(3, Math.floor(s));
      (glow.material as THREE.MeshBasicMaterial).color.copy(glows[n]).lerp(glows[n + 1], smooth(0.7, 1, s - n));

      // The try: it comes down on the envelope and bounces off.
      const tryIt = smooth(0.95, 1.25, s) * (1 - smooth(1.6, 1.8, s));
      const hop = Math.abs(Math.sin(t * 2.1));
      const hit = tryIt * Math.pow(1 - hop, 6);

      // Where the hero sits: right of the text on a wide screen, top on a phone.
      const side = wide ? 1.9 : 0;
      const up = wide ? 0.05 : 1.3;
      const enter = smooth(3.96, 4.13, s);
      const base = wide ? 1 : 0.7;
      hero.position.set(
        mix(side, wide ? 2.25 : 0, tools),
        up + Math.sin(t * 0.9) * 0.06 * (1 - ready) + tryIt * (0.18 + hop * 0.24) + ready * mix(wide ? 1.85 : 1.2, -0.36 * base, enter),
        0,
      );
      const size = base * (1 + heavy * 0.24) * mix(1, 0.8, slim) * mix(1, 1.0, ready);
      hero.scale.setScalar(size);
      const shake = heavy * 0.02 + hit * 0.05;
      hero.rotation.set(
        (-0.1 + pointer.y * 0.1) * (1 - ready * 0.9) + Math.sin(t * 31) * shake,
        (mix(-0.46, -0.24, smooth(0, 1, s)) + Math.sin(t * 0.5) * 0.14 + pointer.x * 0.2) * (1 - ready) + tools * Math.sin(t * 0.35) * 0.3,
        0.07 * (1 - ready) + Math.sin(t * 27) * shake,
      );

      // The fanned pages: open at rest, scattered when heavy, gone when slim.
      const open = (1 - slim) * (1 - ready);
      fan.forEach((m) => {
        const i = m.userData.i as number;
        m.visible = open > 0.02;
        m.position.set(i * (0.045 + heavy * 0.07) * open, -i * 0.012 * open, -i * (0.05 + heavy * 0.1));
        m.rotation.set(0, 0, -i * (0.052 + heavy * 0.07) * open + Math.sin(t * 1.2 + i) * 0.006);
      });

      // The press: plates close in, the document squeezes, a flash.
      plateL.visible = plateR.visible = press > 0.01;
      const gap = mix(W * 1.4, W * 0.36, smooth(0.25, 0.8, press));
      plateL.position.x = -gap;
      plateR.position.x = gap;
      doc.scale.set(1 - 0.45 * smooth(0.5, 0.9, press) * (1 - slim), 1, mix(1, 0.35, slim));
      flash.intensity = Math.max(0, Math.sin(Math.PI * smooth(0.7, 1, press))) * 30;

      // Loose pages swirl while it is heavy.
      loose.visible = heavy > 0.02;
      if (loose.visible) {
        looseSeeds.forEach((p, i) => {
          const a = p.a + t * 0.35 * p.spin;
          v.set(Math.cos(a) * p.r * heavy, p.y * 2.6 * heavy, Math.sin(a) * p.r * 0.6 * heavy - 0.4).add(hero.position);
          // Never over the text: on a wide screen the pages stay on their side.
          // Nor over the stamp: they pass behind the document.
          v.z = Math.min(v.z, -0.5);
          if (wide) v.x = 0.95 + Math.sqrt(0.25 + (v.x - 0.95) * (v.x - 0.95)) * (v.x > 0.95 ? 1 : 0.25);
          e.set(t * p.spin, a * 1.3, t * 0.4 * p.spin);
          loose.setMatrixAt(i, m4.compose(v, q.setFromEuler(e), one.clone().multiplyScalar(Math.max(0.001, heavy))));
        });
        loose.instanceMatrix.needsUpdate = true;
      }

      // The envelope: first out of reach below, then it takes the document in.
      const shown = Math.max(tryIt, ready);
      envelope.visible = shown > 0.01;
      const eBase = base * 0.9;
      envelope.scale.setScalar(eBase);
      envelope.position.set(side, tryIt > 0.01 && ready < 0.01 ? up - 2.45 * base - (1 - tryIt) * 2.4 - hit * 0.06 : up - 0.35 * base - (1 - ready) * 4, 0);
      envelope.rotation.set(tryIt * 0.12, ready * (Math.sin(t * 0.5) * 0.1 + pointer.x * 0.16), tryIt * 0.03);
      const shut = smooth(4.13, 4.21, s);
      hinge.rotation.x = mix(-Math.PI + 0.25, -0.02, shut);
      hinge.position.z = mix(-0.09, 0.115, shut);
      if (enter > 0.98) hero.rotation.y = envelope.rotation.y;
      const sealed = smooth(4.2, 4.26, s);
      check.visible = sealed > 0.01;
      check.scale.setScalar(Math.max(0.001, sealed * (1 + 0.5 * (1 - sealed))));
      if (ribbon) {
        const tied = smooth(4.24, 4.33, s);
        ribbon.visible = tied > 0.01;
        ribbon.children[0].scale.set(tied, tied, 1);
        ribbon.getObjectByName("bow")!.scale.setScalar(Math.max(0.001, smooth(0.5, 1, tied) * 0.95));
      }

      // Tools orbit.
      chips.forEach((m) => {
        m.visible = tools > 0.02;
        if (!m.visible) return;
        const a = (m.userData.a as number) + t * 0.45;
        m.position.set(Math.cos(a) * 1.9 * tools, Math.sin(a * 2) * 0.3, Math.sin(a) * 1.15 * tools);
        m.scale.setScalar(Math.max(0.001, tools));
        m.lookAt(camera.position);
      });

      // The paper decorations sway, and leave room for the tool cards.
      const away = smooth(2.95, 3.15, s) * (1 - smooth(3.75, 3.95, s));
      chains.position.y = away * 1.4;
      chains.rotation.x = Math.sin(t * 0.7) * 0.03;
      stars.forEach((p, i) => {
        p.position.y = 3.2 + away * 3;
        p.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.05;
        p.children[0].rotation.y = t * 0.5 + i;
      });

      joy.force(0.95 * smooth(4.2, 4.34, s));
      joy.objet.visible = s > 4.18;
      alive.forEach((x) => x.animer(t));
    };

    const stop = lancerRythme({
      hote: el,
      renderer,
      scene,
      camera,
      petit: small,
      reduit: reduced,
      cible: () => state.current ?? 0,
      image,
      abandon: onFail,
      cadrer: (w, h) => {
        wide = w / h > 0.95;
      },
    });

    return () => {
      stop();
      window.removeEventListener("pointermove", onMove);
      loose.dispose();
      trash.forEach((x) => x.dispose());
    };
  }, [state, onFail, lang]);

  return <div ref={host} className="absolute inset-0" />;
}
