(function () {
  var C = __REGLAGES__;
  var brut = window.fetch.bind(window);
  var en = function () { return (document.documentElement.lang || "fr").slice(0, 2); };
  var estDyn = function (p) { return C.d.some(function (x) { return p === x || p.indexOf(x + "/") === 0; }); };
  var lire = function () { try { return +sessionStorage.getItem("eveille") || 0; } catch (e) { return 0; } };
  var noter = function () { try { sessionStorage.setItem("eveille", String(Date.now())); } catch (e) {} };
  var eveille = function () { return Date.now() - lire() < 6e5; };
  // Le serveur dort : l'hébergeur répond 502, 503 ou 504 avant que l'application ait reçu quoi que ce soit.
  // On peut donc renvoyer la même demande sans risque de doublon.
  function tenace(u, o) {
    var fin = Date.now() + 9e4;
    return (function essai() {
      return brut(u, o).then(function (r) {
        if ((r.status === 502 || r.status === 503 || r.status === 504) && Date.now() < fin && !(o && o.signal && o.signal.aborted)) {
          return new Promise(function (ok) { setTimeout(ok, 2500); }).then(essai);
        }
        if (r.status < 500) noter();
        return r;
      });
    })();
  }
  var encours = null;
  function reveil() {
    if (eveille()) return Promise.resolve();
    if (!encours) encours = tenace("/api/reveil", { cache: "no-store" }).then(function () { encours = null; }, function () { encours = null; });
    return encours;
  }
  window.__reveil = reveil;
  window.__eveille = eveille;
  window.fetch = function (e, o) {
    var u;
    try { u = new URL(typeof e === "string" ? e : e.url || String(e), location.href); } catch (x) { return brut(e, o); }
    if (u.origin !== location.origin) return brut(e, o);
    var h = new Headers((o && o.headers) || (e && e.headers) || {});
    if (h.get("next-action")) { u.pathname = "/_serveur" + u.pathname; return tenace(u.href, o); }
    if (h.get("rsc")) {
      // Une page fixe n'a pas de version « données » : Next passe alors par une navigation normale.
      var refus = function () {
        var r = new Response("", { status: 404 });
        try { Object.defineProperty(r, "url", { value: u.href }); } catch (x) {}
        return r;
      };
      // Vraie navigation (pas un préchargement) vers une page du serveur : on attend qu'il soit réveillé.
      if (!h.get("next-router-prefetch") && estDyn(u.pathname) && !eveille()) return patienter().then(refus);
      return Promise.resolve(refus());
    }
    return estDyn(u.pathname) ? tenace(typeof e === "string" || e instanceof URL ? u.href : e, o) : brut(e, o);
  };
  // Le voile d'attente, à nos couleurs, plutôt que la page d'attente de l'hébergeur.
  var voile = null;
  function patienter() {
    var t = C.t[en()] || C.t.fr;
    var id = setTimeout(function () {
      if (voile) return;
      voile = document.createElement("div");
      voile.setAttribute("role", "status");
      voile.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:" + C.t.fond + ";color:" + C.t.encre + ";font:600 18px/1.4 system-ui,sans-serif;text-align:center;opacity:0;transition:opacity .25s";
      voile.innerHTML = '<div style="padding:24px"><div style="width:34px;height:34px;margin:0 auto 18px;border-radius:50%;border:3px solid currentColor;border-right-color:transparent;animation:fcd 1s linear infinite"></div><p style="margin:0"></p><p style="margin:6px 0 0;font-weight:400;font-size:15px;opacity:.7"></p></div><style>@keyframes fcd{to{transform:rotate(1turn)}}</style>';
      voile.querySelectorAll("p")[0].textContent = t[0];
      voile.querySelectorAll("p")[1].textContent = t[1];
      document.body.appendChild(voile);
      requestAnimationFrame(function () { if (voile) voile.style.opacity = "1"; });
    }, 250);
    return reveil().then(function () { clearTimeout(id); });
  }
  window.addEventListener("pageshow", function (p) { if (p.persisted && voile) { voile.remove(); voile = null; } });
  function lien(ev) {
    var a = ev.target && ev.target.closest && ev.target.closest("a[href]");
    if (!a || a.origin !== location.origin || !estDyn(a.pathname)) return null;
    return a;
  }
  ["pointerover", "touchstart", "focusin"].forEach(function (n) {
    document.addEventListener(n, function (ev) { if (lien(ev)) reveil(); }, { passive: true, capture: true });
  });
  // Un clic vers une page du serveur pendant qu'il se réveille : on patiente chez nous, avec nos mots.
  document.addEventListener("click", function (ev) {
    var a = lien(ev);
    if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || a.target === "_blank" || a.hasAttribute("download") || eveille()) return;
    ev.preventDefault();
    ev.stopPropagation();
    patienter().then(function () { location.href = a.href; });
  }, true);
  if (C.r.some(function (x) { return location.pathname.indexOf(x) === 0; })) reveil();
})();
