/* Projekt-Konfiguration – erzeugt mit _vorlagen/cookie-hinweis/build.py.
   Nicht von Hand ändern, sondern neu bauen. */
window.SB_COOKIE = Object.assign({
  "modus": "zustimmung",
  "datenschutz": "/datenschutz",
  "impressum": "/impressum",
  "anrede": "du",
  "perspektive": "ich",
  "schluessel": "sb_cookie_miniaussie",
  "kurztext": "Ich nutze Cookies, um zu sehen, wie die Website genutzt wird, und um sie zu verbessern. Das passiert nur mit deiner Zustimmung.",
  "knopfNein": "Ablehnen",
  "knopfJa": "Akzeptieren",
  "kategorien": [
    {
      "id": "statistik",
      "titel": "Statistik",
      "text": "Google Analytics zählt anonymisiert, welche Seiten besucht werden. So sehe ich, welche Themen euch interessieren."
    }
  ],
  "farben": {
    "grund": "#1c1a17",
    "grundDunkel": "#c2602b",
    "aufGrund": "#ffffff",
    "link": "#9e4a1f",
    "text": "#1c1a17",
    "grau": "#6f6a63",
    "linie": "rgba(28,26,23,.12)",
    "flaeche": "#ffffff",
    "sanft": "#f6f2ec",
    "radius": "18px",
    "schrift": "\"Inter Tight\",system-ui,sans-serif"
  }
}, window.SB_COOKIE || {});

/*!
 * seeberger studio · Cookie-Hinweis & Einwilligung
 * Wiederverwendbares Modul für Kundenseiten. Läuft gekapselt im Shadow DOM,
 * übernimmt aber die Farben der Kundenseite (anders als das Feedback-Widget,
 * das bewusst im Studio-Design bleibt).
 *
 * Zwei Betriebsarten:
 *   modus: "hinweis"     – schlanker Einmal-Hinweis für Seiten OHNE Tracking.
 *   zusatz: "…"          – optionaler Satz im Hinweis, z. B. „Videos von YouTube laden erst nach Ihrer Zustimmung.“
 *                          Ein Knopf, kein Auswahldialog, kein Blockieren.
 *   modus: "zustimmung"  – vollwertige Einwilligung mit Kategorien, Ablehnen-
 *                          Knopf gleichwertig, Skript- und iframe-Sperre.
 *
 * Konfiguration VOR dem Laden setzen:
 *   window.SB_COOKIE = {
 *     modus: "zustimmung",
 *     version: 1,                     // hochzählen, wenn neu gefragt werden muss
 *     datenschutz: "datenschutz.html",
 *     impressum: "impressum.html",
 *     kategorien: [                   // "notwendig" ist immer dabei
 *       { id: "statistik", titel: "Statistik", text: "…" },
 *       { id: "marketing", titel: "Externe Inhalte", text: "…" }
 *     ],
 *     farben: { grund:"#752E6B", text:"#241F26", … }
 *   };
 *
 * Inhalte sperren, bis zugestimmt wurde:
 *   <script type="text/plain" data-sb-cookie="statistik" src="…"></script>
 *   <iframe data-sb-cookie="marketing" data-sb-cookie-src="…" title="…"></iframe>
 *
 * Schnittstelle für die Seite:
 *   sbCookie.erlaubt("statistik")   → true/false
 *   sbCookie.oeffnen()              → Einstellungen zeigen
 *   sbCookie.widerrufen()           → Auswahl löschen und neu fragen
 *   document.addEventListener("sb-cookie", function (e) { e.detail.wahl … })
 *   Jedes Element mit [data-sb-cookie-einstellungen] öffnet die Einstellungen.
 */
