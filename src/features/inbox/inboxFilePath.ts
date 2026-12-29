import type {MessageAttachment} from './domain';

const root='https://desxomqvtjaymwwxivwq.supabase.co';
const prefix='/storage/v1/object/sign/inbox-media/';

function validPath(path:string):boolean{
 return path.length>0&&path.length<=1024&&!/[\\?#%\u0000-\u001F]/.test(path)&&
   path.split('/').every(piece=>piece.length>0&&piece!=='.'&&piece!=='..');
}

// A URL antiga serve apenas para localizar um objeto do bucket da Hárpia.
// A leitura usa as permissões da sessão atual, inclusive após expirar o link.
export function inboxFilePath(file:MessageAttachment):string|null {
 if(file.storageBucket&&file.storageBucket!=='inbox-media')return null;
 if(file.storagePath)return validPath(file.storagePath)?file.storagePath:null;
 if(!file.url?.startsWith(root+prefix))return null;
 try{
  const url=new URL(file.url);
  if(url.origin!==root||!url.pathname.startsWith(prefix))return null;
  const path=decodeURIComponent(url.pathname.slice(prefix.length));
  return validPath(path)?path:null;
 }catch{return null}
}
