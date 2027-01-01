import { queueStories } from './queueStories';
import * as T from 'three';
// 당시 보도에서 확인되는 개통 대기 줄, 접수대와 무대를 중심으로 구성한 실내 재현.
export function buildLaunchHall(scene: T.Scene) {
  scene.background = new T.Color(0x0d1425);
  scene.fog = new T.FogExp2(0x172037, 0.019);
  const obstacles: { x: number; z: number; r: number }[] = [];
  const targets: T.Object3D[] = [],
    memories: T.Object3D[] = [];
  let seed = 1128;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const part = new T.Object3D();
  const groups = new Map<T.BufferGeometry, { matrices: T.Matrix4[]; colors: T.Color[] }>();
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 12, 9),
    rod = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  function add(
    shape: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!groups.has(shape)) groups.set(shape, { matrices: [], colors: [] });
    part.scale.set(w, h, d);
    part.position.set(x, y, z);
    part.rotation.set(rx, ry, rz);
    part.updateMatrix();
    const group = groups.get(shape)!;
    group.matrices.push(part.matrix.clone());
    group.colors.push(new T.Color(color));
  }
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const el = document.createElement('canvas');
    el.width = 1024;
    el.height = Math.round((1024 * h) / w);
    const ctx = el.getContext('2d')!;
    paint(ctx);
    const texture = new T.CanvasTexture(el);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    mesh.userData.spotId = 'line';
    targets.push(mesh);
    return mesh;
  }
  function sign(x: number, y: number, z: number, w: number, h: number, text: string, bg: string, ink: string) {
    return panel(x, y, z, w, h, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, c.canvas.height);
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + Math.floor(c.canvas.height * 0.58) + 'px Arial, sans-serif';
      c.fillText(text, 512, c.canvas.height * 0.53, 930);
    });
  }
  // 체육관 합판의 결, 바닥 이음선과 노란 경기선.
  const wood = document.createElement('canvas');
  wood.width = wood.height = 512;
  const grain = wood.getContext('2d')!;
  for (let row = 0; row < 32; row++) {
    grain.fillStyle = ['#ad8057', '#a17a55', '#b58960', '#bd9565'][row % 4];
    grain.fillRect(0, row * 16, 512, 16);
    grain.fillStyle = '#51352477';
    grain.fillRect(0, row * 16, 512, 1);
    grain.fillRect((row * 177) % 512, row * 16, 1, 16);
    for (let i = 0; i < 36; i++) {
      grain.fillStyle = i % 2 ? '#ebbf8d26' : '#39250c1c';
      grain.fillRect(random() * 512, row * 16 + random() * 16, random() * 90, 1);
    }
  }
  const maple = new T.CanvasTexture(wood);
  maple.colorSpace = T.SRGBColorSpace;
  maple.wrapS = maple.wrapT = T.RepeatWrapping;
  maple.repeat.set(12, 12);
  maple.anisotropy = 4;
  const floor = new T.Mesh(
    new T.PlaneGeometry(62, 62),
    new T.MeshStandardMaterial({ map: maple, bumpMap: maple, bumpScale: 0.008, roughness: 0.41, metalness: 0.08 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  add(cube, 0x903340, 0, 0.005, 2, 2.75, 0.009, 17);
  for (const side of [-1, 1]) add(cube, 0xd5b084, side * 1.31, 0.012, 2, 0.03, 0.005, 17);
  // 관중석과 지붕 트러스
  for (let i = 0; i < 100; i++) {
    const a = (i * Math.PI) / 50;
    for (let j = 0; j < 13; j++) {
      const r = 15 + j * 0.67;
      add(
        cube,
        j % 5 === 0 ? 0x41485b : 0x2a3343,
        Math.sin(a) * r,
        j * 0.43,
        Math.cos(a) * r,
        r * 0.067,
        0.54,
        0.8,
        0,
        a,
      );
      if (i % 10)
        for (const lane of [-0.016, 0.016])
          add(
            cube,
            j < 6 ? 0x8c4234 : 0x375482,
            Math.sin(a + lane) * r,
            0.48 + j * 0.43,
            Math.cos(a + lane) * r,
            0.43,
            0.46,
            0.17,
            0,
            a,
          );
    }
    add(cube, 0x162030, 24 * Math.sin(a), 8, 24 * Math.cos(a), 1.62, 16, 0.4, 0, a);
    if (i % 4 === 0) add(cube, 0x546276, 11 * Math.sin(a), 12.4, 11 * Math.cos(a), 0.23, 0.38, 25, 0, a);
  }
  for (let i = -12; i <= 12; i += 3) {
    add(cube, 0x333e52, i, 10, 0, 0.15, 0.16, 32);
    for (let j = -14; j < 16; j += 2) add(cube, 0x525c66, i, 10.46, j, 0.09, 0.1, 2.35, j % 4 ? 0.46 : -0.46);
  }
  add(cube, 0x131a25, 0, 13, 0, 54, 0.4, 54);
  add(cube, 0x181f2d, 0, 0.5, -11, 22, 1, 6);
  add(cube, 0x0c1020, 0, 4.5, -13, 22, 8, 0.5);
  panel(0, 5.05, -12.7, 19, 6.4, (c) => {
    const bg = c.createLinearGradient(0, 0, 1000, 360);
    bg.addColorStop(0, '#10152e');
    bg.addColorStop(0.65, '#183363');
    bg.addColorStop(1, '#086e97');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 360);
    for (let i = 0; i < 75; i++) {
      c.strokeStyle = 'rgba(103,219,255,.19)';
      c.beginPath();
      c.moveTo(0, 212 + i);
      c.bezierCurveTo(370, 420 - i * 3, 730, 115 + i * 3, 1024, 80 + i);
      c.stroke();
    }
    c.textAlign = 'center';
    c.fillStyle = 'white';
    c.font = 'bold 34px Arial';
    c.fillText('SHOW', 512, 78);
    c.font = 'bold 86px Arial';
    c.fillText('Hello, iPhone', 512, 184);
    c.font = '26px Arial';
    c.fillText('2009. 11. 28     |     SEOUL', 512, 269);
  });
  // 흰 조명과 무대 양옆 대형 단말 모형
  for (const side of [-1, 1]) {
    const x = side * 7.7;
    add(cube, 0x999ba2, x, 4.15, -9.8, 3.22, 6.18, 0.43);
    add(cube, 0x0b0b11, x, 4.15, -9.54, 3.12, 6.08, 0.17);
    add(ball, 0x484655, x, 1.63, -9.43, 0.58, 0.58, 0.1);
    add(cube, 0x797a81, x, 6.74, -9.43, 0.67, 0.067, 0.06);
    panel(x, 4.19, -9.42, 2.82, 4.22, (c) => {
      c.fillStyle = '#080b10';
      c.fillRect(0, 0, 1024, 1600);
      const symbols = ['✉', '☀', '♫', '☎', '☁', '◉', '✎', '★', '◎', '↗', '♪', '◷'];
      for (let i = 0; i < 20; i++) {
        const x = 35 + (i % 4) * 252,
          y = 50 + Math.floor(i / 4) * 302;
        const shade = c.createLinearGradient(x, y, x, y + 205);
        shade.addColorStop(0, '#fafaff');
        shade.addColorStop(0.35, ['#45c04c', '#0b87ec', '#f4982b', '#9587bc', '#df5244'][i % 5]);
        shade.addColorStop(1, '#29374c');
        c.fillStyle = shade;
        c.beginPath();
        c.roundRect(x, y, 202, 202, 42);
        c.fill();
        c.fillStyle = '#fff';
        c.font = 'bold 126px sans-serif';
        c.textAlign = 'center';
        c.fillText(symbols[i % 12], x + 101, y + 149);
      }
    });
    const light = new T.PointLight(side < 0 ? 0x68abff : 0xffc699, 145, 17);
    light.position.set(side * 5, 5, -5);
    scene.add(light);
    for (let j = 0; j < 6; j++) add(cube, 0x171920, side * 10.7, 2 + j * 0.7, -9, 1.18, 0.66, 0.9);
    for (let j = 0; j < 5; j++) {
      const a = side * (2.5 + j * 2.2);
      sign(a, 8.86, -9.66, 1.65, 0.24, '', '#edfaff', '#fff');
      add(cube, 0x50617a, a, 8.97, -10, 2, 0.55, 0.6);
    }
  }
  // 무대 조명 주위 빛 번짐은 깊이 검사를 유지해 인물 뒤에 가려지도록 한다.
  const lamp = document.createElement('canvas');
  lamp.width = lamp.height = 128;
  const pen = lamp.getContext('2d')!;
  const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.17, '#afd9ff85');
  glow.addColorStop(1, '#93cafe00');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 128, 128);
  const bloom = new T.SpriteMaterial({
    map: new T.CanvasTexture(lamp),
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.72,
  });
  for (const side of [-1, 1])
    for (let j = 0; j < 5; j++) {
      const halo = new T.Sprite(bloom);
      halo.position.set(side * (2.5 + j * 2.2), 8.9, -9.52);
      halo.scale.set(4.6, 3, 1);
      scene.add(halo);
    }
  // 스태프와 대기자. 옷, 가방, 머리 모양과 번호표를 개별 부품으로 묶어 그린다.
  const heads: { start: number; end: number; x: number; y: number; z: number; phase: number }[] = [];
  function guest(x: number, z: number, staff = false) {
    const height = 1.59 + random() * 0.25;
    const downCoat = !staff && random() < 0.6;
    const longCoat = !staff && !downCoat && random() < 0.45;
    const skin = [0xc38e72, 0xe1b493, 0xd3a287][Math.floor(random() * 3)];
    const jacket = staff
      ? 0x131925
      : [0x28303a, 0x2b3042, 0x82443a, 0x665148, 0x77736e, 0x383740][Math.floor(random() * 6)];
    const y = height - 0.16;
    for (const dir of [-1, 1]) {
      const foot = z + random() * 0.13;
      add(rod, 0x1e2231, x + dir * 0.104, 0.41, foot, 0.154, 0.75, 0.173);
      add(ball, 0x191921, x + dir * 0.104, 0.071, foot - 0.055, 0.178, 0.145, 0.325);
      add(ball, jacket, x + dir * 0.214, y - 0.49, z, 0.153, 0.53, 0.18, 0, 0, dir * 0.12);
      add(ball, skin, x + dir * 0.23, y - 0.73, z - 0.04, 0.103, 0.19, 0.118);
    }
    add(ball, jacket, x, y - 0.51, z, 0.5, 0.94, 0.37);
    add(rod, jacket, x, y - 0.63, z, 0.46, 0.46, 0.355);
    if (downCoat) {
      for (let band = 0; band < 5; band++) add(ball, jacket, x, y - 0.33 - band * 0.131, z, 0.504, 0.239, 0.411);
      add(ball, jacket, x, y - 0.29, z + 0.123, 0.51, 0.275, 0.32);
    }
    if (longCoat) add(rod, jacket, x, y - 0.88, z, 0.512, 0.5, 0.408);
    if (!staff && random() < 0.42) {
      const scarf = random() < 0.5 ? 0x953a33 : 0xcbbb9e;
      add(rod, scarf, x, y - 0.192, z, 0.375, 0.17, 0.35);
      add(cube, scarf, x - 0.123, y - 0.47, z + 0.219, 0.125, 0.5, 0.043, 0.02, 0, 0.15);
    }
    const start = groups.get(ball)!.matrices.length;
    add(ball, skin, x, y, z, 0.297, 0.367, 0.32);
    add(ball, 0x211d22, x, y + 0.078, z + (staff ? -0.048 : 0.05), 0.315, 0.284, 0.32);
    add(ball, random() < 0.45 ? 0x453943 : 0x252a33, x, y - 0.21, z, 0.44, 0.16, 0.39);
    for (const side of [-1, 1]) add(ball, skin, x + side * 0.143, y - 0.006, z, 0.046, 0.08, 0.045);
    if (!staff && random() < 0.24) {
      const hat = random() < 0.65 ? 0x433f41 : 0x875244;
      add(ball, hat, x, y + 0.141, z, 0.353, 0.231, 0.359);
      add(rod, hat, x, y + 0.085, z, 0.365, 0.075, 0.371);
    }
    if (staff) {
      for (const dir of [-1, 1]) add(ball, 0x282328, x + dir * 0.056, y + 0.008, z + 0.151, 0.034, 0.018, 0.025);
      add(ball, skin, x, y - 0.024, z + 0.152, 0.04, 0.056, 0.049);
      add(ball, 0x874c4b, x, y - 0.069, z + 0.143, 0.062, 0.009, 0.018);
      for (const side of [-1, 1]) {
        add(ball, 0x392d26, x + side * 0.057, y + 0.035, z + 0.149, 0.058, 0.011, 0.013, 0, 0, -side * 0.1);
        add(cube, 0xd73539, x + side * 0.05, y - 0.317, z + 0.172, 0.015, 0.242, 0.015, 0, 0, side * 0.32);
      }
      add(cube, 0xfaf8ed, x, y - 0.45, z + 0.19, 0.108, 0.144, 0.012);
    } else {
      if (random() < 0.34) add(ball, 0x261e1f, x, y - 0.078, z + 0.116, 0.335, 0.38, 0.255);
      heads.push({ start, end: groups.get(ball)!.matrices.length, x, y, z, phase: random() * 6.28 });
      if (random() < 0.53) {
        add(ball, 0x191e28, x, y - 0.54, z + 0.204, 0.385, 0.52, 0.212);
        add(cube, 0x7e695a, x, y - 0.57, z + 0.31, 0.19, 0.038, 0.014);
      }
      if (random() < 0.33) {
        add(rod, 0xb6b7b3, x + 0.26, y - 0.22, z, 0.008, 1.2, 0.008);
        add(ball, 0xfff8ed, x + 0.26, y + 0.56, z, 0.385, 0.46, 0.387);
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 2.3;
    add(cube, 0xf1f3f7, x, 0.52, -5.4, 2.26, 1.04, 1);
    add(cube, 0x202632, x, 1.05, -5.4, 2.28, 0.07, 1.02);
    add(cube, 0x1b273a, x + 0.32, 1.32, -5.25, 0.59, 0.41, 0.064);
    add(cube, 0xdadce1, x - 0.49, 1.13, -5.17, 0.3, 0.09, 0.24);
    sign(x, 0.62, -4.88, 1.88, 0.49, 'SHOW   /   0' + (i + 5), '#192940', '#ffffff');
    // 접수대 위 은색 테두리 단말과 탁상 거치대
    const px = x - 0.49;
    add(cube, 0x96999f, px, 1.22, -5.14, 0.116, 0.209, 0.027, -0.24);
    add(cube, 0x121419, px, 1.221, -5.125, 0.11, 0.203, 0.023, -0.24);
    add(cube, 0x235887, px, 1.226, -5.112, 0.097, 0.144, 0.004, -0.24);
    add(ball, 0xe0e3ec, px, 1.142, -5.093, 0.014, 0.014, 0.006);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++)
        add(
          cube,
          [0x6dc854, 0x63abec, 0xfca747, 0xedece8][(row + col) % 4],
          px + (col - 1.5) * 0.023,
          1.28 - row * 0.028,
          -5.122 + row * 0.007,
          0.017,
          0.018,
          0.005,
          -0.24,
        );
    guest(x, -6.1, true);
    if (i !== 0) for (let j = 0; j < 13; j++) guest(x + random() * 0.35 - 0.18, -4 + j * 0.96);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = side * (1.34 + 2.3 * i);
      for (let j = 0; j <= 6; j++) {
        const z = -4.55 + 2.15 * j;
        add(rod, 0x8e9094, x, 0.54, z, 0.067, 1.08, 0.067);
        add(rod, 0x656871, x, 0.052, z, 0.37, 0.087, 0.37);
        add(ball, 0xb6b6b9, x, 1.1, z, 0.156, 0.156, 0.156);
        if (j < 6)
          for (let m = 0; m < 10; m++)
            add(
              cube,
              0xc1283c,
              x,
              0.99 - 0.16 * Math.sin(((m + 0.5) * Math.PI) / 10),
              z + (m + 0.5) * 0.215,
              0.058,
              0.08,
              0.225,
              0.23 * Math.cos(((m + 0.5) * Math.PI) / 10),
            );
      }
    }
  let animate: (time: number) => void = () => {};
  for (const [geometry, { matrices, colors }] of groups) {
    const batch = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: 0.58 }), matrices.length);
    matrices.forEach((m, i) => {
      batch.setMatrixAt(i, m);
      batch.setColorAt(i, colors[i]);
    });
    if (geometry === ball) {
      const turn = new T.Matrix4(),
        offset = new T.Matrix4(),
        result = new T.Matrix4();
      animate = (time) => {
        for (const head of heads) {
          const { start, end, x, y, z, phase } = head;
          const angle = 0.44 * Math.sin(phase + time * (0.48 + phase * 0.09));
          turn.makeTranslation(x, y + 0.012 * Math.sin(time * 1.7 + phase), z);
          turn.multiply(offset.makeRotationY(angle)).multiply(offset.makeTranslation(-x, -y, -z));
          for (let i = start; i < end; i++) batch.setMatrixAt(i, result.multiplyMatrices(turn, matrices[i]));
        }
        batch.instanceMatrix.needsUpdate = true;
      };
    }
    batch.castShadow = geometry !== cube;
    batch.receiveShadow = true;
    scene.add(batch);
  }
  // 클릭용 투명 영역은 보이는 물체의 위치와 맞춘다.
  function hit(x: number, z: number, w: number, d: number, text?: string) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, 2.25, d), new T.MeshBasicMaterial({ visible: false }));
    mesh.position.set(x, 1.12, z);
    scene.add(mesh);
    if (text) {
      mesh.userData.memory = text;
      memories.push(mesh);
    } else {
      mesh.userData.spotId = 'line';
      targets.push(mesh);
    }
  }
  hit(0, -5.4, 21, 1.1);
  queueStories.forEach(({ name }, i) => {
    hit(i % 2 ? 2.3 : -2.3, i < 2 ? 5.12 : -1.12, 0.85, 6.24, name);
  });
  return { animate, targets, memories, walkers: [] as T.Group[], obstacles };
}
