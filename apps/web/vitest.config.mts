import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// 웹과 공용 도메인의 순수 함수 테스트를 한 번의 Vitest 실행으로 검사한다.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.ts', '../../packages/domain/src/**/*.test.ts'] },
});
