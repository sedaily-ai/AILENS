'use client';
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import s from './ArchiveMap.module.css';

// 서울의 지형과 주요 장소를 압축한 모형. 좌표는 모형 안의 미터 단위다.
export function SeoulView({
  paused,
  places,
  active,
  enter,
}: {
  places: readonly { name: string; time: string; title: string; point: number[]; tag: string }[];
  paused: boolean;
  active: number;
  enter: (i: number) => void;
}) {
  const pause = useRef(paused);
  useEffect(() => {
    pause.current = paused;
  }, [paused]);
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const el = host.current!;
    const renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const canvas = renderer.domElement;
    el.prepend(canvas);
    const scene = new T.Scene();
    scene.background = new T.Color(0xffe3bc);
    scene.fog = new T.FogExp2(0xffe3bc, 0.004);
    const camera = new T.PerspectiveCamera(40, 1, 0.2, 420);
    const orbit = new OrbitControls(camera, canvas);
    controls.current = orbit;
    orbit.maxPolarAngle = 1.28;
    orbit.minPolarAngle = 0.23;
    orbit.minDistance = 16;
    orbit.maxDistance = 173;
    orbit.enableDamping = true;
    orbit.screenSpacePanning = false;
    const sun = new T.DirectionalLight(0xffdda4, 3.1);
    sun.position.set(-43, 56, -29);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -69, right: 69, top: 69, bottom: -69, far: 185 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.045;
    scene.add(sun, new T.HemisphereLight(0xfffaff, 0xb8aca4, 1.78));
    let seed = 1960;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dummy = new T.Object3D();
    type Part = [number, number, number, number, number, number, number, number?];
    const cubes: Part[] = [],
      trees: Part[] = [],
      towers: Part[] = [];
    const block = (...part: Part) => cubes.push(part);
    function batch(parts: Part[], geometry: T.BufferGeometry, mat: T.Material) {
      const mesh = new T.InstancedMesh(geometry, mat, parts.length);
      parts.forEach(([x, y, z, w, h, d, color, angle = 0], i) => {
        dummy.position.set(x, y + h / 2, z);
        dummy.scale.set(w, h, d);
        dummy.rotation.y = angle;
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    const texture = document.createElement('canvas');
    texture.width = 128;
    texture.height = 256;
    const g = texture.getContext('2d')!;
    g.fillStyle = '#eee7db';
    g.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 250; y += 16)
      for (let x = 5; x < 124; x += 15) {
        g.fillStyle = rand() < 0.14 ? '#ffdc8b' : rand() < 0.7 ? '#4f656a' : '#8d9a99';
        g.fillRect(x, y, 11, 10);
      }
    const windows = new T.CanvasTexture(texture);
    windows.colorSpace = T.SRGBColorSpace;
    windows.anisotropy = 4;
    const river = (x: number) => 4 - 4 * Math.sin(x * 0.065);
    block(0, -1.2, 0, 280, 1, 260, 0x447e83);
    for (let x = -110; x <= 110; x += 1) {
      const z = river(x);
      for (const dir of [-1, 1]) {
        block(x, -0.6, z + dir * 65, 1.02, 0.61, 117, 0x749257);
        block(x, 0, z + dir * 7.1, 1.02, 0.1, 1, 0xd4bf92);
      }
      for (let j = 0; j < 4; j++)
        block(x, -0.196, z + rand() * 12 - 6, rand() * 1.4, 0.008, 0.045, rand() > 0.6 ? 0x9ac4bb : 0x578e91);
    }
    for (let x = -95; x < 96; x += 5)
      for (let z = -85; z < 86; z += 5) {
        if (
          Math.abs(z - river(x)) < 10 ||
          Math.hypot(x - 34, z - 12) < 5 ||
          Math.hypot(x - 24, z - 13) < 8 ||
          Math.hypot(x - 10, z + 13) < 8
        )
          continue;
        block(x, 0.01, z, 5, 0.04, 5, 0x807e74);
        block(x, 0.05, z, 4.24, 0.06, 4.24, 0xc3b695);
        const high = rand() < 0.14;
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            const h = high ? 4 + rand() * 7 : 0.55 + rand() * 2.4;
            const px = x + a,
              pz = z + b;
            towers.push([
              px,
              0.12,
              pz,
              1.67,
              h,
              1.65,
              [0xe9d9ba, 0xbfbcb5, 0xf7e7d4, 0xbfa08c, 0xadc4c4][Math.floor(rand() * 5)],
            ]);
            block(px, h + 0.12, pz, 1.72, 0.13, 1.7, high ? 0xbab3a3 : rand() < 0.35 ? 0xa35539 : 0x78837a);
            block(px + 0.31, h + 0.25, pz, 0.65, 0.3, 0.7, 0xcabda2);
          }
      }
    for (let i = 0; i < 2900; i++) {
      const x = rand() * 134 - 67,
        z = river(x) + (rand() > 0.5 ? 1 : -1) * (7.7 + rand() * 2.2);
      trees.push([x, 0.02, z, 0.48, 0.5 + rand() * 0.7, 0.52, [0xad7127, 0xd6a435, 0x456035, 0x637638][i % 4]]);
    }
    for (let i = 0; i < 100; i++)
      trees.push([rand() * 200 - 100, -11, -56 - rand() * 43, 10 + rand() * 18, 17 + rand() * 32, 16, 0x506644]);
    for (const x of [-38, -13, 7, 29, 46]) {
      const z = river(x);
      block(x, 0.41, z, 1.8, 0.24, 22, 0x706f69);
      for (let j = -9; j < 10; j += 3) block(x, -0.21, z + j, 1.58, 0.64, 0.5, 0xafa596);
      for (const d of [-1, 1]) block(x + d * 0.85, 0.65, z, 0.1, 0.15, 22, 0xf6dfb9);
    }
    // 남산과 서울타워
    trees.push([10, -9, -13, 8, 10, 8, 0x52733f]);
    for (let i = 0; i < 330; i++) {
      const x = rand() * 14 - 7,
        z = rand() * 14 - 7;
      if (x * x + z * z < 49)
        trees.push([
          10 + x,
          Math.sqrt(1 - (x * x + z * z) / 64) * 10 - 4,
          -13 + z,
          0.65,
          1,
          0.62,
          i % 2 ? 0x778038 : 0xb2772f,
        ]);
    }
    function drum(x: number, y: number, z: number, r: number, h: number, color: number) {
      const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 48), new T.MeshStandardMaterial({ color }));
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      scene.add(m);
      return m;
    }
    drum(10, 5, -13, 0.43, 9, 0xffedd9);
    drum(10, 13, -13, 1.29, 1.7, 0x384953);
    for (const y of [13, 14, 14.7]) drum(10, y, -13, 1.37, 0.24, 0xffefd7);
    for (let i = 0; i < 6; i++) drum(10, 15 + i * 0.65, -13, 0.13, 0.65, i % 2 ? 0xffede1 : 0xca4027);
    for (const [r, y, c] of [
      [6, 0, 0xe9d6b6],
      [5.5, 1.1, 0x903f2e],
      [4.7, 1.16, 0xbb7956],
      [3.8, 1.19, 0x53854d],
    ])
      drum(24, y, 13, r, y ? 0.04 : 1.1, c).scale.z = 0.72;
    for (let i = 0; i < 52; i++) {
      const a = (i * Math.PI) / 26;
      block(24 + 5.85 * Math.sin(a), 0, 13 + 4.24 * Math.cos(a), 0.23, 1.42, 0.21, 0xfff0d2);
    }
    // 올림픽공원 진입로와 평화의 문
    block(34, 0.04, 12, 7, 0.1, 4, 0x71925c);
    block(34, 0.15, 12, 2, 0.04, 4, 0xd6bd8a);
    for (const side of [-1, 1]) {
      block(34 + side * 1.15, 0.15, 12, 0.42, 1.95, 0.8, 0xe3d6bd);
      block(34 + side * 1.4, 2, 12, 2.85, 0.26, 1.27, 0xcec5ae);
      block(34 + side * 2.55, 2.26, 12, 0.72, 0.2, 1.27, 0xb74a32);
    }
    block(-22, 0, 17, 2.8, 12, 2.3, 0xc98a36);
    for (let i = 0; i < 28; i++) block(-22, 0.4 * i, 17, 2.85, 0.08, 2.35, 0xf6c16c);
    batch(towers, new T.BoxGeometry(), new T.MeshStandardMaterial({ map: windows }));
    batch(cubes, new T.BoxGeometry(), new T.MeshStandardMaterial());
    batch(trees, new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ flatShading: true }));
    const cars = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 40);
    cars.frustumCulled = false;
    scene.add(cars);
    for (let i = 0; i < 40; i++) cars.setColorAt(i, new T.Color([0x9a2922, 0xf4ebd9, 0xe5982d, 0x283b52][i % 4]));
    const crowd = new T.InstancedMesh(new T.CapsuleGeometry(0.09, 0.19, 2, 5), new T.MeshStandardMaterial(), 160);
    crowd.frustumCulled = false;
    for (let i = 0; i < 160; i++) crowd.setColorAt(i, new T.Color([0x262638, 0x9c2d24, 0x47372d, 0xf5d8a8][i % 4]));
    scene.add(crowd);
    const pins = Array.from(el.querySelectorAll<HTMLElement>('[data-site]'));
    const positions = places.map((p) => new T.Vector3(...p.point));
    let width = 0,
      height = 0;
    let sizes: { w: number; h: number }[] = [];
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      width = w;
      height = h;
      sizes = pins.map((pin) => ({ w: pin.offsetWidth, h: pin.offsetHeight }));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const distance = Math.max(81, 107 / camera.aspect);
      camera.position.set(5, distance * 0.74, distance * 0.67);
      orbit.target.set(5, 0, -1);
      orbit.update();
      orbit.saveState();
    }
    // 지도 회전과 한 번의 클릭을 구분한다. 모형 위에서는 해당 핀과 같은 입구를 연다.
    let down: { x: number; y: number } | null = null;
    const ray = new T.Raycaster();
    const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const start = (e: PointerEvent) => {
      down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    const finish = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      down = null;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2),
        camera,
      );
      const pos = ray.ray.intersectPlane(ground, new T.Vector3());
      if (!pos) return;
      const i = places.findIndex((place) => {
        const [x, , z] = place.point;
        if (place.name === '잠실') return ((pos.x - 24) / 6.5) ** 2 + ((pos.z - 13) / 5.6) ** 2 < 1;
        return Math.hypot(pos.x - x, pos.z - z) < 4.5;
      });
      if (i >= 0) pins[i].click();
    };
    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointerup', finish);
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0,
      visible = true;
    const visibility = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    visibility.observe(el);
    function draw(ms: number) {
      frame = requestAnimationFrame(draw);
      if (!visible || pause.current) return;
      orbit.update();
      camera.updateMatrixWorld();
      // 회전·축소 시 지명끼리 겹치면 안내선을 늘려 앞쪽 지명을 띄운다.
      const labels = positions
        .map((pos, i) => {
          const p = pos.clone().project(camera);
          return { i, x: (0.5 + 0.5 * p.x) * width, y: (0.5 - 0.5 * p.y) * height, depth: p.z, ...sizes[i] };
        })
        .sort((a, b) => b.y - a.y);
      const placed: { x: number; y: number; w: number; h: number }[] = [];
      for (const { i, x, y, w, h, depth } of labels) {
        const pin = pins[i];
        const outside = depth > 1 || depth < -1 || x < 0 || x > width || y < 0 || y > height;
        pin.style.visibility = outside ? 'hidden' : 'visible';
        if (outside) continue;
        const center = T.MathUtils.clamp(x, w / 2 + 5, width - w / 2 - 5);
        let bottom = y;
        for (const other of placed) {
          if (
            Math.abs(center - other.x) < (w + other.w) / 2 + 6 &&
            bottom > other.y - other.h - 9 &&
            bottom - h < other.y + 9
          )
            bottom = other.y - other.h - 9;
        }
        bottom = Math.max(h + 4, bottom);
        placed.push({ x: center, y: bottom, w, h });
        pin.style.left = center + 'px';
        pin.style.top = bottom + 'px';
        pin.style.setProperty('--stem', Math.max(0, y - bottom) + 'px');
      }
      for (let i = 0; i < 40; i++) {
        const x = [-38, -13, 7, 29, 46][i % 5],
          dir = i % 2 ? 1 : -1;
        dummy.position.set(
          x + dir * 0.38,
          0.79,
          river(x) + dir * (((i * 3.73 + (reduced ? 0 : ms * 0.0019)) % 21) - 10.5),
        );
        dummy.scale.set(0.33, 0.27, i % 7 ? 0.67 : 1.23);
        dummy.updateMatrix();
        cars.setMatrixAt(i, dummy.matrix);
      }
      for (let i = 0; i < 160; i++) {
        const x = ((i * 19.758 + (reduced ? 0 : ms * 0.00052) * (i % 2 ? 1 : -1) + 120) % 120) - 60;
        dummy.position.set(x, 0.31, river(x) + (i % 4 < 2 ? 1 : -1) * (6.85 + (i % 7) * 0.065));
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crowd.setMatrixAt(i, dummy.matrix);
      }
      crowd.instanceMatrix.needsUpdate = true;
      cars.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    }
    draw(0);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      observer.disconnect();
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointerup', finish);
      orbit.dispose();
      controls.current = null;
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      windows.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [places]);
  return (
    <div className={s.map} ref={host}>
      {places.map((p, i) => (
        <button
          key={p.name}
          aria-label={p.time + ' ' + p.name + ' ' + p.title + ' 현장 들어가기'}
          data-site
          className={s.pin}
          aria-pressed={i === active}
          onClick={() => enter(i)}
        >
          <b>{p.time}</b>
          {p.name}
          <span>
            {p.tag === '창작 재현' ? '재현 · ' : ''}
            {p.title} ↗
          </span>
        </button>
      ))}
      <div className={s.tools}>
        <button aria-label="확대" onClick={() => controls.current?.dollyIn(0.77)}>
          ＋
        </button>
        <button aria-label="축소" onClick={() => controls.current?.dollyOut(0.77)}>
          −
        </button>
        <button onClick={() => controls.current?.reset()}>처음 위치</button>
      </div>
      <div className={s.legend}>드래그로 회전 · 휠이나 두 손가락으로 확대 · 서울 재현 모형</div>
    </div>
  );
}
