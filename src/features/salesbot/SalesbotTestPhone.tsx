import { useEffect, useMemo, useRef, useState } from "react";
import { Play, RotateCcw, X, Send, MessageCircle } from "lucide-react";
import type { SalesBotDefinition as Salesbot, SalesBotBlock as Block } from './types';
import { previewStep } from './previewStep';

type ChatMsg = {
  id: string;
  from: "bot" | "user" | "system" | "error";
  text: string;
  buttons?: { id: string; label: string; optionId?: string }[];
  media?: { kind: string; filename: string }[];
};

type Awaiting = null | { kind: "text" } | { kind: "buttons"; blockId: string } | { kind: "timer" };

type PendingTimer = { untilMs: number; totalMs: number; next: string | null; label: string };

const CRONO_UNIT_MS: Record<string, number> = {
  seg: 1000,
  min: 60_000,
  horas: 3_600_000,
  dias: 86_400_000,
  semanas: 7 * 86_400_000,
  meses: 30 * 86_400_000,
  anos: 365 * 86_400_000,
};

function formatDuracao(ms: number): string {
  if (ms <= 0) return "0s";
  const parts: string[] = [];
  let rest = ms;
  const units: Array<[string, number]> = [
    ["a", CRONO_UNIT_MS.anos], ["mês", CRONO_UNIT_MS.meses], ["sem", CRONO_UNIT_MS.semanas],
    ["d", CRONO_UNIT_MS.dias], ["h", CRONO_UNIT_MS.horas], ["min", CRONO_UNIT_MS.min], ["s", CRONO_UNIT_MS.seg],
  ];
  for (const [label, mult] of units) {
    const q = Math.floor(rest / mult);
    if (q > 0) { parts.push(`${q}${label}`); rest -= q * mult; }
    if (parts.length === 2) break;
  }
  return parts.join(" ") || "0s";
}

interface Props {
  open: boolean;
  onClose: () => void;
  bot: Salesbot | null;
}

const MAX_STEPS = 200; // fusível anti-loop dentro de um mesmo tick

