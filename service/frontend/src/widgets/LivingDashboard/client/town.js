import { root, signal } from './scope.js';
import { DATA } from './catalog.js';
import { LIVE_ON, townCache } from './observations.js';
import { state } from './state.js';
import { showToast } from './appearance.js';

function cacheTown(district, town) {
  townCache[district] = town;
  function expire() {
    if (townCache[district] !== town) return;
    const now = Date.now();
    let next = Infinity,
      changed = false;
    for (const key of ['crowd', 'parking', 'fuel']) {
      const item = town[key];
      if (!item?.stale) continue;
      if (!Number.isFinite(item.expiresAt) || item.expiresAt <= now) {
        town[key] = null;
        changed = true;
      } else next = Math.min(next, item.expiresAt);
    }
    if (Number.isFinite(next) && !signal.aborted) {
      const timer = setTimeout(tick, next - now);
      signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    }
    return changed;
  }
  function tick() {
    if (expire()) root.dispatchEvent(new CustomEvent('townchange', { detail: district }));
  }
  expire();
}
async function loadTown(district, force) {
  const info = LIVE_ON && DATA.districts[district];
  if (!info) return;
  const hit = townCache[district];
  if (hit && hit.pending) return;
  if (hit && !force) return;
  townCache[district] = {
    pending: true,
  };
  try {
    const res = await fetch('/mylens/data/town?gu=' + encodeURIComponent(info.code), {
      cache: 'no-store', signal,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    cacheTown(district, await res.json());
  } catch {
    townCache[district] = {
      error: true,
    };
  }
  root.dispatchEvent(new CustomEvent('townchange', { detail: district }));
}
async function refreshTown() {
  const district = state.profile.district;
  if (townCache[district]?.pending) {
    showToast('주차 정보를 확인하고 있어요.');
    return;
  }
  await loadTown(district, true);
  if (district !== state.profile.district) return;
  const parking = townCache[district]?.parking;
  showToast(
    !parking
      ? '주차 빈자리를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'
      : parking.stale
        ? '갱신 중이라 마지막으로 받은 주차 정보를 보여 드려요.'
        : '주차 정보를 확인했어요.',
  );
}
function prefetchTown() {
  if (LIVE_ON) loadTown(state.profile.district, false);
}
export { loadTown, refreshTown, prefetchTown };
