import {useState,useRef} from 'react';
import type {SalesBotBlock as Block} from './types';
import type {Dispatch,SetStateAction} from 'react';
import {Plus,Minus,Maximize2,Trash2,Copy,Undo2,Play} from 'lucide-react';
import type {SalesBotDefinition} from './types';
import {SalesbotTestPhone} from './SalesbotTestPhone';
import '../agenda/agenda.css';

interface Props {
 active: SalesBotDefinition;
 selected: Set<string>;
 setSelected: (ids:Set<string>)=>void;
 scale:number;
 setScale:Dispatch<SetStateAction<number>>;
 fitToView:()=>void;
 canManage:boolean;
 undo:()=>void;
 undoDepth:number;
 testOpen:boolean;
 setTestOpen:(b:boolean)=>void;
 copyBlocks:(ids:Set<string>)=>void;
 pasteBlocks:()=>void;
 duplicateBlocks:(ids:Set<string>)=>void;
 removeBlocks:(ids:Set<string>)=>void;
}
export function BuilderControls({active,selected,setSelected,scale,setScale,fitToView,canManage,undo,undoDepth,testOpen,setTestOpen,copyBlocks,pasteBlocks,duplicateBlocks,removeBlocks}:Props){
 return <div className="hp-agenda sb-tools-overlay">
{/* Zoom controls */}
 <div className="absolute top-3 right-3 z-10 flex flex-col bg-slate-900/90 border border-slate-700 rounded-md overflow-hidden">
 <button
 className="p-1.5 hover:bg-slate-800"
 onClick={() => setScale((s) => Math.min(2, s + 0.1))}
 title="Zoom +"
 >
 <Plus className="w-3.5 h-3.5" />
 </button>
 <div className="px-1 text-[10px] text-slate-400 text-center border-y border-slate-700">
 {Math.round(scale * 100)}%
 </div>
 <button
 className="p-1.5 hover:bg-slate-800"
 onClick={() => setScale((s) => Math.max(0.25, s - 0.1))}
 title="Zoom -"
 >
 <Minus className="w-3.5 h-3.5" />
 </button>
 <button className="p-1.5 hover:bg-slate-800" onClick={fitToView} title="Centralizar">
 <Maximize2 className="w-3.5 h-3.5" />
 </button>
 </div>

 {/* Botão flutuante "Testar bot", ícone de play (mais intuitivo) */}
				{active && !testOpen && (
					<button
						onClick={() => setTestOpen(true)}
						title="Testar bot (simulação interativa)"
						aria-label="Testar bot"
						className="absolute right-4 z-20 w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-xl ring-2 ring-emerald-300/60 grid place-items-center transition-transform hover:scale-105"
						style={{ bottom: `${Math.round(130 * Math.min(1.4, Math.max(0.5, scale))) + 20}px` }}
					>
						<Play className="w-5 h-5 fill-current" strokeWidth={0} />
					</button>
				)}

				{/* Desfazer (Ctrl + Z): pilha volátil, some ao fechar o bot */}
				{active && canManage && !testOpen && (
<button onClick={undo}
						disabled={undoDepth === 0}
						title={undoDepth ? `Desfazer última ação (Ctrl + Z) — ${undoDepth} disponíve${undoDepth > 1 ? "is" : "l"}` : "Nada para desfazer"}
						aria-label="Desfazer"
						className="absolute right-4 z-20 w-11 h-11 rounded-full bg-slate-900/95 border border-slate-700 text-slate-200 shadow-xl grid place-items-center transition-transform hover:scale-105 hover:bg-slate-800 disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed"
						style={{ bottom: `${Math.round(130 * Math.min(1.4, Math.max(0.5, scale))) + 76}px` }}
					>
						<Undo2 className="w-5 h-5" />
					</button>
				)}

				{/* Ações em massa: aparece quando há blocos selecionados (Ctrl + arrastar) */}
				{active && canManage && selected.size > 0 && !testOpen && (
					<div
						className="absolute right-[68px] z-20 max-w-[calc(100%-82px)] overflow-x-auto flex items-center gap-1 rounded-full bg-slate-900/95 border border-slate-700 shadow-xl px-2 py-1.5"
						style={{ bottom: `${Math.round(130 * Math.min(1.4, Math.max(0.5, scale))) + 20}px` }}
					>
						<span className="text-[11px] text-slate-300 px-1.5 whitespace-nowrap">
							{selected.size} selecionado{selected.size > 1 ? "s" : ""}
						</span>
						<button
							onClick={() => duplicateBlocks(selected)}
							title="Duplicar selecionados (Ctrl + D)"
							className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-primary hover:bg-primary/90 text-white"
						>
							<Copy className="w-3.5 h-3.5" /> Duplicar
						</button>
						<button
							onClick={() => void copyBlocks(selected)}
							title="Copiar selecionados (Ctrl + C) — cole em outro fluxo com Ctrl + V"
							className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-slate-700 hover:bg-slate-600 text-white"
						>
							<Copy className="w-3.5 h-3.5" /> Copiar
						</button>
						<button
							onClick={() => void pasteBlocks()}
							title="Colar blocos copiados (Ctrl + V)"
							className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-slate-700 hover:bg-slate-600 text-white"
						>
							Colar
						</button>
						<button
							onClick={() => removeBlocks(selected)}
							title="Excluir selecionados (Delete)"
							className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white"
						>
							<Trash2 className="w-3.5 h-3.5" /> Excluir
						</button>
						<button
							onClick={() => setSelected(new Set())}
							title="Limpar seleção (Esc)"
							className="text-[11px] px-2 py-1 rounded-full text-slate-400 hover:text-slate-200"
						>
							Limpar
						</button>
					</div>
				)}



 {/* Simulador de conversa (fica sobre o mapa) */}
 <SalesbotTestPhone open={testOpen} onClose={() => setTestOpen(false)} bot={active} />

 </div>
}

