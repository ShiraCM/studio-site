// Sends a form straight to the studio (Nov 29): POST to the Google Apps Script web app in data-endpoint, which saves a
// row in the "Website inquiries" sheet and emails the studio. Resolves on success; rejects so the caller can fall back.
var PAGE_T0 = Date.now();
window.__sendInquiry = function (endpoint, data) {
  data.t = String(Date.now() - PAGE_T0);
  data.lang = document.documentElement.lang || 'en';
  data.page = location.pathname;
  return fetch(endpoint, { method: 'POST', body: new URLSearchParams(data) })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (!j || !j.ok) throw new Error('not sent'); });
};

(function () {
  // Before/after sliders
  document.querySelectorAll('.compare').forEach(function (box) {
    var r = box.querySelector('input[type=range]');
    if (r) r.addEventListener('input', function () { box.style.setProperty('--pos', r.value + '%'); });
  });

  // Plan viewers (tabs)
  document.querySelectorAll('.viewer').forEach(function (v) {
    var btns = v.querySelectorAll('[role=tab]');
    var panels = v.querySelectorAll('[role=tabpanel]');
    function show(i) {
      btns.forEach(function (b, j) { b.setAttribute('aria-selected', i === j ? 'true' : 'false'); b.tabIndex = i === j ? 0 : -1; });
      panels.forEach(function (p, j) { p.hidden = i !== j; });
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { show(i); });
      b.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (n === null) return;
        n = (n + btns.length) % btns.length; show(n); btns[n].focus(); e.preventDefault();
      });
    });
  });

  // Lightbox for plans and photos
  var zooms = document.querySelectorAll('img[data-zoom]');
  if (zooms.length) {
    var dlg = document.createElement('dialog');
    dlg.className = 'lb';
    dlg.innerHTML = '<button type="button" aria-label="Close">×</button><img alt=""><p></p>';
    document.body.appendChild(dlg);
    var big = dlg.querySelector('img'), cap = dlg.querySelector('p');
    dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    zooms.forEach(function (img) {
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      function open() {
        big.src = img.dataset.zoom || img.src; big.alt = img.alt;
        // under a gallery picture, just the room name from its caption (owner, Nov 29); otherwise the description
        var fig = img.closest('.spread figure'), fc = fig && fig.querySelector('figcaption');
        cap.textContent = fc ? fc.textContent.trim() : img.alt;
        if (dlg.showModal) dlg.showModal();
      }
      img.addEventListener('click', open);
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }

  // Contact form: build an inquiry and copy it
  var form = document.getElementById('inquiry-form');
  if (form) {
    var status = document.getElementById('copy-status');
    var fallback = document.getElementById('copy-fallback');
    var pkg = form.elements.namedItem('package');
    function fromHash() {
      var h = (location.hash || '').slice(1);
      if (h && Array.prototype.some.call(pkg.options, function (o) { return o.value === h; })) pkg.value = h;
    }
    fromHash();
    window.addEventListener('hashchange', fromHash);
    form.addEventListener('input', function () { if (status.textContent !== 'Sending…') status.textContent = ''; fallback.hidden = true; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var v = new FormData(form);
      var lines = ['Hello Shira Svei Design Studio team,', '', 'Could we discuss the plans for this apartment?', '',
        'Name: ' + String(v.get('name')).trim(),
        'Email: ' + String(v.get('email') || '').trim(),
        'Stage: ' + v.get('stage')];
      if (String(v.get('phone') || '').trim()) lines.push('Phone or WhatsApp: ' + String(v.get('phone')).trim());
      if (pkg.value) lines.push('Package: ' + pkg.selectedOptions[0].textContent);
      if (v.get('purpose')) lines.push('Plans for the apartment: ' + v.get('purpose'));
      if (String(v.get('deadline') || '').trim()) lines.push('Next deadline: ' + String(v.get('deadline')).trim());
      lines.push('Project and upcoming decisions: ' + String(v.get('details')).trim());
      var text = lines.join('\n');
      var to = form.getAttribute('data-email'), endpoint = form.getAttribute('data-endpoint');
      var btn = form.querySelector('button[type=submit]');
      if (endpoint && !form.dataset.failed) {
        btn.disabled = true; status.textContent = 'Sending…';
        window.__sendInquiry(endpoint, {
          form: 'contact', website: v.get('website') || '', name: String(v.get('name')).trim(), email: String(v.get('email')).trim(),
          phone: String(v.get('phone') || '').trim(), stage: v.get('stage') || '', purpose: v.get('purpose') || '',
          package: pkg.value ? pkg.selectedOptions[0].textContent : '', deadline: String(v.get('deadline') || '').trim(),
          details: String(v.get('details')).trim()
        }).then(function () {
          form.reset(); fromHash();
          status.textContent = 'Thank you. Your inquiry is on its way to us, and we’ll reply by email.';
        }, function () {
          form.dataset.failed = '1';
          status.textContent = 'We couldn’t send it just now. Press Send inquiry again to send it from your email app instead.';
        }).then(function () { btn.disabled = false; });
        return;
      }
      if (to) {
        location.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Apartment inquiry: ' + String(v.get('name')).trim()) + '&body=' + encodeURIComponent(text);
        status.textContent = 'Your email app should open with your message ready. Press Send there.';
        return;
      }
      function showFallback() {
        fallback.value = text; fallback.hidden = false; fallback.focus(); fallback.select();
        status.textContent = 'Copy the selected text below.';
      }
      try {
        navigator.clipboard.writeText(text).then(function () { status.textContent = 'Inquiry copied.'; }, showFallback);
      } catch (err) { showFallback(); }
    });
  }
})();

