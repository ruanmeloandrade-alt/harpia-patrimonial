export interface StageRule { field:string;operator:string;value:string }
export interface StageWindow { days:number[];from:string;to:string }
type StageConfig=Record<string,unknown>;
const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/;
const fields=/^lead\.(source|assigneeId|email|whatsapp|name|tagIds|customFields\.[a-zA-Z0-9_-]{1,128}|sourceMetadata\.value|sourceMetadata\.utm_(source|medium|campaign|content|term|referrer))$/;

export function configuredConditions(c:StageConfig):StageRule[] {
 if(c.stageRules!==undefined){
  const list=JSON.parse(String(c.stageRules));
  if(!Array.isArray(list)||list.length>30)throw Error('Confira as condições do gatilho.');
  return list;
 }
 return c.conditionField?[{field:String(c.conditionField),operator:String(c.conditionOperator||'equals'),value:String(c.conditionValue??'')}]:[];
}
export function configuredPeriods(c:StageConfig):StageWindow[] {
 if(c.stageWindows!==undefined){
  const list=JSON.parse(String(c.stageWindows));
  if(!Array.isArray(list)||!list.length||list.length>21)throw Error('Confira os períodos do gatilho.');
  return list;
 }
 return c.activeStart&&c.activeEnd?[{days:[0,1,2,3,4,5,6],from:String(c.activeStart),to:String(c.activeEnd)}]:[{days:[1,2,3,4,5],from:'09:00',to:'18:00'}];
}
export function validStageRule(r:StageRule):boolean{
 return Boolean(r&&fields.test(r.field)&&typeof r.value==='string'&&
  (['empty','exists'].includes(r.operator)||
   (['gt','lt'].includes(r.operator)&&r.field==='lead.sourceMetadata.value'&&r.value.trim()&&Number.isFinite(Number(r.value)))||(['equals','not_equals','contains','not_contains'].includes(r.operator)&&r.value.trim())));
}
export function validStageWindow(p:StageWindow):boolean{
 return Boolean(p&&Array.isArray(p.days)&&p.days.length&&p.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&hhmm.test(p.from)&&hhmm.test(p.to)&&p.from!==p.to);
}
export function prepareStageFilters(c:Record<string,string>){
 const result={...c};
 if(c.stageRules!==undefined){
  const rules=configuredConditions(c);
  if(!rules.every(validStageRule))throw Error('Preencha ou remova cada condição incompleta.');
  if(!rules.length){delete result.stageRules;delete result.conditionField;delete result.conditionOperator;delete result.conditionValue}
 }
 if(c.activeMode==='custom'){
  const periods=configuredPeriods(c);
  if(!periods.every(validStageWindow))throw Error('Selecione os dias e horários de cada período.');
  result.stageWindows=JSON.stringify(periods);
 }
 if(result.stageRules!==undefined||result.stageWindows!==undefined||result.sourceId){
  const finalRules=configuredConditions(result);
  if(!finalRules.every(validStageRule))throw Error('Confira cada condição do gatilho.');
  result.stageRules=JSON.stringify(finalRules);
  // Older workers ignore unfamiliar keys. Block their single-condition path on rollback.
  result.conditionField='lead.__stageRulesV2';
  result.conditionOperator='equals';
  result.conditionValue='requires_v2';
 }
 return result;
}
export function stageConditionsMatch(c:StageConfig,source:StageConfig):boolean{
 try{
  const rules=configuredConditions(c);
  return rules.every(rule=>{
   if(!validStageRule(rule))return false;
   let v:unknown=source;
   for(const name of rule.field.split('.')){
    if(v==null||typeof v!=='object'||!Object.prototype.hasOwnProperty.call(v,name)){v=undefined;break}
    v=(v as StageConfig)[name];
   }
   const blank=v===undefined||v===null||v===''||Array.isArray(v)&&!v.length;
   if(rule.operator==='empty')return blank;
   if(rule.operator==='exists')return !blank;
   if(blank)return false;
   const equal=Array.isArray(v)?v.map(String).includes(rule.value):String(v)===rule.value;
   const includes=Array.isArray(v)?equal:String(v).includes(rule.value);
   switch(rule.operator){
    case 'gt':return Number(v)>Number(rule.value);
    case 'lt':return Number(v)<Number(rule.value);
    case 'equals':return equal;
    case 'not_equals':return !equal;
    case 'contains':return includes;
    case 'not_contains':return !includes;
    default:return false;
   }
  });
 }catch{return false}
}
export function stageWindowMatches(c:StageConfig,day:number,now:string):boolean{
 try{
  const list=configuredPeriods(c);
  return hhmm.test(now)&&list.every(validStageWindow)&&list.some(p=>p.from<p.to
   ?p.days.includes(day)&&now>=p.from&&now<=p.to
   :(p.days.includes(day)&&now>=p.from)||(p.days.includes((day+6)%7)&&now<=p.to));
 }catch{return false}
}
export function stageLocalTime(c:StageConfig,timezone:string,date:Date):boolean{
 try{
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:timezone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const part=(field:string)=>parts.find(p=>p.type===field)?.value??'';
  const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(part('weekday'));
  return day>=0&&stageWindowMatches(c,day,part('hour')+':'+part('minute'));
 }catch{return false}
}
