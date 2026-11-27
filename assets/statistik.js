/* Google Analytics für miniaussie.dog – lädt erst, wenn der Besucher
   im Cookie-Hinweis (assets/cookie.js) der Kategorie „statistik“ zustimmt.
   Muss VOR cookie.js eingebunden sein, damit das Ereignis ankommt. */
(function () {
  var ID = "G-CBTB1YGQ6P";
  var geladen = false;
  var GOOGLE = /google-analytics|googletagmanager/;

  function laden() {
    window["ga-disable-" + ID] = false;
    gesperrt = false;
    if (geladen) { return; }
    geladen = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ID);
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.appendChild(s);
  }

  /* Widerruf: Messung sofort stoppen und die Analytics-Cookies löschen.
     Die Sperre von sendBeacon/fetch gilt nur, solange „gesperrt“ wahr ist: Das Ereignis
     kommt auch beim Seitenaufruf ohne Zustimmung. Bliebe sie danach stehen, ginge nach
     „Accept“ auf derselben Seite kein Aufruf an Google raus. */
  var gesperrt = false, abgefangen = false;
  function abfangen() {
    if (abgefangen) { return; }
    abgefangen = true;
    var sb = navigator.sendBeacon;
    if (sb) { navigator.sendBeacon = function (u, d) { return gesperrt && GOOGLE.test(String(u)) ? true : sb.call(navigator, u, d); }; }
    var ff = window.fetch;
    if (ff) { window.fetch = function (u, o) { return gesperrt && GOOGLE.test(String((u && u.url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : ff.apply(window, arguments); }; }
  }

  function stoppen() {
    window["ga-disable-" + ID] = true;
    gesperrt = true;
    abfangen();
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (name.indexOf("_ga") !== 0) { return; }
      ["", "; domain=" + location.hostname, "; domain=." + location.hostname.replace(/^www\./, "")].forEach(function (d) {
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d;
      });
    });
  }

  document.addEventListener("sb-cookie", function (e) {
    if (e.detail && e.detail.wahl && e.detail.wahl.statistik) { laden(); } else { stoppen(); }
  });
})();
