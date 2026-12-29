import {createContext,useContext} from 'react';
export type KpiCardData={kpi_key:string;label:string;value:number;unit:"currency_brl"|"count"|"percent"|"duration_min";source_label:string};
export type KpiCatalogGroup={source:string;label:string;connected:boolean;comingSoon?:boolean;items:{id:string;label:string;description:string;group?:string}[]};
export const Indicators=createContext<KpiCardData[]>([]);
export const useCards=()=>useContext(Indicators);
export function groupCards(cards:KpiCardData[]):KpiCatalogGroup[]{
 return ['CRM','Imóveis'].flatMap((label,i)=>{
   const items=cards.filter(c=>c.source_label===label).map(c=>({id:c.kpi_key,label:c.label,description:formatKpiValue(c.value,c.unit)}));
   return items.length?[{source:i?'catalog':'crm',label,connected:true,items}]:[];
 });
}
export function formatKpiValue(n:number,unit:string){
 return n.toLocaleString('pt-BR',unit==='currency_brl'?{style:'currency',currency:'BRL'}:unit==='percent'?{style:'percent',maximumFractionDigits:2}:{maximumFractionDigits:2});
}
