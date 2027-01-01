import type { HomeMetric, Conditions } from './TopicContext';
export function mountDashboard(context: { root: ShadowRoot; signal: AbortSignal; onMetrics: (items:HomeMetric[],conditions:Conditions)=>void }): void;
