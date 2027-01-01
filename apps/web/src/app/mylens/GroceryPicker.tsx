import { useState } from 'react';
import { Check, Minus, Plus, ShoppingBasket } from 'lucide-react';
import type { Conditions } from '@/widgets/LivingDashboard/TopicContext';
import { basketSummary, validPrice } from './choiceReports';

type Basket = Record<string,number>;
type Props = {
  items: Conditions['groceries'];
  initial?:Basket;
  onCancel?:()=>void;
  save:(basket:Basket)=>boolean;
};
const price = (amount:number)=>amount.toLocaleString('ko-KR')+'원';

export function GroceryPicker({items=[],initial,onCancel,save}:Props) {
  const [basket,setBasket]=useState<Basket>(initial??{});
  const [error,setError]=useState(false);
  const {lines,total,unavailable,dates,comparisonText}=basketSummary(items,basket);
  function update(id:string,quantity:number){
    setError(false);
    setBasket(current=>{
      const next={...current};
      if(quantity>0) next[id]=Math.min(100,quantity);
      else delete next[id];
      return next;
    });
  }
  return <section className="ml-steps ml-groceries">
    <div className="ml-condition-head">
      <h2>장바구니에 무엇을 담을까요?</h2>
      <button onClick={onCancel}>취소</button>
    </div>
    <p>여러 품목을 선택할 수 있어요. 다시 누르면 빠집니다.</p>
    {!items.length && <p role="status">현재 서울 소매가격을 불러올 수 없어요.</p>}
    <div className="ml-grocery-grid" role="group" aria-label="여러 품목 선택">
      {items.map(item=>{
        const count=basket[item.id]??0;
        const active=count>0;
        return <div className="ml-grocery" data-picked={active} key={item.id}>
          <button aria-pressed={active} aria-label={item.name+' '+item.unit+' '+(validPrice(item.price)?price(item.price):'확인 전')} disabled={!validPrice(item.price)}
            onClick={()=>update(item.id,active?0:1)}>
            <span>{item.name}</span>
            {active?<Check size={17}/>:<Plus size={17}/>}
            <small>{item.unit} · {validPrice(item.price)?price(item.price):'확인 전'}</small>
          </button>
          {active && <div className="ml-quantity">
            <button aria-label={item.name+' 수량 줄이기'} onClick={()=>update(item.id,count-1)}><Minus size={15}/></button>
            <input aria-label={item.name+' 수량'} type="number" inputMode="numeric" min={1} max={100} key={count}
              defaultValue={count} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}
              onFocus={e=>e.currentTarget.select()} onBlur={e=>{
                const input=e.currentTarget;
                if(input.value && input.validity.valid) update(item.id,input.valueAsNumber);
                else input.value=String(count);
              }}/>
            <button aria-label={item.name+' 수량 늘리기'} disabled={count>=100} onClick={()=>update(item.id,count+1)}><Plus size={15}/></button>
          </div>}
        </div>;
      })}
    </div>
    {unavailable>0 && <p role="alert">가격을 확인할 수 없는 품목이 {unavailable}개 있어요.
      <button onClick={()=>setBasket(Object.fromEntries(lines.map(x=>[x.id,x.count])))}>해당 품목 빼기</button></p>}
    {!!lines.length && !unavailable && <p role="status">{comparisonText}</p>}
    <div className="ml-basket-total">
      <ShoppingBasket size={23}/>
      <div role="status"><small>{lines.length}품목 · 예상 합계</small>
        <strong>{unavailable?'확인 전':price(total)}</strong>
      </div>
      <button disabled={!Object.keys(basket).length} onClick={()=>setBasket({})}>비우기</button>
      <button className="ml-primary" disabled={!lines.length || !!unavailable}
        onClick={()=>setError(!save(basket))}>{initial?'변경 저장':'이 조건으로 담기'}</button>
    </div>
    {error && <p role="alert">브라우저 저장소를 확인해 주세요.</p>}
    <small>KAMIS 서울 소매가격 · {dates||items[0]?.regday||'기준일 확인 전'} · 표시 단위 기준 최대 100배</small>
  </section>;
}
