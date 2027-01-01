// build-living.mjs가 각 mountDashboard 호출에 독립적인 실행 범위를 만든다.
export const { root, signal, onMetrics } = dashboardContext;
export const listen = (target, type, handler) => target.addEventListener(type, handler, { signal });