// Packages page (owner, Nov 19: no prices, no cart): tick the packages you're interested in and send them to us.
// "Send" opens the visitor's email app with the list ready; if there's no email address set, it copies the list.
(function () {
  var form = document.getElementById('pick-form');
  if (!form) return;
  var rows = Array.prototype.slice.call(form.querySelectorAll('.oitem'));
  var countEl = document.getElementById('o-count'), statusEl = document.getElementById('o-status');
  var fallback = document.getElementById('o-fallback'), submit = form.querySelector('button[type=submit]');
  function picked() { return rows.filter(function (li) { return li.querySelector('input').checked; }); }
  function update() {
    var n = picked().length;
    countEl.textContent = !n ? 'Nothing ticked yet' : n === 1 ? '1 package ticked' : n + ' packages ticked';
    submit.disabled = !n;
    if (fields) { fields.hidden = !n; form.querySelector('.obar').classList.toggle('has-fields', !!n); }
    if (!sending) statusEl.textContent = '';
    fallback.hidden = true;
  }
  var fields = form.querySelector('.ofields'), sending = false;
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var list = picked(); if (!list.length) return;
    var lines = ['Hello Shira Svei Design Studio team,', '', 'I’m interested in:', ''];
    list.forEach(function (li) { lines.push('• ' + li.dataset.name); });
    lines.push('', 'About my apartment (project, city, where I am in the process):', '');
    var text = lines.join('\n'), to = form.getAttribute('data-email'), endpoint = form.getAttribute('data-endpoint');
    if (endpoint && fields && !form.dataset.failed) {
      var nameEl = form.elements.namedItem('name'), emailEl = form.elements.namedItem('email');
      if (!nameEl.reportValidity() || !emailEl.reportValidity()) return;
      sending = true; submit.disabled = true; statusEl.textContent = 'Sending…';
      window.__sendInquiry(endpoint, {
        form: 'packages', website: form.elements.namedItem('website').value, name: nameEl.value.trim(), email: emailEl.value.trim(),
        packages: list.map(function (li) { return li.dataset.name; }).join(', ')
      }).then(function () {
        sending = false;
        list.forEach(function (li) { li.querySelector('input').checked = false; });
        update();
        statusEl.textContent = 'Thank you. Your selection is on its way to us, and we’ll reply by email.';
      }, function () {
        sending = false; form.dataset.failed = '1'; submit.disabled = false;
        statusEl.textContent = 'We couldn’t send it just now. Press the button again to send it from your email app instead.';
      });
      return;
    }
    if (to) {
      location.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Packages I’m interested in') + '&body=' + encodeURIComponent(text);
      statusEl.textContent = 'Your email app should open with your selection. Add a line about your apartment and press Send.';
      return;
    }
    function showFallback() { fallback.value = text; fallback.hidden = false; fallback.focus(); fallback.select(); statusEl.textContent = 'Copy the selected text below.'; }
    try { navigator.clipboard.writeText(text).then(function () { statusEl.textContent = 'Copied. Paste it into an email to us.'; }, showFallback); }
    catch (err) { showFallback(); }
  });
  update();
})();

/* Links to a section further down a page (the "See an example" links on Packages, Nov 24): the browser jumps to
   the section, then the plans and 3D models above it finish loading and push it down. Re-settle on the section a
   few times after load, unless the visitor has started scrolling themselves. */
