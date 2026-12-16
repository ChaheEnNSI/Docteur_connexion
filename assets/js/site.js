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
  var BALAI = 'cubic-bezier(.65,0,.35,1)';
  var ressort = function () { return getComputedStyle(racine).getPropertyValue('--ressort').trim() || 'cubic-bezier(.34,1.32,.64,1)'; };

  /* ---------- thème : le nouveau thème balaie l'écran de gauche à droite ---------- */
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
  function basculeTheme() {
    var suivant = racine.getAttribute('data-theme') === 'clair' ? 'sombre' : 'clair';
    try { localStorage.setItem(CLE_THEME, suivant); } catch (e) {}
    if (!doc.startViewTransition || calme()) { poseTheme(suivant); return; }
    var passage;
    try { passage = doc.startViewTransition(function () { poseTheme(suivant); }); }
    catch (e) { poseTheme(suivant); return; }
    passage.ready.then(function () {
      racine.animate(
        { maskPosition: ['100% 0', '0 0'], webkitMaskPosition: ['100% 0', '0 0'] },
        { duration: 820, easing: BALAI, pseudoElement: '::view-transition-new(root)' }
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

  /* ---------- onglets : rôles, clavier, fond qui glisse sous le choix ---------- */
  function onglets(liste, panneaux, choix) {
    var boutons = $$('[data-onglet]', liste), fond = $('.bascule-fond', liste);
    var courant = -1;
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
      if (courant < 0 || !fond) return;
      var b = boutons[courant];
      if (sansAnim) fond.classList.add('net');
      fond.style.setProperty('--x', b.offsetLeft + 'px');
      fond.style.setProperty('--y', b.offsetTop - 4 + 'px');
      fond.style.setProperty('--w', b.offsetWidth + 'px');
      fond.style.setProperty('--h', b.offsetHeight + 'px');
      if (sansAnim) { void fond.offsetWidth; fond.classList.remove('net'); }
    }
    function selectionne(i, parUtilisateur, focus) {
      if (i === courant) return;
      var ancien = courant;
      boutons.forEach(function (b, k) {
        b.setAttribute('aria-selected', String(k === i));
        b.setAttribute('tabindex', k === i ? '0' : '-1');
      });
      courant = i;
      placeFond(!parUtilisateur);
      if (focus) boutons[i].focus();
      choix(i, parUtilisateur, ancien);
    }
    boutons.forEach(function (b, i) {
      b.addEventListener('click', function () { selectionne(i, true, false); });
      b.addEventListener('keydown', function (e) {
        var n = boutons.length, vers = null;
        if (e.key === 'ArrowRight') vers = (i + 1) % n;
        else if (e.key === 'ArrowLeft') vers = (i - 1 + n) % n;
        else if (e.key === 'Home') vers = 0;
        else if (e.key === 'End') vers = n - 1;
        if (vers === null) return;
        e.preventDefault();
        selectionne(vers, true, true);
      });
    });
    window.addEventListener('resize', function () { placeFond(true); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { placeFond(true); });
    return selectionne;
  }

  /* ---------- le moniteur ----------
     Comme sur un scope d'hôpital : la tête balaie l'écran à vitesse constante,
     efface l'ancien tracé juste devant elle et dessine le nouveau derrière.
     Chaque maillon change d'état au passage de la tête, ses preuves s'inscrivent
     au même instant, et le verdict n'arrive qu'à la fin, une fois tout mesuré. */
  var NX = [150, 337.5, 525, 712.5, 900];            // abscisses des maillons (tracé de 0 à 1000)
  var BASE = 72;
  // une pulsation : onde P, complexe QRS, onde T (décalages autour du pic)
  var FORME = [[-46, 0], [-38, -5], [-30, 0], [-12, 0], [-7, 8], [-1, -52], [5, 20], [10, 0], [26, 0], [36, -9], [46, 0]];
  var AMPLEUR = { ok: 1, partiel: 0.38, inconnu: 0.12 };
  var n2 = function (v) { return Math.round(v * 100) / 100; };

  function traces(etats) {
    var plein = ['M0,' + BASE], perdu = [], pts = [[0, BASE]], x0 = 0, coupe = false;
    for (var i = 0; i < 5; i++) {
      var x1 = NX[i], e = etats[i];
      if (e === 'echec') {
        // plus de signal sur ce maillon : la ligne s'interrompt, en pointillés
        perdu.push('M' + x0 + ',' + BASE + ' L' + x1 + ',' + BASE);
        pts.push([x1, BASE]); coupe = true;
      } else {
        if (coupe) { plein.push('M' + x0 + ',' + BASE); coupe = false; }
        var cx = i === 0 ? 75 : (x0 + x1) / 2, a = AMPLEUR[e] || 0;
        FORME.forEach(function (f) {
          var p = [n2(cx + f[0]), n2(BASE + f[1] * a)];
          plein.push('L' + p[0] + ',' + p[1]); pts.push(p);
        });
        plein.push('L' + x1 + ',' + BASE); pts.push([x1, BASE]);
      }
      x0 = x1;
    }
    if (coupe) plein.push('M900,' + BASE);
    plein.push('L1000,' + BASE); pts.push([1000, BASE]);
    return { plein: plein.join(' '), perdu: perdu.join(' '), pts: pts };
  }
  function yA(pts, x) {
    for (var k = 1; k < pts.length; k++) {
      if (pts[k][0] >= x) {
        var a = pts[k - 1], b = pts[k], t = (x - a[0]) / ((b[0] - a[0]) || 1);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return BASE;
  }

  function initMoniteur(declencheur) {
    var mon = $('[data-moniteur]');
    if (!mon) return;
    var liste = $('[data-liste]', mon);
    var panneaux = $$('[data-onglet]', liste).map(function (b) { return doc.getElementById(b.getAttribute('data-onglet')); });
    var noeuds = $$('[data-noeuds] li', mon);
    var svg = $('.trace', mon), tete = $('[data-tete]', mon), vieux = $('.t-vieux', mon);
    var clipNeuf = $('[data-clip-neuf]', mon), clipVieux = $('[data-clip-vieux]', mon), lueur = $('[data-lueur]', mon);
    var C = {
      np: $('[data-neuf-plein]', mon), nd: $('[data-neuf-perdu]', mon), nl: $('[data-neuf-lueur]', mon),
      vp: $('[data-vieux-plein]', mon), vd: $('[data-vieux-perdu]', mon)
    };
    var source = $('[data-source]', mon), annonce = $('#annonce-moniteur'), rejoue = $('[data-rejoue]', mon);
    var LIBELLE = { ok: 'OK', echec: 'Échec', partiel: 'Partiel' };
    var ECART = 34;                 // la bande effacée devant la tête
    var DUREE = 3200;               // un balayage complet, en millisecondes
    var anime = racine.classList.contains('anim') && !calme() && !!window.requestAnimationFrame;

    var scen = panneaux.map(function (p) {
      var t = traces(p.getAttribute('data-etats').split(' '));
      t.etats = p.getAttribute('data-etats').split(' ');
      return t;
    });
    var PLAT = traces(['inconnu', 'inconnu', 'inconnu', 'inconnu', 'inconnu']);
    PLAT.plein = 'M0,' + BASE + ' L1000,' + BASE; PLAT.perdu = '';

    var courant = -1, affiche = null, x = 1000, vitesse = 1000 / DUREE;
    var enCours = false, prec = 0, attente = null, passe = [], parMain = false, lance0 = false;
    var largeur = svg.clientWidth, hauteur = svg.clientHeight;

    function dessine(t, couche) {
      if (couche === 'neuf') { C.np.setAttribute('d', t.plein); C.nd.setAttribute('d', t.perdu); C.nl.setAttribute('d', t.plein); }
      else { C.vp.setAttribute('d', t.plein); C.vd.setAttribute('d', t.perdu); }
    }
    function place(v) {
      var bord = Math.min(1000, v + ECART);
      clipNeuf.setAttribute('width', n2(v));
      clipVieux.setAttribute('x', n2(bord));
      clipVieux.setAttribute('width', n2(1000 - bord));
      lueur.setAttribute('x1', n2(v - 210));
      lueur.setAttribute('x2', n2(v));
      var y = affiche ? yA(affiche.pts, v) : BASE;
      tete.style.transform = 'translate(' + n2(v / 1000 * largeur) + 'px,' + n2(y / 120 * hauteur) + 'px)';
    }
    function etatNoeud(k, e, avecOnde) {
      var n = noeuds[k];
      n.setAttribute('data-etat', e);
      $('.n-etat', n).textContent = LIBELLE[e] || e;
      n.classList.remove('attente', 'ancien');
      if (avecOnde) { n.classList.remove('mesure'); void n.offsetWidth; n.classList.add('mesure'); }
    }
    function constats(p, k) { return $$('[data-noeud="' + k + '"]', p); }
    function compte(p, n) {
      var c = $('[data-compte]', p);
      if (c) c.textContent = n + ' sur ' + c.getAttribute('data-compte');
    }
    function efface(p) {
      // l'écran se vide d'un coup, sans rejouer les transitions à l'envers
      p.classList.add('net');
      $$('[data-noeud]', p).forEach(function (li) { li.classList.remove('vu'); li.style.removeProperty('--d'); });
      $('.verdict', p).classList.remove('vu');
      compte(p, 0);
      void p.offsetWidth;
      p.classList.remove('net');
    }
    function complet(p) {
      $$('[data-noeud]', p).forEach(function (li) { li.classList.add('vu'); li.style.removeProperty('--d'); });
      $('.verdict', p).classList.add('vu');
      var c = $('[data-compte]', p); if (c) compte(p, c.getAttribute('data-compte'));
    }
    function montreSource(i, avecFondu) {
      var texte = panneaux[i].getAttribute('data-source');
      if (!avecFondu) { source.textContent = texte; return; }
      source.classList.add('change');
      setTimeout(function () { source.textContent = texte; source.classList.remove('change'); }, 220);
    }
    function active(i) {
      panneaux.forEach(function (p, k) { p.classList.toggle('actif', k === i); });
    }

    // sans animation : l'état final, tout de suite
    function pose(i) {
      courant = i; affiche = scen[i];
      dessine(scen[i], 'neuf');
      x = 1000; place(1000);
      scen[i].etats.forEach(function (e, k) { etatNoeud(k, e, false); });
      active(i); complet(panneaux[i]);
      montreSource(i, false);
    }

    // un balayage : l'examen précédent reste à droite de la tête, estompé
    function lance(i, main) {
      if (enCours) {
        // un examen est en cours : il se termine d'un trait, le suivant part aussitôt
        attente = { i: i, main: main };
        vitesse = Math.max(vitesse, (1000 - x) / 240);
        return;
      }
      var ancien = courant, p = panneaux[i];
      lance0 = true; parMain = main; courant = i;
      dessine(affiche || PLAT, 'vieux');
      if (affiche && vieux.animate) vieux.animate([{ opacity: 1 }, { opacity: 0.38 }], { duration: 650, easing: 'ease-out' });
      affiche = scen[i];
      dessine(scen[i], 'neuf');
      noeuds.forEach(function (n) { if (!n.classList.contains('attente')) n.classList.add('ancien'); });
      efface(p);
      active(i);
      if (ancien !== i) montreSource(i, ancien !== -1);
      passe = [false, false, false, false, false];
      x = 0; vitesse = 1000 / DUREE; place(0);
      mon.classList.add('balaye');
      enCours = true; prec = performance.now();
      requestAnimationFrame(image);
    }
    function passeNoeud(k) {
      var p = panneaux[courant];
      etatNoeud(k, scen[courant].etats[k], true);
      constats(p, k).forEach(function (li, j) {
        li.style.setProperty('--d', (j * 0.11).toFixed(2) + 's');
        li.classList.add('vu');
        if ($('.coche', li)) {
          setTimeout(function () {
            compte(p, $$('.c-liste > li.vu', p).filter(function (v) { return $('.coche', v); }).length);
          }, j * 110 + 120);
        }
      });
    }
    function image(t) {
      // l'horodatage d'une image peut précéder l'instant du lancement : jamais de pas négatif
      var dt = Math.max(0, Math.min(48, t - prec)); prec = Math.max(prec, t);
      x = Math.min(1000, x + dt * vitesse);
      for (var k = 0; k < 5; k++) if (!passe[k] && x >= NX[k]) { passe[k] = true; passeNoeud(k); }
      place(x);
      if (x < 1000) { requestAnimationFrame(image); return; }
      enCours = false;
      mon.classList.remove('balaye');
      if (attente) {
        var s = attente; attente = null;
        setTimeout(function () { lance(s.i, s.main); }, 90);
        return;
      }
      var p = panneaux[courant];
      setTimeout(function () {
        if (enCours || panneaux[courant] !== p) return;
        $('.verdict', p).classList.add('vu');
        if (parMain) { annonce.textContent = ''; annonce.textContent = p.getAttribute('data-annonce'); }
      }, 140);
    }

    var selectionne = onglets(liste, panneaux, function (i, main) {
      if (!main) return;
      if (anime) lance(i, true);
      else { pose(i); annonce.textContent = panneaux[i].getAttribute('data-annonce'); }
    });

    // le lien entre une preuve et son maillon, au survol
    $$('[data-noeud]', mon).forEach(function (li) {
      var n = noeuds[+li.getAttribute('data-noeud')];
      li.addEventListener('mouseenter', function () { if (li.closest('.actif')) n.classList.add('lie'); });
      li.addEventListener('mouseleave', function () { n.classList.remove('lie'); });
    });

    rejoue.addEventListener('click', function () {
      var ic = $('.ic', rejoue);
      if (ic.animate && !calme()) ic.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)' }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' });
      if (anime) lance(courant < 0 ? 0 : courant, true);
      else annonce.textContent = panneaux[courant].getAttribute('data-annonce');
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { largeur = svg.clientWidth; hauteur = svg.clientHeight; place(x); }).observe(svg);
    }

    selectionne(0, false, false);
    if (!anime) { pose(0); mon.classList.add('pret'); return; }

    // première mise en route : ligne plate, maillons en attente, puis le premier balayage quand on le voit
    noeuds.forEach(function (n) { n.classList.add('attente'); });
    dessine(PLAT, 'vieux'); dessine(scen[0], 'neuf');
    courant = 0; active(0); efface(panneaux[0]); montreSource(0, false);
    x = 0; place(0);
    mon.classList.add('pret');
    courant = -1;
    function demarre() { if (!lance0) lance(0, false); }
    if ('IntersectionObserver' in window) {
      var vue = new IntersectionObserver(function (e) {
        if (!e[0].isIntersecting) return;
        vue.disconnect(); setTimeout(demarre, 380);
      }, { threshold: 0.6 });
      vue.observe($('.ecran-trace', mon));
    } else demarre();
    if (declencheur) declencheur(demarre);
  }

  /* ---------- onglets Windows / Mac ----------
     Le nouveau contenu se découvre de gauche à droite pendant que la hauteur suit. */
  function initBascule(bloc, depart) {
    var liste = $('[data-liste]', bloc), corps = $('[data-corps]', bloc);
    var panneaux = $$('[data-onglet]', liste).map(function (b) { return doc.getElementById(b.getAttribute('data-onglet')); });
    var enCours = [];
    var selectionne = onglets(liste, panneaux, function (i, main, k) {
      var ancien = panneaux[k], nouveau = panneaux[i];
      enCours.forEach(function (a) { try { a.finish(); } catch (e) {} }); enCours = [];
      if (!main || calme() || !corps.animate || !ancien) {
        panneaux.forEach(function (p, n) { p.hidden = n !== i; });
        return;
      }
      var h0 = corps.offsetHeight;
      panneaux.forEach(function (p) { p.hidden = p !== nouveau; });
      var h1 = corps.offsetHeight;
      ancien.hidden = false;
      corps.style.overflow = 'hidden';
      var hauteur = corps.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 620, easing: ressort() });
      // le nouveau contenu se découvre de gauche à droite, bord fondu
      var m = nouveau.style, MASQUE = 'linear-gradient(90deg,#000 45.45%,transparent 54.55%)';
      m.webkitMaskImage = m.maskImage = MASQUE; m.webkitMaskSize = m.maskSize = '220% 100%'; m.webkitMaskRepeat = m.maskRepeat = 'no-repeat';
      var entree = nouveau.animate({ maskPosition: ['100% 0', '0 0'], webkitMaskPosition: ['100% 0', '0 0'] }, { duration: 700, easing: BALAI });
      entree.onfinish = entree.oncancel = function () {
        m.webkitMaskImage = m.maskImage = m.webkitMaskSize = m.maskSize = m.webkitMaskRepeat = m.maskRepeat = '';
      };
      var sortie = ancien.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
      enCours = [hauteur, entree, sortie];
      sortie.onfinish = function () { if (!nouveau.hidden && ancien !== nouveau) ancien.hidden = true; sortie.cancel(); };
      hauteur.onfinish = hauteur.oncancel = function () { corps.style.overflow = ''; };
    });
    selectionne(depart || 0, false, false);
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
    var surEntete = initEntete();
    initCopie();
    initImpression();
    // le reste lit la mise en page : en tâches courtes, après le premier rendu
    requestAnimationFrame(function () {
      try { initMoniteur(); } catch (e) { secours(e); }
      setTimeout(function () {
        try {
          $$('[data-bascule]').forEach(function (bloc) {
            initBascule(bloc, bloc.getAttribute('data-bascule') === 'os' && os === 'mac' ? 1 : 0);
          });
        } catch (e) { secours(e); }
      }, 0);
    });

    var prevu = false;
    function auDefilement() { prevu = false; surEntete(window.scrollY); }
    window.addEventListener('scroll', function () {
      if (!prevu) { prevu = true; requestAnimationFrame(auDefilement); }
    }, { passive: true });
    auDefilement();
  }

  // en cas d'imprévu, on retombe sur la page sans script : tout est visible
  function secours(e) {
    racine.className = '';
    if (window.console) console.error(e);
  }
  try { demarre(); }
  catch (e) { secours(e); }
})();
