import { build } from 'esbuild';

// 한 번의 네트워크 요청으로 대시보드를 실행한다. 순환 참조나 빠진 export는 테스트에서 검증한다.
await build({
  entryPoints: ['src/widgets/LivingDashboard/client/main.js'],
  outfile: 'public/mylens/dashboard.js',
  target: 'es2022',
  format: 'esm',
  bundle: true,
  minify: true,
});

// 기사와 생활경제가 함께 쓰는 웹 컴포넌트는 별도 진입점으로 유지한다.
await build({
  entryPoints: ['src/features/living-economy/cards/index.js'],
  outfile: 'public/mylens/embed/lens-card.js',
  target: 'es2022',
  format: 'iife',
  bundle: true,
  minify: true,
});
