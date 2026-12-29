import { useEffect, useRef, useState } from "react";
import {Search,X} from "lucide-react";
import type {SalesBotBlockType,SalesBotBlock} from "./types";

const catalog: { kind: SalesBotBlockType|"jump";label:string;color:string;desc:string }[]=[
 { kind: "message", label: "Enviar mensagem", color: "bg-emerald-500", desc: "Envia uma mensagem para o cliente." },
 { kind: "reaction", label: "Reação", color: "bg-pink-500", desc: "Reage com emoji (só WhatsApp Web)." },
 { kind: "internal_comment", label: "Mensagem interna", color: "bg-slate-400", desc: "Cria uma nota interna para a equipe. O lead não vê." },
 { kind: "delay", label: "Pausar", color: "bg-amber-500", desc: "Aguarda antes do próximo passo." },
 { kind: "action", label: "Ação", color: "bg-green-500", desc: "Executa uma ação no CRM." },
 { kind: "condition", label: "Condição", color: "bg-yellow-500", desc: "Se/então: ramifica o fluxo." },
 { kind: "validation", label: "Validação", color: "bg-orange-500", desc: "Confere o que o cliente respondeu." },
 { kind: "jump", label: "Outra etapa", color: "bg-indigo-500", desc: "Pula para outro bloco deste bot." },
 { kind: "chain_flow", label: "Iniciar Salesbot", color: "bg-sky-500", desc: "Inicia outro salesbot." },
 { kind: "distribution", label: "Distribuição", color: "bg-cyan-500", desc: "Divide os leads em ordem, sem pular ninguém." },
 { kind: "finish", label: "Encerrar bot", color: "bg-rose-500", desc: "Finaliza o fluxo neste ponto." },
];

export function BlockPicker({onPick,onClose,onJump,blocks,source,replacing=false}:{
 replacing?:boolean;
 onPick:(type:SalesBotBlockType,label:string)=>void;
 onClose:()=>void;
 onJump:(id:string)=>void;
 blocks:SalesBotBlock[];
 source:string;
}){
 const [q,setQ]=useState("");
 const [jump,setJump]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[]);
 const filtered=catalog.filter((b)=>(!replacing||b.kind!=="jump")&&b.label.toLowerCase().includes(q.toLowerCase()));
 const options=blocks.filter(b=>b.id!==source&&b.type!=="trigger");
 return <dialog ref={dialog} className="hp-agenda hp-block-picker" aria-label="Adicionar bloco"
  onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  {jump?<div className="bg-slate-900 text-white border border-slate-700 rounded-lg w-[440px] max-w-full p-4 space-y-3">
    <label className="block text-sm">Outra etapa
     <select autoFocus className="control" value="" onChange={e=>{if(e.target.value)onJump(e.target.value)}}>
      <option value="">Selecione o bloco de destino...</option>
      {options.map(b=><option key={b.id} value={b.id}>{blocks.indexOf(b)} · {b.label}</option>)}
     </select>
    </label>
    {!options.length&&<p className="text-sm">Adicione outro bloco para conectar esta saída.</p>}
    <button type="button" onClick={()=>setJump(false)}>Voltar</button>
   </div>:
 <div
 className="bg-slate-900 border border-slate-700 rounded-lg w-[440px] max-w-full max-h-[80vh] flex flex-col overflow-hidden shadow-2xl"
 onClick={(e) => e.stopPropagation()}
 >
 <div className="p-3 border-b border-slate-800 flex items-center justify-between">
 <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
 Adicionar bloco
 </div>
 <button onClick={onClose} aria-label="Fechar" className="text-slate-400 hover:text-white">
 <X className="w-4 h-4" />
 </button>
 </div>
 <div className="p-2 border-b border-slate-800">
 <div className="relative">
 <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
 <input
 autoFocus
 value={q}
 onChange={(e) => setQ(e.target.value)}
 placeholder="Buscar bloco..."
 className="w-full bg-slate-800 text-white border border-slate-700 rounded pl-7 pr-2 py-1.5 text-xs"
 />
 </div>
 </div>
 <div className="overflow-y-auto p-2 space-y-1">
 {filtered.map((b) => {
  return (
  <button
  key={b.kind}
  onClick={() => b.kind==="jump" ? setJump(true) : onPick(b.kind,b.label)}
  className="w-full flex items-start gap-2 text-left px-2 py-2 rounded text-xs hover:bg-slate-800"
  >
  <span className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${b.color}`} />
  <span className="min-w-0 flex-1">
   <span className="flex items-center gap-1.5">
    <span className="font-medium text-slate-100">{b.label}</span>

   </span>
   <span className="block text-slate-300 text-[11px] leading-snug mt-0.5">{b.desc}</span>
  </span>
  </button>

 );
 })}
 </div>
 </div>
  }
 </dialog>;
}
