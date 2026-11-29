"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { decorerNoel } from "@/components/avis/noel3d";

/**
 * The homepage hero object: one giant document that travels through the
 * page, the way a product shot travels through a brand site.
 *
 *  0  The document, glossy and tilted, its pages fanned behind it.
 *  1  The problem: it swells, pages fly loose, a red "TOO HEAVY" stamp,
 *     24.8 MB on the label. It shakes.
 *  2  The fix: two violet glass plates close on it. Flash. It comes out
 *     slim and flat — 1.2 MB, green.
 *  3  The tools: it steps aside and the tools orbit it.
 *  4  Ready: small, centred, a check mark, a burst of confetti.
 *
 * Everything is drawn on the spot; nothing to download.
 */

type Props = { state: React.RefObject<number>; onFail: () => void };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const W = 1.6;
const H = 2.26;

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

type Face = { size: string; heavy: boolean; done: boolean };

/** The document's front: a CV with a photo, lines of text, and its file-size label. */
function drawFace(c: HTMLCanvasElement, f: Face) {
  const g = c.getContext("2d")!;
  const w = c.width;
  const h = c.height;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#6d28d9";
  g.fillRect(0, 0, w, 74);
  g.fillStyle = "#fff";
  g.font = "800 34px system-ui, sans-serif";
  g.fillText("PDF", 34, 50);
  g.font = "600 22px system-ui, sans-serif";
  g.globalAlpha = 0.8;
  g.fillText("CV_candidature_final.pdf", 120, 47);
  g.globalAlpha = 1;
  // Photo block and name.
  const grad = g.createLinearGradient(34, 110, 170, 260);
  grad.addColorStop(0, "#c4b5fd");
  grad.addColorStop(1, "#7c3aed");
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(34, 110, 136, 160, 14);
  g.fill();
  g.fillStyle = "#18181b";
  g.font = "800 30px system-ui, sans-serif";
  g.fillText("Aminatou B.", 196, 150);
  g.fillStyle = "#71717a";
  g.font = "500 20px system-ui, sans-serif";
  g.fillText("Comptable · Douala", 196, 184);
  // Lines of text.
  g.fillStyle = "#e4e4e7";
  for (let i = 0; i < 11; i++) {
    const y = 310 + i * 30;
    g.beginPath();
    g.roundRect(34, y, (i % 4 === 3 ? 0.55 : 0.88) * (w - 68), 12, 6);
    g.fill();
  }
  // File-size label.
  const col = f.heavy ? "#ef4444" : f.done ? "#16a34a" : "#6d28d9";
  g.fillStyle = col;
  g.beginPath();
  g.roundRect(w - 250, h - 110, 216, 74, 37);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "800 36px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(f.size, w - 142, h - 61);
  g.textAlign = "left";
  // The red stamp.
  if (f.heavy) {
    g.save();
    g.translate(w / 2, h * 0.58);
    g.rotate(-0.28);
    g.strokeStyle = "rgba(239,68,68,.9)";
    g.lineWidth = 8;
    g.strokeRect(-190, -52, 380, 104);
    g.fillStyle = "rgba(239,68,68,.92)";
    g.font = "900 52px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText("TROP LOURD", 0, 18);
    g.restore();
  }
}