const BLOCK_W=430,BLOCK_H_EST=180;
export function Minimap({
 blocks,
 bbox,
 pan,
 scale,
 canvasRef,
 onJump,
}: {
 blocks: Block[];
 bbox: { x: number; y: number; w: number; h: number };
 pan: { x: number; y: number };
 scale: number;
 canvasRef: React.RefObject<HTMLDivElement | null>;
 onJump: (wx: number, wy: number) => void;
}) {
 const [hover, setHover] = useState(false);
 const ref = useRef<HTMLDivElement>(null);
 const draggingRef = useRef(false);
  // Minimap acompanha o zoom do canvas (encolhe quando dá zoom out, cresce no zoom in)
  const zoomFactor = Math.min(1.4, Math.max(0.5, scale));
  const baseW = 180 * zoomFactor;
  const baseH = 130 * zoomFactor;
  const w = hover? baseW * 1.33: baseW;
  const h = hover? baseH * 1.31: baseH;
 const sx = w / bbox.w;
 const sy = h / bbox.h;
 const s = Math.min(sx, sy);

 // Visible viewport in world space
 const rect = canvasRef.current?.getBoundingClientRect();
 const viewW = rect? rect.width / scale: 0;
 const viewH = rect? rect.height / scale: 0;
 const viewX = -pan.x / scale;
 const viewY = -pan.y / scale;

 function jumpTo(e: React.MouseEvent | MouseEvent) {
 if (!ref.current) return;
 const r = ref.current.getBoundingClientRect();
 const mx = e.clientX - r.left;
 const my = e.clientY - r.top;
 // Centraliza a viewport no ponto clicado
 const wx = bbox.x + mx / s - viewW / 2;
 const wy = bbox.y + my / s - viewH / 2;
 onJump(wx + viewW / 2, wy + viewH / 2);
 }

 function handleMouseDown(e: React.MouseEvent) {
 e.stopPropagation();
 e.preventDefault();
 draggingRef.current = true;
 jumpTo(e);
 const move = (ev: MouseEvent) => {
 if (!draggingRef.current) return;
 jumpTo(ev);
 };
 const up = () => {
 draggingRef.current = false;
 window.removeEventListener("mousemove", move);
 window.removeEventListener("mouseup", up);
 };
 window.addEventListener("mousemove", move);
 window.addEventListener("mouseup", up);
 }

 return (
 <div
 ref={ref}
 onMouseEnter={() => setHover(true)}
 onMouseLeave={() => setHover(false)}
 onMouseDown={handleMouseDown}
 style={{ width: w, height: h }}
 className="absolute bottom-3 right-3 z-10 bg-slate-900/95 border border-slate-700 rounded-md overflow-hidden transition-[width,height] duration-200 cursor-grab active:cursor-grabbing shadow-xl select-none"
 >
 <div className="relative w-full h-full">
 {blocks.map((b) => (
 <div
 key={b.id}
 className="absolute bg-slate-400/60 rounded-sm"
 style={{
 left: ((b.x?? 0) - bbox.x) * s,
 top: ((b.y?? 0) - bbox.y) * s,
 width: Math.max(2, BLOCK_W * s),
 height: Math.max(2, BLOCK_H_EST * s),
 }}
 />
 ))}
 <div
 className="absolute border border-sky-400/80 bg-sky-400/5 pointer-events-none rounded-sm"
 style={{
 left: (viewX - bbox.x) * s,
 top: (viewY - bbox.y) * s,
 width: viewW * s,
 height: viewH * s,
 }}
 />
 </div>
 </div>
 );
}