export function SalesbotTestPhone({ open, onClose, bot }: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [currentBlockId, setCurrentBlockId] = useState<string | null>(null);
  const [awaiting, setAwaiting] = useState<Awaiting>(null);
  const [ended, setEnded] = useState(false);
  const [input, setInput] = useState("");
  const [started, setStarted] = useState(false);
  const [initialText, setInitialText] = useState("");
  const lastUserMsg = useRef<string>("");
  useEffect(() => { setInitialText(""); }, [open, bot?.id]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rrCounters = useRef<Map<string, number>>(new Map());
  const [pendingTimer, setPendingTimer] = useState<PendingTimer | null>(null);
  const [, setTick] = useState(0);

  const blocksById = useMemo(() => {
    const m = new Map<string, Block>();
    if (bot) for (const b of bot.blocks) m.set(b.id, b);
    return m;
  }, [bot]);

  // Relógio do cronômetro: conta o tempo real e libera o fluxo ao vencer.
  useEffect(() => {
    if (!pendingTimer) return;
    const id = window.setInterval(() => {
      if (Date.now() >= pendingTimer.untilMs) {
        window.clearInterval(id);
        finishTimer(pendingTimer, "concluído");
      } else {
        setTick((t) => t + 1);
      }
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTimer]);

  function finishTimer(t: PendingTimer, motivo: "concluído" | "pulado") {
    setPendingTimer(null);
    setAwaiting(null);
    pushMsg({
      from: "system",
      text: motivo === "pulado"
        ? `Espera de ${formatDuracao(t.totalMs)} pulada no teste — na conversa real o bot espera o tempo todo.`
        : `Cronômetro de ${formatDuracao(t.totalMs)} concluído. Seguindo o fluxo.`,
    });
    if (t.next) runFrom(t.next);
    else { setEnded(true); setCurrentBlockId(null); }
  }

  useEffect(() => {
    if (!open) {
      // reset ao fechar
      setStarted(false);
      setMessages([]);
      setCurrentBlockId(null);
      setAwaiting(null);
      setPendingTimer(null);
      setEnded(false);
      setInput("");
      lastUserMsg.current = "";
    }
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" });
  }, [messages]);

  function pushMsg(m: Omit<ChatMsg, "id">) {
    setMessages((prev) => [...prev, { ...m, id: `m-${prev.length}-${Math.random().toString(36).slice(2, 6)}` }]);
  }

  function fail(text: string) {
    pushMsg({ from: "error", text });
    setEnded(true);
    setAwaiting(null);
    setCurrentBlockId(null);
  }

  function start() {
    setStarted(true);
    setMessages([]);
    setEnded(false);
    setAwaiting(null);
    const firstText = initialText.trim();
    lastUserMsg.current = firstText;
    if (firstText) pushMsg({ from: "user", text: firstText });
    if (!bot) {
      fail("Nenhum bot selecionado.");
      return;
    }
    const startId=bot.blocks.find(b=>b.type==='trigger')?.nextBlockId ?? (bot.blocks.some(b=>b.type==='trigger')?null:bot.blocks[0]?.id);
    if (!startId) {
      fail("Este bot não tem um bloco inicial conectado ao Start.");
      return;
    }
    if (!blocksById.get(startId)) {
      fail(`Bloco inicial (${startId}) não existe mais no fluxo.`);
      return;
    }
    runFrom(startId);
  }

  function reset() {
    setStarted(false);
    setInput('');
    setMessages([]);
    setEnded(false);
    setAwaiting(null);
    setPendingTimer(null);
    setCurrentBlockId(null);
    lastUserMsg.current = "";
  }

  /** Loop de execução, avança de bloco em bloco até parar em input do
   * usuário, encerrar, ou dar erro. */
  function runFrom(startId: string) {
    let steps = 0;
    let cursor: string | null = startId;
    while (cursor && steps < MAX_STEPS) {
      steps++;
      const b = blocksById.get(cursor);
      if (!b) {
        fail(`Bloco "${cursor}" não encontrado (fluxo quebrado).`);
        return;
      }
      const outcome = previewStep(b,lastUserMsg.current,rrCounters.current,pushMsg);
      if (outcome.kind === "wait") {
        setCurrentBlockId(b.id);
        setAwaiting(outcome.awaiting);
        return;
      }
      if (outcome.kind === "delay") {
        setCurrentBlockId(b.id);
        setAwaiting({ kind: "timer" });
        setPendingTimer({
          untilMs: Date.now() + outcome.ms,
          totalMs: outcome.ms,
          next: outcome.next,
          label: outcome.label,
        });
        return;
      }
      if (outcome.kind === "end") {
        setCurrentBlockId(null);
        setAwaiting(null);
        setEnded(true);
        return;
      }
      if (outcome.kind === "error") {
        fail(outcome.message);
        return;
      }
      cursor = outcome.next;
    }
    if (steps >= MAX_STEPS) {
      fail("Loop detectado: mais de " + MAX_STEPS + " blocos em sequência sem parar.");
    }
  }

  function submitText() {
    const txt = input.trim();
    if (!txt || ended) return;
    setInput("");
    lastUserMsg.current = txt;
    pushMsg({ from: "user", text: txt });
    if (!currentBlockId) return;
    // Se o bloco atual é enviar-mensagem esperando texto, avança pelo nextBlockId.
    const b = blocksById.get(currentBlockId);
    if (!b) {
      fail("Bloco atual desapareceu do fluxo.");
      return;
    }
    setAwaiting(null);
    const nextId = b.type==='validation'?b.id:b.nextBlockId;
    if (!nextId) {
      fail("Você respondeu, mas este bloco não tem próximo passo conectado.");
      return;
    }
    runFrom(nextId);
  }

  function clickButton(btnId: string, label: string, _optionId?: string) {
    if (ended || awaiting?.kind !== 'buttons' || awaiting.blockId!==currentBlockId) return;
    if(currentBlockId&&blocksById.get(currentBlockId)?.type==='message')lastUserMsg.current = label;
    pushMsg({ from: "user", text: label });
    const b = currentBlockId ? blocksById.get(currentBlockId) : null;
    if (!b) return;
    setAwaiting(null);
    const target=b.type==='delay'?b.nextBlockId:b.routes?.[btnId];
    if(!target){ fail('Esta opção não está conectada a um próximo bloco.');return; }
    runFrom(target);
  }

  if (!open) return null;

  return (
    <div aria-label="Testar bot" role="dialog" className="absolute right-3 top-14 bottom-3 z-40 w-[340px] max-w-[85vw] flex flex-col rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl overflow-hidden">
      {/* Header do "celular" */}
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800">
        <div className="w-8 h-8 rounded-full bg-emerald-500/20 grid place-items-center text-emerald-400">
          <MessageCircle className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-slate-200 truncate">
            {bot?.name ?? "Salesbot"}
          </div>
          <div className="text-[10px] text-slate-500">
            {started ? (ended ? "Encerrado" : pendingTimer ? "Em pausa (cronômetro)..." : awaiting ? "Aguardando você..." : "Executando...") : "Pronto para testar"}
          </div>
        </div>
        {started && (
          <button
            onClick={reset}
            title="Reiniciar teste"
            className="w-7 h-7 grid place-items-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          onClick={onClose}
          title="Fechar"
          className="w-7 h-7 grid place-items-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Chat */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto bg-slate-900/40 px-2 py-3 space-y-2">
        {!started && (
          <div className="min-h-full flex flex-col items-center justify-center gap-3 text-center px-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 grid place-items-center text-emerald-400">
              <Play className="w-6 h-6" />
            </div>
            <div className="text-xs text-slate-300">
              Simule uma conversa real com o bot que você acabou de programar.
              Cada resposta sua percorre o fluxo de verdade. Se algum bloco
              não estiver conectado, o erro aparece aqui.
            </div>
            <label className="block w-full text-left text-xs text-slate-200">
              Mensagem inicial do cliente (opcional)
              <textarea data-harpia-initial-message="" rows={3} maxLength={4096}
                value={initialText} onChange={(e) => setInitialText(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Cole aqui a mensagem do anúncio"
                className="mt-1.5 block w-full resize-y rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-2 text-sm text-white placeholder:text-slate-400" />
              <span className="mt-1.5 block text-[11px] text-slate-400">Só para a simulação. Nenhuma mensagem será enviada.</span>
            </label>
            <button
              onClick={start}
              className="mt-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              Iniciar teste
            </button>
          </div>
        )}

        {messages.map((m,index) => (
          <MessageBubble key={m.id} m={m} onClickButton={clickButton} disabled={ended||index!==messages.length-1||awaiting?.kind!=='buttons'} />
        ))}

        {pendingTimer && (
          <div className="mx-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2">
            <div className="text-[11px] text-amber-200 font-semibold">
              ⏱ Cronômetro rodando — {formatDuracao(pendingTimer.totalMs)}
            </div>
            <div className="text-[10px] text-amber-100/80 mt-0.5">
              Faltam {formatDuracao(Math.max(0, pendingTimer.untilMs - Date.now()))} para o bot seguir o fluxo.
            </div>
            <button
              type="button"
              onClick={() => finishTimer(pendingTimer, "pulado")}
              className="mt-1.5 px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-[10px] font-semibold"
            >
              Pular espera e avançar
            </button>
          </div>
        )}

        {ended && started && (
          <div className="text-center pt-2">
            <button
              onClick={start}
              className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300"
            >
              <RotateCcw className="w-3 h-3" /> Rodar novamente
            </button>
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-slate-800 bg-slate-900 px-2 py-2">
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitText();
            }}
            disabled={!started || ended || awaiting?.kind !== "text"}
            placeholder={
              !started
                ? "Clique em Iniciar teste"
                : ended
                  ? "Teste encerrado"
                  : awaiting?.kind === "buttons"
                    ? "Escolha uma opção acima"
                    : awaiting?.kind === "text"
                      ? "Digite sua resposta..."
                      : "..."
            }
            className="flex-1 bg-slate-800 border border-slate-700 rounded-full px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 disabled:opacity-50"
          />
          <button
            onClick={submitText}
            disabled={!started || ended || awaiting?.kind !== "text" || !input.trim()}
            className="w-8 h-8 grid place-items-center rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  m,
  onClickButton,
  disabled,
}: {
  m: ChatMsg;
  onClickButton: (id: string, label: string, optionId?: string) => void;
  disabled: boolean;
}) {
  if (m.from === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-emerald-600 text-white px-3 py-1.5 text-xs whitespace-pre-wrap">
          {m.text}
        </div>
      </div>
    );
  }
  if (m.from === "system") {
    return (
      <div className="flex flex-col items-center">
        <div className="max-w-[92%] rounded-md bg-slate-800/60 border border-slate-700 text-slate-300 px-2 py-1 text-[10px] italic whitespace-pre-wrap">
          {m.text}
        </div>
        {m.buttons && (
          <div className="w-full flex flex-wrap gap-1 justify-center mt-1">
            {m.buttons.map((btn) => (
              <button
                key={btn.id}
                onClick={() => onClickButton(btn.id, btn.label, btn.optionId)}
                disabled={disabled}
                className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-[11px] text-slate-100 disabled:opacity-40"
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (m.from === "error") {
    return (
      <div className="flex justify-center">
        <div className="max-w-[92%] rounded-md bg-rose-900/40 border border-rose-700/60 text-rose-200 px-2 py-1.5 text-[11px] whitespace-pre-wrap">
          ⚠ {m.text}
        </div>
      </div>
    );
  }
  // bot
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-800 text-slate-100 px-3 py-1.5 text-xs whitespace-pre-wrap">
        {m.text}
      </div>
      {m.media && m.media.length > 0 && (
        <div className="max-w-[85%] flex flex-col gap-1">
          {m.media.map((mm, i) => (
            <div key={i} className="text-[10px] text-slate-400 italic bg-slate-800/60 border border-slate-700 rounded px-2 py-1">
              📎 {mm.kind}: {mm.filename}
            </div>
          ))}
        </div>
      )}
      {m.buttons && m.buttons.length > 0 && (
        <div className="max-w-[85%] flex flex-wrap gap-1">
          {m.buttons.map((btn) => (
            <button
              key={btn.id}
              onClick={() => onClickButton(btn.id, btn.label, btn.optionId)}
              disabled={disabled}
              className="px-2 py-1 rounded-full bg-slate-700 hover:bg-slate-600 text-[11px] text-slate-100 disabled:opacity-40"
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
