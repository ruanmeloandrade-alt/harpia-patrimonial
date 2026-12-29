import {useEffect,useRef,useState} from 'react';
import {Download,Paperclip,Pause,Play,X} from 'lucide-react';
import type {MessageAttachment,MessageType} from './domain';
import {requireSupabase} from '../../core/supabase/client';
import {inboxFilePath} from './inboxFilePath';

const EMOJI_SET = [
  "😀",
  "😁",
  "😂",
  "🤣",
  "😊",
  "😍",
  "😘",
  "🥰",
  "😎",
  "🤩",
  "🤔",
  "🙃",
  "😅",
  "😉",
  "😋",
  "😜",
  "😬",
  "😏",
  "😴",
  "🤤",
  "👍",
  "👎",
  "👏",
  "🙌",
  "🙏",
  "👌",
  "💪",
  "🤝",
  "👋",
  "✌️",
  "❤️",
  "🧡",
  "💛",
  "💚",
  "💙",
  "💜",
  "🖤",
  "🤍",
  "💔",
  "💯",
  "🔥",
  "✨",
  "🎉",
  "🎊",
  "🚀",
  "⭐",
  "⚡",
  "☀️",
  "🌧️",
  "🌈",
  "💰",
  "💸",
  "📈",
  "📉",
  "📊",
  "🛒",
  "🏷️",
  "💳",
  "🧾",
  "🪙",
  "📞",
  "📱",
  "💬",
  "📩",
  "📧",
  "📌",
  "📎",
  "📅",
  "⏰",
  "✅",
];
export function EmojiPicker({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div
        className="absolute bottom-16 left-4 z-30 w-72 rounded-lg border shadow-2xl p-2 grid grid-cols-8 gap-0.5"
        style={{ backgroundColor: "var(--chat-panel)", borderColor: "var(--chat-divider)" }}
      >
        {EMOJI_SET.map((e) => (
          <button
            key={e} aria-label={"Inserir " + e}
            type="button"
            onClick={() => onPick(e)}
            className="h-8 w-8 rounded hover:bg-white/10 text-lg leading-none flex items-center justify-center"
          >
            {e}
          </button>
        ))}
      </div>
    </>
  );
}

function WhatsAppAudio({
  src,
  mime,
  mine,
  fallbackSeconds, onError,
}: {
  src?: string;
  mime?: string;
  mine: boolean;
  fallbackSeconds?: number; onError?:()=>void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<number>(fallbackSeconds ?? 0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrent(a.currentTime || 0);
    const onLoaded = () => {
      if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration);
    };
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
    };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onLoaded);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onLoaded);
      a.removeEventListener("ended", onEnd);
    };
  }, [src]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      a.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  const fmt = (s: number) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const bars = 28;

  return (
    <div
      className="flex items-center gap-3 min-w-[240px] max-w-full rounded-full px-2 py-1"
      style={{ backgroundColor: mine ? "var(--chat-audio-control)" : "var(--chat-panel-hover)" }}
    >
      <button
        type="button"
        onClick={toggle}
        disabled={!src}
        aria-label={playing ? "Pausar" : "Reproduzir"}
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 disabled:opacity-60"
        style={{ backgroundColor: "var(--chat-accent)", color: "#fff" }}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-[1px]" />}
      </button>
      <div
        className="flex-1 h-6 flex items-center gap-[2px] cursor-pointer"
        onClick={(e) => {
          const a = audioRef.current;
          if (!a || !duration) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          a.currentTime = ratio * duration;
          setCurrent(a.currentTime);
        }}
      >
        {Array.from({ length: bars }).map((_, i) => {
          const active = (i / bars) * 100 <= pct;
          const h = 5 + ((i * 13) % 14);
          return (
            <span
              key={i}
              className="block w-[3px] rounded-full transition-colors"
              style={{
                height: `${h}px`,
                backgroundColor: active ? "var(--chat-accent)" : "var(--chat-meta)",
                opacity: active ? 1 : 0.5,
              }}
            />
          );
        })}
      </div>
      <span className="text-[11px] tabular-nums shrink-0" style={{ color: "var(--chat-meta)" }}>
        {fmt(playing || current > 0 ? current : duration)}
      </span>
      {src ? (
        <audio ref={audioRef} onError={onError} src={src} preload="metadata" className="hidden">
          <source src={src} type={mime} />
        </audio>
      ) : null}
    </div>
  );
}

