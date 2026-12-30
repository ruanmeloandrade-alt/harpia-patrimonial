import {useEffect,useRef} from 'react';
import {beginDictation,insertDictation,unavailable,type VoiceConstructor} from './voiceDraft';

type Props={
  className:string;
  active:boolean;
  busy:boolean;
  draft:{current:HTMLTextAreaElement|null};
  onActive:(active:boolean)=>void;
  onMessage:(message:string)=>void;
};

export function DictationButton({className,active,busy,draft,onActive,onMessage}:Props){
  const cancel=useRef<(()=>void)|null>(null);
  useEffect(()=>()=>{
    cancel.current?.();
    cancel.current=null;
    onActive(false);
  },[onActive]);
  function toggle(){
    if(cancel.current){
      cancel.current();cancel.current=null;onActive(false);return;
    }
    const input=draft.current;
    if(busy||!input||input.disabled)return;
    const host=window as Window & {SpeechRecognition?:VoiceConstructor;webkitSpeechRecognition?:VoiceConstructor};
    const Voice=host.SpeechRecognition??host.webkitSpeechRecognition;
    if(!Voice){onMessage(unavailable);return;}
    onActive(true);
    let done=false;
    try{
      const stop=beginDictation(new Voice(),text=>{
        if(draft.current===input) insertDictation(input,text);
      },message=>{
        done=true;cancel.current=null;onActive(false);
        if(message)onMessage(message);
      });
      if(!done)cancel.current=stop;
    }catch{onActive(false);onMessage(unavailable);}
  }
  const label=active?'Encerrar ditado':'Ditado: transformar fala em texto sem enviar áudio';
  return <button type="button" className={className} disabled={busy&&!active} aria-label={label}
    title={label} aria-pressed={active} onClick={toggle}>{active?'Encerrar ditado':'Ditado'}</button>;
}
