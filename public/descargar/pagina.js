/* Mesa de Juegos · página de instalación (sin dependencias) */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const URL_PAGINA = 'https://gerardohmx.github.io/mesa-de-juegos/descargar/';
  const TEXTO = 'Mesa de Juegos: la app que acompaña tus juegos de mesa. Gratis para Android, Mac y iPhone.';
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');

  // Dispositivo: se abre la pestaña que toca. El iPad se presenta como un Mac con pantalla táctil.
  const ua = navigator.userAgent;
  const esMacUA = /Macintosh/.test(ua);
  const dispositivo = /iPhone|iPad|iPod/.test(ua) || (esMacUA && navigator.maxTouchPoints > 1)
    ? 'iphone' : esMacUA ? 'mac' : 'android';
  const pestanas = $$('[role=tab]');
  const elegir = (id, foco) => pestanas.forEach(t => {
    const activa = t.id === `t-${id}`;
    t.setAttribute('aria-selected', activa);
    t.tabIndex = activa ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !activa;
    if (activa && foco) t.focus();
  });
  pestanas.forEach((t, i) => {
    t.addEventListener('click', () => elegir(t.id.slice(2)));
    t.addEventListener('keydown', e => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      elegir(pestanas[(i + paso + pestanas.length) % pestanas.length].id.slice(2), true);
    });
  });
  elegir(dispositivo);
  const nombre = /Android/.test(ua) ? 'Android' : { mac: 'Mac', iphone: 'iPhone' }[dispositivo];
  if (nombre) $('[data-install-text]').textContent = `Instalar en ${nombre}`;

  // Instalación directa donde el navegador la ofrece (Chrome y Edge). Si no, se baja a los pasos.
  let oferta = null;
  const actualizar = () => $$('[data-prompt]').forEach(b => { b.hidden = !oferta; });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e; actualizar(); });
  addEventListener('appinstalled', () => {
    oferta = null;
    actualizar();
    const aviso = $('#listo');
    aviso.textContent = 'Instalada. Ábrela desde su icono nuevo.';
    aviso.hidden = false;
  });
  const instalar = async e => {
    if (!oferta) return;
    e.preventDefault();
    const actual = oferta;
    oferta = null; // El navegador solo deja usarla una vez.
    actualizar();
    await actual.prompt();
  };
  $$('[data-install], [data-prompt]').forEach(b => b.addEventListener('click', instalar));

  // Dados
  const PUNTOS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const caras = $$('#dados svg');
  const pintar = (svg, n) => {
    const rojo = svg.classList.contains('rojo');
    svg.innerHTML = `<rect x="6" y="14" width="112" height="112" rx="30" opacity=".22"/><rect x="6" y="4" width="112" height="112" rx="30" fill="${rojo ? '#e8305f' : '#fff'}"/>`
      + PUNTOS[n].map(p => `<circle cx="${32 + 30 * (p % 3)}" cy="${30 + 30 * Math.floor(p / 3)}" r="10" fill="${rojo ? '#fff' : '#16171b'}"/>`).join('');
  };
  const tirar = () => {
    const b = new Uint8Array(1);
    do crypto.getRandomValues(b); while (b[0] >= 252); // Sin sesgo: 252 es múltiplo de 6.
    return (b[0] % 6) + 1;
  };
  pintar(caras[0], 5);
  pintar(caras[1], 4);
  const dados = $('#dados');
  let rodando = false;
  dados.addEventListener('click', () => {
    if (rodando) return;
    rodando = true;
    const [a, b] = [tirar(), tirar()];
    const espera = sinMovimiento.matches ? 0 : 550;
    dados.classList.add('rueda');
    setTimeout(() => { pintar(caras[0], a); pintar(caras[1], b); }, espera / 2);
    setTimeout(() => {
      dados.classList.remove('rueda');
      $('#tirada').textContent = a === b ? `¡Dobles de ${a}!` : `${a} y ${b}: ${a + b}`;
      rodando = false;
    }, espera);
  });

  // Barra superior e inclinación de las capturas
  const nav = $('#nav'), capturas = $('#tilt');
  let pendiente = false;
  const alMover = () => {
    pendiente = false;
    nav.classList.toggle('scrolled', scrollY > 10);
    if (sinMovimiento.matches) return;
    const avance = Math.min(1, Math.max(0, (innerHeight - capturas.getBoundingClientRect().top) / (innerHeight * .7)));
    capturas.style.setProperty('--rx', `${(18 * (1 - avance)).toFixed(1)}deg`);
  };
  addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(alMover); } }, { passive: true });
  alMover();

  // Compartir
  const aviso = $('#toast');
  let reloj;
  const copiar = async () => {
    let texto = 'Enlace copiado';
    try { await navigator.clipboard.writeText(URL_PAGINA); } catch { texto = URL_PAGINA; }
    aviso.textContent = texto;
    aviso.classList.add('show');
    clearTimeout(reloj);
    reloj = setTimeout(() => aviso.classList.remove('show'), 2600);
  };
  const u = encodeURIComponent(URL_PAGINA), t = encodeURIComponent(TEXTO);
  const REDES = {
    whatsapp: `https://wa.me/?text=${t}%20${u}`,
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    email: `mailto:?subject=${encodeURIComponent('Mesa de Juegos')}&body=${t}%0A%0A${u}`,
  };
  $$('[data-net]').forEach(a => { a.href = REDES[a.dataset.net]; });
  $$('[data-copy]').forEach(b => b.addEventListener('click', copiar));
  $$('[data-share]').forEach(b => b.addEventListener('click', async () => {
    if (!navigator.share) return copiar();
    try { await navigator.share({ title: 'Mesa de Juegos', text: TEXTO, url: URL_PAGINA }); }
    catch (e) { if (e?.name !== 'AbortError') copiar(); }
  }));
})();
