/* ESTRUTURA DIGITAL tracking.js — página de vendas + checkout
   Uso:
   <script src="https://app.SEUDOMINIO/tracking.js" data-project="PROJECT_ID" data-company="COMPANY_ID"></script>
*/
(function () {
  var current = document.currentScript;
  var API = (function () {
    try {
      if (current && current.src) return new URL(current.src).origin + "/api/v1";
    } catch (e) {}
    return "/api/v1";
  })();
  var q = [];
  var ready = false;
  var cfg = null;
  var siteOwnsPixel = current && current.getAttribute("data-meta-mode") === "external";
  var delegateScroll = current && current.getAttribute("data-scroll-pixel") === "script";
  var projectId = (current && current.getAttribute("data-project")) || "";
  var companyId = (current && current.getAttribute("data-company")) || "";

  function params() {
    var o = {};
    try {
      var s = window.location.search.substring(1).split("&");
      for (var i = 0; i < s.length; i++) {
        var kv = s[i].split("=");
        if (kv[0]) o[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
      }
    } catch (e) {}
    return o;
  }

  function key() {
    return "estruturadigital_tracking_" + (cfg && cfg.projectId ? cfg.projectId : projectId || "default");
  }

  function loadStore() {
    try {
      return JSON.parse(localStorage.getItem(key()) || "null") || null;
    } catch (e) {
      return null;
    }
  }

  function saveStore(d) {
    try {
      localStorage.setItem(key(), JSON.stringify(d));
    } catch (e) {}
  }

  function classify(p, referrer) {
    var utm = {
      source: p.utm_source || "",
      medium: p.utm_medium || "",
      campaign: p.utm_campaign || "",
      term: p.utm_term || "",
      content: p.utm_content || "",
    };
    var fbclid = p.fbclid || "";
    var gclid = p.gclid || "";
    var ttclid = p.ttclid || "";
    var ref = (referrer || "").toLowerCase();
    var channel = "direct";
    var source = "direct";
    var medium = "none";
    if (utm.source || fbclid || gclid || ttclid) {
      source = utm.source || (fbclid ? "facebook" : gclid ? "google" : ttclid ? "tiktok" : "ads");
      medium = utm.medium || (gclid ? "cpc" : "paid");
      channel = /cpc|ppc|paid|ads/.test(medium) || fbclid || gclid || ttclid ? "paid" : "organic";
    } else if (/instagram/.test(ref)) {
      channel = "social"; source = "instagram"; medium = "social";
    } else if (/facebook|fb\.com/.test(ref)) {
      channel = "social"; source = "facebook"; medium = "social";
    } else if (/tiktok/.test(ref)) {
      channel = "social"; source = "tiktok"; medium = "social";
    } else if (/google\.|bing\./.test(ref)) {
      channel = "organic"; source = "google"; medium = "organic";
    } else if (/youtube/.test(ref)) {
      channel = "social"; source = "youtube"; medium = "social";
    } else if (ref) {
      channel = "organic"; source = "referral"; medium = "referral";
    }
    return { channel: channel, source: source, medium: medium, campaign: utm.campaign, utm: utm, fbclid: fbclid, gclid: gclid, ttclid: ttclid, referrer: referrer || "" };
  }

  function uuid() {
    return "sky_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  }

  function loadLegacySky() {
    try {
      var cid = companyId || (cfg && cfg.companyId) || "";
      if (!cid) return null;
      return JSON.parse(localStorage.getItem("skyads_tracking_" + cid) || "null");
    } catch (e) {
      return null;
    }
  }

  function decorateUrl(raw) {
    var store = loadStore() || capture();
    var u = new URL(raw, location.origin);
    var lt = store.last_touch || {};
    var ft = store.first_touch || {};
    if (store.sky_click_id) u.searchParams.set("sky_click_id", store.sky_click_id);
    if (lt.utm_source) u.searchParams.set("utm_source", lt.utm_source);
    if (lt.utm_medium) u.searchParams.set("utm_medium", lt.utm_medium);
    if (lt.utm_campaign) u.searchParams.set("utm_campaign", lt.utm_campaign);
    if (lt.utm_term) u.searchParams.set("utm_term", lt.utm_term);
    if (lt.utm_content) u.searchParams.set("utm_content", lt.utm_content);
    if (lt.fbclid) u.searchParams.set("fbclid", lt.fbclid);
    if (lt.gclid) u.searchParams.set("gclid", lt.gclid);
    if (lt.ttclid) u.searchParams.set("ttclid", lt.ttclid);
    if (lt.estruturadigital_free_company) u.searchParams.set("estruturadigital_free_company", lt.estruturadigital_free_company);
    if (lt.estruturadigital_free_project) u.searchParams.set("estruturadigital_free_project", lt.estruturadigital_free_project);
    if (lt.estruturadigital_free_product) u.searchParams.set("estruturadigital_free_product", lt.estruturadigital_free_product);
    if (lt.estruturadigital_free_offer) u.searchParams.set("estruturadigital_free_offer", lt.estruturadigital_free_offer);
    if (lt.estruturadigital_free_funnel) u.searchParams.set("estruturadigital_free_funnel", lt.estruturadigital_free_funnel);
    if (ft.utm_source) u.searchParams.set("ft_source", ft.utm_source);
    if (ft.utm_campaign) u.searchParams.set("ft_campaign", ft.utm_campaign);
    if (ft.utm_term) u.searchParams.set("ft_term", ft.utm_term);
    if (ft.utm_content) u.searchParams.set("ft_content", ft.utm_content);
    return u.toString();
  }

  function capture() {
    var p = params();
    var touch = classify(p, document.referrer);
    var existing = loadStore() || loadLegacySky();
    var now = new Date().toISOString();
    var hasIn = touch.utm.source || touch.fbclid || touch.gclid || touch.ttclid || touch.channel !== "direct";
    var last = {
      utm_source: touch.utm.source || touch.source,
      utm_medium: touch.utm.medium || touch.medium,
      utm_campaign: touch.utm.campaign || p.utm_campaign || "",
      utm_term: touch.utm.term || p.utm_term || "",
      utm_content: touch.utm.content || p.utm_content || "",
      fbclid: touch.fbclid || p.fbclid || "",
      gclid: touch.gclid || p.gclid || "",
      ttclid: touch.ttclid || p.ttclid || "",
      estruturadigital_free_company: p.estruturadigital_free_company || "",
      estruturadigital_free_project: p.estruturadigital_free_project || "",
      estruturadigital_free_product: p.estruturadigital_free_product || "",
      estruturadigital_free_offer: p.estruturadigital_free_offer || "",
      estruturadigital_free_funnel: p.estruturadigital_free_funnel || "",
      channel: touch.channel,
      source: touch.source,
      medium: touch.medium,
      referrer: touch.referrer,
      timestamp: now,
    };
    var store = {
      projectId: (cfg && cfg.projectId) || projectId,
      companyId: (cfg && cfg.companyId) || companyId,
      sky_click_id: (existing && existing.sky_click_id) || p.sky_click_id || uuid(),
      first_touch: existing && existing.first_touch ? existing.first_touch : last,
      last_touch: hasIn || !existing ? last : existing.last_touch,
    };
    saveStore(store);
    return store;
  }

  function cookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  function eventOn(name) {
    if (!cfg || !cfg.events) return true;
    return cfg.events[name] !== false;
  }

  function pageContext() {
    var p = params();
    var m = (location.pathname || "").match(/\/checkout\/([^/?#]+)/);
    return {
      offerId: p.estruturadigital_free_offer || (m && m[1]) || "",
      productId: p.estruturadigital_free_product || "",
      title: document.title || "",
      path: location.pathname || "",
    };
  }

  function send(type, extra) {
    if (!eventOn(type)) return;
    var store = loadStore() || capture();
    var lt = store.last_touch || {};
    var ctx = pageContext();
    var hrefOffer = "";
    try {
      var href = (extra && (extra.href || extra.url)) || "";
      var hm = String(href).match(/\/checkout\/([^/?#]+)/);
      if (hm) hrefOffer = hm[1];
    } catch (e) {}
    var body = {
      type: type,
      projectId: store.projectId || projectId,
      companyId: store.companyId || companyId,
      productId: (extra && extra.productId) || ctx.productId || undefined,
      offerId: (extra && extra.offerId) || hrefOffer || ctx.offerId || undefined,
      utm: {
        source: lt.utm_source,
        medium: lt.utm_medium,
        campaign: lt.utm_campaign,
        term: lt.utm_term,
        content: lt.utm_content,
      },
      data: Object.assign({
        eventId: uuid(),
        source: "tracking.js",
        url: location.origin + location.pathname,
        path: ctx.path,
        title: ctx.title,
        referrer: document.referrer,
        offerId: ctx.offerId || undefined,
        productId: ctx.productId || undefined,
        fbclid: lt.fbclid,
        gclid: lt.gclid,
        ttclid: lt.ttclid,
        channel: lt.channel,
        sky_click_id: store.sky_click_id,
        step: extra && extra.step ? extra.step : type,
        fbp: cookie("_fbp"),
        fbc: cookie("_fbc") || (lt.fbclid && /^[-\w.]{1,512}$/.test(lt.fbclid) && lt.timestamp
          ? "fb.1." + Date.parse(lt.timestamp) + "." + lt.fbclid : undefined),
      }, extra || {}),
    };
    try {
      fetch(API + "/tracking/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        keepalive: true,
        mode: "cors",
      }).catch(function () {});
    } catch (e) {}
  }

  function pairedEvent(type, data) {
    if (!eventOn(type)) return;
    var eventId = uuid();
    var pixelId = cfg && cfg.pixels && cfg.pixels.fbPixelId;
    var dispatch = !siteOwnsPixel || (delegateScroll && type === "ViewContent" && !!pixelId);
    send(type, Object.assign({}, data, { eventId: eventId, metaDispatch: dispatch }));
    if (dispatch && pixelId && window.fbq) {
      window.fbq("trackSingle", pixelId, type, {}, { eventID: eventId });
    }
  }

  function loadPixels(px) {
    if (!px) return;
    if (px.fbPixelId && !siteOwnsPixel && !window.fbq) {
      !function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
        t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    }
    if (px.fbPixelId && !siteOwnsPixel && window.fbq) {
      if (px.enableLdu) window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
      window.fbq("init", px.fbPixelId);
    }
    if (px.gaId && !window.gtag) {
      var g = document.createElement("script"); g.async = true; g.src = "https://www.googletagmanager.com/gtag/js?id=" + px.gaId;
      document.head.appendChild(g);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", px.gaId);
    }
    if (px.clarityId && !window.clarity) {
      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, "clarity", "script", px.clarityId);
    }
    if (px.tiktokPixelId && !window.ttq) {
      !function (w, d, t) {
        w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
        ttq.methods = ["page", "track", "identify"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat([].slice.call(arguments, 0))); }; };
        for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
        ttq.load = function (e) {
          var o = d.createElement("script"); o.async = !0; o.src = "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + e + "&lib=" + t;
          var a = d.getElementsByTagName("script")[0]; a.parentNode.insertBefore(o, a);
        };
        ttq.load(px.tiktokPixelId); ttq.page();
      }(window, document, "ttq");
    }
  }

  function decorateLinks() {
    var store = loadStore();
    if (!store) return;
    var pay = (cfg && cfg.payDomain) || "";
    var as = document.getElementsByTagName("a");
    for (var i = 0; i < as.length; i++) {
      var a = as[i];
      var href = a.getAttribute("href") || "";
      if (!/checkout|pay\./i.test(href) && !(pay && href.indexOf(pay) !== -1)) continue;
      try {
        a.setAttribute("href", decorateUrl(href));
      } catch (e) {}
    }
  }

  function bindAuto() {
    var mid = false;
    var deep = false;
    window.addEventListener("scroll", function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      if (h <= 0) return;
      var pct = window.scrollY / h;
      if (!mid && pct >= 0.5) {
        mid = true;
        if (eventOn("ViewContent")) {
          pairedEvent("ViewContent", { percent: 50, step: "scroll_50" });
        }
      }
      if (!deep && pct >= 0.9) {
        deep = true;
        if (eventOn("ScrollComplete")) send("ScrollComplete", { percent: 90, step: "scroll_90" });
      }
    }, { passive: true });
    document.addEventListener("click", function (ev) {
      var el = ev.target;
      while (el && el.tagName !== "A" && el.tagName !== "BUTTON") el = el.parentNode;
      if (!el) return;
      var href = (el.getAttribute && el.getAttribute("href")) || "";
      var onclick = (el.getAttribute && el.getAttribute("onclick")) || "";
      if (/checkout|pay\./i.test(href) || /EstruturaDigitalFreeAds\.redirectToCheckout|estruturadigitalFree/.test(onclick) || (el.hasAttribute && el.hasAttribute("data-estruturadigital-cta"))) {
        if (/EstruturaDigitalFreeAds\.redirectToCheckout/.test(onclick)) return;
        send("ClickCTA", { href: href, step: "click_cta" });
        pairedEvent("InitiateCheckout", { href: href, step: "initiate_checkout" });
      }
    }, true);
    function bindVideos() {
      var vids = document.getElementsByTagName("video");
      for (var i = 0; i < vids.length; i++) {
        (function (v) {
          if (v.__estruturadigitalFree) return;
          v.__estruturadigitalFree = true;
          v.addEventListener("timeupdate", function () {
            if (v.__estruturadigitalFreeWatch) return;
            if (v.duration > 0 && v.currentTime / v.duration >= 0.5) {
              v.__estruturadigitalFreeWatch = true;
              send("VideoWatch", { percent: 50, step: "video_50" });
            }
          });
        })(vids[i]);
      }
    }
    bindVideos();
    setInterval(bindVideos, 4000);
  }

  function flush() {
    while (q.length) {
      var item = q.shift();
      if (item[0] === "init") continue;
      if (item[0] === "track") send(item[1], item[2]);
    }
  }

  function estruturadigitalFree() {
    var args = [].slice.call(arguments);
    if (args[0] === "init") {
      if (typeof args[1] === "string") projectId = args[1];
      else if (args[1] && typeof args[1] === "object") {
        projectId = args[1].projectId || projectId;
        companyId = args[1].companyId || companyId;
      }
      return;
    }
    if (!ready) { q.push(args); return; }
    if (args[0] === "track") send(args[1], args[2]);
  }

  window.estruturadigitalFree = window.estruturadigitalFree || estruturadigitalFree;
  if (window.estruturadigitalFree.q) {
    for (var i = 0; i < window.estruturadigitalFree.q.length; i++) estruturadigitalFree.apply(null, window.estruturadigitalFree.q[i]);
  }

  window.EstruturaDigitalFreeAds = window.EstruturaDigitalFreeAds || {};
  window.EstruturaDigitalFreeAds.redirectToCheckout = function (checkoutUrl) {
    send("ClickCTA", { href: checkoutUrl, step: "click_cta" });
    pairedEvent("InitiateCheckout", { href: checkoutUrl, step: "initiate_checkout" });
    window.location.href = decorateUrl(checkoutUrl);
  };
  window.EstruturaDigitalFreeAds.getTrackingData = function () {
    return loadStore() || capture();
  };

  var qs = "host=" + encodeURIComponent(location.hostname);
  if (projectId) qs += "&projectId=" + encodeURIComponent(projectId);
  if (companyId) qs += "&companyId=" + encodeURIComponent(companyId);

  fetch(API + "/public/tracking-config?" + qs, { mode: "cors" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (json) {
      cfg = json;
      if (json) {
        projectId = json.projectId || projectId;
        companyId = json.companyId || companyId;
        loadPixels(json.pixels);
      }
      capture();
      decorateLinks();
      bindAuto();
      pairedEvent("PageView", { landing: true });
      ready = true;
      flush();
      setInterval(decorateLinks, 2000);
    })
    .catch(function () {
      capture();
      bindAuto();
      pairedEvent("PageView", { landing: true });
      ready = true;
      flush();
    });
})();
