// O ditado altera somente o texto em edição. Não faz upload, envio ou download de idiomas.
type Results = ArrayLike<{isFinal:boolean;0?:{transcript:string}}>;
export type LocalVoice = {
  processLocally?:boolean;
  lang:string; continuous:boolean; interimResults:boolean;
  onresult:((event:{resultIndex:number; results:Results})=>void)|null;
  onend:(()=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  start:()=>void; abort:()=>void;
};
export type VoiceConstructor = new()=>LocalVoice;

export function insertDictation(input:HTMLTextAreaElement,phrase:string){
  const text=phrase.trim();
  if(!text||input.disabled||input.readOnly||!input.isConnected)return false;
  const {value,selectionStart:start,selectionEnd:end}=input;
  const left=start&&!/\s$/.test(value.slice(0,start))?' ':'';
  const right=end<value.length&&!/^[\s,.;:!?]/.test(value.slice(end))?' ':'';
  input.setRangeText(left+text+right,start,end,'end');
  input.focus();
  return true;
}

export const unavailable='O ditado local em português está indisponível. Use o microfone do teclado para ditar o texto.';
export function beginDictation(engine:LocalVoice,write:(value:string)=>void,finish:(message?:string)=>void) {
  if (!('processLocally' in engine)) throw Error(unavailable);
  engine.processLocally=true;
  if (engine.processLocally!==true) throw Error(unavailable);
  engine.lang='pt-BR'; engine.continuous=false; engine.interimResults=false;
  let active=true;
  let consumed=0;
  function close(message?:string,abort=false,notify=true) {
    if(!active)return;
    active=false;
    engine.onresult=null; engine.onerror=null; engine.onend=null;
    if(abort)try{engine.abort();}catch{/* já encerrado */}
    if(notify)finish(message);
  }
  engine.onresult=({resultIndex,results})=>{
    if(!active)return;
    for(let i=Math.max(consumed,resultIndex);i<results.length;i++){
      const result=results[i];
      if(!result?.isFinal)continue;
      const phrase=result[0]?.transcript?.trim();
      consumed=i+1;
      if(phrase)write(phrase);
    }
  };
  engine.onerror=({error})=>close(error==='not-allowed'?'O ditado exige permissão para usar o microfone.':
    error==='no-speech'?'Não ouvi a fala. Toque em Ditado para tentar novamente.':unavailable,true);
  engine.onend=()=>close();
  try { engine.start(); } catch { close(undefined,true,false); throw Error(unavailable); }
  return ()=>close(undefined,true,false);
}
