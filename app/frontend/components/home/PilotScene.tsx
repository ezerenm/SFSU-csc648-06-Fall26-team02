"use client";

// Home page 3D view of the pilot room: the SEIC 210 scan cut at 1.6 m (a dollhouse view, so
// the ceiling never hides the room), the paths, one pillar per test point in its health color,
// and the simulated robot walking its A to D corner loop and pausing at every mark.
// Loaded with next/dynamic (ssr: false) from Hero, so three.js stays out of the first paint.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ACTIVE_MAP } from "@/lib/spatial/activeMap";
import { HEALTH_HEX, ROBOT_HEX, ROBOT_LOOP, SEIC210_PATHS, SEIC210_POINTS, robotOnLoop, splitLabel, type HealthColor } from "@/lib/spatial/homePilot";

const FLOOR_Y = ACTIVE_MAP.floorY;
const CUT_HEIGHT_M = 1.6;
// everything in the scan above floor + 1.6 m is cut away

const CENTER = new THREE.Vector3(1.0, FLOOR_Y, 2.4);

type Props = {
  /** Health color per test point short name ("B"); missing points are gray. */
  colors: Record<string, HealthColor>;
  /** No auto turn and no walking robot when the visitor prefers reduced motion. */
  reducedMotion: boolean;
};

function labelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(11, 18, 32, 0.85)";
  ctx.beginPath();
  ctx.roundRect(16, 24, 224, 80, 24);
  ctx.fill();
  ctx.fillStyle = "#e6edf6";
  ctx.font = "600 56px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  sprite.scale.set(1.4, 0.7, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function tube(points: { x_m: number; z_m: number }[], y: number, radius: number, color: string, closed = false): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x_m, y, p.z_m)), closed, "catmullrom", 0);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 24, radius, 8, closed),
    new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 }),
  );
  mesh.renderOrder = 10;
  return mesh;
}

export default function PilotScene({ colors, reducedMotion }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pillarMaterials = useRef(new Map<string, THREE.MeshStandardMaterial[]>());
  const motionRef = useRef(reducedMotion);

  useEffect(() => { motionRef.current = reducedMotion; }, [reducedMotion]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    const pillars = pillarMaterials.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      container.dataset.webgl = "off";
      return;
      // no WebGL: the card keeps its text and legend
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    camera.position.set(CENTER.x + 10.5, FLOOR_Y + 13, CENTER.z - 11.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(CENTER);
    controls.enableZoom = false;
    // no scroll hijack on the home page
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 1.2;
    controls.autoRotateSpeed = 0.55;

    scene.add(new THREE.AmbientLight("white", 1.7));
    const sun = new THREE.DirectionalLight("white", 1.1);
    sun.position.set(4, 12, -3);
    scene.add(sun);

    const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), FLOOR_Y + CUT_HEIGHT_M);
    // keeps points with y <= floor + 1.6 m

    const grid = new THREE.GridHelper(16, 16, "#4b6485", "#22344d");
    grid.position.set(CENTER.x, FLOOR_Y - 0.01, CENTER.z);
    scene.add(grid);
    // shown until the scan loads, and if it fails

    let disposed = false;
    let model: THREE.Object3D | null = null;
    new GLTFLoader().load(ACTIVE_MAP.modelUrl, (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const materials: THREE.Material[] = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          material.clippingPlanes = [cut];
          material.side = THREE.DoubleSide;
          // the cut walls show their inside faces
        }
      });
      scene.add(model);
      grid.visible = false;
      container.dataset.scan = "ready";
    }, undefined, () => { container.dataset.scan = "failed"; });

    const overlay = new THREE.Group();
    for (const path of SEIC210_PATHS) overlay.add(tube(path, FLOOR_Y + 0.03, 0.025, "#8fa3b8"));
    overlay.add(tube(ROBOT_LOOP.map((p) => p.at), FLOOR_Y + 0.05, 0.05, ROBOT_HEX, true));
    // the robot's pilot loop in orange, like /live

    const stopRings = new Map<string, THREE.Mesh>();
    for (const point of SEIC210_POINTS) {
      const { short } = splitLabel(point.label);
      const pillarMaterial = new THREE.MeshStandardMaterial({ color: HEALTH_HEX.gray, emissive: HEALTH_HEX.gray, emissiveIntensity: 0.35 });
      const discMaterial = new THREE.MeshStandardMaterial({ color: HEALTH_HEX.gray, emissive: HEALTH_HEX.gray, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
      pillars.set(short, [pillarMaterial, discMaterial]);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 20), pillarMaterial);
      pillar.position.set(point.x_m, FLOOR_Y + 0.45, point.z_m);
      overlay.add(pillar);

      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), discMaterial);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(point.x_m, FLOOR_Y + 0.02, point.z_m);
      overlay.add(disc);

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.44, 48), new THREE.MeshBasicMaterial({ color: ROBOT_HEX, transparent: true, opacity: 0, depthTest: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(point.x_m, FLOOR_Y + 0.06, point.z_m);
      ring.renderOrder = 12;
      overlay.add(ring);
      stopRings.set(short, ring);

      const label = labelSprite(short);
      label.position.set(point.x_m, FLOOR_Y + 1.45, point.z_m);
      overlay.add(label);
    }
    scene.add(overlay);

    const robot = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.56), new THREE.MeshStandardMaterial({ color: ROBOT_HEX, emissive: ROBOT_HEX, emissiveIntensity: 0.25 }));
    body.position.y = 0.2;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), new THREE.MeshStandardMaterial({ color: "#e6edf6" }));
    mast.position.set(0, 0.55, -0.12);
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: "#1f5bff", emissive: "#1f5bff", emissiveIntensity: 0.6 }));
    phone.position.set(0, 0.82, -0.12);
    // the robot proxy phone on a mast
    robot.add(body, mast, phone);
    scene.add(robot);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container;
      if (w === 0 || h === 0) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const startMs = performance.now();
    const elapsed = () => (performance.now() - startMs) / 1000;
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const still = motionRef.current;
      controls.autoRotate = !still;
      const seconds = still ? 0.5 + (2 * 1.8 + 6) : elapsed();
      // reduced motion: the robot stands still at a stop
      const pose = robotOnLoop(seconds);
      robot.position.set(pose.at.x_m, FLOOR_Y, pose.at.z_m);
      robot.rotation.y = pose.heading;
      for (const [short, ring] of stopRings) {
        const material = ring.material as THREE.MeshBasicMaterial;
        material.opacity = pose.stop === short ? 0.55 + 0.45 * Math.sin(elapsed() * 6) ** 2 : 0;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    draw();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      scene.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
          child.geometry.dispose();
          const materials: THREE.Material[] = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of materials) {
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
            material.dispose();
          }
        }
      });
      if (model !== null) scene.remove(model);
      pillars.clear();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    for (const [short, materials] of pillarMaterials.current) {
      const hex = HEALTH_HEX[colors[short] ?? "gray"];
      for (const material of materials) {
        material.color.set(hex);
        material.emissive.set(hex);
      }
    }
  }, [colors]);

  return <div ref={containerRef} className="h-full w-full" />;
}
