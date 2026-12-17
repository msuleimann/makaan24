/* Applies the saved language and colour theme before first paint (no flash of wrong direction/colours). */
(function () {
  try {
    var root = document.documentElement;
    // Order: choice saved on this device, then the language cookie, then the browser language.
    var c = /(?:^|; )m24_locale=(ar|de|en)/.exec(document.cookie);
    var l = localStorage.getItem('makaan24.locale') || (c && c[1]) || (navigator.language || '').slice(0, 2);
    if (['ar', 'de', 'en'].indexOf(l) < 0) l = root.getAttribute('data-default-locale') || 'de';
    root.lang = l;
    root.dir = l === 'ar' ? 'rtl' : 'ltr';
    var t = localStorage.getItem('makaan24.theme');
    if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches)) root.classList.add('dark');
  } catch (e) {
    /* storage unavailable */
  }
})();
