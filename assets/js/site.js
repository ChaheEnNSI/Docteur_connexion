/* Docteur Connexion — comportements du site.
   Script classique, sans dépendance ni appel réseau : il doit tourner en file:// */
(function () {
  'use strict';

  var doc = document;
  var racine = doc.documentElement;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var mvt = mq('(prefers-reduced-motion: reduce)');
  var calme = function () { return mvt.matches; };
  var borne = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lisse = function (t) { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
  var ressort = function () { return getComputedStyle(racine).getPropertyValue('--ressort').trim() || 'cubic-bezier(.34,1.32,.64,1)'; };

  /* ---------- thème ---------- */
  var CLE_THEME = 'dc-theme';
  var FONDS = { sombre: '#070B14', clair: '#F4F6FA' };

  function themeGarde() {
    try { var t = localStorage.getItem(CLE_THEME); return t === 'clair' || t === 'sombre' ? t : null; }
    catch (e) { return null; }
  }
  function poseTheme(t) {
    racine.setAttribute('data-theme', t);
    $$('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', FONDS[t]); });
  }
  function basculeTheme(ev) {
    var suivant = racine.getAttribute('data-theme') === 'clair' ? 'sombre' : 'clair';
    try { localStorage.setItem(CLE_THEME, suivant); } catch (e) {}
    if (!doc.startViewTransition || calme()) { poseTheme(suivant); return; }
    // le nouveau thème s'ouvre en cercle depuis le bouton
    var b = ev.currentTarget.getBoundingClientRect();
    var x = b.left + b.width / 2, y = b.top + b.height / 2;
    var rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var passage;
    try { passage = doc.startViewTransition(function () { poseTheme(suivant); }); }
    catch (e) { poseTheme(suivant); return; }
    passage.ready.then(function () {
      racine.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + rayon + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 640, easing: 'cubic-bezier(.3,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function () {});
  }
  function initTheme() {
    var bouton = $('.theme-btn');
    if (bouton) bouton.addEventListener('click', basculeTheme);
    var clair = mq('(prefers-color-scheme: light)');
    if (clair.addEventListener) {
      clair.addEventListener('change', function (e) { if (!themeGarde()) poseTheme(e.matches ? 'clair' : 'sombre'); });
    }
    if (themeGarde()) poseTheme(themeGarde());
  }

  /* ---------- système de l'ordinateur ---------- */
  function systeme() {
    var plateforme = (navigator.userAgentData && navigator.userAgentData.platform) || '';
    var ua = navigator.userAgent || '';
    if (/android|iphone|ipad|ipod/i.test(plateforme + ' ' + ua)) return 'mobile';
    if (/mac/i.test(plateforme) || /macintosh|mac os x/i.test(ua)) {
      // un iPad se présente comme un Mac, mais il a un écran tactile
      return navigator.maxTouchPoints > 1 ? 'mobile' : 'mac';
    }
    if (/win/i.test(plateforme) || /windows/i.test(ua)) return 'windows';
    return 'autre';
  }
  function initSysteme() {
    var os = systeme();
    racine.setAttribute('data-os', os);
    var bouton = $('#dl-hero'), texte = $('[data-os-texte]');
    if (!bouton || !texte) return os;
    if (os === 'mac') texte.textContent = 'Télécharger pour Mac';
    if (os === 'mobile') {
      texte.textContent = 'Voir comment l’installer';
      bouton.setAttribute('href', '#installer');
      bouton.removeAttribute('download');
      var ic = $('.ic', bouton); if (ic) ic.remove();
      $('[data-os-meta]').hidden = true;
      $('[data-os-lien]').hidden = true;
      $('[data-os-note]').hidden = false;
    }
    return os;
  }

  /* ---------- en-tête : hauteur, menu, lien actif ---------- */
  function initEntete() {
    var entete = $('.entete'), nav = $('#nav'), menu = $('.menu-btn'), trait = $('.nav-trait');
    var liens = $$('a', nav), parId = {};
    liens.forEach(function (a) { parId[a.getAttribute('href').slice(1)] = a; });

    function hauteur() { racine.style.setProperty('--h-entete', entete.offsetHeight + 'px'); }
    requestAnimationFrame(hauteur);

    function ferme() { nav.classList.remove('ouvert'); menu.setAttribute('aria-expanded', 'false'); }
    menu.addEventListener('click', function () {
      var ouvert = nav.classList.toggle('ouvert');
      menu.setAttribute('aria-expanded', String(ouvert));
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) ferme(); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('ouvert')) { ferme(); menu.focus(); }
    });
    doc.addEventListener('click', function (e) {
      if (nav.classList.contains('ouvert') && !e.target.closest('#nav, .menu-btn')) ferme();
    });

    var actif = null;
    function placeTrait() {
      if (!actif) { trait.classList.remove('on'); return; }
      trait.style.setProperty('--x', (actif.offsetLeft + 12) + 'px');
      trait.style.setProperty('--w', (actif.offsetWidth - 24) + 'px');
      trait.classList.add('on');
    }
    function marque(lien) {
      if (lien === actif) return;
      if (actif) actif.removeAttribute('aria-current');
      actif = lien || null;
      if (actif) actif.setAttribute('aria-current', 'true');
      placeTrait();
    }
    if ('IntersectionObserver' in window) {
      var visibles = {};
      var guet = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) { visibles[e.target.id] = e.isIntersecting; });
        var courant = null;
        $$('main > section').forEach(function (s) { if (visibles[s.id]) courant = s.id; });
        marque(courant ? parId[courant] : null);
      }, { rootMargin: '-45% 0px -54% 0px' });
      $$('main > section').forEach(function (s) { guet.observe(s); });
    }
    window.addEventListener('resize', function () { hauteur(); placeTrait(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeTrait);

    return function (y) { entete.classList.toggle('defile', y > 8); };
  }

  /* ---------- le moniteur d'examen ----------
     Le défilement fait avancer l'examen. Le tracé suit la main au plus près,
     lissé à chaque image ; les maillons et les légendes changent d'état par crans. */
  function initExamen() {
    var section = $('#examen'), scene = section && $('[data-scene]', section);
    if (!scene || calme() || !window.requestAnimationFrame || !racine.classList.contains('scrub')) return null;

    var moniteur = $('.moniteur', scene), plateau = $('.plateau', scene);
    var revele = $('[data-revele]', scene), lueur = $('[data-lueur]'), tete = $('[data-tete]', scene);
    var avance = $('[data-avance]', scene), trace = $('.trace', scene), annonce = $('[data-annonce]', section);
    var noeuds = $$('.noeuds li', scene), etapes = $$('[data-etapes] > li', scene);
    var route = $('.trace-fond', scene);
    var NX = [100, 300, 500, 700, 900];   // abscisses des maillons dans le tracé (0 à 1000)
    var N = etapes.length;                // 7 crans : questions, 5 maillons, verdict
    var W = 1 / (N + 0.5);                // un demi-cran de plus : le verdict reste à l'écran avant que le moniteur ne reparte

    // le tracé est une ligne brisée : on lit ses sommets une fois, puis la tête se pose
    // exactement sur la ligne par interpolation (dix fois moins coûteux que de l'échantillonner)
    var nombres = route.getAttribute('d').match(/-?[\d.]+/g).map(Number), table = [];
    for (var i = 0; i + 1 < nombres.length; i += 2) table.push([nombres[i], nombres[i + 1]]);
    function yA(x) {
      for (var k = 1; k < table.length; k++) {
        if (table[k][0] >= x) {
          var a = table[k - 1], b = table[k], t = (x - a[0]) / ((b[0] - a[0]) || 1);
          return a[1] + (b[1] - a[1]) * t;
        }
      }
      return table[table.length - 1][1];
    }
    // q (0 à 1) → abscisse de la tête : chaque cran commence par le trajet jusqu'à son maillon
    function xDe(q) {
      if (q < W) return 0;
      for (var k = 1; k <= 5; k++) {
        var debut = k * W, arrivee = (k + 0.55) * W, de = k === 1 ? 0 : NX[k - 2], a = NX[k - 1];
        if (q < arrivee) return de + (a - de) * lisse((q - debut) / (arrivee - debut));
        if (q < (k + 1) * W) return a;
      }
      return 900 + 100 * lisse((q - 6 * W) / (0.55 * W));
    }
    function cranDe(q) {
      var c = 0;
      for (var k = 1; k <= 5; k++) if (q >= (k + 0.55) * W) c = k;
      if (q >= (6 + 0.55) * W) c = 6;   // le verdict a son cran, comme chaque maillon
      return c;
    }

    section.classList.add('anime');   // repère pour les contrôles ; la mise en page vient de la classe « scrub » sur <html>
    var cible = 0, vu = 0, cran = -1, prec = 0, encours = false, largeur = trace.clientWidth;
    var faits = $('.repli-faits', scene);
    if ('ResizeObserver' in window) new ResizeObserver(function () { largeur = trace.clientWidth; rendu(); }).observe(trace);

    // le moniteur s'allume quand on le voit, pas avant
    if ('IntersectionObserver' in window) {
      var vue = new IntersectionObserver(function (e) {
        if (!e[0].isIntersecting) return;
        vue.disconnect(); section.classList.add('allume');
      }, { threshold: 0.25 });
      vue.observe(moniteur);
    }

    // si le moniteur ne tient pas dans l'écran, on revient à la version posée
    function tient() {
      var dispo = innerHeight - $('.entete').offsetHeight;
      return moniteur.offsetHeight <= dispo - 8;
    }
    function mesure() {
      var r = scene.getBoundingClientRect(), haut = $('.entete').offsetHeight;
      var course = scene.offsetHeight - plateau.offsetHeight;
      cible = borne((haut - r.top) / Math.max(1, course), 0, 1);
    }
    function rendu() {
      var x = xDe(vu), w = largeur;
      revele.setAttribute('width', x.toFixed(2));
      lueur.setAttribute('x1', (x - 140).toFixed(2));
      lueur.setAttribute('x2', x.toFixed(2));
      tete.style.transform = 'translate(' + (x / 1000 * w).toFixed(2) + 'px,' + yA(x).toFixed(2) + 'px)';
      tete.style.setProperty('--o', x > 0.5 && x < 999 ? 1 : 0);
      avance.style.setProperty('--q', vu.toFixed(4));

      var c = cranDe(vu);
      if (c === cran) return;
      var avant = cran; cran = c;
      noeuds.forEach(function (n, k) {
        var atteint = c >= k + 1;
        if (atteint && !n.classList.contains('atteint') && avant !== -1) {
          n.classList.remove('vient'); void n.offsetWidth; n.classList.add('vient');
        }
        n.classList.toggle('atteint', atteint);
      });
      etapes.forEach(function (e, k) {
        e.classList.toggle('actif', k === c);
        e.classList.toggle('passe', k < c);
      });
      annonce.textContent = c === 6 ? annonce.getAttribute('data-texte') : '';
      if (faits) { faits.inert = c !== 6; if (c !== 6) faits.open = false; }   // pas de focus clavier dans une étape invisible
    }
    function image(t) {
      var dt = Math.min(64, t - prec); prec = t;
      vu += (cible - vu) * (1 - Math.exp(-dt / 95));   // lissage : la tête rattrape la main sans à-coups
      if (Math.abs(cible - vu) < 0.0004) vu = cible;
      rendu();
      if (vu !== cible) requestAnimationFrame(image); else encours = false;
    }
    function demande() {
      if (!racine.classList.contains('scrub')) return;
      mesure();
      if (!encours) { encours = true; prec = performance.now(); requestAnimationFrame(image); }
    }
    function verifie() {
      racine.classList.add('scrub'); section.classList.add('anime');
      var ok = tient();
      if (!ok) {
        racine.classList.remove('scrub'); section.classList.remove('anime');
        noeuds.forEach(function (n) { n.classList.add('atteint'); });
        revele.setAttribute('width', '1000');
        return;
      }
      largeur = trace.clientWidth;
      cran = -1; mesure(); rendu(); demande();
    }

    // au clavier : Page suivante et Espace avancent d'un cran tant que le moniteur est fixé
    function haut() { return scene.getBoundingClientRect().top + window.scrollY - $('.entete').offsetHeight; }
    function course() { return scene.offsetHeight - plateau.offsetHeight; }
    function qDuCran(k) { return k === 0 ? 0 : k === 6 ? 0.95 : (k + 0.8) * W; }
    doc.addEventListener('keydown', function (e) {
      if (!racine.classList.contains('scrub') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, button, summary, a, pre, [role=tab], [tabindex], [contenteditable]')) return;
      var sens = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0;
      if (!sens) return;
      mesure();
      var fixe = scene.getBoundingClientRect().top <= $('.entete').offsetHeight + 1 && cible < 1;
      if (!fixe) return;
      var actuel = cranDe(cible), suivant = actuel + sens;
      if (suivant < 0 || suivant > 6) return;                     // aux extrémités, la page reprend la main
      e.preventDefault();
      window.scrollTo({ top: haut() + qDuCran(suivant) * course(), behavior: calme() ? 'auto' : 'smooth' });
    });

    mesure(); vu = cible; rendu();
    verifie();
    window.addEventListener('resize', verifie);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(verifie);
    return demande;
  }

  /* ---------- bascules (onglets) ----------
     Le fond glisse sous le choix ; le contenu change par fondu croisé
     pendant que la hauteur suit, au même ressort. */
  function initBascule(bloc, depart) {
    var liste = $('[data-liste]', bloc), corps = $('[data-corps]', bloc), fond = $('.bascule-fond', liste);
    var boutons = $$('[data-onglet]', liste);
    var panneaux = boutons.map(function (b) { return doc.getElementById(b.getAttribute('data-onglet')); });
    var pastilles = $$('[data-mini] li', bloc);
    var LIBELLE = { ok: 'OK', echec: 'Échec', partiel: 'Partiel' };
    var courant = -1, enCours = [];

    liste.setAttribute('role', 'tablist');
    boutons.forEach(function (b, i) {
      b.setAttribute('role', 'tab');
      b.id = 'onglet-' + panneaux[i].id;
      b.setAttribute('aria-controls', panneaux[i].id);
      panneaux[i].setAttribute('role', 'tabpanel');
      panneaux[i].setAttribute('aria-labelledby', b.id);
      panneaux[i].setAttribute('tabindex', '0');
    });

    function placeFond(sansAnim) {
      if (courant < 0) return;
      var b = boutons[courant];
      if (sansAnim) fond.classList.add('net');
      fond.style.setProperty('--x', b.offsetLeft + 'px');
      fond.style.setProperty('--w', b.offsetWidth + 'px');
      if (sansAnim) { void fond.offsetWidth; fond.classList.remove('net'); }
    }
    function chaine(p, anime) {
      if (!pastilles.length) return;
      var etats = (p.getAttribute('data-mini-etats') || '').split(' ');
      pastilles.forEach(function (li, k) {
        var e = etats[k];
        if (!e || li.getAttribute('data-etat') === e) return;
        li.setAttribute('data-etat', e);
        $('span', li).textContent = LIBELLE[e] || e;
        if (anime && li.animate) li.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 560, easing: 'cubic-bezier(.22,1,.36,1)' });
      });
    }
    function choisit(i, anime, focus) {
      if (i === courant) return;
      var ancien = panneaux[courant], nouveau = panneaux[i], sens = i > courant ? 1 : -1;
      var h0 = corps.offsetHeight;
      enCours.forEach(function (a) { try { a.finish(); } catch (e) {} }); enCours = [];

      boutons.forEach(function (b, k) {
        b.setAttribute('aria-selected', String(k === i));
        b.setAttribute('tabindex', k === i ? '0' : '-1');
      });
      courant = i;
      placeFond(!anime);
      if (focus) boutons[i].focus();
      if (liste.scrollWidth > liste.clientWidth) {
        liste.scrollTo({ left: boutons[i].offsetLeft - 24, behavior: calme() ? 'auto' : 'smooth' });
      }
      chaine(nouveau, anime && !calme());

      if (!anime || calme() || !corps.animate || !ancien) {
        panneaux.forEach(function (p, k) { p.hidden = k !== i; });
        return;
      }
      // l'ancien et le nouveau partagent la même case de grille le temps du fondu
      panneaux.forEach(function (p) { if (p !== ancien && p !== nouveau) p.hidden = true; });
      ancien.hidden = true; nouveau.hidden = false;
      var h1 = corps.offsetHeight;
      ancien.hidden = false;
      var courbe = ressort();
      corps.style.overflow = 'hidden';
      var hauteur = corps.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 640, easing: courbe });
      var entree = nouveau.animate([{ opacity: 0, transform: 'translateX(' + (sens * 22) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 640, easing: courbe });
      var sortie = ancien.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + (-sens * 16) + 'px)' }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
      enCours = [hauteur, entree, sortie];
      sortie.onfinish = function () { if (panneaux[courant] !== ancien) ancien.hidden = true; sortie.cancel(); };
      hauteur.onfinish = hauteur.oncancel = function () { corps.style.overflow = ''; };
    }

    boutons.forEach(function (b, i) {
      b.addEventListener('click', function () { choisit(i, true, false); });
      b.addEventListener('keydown', function (e) {
        var n = boutons.length, vers = null;
        if (e.key === 'ArrowRight') vers = (i + 1) % n;
        else if (e.key === 'ArrowLeft') vers = (i - 1 + n) % n;
        else if (e.key === 'Home') vers = 0;
        else if (e.key === 'End') vers = n - 1;
        if (vers === null) return;
        e.preventDefault();
        choisit(vers, true, true);
      });
    });
    choisit(depart || 0, false, false);
    window.addEventListener('resize', function () { placeFond(true); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { placeFond(true); });
  }

  /* ---------- boutons « Copier » ---------- */
  function initCopie() {
    var annonce = $('#annonce-copie');
    function parSelection(texte) {
      var zone = doc.createElement('textarea');
      zone.value = texte; zone.setAttribute('readonly', '');
      zone.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      doc.body.appendChild(zone); zone.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (e) {}
      zone.remove();
      return ok;
    }
    function selectionne(cible) {
      var plage = doc.createRange(); plage.selectNodeContents(cible);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(plage);
    }
    function retour(bouton, mot, message) {
      var libelle = $('span', bouton);
      bouton.classList.toggle('fait', mot === 'Copié');
      libelle.textContent = mot;
      annonce.textContent = message;
      clearTimeout(bouton._retour);
      bouton._retour = setTimeout(function () {
        bouton.classList.remove('fait'); libelle.textContent = 'Copier'; annonce.textContent = '';
      }, 2000);
    }
    $$('[data-copie]').forEach(function (bouton) {
      bouton.addEventListener('click', function () {
        var cible = $(bouton.getAttribute('data-copie'));
        var texte = cible.getAttribute('data-valeur') || cible.textContent.trim();
        var reussi = function () {
          retour(bouton, 'Copié', 'Copié');
          if (cible.classList.contains('sha') && !calme()) {
            cible.classList.remove('balaye'); void cible.offsetWidth; cible.classList.add('balaye');
          }
        };
        var rate = function () {
          if (parSelection(texte)) { reussi(); return; }
          selectionne(cible);
          retour(bouton, 'Sélectionné', 'Texte sélectionné : copie-le avec Ctrl+C ou Cmd+C.');
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(reussi, rate);
        else rate();
      });
    });
  }

  /* ---------- impression : on déplie tout le temps d'imprimer ---------- */
  function initImpression() {
    var ouverts = [];
    window.addEventListener('beforeprint', function () {
      ouverts = $$('details:not([open])');
      ouverts.forEach(function (d) { d.open = true; });
    });
    window.addEventListener('afterprint', function () {
      ouverts.forEach(function (d) { d.open = false; });
      ouverts = [];
    });
  }

  /* ---------- démarrage ---------- */
  function demarre() {
    initTheme();
    var os = initSysteme();
    var surEntete = initEntete(), surExamen = null;
    initCopie();
    initImpression();
    // le reste lit la mise en page : on le fait en tâches courtes, après le premier rendu
    requestAnimationFrame(function () {
      try {
        $$('[data-bascule]').forEach(function (bloc) {
          initBascule(bloc, bloc.getAttribute('data-bascule') === 'os' && os === 'mac' ? 1 : 0);
        });
      } catch (e) { secours(e); }
      setTimeout(function () {
        try { surExamen = initExamen(); auDefilement(); } catch (e) { secours(e); }
      }, 0);
    });

    var prevu = false;
    function auDefilement() {
      prevu = false;
      surEntete(window.scrollY);
      if (surExamen) surExamen();
    }
    window.addEventListener('scroll', function () {
      if (!prevu) { prevu = true; requestAnimationFrame(auDefilement); }
    }, { passive: true });
    auDefilement();
  }

  // en cas d'imprévu, on retombe sur la page sans script : tout est visible
  function secours(e) {
    racine.className = '';
    var ex = doc.getElementById('examen'); if (ex) ex.classList.remove('anime', 'allume');
    if (window.console) console.error(e);
  }
  try { demarre(); }
  catch (e) { secours(e); }
})();
