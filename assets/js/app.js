/* Vothera Land Trust — site scripts */
(function () {
  "use strict";

  var CFG = window.SITE_CONFIG || {};
  var page = document.body.getAttribute("data-page");

  /* ---------- helpers ---------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) {
    return "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  function acres(n) {
    var v = Number(n);
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + (v === 1 ? " acre" : " acres");
  }
  var STATUS = { available: "Available", pending: "Pending", sold: "Sold" };

  var parcelsPromise = null;
  function loadParcels() {
    if (!parcelsPromise) {
      parcelsPromise = fetch(CFG.dataUrl || "data/parcels.json", { cache: "no-cache" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    }
    return parcelsPromise;
  }
  function loadError(el) {
    el.innerHTML = '<div class="empty">Could not load listings. Please refresh the page or contact us.</div>';
  }

  function cardHTML(p) {
    var img = (p.images && p.images[0]) || "assets/img/parcels/prairie-1.svg";
    var st = p.status || "available";
    return (
      '<a class="card' + (st === "sold" ? " card--sold" : "") + '" href="parcel.html?id=' + encodeURIComponent(p.id) + '">' +
        '<div class="card-media">' +
          '<img src="' + esc(img) + '" alt="' + esc(p.title) + '" loading="lazy" width="600" height="400">' +
          '<span class="badge badge--' + esc(st) + '">' + esc(STATUS[st] || st) + "</span>" +
          (p.demo ? '<span class="badge badge--demo">Demo</span>' : "") +
        "</div>" +
        '<div class="card-body">' +
          '<span class="card-loc">' + esc(p.county) + ", " + esc(p.state) + (p.use ? " · " + esc(p.use) : "") + "</span>" +
          '<h3 class="card-title">' + esc(p.title) + "</h3>" +
          '<div class="card-meta"><span class="price">' + money(p.price) + '</span><span class="acres">' + acres(p.acres) + "</span></div>" +
        "</div>" +
      "</a>"
    );
  }

  function fillStates(select, parcels) {
    var states = Array.from(new Set(parcels.map(function (p) { return p.state; }))).sort();
    states.forEach(function (s) {
      var o = document.createElement("option");
      o.value = s; o.textContent = s;
      select.appendChild(o);
    });
  }

  function makeMap(el, lat, lng, zoom) {
    if (!window.L || !el) return null;
    var map = L.map(el, { scrollWheelZoom: false }).setView([lat, lng], zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    return map;
  }

  /* ---------- shared: nav, contacts, year, forms ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll("[data-config]").forEach(function (el) {
    var key = el.getAttribute("data-config");
    var val = CFG[key];
    if (!val) return;
    el.textContent = val;
    if (key === "phone" && el.tagName === "A") el.href = "tel:" + val.replace(/[^\d+]/g, "");
    if (key === "email" && el.tagName === "A") el.href = "mailto:" + val;
  });
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  document.querySelectorAll("form.js-inquiry").forEach(bindForm);

  /* ---------- home ---------- */
  if (page === "home") {
    var featuredEl = document.getElementById("featured");
    var heroState = document.getElementById("hero-state");
    loadParcels().then(function (all) {
      if (heroState) fillStates(heroState, all);
      var list = all.filter(function (p) { return p.featured && p.status !== "sold"; });
      if (!list.length) list = all.filter(function (p) { return p.status !== "sold"; });
      featuredEl.innerHTML = list.slice(0, 3).map(cardHTML).join("") || '<div class="empty">New listings coming soon.</div>';
      var count = document.getElementById("stat-count");
      if (count) count.textContent = all.filter(function (p) { return p.status !== "sold"; }).length;
      var states = document.getElementById("stat-states");
      if (states) states.textContent = new Set(all.map(function (p) { return p.state; })).size;
    }).catch(function () { loadError(featuredEl); });
  }

  /* ---------- catalog ---------- */
  if (page === "catalog") {
    var form = document.getElementById("filters");
    var out = document.getElementById("results");
    var countEl = document.getElementById("result-count");
    var sortEl = document.getElementById("sort");
    var mapEl = document.getElementById("overview-map");
    var map = null, markers = null;

    loadParcels().then(function (all) {
      fillStates(form.elements.state, all);

      // initial values from URL (?state=&minPrice=&maxPrice=&minAcres=&maxAcres=&q=)
      var params = new URLSearchParams(location.search);
      ["state", "use", "minPrice", "maxPrice", "minAcres", "maxAcres", "q", "status"].forEach(function (k) {
        if (params.has(k) && form.elements[k]) form.elements[k].value = params.get(k);
      });
      // ?size=0-1 / 2.5- (from the home page search)
      if (params.has("size")) {
        var sz = params.get("size").split("-");
        form.elements.minAcres.value = sz[0] && sz[0] !== "0" ? sz[0] : "";
        form.elements.maxAcres.value = sz[1] || "";
      }
      if (params.has("sort")) sortEl.value = params.get("sort");

      if (mapEl && window.L) {
        map = makeMap(mapEl, 39.5, -98.35, 4);
        markers = L.layerGroup().addTo(map);
      }

      function num(name) {
        var v = form.elements[name].value;
        return v === "" ? null : Number(v);
      }

      function render() {
        var f = {
          state: form.elements.state.value,
          use: form.elements.use.value,
          q: form.elements.q.value.trim().toLowerCase(),
          status: form.elements.status.value,
          minPrice: num("minPrice"), maxPrice: num("maxPrice"),
          minAcres: num("minAcres"), maxAcres: num("maxAcres")
        };
        var list = all.filter(function (p) {
          if (f.state && p.state !== f.state) return false;
          if (f.use && p.use !== f.use) return false;
          if (f.status === "sold" && p.status !== "sold") return false;
          if (f.status === "" && p.status === "sold") return false;
          if (f.minPrice != null && p.price < f.minPrice) return false;
          if (f.maxPrice != null && p.price > f.maxPrice) return false;
          if (f.minAcres != null && p.acres < f.minAcres) return false;
          if (f.maxAcres != null && p.acres > f.maxAcres) return false;
          if (f.q) {
            var hay = [p.id, p.title, p.state, p.county, p.description].join(" ").toLowerCase();
            if (hay.indexOf(f.q) === -1) return false;
          }
          return true;
        });

        var s = sortEl.value;
        list.sort(function (a, b) {
          if (s === "price-asc") return a.price - b.price;
          if (s === "price-desc") return b.price - a.price;
          if (s === "acres-desc") return b.acres - a.acres;
          if (s === "ppa-asc") return a.price / a.acres - b.price / b.acres;
          return 0;
        });

        countEl.textContent = list.length + (list.length === 1 ? " property" : " properties");
        out.innerHTML = list.length
          ? '<div class="cards">' + list.map(cardHTML).join("") + "</div>"
          : '<div class="empty">No properties match your filters. Try widening your search or <a href="contact.html">tell us what you are looking for</a>.</div>';

        if (markers) {
          markers.clearLayers();
          var bounds = [];
          list.forEach(function (p) {
            if (typeof p.lat !== "number" || typeof p.lng !== "number") return;
            bounds.push([p.lat, p.lng]);
            L.marker([p.lat, p.lng]).addTo(markers).bindPopup(
              "<strong>" + esc(p.title) + "</strong><br>" + money(p.price) + " · " + acres(p.acres) +
              '<br><a href="parcel.html?id=' + encodeURIComponent(p.id) + '">View details</a>'
            );
          });
          if (bounds.length === 1) map.setView(bounds[0], 8);
          else if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 8 });
        }

        // keep URL shareable
        var qp = new URLSearchParams();
        Array.from(form.elements).forEach(function (el) { if (el.name && el.value) qp.set(el.name, el.value); });
        if (sortEl.value !== "featured") qp.set("sort", sortEl.value);
        history.replaceState(null, "", location.pathname + (qp.toString() ? "?" + qp : ""));
      }

      form.addEventListener("input", render);
      form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
      form.addEventListener("reset", function () { setTimeout(render, 0); });
      sortEl.addEventListener("change", render);
      render();
    }).catch(function () { loadError(out); });
  }

  /* ---------- parcel detail ---------- */
  if (page === "parcel") {
    var root = document.getElementById("parcel");
    var id = new URLSearchParams(location.search).get("id");

    loadParcels().then(function (all) {
      var p = all.filter(function (x) { return x.id === id; })[0];
      if (!p) {
        root.innerHTML = '<div class="container section"><div class="empty"><h2>Property not found</h2><p>This listing may have been sold or removed.</p><a class="btn" href="catalog.html">Browse all land</a></div></div>';
        return;
      }
      document.title = p.title + " | Vothera Land Trust";
      var meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", p.title + " — " + acres(p.acres) + " in " + p.county + ", " + p.state + " for " + money(p.price) + ".");

      var st = p.status || "available";
      var imgs = p.images && p.images.length ? p.images : ["assets/img/parcels/prairie-1.svg"];
      var specs = [
        ["Parcel ID", p.id], ["Price", money(p.price)], ["Size", acres(p.acres)],
        ["Price per acre", money(p.price / p.acres)], ["State", p.state], ["County", p.county],
        ["APN", p.apn], ["Land use", p.use], ["Zoning", p.zoning], ["Road access", p.access],
        ["Utilities", p.utilities], ["Terrain", p.terrain], ["Status", STATUS[st] || st]
      ].filter(function (r) { return r[1] != null && r[1] !== ""; });

      root.innerHTML =
        '<div class="container">' +
          '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> / <a href="catalog.html">Land for Sale</a> / ' + esc(p.id) + "</nav>" +
          (p.demo ? '<div class="demo-note">This is a demo listing used as a placeholder. Real properties will be added soon.</div>' : "") +
          '<div class="parcel-head"><div><p class="eyebrow">' + esc(p.county) + ", " + esc(p.state) + " · " + esc(STATUS[st] || st) + "</p><h1>" + esc(p.title) + "</h1></div>" +
          '<div class="parcel-price">' + money(p.price) + "</div></div>" +
          '<div class="parcel-layout"><div>' +
            '<div class="gallery-main"><img id="gallery-main" src="' + esc(imgs[0]) + '" alt="' + esc(p.title) + '"></div>' +
            (imgs.length > 1 ? '<div class="gallery-thumbs">' + imgs.map(function (src, i) {
              return '<button type="button" class="' + (i === 0 ? "active" : "") + '" data-src="' + esc(src) + '" aria-label="Show photo ' + (i + 1) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>';
            }).join("") + "</div>" : "") +
            '<section class="panel"><h2>About this property</h2><p>' + esc(p.description) + "</p>" +
              (p.features && p.features.length ? '<ul class="tags">' + p.features.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
            "</section>" +
            '<section class="panel"><h2>Property details</h2><dl class="specs">' +
              specs.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") +
            "</dl></section>" +
            '<section class="panel"><h2>Location</h2><div id="parcel-map" class="parcel-map"></div>' +
              '<p class="coords">GPS: ' + esc(p.lat) + ", " + esc(p.lng) +
              ' · <a href="https://www.google.com/maps?q=' + encodeURIComponent(p.lat + "," + p.lng) + '" target="_blank" rel="noopener">Open in Google Maps</a></p>' +
            "</section>" +
          "</div>" +
          '<aside><div class="panel inquiry" id="inquiry">' +
            (st === "sold"
              ? '<h2>This property has been sold</h2><p>Looking for something similar? Tell us what you need and we will find matching land for you.</p>' +
                '<a class="btn btn--block" href="services.html#buy-form">Request a custom land search</a>' +
                '<p style="margin-top:12px"><a href="catalog.html">See land for sale</a></p>'
              : "<h2>Interested in this land?</h2><p>Send a request and our team will get back to you with details, documents and next steps.</p>" +
                document.getElementById("inquiry-template").innerHTML) +
          "</div></aside></div>" +
        "</div>";

      // re-bind the inquiry form that was just inserted
      var f = root.querySelector("form");
      if (f) {
        f.elements.parcel.value = p.id + " — " + p.title;
        f.elements._subject.value = "Inquiry: " + p.id + " (" + p.county + ", " + p.state + ")";
        bindForm(f);
      }

      root.querySelectorAll(".gallery-thumbs button").forEach(function (b) {
        b.addEventListener("click", function () {
          document.getElementById("gallery-main").src = b.getAttribute("data-src");
          root.querySelectorAll(".gallery-thumbs button").forEach(function (x) { x.classList.remove("active"); });
          b.classList.add("active");
        });
      });

      if (typeof p.lat === "number" && typeof p.lng === "number") {
        var m = makeMap(document.getElementById("parcel-map"), p.lat, p.lng, 12);
        if (m) L.marker([p.lat, p.lng]).addTo(m).bindPopup(esc(p.title)).openPopup();
      }
    }).catch(function () { loadError(root); });
  }

  /* ---------- services: "Request" buttons preselect the service ---------- */
  document.querySelectorAll("[data-service]").forEach(function (a) {
    a.addEventListener("click", function () {
      var target = document.querySelector(a.getAttribute("href"));
      var sel = target && target.querySelector('select[name="service"]');
      if (sel) sel.value = a.getAttribute("data-service");
    });
  });

  /* ---------- land value: sample forecast chart ---------- */
  if (page === "land-value") {
    var STATES = ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];
    document.querySelectorAll("select[data-states]").forEach(function (sel) {
      STATES.forEach(function (s) { var o = document.createElement("option"); o.value = s; o.textContent = s; sel.appendChild(o); });
    });
    var chartSel = document.getElementById("forecast-state");
    if (chartSel) {
      chartSel.value = "Texas";
      chartSel.addEventListener("change", function () { drawForecast(chartSel.value); });
      drawForecast(chartSel.value);
    }
  }

  // Deterministic SAMPLE series per state (not real market data).
  function sampleSeries(state) {
    var seed = 0;
    for (var i = 0; i < state.length; i++) seed = (seed * 31 + state.charCodeAt(i)) % 100000;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var base = 1500 + rnd() * 6000, drift = (rnd() - 0.4) * 0.05, pts = [];
    var year = new Date().getFullYear();
    for (var q = 0; q < 24; q++) {
      base = base * (1 + drift / 4 + (rnd() - 0.5) * 0.03);
      var y = year - 5 + Math.floor(q / 4);
      pts.push({ label: "Q" + (q % 4 + 1) + " " + y, value: Math.round(base), forecast: q >= 20 });
    }
    return pts;
  }

  function drawForecast(state) {
    var host = document.getElementById("forecast-chart");
    if (!host) return;
    var pts = sampleSeries(state);
    var W = 760, H = 320, m = { t: 20, r: 20, b: 36, l: 64 };
    var vals = pts.map(function (p) { return p.value; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var pad = (max - min) * 0.15 || 100; min = Math.max(0, min - pad); max = max + pad;
    var x = function (i) { return m.l + i * (W - m.l - m.r) / (pts.length - 1); };
    var y = function (v) { return m.t + (1 - (v - min) / (max - min)) * (H - m.t - m.b); };
    var grid = "", ticks = 4;
    for (var t = 0; t <= ticks; t++) {
      var v = min + (max - min) * t / ticks, yy = y(v);
      grid += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#e6e0d4" stroke-width="1"/>' +
              '<text x="' + (m.l - 10) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="12" fill="#5d655f">$' + Math.round(v).toLocaleString("en-US") + "</text>";
    }
    var xl = "";
    pts.forEach(function (p, i) { if (i % 4 === 0) xl += '<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" fill="#5d655f">' + p.label.split(" ")[1] + "</text>"; });
    var hist = pts.filter(function (p) { return !p.forecast; });
    var line = function (arr, off) { return arr.map(function (p, i) { return (i ? "L" : "M") + x(i + off).toFixed(1) + " " + y(p.value).toFixed(1); }).join(" "); };
    var fc = pts.slice(19);
    var fx = x(20);
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Sample price per acre trend for ' + esc(state) + '">' +
      '<rect x="' + fx + '" y="' + m.t + '" width="' + (W - m.r - fx) + '" height="' + (H - m.t - m.b) + '" fill="#f6f2ea"/>' +
      '<text x="' + (fx + 8) + '" y="' + (m.t + 16) + '" font-size="12" fill="#5d655f">Forecast</text>' +
      grid + xl +
      '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b) + '" stroke="#c9bfa8"/>' +
      '<path d="' + line(hist, 0) + '" fill="none" stroke="#b5653a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + line(fc, 19) + '" fill="none" stroke="#b5653a" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/>' +
      '<g class="fc-hover" style="display:none"><line class="fc-x" y1="' + m.t + '" y2="' + (H - m.b) + '" stroke="#5d655f" stroke-width="1"/>' +
      '<circle class="fc-dot" r="5" fill="#b5653a" stroke="#fff" stroke-width="2"/></g>' +
      '<rect class="fc-hit" x="' + m.l + '" y="' + m.t + '" width="' + (W - m.l - m.r) + '" height="' + (H - m.t - m.b) + '" fill="transparent"/>' +
      "</svg>" +
      '<div class="fc-tip" role="status" aria-live="polite"></div>' +
      '<div class="fc-watermark">Sample data</div>';
    host.innerHTML = svg;

    var first = pts[0].value, last = pts[19].value, end = pts[pts.length - 1].value;
    var chg = (end - last) / last * 100;
    var up = chg >= 0;
    document.getElementById("forecast-summary").innerHTML =
      '<div class="fc-stat"><span>Avg. price per acre (sample)</span><strong>$' + last.toLocaleString("en-US") + "</strong></div>" +
      '<div class="fc-stat"><span>5-year change (sample)</span><strong>' + ((last - first) / first * 100 >= 0 ? "+" : "") + ((last - first) / first * 100).toFixed(1) + "%</strong></div>" +
      '<div class="fc-stat"><span>12-month outlook (sample)</span><strong class="' + (up ? "trend-up" : "trend-down") + '">' + (up ? "▲ Growth " : "▼ Decline ") + (up ? "+" : "") + chg.toFixed(1) + "%</strong></div>";

    var svgEl = host.querySelector("svg"), hover = host.querySelector(".fc-hover"), tip = host.querySelector(".fc-tip");
    function move(ev) {
      var r = svgEl.getBoundingClientRect();
      var px = (ev.clientX - r.left) * W / r.width;
      var i = Math.max(0, Math.min(pts.length - 1, Math.round((px - m.l) / ((W - m.l - m.r) / (pts.length - 1)))));
      var p = pts[i];
      hover.style.display = "";
      hover.querySelector(".fc-x").setAttribute("x1", x(i)); hover.querySelector(".fc-x").setAttribute("x2", x(i));
      hover.querySelector(".fc-dot").setAttribute("cx", x(i)); hover.querySelector(".fc-dot").setAttribute("cy", y(p.value));
      tip.innerHTML = "<strong>" + p.label + (p.forecast ? " · forecast" : "") + "</strong><br>$" + p.value.toLocaleString("en-US") + " / acre";
      tip.style.display = "block";
      var left = x(i) / W * r.width;
      tip.style.left = Math.min(Math.max(left, 70), r.width - 70) + "px";
      tip.style.top = (y(p.value) / H * r.height - 12) + "px";
    }
    var hit = host.querySelector(".fc-hit");
    hit.addEventListener("mousemove", move);
    hit.addEventListener("touchstart", function (e) { move(e.touches[0]); }, { passive: true });
    hit.addEventListener("touchmove", function (e) { move(e.touches[0]); }, { passive: true });
    hit.addEventListener("mouseleave", function () { hover.style.display = "none"; tip.style.display = "none"; });
  }

  // used for forms inserted after page load
  function bindForm(form) {
    var status = form.querySelector(".form-status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.querySelector('[name="_gotcha"]').value) return;
      status.className = "form-status";
      if (!CFG.formspreeId || CFG.formspreeId === "YOUR_FORM_ID") {
        status.textContent = "The inquiry form is not connected yet. Please call or email us directly.";
        status.classList.add("err");
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      var oldText = btn.textContent;
      btn.disabled = true; btn.textContent = "Sending…";
      fetch("https://formspree.io/f/" + encodeURIComponent(CFG.formspreeId), {
        method: "POST", body: new FormData(form), headers: { Accept: "application/json" }
      }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        var keep = Array.from(form.querySelectorAll("input[type=hidden]")).map(function (i) { return [i, i.value]; });
        form.reset();
        keep.forEach(function (k) { k[0].value = k[1]; });
        status.textContent = "Thank you! We received your request and will contact you within one business day.";
        status.classList.add("ok");
      }).catch(function () {
        status.textContent = "Sorry, something went wrong. Please try again or contact us by phone or email.";
        status.classList.add("err");
      }).finally(function () { btn.disabled = false; btn.textContent = oldText; });
    });
  }
})();
