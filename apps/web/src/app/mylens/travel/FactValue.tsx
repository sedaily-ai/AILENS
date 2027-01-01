import type { TravelFact } from '../reports';
import { todayKST, type City } from './trip';
import { useForecast } from './useForecast';
import type { regions } from './forecast';

function Weather({city}:{city:keyof typeof regions}) {
  const data = useForecast(city,todayKST());
  const slot = data?.slots[0];
  if (!slot) return <b>{data===undefined?'조회 중':'예보 조회 불가'}</b>;
  const start = Number(slot.at.slice(11,13));
  return <b>{slot.pop}%<small>{slot.at.slice(5,10)} {start}–{start+6}시 JST</small></b>;
}

export function FactValue({fact,city}:{fact:TravelFact;city:City}) {
  if (fact.id==='fuji') return <Weather city="fuji"/>;
  if (fact.id==='rain' && city!=='seoul') return <Weather key={city} city={city}/>;
  return <b>{fact.value}</b>;
}
