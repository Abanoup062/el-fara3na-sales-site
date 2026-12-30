/* El Fara3na Sales — static site logic.
   Data lives in data/units.json. Edit that file; no rebuild needed. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app');

  var state = {
    lang: localStorage.getItem('ef.lang') || 'ar',
    data: null,
    f: { status: 'all', project: 'all', rooms: 'all', floor: 'all', avail: 'all', areaMin: '', areaMax: '', priceMin: '', priceMax: '', sort: 'new' }
  };

  /* ------------------------------------------------------------ helpers */
  function t(k) { var d = window.I18N[state.lang]; return d[k] != null ? d[k] : k; }
  function tf(k, vars) {
    return t(k).replace(/\{(\w+)\}/g, function (_, m) { return vars[m] != null ? vars[m] : ''; });
  }
  function L(o) { return o ? (o[state.lang] || o.ar || o.en || '') : ''; }
  function num(n) { return new Intl.NumberFormat('en-US').format(n); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function site() { return state.data.site; }
  function projects() { return state.data.projects; }
  /* a unit hidden by the Vestora store sync is out of the site entirely */
  function units() { return state.data.units.filter(function (u) { return u.hidden !== true; }); }
  function hasStatus(s) { return units().some(function (u) { return u.status === s; }); }
  var hasRent = function () { return hasStatus('rent'); };
  /* copy that mentions rentals only when the site actually has rentals */
  function tk(key) { return t(hasRent() ? key : key + 'Sale'); }
  function projectOf(id) { return projects().filter(function (p) { return p.id === id; })[0]; }
  function pname(p) { return p ? (p.name_en || p.name_ar || '') : ''; }
  function pnameAr(p) { return p ? (p.name_ar || '') : ''; }
  function nameBlock(p, cls) {
    var en = pname(p), ar = pnameAr(p);
    return esc(en) + (ar && ar !== en ? '<span class="' + cls + '">' + esc(ar) + '</span>' : '');
  }
  function parea(p) { return p ? L({ ar: p.area_ar, en: p.area_en }) : ''; }
  function unitOf(code) { return units().filter(function (u) { return u.code === code; })[0]; }
  function priceNum(u) { return num(u.price) + ' ' + t('egp'); }
  function contactOf(o) {
    var p = null;
    if (o && o.pricing) p = o;
    else if (o && o.project) p = projectOf(o.project);
    var c = (p && p.contact) || {};
    return {
      phone: c.phone || site().phone,
      phone_display: c.phone_display || site().phone_display,
      whatsapp: c.whatsapp || site().whatsapp
    };
  }
  function waLink(msg, c) { c = c || contactOf(null); return 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent(msg); }
  function waUnit(u) {
    return waLink(tf('waUnit', { code: u.code, project: whereOf(u) }), contactOf(u));
  }
  function waGeneral() { return waLink(t('waGeneral')); }
  function telLink(c) { c = c || contactOf(null); return 'tel:' + c.phone; }

  /* ------------------------------------------------- copy built from the data
     Figures in the site's copy are placeholders filled at render time, so an
     admin edit to a price, an area or a payment term shows up on the site
     without a code change. Tokens look like {{priceMin}}. */
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function arNum(n) { return String(n).replace(/\d/g, function (c) { return AR_DIGITS[+c]; }); }
  function span(arr) {
    var v = arr.filter(function (x) { return typeof x === 'number' && isFinite(x); });
    return v.length ? [Math.min.apply(null, v), Math.max.apply(null, v)] : [0, 0];
  }
  function typeRanges(us) {
    var groups = [], seen = {};
    us.forEach(function (u) {
      var label = uType(u);
      if (!label) return;
      if (!seen[label]) { seen[label] = { label: label, areas: [] }; groups.push(seen[label]); }
      seen[label].areas.push(u.area_sqm);
    });
    var en = state.lang === 'en';
    groups.sort(function (a, b) { return span(a.areas)[0] - span(b.areas)[0]; });
    return groups.map(function (g) {
      var r = span(g.areas);
      if (r[0] === r[1]) return g.label + ' ' + num(r[0]) + ' م²';
      var tail = en ? num(r[0]) + '–' + num(r[1]) + ' m²' : num(r[0]) + ' لـ ' + num(r[1]) + ' م²';
      return g.label + ' ' + (en ? 'of ' : 'من ') + tail;
    }).join(en ? ', ' : '، ');
  }
  function projCtx(p) {
    var us = p ? units().filter(function (u) { return u.project === p.id; }) : [];
    var pr = (p && p.pricing) || {};
    var floors = 0, labels = [];
    us.forEach(function (u) {
      if (u.floor != null && u.floor > floors) floors = u.floor;
      var fl = L(u.floor_label || {});
      if (fl && labels.indexOf(fl) < 0) labels.push(fl);
    });
    /* the ranges in the copy describe the residential units; a commercial
       ground unit has its own area and price and gets its own token */
    var resi = us.filter(function (u) { return u.kind !== 'ground'; });
    var areas = [];
    resi.forEach(function (u) { if (areas.indexOf(u.area_sqm) < 0) areas.push(u.area_sqm); });
    areas.sort(function (a, b) { return a - b; });
    var ar = span(areas), pc = span(resi.map(function (u) { return u.price; }));
    var pm = span(resi.map(function (u) { return u.per_m; }));
    var ground = us.filter(function (u) { return u.kind === 'ground'; })[0];
    var c = {
      count: num(us.length),
      floors: floors, floorsAr: arNum(floors),
      levels: labels.length, levelsAr: arNum(labels.length),
      areaMin: num(ar[0]), areaMax: num(ar[1]),
      priceMin: num(pc[0]), priceMax: num(pc[1]),
      perMMin: num(pm[0]), perMMax: num(pm[1]),
      areaList: areas.map(num).join(' و'),
      types: typeRanges(resi),
      groundArea: ground ? num(ground.area_sqm) : '',
      down: pr.down_pct != null ? pr.down_pct : '',
      balance: pr.down_pct != null ? 100 - pr.down_pct : '',
      months: pr.inst_count != null ? pr.inst_count : '',
      delivery: p && p.delivery_months != null ? p.delivery_months : '',
      cashDisc: pr.cash_disc_pct != null ? pr.cash_disc_pct : '',
      down50Disc: pr.down50_disc_pct != null ? pr.down50_disc_pct : '',
      instCount: pr.inst_count != null ? pr.inst_count : '',
      instEvery: pr.inst_every_months != null ? pr.inst_every_months : '',
      down35: 35, down50: 50,
      maintPct: p && p.fees && p.fees.maintenance_pct != null ? p.fees.maintenance_pct : '',
      meterFee: p && p.fees && p.fees.meter_fee != null ? num(p.fees.meter_fee) : '',
      planCount: pr.plans ? pr.plans.length
        : (pr.mode === 'single' ? 1 : (pr.flats ? (pr.flats.per_m_down50 ? 3 : 2) : ''))
    };
    if (pr.flats) {
      c.cashPerM = num(pr.flats.per_m_cash);
      c.down35PerM = num(pr.flats.per_m_down35);
      c.down50PerM = num(pr.flats.per_m_down50);
    }
    if (pr.ground) c.groundPerM = num(pr.ground.per_m_list);
    if (pr.plans) {
      pr.plans.forEach(function (pl, i) {
        c['p' + (i + 1) + 'Down'] = pl.down_pct != null ? pl.down_pct : '';
        c['p' + (i + 1) + 'Count'] = pl.count != null ? pl.count : '';
        if (pl.mode === 'cash' && pl.discount_pct != null) c.cashDisc = pl.discount_pct;
      });
    }
    return c;
  }
  function fillCopy(str, ctx) {
    if (!str) return '';
    return String(str).replace(/\{\{(\w+)\}\}/g, function (m, k) {
      return ctx && ctx[k] != null && ctx[k] !== '' ? ctx[k] : m;
    });
  }
  function copyP(p, str) { return fillCopy(str, projCtx(p)); }
  function tP(p, k) { return fillCopy(t(k), projCtx(p)); }
  function unitCtx(u) {
    var p = u && u.project ? projectOf(u.project) : null;
    var pr = (p && p.pricing) || {};
    return {
      area: num(u.area_sqm),
      price: num(u.price),
      perM: num(u.per_m || Math.round(u.price / (u.area_sqm || 1))),
      beds: u.bedrooms != null ? num(u.bedrooms) : '',
      down: pr.down_pct != null ? pr.down_pct : '',
      months: pr.inst_count != null ? pr.inst_count : '',
      delivery: p && p.delivery_months != null ? p.delivery_months : '',
      priceAlt: u.price_alt != null ? num(u.price_alt) : ''
    };
  }
  function copyU(u, str) { return fillCopy(str, unitCtx(u)); }
  function uType(u) { return copyU(u, L(u.type || {})); }

  /* plan-level figures: the count and cadence live in the plan object */
  function planCtx(pl) {
    pl = pl || {};
    return {
      count: pl.count != null ? pl.count : '',
      down: pl.down_pct != null ? pl.down_pct : '',
      years: pl.years != null ? pl.years : '',
      disc: pl.discount_pct != null ? pl.discount_pct : '',
      every: 3
    };
  }

  /* site-wide figures for the home page copy: every number comes from a project's pricing block, its fees or its units */
  function siteCtx() {
    var mag = projectOf('magawish'), ves = projectOf('vestora');
    var mg = (mag && mag.pricing && mag.pricing.plans) || [];
    var d1 = mg[0] || {}, d2 = mg[1] || {};
    var cashPl = mg.filter(function (x) { return planIsCash(x); })[0] || {};
    var vp = (ves && ves.pricing) || {};
    var fees = (mag && mag.fees) || {};
    var magUs = units().filter(function (u) { return u.project === 'magawish'; });
    var magPerM = span(magUs.map(function (u) { return u.per_m || Math.round(u.price / (u.area_sqm || 1)); }));
    var en = state.lang === 'en';
    return {
      magPlans: mg.length ? num(mg.length) : '',
      magD1: d1.down_pct != null ? d1.down_pct : '',
      magC1: d1.count != null ? d1.count : '',
      magY1: planYearsTxt(d1, en),
      magD2: d2.down_pct != null ? d2.down_pct : '',
      magC2: d2.count != null ? d2.count : '',
      magY2: planYearsTxt(d2, en),
      magCash: cashPl.discount_pct != null ? cashPl.discount_pct : '',
      maintPct: fees.maintenance_pct != null ? fees.maintenance_pct : '',
      meterFee: fees.meter_fee != null ? num(fees.meter_fee) : '',
      magPerMMin: num(magPerM[0]),
      magPerMMax: num(magPerM[1]),
      vesCashPerM: vp.flats && vp.flats.per_m_cash != null ? num(vp.flats.per_m_cash) : '',
      vesCashDisc: vp.cash_disc_pct != null ? vp.cash_disc_pct : '',
      vesGroundPerM: vp.ground && vp.ground.per_m_list != null ? num(vp.ground.per_m_list) : '',
      vesDown35: 35, vesDown50: 50,
      vesDown50Disc: vp.down50_disc_pct != null ? vp.down50_disc_pct : ''
    };
  }

  /* share the unit's own link: WhatsApp send plus copy */
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }
  function unitURL(u) { return location.href.split('#')[0] + '#/unit/' + encodeURIComponent(u.code); }
  function unitShare(u) {
    var url = unitURL(u);
    var msg = tf('shareMsg', { code: u.code, project: whereOf(u), url: url });
    return '<div class="share-row">' +
      '<a class="btn btn-outline btn-sm" href="https://wa.me/?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">' +
        ico('wa') + '<span>' + esc(t('shareWa')) + '</span></a>' +
      '<button class="btn btn-cream btn-sm" type="button" data-copy="' + esc(url) + '">' +
        ico('link') + '<span data-copy-label>' + esc(t('copyLink')) + '</span></button>' +
    '</div>';
  }

  var ICONS = {
    wa: '<path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2m0 18.15c-1.55 0-3.07-.42-4.4-1.2l-.32-.19-3.11.82.83-3.04-.2-.33a8.2 8.2 0 0 1-1.26-4.3c0-4.54 3.7-8.23 8.24-8.23 4.55 0 8.24 3.69 8.24 8.23 0 4.55-3.69 8.24-8.24 8.24m4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28"/>',
    phone: '<path d="M6.6 10.8a13.5 13.5 0 0 0 6.6 6.6l2-2c.3-.3.7-.4 1.1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.2c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1.1l-2 2.2z"/>',
    chev: '<path d="m15 6-6 6 6 6"/>',
    bed: '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M7 10V7a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v3"/>',
    bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3zM6 12V6a2 2 0 0 1 4 0"/>',
    area: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/>',
    pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    key: '<circle cx="8" cy="12" r="3"/><path d="M11 12h9M17 12v3M20 12v2"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 11.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor" stroke="none"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };

  function ico(name, cls) {
    var fill = name === 'wa' || name === 'play' ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
    return '<svg viewBox="0 0 24 24" width="18" height="18" ' + fill + ' class="' + (cls || '') + '" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  /* ------------------------------------------------------------- chrome */
  function bannerHTML(r) {
    if (!routeIsPlaceholder(r)) return '';
    return '<div class="ph-banner" role="note">' + esc(t('phBanner')) + '</div>';
  }

  function headerHTML(path) {
    var links = [
      ['#/', 'navHome', path === '/'],
      ['#/units', 'navUnits', path === '/units'],
      ['#/projects', 'navProjects', path === '/projects'],
      ['#/about', 'navAbout', path === '/about']
    ];
    var nav = links.map(function (l) {
      return '<a href="' + l[0] + '"' + (l[2] ? ' aria-current="page"' : '') + '>' + esc(t(l[1])) + '</a>';
    }).join('');
    return '' +
      '<header class="site-header">' +
        '<div class="wrap header-in">' +
          '<a class="brand" href="#/" aria-label="' + esc(site().brand_ar) + '">' +
            '<img src="assets/img/logo.webp" alt="" width="40" height="40">' +
            '<span class="brand-text">' +
              '<span class="brand-name">' + esc(L({ ar: site().brand_ar, en: site().brand_en })) + '</span>' +
              '<span class="brand-sub latin">' + esc(t('brandSub')) + '</span>' +
            '</span>' +
          '</a>' +
          '<nav class="main-nav" aria-label="' + esc(t('menu')) + '">' + nav + '</nav>' +
          '<div class="header-actions">' +
            '<button class="lang-btn" type="button" data-lang aria-label="' + esc(t('langLabel')) + '">' +
              '<span class="latin">' + esc(t('langShort')) + '</span>' +
            '</button>' +
            '<a class="btn btn-gold btn-sm" href="' + waGeneral() + '" target="_blank" rel="noopener">' +
              ico('wa') + '<span>' + esc(t('wa')) + '</span>' +
            '</a>' +
            '<button class="menu-btn" type="button" data-menu aria-label="' + esc(t('menu')) + '" aria-expanded="false">' + ico('menu') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="mobile-nav" data-mobile-nav data-open="false">' +
          '<ul>' + nav + '<li><a href="' + waGeneral() + '" target="_blank" rel="noopener">' + esc(t('whatsapp')) + '</a></li></ul>' +
        '</div>' +
      '</header>';
  }

  function footerHTML() {
    var s = site();
    var hours = L({ ar: s.hours_ar, en: s.hours_en });
    return '' +
      '<footer class="site-footer footer">' +
        '<div class="wrap footer-in">' +
          '<div>' +
            '<div class="footer-brand">' +
              '<img src="assets/img/logo.webp" alt="" width="38" height="38">' +
              '<b>' + esc(L({ ar: s.brand_ar, en: s.brand_en })) + '</b>' +
            '</div>' +
            '<p class="footer-tag">' + esc(L({ ar: s.tagline_ar, en: s.tagline_en })) + '</p>' +
          '</div>' +
          '<div>' +
            '<h3>' + esc(t('footerContact')) + '</h3>' +
            '<ul>' +
              '<li class="contact-li">' + ico('phone') + '<a href="' + telLink() + '" dir="ltr">' + esc(s.phone_display) + '</a></li>' +
              '<li class="contact-li">' + ico('wa') + '<a href="' + waGeneral() + '" target="_blank" rel="noopener">' + esc(t('whatsapp')) + '</a></li>' +
              (s.email ? '<li class="contact-li">' + ico('mail') + '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></li>' : '') +
              '<li class="contact-li">' + ico('pin') + '<span>' + esc(L({ ar: s.address_ar, en: s.address_en })) + '</span></li>' +
              (hours ? '<li class="contact-li">' + ico('clock') + '<span>' + esc(hours) + '</span></li>' : '') +
            '</ul>' +
          '</div>' +
          '<div>' +
            '<h3>' + esc(t('footerLinks')) + '</h3>' +
            '<ul>' +
              '<li><a href="#/">' + esc(t('navHome')) + '</a></li>' +
              '<li><a href="#/units">' + esc(t('navUnits')) + '</a></li>' +
              '<li><a href="#/projects">' + esc(t('navProjects')) + '</a></li>' +
              '<li><a href="#/about">' + esc(t('navAbout')) + '</a></li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="wrap"><div class="footer-bottom">' +
          '<span>' + esc(t('rights')) + '</span>' +
          (s.placeholder ? '<span>' + esc(t('footerDisclaimer')) + '</span>' : '') +
        '</div></div>' +
      '</footer>';
  }

  /* ----------------------------------------------------------- components */
  function whereOf(u) {
    var p = u.project ? projectOf(u.project) : null;
    return p ? pname(p) : L(u.location);
  }
  function locOf(u) { return L(u.location); }

  function unitCard(u, opts) {
    opts = opts || {};
    var real = isReal(u);
    var wa = real ? vpWa(u) : waUnit(u);
    var proj = opts.showProject && u.project ? projectOf(u.project) : null;
    var label = opts.showProject
      ? (proj ? (state.lang === 'en' ? (pname(proj) || pnameAr(proj)) : (pnameAr(proj) || pname(proj))) : locOf(u))
      : '';
    return '' +
      '<article class="card">' +
        '<a class="card-link" href="#/unit/' + esc(u.code) + '" aria-label="' + esc(uType(u) + ' ' + u.code) + '"></a>' +
        '<div class="card-media">' +
          '<img class="' + (u.card_fit === 'contain' ? 'is-contain' : '') + '" src="' + esc(u.card_image || u.images[0]) + '" alt="' + esc(uType(u) + ' — ' + locOf(u)) + '" loading="lazy" width="800" height="600">' +
          (u.placeholder ? '<div class="card-badges"><span class="badge badge-ph">' + esc(t('phChip')) + '</span></div>' : '') +
          '<span class="code-chip"><span class="num" dir="ltr">' + esc(u.code) + '</span></span>' +
        '</div>' +
        '<div class="card-body">' +
          (label ? '<p class="card-proj">' + ico('pin') + esc(label) + '</p>' : '') +
          '<h3 class="card-title">' + esc(uType(u)) + '</h3>' +
          (proj ? '<p class="card-meta">' + ico('pin') + esc(locOf(u)) + '</p>' : '' ) +
          '<div class="card-specs">' +
            '<span>' + ico('area') + esc(num(u.area_sqm)) + ' ' + esc(t('sqm')) + '</span>' +
            (u.bedrooms != null ? '<span>' + ico('bed') + esc(num(u.bedrooms)) + '</span>' : '') +
            (u.bathrooms != null && u.bathrooms > 1 ? '<span>' + ico('bath') + esc(num(u.bathrooms)) + '</span>' : '') +
          '</div>' +
          '<div class="card-price"><b class="num">' + esc(priceNum(u)) + '</b>' +
            (u.price_unit === 'month' ? '<small>' + esc(t('perMonth')) + '</small>' : '') +
          '</div>' +
          cardInstalments(u) +
          '<div class="card-cta">' +
            '<a class="btn btn-gold btn-block btn-sm" href="' + wa + '" target="_blank" rel="noopener">' +
              ico('wa') + '<span>' + esc(t('wa')) + '</span>' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function cardInstalments(u) {
    if (!isReal(u)) return '';
    var n = vpNumbers(u);
    var pl = (n.plans || []).filter(function (x) { return x.down > 0; })[0];
    if (!pl) return '';
    return '<div class="card-inst"><span>' + esc(t(monthlyPlan(u) ? 'cardInstM' : 'cardInst')) + ' <b class="num">' + esc(egp(pl.inst)) + '</b></span>' +
      '<span>' + esc(t('cardDown')) + ' <b class="num">' + esc(egp(pl.down)) + '</b></span></div>';
  }

  function projWa(p) {
    var en = state.lang === 'en';
    var where = pname(p) + (pnameAr(p) && pnameAr(p) !== pname(p) ? ' (' + pnameAr(p) + ')' : '') + ', ' + parea(p);
    return waLink((en
      ? 'Hello, I would like to know more about ' + where + '.'
      : 'مرحبًا، عايز أعرف تفاصيل أكتر عن مشروع ' + where + '.'));
  }

  function projectCard(p) {
    var list = units().filter(function (u) { return u.project === p.id; });
    var n = list.length;
    var prices = list.map(function (u) { return u.price; }).filter(function (v) { return v > 0; });
    var from = prices.length ? Math.min.apply(null, prices) : 0;
    var kindMap = {};
    list.forEach(function (u) {
      var k = roomText(u);
      if (k) kindMap[k] = (u.bedrooms == null ? 0 : u.bedrooms);
    });
    var kinds = Object.keys(kindMap).sort(function (a, b) { return kindMap[a] - kindMap[b]; });
    return '' +
      '<article class="pcard">' +
        '<a class="card-link" href="#/project/' + esc(p.id) + '" aria-label="' + esc(pname(p)) + '"></a>' +
        '<div class="pcard-media' + ((p.card_cover_fit || p.cover_fit) === 'contain' ? ' is-contain' : '') + '"><img class="' + ((p.card_cover_fit || p.cover_fit) === 'contain' ? 'is-contain' : '') + '" src="' + esc(p.card_cover || p.cover) + '" alt="' + esc(pname(p)) + '" loading="lazy" width="800" height="500"></div>' +
        '<div class="pcard-body">' +
          '<h3>' + nameBlock(p, 'pcard-ar') + (p.placeholder ? ' <span class="badge badge-ph">' + esc(t('phChip')) + '</span>' : '') + '</h3>' +
          '<p class="area">' + ico('pin') + esc(L(p.area_ar ? { ar: p.area_ar, en: p.area_en } : p.name)) + '</p>' +
          (kinds.length ? '<p class="ptypes">' + esc(kinds.slice(0, 3).join(' · ')) + '</p>' : '') +
          (from ? '<p class="pfrom">' + esc(t('projFrom')) + ' <b class="num">' + esc(egp(from)) + '</b></p>' : '') +
          '<div class="count"><span>' + esc(t('projectUnits')) + '</span><b class="num">' + n + ' ' + esc(t('unitsWord')) + '</b></div>' +
          '<div class="pcard-cta">' +
            '<a class="btn btn-outline btn-sm" href="#/project/' + esc(p.id) + '">' + esc(t('projDetails')) + '</a>' +
            '<a class="btn btn-gold btn-sm" href="' + projWa(p) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('wa')) + '</span></a>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /* position of a project in site.home_priority (0 = first), else a high rank */
  function projRank(id) {
    var pr = (site() && site().home_priority) || [];
    var i = id ? pr.indexOf(id) : -1;
    return i < 0 ? 99 : i;
  }

  function projectStrip(status) {
    var ps = projects().filter(function (p) {
      return units().some(function (u) { return u.project === p.id && u.status === status; });
    }).sort(function (a, b) { return projRank(a.id) - projRank(b.id); });
    if (!ps.length) return '';
    return '<div class="pstrip">' + ps.map(function (p) {
      var n = units().filter(function (u) { return u.project === p.id; }).length;
      return '<a class="pchip" href="#/project/' + esc(p.id) + '">' +
        '<b>' + esc(pname(p)) + '</b>' +
        '<span>' + (pnameAr(p) && pnameAr(p) !== pname(p) ? esc(pnameAr(p)) + ' · ' : '') + esc(parea(p)) + ' · ' + n + ' ' + esc(t('unitsWord')) + '</span>' +
      '</a>';
    }).join('') + '</div>';
  }

  function plansHTML(u) {
    if (!u.payment_plans || !u.payment_plans.length) return '';
    var rows = u.payment_plans.map(function (pl) {
      var down = Math.round(u.price * pl.down_pct / 100);
      var monthly = pl.months ? Math.round((u.price - down) / pl.months / 1000) * 1000 : 0;
      return '<tr>' +
        '<td><b class="num">' + pl.down_pct + '%</b><span class="muted num">' + esc(num(down) + ' ' + t('egp')) + '</span></td>' +
        '<td>' + (pl.months ? '<span class="num">' + pl.months + '</span> ' + esc(t('monthsWord')) : esc(t('cashOnce'))) + '</td>' +
        '<td class="num">' + (pl.months ? esc(num(monthly) + ' ' + t('egp')) : '—') + '</td>' +
      '</tr>';
    }).join('');
    return '<section class="block" id="plans"><h2>' + esc(t('plansTitle')) + '</h2>' +
      '<div class="table-wrap"><table class="plans"><thead><tr>' +
        '<th>' + esc(t('planDown')) + '</th><th>' + esc(t('planMonths')) + '</th><th>' + esc(t('planMonthly')) + '</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="table-note">' + esc(t('planNote')) + '</p></section>';
  }

  function grid(list) {
    if (!list.length) return '<div class="empty">' + esc(t('emptyResults')) + '</div>';
    return '<div class="grid-units">' + list.map(unitCard).join('') + '</div>';
  }

  function countTag(n) {
    return '[[C' + n + ']]';
  }
  function emptySection() {
    return '<p class="section-empty">' + esc(t('noUnitsYet')) + '</p>';
  }

  function sectionHead(title, sub, link, status, label, level) {
    var tag = level === 1 ? 'h1' : 'h2';
    var ttl = esc(title).replace(/\[\[C(\d+)\]\]/g, function (_, n) {
      return '<span class="count-tag"><b class="num">' + n + '</b> ' + esc(t('unitsWord')) + '</span>';
    });
    return '<div class="section-head"><div><' + tag + '>' + ttl + '</' + tag + '>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' +
      (link ? '<a class="section-link" href="' + link + '"' + (status ? ' data-status="' + status + '"' : '') + '>' +
        esc(label || t('viewAll')) + ico('chev', 'chev') + '</a>' : '') + '</div>';
  }

  /* ---------------------------------------------------- availability */
  function pricingOf(u) { var p = u.project ? projectOf(u.project) : null; return p && p.pricing ? p.pricing : null; }
  /* Projects whose instalments fall due every month rather than every quarter. */
  function monthlyPlan(u) { var p = pricingOf(u); return !!(p && p.period === 'month'); }
  function isReal(u) { return !!pricingOf(u); }
  function isAvail(u) { return u.availability !== 'sold'; }
  function availUnits() { return units().filter(isAvail); }
  function zoneOf(u) { var p = pricingOf(u); if (!p) return null; return u.floor === 0 ? p.ground : p.flats; }
  function egp(v) { return num(v) + ' ' + t('egp'); }
  function routeIsPlaceholder(r) {
    if (!site().placeholder) return false;
    if (r.name === 'project') { var p = projectOf(r.id); return !!(p && p.placeholder); }
    if (r.name === 'unit') { var u = unitOf(r.code); return !!(u && u.placeholder); }
    return false;
  }

  /* ------------------------------------------------ Vestora Plaza depth */
  function roomText(u) {
    if (!u.bedrooms) return t('vpStudio');
    if (u.bedrooms === 1) return t('vpRoom1');
    if (u.bedrooms === 2) return t('vpRoom2');
    return tf('vpRoomsN', { n: u.bedrooms });
  }

  function unitNoTxt(u) { return u.unit_label != null ? String(u.unit_label) : String(u.unit_no); }

  function vpUnitName(u) {
    if (u.kind === 'ground') return t('vpGround');
    if (u.kind === 'studio') return t('vpStudio') + ' ' + unitNoTxt(u);
    return t('vpFlat') + ' ' + unitNoTxt(u);
  }

  function ltrIsolate(txt) { return '\u2066' + txt + '\u2069'; }

  function downRange(plans) {
    var v = plans.filter(function (x) { return x.down_pct; }).map(function (x) { return x.down_pct; }).sort(function (a, b) { return a - b; });
    return v[0] + '–' + v[v.length - 1] + '%';
  }

  function termsHTML(p) {
    if (!p.terms || !p.terms.items || !p.terms.items.length) return '';
    var en = state.lang === 'en';
    var rows = p.terms.items.map(function (it) {
      return '<div class="term"><dt>' + esc(en ? it.t_en : it.t_ar) + '</dt><dd>' + esc(copyP(p, en ? it.d_en : it.d_ar)) + '</dd></div>';
    }).join('');
    return '<section class="section" id="terms"><h2>' + esc(en ? p.terms.title_en : p.terms.title_ar) + '</h2>' +
      '<dl class="terms-list">' + rows + '</dl>' +
      '<p class="table-note governs">' + ico('info') + '<span>' + esc(en ? p.terms.governs_en : p.terms.governs_ar) + '</span></p></section>';
  }

  function sitePhotoHTML(p) {
    if (!p.site_photo) return '';
    var en = state.lang === 'en', sp = p.site_photo;
    return '<section class="section site-photo-sec"><h2>' + esc(t('sitePhotoTitle')) + '</h2>' +
      '<figure class="site-photo"><img src="' + esc(sp.src) + '" alt="' + esc(en ? sp.caption_en : sp.caption_ar) + '" loading="lazy" width="975" height="482">' +
      '<figcaption><span class="real-chip">' + esc(t('sitePhotoChip')) + '</span><span>' + esc(en ? sp.caption_en : sp.caption_ar) + '</span></figcaption></figure>' +
      '<p class="table-note">' + esc(en ? sp.note_en : sp.note_ar) + '</p></section>';
  }

  function planIsCash(pl) { return !!(pl && (pl.mode === 'cash' || (pl.discount_pct && !pl.down_pct))); }
  function planYearsTxt(pl, en) {
    if (en && pl.years_en) return pl.years_en;
    if (!en && pl.years_ar) return pl.years_ar;
    return en ? pl.years + ' years' : pl.years + ' سنة';
  }
  function planCountTxt(pl, en) {
    var s = (en && pl.count_en) || (!en && pl.count_ar) || (en ? pl.count + ' quarterly instalments' : pl.count + ' أقساط ربع سنوية');
    return fillCopy(s, planCtx(pl));
  }

  function vpNumbers(u) {
    var p = pricingOf(u), area = u.area_sqm, total = u.price;
    if (p.mode === 'downplans') {
      var perM0 = u.per_m || Math.round(total / area);
      var pls = p.plans.map(function (pl) {
        if (planIsCash(pl)) {
          var cp = Math.round(total * (100 - (pl.discount_pct || 0)) / 100);
          return {
            key: 'cash', cash: true, name: tf('vpCashDiscPct', { p: pl.discount_pct }), disc: '',
            perM: Math.round(cp / area), total: cp, list: total, down: 0, inst: 0, count: 0, years: 0,
            discount_pct: pl.discount_pct, plan: pl
          };
        }
        var dn = Math.round(total * pl.down_pct / 100);
        return {
          key: 'd' + pl.down_pct, name: tf('vpDownPct', { p: pl.down_pct }), disc: '',
          perM: perM0, total: total, down: dn,
          inst: Math.round((total - dn) / pl.count), count: pl.count, years: pl.years, plan: pl
        };
      });
      var firstPl = pls.filter(function (x) { return !x.cash; })[0] || pls[0];
      return { total: total, perM: perM0, down: firstPl.down, inst: firstPl.inst, plans: pls };
    }
    if (p.mode === 'single') {
      var down = Math.round(total * p.down_pct / 100);
      var inst = Math.round((total - down) / p.inst_count);
      var perM = u.per_m || Math.round(total / area);
      return {
        total: total, perM: perM, down: down, inst: inst,
        plans: [{ key: 'main', name: tf('vpDownPct', { p: p.down_pct }), disc: '', perM: perM, total: total, down: down, inst: inst }]
      };
    }
    var z = zoneOf(u);
    var d35 = Math.round(total * 0.35);
    var out = {
      total: total,
      perM: Math.round(total / area),
      cash: area * z.per_m_cash,
      d35: d35,
      i35: Math.round((total - d35) / p.inst_count),
      plans: []
    };
    var pc = projectOf(u.project);
    out.plans.push({ key: 'cash', name: t('vpCash'), disc: tP(pc, 'vpDisc15'), perM: z.per_m_cash, total: area * z.per_m_cash, down: 0, inst: 0 });
    out.plans.push({ key: 'd35', name: tP(pc, 'vpDown35'), disc: '', perM: z.per_m_down35, total: area * z.per_m_down35, down: d35, inst: out.i35 });
    if (z.per_m_down50) {
      var t50 = area * z.per_m_down50, d50 = Math.round(t50 * 0.5);
      out.plans.push({ key: 'd50', name: tP(pc, 'vpDown50'), disc: tP(pc, 'vpDisc5'), perM: z.per_m_down50, total: t50, down: d50, inst: Math.round((t50 - d50) / p.inst_count) });
    }
    return out;
  }

  function vpWa(u, c) {
    var p = projectOf(u.project), n = vpNumbers(u), pr = p.pricing;
    var en = state.lang === 'en', lines = [];
    var where = pname(p) + (pnameAr(p) && pnameAr(p) !== pname(p) ? ' (' + pnameAr(p) + ')' : '') + ', ' + parea(p);
    lines.push(en
      ? 'Hello, I would like to book a viewing at ' + where + '.'
      : 'مرحبًا، عايز أحجز معاينة في مشروع ' + where + '.');
    lines.push((en ? 'Unit code: ' : 'كود الوحدة: ') + u.code);
    lines.push((en ? 'Floor: ' : 'الدور: ') + L(u.floor_label));
    lines.push((en ? 'Unit number: ' : 'رقم الوحدة: ') + unitNoTxt(u));
    lines.push((en ? 'Area: ' : 'المساحة: ') + u.area_sqm + ' m²');
    if (u.bedrooms) lines.push((en ? 'Bedrooms: ' : 'عدد غرف النوم: ') + u.bedrooms);
    lines.push((en ? 'Total price: ' : 'إجمالي السعر: ') + egp(n.total));
    lines.push((en ? 'Price per m²: ' : 'سعر المتر: ') + egp(n.perM));
    if (pr.mode === 'downplans') {
      n.plans.forEach(function (pl) {
        if (pl.cash) {
          lines.push(pl.name + ': ' + egp(pl.total) + (en ? ' — one payment' : ' — دفعة واحدة'));
          return;
        }
        lines.push((en ? pl.name + ' — down payment: ' : pl.name + ' — المقدم: ') + egp(pl.down) +
          (en ? ', then ' + pl.count + ' quarterly instalments of ' : '، وبعدها ' + pl.count + ' أقساط ربع سنوية بقيمة ') + egp(pl.inst));
      });
    } else if (pr.mode === 'single') {
      lines.push((en ? pr.down_pct + '% down payment: ' : 'المقدم ' + pr.down_pct + '%: ') + egp(n.down));
      lines.push(pr.period === 'month'
        ? ((en ? pr.inst_count + ' monthly instalments of ' : pr.inst_count + ' قسط شهري بقيمة ') + egp(n.inst))
        : ((en ? 'Instalment every 3 months (' + pr.inst_count + ' in total): '
               : 'القسط كل 3 شهور (' + pr.inst_count + ' أقساط): ') + egp(n.inst)));
    } else {
      lines.push((en ? 'Cash price (15% off): ' : 'سعر الكاش (خصم 15%): ') + egp(n.cash));
      lines.push((en ? '35% down payment: ' : 'المقدم 35%: ') + egp(n.d35));
      lines.push((en ? 'Instalment every 3 months (' + pr.inst_count + ' in total): '
                     : 'القسط كل 3 شهور (' + pr.inst_count + ' أقساط): ') + egp(n.i35));
    }
    lines.push(en ? 'When can I see the unit?' : 'إمتى أقدر أشوف الوحدة؟');
    return waLink(lines.join('\n'), c || contactOf(u));
  }

  /* Viewing CTAs open the site-wide WhatsApp; on a project with its own sales
     number, that number stays the printed number and the tel: only. */
  function bookWa(u) { return vpWa(u, contactOf(null)); }

  function vpUnitPlans(u) {
    var n = vpNumbers(u), p = pricingOf(u), mo = monthlyPlan(u);
    var cards = n.plans.map(function (pl) {
      var rows;
      if (pl.cash) {
        rows = '<div class="prow"><span>' + esc(t('vpListTotal')) + '</span><b class="num">' + esc(egp(pl.list || pl.total)) + '</b></div>' +
          '<div class="prow"><span>' + esc(tf('vpCashDiscPct', { p: pl.discount_pct })) + '</span><b class="num">' + esc(egp(pl.total)) + '</b></div>' +
          '<div class="prow"><span>' + esc(t('vpPay')) + '</span><b>' + esc(t('vpOnce')) + '</b></div>';
      } else {
      rows = '<div class="prow"><span>' + esc(t('vpPerM')) + '</span><b class="num">' + esc(egp(pl.perM)) + '</b></div>' +
        '<div class="prow"><span>' + esc(t('vpTotal')) + '</span><b class="num">' + esc(egp(pl.total)) + '</b></div>';
      if (pl.down) {
        rows += '<div class="prow"><span>' + esc(t('vpDown')) + '</span><b class="num">' + esc(egp(pl.down)) + '</b></div>' +
          (pl.years ? '<div class="prow"><span>' + esc(t('vpTerm')) + '</span><b class="num">' + esc(pl.plan ? planYearsTxt(pl.plan, state.lang === 'en') : tf('vpYears', { y: pl.years })) + '</b></div>' : '') +
          '<div class="prow"><span>' + esc(t('vpCount')) + '</span><b class="num">' + esc(tf(mo ? 'vpCountValM' : 'vpCountVal', { n: (pl.count || p.inst_count) })) + '</b></div>' +
          '<div class="prow"><span>' + esc(t(mo ? 'cardInstM' : 'vpInst')) + '</span><b class="num">' + esc(egp(pl.inst)) + '</b></div>';
      }
      }
      return '<div class="vp-pc">' +
        '<div class="pc-h"><b>' + esc(pl.name) + '</b>' + (pl.disc ? '<span class="disc">' + esc(pl.disc) + '</span>' : '') + '</div>' +
        rows +
        '<p class="pc-note">' + esc(pl.cash ? tf('vpCashNote', { p: pl.discount_pct }) : (pl.down ? (pl.years ? tf('vpPlanMath', { n: (pl.count || p.inst_count) }) : tf(mo ? 'vpInstShortM' : 'vpInstShort', { n: (pl.count || p.inst_count) })) : t('vpOnce'))) + '</p>' +
      '</div>';
    }).join('');
    return '<section class="block" id="plans"><h2>' + esc(t('vpPlansTitle')) + '</h2>' +
      '<div class="vp-plancards' + (n.plans.length === 1 ? ' one' : '') + '">' + cards + '</div>' +
      '<p class="table-note">' + esc(t('vpPricesNote')) + '</p></section>';
  }

  function vpProjectPlans(p) {
    var pr = p.pricing;
    if (pr.mode === 'single') {
      var us = units().filter(function (u) { return u.project === p.id; });
      var rows = us.map(function (u) {
        var n = vpNumbers(u);
        return '<tr><td class="num" dir="ltr">' + esc(u.code) + '</td><td class="num">' + u.area_sqm + ' ' + esc(t('sqm')) + '</td>' +
          '<td class="num">' + num(n.total) + '</td><td class="num">' + num(n.down) + '</td><td class="num">' + num(n.inst) + '</td></tr>';
      }).join('');
      return '<div class="vp-plan-card vp-plan-card--wide">' +
        '<h3>' + esc(t('vpPlanSingle')) + ' <span class="disc">' + esc(tf('vpDownPct', { p: pr.down_pct })) + '</span></h3>' +
        '<h4 class="vp-mini-h">' + esc(t('vpUnitTable')) + ' · ' + us.length + '</h4>' +
        '<div class="table-wrap"><table class="plans"><thead><tr>' +
          '<th>' + esc(t('vpColCode')) + '</th><th>' + esc(t('vpColArea')) + '</th><th>' + esc(t('vpColTotal')) + '</th>' +
          '<th>' + esc(t('vpColDown')) + '</th><th>' + esc(tf(pr.period === 'month' ? 'vpColInstM' : 'vpColInst', { n: pr.inst_count })) + '</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>';
    }
    if (pr.mode === 'downplans') {
      var us2 = units().filter(function (u) { return u.project === p.id; });
      var en2 = state.lang === 'en';
      var cards = pr.plans.map(function (pl) {
        var cash = planIsCash(pl);
        var t1 = cash
          ? (en2 ? (pl.discount_pct + '% cash discount') : ('خصم ' + pl.discount_pct + '% كاش'))
          : (en2 ? (pl.down_pct + '% down') : ('مقدم ' + pl.down_pct + '%'));
        var f1, v1, f2, v2;
        if (cash) {
          f1 = en2 ? 'Payment' : 'الدفع'; v1 = en2 ? 'One payment' : 'دفعة واحدة';
          f2 = en2 ? 'Discount' : 'الخصم';
          v2 = en2 ? (pl.discount_pct + '% off the unit price') : ('خصم ' + pl.discount_pct + '% من سعر الوحدة');
        } else {
          f1 = en2 ? 'Term' : 'المدة'; v1 = planYearsTxt(pl, en2);
          f2 = en2 ? 'Instalments' : 'عدد الأقساط'; v2 = planCountTxt(pl, en2);
        }
        var note = cash
          ? (en2 ? ('Discounted price = unit price − ' + pl.discount_pct + '%')
                 : ('السعر بعد الخصم = سعر الوحدة − ' + pl.discount_pct + '%'))
          : (en2 ? ('Instalment = (unit total − down payment) ÷ ' + pl.count)
                 : ('القسط = (إجمالي الوحدة − المقدم) ÷ ' + pl.count));
        var ben = fillCopy((en2 ? pl.benefit_en : pl.benefit_ar) || '', planCtx(pl));
        return '<article class="vp-plan-card">' +
          '<h3><bdi>' + esc(t1) + '</bdi></h3>' +
          '<div class="prow"><span><bdi>' + esc(f1) + '</bdi></span><b class="num"><bdi>' + esc(v1) + '</bdi></b></div>' +
          '<div class="prow"><span><bdi>' + esc(f2) + '</bdi></span><b class="num"><bdi>' + esc(v2) + '</bdi></b></div>' +
          '<p class="pc-note"><bdi>' + esc(note) + '</bdi></p>' +
          (ben ? '<p class="pbenefit"><bdi>' + esc(ben) + '</bdi></p>' : '') +
          '</article>';
      }).join('');
      var rows2 = us2.map(function (u) {
        var nn = vpNumbers(u);
        return '<tr><td class="num" dir="ltr">' + esc(u.code) + '</td><td class="num">' + u.area_sqm + ' ' + esc(t('sqm')) + '</td>' +
          '<td>' + esc(roomText(u)) + '</td><td class="num">' + num(nn.total) + '</td>' +
          '<td class="num">' + num(nn.plans[0].down) + '</td><td class="num">' + num(nn.plans[0].inst) + '</td></tr>';
      }).join('');
      return '<div class="vp-plancards three">' + cards + '</div>' +
        '<p class="table-note">' + esc(t('vpPricesNote')) + '</p>' +
        '<h4 class="vp-mini-h">' + esc(t('vpUnitTable')) + ' · ' + us2.length + '</h4>' +
        '<div class="table-wrap"><table class="plans"><thead><tr>' +
          '<th>' + esc(t('vpColCode')) + '</th><th>' + esc(t('vpColArea')) + '</th><th>' + esc(t('vpColType')) + '</th>' +
          '<th>' + esc(t('vpColTotal')) + '</th><th>' + esc(tf('vpColDownPct', { p: pr.plans[0].down_pct })) + '</th>' +
          '<th>' + esc(tf('vpColInst', { n: pr.plans[0].count })) + '</th>' +
        '</tr></thead><tbody>' + rows2 + '</tbody></table></div>' +
        '<p class="table-note">' + esc(tf('vpPlanRowsNote', { p: pr.plans[0].down_pct })) + '</p>';
    }
    var areaList = [];
    units().forEach(function (x) {
      if (x.project === p.id && x.kind !== 'ground' && areaList.indexOf(x.area_sqm) < 0) areaList.push(x.area_sqm);
    });
    areaList.sort(function (a, b) { return a - b; });
    var areas = areaList.length ? areaList : [0];
    var defs = [
      { name: tP(p, 'vpCash'), disc: tP(p, 'vpDisc15'), perM: pr.flats.per_m_cash, down: 0 },
      { name: tP(p, 'vpDown35'), disc: '', perM: pr.flats.per_m_down35, down: 35 },
      { name: tP(p, 'vpDown50'), disc: tP(p, 'vpDisc5'), perM: pr.flats.per_m_down50, down: 50 }
    ];
    return '<div class="vp-plan-grid">' + defs.map(function (dd) {
      var head = '<tr><th>' + esc(t('vpArea')) + '</th><th>' + esc(t('vpTotal')) + '</th>' +
        (dd.down ? '<th>' + esc(t('vpDown')) + '</th><th>' + esc(t('vpInst')) + '</th>' : '') + '</tr>';
      var body = areas.map(function (ar) {
        var total = ar * dd.perM;
        var dp = dd.down ? Math.round(total * dd.down / 100) : 0;
        var ins = dd.down ? Math.round((total - dp) / pr.inst_count) : 0;
        return '<tr><td class="num">' + ar + ' ' + esc(t('sqm')) + '</td><td class="num">' + num(total) + '</td>' +
          (dd.down ? '<td class="num">' + num(dp) + '</td><td class="num">' + num(ins) + '</td>' : '') + '</tr>';
      }).join('');
      return '<article class="vp-plan-card">' +
        '<h3>' + esc(dd.name) + (dd.disc ? ' <span class="disc">' + esc(dd.disc) + '</span>' : '') + '</h3>' +
        '<p class="muted">' + esc(t('vpPerM')) + ': <b class="num">' + esc(egp(dd.perM)) + '</b></p>' +
        '<div class="table-wrap"><table class="plans"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '</article>';
    }).join('') + '</div>';
  }

  function vpGroundCard(u) {
    var n = vpNumbers(u);
    return '<section class="section vp-ground-sec">' +
      '<div class="vp-ground">' +
        '<div>' +
          '<span class="eyebrow">' + esc(t('vpGroundKicker')) + ' · ' + esc(t('vpCommercial')) + '</span>' +
          '<h2>' + esc(vpUnitName(u)) + '</h2>' +
          '<p class="muted">' + esc(tP(projectOf(u.project), 'vpGroundTitle')) + '</p>' +
          '<p class="prose">' + esc(copyU(u, L(u.description))) + '</p>' +
        '</div>' +
        '<dl class="vp-ground-facts">' +
          '<div><dt>' + esc(t('vpTotal')) + '</dt><dd class="num">' + esc(egp(n.total)) + '</dd></div>' +
          '<div><dt>' + esc(t('vpPerM')) + '</dt><dd class="num">' + esc(egp(n.perM)) + '</dd></div>' +
          '<div><dt>' + esc(tP(projectOf(u.project), 'vpCashPrice')) + '</dt><dd class="num">' + esc(egp(n.cash)) + '</dd></div>' +
          '<div><dt>' + esc(tP(projectOf(u.project), 'vpDown35')) + '</dt><dd class="num">' + esc(egp(n.d35)) + '</dd></div>' +
          '<div><dt>' + esc(tP(projectOf(u.project), 'vpInstFull')) + '</dt><dd class="num">' + esc(egp(n.i35)) + '</dd></div>' +
        '</dl>' +
        '<div class="vp-ground-cta">' +
          '<a class="btn btn-gold btn-block" href="' + bookWa(u) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('vpBookUnit')) + '</span></a>' +
          '<a class="btn btn-cream btn-block" href="#/unit/' + esc(u.code) + '">' + esc(t('vpFullUnit')) + '</a>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function floorsOf(p) {
    var seen = {}, out = [];
    units().filter(function (u) { return u.project === p.id; }).forEach(function (u) {
      var k = u.floor_key != null ? String(u.floor_key) : String(u.floor);
      if (!seen[k]) {
        seen[k] = { key: k, order: (u.floor_order != null ? u.floor_order : u.floor), label: L(u.floor_label), units: [] };
        out.push(seen[k]);
      }
      seen[k].units.push(u);
    });
    out.sort(function (a, b) { return a.order - b.order; });
    return out;
  }

  function detailPage(p) {
    var allP = units().filter(function (u) { return u.project === p.id; });
    var floors = floorsOf(p);
    var ground = allP.filter(function (u) { return u.kind === 'ground'; })[0];
    var resi = allP.filter(function (u) { return u.kind !== 'ground'; });
    var areas = resi.map(function (u) { return u.area_sqm; });
    var perMs = resi.map(function (u) { return u.per_m || Math.round(u.price / u.area_sqm); });
    var resiFloors = floorsOf(p).filter(function (fl) {
      return fl.units.some(function (u) { return u.kind !== 'ground'; });
    }).length;
    var amin = Math.min.apply(null, areas), amax = Math.max.apply(null, areas);
    var pmin = Math.min.apply(null, perMs), pmax = Math.max.apply(null, perMs);
    var downLabel = p.pricing.mode === 'single' ? String(p.pricing.down_pct) + '%'
      : p.pricing.mode === 'downplans' ? downRange(p.pricing.plans)
      : '35%';
    var cover = p.cover || '';
    var faq = (p.faq || []).map(function (f, i) {
      var q = state.lang === 'en' ? f.q_en : f.q_ar, ans = state.lang === 'en' ? f.a_en : f.a_ar;
      return '<details class="vp-faq"' + (i === 0 ? ' open' : '') + '><summary>' + esc(q) + '</summary><div>' + esc(copyP(p, ans)) + '</div></details>';
    }).join('');
    var pills = floors.map(function (fl, i) {
      return '<button type="button" class="pill" data-vpfloor="' + esc(fl.key) + '" aria-pressed="' + (i === 0) + '">' +
        esc(fl.label) + ' <span class="n">(' + fl.units.length + ')</span></button>';
    }).join('');

    var photosHTML = (p.photos && p.photos.length)
      ? '<section class="section vp-photos-sec"><h2>' + esc(t('vpPhotos')) + '</h2>' +
          '<div class="vp-gallery">' + p.photos.map(function (src, i) {
            return '<figure class="vp-shot' + (i === 0 ? ' wide' : '') + '">' +
              '<img src="' + esc(src) + '" alt="' + esc(pname(p) + ' — ' + (i + 1)) + '" loading="lazy" width="1280" height="720">' +
            '</figure>';
          }).join('') + '</div>' +
          '<p class="table-note">' + esc(t('vpPhotosNote')) + '</p>' +
        '</section>'
      : '';

    return '<main class="wrap">' +
      '<div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') +
        '<a href="#/projects">' + esc(t('navProjects')) + '</a>' + ico('chev') + '<span>' + esc(pname(p)) + '</span></div>' +

      '<section class="vp-hero' + (cover ? '' : ' no-media') + (p.hero_wide ? ' is-wide' : '') + '">' +
        '<div class="vp-hero-txt">' +
          '<span class="eyebrow">' + esc(pname(p)) + ' · ' + esc(parea(p)) + '</span>' +
          '<h1>' + nameBlock(p, 'h1-ar') + '</h1>' +
          '<p class="hero-sub">' + esc(copyP(p, L({ ar: p.desc_ar, en: p.desc_en }))) + '</p>' +
          '<div class="hero-cta">' +
            '<a class="btn btn-gold" href="' + bookWa(allP[0]) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('vpBook')) + '</span></a>' +
            '<a class="btn btn-outline" href="' + telLink(contactOf(p)) + '">' + ico('phone') + '<span dir="ltr">' + esc(contactOf(p).phone_display) + '</span></a>' +
          '</div>' +
        '</div>' +
        (cover ? '<figure class="vp-hero-media"><img src="' + esc(cover) + '" alt="' + esc(pname(p) + ' — ' + parea(p)) + '" width="1280" height="720"></figure>' : '') +
        '<div class="vp-facts">' +
          '<div><b class="num">' + resiFloors + '</b><span>' + esc(t('vpFloors')) + '</span></div>' +
          '<div><b class="num">' + esc(ltrIsolate(amin + ' – ' + amax)) + '</b><span>' + esc(t('vpSizes')) + '</span></div>' +
          '<div><b class="num">' + esc(pmin === pmax ? num(pmin) : ltrIsolate(num(pmin) + ' – ' + num(pmax))) + '</b><span>' + esc(t('vpPerMLabel')) + '</span></div>' +
          '<div><b class="num">' + esc(downLabel) + '</b><span>' + esc(t('vpDownLabel')) + '</span></div>' +
        '</div>' +
      '</section>' +

      photosHTML +

      '<section class="section" id="vp-units">' +
        sectionHead(t('vpFloorUnits'), tf('vpUnitsCount', { n: allP.length }), null, null, null, 2) +
        '<div class="vp-pills">' + pills + '</div>' +
        (window.PLANS && window.PLANS[p.id]
          ? '<div class="vp-planbox">' +
              '<div class="vp-planbar"><b>' + esc(t('vpPlanTitle')) + ' · <span data-vp-floorlabel></span></b>' +
                '<small>' + esc(t('vpPlanHint')) + '</small></div>' +
              '<div class="vp-plan" data-vp-plan>' +
                '<img class="base" src="' + esc(window.PLANS[p.id].img) + '" alt="' + esc(t('vpPlanTitle')) + '" width="950" height="697">' +
                '<svg viewBox="0 0 ' + window.PLANS[p.id].w + ' ' + window.PLANS[p.id].h + '" preserveAspectRatio="none" aria-hidden="true"></svg>' +
                '<div class="vp-labels"></div>' +
              '</div>' +
              '<div class="vp-legend"><span>' + esc(t('vpPlanHint')) + '</span></div>' +
            '</div>'
          : '') +
        '<div class="vp-cards" data-vp-cards></div>' +
      '</section>' +

      (ground ? vpGroundCard(ground) : '') +

      termsHTML(p) +

      '<section class="section">' +
        sectionHead(t('vpPlansTitle'), p.pricing.mode === 'single' ? tf(p.pricing.period === 'month' ? 'vpSingleNoteM' : 'vpSingleNote', { p: p.pricing.down_pct, n: p.pricing.inst_count }) : (p.pricing.mode === 'downplans' ? t('vpPlansNote3') : tP(p, 'vpPlansNote')), null, null, null, 2) +
        vpProjectPlans(p) +
      '</section>' +

      sitePhotoHTML(p) +

      (faq ? '<section class="section"><h2>' + esc(t('vpFaqTitle')) + '</h2><div class="vp-faqs">' + faq + '</div></section>' : '') +
    '</main>';
  }

  function bindDetail(p) {
    var cardsBox = $('[data-vp-cards]');
    var box = $('[data-vp-plan]');
    var lbl = $('[data-vp-floorlabel]');
    var plan = window.PLANS && window.PLANS[p.id];
    var floors = floorsOf(p);
    var svg = box ? box.querySelector('svg') : null;
    var labels = box ? box.querySelector('.vp-labels') : null;

    function draw(key) {
      var fl = floors.filter(function (f) { return f.key === key; })[0];
      if (!fl) return;
      if (svg && labels) {
        svg.innerHTML = '';
        labels.innerHTML = '';
        fl.units.forEach(function (u) {
          var g = plan.geo[String(u.unit_no)];
          if (!g) return;
          var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', g.d);
          path.setAttribute('fill-rule', 'evenodd');
          path.setAttribute('class', 'zone');
          path.addEventListener('click', function () { location.hash = '#/unit/' + u.code; });
          svg.appendChild(path);

          var el = document.createElement('button');
          el.type = 'button';
          el.className = 'vp-lbl';
          el.style.left = (g.anchor[0] / plan.w * 100) + '%';
          el.style.top = (g.anchor[1] / plan.h * 100) + '%';
          el.innerHTML = '<b>' + esc(vpUnitName(u)) + '</b><small class="num">' + u.area_sqm + ' ' + esc(t('sqm')) + '</small>';
          el.addEventListener('click', function () { location.hash = '#/unit/' + u.code; });
          labels.appendChild(el);
        });
        if (lbl) lbl.textContent = fl.label;
      }
      if (cardsBox) {
        cardsBox.innerHTML = fl.units.map(function (u) {
          var n = vpNumbers(u);
          return '<a class="vp-card" href="#/unit/' + esc(u.code) + '">' +
            '<b>' + esc(vpUnitName(u)) + '</b>' +
            '<span class="meta">' + u.area_sqm + ' ' + esc(t('sqm')) + ' · ' + esc(roomText(u)) + '</span>' +
            '<span class="price num">' + esc(egp(n.total)) + '</span>' +
            '<span class="cash num">' + esc(t('vpDown')) + ': ' + esc(egp(n.plans[0].down || n.total)) + '</span>' +
          '</a>';
        }).join('');
      }
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-vpfloor]'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(document.querySelectorAll('[data-vpfloor]'), function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
        draw(b.getAttribute('data-vpfloor'));
      });
    });
    if (floors.length) draw(floors[0].key);
  }

  /* ---------------------------------------------------------------- pages */

  /* ------------------------------------------------ home: why, steps, calc */
  function whyHTML() {
    var keys = [1, 2, 3, 4];
    return '<section class="section" id="why"><h2>' + esc(t('whyTitle')) + '</h2>' +
      '<p class="section-sub">' + esc(t('whySub')) + '</p>' +
      '<div class="why-grid">' + keys.map(function (i) {
        return '<div class="why-item"><b>' + esc(t('why' + i)) + '</b><span>' + esc(t('why' + i + 'Sub')) + '</span></div>';
      }).join('') + '</div></section>';
  }

  function minDownPayment() {
    var v = units().map(function (u) {
      if (!isReal(u)) return null;
      var n = vpNumbers(u);
      var pl = (n.plans || []).filter(function (x) { return x.down > 0; })[0];
      return pl ? pl.down : null;
    }).filter(function (x) { return x != null; });
    return v.length ? Math.min.apply(null, v) : 0;
  }

  function calcRows(amount) {
    var rows = [];
    units().forEach(function (u) {
      if (u.price_unit !== 'sale' || !isReal(u)) return;
      var n = vpNumbers(u);
      var pl = (n.plans || []).filter(function (x) { return x.down > 0; })[0];
      if (!pl || pl.down > amount) return;
      rows.push({ u: u, down: pl.down, inst: pl.inst, count: pl.count || (pricingOf(u).inst_count || 0), total: n.total });
    });
    rows.sort(function (a, b) { return a.total - b.total; });
    return rows;
  }

  function calcHTML() {
    return '<section class="section" id="calc"><h2>' + esc(t('calcTitle')) + '</h2>' +
      '<p class="section-sub">' + esc(t('calcSub')) + '</p>' +
      '<div class="calc-box">' +
        '<label class="calc-label" for="calcAmount">' + esc(t('calcLabel')) + '</label>' +
        '<div class="calc-row">' +
          '<input id="calcAmount" data-calc-input type="number" inputmode="numeric" min="0" step="50000" placeholder="' + esc(t('calcPlaceholder')) + '">' +
          '<span class="calc-egp">' + esc(t('egp')) + '</span>' +
          '<button type="button" class="btn btn-gold" data-calc-go>' + esc(t('calcBtn')) + '</button>' +
        '</div>' +
        '<div class="calc-out" data-calc-out></div>' +
      '</div></section>';
  }

  function calcRender(amount) {
    var out = $('[data-calc-out]');
    if (!out) return;
    var rows = calcRows(amount);
    if (!amount) { out.innerHTML = ''; return; }
    if (!rows.length) {
      var mn = minDownPayment();
      out.innerHTML = '<p class="calc-empty">' + esc(tf('calcNone', { n: num(mn) })) + '</p>' +
        '<a class="btn btn-gold" href="' + waLink(t('calcWaNone')) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('wa')) + '</span></a>';
      return;
    }
    var shown = rows.slice(0, 6);
    out.innerHTML = '<p class="calc-count">' + esc(tf('calcFound', { n: rows.length })) + '</p>' +
      '<div class="calc-list">' + shown.map(function (r) {
        return '<a class="calc-item" href="#/unit/' + esc(r.u.code) + '">' +
          '<b>' + esc(uType(r.u)) + ' <span class="num" dir="ltr">' + esc(r.u.code) + '</span></b>' +
          '<span class="meta">' + esc(whereOf(r.u)) + ' · ' + esc(num(r.u.area_sqm) + ' ' + t('sqm')) + '</span>' +
          '<span class="nums"><span>' + esc(t('cardDown')) + ' <b class="num">' + esc(egp(r.down)) + '</b></span>' +
          '<span>' + esc(t(monthlyPlan(r.u) ? 'cardInstM' : 'cardInst')) + ' <b class="num">' + esc(egp(r.inst)) + '</b></span></span>' +
        '</a>';
      }).join('') + '</div>' +
      (rows.length > shown.length ? '<p class="calc-more"><a href="#/units">' + esc(tf('calcMore', { n: rows.length - shown.length })) + '</a></p>' : '') +
      '<a class="btn btn-gold btn-block" href="' + waLink(tf('calcWa', { n: num(amount) })) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('calcWaBtn')) + '</span></a>';
  }

  function officeHTML() {
    return '<section class="section" id="office"><div class="office">' +
      '<div>' +
        '<span class="eyebrow">' + esc(t('officeKicker')) + '</span>' +
        '<h2>' + esc(t('officeTitle')) + '</h2>' +
        '<p class="office-addr">' + ico('pin') + '<span>' + esc(t('officeAddr')) + '</span></p>' +
        '<p class="office-note">' + esc(t('officeNote')) + '</p>' +
      '</div>' +
      '<div class="office-cta">' +
        '<a class="btn btn-gold btn-block" href="' + waLink(t('officeWa')) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('officeBtn')) + '</span></a>' +
        '<a class="btn btn-outline btn-block" href="' + telLink() + '">' + ico('phone') + '<span dir="ltr">' + esc(site().phone_display) + '</span></a>' +
      '</div>' +
    '</div></section>';
  }

  function homeFaqHTML() {
    var items = [1, 2, 3, 4, 5];
    return '<section class="section" id="faq"><h2>' + esc(t('homeFaqTitle')) + '</h2>' +
      '<div class="vp-faqs">' + items.map(function (i) {
        return '<details class="vp-faq"' + (i === 1 ? ' open' : '') + '><summary>' + esc(t('hf' + i + 'Q')) + '</summary><div>' + esc(fillCopy(t('hf' + i + 'A'), siteCtx())) + '</div></details>';
      }).join('') + '</div></section>';
  }

  function homePage() {
    var all = units();
    /* home page priority: projects named in site.home_priority lead the
       status sections (and their units come up first); everything else keeps
       its existing order behind them */
    var byStatus = function (s) {
      return all.filter(function (u) { return u.status === s; })
        .sort(function (a, b) {
          var r = projRank(a.project) - projRank(b.project);
          if (r) return r;
          return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
        });
    };
    var off = byStatus('offplan'), ready = byStatus('ready'), rent = byStatus('rent'), com = byStatus('commercial');
    var minPrice = Math.min.apply(null, all.filter(function (u) { return u.price_unit === 'sale'; }).map(function (u) { return u.price; }));

    var idx = [['offplan', off.length], ['ready', ready.length], ['rent', rent.length], ['commercial', com.length]].filter(function (r) { return r[1] > 0; }).map(function (r) {
      return '<a href="#/units" data-status="' + r[0] + '">' +
        '<span class="index-label"><i class="index-dot ' + r[0] + '"></i>' + esc(t(r[0])) + '</span>' +
        '<span class="index-count"><b class="num">' + r[1] + '</b>' + esc(t('unitsWord')) + ico('chev', 'chev') + '</span>' +
      '</a>';
    }).join('');

    return '<main>' +
      '<section class="hero"><div class="wrap hero-in">' +
        '<div>' +
          '<span class="eyebrow">' + esc(t('heroEyebrow')) + '</span>' +
          '<h1>' + esc(tk('heroTitle1')) + ' <em>' + esc(t('heroTitle2')) + '</em></h1>' +
          '<p class="hero-sub">' + esc(tk('heroSub')) + '</p>' +
          '<div class="hero-cta">' +
            '<a class="btn btn-gold" href="#/units">' + esc(t('heroCta1')) + '</a>' +
            '<a class="btn btn-on-dark" href="' + waGeneral() + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('wa')) + '</span></a>' +
          '</div>' +
          '<div class="hero-stats">' +
            '<div><b class="num">' + all.length + '</b><span>' + esc(t('statUnits')) + '</span></div>' +
            '<div><b class="num">' + projects().length + '</b><span>' + esc(t('statProjects')) + '</span></div>' +
            '<div><b class="num">' + ready.length + '</b><span>' + esc(t('statReady')) + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="index">' +
          '<div class="index-head"><span>' + esc(t('indexTitle')) + '</span>' +
            '<b><span class="lbl">' + esc(t('from')) + '</span> <span class="num">' + num(minPrice) + ' ' + esc(t('egp')) + '</span></b></div>' +
          idx +
          '<div class="index-foot">' + esc(t('indexFoot')) + '</div>' +
        '</div>' +
      '</div></section>' +

      '<div class="wrap">' +
        '<section class="section" id="offplan">' +
          sectionHead(t('secOffplan') + countTag(off.length), t('secOffplanSub'), '#/units', 'offplan') +
          projectStrip('offplan') +
          grid(off.slice(0, 4)) +
        '</section>' +
        '<section class="section" id="ready">' +
          sectionHead(t('secReady') + countTag(ready.length), t('secReadySub'), '#/units', 'ready') +
          (ready.length ? grid(ready.slice(0, 4)) : emptySection()) +
        '</section>' +
        (rent.length ? '<section class="section" id="rent">' +
          sectionHead(t('secRent') + countTag(rent.length), t('secRentSub'), '#/units', 'rent') +
          grid(rent) +
        '</section>' : '') +
        (com.length ? '<section class="section" id="commercial">' +
          sectionHead(t('commercial') + countTag(com.length), t('commercialSub'), '#/units', 'commercial') +
          grid(com) +
        '</section>' : '') +
        '<section class="section" id="projects">' +
          sectionHead(t('secProjects'), t('secProjectsSub'), '#/projects', null, t('backToProjects')) +
          '<div class="grid-projects">' + projects().map(projectCard).join('') + '</div>' +
        '</section>' +
        whyHTML() +
        calcHTML() +
        officeHTML() +
        homeFaqHTML() +
        '<section class="section">' +
          '<div class="cta-band">' +
            '<div><h2>' + esc(t('ctaTitle')) + '</h2><p>' + esc(t('ctaSub')) + '</p></div>' +
            '<div class="hero-cta"><a class="btn btn-gold" href="' + waGeneral() + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('ctaBtn')) + '</span></a></div>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</main>';
  }

  function roomOptLabel(n) {
    var ar = { 1: 'غرفة نوم واحدة', 2: 'غرفتا نوم', 3: '3 غرف نوم', 4: '4 غرف نوم' };
    var en = { 1: '1 bedroom', 2: '2 bedrooms', 3: '3 bedrooms', 4: '4 bedrooms' };
    return (state.lang === 'en' ? en : ar)[n] || String(n);
  }

  function numOrNull(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
    return isFinite(n) && String(v).trim() !== '' ? n : null;
  }
  /* the floor filter matches the level itself, not the raw number: Magawish
     numbers its pool deck 0 and its ground floor 1, the other projects start
     the ground floor at 0, so keying on u.floor mixed first-floor Jawhara units
     into "ground floor" */
  var FLOOR_RANK = { 'pool level': 0, 'ground floor': 1, 'first floor': 2, 'second floor': 3, 'third floor': 4, 'fourth floor': 5, 'upper floors': 6 };
  function floorKeyOf(u) {
    var en = u && u.floor_label && u.floor_label.en;
    return en ? String(en).toLowerCase() : 'x';
  }
  function floorOptions() {
    var seen = {}, out = [], pj = state.f && state.f.project;
    units().forEach(function (u) {
      if (pj && pj !== 'all' && u.project !== pj) return;
      var k = floorKeyOf(u), lbl = L(u.floor_label || {});
      if (!lbl || seen[k]) return;
      seen[k] = true;
      out.push({ key: k, label: lbl, order: FLOOR_RANK[k] != null ? FLOOR_RANK[k] : 99 });
    });
    out.sort(function (a, b) { return a.order - b.order; });
    return out;
  }
  function filtered() {
    var f = state.f, list = units().slice();
    if (f.status !== 'all') list = list.filter(function (u) { return u.status === f.status; });
    if (f.project !== 'all') list = list.filter(function (u) { return u.project === f.project; });
    if (f.rooms !== 'all') list = list.filter(function (u) { return String(u.bedrooms) === f.rooms; });
    if (f.floor !== 'all') list = list.filter(function (u) { return floorKeyOf(u) === f.floor; });
    if (f.avail === 'available') list = list.filter(function (u) { return isAvail(u); });
    if (f.avail === 'sold') list = list.filter(function (u) { return !isAvail(u); });
    var aMin = numOrNull(f.areaMin), aMax = numOrNull(f.areaMax);
    if (aMin != null) list = list.filter(function (u) { return u.area_sqm >= aMin; });
    if (aMax != null) list = list.filter(function (u) { return u.area_sqm <= aMax; });
    var pMin = numOrNull(f.priceMin), pMax = numOrNull(f.priceMax);
    if (pMin != null) list = list.filter(function (u) { return u.price >= pMin; });
    if (pMax != null) list = list.filter(function (u) { return u.price <= pMax; });
    if (f.sort === 'priceAsc') list.sort(function (a, b) { return a.price - b.price; });
    if (f.sort === 'priceDesc') list.sort(function (a, b) { return b.price - a.price; });
    if (f.sort === 'areaDesc') list.sort(function (a, b) { return b.area_sqm - a.area_sqm; });
    return list;
  }

  function unitsPage() {
    var f = state.f;
    var chips = ['all', 'offplan', 'ready', 'rent', 'commercial'].filter(function (s) { return s === 'all' || hasStatus(s); }).map(function (s) {
      var n = s === 'all' ? units().length : units().filter(function (u) { return u.status === s; }).length;
      return '<button class="chip" type="button" data-fstatus="' + s + '" aria-pressed="' + (f.status === s) + '">' +
        esc(s === 'all' ? t('filterAll') : t(s)) + ' <span class="chip-n num">' + n + '</span></button>';
    }).join('');
    var projOpts = ['<option value="all">' + esc(t('filterAll')) + '</option>'].concat(projects().map(function (p) {
      return '<option value="' + p.id + '"' + (f.project === p.id ? ' selected' : '') + '>' + esc(pname(p)) + '</option>';
    })).join('');
    var roomOpts = ['<option value="all">' + esc(t('anyRooms')) + '</option>'].concat([1, 2, 3, 4].map(function (r) {
      return '<option value="' + r + '"' + (f.rooms === String(r) ? ' selected' : '') + '>' + esc(roomOptLabel(r)) + '</option>';
    })).join('');
    var sortOpts = [['new', 'sortNew'], ['priceAsc', 'sortPriceAsc'], ['priceDesc', 'sortPriceDesc'], ['areaDesc', 'sortAreaDesc']].map(function (s) {
      return '<option value="' + s[0] + '"' + (f.sort === s[0] ? ' selected' : '') + '>' + esc(t(s[1])) + '</option>';
    }).join('');
    var fList = floorOptions();
    if (f.floor !== 'all' && !fList.some(function (o) { return o.key === f.floor; })) f.floor = 'all';
    var floorOpts = ['<option value="all">' + esc(t('anyFloor')) + '</option>'].concat(fList.map(function (o) {
      return '<option value="' + esc(o.key) + '"' + (f.floor === o.key ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    })).join('');
    var availOpts = [['all', 'anyAvail'], ['available', 'availYes'], ['sold', 'availNo']].map(function (o) {
      return '<option value="' + o[0] + '"' + (f.avail === o[0] ? ' selected' : '') + '>' + esc(t(o[1])) + '</option>';
    }).join('');

    return '<main class="wrap"><div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') + '<span>' + esc(t('unitsTitle')) + '</span></div>' +
      '<section class="section" style="padding-block-start:26px">' +
        sectionHead(t('unitsTitle'), t('unitsSub'), null, null, null, 1) +
        '<div class="filters">' +
          '<div class="chip-row">' + chips + '</div>' +
          '<span class="result-count" data-count></span>' +
          '<div class="filter-selects">' +
            '<span class="select-wrap"><select data-fproject aria-label="' + esc(t('filterProject')) + '">' + projOpts + '</select></span>' +
            '<span class="select-wrap"><select data-frooms aria-label="' + esc(t('filterRooms')) + '">' + roomOpts + '</select></span>' +
            '<span class="select-wrap"><select data-ffloor aria-label="' + esc(t('filterFloor')) + '">' + floorOpts + '</select></span>' +
            '<span class="select-wrap"><select data-favail aria-label="' + esc(t('filterAvail')) + '">' + availOpts + '</select></span>' +
            '<span class="select-wrap"><select data-fsort aria-label="' + esc(t('sortBy')) + '">' + sortOpts + '</select></span>' +
          '</div>' +
          '<div class="filter-ranges">' +
            '<span class="range-field"><label>' + esc(t('filterArea')) + '</label>' +
              '<input type="number" inputmode="numeric" min="0" data-fareamin value="' + esc(f.areaMin) + '" placeholder="' + esc(t('rangeFrom')) + '" aria-label="' + esc(t('filterArea') + ' ' + t('rangeFrom')) + '">' +
              '<i>–</i>' +
              '<input type="number" inputmode="numeric" min="0" data-fareamax value="' + esc(f.areaMax) + '" placeholder="' + esc(t('rangeTo')) + '" aria-label="' + esc(t('filterArea') + ' ' + t('rangeTo')) + '">' +
            '</span>' +
            '<span class="range-field"><label>' + esc(t('filterPrice')) + '</label>' +
              '<input type="number" inputmode="numeric" min="0" step="1000" data-fpricemin value="' + esc(f.priceMin) + '" placeholder="' + esc(t('rangeFrom')) + '" aria-label="' + esc(t('filterPrice') + ' ' + t('rangeFrom')) + '">' +
              '<i>–</i>' +
              '<input type="number" inputmode="numeric" min="0" step="1000" data-fpricemax value="' + esc(f.priceMax) + '" placeholder="' + esc(t('rangeTo')) + '" aria-label="' + esc(t('filterPrice') + ' ' + t('rangeTo')) + '">' +
            '</span>' +
            '<button class="btn btn-cream btn-sm filter-reset" type="button" data-freset>' + esc(t('clearFilters')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div data-grid></div>' +
      '</section>' +
    '</main>';
  }

  function paintGrid() {
    var list = filtered();
    var g = $('[data-grid]'), c = $('[data-count]');
    if (g) g.innerHTML = list.length ? grid(list)
      : '<div class="empty-filter">' +
          '<b>' + esc(t('emptyFilterTitle')) + '</b>' +
          '<p>' + esc(t('emptyFilterBody')) + '</p>' +
          '<button class="btn btn-gold btn-sm" type="button" data-freset>' + esc(t('clearFilters')) + '</button>' +
        '</div>';
    if (c) c.textContent = list.length + ' ' + t('results');
    var reset = $('[data-freset]');
    if (reset) reset.addEventListener('click', clearFilters);
  }
  function clearFilters() {
    state.f = { status: 'all', project: 'all', rooms: 'all', floor: 'all', avail: 'all', areaMin: '', areaMax: '', priceMin: '', priceMax: '', sort: 'new' };
    render();
  }

  function projectsPage() {
    return '<main class="wrap"><div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') + '<span>' + esc(t('navProjects')) + '</span></div>' +
      '<section class="section" style="padding-block-start:26px">' +
        sectionHead(t('secProjects'), t('secProjectsSub'), null, null, null, 1) +
        '<div class="grid-projects">' + projects().map(projectCard).join('') + '</div>' +
        '<p class="page-note">' + esc(tk('standaloneNote')) +
          ' <a class="section-link" href="#/units">' + esc(t('viewAll')) + ico('chev', 'chev') + '</a></p>' +
      '</section>' +
    '</main>';
  }

  function projectPage(p) {
    if (p.detail) return detailPage(p);
    var list = units().filter(function (u) { return u.project === p.id && isAvail(u); });
    return '<main class="wrap"><div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') +
      '<a href="#/projects">' + esc(t('navProjects')) + '</a>' + ico('chev') + '<span>' + esc(pname(p)) + '</span></div>' +
      '<section class="section" style="padding-block-start:22px">' +
        '<div class="section-head"><div><h2>' + esc(pname(p)) + '</h2><p>' + esc(copyP(p, L(p.desc_ar ? { ar: p.desc_ar, en: p.desc_en } : ''))) + '</p></div>' +
          '<span class="muted" style="font-size:.85rem">' + ico('pin') + ' ' + esc(parea(p)) + '</span>' +
        '</div>' +
        (list.length ? '<div class="grid-units">' + list.map(unitCard).join('') + '</div>' : '<div class="empty">' + esc(t('projectNoUnits')) + '</div>') +
      '</section>' +
    '</main>';
  }

  /* Recommendations across every project, nearest floor area first.
     Band is +-25% of the open unit's area; widen to +-50% only when that
     yields fewer than n matches. Nothing beyond +-50% is ever shown. */
  function similarUnits(u, n) {
    n = n || 3;
    var a = Number(u.area_sqm) || 0;
    if (!a) return [];
    var rows = units().filter(function (x) {
      if (x.code === u.code) return false;
      var xa = Number(x.area_sqm) || 0;
      return xa > 0 && Math.abs(xa - a) / a <= 0.5;
    }).map(function (x) {
      return { u: x, d: Math.abs((Number(x.area_sqm) || 0) - a) };
    });
    /* one card per unit type + area + price, so the row never shows the same
       unit twice side by side */
    var seenKey = {};
    rows = rows.filter(function (r) {
      var k = uType(r.u) + '|' + r.u.area_sqm + '|' + r.u.price;
      if (seenKey[k]) return false;
      seenKey[k] = true;
      return true;
    });
    var near = rows.filter(function (r) { return r.d / a <= 0.25; });
    var use = near.length >= n ? near : rows;
    use.sort(function (m, k) { return m.d - k.d || (m.u.code < k.u.code ? -1 : 1); });
    /* keep the nearest first, but let at most two cards share a project so the
       row still shows units from other projects when they are in the band */
    var out = [], spill = [], seen = {};
    use.forEach(function (r) {
      var pid = r.u.project || '_';
      if ((seen[pid] || 0) < 2) { out.push(r); seen[pid] = (seen[pid] || 0) + 1; }
      else spill.push(r);
    });
    return out.concat(spill).slice(0, n).map(function (r) { return r.u; });
  }

  function unitPage(u) {
    function whAttrs(u, i) {
      var wh = u.images_wh && u.images_wh[i];
      return (wh && wh[0]) ? ' width="' + wh[0] + '" height="' + wh[1] + '"' : '';
    }
    var p = u.project ? projectOf(u.project) : null;
    var real = isReal(u), vn = real ? vpNumbers(u) : null;
    var wa = real ? vpWa(u) : waUnit(u);
    var where = whereOf(u);
    var others = similarUnits(u, 3);
    var thumbs = u.images.map(function (src, i) {
      return '<button type="button" data-thumb="' + i + '" aria-current="' + (i === 0) + '" aria-label="' + esc(uType(u)) + ' ' + (i + 1) + '">' +
        '<img src="' + esc(src) + '" alt="' + esc(u.image_alts && u.image_alts[i] ? L(u.image_alts[i]) : '') + '" loading="lazy" width="160" height="120"></button>';
    }).join('');
    var srows = [[t('uArea'), num(u.area_sqm) + ' ' + t('sqm')]];
    if (u.rooms) srows.push([t('uRooms'), num(u.rooms)]);
    else if (u.bedrooms) srows.push([t('uBeds'), num(u.bedrooms)]);
    if (u.bathrooms != null && u.bathrooms > 1) srows.push([t('uBaths'), num(u.bathrooms)]);
    if (u.floor_label) srows.push([t('uFloor'), L(u.floor_label)]);
    if (real && u.unit_no != null) srows.push([t('vpUnitNo'), u.unit_label != null ? String(u.unit_label) : num(u.unit_no)]);
    if (u.view) srows.push([t('uView'), L(u.view)]);
    if (u.furnishing) srows.push([t('uFurnish'), L(u.furnishing)]);
    var specs = srows.map(function (s) {
      return '<div class="spec"><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>';
    }).join('');

    var pr = real ? pricingOf(u) : null;
    var factsHTML = real
      ? (pr.mode === 'downplans'
          ? '<dl class="buy-facts">' +
              '<div><dt>' + esc(t('vpPerM')) + '</dt><dd class="num">' + esc(egp(vn.perM)) + '</dd></div>' +
              vn.plans.map(function (pl) {
                if (pl.cash) return '<div><dt>' + esc(pl.name) + '</dt><dd class="num">' + esc(egp(pl.total)) + '</dd></div>';
                return '<div><dt>' + esc(pl.name) + '</dt><dd class="num">' + esc(egp(pl.down)) + '</dd></div>' +
                  '<div><dt>' + esc(tf('vpColInst', { n: pl.count })) + '</dt><dd class="num">' + esc(egp(pl.inst)) + '</dd></div>';
              }).join('') +
              '<div><dt>' + esc(t('vpCode')) + '</dt><dd class="num" dir="ltr">' + esc(u.code) + '</dd></div>' +
            '</dl>'
          : pr.mode === 'single'
          ? '<dl class="buy-facts">' +
              '<div><dt>' + esc(t('vpPerM')) + '</dt><dd class="num">' + esc(egp(vn.perM)) + '</dd></div>' +
              '<div><dt>' + esc(tf('vpDownPct', { p: pr.down_pct })) + '</dt><dd class="num">' + esc(egp(vn.down)) + '</dd></div>' +
              '<div><dt>' + esc(tf(pr.period === 'month' ? 'vpColInstM' : 'vpColInst', { n: pr.inst_count })) + '</dt><dd class="num">' + esc(egp(vn.inst)) + '</dd></div>' +
              '<div><dt>' + esc(t('vpCode')) + '</dt><dd class="num" dir="ltr">' + esc(u.code) + '</dd></div>' +
            '</dl>'
          : '<dl class="buy-facts">' +
              '<div><dt>' + esc(t('vpPerM')) + '</dt><dd class="num">' + esc(egp(vn.perM)) + '</dd></div>' +
              '<div><dt>' + esc(tP(projectOf(u.project), 'vpCashPrice')) + '</dt><dd class="num">' + esc(egp(vn.cash)) + '</dd></div>' +
              '<div><dt>' + esc(tP(projectOf(u.project), 'vpDown35')) + '</dt><dd class="num">' + esc(egp(vn.d35)) + '</dd></div>' +
              '<div><dt>' + esc(t('vpCode')) + '</dt><dd class="num" dir="ltr">' + esc(u.code) + '</dd></div>' +
            '</dl>')
      : '<dl class="buy-facts">' +
          (u.delivery ? '<div><dt>' + esc(t('uDelivery')) + '</dt><dd>' + esc(copyU(u, L(u.delivery))) + '</dd></div>' : '') +
          '<div><dt>' + esc(t('uPlan')) + '</dt><dd>' + esc(u.payment_plans && u.payment_plans.length ? tf('plansCount', { n: u.payment_plans.length }) : t('plansNone')) + '</dd></div>' +
          '<div><dt>' + esc(t('uCode')) + '</dt><dd class="num" dir="ltr">' + esc(u.code) + '</dd></div>' +
        '</dl>';

    var video = u.video
      ? '<div class="video-slot is-file"><video controls playsinline preload="none" muted' +
        (u.video_w && u.video_h
          ? ' width="' + u.video_w + '" height="' + u.video_h + '" style="aspect-ratio:' + u.video_w + '/' + u.video_h + '"'
          : ' style="aspect-ratio:9/16"') +
        ' poster="' + esc(u.video_poster || u.images[0]) + '"><source src="' + esc(u.video) + '" type="video/mp4"><a href="' + esc(u.video) + '">' + esc(t('video')) + '</a></video></div>'
      : u.youtube
      ? '<div class="video-slot"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(u.youtube) + '" title="' + esc(t('video')) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>'
      : '<div class="video-slot"><div class="video-empty"><span class="play">' + ico('play') + '</span><b>' + esc(t('videoSoon')) + '</b><small>' + esc(t('videoNote')) + '</small></div></div>';

    return '<main class="wrap">' +
      '<div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') +
        (p ? '<a href="#/project/' + esc(p.id) + '">' + esc(pname(p)) + '</a>' + ico('chev') : '<a href="#/units">' + esc(t('navUnits')) + '</a>' + ico('chev')) +
        '<span class="num" dir="ltr">' + esc(u.code) + '</span></div>' +
      '<div class="unit-top">' +
        '<div>' +
          '<div class="gallery-main' + (u.portrait ? ' is-portrait' : (u.fit === 'contain' ? ' is-contain' : '')) + '"><img data-main src="' + esc(u.images[0]) + '" alt="' + esc(u.image_alts && u.image_alts[0] ? L(u.image_alts[0]) : uType(u) + ' — ' + where + ' — ' + u.code) + '"' + (whAttrs(u, 0) || (u.portrait ? ' width="464" height="848"' : (u.fit === 'contain' ? '' : ' width="1000" height="750"'))) + '></div>' +
          '<div class="thumbs' + (u.portrait ? ' is-portrait' : (u.fit === 'contain' ? ' is-contain' : '')) + '">' + thumbs + '</div>' +
          '<div class="unit-head">' +
            '<h1>' + esc(uType(u)) + ' — ' + esc(where) + '</h1>' +
            '<div class="unit-sub">' +
              '<span class="code-inline"><span class="num" dir="ltr">' + esc(u.code) + '</span></span>' +
              '<span>' + ico('pin') + esc(locOf(u)) + '</span>' +
              (p && pnameAr(p) ? '<span class="proj-ar">' + esc(pnameAr(p)) + '</span>' : '') +
              (u.view ? '<span>' + esc(L(u.view)) + '</span>' : '') +
            '</div>' +
            (u.directions ? '<p class="unit-dir">' + ico('pin') + '<span><b>' + esc(t('directions')) + ':</b> ' + esc(L(u.directions)) + '</span></p>' : '') +
          '</div>' +
        '</div>' +
        '<aside class="unit-side">' +
          '<div class="buy-panel">' +
            '<div class="buy-price num">' + esc(priceNum(u)) + (u.price_unit === 'month' ? ' <span>' + esc(t('perMonth')) + '</span>' : '') + '</div>' +
            '<p class="buy-note">' + esc(copyU(u, L(u.price_note))) + '</p>' +
            ((u.price_options && u.price_options.length)
              ? '<div class="price-opts">' + u.price_options.map(function (o) {
                  return '<div class="prow"><span>' + esc(L({ ar: o.label_ar, en: o.label_en })) + '</span><b class="num">' + esc(egp(o.value)) + '</b></div>';
                }).join('') + '</div>'
              : '') +
            factsHTML +
            '<div class="buy-actions">' +
              '<a class="btn btn-gold btn-block" href="' + (real ? bookWa(u) : waUnit(u)) + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(real ? t('vpBookUnit') : t('askAbout')) + '</span></a>' +
              '<a class="btn btn-outline btn-block" href="' + telLink(contactOf(u)) + '">' + ico('phone') + '<span dir="ltr">' + esc(contactOf(u).phone_display) + '</span></a>' +
              unitShare(u) +
            '</div>' +
            '<p class="buy-foot">' + ico('info') + '<span>' + esc(t('askNote')) + '</span></p>' +
          '</div>' +
        '</aside>' +
      '</div>' +

      '<div class="unit-lower">' +
        '<section class="block"><h2>' + esc(t('specs')) + '</h2><dl class="spec-grid">' + specs + '</dl></section>' +
        (u.floor_plan
          ? '<section class="block unit-plan-sec"><h2>' + esc(t('unitPlan')) + '</h2>' +
              '<figure class="unit-plan">' +
                '<a class="plan-link" href="' + esc(u.floor_plan) + '" target="_blank" rel="noopener">' +
                  '<img src="' + esc(u.floor_plan) + '" alt="' + esc(t('unitPlan') + ' — ' + u.code) + '" width="' + (u.plan_w || 600) + '" height="' + (u.plan_h || 800) + '" loading="lazy">' +
                  '<span class="plan-zoom-tag">' + esc(t('unitPlanZoom')) + '</span>' +
                '</a>' +
                '<figcaption>' + esc(t('unitPlanNote')) + '</figcaption>' +
              '</figure>' +
            '</section>'
          : '') +
        (real ? vpUnitPlans(u) : plansHTML(u)) +
        '<section class="block"><h2>' + esc(t('about')) + '</h2><p class="prose">' + esc(copyU(u, L(u.description))) + '</p></section>' +
        (L(u.features) && L(u.features).length ? '<section class="block"><h2>' + esc(t('features')) + '</h2><ul class="feature-list">' +
          L(u.features).map(function (f) { return '<li>' + ico('check') + esc(f) + '</li>'; }).join('') +
        '</ul></section>' : '') +
        ((u.video || u.youtube) ? '<section class="block' + (u.video ? ' block-video' : '') + '"><h2>' + esc(t('video')) + '</h2>' + video + '</section>' : '') +
        (others.length ? '<section class="block"><h2>' + esc(t('related')) + '</h2><div class="grid-units">' + others.map(function (x) { return unitCard(x, { showProject: true }); }).join('') + '</div></section>' : '') +
      '</div>' +
      '<div class="mobile-bar" data-mobile-bar="true">' +
        '<div class="mp"><b class="num">' + esc(priceNum(u)) + '</b><small>' + esc(u.code + ' · ' + uType(u)) + '</small></div>' +
        '<a class="btn btn-gold" href="' + wa + '" target="_blank" rel="noopener">' + ico('wa') + '<span>' + esc(t('wa')) + '</span></a>' +
      '</div>' +
    '</main>';
  }

  function aboutPage() {
    var s0 = site();
    var rows = [
      [ico('phone'), '<a href="' + telLink() + '" dir="ltr">' + esc(s0.phone_display) + '</a>'],
      [ico('wa'), '<a href="' + waGeneral() + '" target="_blank" rel="noopener">' + esc(t('whatsapp')) + '</a>'],
      s0.email ? [ico('mail'), '<a href="mailto:' + esc(s0.email) + '">' + esc(s0.email) + '</a>'] : null,
      [ico('pin'), '<span>' + esc(L({ ar: s0.address_ar, en: s0.address_en })) + '</span>']
    ].filter(Boolean).map(function (r) {
      return '<li class="contact-li">' + r[0] + r[1] + '</li>';
    }).join('');
    return '<main class="wrap">' +
      '<div class="crumbs"><a href="#/">' + esc(t('navHome')) + '</a>' + ico('chev') + '<span>' + esc(t('navAbout')) + '</span></div>' +
      '<section class="section about">' +
        '<h1 class="about-title">' + esc(t('aboutTitle')) + '</h1>' +
        '<p class="about-lead">' + esc(tk('aboutLead')) + '</p>' +
        '<div class="about-grid">' +
          '<div class="about-card"><h2>' + esc(t('aboutWhatTitle')) + '</h2><p>' + esc(tk('aboutWhat')) + '</p></div>' +
          '<div class="about-card"><h2>' + esc(t('aboutOwnerTitle')) + '</h2><p>' + esc(t('aboutOwner')) + '</p></div>' +
        '</div>' +
        '<div class="about-contact"><h2>' + esc(t('aboutContactTitle')) + '</h2><ul>' + rows + '</ul></div>' +
        (s0.placeholder ? '<p class="page-note">' + esc(t('footerDisclaimer')) + '</p>' : '') +
      '</section>' +
    '</main>';
  }

  function notFound() {
    return '<main class="wrap"><div class="err"><h2>' + esc(t('notFoundTitle')) + '</h2>' +
      '<p>' + esc(t('notFoundBody')) + '</p>' +
      '<p style="margin-top:14px"><a class="btn btn-navy btn-sm" href="#/">' + esc(t('navHome')) + '</a> ' +
      '<a class="btn btn-outline btn-sm" href="#/units">' + esc(t('viewAll')) + '</a></p></div></main>';
  }

  /* ---------------------------------------------------------------- router */
  function parse() {
    var h = (location.hash || '#/').replace(/^#/, '');
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home', path: '/' };
    if (parts[0] === 'units') return { name: 'units', path: '/units' };
    if (parts[0] === 'projects') return { name: 'projects', path: '/projects' };
    if (parts[0] === 'about') return { name: 'about', path: '/about' };
    if (parts[0] === 'project') return { name: 'project', id: parts[1], path: '/projects' };
    if (parts[0] === 'unit') return { name: 'unit', code: parts[1], path: '/units' };
    return { name: 'home', path: '/' };
  }

  function setTitle(r) {
    var base = L({ ar: site().brand_ar, en: site().brand_en });
    var tail = ' — ' + base;
    var map = {
      home: L({ ar: 'شقق للبيع في الغردقة', en: 'Apartments for sale in Hurghada' }),
      units: t('unitsTitle'),
      projects: t('secProjects'),
      about: t('navAbout')
    };
    var title = map[r.name] || map.home;
    if (r.name === 'project') { var p = projectOf(r.id); if (p) title = pname(p); }
    if (r.name === 'unit') {
      var u = unitOf(r.code);
      if (u) title = u.code + ' · ' + uType(u) + (u.project && projectOf(u.project) ? ' — ' + pname(projectOf(u.project)) : '');
    }
    document.title = title + tail;
  }

  function render() {
    if (!state.data) return;
    var r = parse();
    var html = bannerHTML(r) + headerHTML(r.path);
    if (r.name === 'units') html += unitsPage();
    else if (r.name === 'projects') html += projectsPage();
    else if (r.name === 'about') html += aboutPage();
    else if (r.name === 'project') {
      var p = projectOf(r.id);
      html += p ? projectPage(p) : notFound();
    } else if (r.name === 'unit') {
      var u = unitOf(r.code);
      html += u ? unitPage(u) : notFound();
    } else html += homePage();
    html += footerHTML();
    app.innerHTML = html;

    document.documentElement.lang = state.lang;
    document.documentElement.dir = t('dir');
    var sk = document.getElementById('skipLink');
    if (sk) sk.textContent = state.lang === 'en' ? 'Skip to content' : 'تخطَّ إلى المحتوى';
    setTitle(r);

    var body = document.body;
    body.classList.toggle('has-mobile-bar', r.name === 'unit');
    var bar = $('[data-mobile-bar]');
    if (bar) bar.setAttribute('data-show', 'true');

    if (r.name === 'units') paintGrid();
    bindPage(r);
  }

  function bindPage(r) {
    var langBtn = $('[data-lang]');
    if (langBtn) langBtn.addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      localStorage.setItem('ef.lang', state.lang);
      render();
    });

    var menuBtn = $('[data-menu]'), mnav = $('[data-mobile-nav]');
    if (menuBtn && mnav) menuBtn.addEventListener('click', function () {
      var open = mnav.getAttribute('data-open') === 'true';
      mnav.setAttribute('data-open', String(!open));
      menuBtn.setAttribute('aria-expanded', String(!open));
      menuBtn.innerHTML = ico(open ? 'menu' : 'close');
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-status]'), function (a) {
      a.addEventListener('click', function () { state.f.status = a.getAttribute('data-status'); });
    });

    if (r.name === 'project') {
      var pp = projectOf(r.id);
      if (pp && pp.detail) bindDetail(pp);
    }

    if (r.name === 'units') {
      Array.prototype.forEach.call(document.querySelectorAll('[data-fstatus]'), function (b) {
        b.addEventListener('click', function () {
          state.f.status = b.getAttribute('data-fstatus');
          Array.prototype.forEach.call(document.querySelectorAll('[data-fstatus]'), function (x) {
            x.setAttribute('aria-pressed', String(x === b));
          });
          paintGrid();
        });
      });
      var sel = { '[data-fproject]': 'project', '[data-frooms]': 'rooms', '[data-ffloor]': 'floor', '[data-favail]': 'avail', '[data-fsort]': 'sort' };
      Object.keys(sel).forEach(function (q) {
        var el = $(q);
        if (el) el.addEventListener('change', function () {
          state.f[sel[q]] = el.value;
          /* the floor list depends on the chosen project, so rebuild the page */
          if (sel[q] === 'project') render(); else paintGrid();
        });
      });
      var rng = { '[data-fareamin]': 'areaMin', '[data-fareamax]': 'areaMax', '[data-fpricemin]': 'priceMin', '[data-fpricemax]': 'priceMax' };
      Object.keys(rng).forEach(function (q) {
        var el = $(q);
        if (!el) return;
        var apply = function () { state.f[rng[q]] = el.value; paintGrid(); };
        el.addEventListener('input', apply);
        el.addEventListener('change', apply);
      });
      var rst = $('[data-freset]');
      if (rst) rst.addEventListener('click', clearFilters);
    }

    var calcIn = $('[data-calc-input]'), calcGo = $('[data-calc-go]');
    if (calcIn) {
      var runCalc = function () {
        var v = parseInt(String(calcIn.value).replace(/[^0-9]/g, ''), 10);
        calcRender(isNaN(v) ? 0 : v);
      };
      if (calcGo) calcGo.addEventListener('click', runCalc);
      calcIn.addEventListener('input', runCalc);
      calcIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runCalc(); } });
    }

    if (r.name === 'unit') {
      var main = $('[data-main]'), u = unitOf(r.code);
      Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (b) {
        b.addEventListener('click', function () {
          var url = b.getAttribute('data-copy') || '';
          var lbl = b.querySelector('[data-copy-label]');
          var done = function () {
            if (!lbl) return;
            var old = lbl.textContent;
            lbl.textContent = t('linkCopied');
            setTimeout(function () { lbl.textContent = old; }, 1800);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url, done); });
          } else {
            fallbackCopy(url, done);
          }
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-thumb]'), function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-thumb');
          if (main && u) {
            main.src = u.images[i];
            if (u.image_alts && u.image_alts[i]) main.alt = L(u.image_alts[i]);
            var wh = u.images_wh && u.images_wh[i];
            if (wh && wh[0]) { main.setAttribute('width', wh[0]); main.setAttribute('height', wh[1]); }
          }
          Array.prototype.forEach.call(document.querySelectorAll('[data-thumb]'), function (x) {
            x.setAttribute('aria-current', String(x === b));
          });
        });
      });
    }
  }

  function onRoute() {
    var prev = onRoute.last;
    var now = location.hash;
    render();
    if (prev !== now) window.scrollTo({ top: 0, behavior: 'auto' });
    onRoute.last = now;
  }

  window.addEventListener('hashchange', onRoute);

  /* ----------------------------------------------------------------- boot */
  /* Live data lives in Supabase. data/units.json stays as the fallback: the page
     renders from it first, then swaps in the database rows if they answer. If the
     database is down or slow, nothing changes for the visitor. */
  var SB = {
    url: 'https://byrlziebyfuqnofunnrs.supabase.co',
    key: 'sb_publishable_MeYISMus_jBd-Bu0FnIX0w_PrBr9ASR'
  };

  function normalize(d) {
    var vis = function (o) { return o.hidden !== true && (o.status !== 'sold' || o.project === 'vestora'); };
    d.projects = d.projects.filter(vis);
    var ids = {};
    d.projects.forEach(function (p) { ids[p.id] = true; });
    d.units = d.units.filter(function (u) { return vis(u) && (!u.project || ids[u.project]); });
    return d;
  }

  /* Vestora Plaza availability is owned by the pharos-2 units app (Supabase
     table public.vestora_units). That table is the single source of truth: a unit
     marked sold there is removed from this site completely - never greyed out,
     never marked sold, never listed. If the store does not answer, the page keeps
     whatever data/units.json and the units table say. */
  function vestoraKeyOf(u) {
    if (!u || u.project !== 'vestora' || u.floor == null) return null;
    return 'f' + u.floor + '-' + (u.unit_no == null ? 0 : u.unit_no);
  }
  function syncVestoraAvailability() {
    if (!window.fetch || !SB.url) return;
    var url = SB.url + '/rest/v1/vestora_units?select=unit_key,status,price';
    fetch(url, { headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('vestora ' + r.status); return r.json(); })
      .then(function (rows) {
        if (!rows || !rows.length) return;
        var by = {};
        rows.forEach(function (r) { if (r && r.unit_key) by[r.unit_key] = r; });
        var seen = 0;
        state.data.units.forEach(function (u) {
          var k = vestoraKeyOf(u);
          if (!k || !by[k]) return;
          seen++;
          var sold = by[k].status === 'sold';
          u.availability = sold ? 'sold' : 'available';
          u.status = sold ? 'sold' : (u.status === 'sold' ? 'ready' : u.status);
          u.hidden = sold;
        });
        if (seen) render();
      })
      .catch(function () {});
  }

  function upgradeFromDb() {
    if (!window.fetch || !SB.url) return;
    var done = false;
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl && !done) { done = true; try { ctrl.abort(); } catch (e) {} } }, 5000);
    fetch(SB.url + '/rest/v1/units?select=code,status,price,project,data&order=code.asc', {
      headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, Accept: 'application/json' },
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { if (!r.ok) throw new Error('db ' + r.status); return r.json(); })
      .then(function (rows) {
        done = true; clearTimeout(timer);
        if (!rows || !rows.length) return;
        var live = rows.filter(function (r) { return r.status !== 'sold' && r.data; }).map(function (r) {
          var o = {};
          for (var k in r.data) { if (Object.prototype.hasOwnProperty.call(r.data, k)) o[k] = r.data[k]; }
          if (r.price != null) o.price = r.price;
          if (r.status) o.status = r.status;
          if (r.project) o.project = r.project;
          return o;
        });
        if (!live.length) return;
        var d = JSON.parse(JSON.stringify(state.data));
        d.units = live;
        state.data = normalize(d);
        render();
        syncVestoraAvailability();
      })
      .catch(function () { done = true; clearTimeout(timer); });
  }

  fetch('data/units.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      state.data = normalize(d);
      render();
      onRoute.last = location.hash;
      syncVestoraAvailability();
      upgradeFromDb();
    })
    .catch(function (e) {
      app.innerHTML = '<div class="err"><h2>' + esc(t('errTitle')) + '</h2><p>' + t('errBody') + '</p><p class="muted" style="font-size:.8rem">' + esc(String(e && e.message || e)) + '</p></div>';
    });
})();