export function MediaAttachment({msg,kind,mine}:{msg:MessageAttachment;kind:MessageType;mine:boolean}){
 const path=inboxFilePath(msg);
 const label=msg.name||({image:'Imagem',audio:'Áudio',video:'Vídeo'} as Record<string,string>)[kind]||'Documento';
 const downloadName=label.replace(/[\\/]/g,'_');
 const [lightbox,setLightbox]=useState(false);
 const [retry,setRetry]=useState(0);
 const [failed,setFailed]=useState(false);
 const [src,setSrc]=useState<{key:string;url:string}|null>(null);
 const displaySource=src?.key===path?src?.url:null;
 useEffect(()=>{
  if(!lightbox)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setLightbox(false)};
  document.addEventListener('keydown',key);
  return ()=>document.removeEventListener('keydown',key);
 },[lightbox]);
 useEffect(()=>{
  setFailed(false);setSrc(null);setLightbox(false);
  if(!path||retry===0)return;
  let active=true,url='';
  async function load(key:string){
   try{
    const {data,error}=await requireSupabase().storage.from('inbox-media').download(key);
    if(!active)return;
    if(error||!data||!data.size||data.size>25*1024*1024)throw Error();
    const safe=/^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm)|audio\/(ogg|mp4|mpeg|webm|wav|aac))(;.*)?$/i.test(data.type);
    const blob=safe?data:new Blob([data],{type:'application/octet-stream'});
    url=URL.createObjectURL(blob);setSrc({key,url});
   }catch{if(active)setFailed(true)}
  }
  void load(path);
  return ()=>{active=false;if(url)URL.revokeObjectURL(url)};
 },[path,retry]);
 if(!path)return <strong>{label} · Mídia indisponível</strong>;
 if(!displaySource||failed)return <div className="grid gap-2 rounded-md p-2 border">
  <span className="inline-flex items-center gap-2 text-xs"><Paperclip size={14}/>{label}</span>
  <button type="button" disabled={retry>0&&!failed}
   className="rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 hover:opacity-80"
   onClick={()=>setRetry(n=>n+1)}>{failed?'Mídia indisponível · Tentar novamente':retry?'Carregando anexo...':'Abrir mídia'}</button>
 </div>;
  if (kind === "image") {
    return (
      <>
        <div className="relative group/media overflow-hidden rounded-md">
          <img
            src={displaySource}
            alt={label}
            className="block max-h-80 w-auto max-w-full cursor-zoom-in object-contain"
            loading="lazy" onError={()=>setFailed(true)}
            onClick={() => setLightbox(true)}
          />
          <a
            href={displaySource}
            download={downloadName}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full flex items-center justify-center opacity-0 group-hover/media:opacity-100 transition-opacity"
            style={{ backgroundColor: "rgba(0,0,0,0.55)", color: "#fff" }}
            aria-label="Baixar imagem"
            title="Baixar imagem"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
        {lightbox && (
          <div
            className="fixed inset-0 z-[999] flex items-center justify-center p-4"
            style={{ backgroundColor: "rgba(0,0,0,0.85)" }}
            onClick={() => setLightbox(false)}
          >
            <button
              type="button"
              className="absolute top-4 right-4 h-9 w-9 rounded-full flex items-center justify-center"
              style={{ backgroundColor: "rgba(255,255,255,0.15)", color: "#fff" }}
              aria-label="Fechar"
              onClick={() => setLightbox(false)}
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={displaySource}
              alt={label}
              className="max-h-[90vh] max-w-[90vw] object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </>
    );
  }

  if (kind === "video") {
    return (
      <video
        controls
        className="block max-h-80 w-full min-w-[260px] rounded-md"
        preload="metadata" onError={()=>setFailed(true)}
        src={displaySource}
      >
        <source src={displaySource} type={msg.mimeType ?? undefined} />
      </video>
    );
  }

  if (kind === "audio") {
    return <WhatsAppAudio onError={()=>setFailed(true)} src={displaySource} mime={msg.mimeType ?? undefined} mine={mine} />;
  }

  return (
    <a
      href={displaySource}
      download={downloadName}

      rel="noreferrer"
      className="flex min-w-[220px] items-center gap-2 rounded-md border px-3 py-2 text-xs hover:opacity-90"
      style={{
        borderColor: "var(--chat-divider)",
        backgroundColor: mine ? "var(--chat-audio-control)" : "var(--chat-panel-hover)",
      }}
    >
      <Paperclip className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Download className="h-3.5 w-3.5 shrink-0 opacity-70" />
    </a>
  );
}
