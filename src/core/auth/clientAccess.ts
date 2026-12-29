import type {UserProfile} from './types';

const empty=new Set<string>();
export function activeAccess(id:string|undefined,p:UserProfile|null,grants:ReadonlySet<string>){
  const profile=id&&p?.id===id?p:null;
  const internal=profile?.account_type==='internal'&&profile.is_active;
  const permissions=internal?grants:empty;
  return {profile,permissions,isInternalUser:internal,hasPermission:(key:string)=>permissions.has(key)};
}

export function clientDestination(search:string,route:(pathname:string)=>string) {
  const path=new URLSearchParams(search).get('retorno')?.trim();
  if(!path||!path.startsWith('/')||path.startsWith('//')||path.includes('\\'))return '/cliente';
  try {
    const url=new URL(path,'https://harpiapatrimonial.com');
    const destination=route(url.pathname).replace(/\/+$/,'');
    if(url.origin!=='https://harpiapatrimonial.com'||/^\/(interno|sistema|entrar|cadastro|nova-senha|recuperar-senha)(\/|$)/.test(destination))return '/cliente';
    return url.pathname+url.search+url.hash;
  }catch{return '/cliente'}
}

export function clientContact(name:string,email:string,whatsapp:string){
  const fullName=name.trim().replace(/\s+/g,' ');
  const number=whatsapp.trim();
  if(fullName.length<2||fullName.length>120)throw Error('Confira seu nome completo.');
  if(!/^\+?[\d ().-]+$/.test(number)||!/^\d{10,15}$/.test(number.replace(/\D/g,'')))
    throw Error('Informe o WhatsApp com DDD e número.');
  return {fullName,email:email.trim().toLowerCase(),whatsapp:number};
}
