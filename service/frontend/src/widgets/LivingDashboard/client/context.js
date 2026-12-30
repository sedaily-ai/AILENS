import { DATA } from './catalog.js';
import { dateKey, tiles, tileById, eventById, daysBetween, dDay, interpolate } from './format.js';
import { state } from './state.js';

function groupTiles(menu = state.activeMenu) {
  if (menu !== 'home') return tiles.filter((tile) => tile.menu === menu);
  if (state.radarFilter === 'pinned') return state.pins.map((id) => tileById.get(id));
  if (state.radarFilter === 'all') return state.homeTiles;
  return state.homeTiles.filter((tile) => tile.menu === state.radarFilter);
}
function resolveTile(id) {
  return state.currentModels.get(id);
}
function contextValues(context) {
  return Object.assign(
    {},
    context,
    DATA.stocks[context.stockCode],
    DATA.districts[context.district],
    DATA.housing[context.housingDistrict],
    {
      stockTarget: context.stockTargets[context.stockCode],
    },
  );
}
function resolveEvent(event, context = state.profile) {
  if (!event) return null;
  const values = contextValues(context);
  const days = daysBetween(dateKey, event.date);
  return Object.assign({}, event, {
    title: interpolate(event.title, values),
    description: interpolate(event.description, values),
    days,
    dday: dDay(days),
  });
}
function eventForTile(tile, context = state.profile) {
  const id = tile.id === 'housing' ? DATA.housing[context.housingDistrict].eventId : tile.eventId;
  return id ? resolveEvent(eventById.get(id), context) : null;
}
function calendarEvents(context = state.profile) {
  return DATA.events
    .filter((event) => !event.district || event.district === context.housingDistrict)
    .map((event) => resolveEvent(event, context))
    .sort((a, b) => a.date.localeCompare(b.date));
}
export { groupTiles, resolveTile, contextValues, resolveEvent, eventForTile, calendarEvents };
