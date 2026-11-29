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