/** A tool chip: a rounded tile with its short label. */
function chipTexture(label: string, bg: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(0, 0, 128, 128, 30);
  g.fill();
  g.fillStyle = "#fff";
  g.font = `800 ${label.length > 3 ? 34 : 44}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Document3D({ state, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 760;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail();
      return;
    }
    if (!renderer.getContext()) {
      onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
    renderer.domElement.setAttribute("aria-hidden", "true");
    el.appendChild(renderer.domElement);

    const trash: Array<{ dispose: () => void }> = [];
    const keep = <T extends { dispose: () => void }>(x: T) => (trash.push(x), x);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 9);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = keep(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
    pmrem.dispose();
    scene.add(new THREE.AmbientLight("#ffffff", 0.5));
    const key = new THREE.DirectionalLight("#ffffff", 2.4);
    key.position.set(3, 5, 6);
    scene.add(key);
    const rim = new THREE.PointLight("#a78bfa", 24, 20, 1.5);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    const hero = new THREE.Group();
    scene.add(hero);

    // ── The document: a thick page, its printed face, pages fanned behind ──
    const bodyGeo = keep(new THREE.ExtrudeGeometry(roundedRect(W, H, 0.08), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 6 }));
    bodyGeo.translate(0, 0, -0.025);
    const paper = keep(new THREE.MeshPhysicalMaterial({ color: "#fbfaff", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.4 }));
    const doc = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, paper);
    const canvas = document.createElement("canvas");
    canvas.width = 560;
    canvas.height = 790;
    let faceKey = "";
    const setFace = (f: Face) => {
      const k = `${f.size}|${f.heavy}|${f.done}`;
      if (k === faceKey) return;
      faceKey = k;
      drawFace(canvas, f);
      faceTex.needsUpdate = true;
    };
    const faceTex = keep(new THREE.CanvasTexture(canvas));
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = 4;
    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(W * 0.985, H * 0.985)), keep(new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 })));
    face.position.z = 0.042;
    doc.add(body, face);
    hero.add(doc);
    setFace({ size: "24,8 Mo", heavy: false, done: false });

    const fan = [0, 1, 2, 3].map((i) => {
      const m = new THREE.Mesh(bodyGeo, paper);
      m.userData.i = i + 1;
      hero.add(m);
      return m;
    });

    // ── Loose pages for the problem ─────────────────────────────────────
    const nLoose = small ? 10 : 16;
    const loose = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(W * 0.42, H * 0.42, 0.012)), keep(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 })), nLoose);
    const looseSeeds = Array.from({ length: nLoose }, (_, i) => ({
      a: (i / nLoose) * Math.PI * 2,
      r: 1.9 + (i % 3) * 0.45,
      y: ((i * 37) % 11) / 11 - 0.5,
      spin: 0.6 + ((i * 13) % 7) / 7,
    }));
    scene.add(loose);

    // ── The press: two violet glass plates ──────────────────────────────
    const glass = keep(new THREE.MeshPhysicalMaterial({ color: "#a78bfa", transmission: 1, thickness: 0.5, roughness: 0.08, ior: 1.45, metalness: 0, clearcoat: 1, attenuationColor: new THREE.Color("#7c3aed"), attenuationDistance: 1.2 }));
    const plateGeo = keep(new THREE.BoxGeometry(0.22, H * 1.35, 1.3));
    const plateL = new THREE.Mesh(plateGeo, glass);
    const plateR = new THREE.Mesh(plateGeo, glass);
    hero.add(plateL, plateR);
    const flash = new THREE.PointLight("#ffffff", 0, 8, 1.2);
    flash.position.set(0, 0, 1.2);
    hero.add(flash);

    // ── The tools, orbiting ─────────────────────────────────────────────
    const chips = [
      ["PDF", "#6d28d9"], ["JPG", "#f97316"], ["QR", "#18181b"], ["Mo↓", "#16a34a"],
      ["✍", "#db2777"], ["A+B", "#2563eb"], ["✂", "#ca8a04"], ["DOC", "#0891b2"],
    ].map(([label, bg], i) => {
      const tex = keep(chipTexture(label, bg));
      const m = new THREE.Mesh(keep(new THREE.BoxGeometry(0.62, 0.62, 0.12)), [
        keep(new THREE.MeshPhysicalMaterial({ color: bg, roughness: 0.3, clearcoat: 1 })),
        keep(new THREE.MeshPhysicalMaterial({ color: bg, roughness: 0.3, clearcoat: 1 })),
        keep(new THREE.MeshPhysicalMaterial({ color: bg, roughness: 0.3, clearcoat: 1 })),
        keep(new THREE.MeshPhysicalMaterial({ color: bg, roughness: 0.3, clearcoat: 1 })),
        keep(new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, clearcoat: 1 })),
        keep(new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, clearcoat: 1 })),
      ]);
      m.userData.a = (i / 8) * Math.PI * 2;
      hero.add(m);
      return m;
    });

    // ── Ready: a check mark and confetti ────────────────────────────────
    const check = new THREE.Group();
    const disc = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 40)), keep(new THREE.MeshPhysicalMaterial({ color: "#16a34a", roughness: 0.25, clearcoat: 1 })));
    disc.rotation.x = Math.PI / 2;
    const tick = new THREE.Shape();
    tick.moveTo(-0.2, 0.0);
    tick.lineTo(-0.06, -0.15);
    tick.lineTo(0.22, 0.15);
    tick.lineTo(0.16, 0.21);
    tick.lineTo(-0.06, -0.03);
    tick.lineTo(-0.14, 0.06);
    const tickMesh = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(tick, { depth: 0.04, bevelEnabled: false })), keep(new THREE.MeshBasicMaterial({ color: "#ffffff" })));
    tickMesh.position.z = 0.05;
    check.add(disc, tickMesh);
    check.position.set(W * 0.42, H * 0.42, 0.25);
    hero.add(check);

    const nConf = small ? 40 : 80;
    const confetti = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.09, 0.14)), keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), nConf);
    const confCols = ["#a78bfa", "#facc15", "#22c55e", "#f472b6", "#ffffff", "#38bdf8"].map((c) => new THREE.Color(c));
    const confSeeds = Array.from({ length: nConf }, (_, i) => ({
      dir: new THREE.Vector3(Math.cos(i * 2.39996) * (0.6 + (i % 5) / 6), 0.4 + ((i * 7) % 10) / 10, Math.sin(i * 2.39996) * 0.6).normalize(),
      sp: 2 + (i % 7) * 0.35,
      rot: i * 0.7,
    }));
    confSeeds.forEach((_, i) => confetti.setColorAt(i, confCols[i % confCols.length]));
    hero.add(confetti);

    const noel = decorerNoel(scene, camera, { mobile: small, reduit: reduced });

    // ── Size, pointer, loop ─────────────────────────────────────────────
    let wide = true;
    const resize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      wide = w / h > 0.95;
    };
    resize();
    window.addEventListener("resize", resize);
    const pointer = new THREE.Vector2();
    const onMove = (e: PointerEvent) => pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", onMove, { passive: true });

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const clock = new THREE.Clock();
    let eased = state.current ?? 0;
    let raf = 0;

    const frame = () => {
      raf = 0;
      if (document.visibilityState !== "visible") return;
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      eased += ((state.current ?? 0) - eased) * (reduced ? 1 : Math.min(1, dt * 5));
      const s = eased;

      const heavy = smooth(0.55, 1.0, s) * (1 - smooth(1.9, 2.25, s));
      const press = smooth(1.75, 2.15, s) * (1 - smooth(2.35, 2.6, s));
      const slim = smooth(2.1, 2.35, s);
      const tools = smooth(2.7, 3.1, s) * (1 - smooth(3.8, 4.05, s));
      const ready = smooth(3.85, 4.25, s);

      setFace({ size: slim > 0.5 ? "1,2 Mo" : "24,8 Mo", heavy: heavy > 0.5 && slim < 0.5, done: slim > 0.5 });

      // Where the hero sits: right of the text on a wide screen, top on a phone.
      const side = wide ? 1.85 : 0;
      const up = wide ? 0 : 1.25;
      hero.position.set(
        mix(side, wide ? 2.25 : 0, tools) * (1 - ready) + (wide ? 1.6 : 0) * ready,
        up + (wide ? 0 : 0.75) * ready + Math.sin(t * 0.9) * 0.06,
        0,
      );
      const base = wide ? 1 : 0.78;
      const size = base * (1 + heavy * 0.22) * mix(1, 0.78, slim) * mix(1, wide ? 0.62 : 0.45, ready);
      hero.scale.setScalar(size);
      const shake = heavy * (reduced ? 0 : 0.035);
      hero.rotation.set(
        -0.12 + pointer.y * 0.12 + Math.sin(t * 31) * shake,
        mix(-0.5, -0.2, smooth(0, 1, s)) + Math.sin(t * 0.5) * 0.18 + pointer.x * 0.25 + tools * t * 0.35,
        0.08 + Math.sin(t * 27) * shake,
      );

      // The fanned pages: open at rest, scattered when heavy, gone when slim.
      fan.forEach((m) => {
        const i = m.userData.i as number;
        const k = (1 - slim) * (1 - ready);
        m.visible = k > 0.02;
        m.position.set(-i * (0.07 + heavy * 0.1) * k, i * 0.02 * k, -i * (0.09 + heavy * 0.12));
        m.rotation.set(0, 0, i * (0.05 + heavy * 0.1) * k);
      });

      // The press: plates close in, the document squeezes, a flash.
      const close = press;
      plateL.visible = plateR.visible = press > 0.01;
      const gap = mix(W * 1.4, W * 0.36, smooth(0.25, 0.8, close));
      plateL.position.x = -gap;
      plateR.position.x = gap;
      doc.scale.set(1 - 0.45 * smooth(0.5, 0.9, close) * (1 - slim), 1, mix(1, 0.35, slim));
      flash.intensity = Math.max(0, Math.sin(Math.PI * smooth(0.7, 1, close))) * 40;

      // Loose pages swirl while it is heavy.
      loose.visible = heavy > 0.02;
      looseSeeds.forEach((p, i) => {
        const a = p.a + t * 0.35 * p.spin;
        v.set(Math.cos(a) * p.r * heavy, p.y * 2.6 * heavy, Math.sin(a) * p.r * 0.6 * heavy);
        v.add(hero.position);
        e.set(t * p.spin, a * 1.3, t * 0.4 * p.spin);
        loose.setMatrixAt(i, m4.compose(v, q.setFromEuler(e), one.clone().multiplyScalar(Math.max(0.001, heavy))));
      });
      loose.instanceMatrix.needsUpdate = true;

      // Tools orbit.
      chips.forEach((m) => {
        const a = (m.userData.a as number) + t * 0.45;
        const r = 2.0;
        m.visible = tools > 0.02;
        m.position.set(Math.cos(a) * r * tools, Math.sin(a * 2) * 0.25, Math.sin(a) * r * 0.55 * tools);
        m.scale.setScalar(Math.max(0.001, tools));
        m.lookAt(camera.position);
      });

      // Ready.
      check.visible = ready > 0.02;
      check.scale.setScalar(Math.max(0.001, ready * (1 + 0.05 * Math.sin(t * 3))));
      const burst = smooth(3.95, 4.6, s);
      confetti.visible = burst > 0.01 && burst < 0.999;
      confSeeds.forEach((p, i) => {
        v.copy(p.dir).multiplyScalar(burst * p.sp * 2.2);
        v.y -= burst * burst * 1.4;
        e.set(p.rot + t * 3, p.rot * 2 + t * 2, 0);
        confetti.setMatrixAt(i, m4.compose(v, q.setFromEuler(e), one));
      });
      confetti.instanceMatrix.needsUpdate = true;

      noel.animer();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onVisible = () => document.visibilityState === "visible" && start();
    document.addEventListener("visibilitychange", onVisible);
    start();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisible);
      noel.liberer();
      loose.dispose();
      confetti.dispose();
      trash.forEach((x) => x.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [state, onFail]);

  return <div ref={host} className="absolute inset-0" />;
}
