import { matchExpression } from '../../app/integrations/salesBotConditionEvaluator';
import { conditionExpression, validationMatches } from './blockRules';
import { salesBotDelayDurationToMs } from './validation';
import type {SalesBotBlock as Block, SalesBotBlockConfigValue as Value} from './types';

type Row = Record<string,Value>;
const rows=(v:Value|undefined): Row[]=> Array.isArray(v)
 ? v.filter((x):x is Row=> Boolean(x && typeof x==='object' && !Array.isArray(x))) : [];

export type TestOutcome =
 | {kind:'advance';next:string}
 | {kind:'wait';awaiting:{kind:'text'}|{kind:'buttons';blockId:string}}
 | {kind:'delay';ms:number;next:string|null;label:string}
 | {kind:'end'}
 | {kind:'error';message:string};

type TestMessage={from:'bot'|'system';text:string;buttons?:{id:string;label:string}[]};
const error=(message:string):TestOutcome=>({kind:'error',message});
export const stepTo=(id:string|null|undefined):TestOutcome=>id
 ? {kind:'advance',next:id} : error('Não há próximo bloco conectado nesta saída.');

export function previewStep(b:Block,text:string,rotations:Map<string,number>,push:(m:TestMessage)=>void):TestOutcome{
 const c=b.config;
 const next=()=>stepTo(b.nextBlockId);
 const note=(s:string)=>push({from:'system',text:s});
 switch(b.type){
  case 'trigger': return next();
  case 'message':{
   const body=String(c.message??'').trim();
   const buttons=rows(c.buttons).map(r=>({id:String(r.id??''),label:String(r.label??'').trim()}));
   if(!body||buttons.some(x=>!x.id||!x.label))return error('Preencha a mensagem e os botões.');
   push({from:'bot',text:body,buttons});
   return buttons.length?{kind:'wait',awaiting:{kind:'buttons',blockId:b.id}}:next();
  }
  case 'delay':{
   const mode=String(c.pauseMode||'timer');
   if(mode==='customer_reply'){
    note('Aguardando a resposta do cliente.');
    return {kind:'wait',awaiting:{kind:'text'}};
   }
   if(mode!=='timer'){
    const events:Record<string,string>={audio_open:'Áudio aberto',audio_close:'Áudio concluído',video_open:'Vídeo aberto',video_close:'Vídeo concluído',during_business:'Fim do expediente',outside_business:'Início do expediente'};
    if(!events[mode])return error('Evento de pausa desconhecido.');
    push({from:'system',text:'Simular evento',buttons:[{id:mode,label:events[mode]}]});
    return {kind:'wait',awaiting:{kind:'buttons',blockId:b.id}};
   }
   const duration=String(c.duration??'');
   const ms=salesBotDelayDurationToMs(duration);
   if(!ms||!b.nextBlockId)return error('Confira o tempo de espera e a saída da pausa.');
   return {kind:'delay',next:b.nextBlockId,ms,label:duration};
  }
  case 'condition':{
   const rules=rows(c.rules);
   const context={message:text,comment:text};
   const any=c.logic==='any';
   if(!rules.length){
    const expr=String(c.expression??'');
    if(!/^(?:exists\s+)?(?:message|comment)\s/.test(expr))return error('A simulação não usa dados cadastrais de clientes.');
    const result=matchExpression(expr,context);
    if(result.status!=='matched')return error(result.reason);
    return stepTo(result.matched?b.nextBlockId:b.falseNextBlockId);
   }
   let all=true;
   for(const rule of rules){
    if(!['message','comment'].includes(String(rule.field??'message')))return error('Esta condição exige dados cadastrais de cliente que não participam da simulação.');
    const result=matchExpression(conditionExpression(rule),context);
    if(result.status!=='matched')return error(result.reason);
    const matched=rule.operator==='not_contains'?!result.matched:result.matched;
    if(matched && any)return stepTo(b.routes?.[String(rule.id)]??b.nextBlockId);
    all=all && matched;
   }
   return stepTo(!any&&all?b.nextBlockId:b.falseNextBlockId);
  }
  case 'validation':
   if(!text){note('Digite uma resposta para validar.');return {kind:'wait',awaiting:{kind:'text'}}}
   return stepTo(validationMatches(String(c.validationType||''),text,b)?b.nextBlockId:b.falseNextBlockId);
  case 'distribution':{
   const options=rows(c.options);
   if(!options.length)return error('Nenhuma opção de distribuição configurada.');
   const i=(rotations.get(b.id)??Number(c.rotationIndex??0))%options.length;
   if(!options[i])return error('Índice de distribuição inválido.');
   rotations.set(b.id,(i+1)%options.length);
   note('Distribuição · '+String(options[i].label??i+1));
   return stepTo(b.routes?.[String(options[i].id)]);
  }
  case 'finish':note('Atendimento encerrado.');return {kind:'end'};
  case 'chain_flow':note('O fluxo continuaria em outro bot. Fim desta simulação.');return {kind:'end'};
  case 'reaction':note('Reação · '+String(c.emoji||''));return next();
  case 'internal_comment':note('Nota interna · '+String(c.text||''));return next();
  case 'ai_agent':return error('Agentes externos ficam desativados no teste.');
  default:note('Ação simulada · '+b.label+' (sem alteração de dados)');return next();
 }
}
