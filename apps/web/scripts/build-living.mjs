import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

// 매 진입마다 계산 상태를 새로 만든다. 실행 코드는 Next의 해시가 붙은 청크로 재사용한다.
const folder = 'src/widgets/LivingDashboard';
const template = await readFile(folder + '/dashboard.html', 'utf8');
const styles = await Promise.all(['dashboard', 'detail', 'home', 'personal', 'dialogs'].map(name =>
  readFile(folder + '/styles/' + name + '.css', 'utf8'),
));
styles.push(await readFile('src/shared/ui/navigation/serviceNav.css', 'utf8'));
const markup = '<style>' + styles.join('\n') + '</style>' + template;
await build({
  entryPoints: [folder + '/client/main.js'],
  outfile: folder + '/dashboard.generated.js',
  banner: { js: `export function mountDashboard(dashboardContext) {
    dashboardContext.root.innerHTML = ${JSON.stringify(markup)};` },
  footer: { js: '}' },
  target: 'es2022',
  format: 'iife',
  bundle: true,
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
