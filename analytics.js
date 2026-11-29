/* Google Analytics 4 (owner, Nov 28: "make the site google analytics … compatible").
   Paste the Measurement ID from analytics.google.com (it starts with G-) between the quotes below; while it is
   empty, nothing loads and nothing is tracked. Loaded on every page.
   Besides page views it records three things worth knowing:
   - book_call: someone clicked a "Book a call" / "Free call" link (the Google booking page)
   - generate_lead: someone sent the contact form or the packages form
   - email_click: someone clicked the email address
   - whatsapp_click: someone clicked a WhatsApp chat link */
(function () {
  var GA_ID = 'G-4H9HQRM6Q7';   // Shira Svei Design Studio, shira@shirasvei.com (Nov 28)
  if (!GA_ID) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', GA_ID, { anonymize_ip: true });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('calendar.app.google') > -1) gtag('event', 'book_call', { link_text: (a.textContent || '').trim().slice(0, 60) });
    else if (href.indexOf('mailto:') === 0) gtag('event', 'email_click');
    else if (href.indexOf('wa.me/') > -1) gtag('event', 'whatsapp_click');
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && (f.id === 'inquiry-form' || f.id === 'pick-form')) gtag('event', 'generate_lead', { form: f.id });
  }, true);
})();