(function () {
  "use strict";
  if (window.sbCookie) { return; }

  /* ── Konfiguration ─────────────────────────────────────── */
  /* Der Speicherschlüssel bekommt das Verzeichnis der Seite mit. Sonst teilen
     sich mehrere Vorschauen auf derselben Domain eine Zustimmung, und die
     zweite Seite fragt nie. Auf einer eigenen Kundendomain ändert das nichts. */
  function eigenerSchluessel() {
    var pfad = location.host + location.pathname.replace(/[^/]*$/, "");
    var h = 5381;
    for (var i = 0; i < pfad.length; i++) { h = ((h << 5) + h + pfad.charCodeAt(i)) >>> 0; }
    return "sb_cookie_" + h.toString(36);
  }

  var C = Object.assign({
    modus: "zustimmung",
    version: 1,
    gueltigMonate: 0,             // Einwilligung nach so vielen Monaten neu abfragen (0 = nie)
    schluessel: eigenerSchluessel(),
    datenschutz: "datenschutz.html",
    impressum: "",
    marke: "",
    verzoegerung: 400,
    position: "links",            // "links" | "rechts" | "mitte"
    sprache: "de",                // "de" | "en" — Sprache der Seite
    anrede: "du",                 // "du" | "sie" — wie die Seite ihre Besucher anspricht
    perspektive: "wir",           // "wir" | "ich" — Einzelperson spricht von sich selbst
    kurztext: "",                 // eigener Satz für den ersten Hinweis (sonst Standardtext)
    knopfNein: "",                // Beschriftung im ersten Hinweis (leer = Standard der Sprache)
    knopfJa: "",
    kategorien: [],
    farben: {}
  }, window.SB_COOKIE || {});

  var F = Object.assign({
    grund: "#752E6B",             // Hauptfarbe (Knopf, Schalter)
    grundDunkel: "#5A2252",
    aufGrund: "#FFFFFF",          // Schrift auf gefüllten Knöpfen (dunkel bei hellen Hauptfarben)
    link: "",                     // Linkfarbe, leer = Hauptfarbe (bei hellen Hauptfarben dunkel wählen)
    text: "#241F26",
    grau: "#6E6672",
    linie: "#E6E1E8",
    flaeche: "#FFFFFF",
    sanft: "#F7F5F8",
    radius: "18px",
    knopfRadius: "999px",
    kastenRadius: "12px",
    /* Das Shadow DOM erbt die Seitenschrift nicht (":host{all:initial}"),
       deshalb hier ein echter Stapel statt "inherit". */
    schrift: "system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  }, C.farben || {});

  /* Anrede: Praxen, Salons und Handwerk siezen meist, dann passt ein
     duzender Hinweis nicht zur Seite. */
  var SIE = C.anrede === "sie";
  var EN = C.sprache === "en";
  var T = EN ? {
    auswahl: "your choice here", formular: "when you send the contact form",
    titelKurz: "Your cookie choice", zustimmen: "if you agree – you can change this at any time",
    entscheide: "Decide for yourself what may be loaded."
  } : SIE ? {
    auswahl: "Ihre Auswahl hier", formular: "wenn Sie das Kontaktformular abschicken",
    titelKurz: "Ihre Auswahl bei Cookies", zustimmen: "wenn Sie zustimmen – Sie können das jederzeit ändern",
    entscheide: "Entscheiden Sie selbst, was geladen werden darf."
  } : {
    auswahl: "deine Auswahl hier", formular: "wenn du das Kontaktformular abschickst",
    titelKurz: "Deine Auswahl bei Cookies", zustimmen: "wenn du zustimmst – du kannst das jederzeit ändern",
    entscheide: "Entscheide selbst, was geladen werden darf."
  };

  /* Feste Texte je Sprache */
  var W = EN ? {
    notwendig: "Necessary", notwendigText: "Keeps the site working – for example forms, security and " + T.auswahl + ". This is technically required, so it cannot be switched off.",
    datenschutz: "Privacy policy", impressum: "Imprint", hinweisLabel: "Cookie notice",
    nein: "Necessary only", ja: "Accept all", ansehen: "View settings", einstellungen: "Settings", speichern: "Save choice",
    extern: "external content", inhalt: "This content", laden: " is loaded from another provider.",
    uebertragen: "Data is transferred to this provider. More in the ", datenschutzKlein: "privacy policy",
    einmal: "Load content once", immer: " always allow"
  } : {
    notwendig: "Notwendig", notwendigText: "",
    datenschutz: "Datenschutzerklärung", impressum: "Impressum", hinweisLabel: "Cookie-Hinweis",
    nein: "Nur notwendige", ja: "Alle akzeptieren", ansehen: "Einstellungen ansehen", einstellungen: "Einstellungen", speichern: "Auswahl speichern",
    extern: "externe Inhalte", inhalt: "Dieser Inhalt", laden: " wird von einem anderen Anbieter geladen.",
    uebertragen: "Dabei werden Daten an diesen Anbieter übertragen. Mehr dazu in der ", datenschutzKlein: "Datenschutzerklärung",
    einmal: "Inhalt einmalig laden", immer: " immer erlauben"
  };
  C.knopfNein = C.knopfNein || W.nein;
  C.knopfJa = C.knopfJa || W.ja;

  var NOTWENDIG = {
    id: "notwendig",
    titel: W.notwendig,
    text: W.notwendigText || "Sorgt dafür, dass die Seite funktioniert – zum Beispiel Formulare, Sicherheit und " + T.auswahl + ". Ohne diese Daten geht es technisch nicht, deshalb sind sie nicht abwählbar.",
    pflicht: true
  };

  var KATEGORIEN = [NOTWENDIG].concat(
    (C.kategorien || []).filter(function (k) { return k && k.id && k.id !== "notwendig"; })
  );

  /* ── Gespeicherte Auswahl ──────────────────────────────── */
  var speicherGeht = true;
  var merker = null;              // Notlösung, falls localStorage gesperrt ist

  function lesen() {
    try {
      var roh = window.localStorage.getItem(C.schluessel);
      return roh ? JSON.parse(roh) : null;
    } catch (e) { speicherGeht = false; return merker; }
  }

  function schreiben(satz) {
    merker = satz;
    try { window.localStorage.setItem(C.schluessel, JSON.stringify(satz)); }
    catch (e) { speicherGeht = false; }
  }

  function entfernen() {
    merker = null;
    try { window.localStorage.removeItem(C.schluessel); } catch (e) {}
  }

  function aktuell(s) {
    if (!s || s.version !== C.version) { return false; }
    if (!C.gueltigMonate) { return true; }
    var grenze = new Date();
    grenze.setMonth(grenze.getMonth() - C.gueltigMonate);
    return new Date(s.zeit) > grenze;
  }

  var stand = lesen();
  var gueltig = aktuell(stand) && stand.wahl;
  var wahl = gueltig ? stand.wahl : {};
  wahl.notwendig = true;

  function erlaubt(id) { return id === "notwendig" || wahl[id] === true; }

  /* ── Gesperrte Inhalte freigeben ───────────────────────── */
  function skripteFreigeben() {
    var liste = document.querySelectorAll('script[type="text/plain"][data-sb-cookie]');
    [].forEach.call(liste, function (alt) {
      if (!erlaubt(alt.getAttribute("data-sb-cookie"))) { return; }
      var neu = document.createElement("script");
      [].forEach.call(alt.attributes, function (a) {
        if (a.name !== "type" && a.name !== "data-sb-cookie") { neu.setAttribute(a.name, a.value); }
      });
      neu.text = alt.text;
      alt.parentNode.replaceChild(neu, alt);
    });
  }

  function rahmenFreigeben() {
    var liste = document.querySelectorAll("[data-sb-cookie-src]");
    [].forEach.call(liste, function (el) {
      if (!erlaubt(el.getAttribute("data-sb-cookie"))) { return; }
      var platz = el.__sbPlatz;
      if (platz && platz.parentNode) { platz.parentNode.removeChild(platz); el.__sbPlatz = null; }
      el.src = el.getAttribute("data-sb-cookie-src");
      el.removeAttribute("data-sb-cookie-src");
      el.style.display = "";
    });
  }

  /* Platzhalter für gesperrte Einbettungen (YouTube, Karten …) */
  function platzhalterBauen() {
    var liste = document.querySelectorAll("[data-sb-cookie-src]");
    [].forEach.call(liste, function (el) {
      if (erlaubt(el.getAttribute("data-sb-cookie")) || el.__sbPlatz) { return; }
      var kat = el.getAttribute("data-sb-cookie");
      var name = (KATEGORIEN.filter(function (k) { return k.id === kat; })[0] || {}).titel || W.extern;
      var was = el.getAttribute("data-sb-cookie-name") || W.inhalt;

      var box = document.createElement("div");
      box.className = "sbck-platz";
      box.innerHTML =
        '<p class="sbck-platz__t">' + text(was) + W.laden + '</p>' +
        '<p class="sbck-platz__u">' + W.uebertragen +
        '<a href="' + attr(C.datenschutz) + '">' + W.datenschutzKlein + '</a>.</p>' +
        '<div class="sbck-platz__k">' +
        '<button type="button" class="sbck-platz__b">' + W.einmal + '</button>' +
        '<button type="button" class="sbck-platz__b sbck-platz__b--zweit">' + text(name) + W.immer + '</button>' +
        '</div>';

      var knoepfe = box.querySelectorAll(".sbck-platz__b");
      knoepfe[0].addEventListener("click", function () {
        box.parentNode.removeChild(box);
        el.__sbPlatz = null;
        el.src = el.getAttribute("data-sb-cookie-src");
        el.removeAttribute("data-sb-cookie-src");
        el.style.display = "";
      });
      knoepfe[1].addEventListener("click", function () {
        wahl[kat] = true;
        sichern();
      });

      el.style.display = "none";
      el.__sbPlatz = box;
      el.parentNode.insertBefore(box, el);
    });
  }

  function anwenden() {
    skripteFreigeben();
    rahmenFreigeben();
    platzhalterBauen();
    document.dispatchEvent(new CustomEvent("sb-cookie", { detail: { wahl: wahl } }));
  }

  /* ── Hilfsfunktionen ───────────────────────────────────── */
  function text(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function attr(s) { return text(s).replace(/"/g, "&quot;"); }

  /* ── Oberfläche ────────────────────────────────────────── */
  var wurzel = document.createElement("div");
  wurzel.setAttribute("data-sb-cookie-wurzel", "");
  var schatten = wurzel.attachShadow ? wurzel.attachShadow({ mode: "open" }) : null;
  var ziel = schatten || wurzel;      // uralte Browser: normales DOM
  var box, sichtbar = false, ansicht = "kurz", vorherFokus = null;

  var CSS =
    ':host{all:initial}' +
    '*{box-sizing:border-box;font-family:' + F.schrift + ';-webkit-font-smoothing:antialiased}' +
    '.h{position:fixed;inset:0;z-index:2147483000;display:flex;padding:16px;pointer-events:none}' +
    '.h[data-p="links"]{align-items:flex-end;justify-content:flex-start}' +
    '.h[data-p="rechts"]{align-items:flex-end;justify-content:flex-end}' +
    '.h[data-p="mitte"]{align-items:flex-end;justify-content:center}' +
    '.h.dlg{align-items:center;justify-content:center;background:rgba(36,31,38,.5);pointer-events:auto}' +
    '.k{pointer-events:auto;background:' + F.flaeche + ';color:' + F.text + ';border:1px solid ' + F.linie + ';' +
      'border-radius:' + F.radius + ';box-shadow:0 18px 60px rgba(36,31,38,.22);width:min(430px,100%);' +
      'max-height:calc(100vh - 32px);overflow:auto;padding:22px 22px 18px;' +
      'opacity:0;transform:translateY(14px);transition:opacity .28s,transform .28s;' +
      'margin-bottom:env(safe-area-inset-bottom)}' +
    '.k.da{opacity:1;transform:none}' +
    '.h.dlg .k{width:min(560px,100%)}' +
    'h2{margin:0 0 8px;font-size:17px;line-height:1.25;font-weight:800;color:' + F.text + '}' +
    'p{margin:0 0 12px;font-size:14px;line-height:1.55;color:' + F.grau + '}' +
    'a{color:' + (F.link || F.grund) + ';text-decoration:underline;text-underline-offset:2px}' +
    'a:focus-visible,button:focus-visible{outline:2px solid ' + F.grund + ';outline-offset:2px}' +
    '.kn{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}' +
    '.b{flex:1 1 150px;appearance:none;cursor:pointer;font-size:14.5px;font-weight:700;line-height:1;' +
      'padding:13px 16px;border-radius:' + F.knopfRadius + ';border:2px solid ' + F.linie + ';background:' + F.flaeche + ';color:' + F.text + ';' +
      'transition:background .15s,border-color .15s,color .15s;font-family:inherit}' +
    '.b:hover{border-color:' + F.grund + ';color:' + (F.link || F.grund) + '}' +
    '.b--ja{background:' + F.grund + ';border-color:' + F.grund + ';color:' + F.aufGrund + '}' +
    '.b--ja:hover{background:' + F.grundDunkel + ';border-color:' + F.grundDunkel + ';color:' + F.aufGrund + '}' +
    '.mehr{margin-top:11px;text-align:center}' +
    '.mehr button{appearance:none;background:none;border:0;padding:4px;cursor:pointer;font:inherit;font-size:13.5px;' +
      'color:' + F.grau + ';text-decoration:underline;text-underline-offset:2px;font-family:inherit}' +
    '.mehr button:hover{color:' + (F.link || F.grund) + '}' +
    '.rl{margin:14px 0 0;font-size:12.5px;color:' + F.grau + ';display:flex;gap:14px;flex-wrap:wrap}' +
    /* Kategorien */
    '.kat{border:1px solid ' + F.linie + ';border-radius:' + F.kastenRadius + ';padding:13px 15px;margin-bottom:9px;background:' + F.sanft + '}' +
    '.kat__k{display:flex;align-items:center;justify-content:space-between;gap:14px}' +
    '.kat__t{font-size:14.5px;font-weight:700;color:' + F.text + '}' +
    '.kat p{margin:7px 0 0;font-size:13px}' +
    /* Schalter */
    '.s{position:relative;flex:none;width:46px;height:27px}' +
    '.s input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer;width:100%;height:100%}' +
    '.s i{position:absolute;inset:0;border-radius:999px;background:#CFC8D2;transition:background .2s;pointer-events:none}' +
    '.s i::after{content:"";position:absolute;top:3px;left:3px;width:21px;height:21px;border-radius:50%;background:#fff;' +
      'transition:transform .2s;box-shadow:0 1px 3px rgba(0,0,0,.25)}' +
    '.s input:checked + i{background:' + F.grund + '}' +
    '.s input:checked + i::after{transform:translateX(19px)}' +
    '.s input:disabled + i{opacity:.45}' +
    '.s input:focus-visible + i{outline:2px solid ' + F.grund + ';outline-offset:2px}' +
    '@media (prefers-reduced-motion:reduce){.k,.s i,.s i::after{transition:none}}' +
    '@media (max-width:520px){.h{padding:10px}.k{padding:18px 17px 15px}.b{flex:1 1 100%}}';

  function bauen() {
    var s = document.createElement("style");
    s.textContent = CSS;
    ziel.appendChild(s);

    box = document.createElement("div");
    box.className = "h";
    box.setAttribute("data-p", C.position);
    ziel.appendChild(box);
  }

  function rechtsLinks() {
    var t = '<p class="rl"><a href="' + attr(C.datenschutz) + '">' + W.datenschutz + '</a>';
    if (C.impressum) { t += '<a href="' + attr(C.impressum) + '">' + W.impressum + '</a>'; }
    return t + "</p>";
  }

  function zeichnen() {
    var innen;

    if (C.modus === "hinweis") {
      innen =
        '<h2>Kurz zu Cookies</h2>' +
        '<p>Diese Website setzt <b>keine Cookies für Werbung oder Analyse</b> ein und bindet keine ' +
        'fremden Dienste ' + (C.zusatz ? 'ungefragt ' : '') + 'ein. Es werden nur die Daten verarbeitet, die für den Betrieb der Seite ' +
        'nötig sind' + (C.formular === false ? '.' : ' – etwa ' + T.formular + '.') + (C.zusatz ? ' ' + text(C.zusatz) : '') + '</p>' +
        '<div class="kn"><button type="button" class="b b--ja" data-tu="ok">Verstanden</button></div>' +
        rechtsLinks();

    } else if (ansicht === "kurz") {
      innen =
        '<h2>' + T.titelKurz + '</h2>' +
        '<p>' + (C.kurztext ? text(C.kurztext)
          : EN ? (C.perspektive === "ich" ? 'I use' : 'We use') + ' cookies and similar technologies. Necessary ones keep the site ' +
          'working. Everything else only ' + T.zustimmen + '.'
          : (C.perspektive === "ich" ? 'Ich verwende Cookies und ähnliche Techniken. Notwendige brauche ich'
          : 'Wir verwenden Cookies und ähnliche Techniken. Notwendige brauchen wir') + ', damit die Seite ' +
          'funktioniert. Alles andere nur, ' + T.zustimmen + '.') + '</p>' +
        '<div class="kn">' +
        '<button type="button" class="b" data-tu="nur">' + text(C.knopfNein) + '</button>' +
        '<button type="button" class="b b--ja" data-tu="alle">' + text(C.knopfJa) + '</button>' +
        '</div>' +
        '<p class="mehr"><button type="button" data-tu="mehr">' + W.ansehen + '</button></p>' +
        rechtsLinks();

    } else {
      var k = KATEGORIEN.map(function (kat) {
        var an = kat.pflicht || wahl[kat.id] === true;
        return '<div class="kat"><div class="kat__k"><span class="kat__t">' + text(kat.titel) + '</span>' +
          '<label class="s"><input type="checkbox" data-kat="' + attr(kat.id) + '"' +
          (an ? " checked" : "") + (kat.pflicht ? " disabled" : "") +
          ' aria-label="' + attr(kat.titel) + '"><i></i></label></div>' +
          '<p>' + text(kat.text) + '</p></div>';
      }).join("");

      innen =
        '<h2>' + W.einstellungen + '</h2>' +
        '<p>' + T.entscheide + '</p>' + k +
        '<div class="kn">' +
        '<button type="button" class="b" data-tu="nur">' + W.nein + '</button>' +
        '<button type="button" class="b b--ja" data-tu="speichern">' + W.speichern + '</button>' +
        '</div>' +
        '<p class="mehr"><button type="button" data-tu="alle">' + W.ja + '</button></p>' +
        rechtsLinks();
    }

    box.className = "h" + (ansicht === "lang" ? " dlg" : "");
    box.innerHTML =
      '<div class="k" role="dialog" aria-modal="' + (ansicht === "lang") + '" aria-label="' + W.hinweisLabel + '">' +
      innen + "</div>";

    var karte = box.querySelector(".k");
    requestAnimationFrame(function () { karte.classList.add("da"); });

    [].forEach.call(box.querySelectorAll("[data-tu]"), function (b) {
      b.addEventListener("click", function () { tun(b.getAttribute("data-tu")); });
    });
    [].forEach.call(box.querySelectorAll("[data-kat]"), function (i) {
      i.addEventListener("change", function () { wahl[i.getAttribute("data-kat")] = i.checked; });
    });

    var erste = box.querySelector("button, a");
    if (erste && ansicht === "lang") { erste.focus(); }
  }

  function tun(was) {
    if (was === "mehr") { ansicht = "lang"; zeichnen(); return; }
    if (was === "alle") { KATEGORIEN.forEach(function (k) { wahl[k.id] = true; }); }
    else if (was === "nur") { KATEGORIEN.forEach(function (k) { wahl[k.id] = !!k.pflicht; }); }
    sichern();
  }

  function sichern() {
    wahl.notwendig = true;
    schreiben({ version: C.version, zeit: new Date().toISOString(), wahl: wahl });
    zu();
    anwenden();
  }

  function auf(lang) {
    ansicht = lang ? "lang" : "kurz";
    if (!box) { bauen(); }
    vorherFokus = document.activeElement;
    sichtbar = true;
    zeichnen();
    document.addEventListener("keydown", taste, true);
  }

  function zu() {
    if (!box) { return; }
    var karte = box.querySelector(".k");
    if (karte) { karte.classList.remove("da"); }
    sichtbar = false;
    document.removeEventListener("keydown", taste, true);
    setTimeout(function () { if (!sichtbar) { box.innerHTML = ""; box.className = "h"; } }, 280);
    if (vorherFokus && vorherFokus.focus) { vorherFokus.focus(); }
  }

  /* Esc schließt nur den Einstellungs-Dialog und gilt NICHT als Zustimmung.
     Ist noch gar nichts gewählt, bleibt der Hinweis stehen. */
  function taste(e) {
    if (e.key !== "Escape" || ansicht !== "lang") { return; }
    if (!lesen()) { ansicht = "kurz"; zeichnen(); }
    else { zu(); }
    e.stopPropagation();
  }

  /* Fokus im Dialog halten */
  document.addEventListener("focusin", function (e) {
    if (!sichtbar || ansicht !== "lang" || wurzel.contains(e.target)) { return; }
    var erste = box && box.querySelector("button, a");
    if (erste) { erste.focus(); }
  });

  /* ── Start ─────────────────────────────────────────────── */
  function los() {
    document.body.appendChild(wurzel);
    bauen();
    anwenden();

    [].forEach.call(document.querySelectorAll("[data-sb-cookie-einstellungen]"), function (el) {
      el.addEventListener("click", function (e) { e.preventDefault(); auf(true); });
    });

    var gefragt = lesen();
    var nochFragen = !aktuell(gefragt);
    /* Per Doppelklick geöffnet (file://): Manche Browser geben dann jeder Datei
       einen eigenen Speicher, der Hinweis käme auf jeder Seite neu. Der reine
       Hinweis ist ohne Server ohnehin gegenstandslos – also weglassen. */
    if (location.protocol === "file:" && C.modus === "hinweis") { nochFragen = false; }
    if (nochFragen) { setTimeout(function () { auf(false); }, C.verzoegerung); }
  }

  window.sbCookie = {
    erlaubt: erlaubt,
    wahl: function () { return Object.assign({}, wahl); },
    oeffnen: function () { auf(true); },
    schliessen: zu,
    widerrufen: function () {
      entfernen();
      wahl = { notwendig: true };
      auf(false);
    },
    speicherGeht: function () { return speicherGeht; }
  };

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", los); }
  else { los(); }

  /* Platzhalter-Gestaltung liegt im normalen DOM, weil sie im Textfluss sitzt. */
  var gs = document.createElement("style");
  gs.textContent =
    ".sbck-platz{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;" +
    "min-height:220px;padding:26px 22px;border:1px dashed " + F.linie + ";border-radius:" + F.radius + ";background:" + F.sanft + "}" +
    ".sbck-platz__t{margin:0;font-size:15.5px;font-weight:700;color:" + F.text + "}" +
    ".sbck-platz__u{margin:0 0 6px;font-size:13.5px;line-height:1.5;color:" + F.grau + ";max-width:46ch}" +
    ".sbck-platz__k{display:flex;flex-wrap:wrap;gap:9px;justify-content:center}" +
    ".sbck-platz__b{appearance:none;cursor:pointer;font:inherit;font-size:14px;font-weight:700;line-height:1;padding:12px 18px;" +
    "border-radius:" + F.knopfRadius + ";border:2px solid " + F.grund + ";background:" + F.grund + ";color:" + F.aufGrund + "}" +
    ".sbck-platz__b--zweit{background:transparent;color:" + F.text + ";border-color:" + F.linie + "}" +
    ".sbck-platz__b--zweit:hover{border-color:" + F.grund + ";color:" + F.grund + "}";
  (document.head || document.documentElement).appendChild(gs);
})();
