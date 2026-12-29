// Use the actual public pages, including the current catalog and customer portal.
(() => {
  const routes = [
    ['/leiloes/', 'Leilões'], ['/investimentos/', 'Investimentos'],
    ['/assessoria-juridica/', 'Assessoria Jurídica'], ['/arquitetura/', 'Arquitetura'],
    ['/vender/', 'Anunciar Imóvel'], ['/#sobre', 'Sobre'],
    ['/#imoveis', 'Empreendimentos'], ['/cliente/', 'Login']
  ];
  function sync() {
    const nav = document.querySelector('.public-nav');
    if (nav && !nav.dataset.harpiaMenu) {
      nav.dataset.harpiaMenu = 'services';
      nav.replaceChildren(...routes.map(([path, label]) => {
        const link = document.createElement('a');
        link.href = path;
        link.textContent = label;
        if (location.pathname === path) link.setAttribute('aria-current', 'page');
        return link;
      }));
    }
    const main = document.querySelector('.institutional-page');
    if (main && location.pathname.replace(/\/$/, '') === '/arquitetura' && !main.querySelector('.dumu-link')) {
      const link = document.createElement('a');
      link.className = 'dumu-link';
      link.href = 'https://wa.me/5521960200543?text=Ol%C3%A1%2C%20quero%20conversar%20com%20a%20DUMU%20sobre%20arquitetura%2C%20reformas%20e%20obras.';
      link.textContent = 'DUMU Arquitetura · WhatsApp ↗';
      link.target = '_blank';
      link.rel = 'noopener';
      main.querySelector('.page-intro')?.append(link);
    }
  }
  new MutationObserver(sync).observe(document.getElementById('root'), {childList:true, subtree:true});
  sync();
})();