(function () {
  var id = location.hash.slice(1);
  if (!id) return;
  var el; try { el = document.getElementById(decodeURIComponent(id)); } catch (e) {}
  if (!el) return;
  var stop = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) {
    addEventListener(t, function () { stop = true; }, { once: true, passive: true });
  });
  var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, n = 0;
  function fix() {
    if (stop) return;
    if (Math.abs(el.getBoundingClientRect().top - pad) > 6) {
      var root = document.documentElement, sb = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      el.scrollIntoView({ block: 'start' });
      root.style.scrollBehavior = sb;
    }
    if (++n < 16) setTimeout(fix, 250);
  }
  if (document.readyState === 'complete') fix(); else addEventListener('load', function () { setTimeout(fix, 30); });
})();

// Testimonial page (Nov 30): answer guided questions (starter lines drop in), press "See my testimonial" to get them
// written up as one paragraph with its attribution, edit it, then send it to the studio like the other forms.
(function () {
  var form = document.getElementById('kind-form');
  if (!form) return;
  var step1 = document.getElementById('kw-step1'), step2 = document.getElementById('kw-step2');
  var final = document.getElementById('t-final'), attr = document.getElementById('kw-attr');
  var he = function () { return document.documentElement.lang === 'he'; };
  var KEYS = ['before', 'difference', 'result', 'friend'];
  var chips = function () { return Array.prototype.map.call(form.querySelectorAll('.kw-chip'), function (c) { return c.textContent.replace(/…\s*$/, '').trim(); }); };

  // "Answer a few short questions" or "Write it in my own words"
  var qs = form.querySelector('.kw-qs'), own = form.querySelector('.kw-own'), ownBox = document.getElementById('t-own');
  var mode = function () { var m = form.querySelector('[name=mode]:checked'); return m ? m.value : 'questions'; };
  form.querySelectorAll('[name=mode]').forEach(function (r) {
    r.addEventListener('change', function () { qs.hidden = mode() === 'own'; own.hidden = mode() !== 'own'; });
  });

  form.addEventListener('click', function (e) {
    var chip = e.target.closest('.kw-chip');
    if (!chip) return;
    var ta = chip.closest('.kw-q').querySelector('textarea');
    var start = chip.textContent.replace(/…\s*$/, '').trim() + ' ';
    ta.value = ta.value.trim() ? ta.value.replace(/\s*$/, ' ') + start : start;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });

  // one answer → a clean sentence: drop a starter line left on its own, capital first letter, end with a full stop
  function sentence(t, starters) {
    t = t.replace(/\s+/g, ' ').trim();
    if (!t || starters.indexOf(t.replace(/[,\s]+$/, '')) > -1 || starters.indexOf(t) > -1) return '';
    t = t.replace(/[,;:\s]+$/, '');
    t = t.charAt(0).toUpperCase() + t.slice(1);
    return /[.!?״"”)]$/.test(t) ? t : t + '.';
  }
  function compose() {
    var st = chips(), v = new FormData(form);
    if (mode() === 'own') return ownBox.value.trim();
    return KEYS.map(function (k) { return sentence(String(v.get(k) || ''), st); }).filter(Boolean).join(' ');
  }
  function attribution() {
    var v = new FormData(form), place = String(v.get('place') || '').trim();
    if (v.get('show') === 'none') return he() ? 'לקוחות מ' + place : 'A client from ' + place;
    var words = String(v.get('name') || '').trim().split(/\s+/).filter(Boolean);
    if (v.get('show') === 'full' && words.length) return words.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ') + ', ' + place;
    if (v.get('show') === 'first' && words.length) {
      var first = words[0].charAt(0).toUpperCase() + words[0].slice(1);
      return first + (words.length > 1 ? ' ' + words[words.length - 1].charAt(0).toUpperCase() + '.' : '') + ', ' + place;
    }
    var ini = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map(function (w) { return w.charAt(0).toUpperCase() + '.'; }).join(' ');
    return ini + ', ' + place;
  }
  // "May we add a link so other buyers can contact you?" (Dec 4): email or WhatsApp, typed in the box that appears
  var linkBox = document.getElementById('t-link'), linkWrap = form.querySelector('.kw-linkto'), linkLabel = document.getElementById('t-link-l');
  var linkShow = document.getElementById('kw-linkshow'), emailBox = document.getElementById('t-email');
  var linkKind = function () { var r = form.querySelector('[name=link]:checked'); return r ? r.value : 'none'; };
  function setLink() {
    var k = linkKind();
    linkWrap.hidden = k === 'none'; linkBox.required = k !== 'none';
    if (k === 'email') {
      linkBox.type = 'email'; linkBox.autocomplete = 'email'; linkBox.placeholder = '';
      linkLabel.textContent = he() ? 'כתובת המייל לקישור' : 'Email to link to';
      if (!linkBox.value.trim() || linkBox.dataset.kind === 'whatsapp') linkBox.value = emailBox.value.trim();
    } else if (k === 'whatsapp') {
      linkBox.type = 'tel'; linkBox.autocomplete = 'tel'; linkBox.placeholder = he() ? 'למשל 052-123-4567' : 'e.g. +1 917 555 0123';
      linkLabel.textContent = he() ? 'מספר הוואטסאפ לקישור' : 'WhatsApp number to link to';
      if (linkBox.dataset.kind === 'email') linkBox.value = '';
    }
    linkBox.dataset.kind = k;
  }
  form.querySelectorAll('[name=link]').forEach(function (r) { r.addEventListener('change', setLink); });
  // what the link under their testimonial will say, e.g. "Email Rachel →"
  function linkText() {
    var k = linkKind(); if (k === 'none') return '';
    var v = new FormData(form), first = String(v.get('name') || '').trim().split(/\s+/)[0] || '';
    var named = (v.get('show') === 'full' || v.get('show') === 'first') && first;
    first = first.charAt(0).toUpperCase() + first.slice(1);
    if (he()) return (k === 'email' ? (named ? 'לכתוב ל' + first + ' במייל' : 'לכתוב במייל') : (named ? 'לכתוב ל' + first + ' בוואטסאפ' : 'לכתוב בוואטסאפ')) + ' ←';
    return (k === 'email' ? (named ? 'Email ' + first : 'Send an email') : (named ? 'WhatsApp ' + first : 'Message on WhatsApp')) + ' →';
  }
  var made = '', madeFrom = '';
  function show(n) {
    step1.hidden = n !== 1; step2.hidden = n !== 2;
    var target = n === 2 ? document.getElementById('kw-h') : form;
    target.scrollIntoView({ block: 'start' });
    if (n === 2) document.getElementById('kw-h').focus({ preventScroll: true });
  }
  document.getElementById('kw-make').addEventListener('click', function () {
    var s1 = document.getElementById('kw-status1');
    s1.textContent = '';
    var need = ['t-name', 't-place', 't-email', 't-link'].map(function (id) { return document.getElementById(id); });
    for (var i = 0; i < need.length; i++) if (!need[i].reportValidity()) return;
    var text = compose();
    if (!text) {
      if (mode() === 'own') {
        s1.textContent = he() ? 'כתבו את ההמלצה שלכם, ואז נציג אותה.' : 'Write your testimonial, then we’ll show you how it looks.';
        ownBox.focus();
      } else {
        s1.textContent = he() ? 'כתבו לפחות תשובה אחת, ואז נכין את ההמלצה.' : 'Write at least one answer, then we’ll put it together.';
        form.querySelector('.kw-q textarea').focus();
      }
      return;
    }
    attr.textContent = attribution();
    linkShow.textContent = linkText(); linkShow.hidden = !linkShow.textContent;
    // keep their edits if they only went back to look; write it again if the answers changed
    if (text === madeFrom && final.value !== made) { show(2); fit(); return; }
    madeFrom = text;
    if (mode() === 'own') { final.value = made = text; aiNote.hidden = true; show(2); fit(); return; }
    show(2);
    write(false, text);
  });

  // The AI writes the testimonial from their answers (Apps Script form=compose, Claude); if that isn't available
  // (no key yet, daily cap, network), the answers joined together stand in, so the page always works.
  var sendBtn = form.querySelector('button[type=submit]');
  var again = document.getElementById('kw-again'), aiNote = document.getElementById('kw-ai'), writing = document.getElementById('kw-writing');
  function answersData() {
    var v = new FormData(form), d = { form: 'compose', services: v.getAll('services').join(', ') };
    KEYS.forEach(function (k) {
      var t = String(v.get(k) || '').trim();
      d[k] = chips().indexOf(t.replace(/[,\s]+$/, '')) > -1 ? '' : t;   // a starter line left on its own says nothing
    });
    return d;
  }
  function write(isAgain, plain) {
    var endpoint = form.getAttribute('data-endpoint');
    var done = function (t, ai) {
      writing.hidden = true; final.disabled = false; again.disabled = false; sendBtn.disabled = false;
      final.value = made = t; aiNote.hidden = !ai; fit();
    };
    if (!endpoint) { done(plain, false); return; }
    writing.hidden = false; final.disabled = true; again.disabled = true; sendBtn.disabled = true;
    if (!isAgain) final.value = '';
    fit();
    var d = answersData(); if (isAgain) d.again = '1';
    var timer = new Promise(function (res, rej) { setTimeout(function () { rej(new Error('slow')); }, 30000); });
    d.t = String(Date.now() - PAGE_T0); d.lang = document.documentElement.lang || 'en'; d.page = location.pathname;
    Promise.race([fetch(endpoint, { method: 'POST', body: new URLSearchParams(d) }).then(function (r) { return r.json(); }), timer])
      .then(function (j) { if (j && j.ok && j.text) done(j.text, true); else throw new Error('no text'); })
      .catch(function () { done(isAgain ? final.value || plain : plain, false); });
  }
  again.addEventListener('click', function () { write(true, compose()); });
  // the box grows with the text, so the whole testimonial is always in view
  function fit() { final.style.height = 'auto'; final.style.height = (final.scrollHeight + 4) + 'px'; }
  final.addEventListener('input', fit);
  window.addEventListener('resize', function () { if (!step2.hidden) fit(); });
  document.getElementById('kw-back').addEventListener('click', function () { show(1); });

  var status = document.getElementById('kw-status');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (step2.hidden) { document.getElementById('kw-make').click(); return; }
    // never send before the testimonial is written, or with the box left empty
    if (!writing.hidden || final.disabled) return;
    if (!final.value.trim()) {
      status.textContent = he() ? 'ההמלצה ריקה. כתבו אותה בתיבה, ואז שלחו.' : 'The testimonial is empty. Write it in the box, then send it.';
      final.focus(); return;
    }
    if (!final.reportValidity() || !form.querySelector('[name=consent]').reportValidity()) return;
    var v = new FormData(form);
    var data = { form: 'testimonial', website: v.get('website') || '', services: v.getAll('services').join(', '),
      testimonial: final.value.trim(), attribution: attr.textContent,
      show: { none: 'No name, just where they live', first: 'First name, last initial and where they live', full: 'Full name and where they live' }[v.get('show')] || 'Initials and where they live',
      consent: v.get('consent') ? 'Yes' : '' };
    var lk = linkKind(), lto = String(v.get('linkto') || '').trim();
    data.show += lk === 'none' ? '. No contact link.' : '. Link to their ' + (lk === 'email' ? 'email: ' : 'WhatsApp: ') + lto;
    ['name', 'email', 'place'].concat(KEYS).forEach(function (k) { data[k] = String(v.get(k) || '').trim(); });
    var endpoint = form.getAttribute('data-endpoint'), btn = form.querySelector('button[type=submit]');
    var done = function () {
      form.innerHTML = he()
        ? '<div class="kw-done"><h2>תודה רבה.</h2><p>ההמלצה שלכם בדרך לשירה ולצוות שלה. אם ישנו בה משהו, הם יבדקו איתכם קודם.</p></div>'
        : '<div class="kw-done"><h2>Thank you.</h2><p>Your testimonial is on its way to Shira and her team. If they change anything in it, they’ll check with you first.</p></div>';
      form.scrollIntoView({ block: 'start' });
    };
    var mail = function () {
      var lines = ['Testimonial from ' + data.name, '', '“' + data.testimonial + '”', '— ' + data.attribution, '', 'Worked on: ' + data.services, 'Name and link: ' + data.show, 'Permission: ' + data.consent];
      location.href = 'mailto:' + form.getAttribute('data-email') + '?subject=' + encodeURIComponent('Testimonial from ' + data.name) + '&body=' + encodeURIComponent(lines.join('\n'));
    };
    if (!endpoint || form.dataset.failed) { mail(); return; }
    btn.disabled = true; status.textContent = he() ? 'שולחים…' : 'Sending…';
    window.__sendInquiry(endpoint, data).then(done, function () {
      form.dataset.failed = '1'; btn.disabled = false;
      status.textContent = he() ? 'לא הצלחנו לשלוח כרגע. לחצו שוב כדי לשלוח מתוכנת המייל שלכם.' : 'We couldn’t send it just now. Press Send it to Shira again to send it from your email app instead.';
    });
  });
})();
