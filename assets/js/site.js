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
        { duration: 620, easing: 'cubic-bezier(.3,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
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

  /* ---------- titres découpés en mots (pour les faire monter un par un) ---------- */
  function decoupe(el) {
    var texte = el.textContent;
    var lu = doc.createElement('span'); lu.className = 'vh'; lu.textContent = texte;
    var vu = doc.createElement('span'); vu.setAttribute('aria-hidden', 'true');
    texte.split(' ').forEach(function (mot, k) {
      var cache = doc.createElement('span'); cache.className = 'mot';
      var dedans = doc.createElement('span'); dedans.textContent = mot; dedans.style.setProperty('--k', k);
      cache.appendChild(dedans);
      if (k) vu.appendChild(doc.createTextNode(' '));
      vu.appendChild(cache);
    });
    el.textContent = '';
    el.appendChild(lu); el.appendChild(vu);
  }

  /* ---------- apparitions au défilement ---------- */
  function initApparitions() {
    var blocs = $$('[data-app], .sec');
    if (calme() || !('IntersectionObserver' in window)) {
      blocs.forEach(function (b) { b.classList.add('vu'); });
      return;
    }
    var veille = new IntersectionObserver(function (entrees) {
      var rang = 0;
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (e.target.hasAttribute('data-app')) e.target.style.setProperty('--d', rang++);
        e.target.classList.add('vu');
        veille.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    blocs.forEach(function (b) { veille.observe(b); });
  }

  /* ---------- en-tête : menu, lien actif ---------- */
  function initEntete() {
    var entete = $('.entete'), nav = $('#nav'), menu = $('.menu-btn'), trait = $('.nav-trait');
    var liens = $$('a', nav), parId = {};
    liens.forEach(function (a) { parId[a.getAttribute('href').slice(1)] = a; });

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
      }, { rootMargin: '-42% 0px -56% 0px' });
      $$('main > section').forEach(function (s) { guet.observe(s); });
    }
    window.addEventListener('resize', placeTrait);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeTrait);

    return function (y) { entete.classList.toggle('defile', y > 8); };
  }

  /* ---------- le rejeu du scénario « DNS en panne » ---------- */
  function initRejeu() {
    var boite = $('[data-rejeu]');
    if (!boite) return;
    var maillons = $$('.maillon', boite), annonce = $('[data-annonce]', boite), bouton = $('[data-rejouer]', boite), statut = $('[data-statut]', boite);
    var PAS = 900;            // durée d'un maillon
    var minuteries = [];
    function plusTard(fn, ms) { minuteries.push(setTimeout(fn, ms)); }

    function remetAZero() {
      minuteries.forEach(clearTimeout); minuteries = [];
      annonce.textContent = ''; statut.textContent = '';
      boite.classList.add('net');
      boite.classList.remove('imprime', 'suit');
      boite.setAttribute('data-phase', 'attente');
      maillons.forEach(function (m) { m.classList.remove('encours', 'fait', 'lie'); });
      void boite.offsetWidth;
      boite.classList.remove('net');
    }
    function termine(avecAnnonce, imprime) {
      if (imprime) boite.classList.add('imprime');   // la tête d'impression descend sur le verdict
      boite.setAttribute('data-phase', 'fini');
      if (avecAnnonce) annonce.textContent = annonce.getAttribute('data-texte');
    }
    function joue() {
      if (calme()) { annonce.textContent = ''; termine(true); return; }
      remetAZero();
      boite.setAttribute('data-phase', 'lecture');
      maillons.forEach(function (m, i) {
        var t = i * PAS;
        if (i) plusTard(function () { maillons[i - 1].classList.add('lie'); }, t);
        plusTard(function () {
          m.classList.add('encours');
          statut.textContent = 'EXAMEN EN COURS \u00b7 ' + $('.m-nom', m).textContent.toUpperCase();
        }, t + (i ? 330 : 0));
        plusTard(function () { m.classList.remove('encours'); m.classList.add('fait'); }, t + 680);
      });
      plusTard(function () { termine(true, true); }, maillons.length * PAS + 160);
    }

    bouton.addEventListener('click', joue);

    // chaque preuve désigne le maillon où elle a été mesurée, et l'inverse
    var preuves = $$('.v-preuves li', boite), faits = $$('.faits li', boite), tactile = false;
    function eteint() {
      boite.classList.remove('suit');
      maillons.concat(preuves, faits).forEach(function (e) { e.classList.remove('cible'); });
    }
    function designe(cle, clesFaits) {
      if (boite.getAttribute('data-phase') !== 'fini') return;
      boite.classList.add('suit');
      maillons.forEach(function (m) { m.classList.toggle('cible', m.getAttribute('data-cle') === cle); });
      preuves.concat(faits).forEach(function (e) { e.classList.toggle('cible', clesFaits.indexOf(e.getAttribute('data-fait')) > -1); });
    }
    function relie(element, cle, clesFaits) {
      element.addEventListener('pointerenter', function (e) { tactile = e.pointerType === 'touch'; if (!tactile) designe(cle, clesFaits); });
      element.addEventListener('pointerleave', function () { if (!tactile) eteint(); });
      element.addEventListener('click', function (e) {   // au doigt : un appui allume, un autre éteint
        if (!tactile) return;
        var allume = element.classList.contains('cible') && boite.classList.contains('suit');
        eteint(); if (!allume) designe(cle, clesFaits);
        e.stopPropagation();
      });
    }
    preuves.forEach(function (pr) { relie(pr, pr.getAttribute('data-maillon'), [pr.getAttribute('data-fait')]); });
    maillons.forEach(function (m) {
      var cle = m.getAttribute('data-cle');
      var liees = preuves.filter(function (pr) { return pr.getAttribute('data-maillon') === cle; });
      if (liees.length) relie(m, cle, liees.map(function (pr) { return pr.getAttribute('data-fait'); }));
    });
    doc.addEventListener('click', function () { if (tactile) eteint(); });

    if (calme() || !('IntersectionObserver' in window)) { termine(false); return; }
    boite.setAttribute('data-phase', 'attente');
    // départ quand on voit vraiment la chaîne : en ligne (ordinateur), dès que les anneaux
    // et les noms sont à l'écran ; en colonne (téléphone), quand son haut a remonté au-dessus du milieu
    var chaine = $('.chaine', boite);
    var seuils = []; for (var s = 0; s <= 40; s++) seuils.push(s / 40);
    var premier = new IntersectionObserver(function (entrees) {
      var e = entrees[entrees.length - 1];
      if (!e.isIntersecting) return;
      var visible = e.intersectionRect.height, enLigne = innerWidth >= 860;
      if (enLigne ? visible < Math.min(130, e.boundingClientRect.height) : e.boundingClientRect.top > innerHeight * 0.55) return;
      premier.disconnect();
      // on laisse le haut de page finir d'arriver avant de lancer l'examen
      setTimeout(joue, Math.max(0, 1500 - performance.now()));
    }, { threshold: seuils });
    premier.observe(chaine);
  }

  /* ---------- onglets ---------- */
  function initOnglets(bloc, depart) {
    var liste = $('[data-liste]', bloc), corps = $('[data-corps]', bloc), trait = $('.onglets-trait', bloc);
    var boutons = $$('[data-onglet]', liste);
    var panneaux = boutons.map(function (b) { return doc.getElementById(b.getAttribute('data-onglet')); });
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

    function placeTrait() {
      if (courant < 0) return;
      var b = boutons[courant], retrait = courant === 0 ? 2 : 16;
      trait.style.setProperty('--x', (b.offsetLeft + retrait) + 'px');
      trait.style.setProperty('--w', (b.offsetWidth - retrait - 16) + 'px');
    }
    function choisit(i, anime, focus) {
      if (i === courant) return;
      var avant = corps.offsetHeight, sens = i > courant ? 1 : -1;
      boutons.forEach(function (b, k) {
        b.setAttribute('aria-selected', String(k === i));
        b.setAttribute('tabindex', k === i ? '0' : '-1');
        panneaux[k].hidden = k !== i;
      });
      courant = i;
      placeTrait();
      if (focus) boutons[i].focus();
      if (liste.scrollWidth > liste.clientWidth) {
        liste.scrollTo({ left: boutons[i].offsetLeft - 24, behavior: calme() ? 'auto' : 'smooth' });
      }
      if (!anime || calme() || !corps.animate) return;
      // la hauteur glisse de l'ancien panneau au nouveau, le contenu entre du bon côté
      var apres = corps.offsetHeight;
      corps.style.overflow = 'hidden';
      var glisse = corps.animate([{ height: avant + 'px' }, { height: apres + 'px' }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
      glisse.onfinish = glisse.oncancel = function () { corps.style.overflow = ''; };
      var p = panneaux[i];
      p.style.setProperty('--sens', sens);
      p.classList.remove('entre'); void p.offsetWidth; p.classList.add('entre');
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
    window.addEventListener('resize', placeTrait);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeTrait);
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

  /* ---------- section « L'examen » : le fil se remplit au défilement ---------- */
  function initExamen() {
    var boite = $('.examen-boite');
    if (!boite || calme()) return null;
    var items = $$('.examen > li', boite), centres = [], hauteur = 0, dernier = -2;
    boite.classList.add('suivi');

    function mesure() {
      var rayon = items[0].firstElementChild.offsetHeight / 2;
      centres = items.map(function (li) { return li.offsetTop + rayon; });
      hauteur = centres[centres.length - 1] - centres[0];
      boite.style.setProperty('--h', hauteur + 'px');
      dernier = -2;
    }
    function suit() {
      if (!hauteur) return;
      var repere = innerHeight * 0.62 - boite.getBoundingClientRect().top - centres[0];
      var p = borne(repere / hauteur, 0, 1);
      boite.style.setProperty('--p', p.toFixed(4));
      boite.style.setProperty('--o', p > 0.002 && p < 0.998 ? 1 : 0);
      var rang = -1;
      centres.forEach(function (c, i) { if (c - centres[0] <= p * hauteur + 1 && repere >= 0) rang = i; });
      if (rang === dernier) return;
      dernier = rang;
      items.forEach(function (li, i) {
        li.classList.toggle('passe', i <= rang);
        li.classList.toggle('actif', i === rang);
      });
    }
    mesure();
    window.addEventListener('resize', function () { mesure(); suit(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { mesure(); suit(); });
    return suit;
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
    if (!calme()) $$('[data-mots]').forEach(decoupe);

    $$('[data-onglets]').forEach(function (bloc) {
      initOnglets(bloc, bloc.getAttribute('data-onglets') === 'os' && os === 'mac' ? 1 : 0);
    });
    initCopie();
    initImpression();
    var surEntete = initEntete();
    var surExamen = initExamen();
    initRejeu();
    initApparitions();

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

    // le haut de page arrive une fois les polices prêtes (ou après 600 ms, pour ne pas attendre un fichier manquant)
    var pret = function () {
      requestAnimationFrame(function () { racine.classList.add('pret'); });
      setTimeout(function () { racine.classList.add('pose'); }, 2400);   // on retire le filtre de mise au point une fois le titre net
    };
    if (doc.fonts && doc.fonts.ready) {
      var parti = false, part = function () { if (!parti) { parti = true; pret(); } };
      doc.fonts.ready.then(part); setTimeout(part, 600);
    } else pret();
  }

  try { demarre(); }
  catch (e) {
    // en cas d'imprévu, on retombe sur la page sans script : tout est visible
    racine.className = '';
    if (window.console) console.error(e);
  }
})();
