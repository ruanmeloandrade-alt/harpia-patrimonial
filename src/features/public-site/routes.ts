export const FRONT02_LOCATION_EVENT = 'harpia:locationchange';

export const publicRouteManifest = [
  '/',
  '/sobre',
  '/investimentos',
  '/leiloes',
  '/assessoria-juridica',
  '/arquitetura',
  '/imoveis',
  '/imoveis/:slug',
  '/produtos',
  '/produtos/:slug',
  '/vender',
  '/alugar',
  '/cliente',
  '/sistema',
] as const;

const exactPublicRoutes = new Set<string>(
  publicRouteManifest.filter((route) => route !== '/imoveis/:slug' && route !== '/produtos/:slug'),
);

export function normalizeFront02PublicPath(pathname: string) {
  if (pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export function matchesFront02PublicRoute(pathname: string) {
  const normalized = normalizeFront02PublicPath(pathname);
  return exactPublicRoutes.has(normalized)
    || /^\/imoveis\/[^/]+$/.test(normalized)
    || /^\/produtos\/[^/]+$/.test(normalized);
}

export function emitFront02LocationChange() {
  window.dispatchEvent(new CustomEvent(FRONT02_LOCATION_EVENT));
}

// A solicitação de visibilidade não remove os módulos nem o conteúdo associado.
export const showAdditionalServices=false;
export function publishedPage(path:string){
  switch(path){
    case '/':return 'https://harpiapatrimonial.com/';
    case '/imoveis':case '/empreendimentos':return 'https://harpiapatrimonial.com/empreendimentos/';
    case '/sobre':case '/vender':case '/alugar':return 'https://harpiapatrimonial.com'+path+'/';
    default:return null;
  }
}
