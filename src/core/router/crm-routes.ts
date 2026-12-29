// The independent CRM host uses the shared CRM routes. Links in the static site
// remain compatible with the existing /interno/* bookmarks.
const routes = new Map<string,string>([
  ['/interno','/dashboard'],
  ['/interno/entrar','/auth'],
  ['/interno/calendario','/calendario'],
  ['/interno/crm','/crm/funis-de-venda'],
  ['/interno/inbox','/inbox/leads'],
  ['/interno/salesbot','/crm/automacoes'],
  ['/interno/clientes','/crm/leads'],
  ['/interno/tutoriais','/tutoriais'],
  ['/interno/publicos','/crm/publicos'],
  ['/interno/configuracoes','/configurar'],
  ['/interno/catalogo','/crm/imoveis'],
  ['/interno/condominios','/crm/condominios']
]);
const aliases=new Map([...routes].map(([a,b])=>[b,a]));
aliases.set('/inbox','/interno/inbox');
aliases.set('/login','/interno/entrar');

export function internalPath(pathname:string) {
  const key=pathname.replace(/\/+$/,'');
  const match=/^\/inbox\/leads\/([a-zA-Z0-9_-]{1,120})$/.exec(key);
  return match ? '/interno/inbox' : aliases.get(key) || pathname;
}
export function crmLink(href:string) {
  const parts=/^(\/interno(?:\/[\w-]+)?)(\/?)([?#].*)?$/.exec(href);
  if(!parts || !routes.has(parts[1]))return href;
  if(parts[1]==='/interno/inbox' && /^\?lead=[\da-z_-]{1,120}$/i.test(parts[3]||'')){
    return '/inbox/leads/'+parts[3].slice(6);
  }
  return routes.get(parts[1])!+(parts[3]||'');
}
export function linkedSearch(pathname:string,search:string) {
  const id=/^\/inbox\/leads\/([a-zA-Z0-9_-]{1,120})\/?$/.exec(pathname)?.[1];
  if(!id)return search;
  const params=new URLSearchParams(search);
  params.set('lead',id);
  return '?'+params.toString();
}
