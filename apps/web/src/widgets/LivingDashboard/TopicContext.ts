import { createContext } from 'react';

export type Reading = {
  key:string;
  label:string;
  amount:number;
  unit:string;
  date:string;
  source:string;
};

export type HomeMetric = {
  id:string;
  label:string;
  value:string;
  basis:string;
  tone:string;
  icon:string;
  rank:number;
  reading?:Reading;
};

export type HousingMode = 'sale'|'rent'|'loan';
export type TownMetric = 'fuel'|'commute'|'parking';
export type StockMetric = 'profit'|'revenue'|'disclosure';
export type Conditions = {
  articles?:{fact:string;link:string;basis:string;eventAt:string;dims?:{company?:string[];topic?:string[]}}[];
  stockCode?:string; stockMetric?:StockMetric;
  companies?:Record<string,{company:string;quarter:string;rev?:number|null;op?:number|null;rcept?:string;derived?:boolean;operatingProfitChange?:number|null;revenueChange?:number|null;filings?:{main:number}}>;
  coverage?:{days:number;to:string};
  currency?:"USD"|"JPY"; yenAmount?:number; dollars?:number; exchangeFeeRate?:number; fx?:{fx:number;fxDate:string;fxPrev?:number;fxPrevDate?:string};
  groceries?:{id:string;name:string;unit:string;price:number;regday:string;prevRegday?:string;prevPrice?:number|null;yearAgoPrice?:number|null}[];
  basket?:Record<string,number>;

  townMetric?:TownMetric;
  areas?:Record<string,Conditions['housing']>;
  places?:Record<string,string>;
  previewTown?:(district:string,update:(items:HomeMetric[])=>void)=>()=>void;
  district:string; housingDistrict:string; districts:string[]; housingDistricts:string[];
  mode:HousingMode; principal:number; currentRate:number|null; loanType:'variable'|'fixed'|'none';
  mortgage?:{ecosPrev:number;ecosLatest:number;ecosPrevMonth:string;ecosMonth:string};
  housing?:{salePrevMedian?:number; salePrevMonth?:string; previousDeposit?:number; previousMonth?:string; saleMedian?:number; saleMonth?:string; saleCount?:number; deposit?:number; depositMonth?:string; depositCount?:number};
};
export type DashboardData = {metrics:HomeMetric[]; conditions?:Conditions};
export const TopicContext = createContext<DashboardData & {slot:HTMLElement} | null>(null);
