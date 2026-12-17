'use client';

import { buildLaunchHall } from './launchHall';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { StreetSceneProps, StreetSceneSpot } from './streetModel';
import styles from './memoryStreet.module.css';

const PAPER = 0xe9e1cf;
const STAMP = 0xb91c1c;
const INK = 0x1a1a1a;
const EYE = 1.62;
const BOUNDS = { minX: -28, maxX: 28, minZ: -9.2, maxZ: 14.4 };

type Parent = THREE.Object3D;
const lambert = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0 });

function box(parent: Parent, w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
  mesh.position.set(x, y + h / 2, z);
  parent.add(mesh);
  return mesh;
}
function cyl(
  parent: Parent,
  rTop: number,
  rBottom: number,
  h: number,
  color: number,
  x: number,
  y: number,
  z: number,
  seg = 7,
) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), lambert(color));
  mesh.position.set(x, y + h / 2, z);
  parent.add(mesh);
  return mesh;
}
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
const SERIF = '"Noto Serif KR", "Apple Myungjo", serif';
const SANS = 'Pretendard, "Apple SD Gothic Neo", sans-serif';

function facade(base: string, tall: boolean) {
  return canvasTexture(256, tall ? 512 : 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,50,35,.12)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    const cols = 4,
      rows = tall ? 8 : 4;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = 22 + c * 58,
          y = 26 + (r * (h - 40)) / rows;
        g.fillStyle = '#4a4a44';
        g.fillRect(x, y, 38, 30);
        g.fillStyle = (r + c) % 3 === 0 ? '#e9d9a0' : '#8b9aa0';
        g.fillRect(x + 3, y + 3, 32, 24);
        g.fillStyle = '#4a4a44';
        g.fillRect(x + 18, y + 3, 2, 24);
      }
  });
}
function sign(
  lines: { text: string; size: number; color: string; font?: string }[],
  bg: string,
  border?: string,
  w = 512,
  h = 256,
) {
  return canvasTexture(w, h, (g, cw, ch) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, cw, ch);
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = 8;
      g.strokeRect(10, 10, cw - 20, ch - 20);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const total = lines.reduce((sum, line) => sum + line.size * 1.25, 0);
    let y = (ch - total) / 2;
    for (const line of lines) {
      g.fillStyle = line.color;
      g.font = `800 ${line.size}px ${line.font ?? SANS}`;
      g.fillText(line.text, cw / 2, y + line.size * 0.62, cw * 0.92);
      y += line.size * 1.25;
    }
  });
}
function plane(parent: Parent, w: number, h: number, map: THREE.Texture, x: number, y: number, z: number, rotY = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

function pinLabel(text: string, done: boolean) {
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = done ? '#b91c1c' : '#fffdf6';
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(8, 10, w - 16, h - 36, 28);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(w / 2 - 14, h - 26);
    g.lineTo(w / 2, h - 6);
    g.lineTo(w / 2 + 14, h - 26);
    g.closePath();
    g.fillStyle = done ? '#b91c1c' : '#fffdf6';
    g.fill();
    g.fillStyle = done ? '#fff' : '#1a1a1a';
    g.font = `800 40px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(done ? `✓ ${text}` : text, w / 2, h / 2 - 8);
  });
}

function person(parent: Parent, x: number, z: number, jacket: number, face: number) {
  const group = new THREE.Group();
  for (const dir of [-1, 1]) {
    cyl(group, 0.092, 0.075, 0.83, 0x25252a, dir * 0.108, 0.08, 0, 12);
    box(group, 0.16, 0.11, 0.28, 0x201c1c, dir * 0.11, 0.06, 0.04);
    cyl(group, 0.083, 0.064, 0.59, jacket, dir * 0.235, 0.83, 0.04, 12).rotation.x = -0.16;
  }
  cyl(group, 0.208, 0.237, 0.69, jacket, 0, 0.73, 0, 16).scale.z = 0.77;
  cyl(group, 0.163, 0.18, 0.16, 0x50434a, 0, 1.34, 0, 16);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.147, 16, 12), lambert(0xd9b58f));
  head.position.y = 1.615;
  group.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    lambert(0x2a2118),
  );
  hair.position.y = 1.63;
  group.add(hair);
  group.scale.y = 0.93 + ((x + 5) % 0.11);
  group.position.set(x, 0.06, z);
  group.rotation.y = face;
  parent.add(group);
  return group;
}

function buildStreet(scene: THREE.Scene, district: StreetSceneProps['district']) {
  const obstacles: { x: number; z: number; r: number }[] = [];
  const world = new THREE.Group();
  scene.add(world);
  let seed = 1128;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const targets: THREE.Object3D[] = [];
  function target(id: StreetSceneSpot['id'], x: number, z: number, angle = 0) {
    const group = new THREE.Group();
    group.scale.y = 0.93 + ((x + 5) % 0.11);
    group.position.set(x, 0.06, z);
    group.rotation.y = angle;
    group.userData.spotId = id;
    targets.push(group);
    world.add(group);
    return group;
  }
  const asphalt = canvasTexture(512, 512, (g, w, h) => {
    const pixels = g.createImageData(w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = 66 + rand() * 55;
      pixels.data.set([n, n, n + 3, 255], i);
    }
    g.putImageData(pixels, 0, 0);
    g.strokeStyle = '#14131866';
    g.beginPath();
    for (let i = 0; i < 80; i++) g.lineTo(90 + i * 3 + rand() * 13, 100 + i * 4);
    g.stroke();
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(24, 2);
  const road = plane(world, 132, 11, asphalt, 0, 0, 2.5);
  road.rotation.x = -Math.PI / 2;
  const wet = new THREE.MeshStandardMaterial({ map: asphalt, bumpMap: asphalt, bumpScale: 0.022, roughness: 0.44 });
  road.material.dispose();
  Object.assign(road, { material: wet });
  for (const z of [-2.7, 7.7]) box(world, 132, 0.006, 0.11, 0xe3aa37, 0, 0, z);
  for (let x = -60; x < 60; x += 5) if (x < 6 || x > 15) box(world, 2.6, 0.006, 0.12, PAPER, x, 0, 2.5);
  for (let i = 0; i < 7; i++) box(world, 0.52, 0.007, 9.6, PAPER, 8 + i * 0.92, 0, 2.5);

  const glass = new THREE.MeshStandardMaterial({ color: 0x8296a3, metalness: 0.72, roughness: 0.14 });
  const names = [
    '미도 안경',
    '명동칼국수',
    'MUSIC BANK',
    '명동사진관',
    '한빛약국',
    'COFFEE • 茶',
    'KT  SHOW',
    '서울문고',
    '명동다방',
    '우리은행',
    '노래연습장',
    '명동양화점',
    'PC 방',
  ];
  if (district) {
    names[6] = district.sign;
    for (let i = 0; i < names.length; i++) names[i] = names[i].replace('명동', district.name.replace(' 앞', ''));
    if (district.sign === '한강증권') names[9] = '한일은행';
  }
  const colors = ['#16374a', '#952922', '#202024', '#644633', '#12665c'];
  for (const side of [1, -1]) {
    const row = new THREE.Group();
    row.position.z = side === 1 ? -10 : 15;
    row.rotation.y = side === 1 ? 0 : Math.PI;
    world.add(row);
    box(row, 132, 0.12, 7, 0x968e84, 0, -0.06, 3.5);
    for (let i = -55; i < 55; i++) {
      box(row, 0.987, 0.14, 0.31, 0xc7bfb0, i, -0.04, 6.84);
      box(row, 0.012, 0.005, 6.7, 0x615950, i, 0.06, 3.35);
    }
    for (let i = 1; i < 10; i++) box(row, 110, 0.005, 0.012, 0x615950, 0, 0.06, i * 0.67);
    for (let i = -6; i <= 6; i++) {
      const x = i * 10,
        n = (i + (side === 1 ? 6 : 10)) % 13;
      if (district && side === 1 && i === 1) continue;
      const shop = side === 1 && i === 0;
      const height = shop && district?.sign.includes('체육관') ? 8 : 11 + 3 * (n % 4);
      const wall = box(row, 9.98, height, 12, 0xffffff, x, 0, -6);
      wall.material.map = facade(['#bcaa98', '#9b705c', '#d9ceb6', '#77787a'][n % 4], true);
      for (let y = 4.4; y < height; y += 3) box(row, 10, 0.18, 0.46, 0x625b54, x, y, 0);
      for (let j = -2; j <= 2; j++) {
        const pane = box(row, 1.92, 3.2, 0.12, 0, x + j * 1.94, 0, 0.12);
        pane.material.dispose();
        pane.material = glass;
        box(row, 1.87, 0.045, 0.1, 0xffe3ac, x + j * 1.94, 2.93, 0.23).material.emissive.setHex(0xffbb65);
        box(row, 0.055, 3, 0.13, 0x272322, x + j * 1.94 + 0.94, 0, 0.21);
      }
      const bg = shop ? '#bd1927' : colors[n % 5];
      box(row, 9.94, 1.28, 0.56, 0x352f2e, x, 3.15, 0.22);
      const banner = plane(
        row,
        9.8,
        1.19,
        sign([{ text: names[n], size: 102, color: '#fff6df' }], bg, undefined, 1024, 128),
        x,
        3.79,
        0.51,
      );
      if (shop) {
        const line = target('line', 0, -10);
        line.attach(banner);
        plane(
          line,
          9.6,
          2.5,
          sign(
            [{ text: district?.headline ?? 'iPhone 3GS   11.28 출시', size: 82, color: '#18191c' }],
            '#fff8eb',
            '#c62526',
            1024,
            256,
          ),
          0,
          5.84,
          0.55,
        );
        const rally = district?.sign === '산업은행 앞';
        const rail = district?.sign === '서울역';
        const concert = district?.sign === '올림픽홀';
        const queue = !rail && !rally;
        const count = rally ? 32 : rail ? 9 : 13;
        for (let j = 0; j < count; j++) {
          const px = rally ? -4.8 + (j % 11) * 0.87 : rail ? -4.3 + j * 1.04 : -5 + j * 0.79;
          const pz = (rally ? 1.8 + Math.floor(j / 11) * 0.98 : rail ? 2 + rand() * 2 : 3) + rand() * 0.32;
          const coat =
            district?.name === '시청 앞' ? 0xc21c23 : [0x252a38, 0x6a4532, 0x383638, 0x82413b, 0xbaa58e][j % 5];
          person(line, px, pz, coat, queue ? -1.5 + rand() * 0.3 : Math.PI + rand() * 0.65);
          obstacles.push({ x: px, z: pz - 10, r: 0.29 });
          if (rail && j % 2 === 0) {
            box(line, 0.36, 0.49, 0.28, 0x453c38, px + 0.32, 0.08, pz);
            box(line, 0.19, 0.4, 0.04, 0x716859, px + 0.32, 0.56, pz);
          }
          if (rally && j % 4 === 0) {
            cyl(line, 0.019, 0.019, 1.6, 0x625848, px + 0.2, 1, pz);
            plane(
              line,
              0.83,
              0.51,
              sign(
                [{ text: j % 8 ? '한국노총' : '결의대회', size: 65, color: '#fff' }],
                j % 8 ? '#154271' : '#a32d27',
                undefined,
                320,
                188,
              ),
              px + 0.2,
              2.32,
              pz + 0.05,
            );
          }
        }
        if (queue) {
          for (let j = -4; j <= 4; j += 2) cyl(line, 0.035, 0.06, 0.92, 0x555551, j, 0, 4);
          box(line, 8, 0.05, 0.035, STAMP, 0, 0.82, 4);
        }
        if (rail) {
          box(line, 8.8, 1.52, 0.24, INK, 0, 1.57, 0.3);
          plane(
            line,
            8.6,
            1.42,
            sign(
              [
                { text: '출발  DEPARTURES      새마을호 · 무궁화호', size: 50, color: '#f9bd54' },
                { text: '일부 열차 운휴   |   매표소에서 확인하세요', size: 45, color: '#a8e0bb' },
              ],
              '#171c20',
              undefined,
              1280,
              210,
            ),
            0,
            2.36,
            0.44,
          );
          cyl(line, 0.84, 0.84, 0.19, 0x394353, 0, 8.1, 0.5, 48).rotation.x = Math.PI / 2;
          const clockFace = canvasTexture(256, 256, (g) => {
            g.fillStyle = '#f7efdb';
            g.beginPath();
            g.arc(128, 128, 124, 0, Math.PI * 2);
            g.fill();
            g.translate(128, 128);
            g.fillStyle = '#222';
            for (let k = 0; k < 12; k++) {
              g.fillRect(-3, -110, 6, 15);
              g.rotate(Math.PI / 6);
            }
            g.fillRect(-4, -90, 8, 94);
            g.rotate(0.32);
            g.fillRect(-5, -62, 10, 68);
          });
          const face = plane(line, 1.55, 1.55, clockFace, 0, 8.2, 0.62);
          face.material.transparent = true;
        }
        if (concert || district?.sign === '잠실실내체육관') {
          for (const dir of [-1, 1]) {
            const px = dir * 4.6;
            box(line, 1.28, 3.12, 0.42, 0x24262d, px, 0, 1.4);
            plane(
              line,
              1.22,
              2.95,
              sign(
                [
                  { text: concert ? 'LIVE' : 'iPhone', size: 69, color: '#fff' },
                  { text: concert ? '18:00' : '3GS', size: 94, color: '#ffd993' },
                  { text: concert ? '입장 안내' : '개통 접수', size: 53, color: '#fff' },
                ],
                concert ? '#542856' : '#202a37',
                '#ebcca3',
                280,
                640,
              ),
              px,
              1.65,
              1.64,
            );
            if (concert) {
              const light = new THREE.PointLight(dir > 0 ? 0xff588e : 0x697aff, 85, 10);
              light.position.set(px, 3.7, 3.3);
              line.add(light);
            }
          }
        }
      }
      if (shop) continue;
      const blade = sign(
        Array.from(
          ['안경', '갈비', '음악', '사진', '약국', '커피', '무선', '서점', '다방', '은행', '노래', '구두', '게임'][n],
        ).map((text) => ({ text, size: 98, color: '#fffada' })),
        bg,
        '#ffdc93',
        144,
        384,
      );
      box(row, 0.2, 3.88, 1.5, 0x393333, x + 4.75, 4.7, 1);
      for (const dir of [-1, 1]) plane(row, 1.48, 3.8, blade, x + 4.75 + dir * 0.11, 6.64, 1, (dir * Math.PI) / 2);
    }
  }
  const walkers: THREE.Group[] = [];
  const memories: THREE.Object3D[] = [];
  if (district) {
    // 북쪽 상가 사이로 들어가면 분식집과 사진관이 있는 막다른 골목이다.
    box(world, 10, 0.15, 22, 0x82796a, 10, -0.1, -21);
    for (const side of [-1, 1]) {
      const row = new THREE.Group();
      row.position.set(10 + side * 2.7, 0, -10);
      row.rotation.y = (-side * Math.PI) / 2;
      world.add(row);
      for (let j = 0; j < 4; j++) {
        const x = -side * (2.5 + 5 * j);
        const wall = box(row, 4.99, 7 + (j % 2) * 2, 2.2, 0xffffff, x, 0, -1.1);
        wall.material.map = facade(j % 2 ? '#9a6750' : '#c8bfb0', false);
        box(row, 4.7, 2.45, 0.1, 0x293c39, x, 0, 0.05);
        for (const offset of [-1.5, 0, 1.5]) {
          const window = box(row, 1.35, 1.43, 0.12, 0xae8050, x + offset, 0.69, 0.14);
          window.material.emissive.setHex(0x633b14);
          for (const d of [-0.36, 0, 0.36]) box(row, 0.035, 1.5, 0.06, 0x47332a, x + offset + d, 0.69, 0.22);
        }
        const board = plane(
          row,
          4.6,
          0.87,
          sign(
            [
              {
                text: (side === 1
                  ? ['골목분식', '서울세탁', '은하다방', '문방구']
                  : ['동네사진관', '만화대여', '수선집', '우리슈퍼'])[j],
                size: 90,
                color: '#fff4cc',
              },
            ],
            j % 2 ? '#21504b' : '#9b3927',
            undefined,
            640,
            128,
          ),
          x,
          2.95,
          0.22,
        );
        for (let k = 0; k < 10; k++)
          box(row, 0.47, 0.06, 0.81, k % 2 ? 0xf8deb3 : 0xb43a27, x + (k - 4.5) * 0.47, 2.44, 0.4).rotation.x = 0.28;
        const vendor = person(row, x, 0.79, j % 2 ? 0x324158 : 0x954439, 0);
        const memory = [
          '가게 문을 열자 어묵 국물 냄새가 퍼진다. 주인은 종이컵 두 개를 포개 건넨다.',
          '아저씨가 라디오 소리를 높인다. 가게 앞 자전거에 저녁 배달거리가 실려 있다.',
          '유리창에 김이 서렸다. 안쪽 탁자에서 누군가 신문을 반으로 접는다.',
          '가게 앞 평상에 앉은 두 친구가 과자 한 봉지를 나눠 먹는다.',
        ][j];
        for (const obj of [vendor, board]) {
          obj.userData.memory =
            side === -1 && j === 0 ? '사진사가 필름을 꺼내며 묻는다. “몇 장 뽑아 드릴까요?”' : memory;
          memories.push(obj);
        }
      }
    }
    box(world, 10, 7, 1, 0x92573e, 10, 0, -30);
    plane(
      world,
      4,
      1,
      sign([{ text: '우리 동네 사진관', size: 70, color: '#fff5dc' }], '#1b3f35', undefined, 512, 128),
      10,
      3,
      -29.48,
    );
    for (let i = 0; i < 7; i++) {
      const walker = person(
        world,
        -21 + i * 6,
        i % 2 ? 9.2 : -4.9,
        [0x964531, 0x224255, 0x7f6944][i % 3],
        i % 2 ? Math.PI / 2 : -Math.PI / 2,
      );
      walker.userData.memory = district.voice;
      walkers.push(walker);
      memories.push(walker);
    }
    if (district.sign.includes('체육관')) {
      const hall = cyl(world, 13, 12, 11, 0xbaa894, -7, 0, -26, 64);
      hall.scale.z = 0.88;
      cyl(world, 12, 14, 1.4, 0xb6c8cb, -7, 11, -26, 64);
      for (const i of [-5, 5]) box(world, 0.24, 9, 0.5, 0xede5cd, i, 0, -9.55);
    }
    if (district.sign === '한강증권') {
      for (let j = 0; j < 4; j++)
        plane(
          world,
          7,
          0.6,
          sign(
            [
              {
                text: ['증권 시세', '종합주가지수', '외환 시장', '시황 속보'][j],
                size: 75,
                color: j % 2 ? '#8adfff' : '#ff7565',
              },
            ],
            '#1a2124',
            undefined,
            768,
            96,
          ),
          0,
          7.6 + j * 0.65,
          -9.64,
        );
    }
  }
  const kiosk = target('kiosk', 5, 12, Math.PI - 0.55);
  box(kiosk, 3.7, 2.4, 2, 0x253831, 0, 0, 0);
  box(kiosk, 3.6, 1, 0.2, 0x785336, 0, 0, 1);
  box(kiosk, 4, 0.13, 2.3, 0x174931, 0, 2.34, 0);
  for (let i = -6; i <= 6; i++)
    box(kiosk, 0.31, 0.11, 1.35, i % 2 ? 0x187048 : 0x215c3b, i * 0.31, 2.13, 1.64).rotation.x = 0.32;
  plane(
    kiosk,
    3.9,
    0.74,
    sign([{ text: '서울경제', size: 101, color: '#fff8dd', font: SERIF }], '#105237', '#f0e8c4', 640, 128),
    0,
    2.6,
    1.26,
  );
  const paper = canvasTexture(256, 334, (g, w, h) => {
    g.fillStyle = '#fff9e8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#282521';
    g.font = 'bold 45px ' + SERIF;
    g.fillText('서울경제', 32, 50);
    g.fillRect(8, 61, 240, 3);
    g.font = 'bold 20px ' + SERIF;
    g.fillText(district?.headline ?? '스마트폰 시대 열렸다', 15, 90, 226);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 54; j++) g.fillRect(9 + i * 61, 102 + j * 4, 42 + rand() * 14, 1.7);
    g.fillStyle = '#586877';
    g.fillRect(8, 100, 174, 99);
    for (let i = 0; i < 12; i++) g.fillRect(8 + i * 15, 220, 10, rand() * 70);
  });
  for (let i = -2; i <= 2; i++)
    for (let j = 0; j < 2; j++) {
      const board = plane(kiosk, 0.63, 0.8, paper, i * 0.695, 0.53 + j * 0.92, 1.58 - j * 0.33);
      board.rotation.x = -0.35;
      box(kiosk, 0.68, 0.07, 0.35, 0x927553, i * 0.695, 0.11 + j * 0.92, 1.68 - j * 0.33);
    }
  obstacles.push({ x: 5, z: 12, r: 2.36 });
  const post = target('postbox', 10, -4.4, 0.73);
  cyl(post, 0.39, 0.41, 1.28, 0xcc1814, 0, 0, 0, 36);
  cyl(post, 0.45, 0.46, 0.14, 0x3d3330, 0, 0, 0, 36);
  cyl(post, 0.435, 0.435, 0.07, 0x991414, 0, 1.25, 0, 36);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.43, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    lambert(0xd51c16),
  );
  dome.scale.y = 0.54;
  dome.position.y = 1.32;
  post.add(dome);
  box(post, 0.51, 0.12, 0.1, INK, 0, 1, 0.35);
  box(post, 0.56, 0.05, 0.19, STAMP, 0, 1.12, 0.37);
  plane(
    post,
    0.43,
    0.31,
    sign(
      [
        { text: '우 편', size: 65, color: 'white' },
        { text: 'POST', size: 43, color: 'white' },
      ],
      '#b81714',
      undefined,
      256,
      180,
    ),
    0,
    0.72,
    0.42,
  );
  for (const dir of [-1, 1]) box(post, 0.87, 1.27, 0.08, 0x69391e, -1.28, 0, dir * 0.19).rotation.x = -dir * 0.24;
  plane(
    post,
    0.8,
    1.07,
    sign(
      [
        { text: '명동다방', size: 55, color: '#fff0ac' },
        { text: '☕', size: 90, color: 'white' },
        { text: '커피  2,000원', size: 36, color: 'white' },
      ],
      '#29352e',
      '#fde4af',
      288,
      380,
    ),
    -1.28,
    0.66,
    0.24,
  ).rotation.x = -0.24;
  obstacles.push({ x: 10, z: -4.4, r: 0.48 }, { x: 9, z: -3.55, r: 0.54 });
  const glow = canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#ffffec');
    grad.addColorStop(0.19, '#ffd89099');
    grad.addColorStop(1, '#ff9c3800');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const leaves = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 5),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }),
    26000,
  );
  const leaf = new THREE.Object3D();
  let count = 0;
  function scatter(x: number, y: number, z: number, size: number) {
    leaf.position.set(x, y, z);
    leaf.rotation.set(Math.PI / 2 + (y > 1 ? rand() * 3 : 0), 0, rand() * 6);
    leaf.scale.set(size, size * 0.68, size);
    leaf.updateMatrix();
    leaves.setMatrixAt(count, leaf.matrix);
    leaves.setColorAt(count++, new THREE.Color().setHSL(0.083 + rand() * 0.062, 0.83, 0.32 + rand() * 0.3));
  }
  for (const z of [-3.7, 8.85]) {
    for (let x = -37; x <= 35; x += 12) {
      const tx = district && z < 0 && x === -1 ? 7.4 : x + (z > 0 ? 3 : 4);
      cyl(world, 0.09, 0.18, 5, 0x493429, tx, 0, z, 12);
      obstacles.push({ x: tx, z, r: 0.28 });
      for (let i = 0; i < 10; i++) {
        const a = rand() * 6.28,
          r = rand() * 1.7,
          h = 3.4 + rand() * 2.5;
        const end = new THREE.Vector3(tx + Math.cos(a) * r, h, z + Math.sin(a) * r);
        const start = new THREE.Vector3(tx, 2.2, z);
        const branch = cyl(world, 0.022, 0.072, end.distanceTo(start), 0x50392b, 0, 0, 0);
        branch.position.lerpVectors(start, end, 0.5);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
        for (let j = 0; j < 150; j++)
          scatter(
            end.x + rand() + rand() - 1,
            h + rand() * 1.4 - 0.5,
            end.z + rand() + rand() - 1,
            0.055 + rand() * 0.105,
          );
      }
      for (let i = 0; i < 220; i++) {
        const lz = z + (rand() - 0.5) * 5;
        scatter(tx + rand() * 9 - 4.5, lz < -3 || lz > 8 ? 0.11 : 0.012, lz, 0.037 + rand() * 0.06);
      }
      const lx = tx - (z < 0 ? 2 : 7);
      cyl(world, 0.046, 0.085, 4.2, 0x282927, lx, 0, z, 12);
      cyl(world, 0.15, 0.19, 0.68, 0x353637, lx, 0, z, 12);
      cyl(world, 0.33, 0.13, 0.51, 0xffe9ae, lx, 4.15, z).material.emissive.setHex(0xffdd99);
      cyl(world, 0.04, 0.43, 0.26, 0x282927, lx, 4.66, z);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      halo.position.set(lx, 4.42, z);
      halo.scale.setScalar(2.5);
      world.add(halo);
      obstacles.push({ x: lx, z, r: 0.21 });
      if (Math.abs(lx) < 10) {
        const light = new THREE.PointLight(0xffba60, 13, 8);
        light.position.set(lx, 4, z);
        world.add(light);
      }
    }
  }
  leaves.count = count;
  world.add(leaves);
  // 상호작용 대상은 개별 메시를 유지하고 나머지 단색 블록은 한 번에 그린다.
  const blocks: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
  world.updateMatrixWorld(true);
  world.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj.geometry instanceof THREE.BoxGeometry &&
      obj.material instanceof THREE.MeshStandardMaterial &&
      !obj.material.map &&
      obj.material !== glass &&
      !obj.material.emissive.getHex() &&
      !obj.parent?.userData.memory &&
      !obj.parent?.userData.spotId
    )
      blocks.push(obj);
  });
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), lambert(0xffffff), blocks.length);
  blocks.forEach((mesh, i) => {
    const { width, height, depth } = mesh.geometry.parameters;
    batch.setMatrixAt(i, mesh.matrixWorld.clone().scale(new THREE.Vector3(width, height, depth)));
    batch.setColorAt(i, mesh.material.color);
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  world.add(batch);
  world.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = obj !== road && !(obj.material instanceof THREE.MeshBasicMaterial);
      obj.receiveShadow = true;
    }
  });
  for (const walker of walkers)
    walker.traverse((o) => {
      o.castShadow = false;
    });
  return { obstacles, targets, walkers, memories, animate: undefined };
}

export function StreetScene({
  spots,
  collected,
  activeId,
  onSelectSpot,
  onLeaveSpot,
  district,
  indoor = false,
  walkRequest = 0,
  onMemory,
}: StreetSceneProps) {
  const jump = useRef<() => void>(() => {});
  const guide = useRef(false);
  useEffect(() => {
    guide.current = indoor && walkRequest > 0;
  }, [indoor, walkRequest]);
  const host = useRef<HTMLDivElement>(null);
  const joyBase = useRef<HTMLDivElement>(null);
  const joyKnob = useRef<HTMLDivElement>(null);
  const latest = useRef({ collected, activeId, onSelectSpot, onLeaveSpot, onMemory });
  const refresh = useRef<() => void>(() => undefined);
  useEffect(() => {
    latest.current = { collected, activeId, onSelectSpot, onLeaveSpot, onMemory };
    refresh.current();
  }, [collected, activeId, onSelectSpot, onLeaveSpot, onMemory]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.prepend(renderer.domElement);
    renderer.domElement.className = styles.canvas;
    const scene = new THREE.Scene();
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const night = district?.time === '18:00';
    const noon = district?.time === '14:00' || district?.time === '낮';
    scene.fog = new THREE.FogExp2(night ? 0x2a324f : noon ? 0xdee7ec : 0xffdcb5, 0.026);
    const sky = canvasTexture(1024, 512, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, night ? '#071125' : '#4277b4');
      grad.addColorStop(0.37, night ? '#252e58' : '#95bed6');
      grad.addColorStop(0.5, night ? '#854b64' : noon ? '#edf1f8' : '#ffdfac');
      grad.addColorStop(1, '#51484a');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      if (!night)
        for (const x of [-34, w - 34]) {
          const elevation = noon ? 150 : 215;
          const sun = g.createRadialGradient(x, elevation, 3, x, elevation, 94);
          sun.addColorStop(0, 'white');
          sun.addColorStop(0.15, '#fff6c4');
          sun.addColorStop(1, '#ffab4900');
          g.fillStyle = sun;
          g.fillRect(0, 0, w, h);
        }
    });
    sky.wrapS = THREE.RepeatWrapping;
    sky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = sky;
    scene.add(new THREE.HemisphereLight(night ? 0x90acff : 0xfff5ed, 0x9c8991, night ? 0.65 : 1.48));
    const sun = new THREE.DirectionalLight(night ? 0xabc5ff : noon ? 0xfff1d1 : 0xffc07a, night ? 0.46 : 3.2);
    sun.position.set(-45, noon ? 33 : 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 0.5, far: 110 });
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.0002;
    if (indoor) {
      sun.position.set(3, 12, 6);
      sun.intensity = 1.85;
      sun.color.setHex(0xf6f8ff);
    }
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 140);
    camera.rotation.order = 'YXZ';
    const { targets, obstacles, walkers, memories, animate } = indoor
      ? buildLaunchHall(scene)
      : buildStreet(scene, district);
    const reflection = new THREE.WebGLCubeRenderTarget(256, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const probe = new THREE.CubeCamera(0.3, 100, reflection);
    probe.position.set(4, 2, 2);
    if (!indoor) probe.update(renderer, scene);
    scene.environment = indoor ? null : reflection.texture;
    scene.environmentIntensity = 0.65;

    // 핀
    const pins = spots.map((spot) => {
      const group = new THREE.Group();
      group.position.set(spot.position[0], spot.position[1], spot.position[2]);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 6), new THREE.MeshBasicMaterial({ color: INK }));
      cone.rotation.x = Math.PI;
      cone.position.y = -0.55;
      group.add(cone);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshBasicMaterial({ color: INK }));
      ball.position.y = -0.1;
      group.add(ball);
      const open = pinLabel(spot.label, false),
        done = pinLabel(spot.label, true);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: open, depthTest: false, transparent: true }));
      label.scale.set(5.4, 1.35, 1);
      label.position.y = 1.25;
      label.renderOrder = 10;
      group.add(label);
      group.userData.spotId = spot.id;
      cone.userData.spotId = spot.id;
      ball.userData.spotId = spot.id;
      label.userData.spotId = spot.id;
      scene.add(group);
      return { spot, group, cone, ball, label, open, done, base: spot.position[1] };
    });
    refresh.current = () => {
      const { collected: got, activeId: current } = latest.current;
      for (const pin of pins) {
        const isDone = got.includes(pin.spot.id);
        const color = isDone || pin.spot.id === current ? STAMP : INK;
        (pin.cone.material as THREE.MeshBasicMaterial).color.setHex(color);
        (pin.ball.material as THREE.MeshBasicMaterial).color.setHex(color);
        (pin.label.material as THREE.SpriteMaterial).map = isDone ? pin.done : pin.open;
      }
    };
    refresh.current();
    const pickables = [...pins.map((pin) => pin.group), ...targets, ...memories];
    const select = (id: StreetSceneSpot['id']) =>
      latest.current.onSelectSpot(id === 'line' ? 'iphone' : id === 'kiosk' ? 'newsstand' : 'postbox');

    // 시점과 입력
    const view = indoor
      ? { x: 0, z: 5.85, yaw: 0, pitch: 0.115, bob: 0 }
      : district
        ? { x: 2.9, z: 2.65, yaw: 0.26, pitch: 0.135, bob: 0 }
        : { x: 20, z: 2.5, yaw: Math.PI / 2, pitch: 0.105, bob: 0 };
    let jumped = false;
    jump.current = () => {
      jumped = true;
      const inside = view.z < -9.2;
      Object.assign(
        view,
        inside
          ? { x: 20, z: 2.5, yaw: Math.PI / 2 - (portrait ? 0.47 : 0), pitch: 0.105 }
          : { x: 10, z: -10.6, yaw: 0, pitch: 0.06 },
      );
      latest.current.onLeaveSpot();
      latest.current.onMemory?.(
        inside ? '' : '분식집에 불이 켜지고 사진관 주인이 손님을 기다립니다. 사람이나 간판을 눌러 보세요.',
      );
    };
    const keys = new Set<string>();
    const joy = { x: 0, y: 0 };
    let hover = false;
    let near: string | null = null;
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) && hover) event.preventDefault();
      if (['w', 's', 'd', 'a', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) guide.current = false;
      keys.add(key);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.key.toLowerCase());
    };
    const onBlur = () => keys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const pointers = new Map<
      number,
      { role: 'look' | 'joy'; sx: number; sy: number; lx: number; ly: number; moved: boolean }
    >();
    const raycaster = new THREE.Raycaster();
    const pick = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1),
        camera,
      );
      const hit = raycaster.intersectObjects(view.z < -10 ? memories : pickables, true)[0];
      let obj: THREE.Object3D | null = hit?.object;
      while (obj) {
        if (obj.userData.memory) {
          latest.current.onMemory?.(obj.userData.memory);
          return null;
        }
        if (obj.userData.spotId) return obj.userData.spotId as StreetSceneSpot['id'];
        obj = obj.parent;
      }
      return null;
    };
    const showJoy = (visible: boolean, x = 0, y = 0) => {
      const base = joyBase.current,
        knob = joyKnob.current;
      if (!base || !knob) return;
      base.style.display = visible ? 'block' : 'none';
      if (visible) {
        base.style.left = `${x - 44}px`;
        base.style.top = `${y - 44}px`;
        knob.style.transform = 'translate(0, 0)';
      }
    };
    const onDown = (event: PointerEvent) => {
      if (event.target !== renderer.domElement) return;
      guide.current = false;
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left,
        y = event.clientY - rect.top;
      const role = event.pointerType === 'touch' && x < rect.width * 0.45 ? 'joy' : 'look';
      pointers.set(event.pointerId, {
        role,
        sx: event.clientX,
        sy: event.clientY,
        lx: event.clientX,
        ly: event.clientY,
        moved: false,
      });
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* 합성 이벤트 등 캡처할 수 없는 포인터는 무시 */
      }
      if (role === 'joy') showJoy(true, x, y);
    };
    const onMove = (event: PointerEvent) => {
      const p = pointers.get(event.pointerId);
      if (!p) return;
      if (p.role === 'look') {
        view.yaw += (event.clientX - p.lx) * 0.0046;
        view.pitch = Math.max(-0.7, Math.min(0.6, view.pitch + (event.clientY - p.ly) * 0.0035));
        if (Math.hypot(event.clientX - p.sx, event.clientY - p.sy) > 6) p.moved = true;
      } else {
        const dx = event.clientX - p.sx,
          dy = event.clientY - p.sy,
          len = Math.min(1, Math.hypot(dx, dy) / 44) || 0;
        const angle = Math.atan2(dy, dx);
        joy.x = Math.cos(angle) * len;
        joy.y = Math.sin(angle) * len;
        if (joyKnob.current) joyKnob.current.style.transform = `translate(${joy.x * 30}px, ${joy.y * 30}px)`;
      }
      p.lx = event.clientX;
      p.ly = event.clientY;
    };
    const onUp = (event: PointerEvent) => {
      const p = pointers.get(event.pointerId);
      if (!p) return;
      pointers.delete(event.pointerId);
      if (p.role === 'joy') {
        joy.x = 0;
        joy.y = 0;
        showJoy(false);
      }
      if (event.type === 'pointerup' && !p.moved && Math.hypot(p.sx - event.clientX, p.sy - event.clientY) < 7) {
        const id = pick(event.clientX, event.clientY);
        if (id) {
          select(id);
        }
      }
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    const onEnter = () => {
      hover = true;
    };
    const onLeave = () => {
      hover = false;
    };
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);

    let portrait = false;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      if (portrait !== w / h < 0.9) {
        portrait = !portrait;
        if (!district && !indoor) view.yaw += portrait ? -0.47 : 0.47;
      }
      camera.aspect = w / h;
      camera.fov = w / h < 0.9 ? 74 : 64;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const elapsed = clock.getDelta(),
        dt = Math.min(elapsed, 0.05),
        t = clock.elapsedTime;
      if (!reduced) animate?.(t);
      walkers.forEach((walker, i) => {
        if (reduced) return;
        const direction = i % 2 ? 1 : -1;
        walker.position.x = direction * (((t * 1.17 + i * 7.1) % 52) - 26);
        const step = Math.sin(t * 6 + i);
        walker.position.y = 0.07 + 0.025 * Math.abs(step);
        for (let j = 0; j < 2; j++) {
          const stride = (j ? 1 : -1) * step;
          const [leg, shoe, arm] = walker.children.slice(j * 3, j * 3 + 3);
          leg.rotation.x = -0.39 * stride;
          leg.position.z = 0.15 * stride;
          shoe.position.z = 0.04 + 0.31 * stride;
          shoe.position.y = 0.115 + 0.07 * Math.max(0, stride);
          arm.rotation.x = 0.4 * stride;
          arm.position.z = -0.12 * stride;
        }
      });
      const wasInside = view.z < BOUNDS.minZ;
      const forward =
        (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - joy.y;
      const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + joy.x;
      const turn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0);
      view.yaw += turn * 1.7 * dt;
      const len = Math.hypot(forward, strafe),
        speed = (keys.has('shift') ? 7 : 4.2) * dt;
      if (len > 0.01) {
        const f = forward / Math.max(1, len),
          s = strafe / Math.max(1, len);
        view.x += (-Math.sin(view.yaw) * f + Math.cos(view.yaw) * s) * speed;
        view.z += (-Math.cos(view.yaw) * f - Math.sin(view.yaw) * s) * speed;
        view.bob += dt * 9;
      }
      for (const o of obstacles) {
        const dx = view.x - o.x,
          dz = view.z - o.z,
          d = Math.hypot(dx, dz),
          min = o.r + 0.35;
        if (d < min && d > 0.001) {
          view.x = o.x + (dx / d) * min;
          view.z = o.z + (dz / d) * min;
        }
      }
      view.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, view.x));
      if (district && wasInside) view.x = THREE.MathUtils.clamp(view.x, 8.65, 11.35);
      const alley = !indoor && district && view.x >= 8.65 && view.x <= 11.35;
      view.z = Math.max(alley ? -28.8 : BOUNDS.minZ, Math.min(BOUNDS.maxZ, view.z));
      if (!wasInside && view.z < BOUNDS.minZ)
        latest.current.onMemory?.('골목 안으로 들어왔다. 분식집 아주머니나 사진관 주인을 눌러 이야기를 들어보세요.');
      if (indoor && guide.current) {
        const blend = reduced ? 1 : 1 - Math.exp(-dt * 5);
        view.x *= 1 - blend;
        view.yaw += Math.atan2(-Math.sin(view.yaw), Math.cos(view.yaw)) * blend;
        view.pitch += (0.05 - view.pitch) * blend;
        view.z = reduced ? -2.5 : Math.max(-2.5, view.z - Math.min(0.6, elapsed * 3.15));
        view.bob += 9 * dt;
        if (view.z <= -2.5) guide.current = false;
      }
      if (indoor) {
        view.x = THREE.MathUtils.clamp(view.x, -1.08, 1.08);
        view.z = THREE.MathUtils.clamp(view.z, -4.42, 9);
      }
      camera.position.set(view.x, EYE + (reduced ? 0 : Math.sin(view.bob) * 0.035), view.z);
      camera.rotation.y = view.yaw;
      camera.rotation.x = view.pitch;
      if (!indoor && district && !jumped && !reduced && t < 1.8) {
        const descent = (1 - t / 1.8) ** 3;
        camera.position.y += descent * 19;
        camera.rotation.x -= descent * 0.97;
      }

      pins.forEach((pin, i) => {
        pin.group.visible = view.z >= -10 && !(indoor && latest.current.activeId === pin.spot.id);
        pin.cone.visible = pin.ball.visible = !indoor;
        pin.group.position.y = pin.base + (reduced ? 0 : Math.sin(t * 2 + i) * 0.16);
        // 멀리서는 읽히게 키우고, 가까이서는 화면을 덮지 않게 줄인다.
        const k = Math.max(0.4, Math.min(1.5, pin.group.position.distanceTo(camera.position) / 14));
        const size = k * (camera.aspect < 1 ? 2.6 : 3.4);
        pin.label.scale.set(size, size / 4, 1);
        pin.label.position.y = 0.26 * size;
        pin.cone.scale.setScalar(0.44 * k);
        pin.cone.position.y = -0.22 * k;
        pin.ball.scale.setScalar(0.44 * k);
      });
      // 근접: 가장 가까운 핀의 반경 안이면 카드를 연다. 반경을 벗어나면(근접으로 열린 경우만) 닫는다.
      let best: StreetSceneSpot | null = null,
        bestDistance = Infinity;
      for (const spot of spots) {
        const d = Math.hypot(view.x - spot.position[0], view.z - spot.position[2]);
        if (d < spot.radius && d < bestDistance) {
          best = spot;
          bestDistance = d;
        }
      }
      const id = best ? best.id : null;
      if (id !== near) {
        const previous = near;
        near = id;
        if (id) select(id);
        else if (previous && latest.current.activeId === previous) latest.current.onLeaveSpot();
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) {
          (material as THREE.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      pins.forEach((pin) => {
        pin.open.dispose();
        pin.done.dispose();
      });
      reflection.dispose();
      sky.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      refresh.current = () => undefined;
    };
  }, [spots, district, indoor]);

  return (
    <div
      ref={host}
      className={styles.scene}
      role="application"
      aria-label={`${indoor ? '잠실실내체육관' : (district?.name ?? '명동') + ' 거리'}. 방향키 또는 WASD로 걷고 드래그로 둘러볼 수 있어요.`}
      tabIndex={0}
    >
      {district && !indoor && (
        <button className={styles.alley} onPointerDown={(e) => e.stopPropagation()} onClick={() => jump.current()}>
          골목 ↔ 큰길
        </button>
      )}
      <div ref={joyBase} className={styles.joyBase} aria-hidden="true">
        <div ref={joyKnob} className={styles.joyKnob} />
      </div>
    </div>
  );
}
