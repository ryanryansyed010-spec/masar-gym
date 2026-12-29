/* ============================================================
   مسار جيم — الموقع
   بيانات الباقات والحصص والمدربين من جوجل شيت (أو data/fallback.js)،
   والاشتراكات بتروح لشيت خاص عن طريق Apps Script.
   ============================================================ */
(function () {
  var CFG = window.SITE_CONFIG || {};
  var LS_THEME = "masargym_theme";
  var LS_SUB = "masargym_last_sub";
  var $ = function (s) { return document.querySelector(s); };

  var state = { packages: [], classes: [], trainers: [], day: "الكل", busy: false };

  /* ---------- أدوات ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s == null ? "" : s).trim()
      .replace(/[إأآا]/g, "ا").replace(/[ىي]/g, "ي").replace(/ة/g, "ه")
      .replace(/[ًٌٍَُِّْ]/g, "").toLowerCase();
  }
  function money(n) {
    return (Math.round(Number(n) || 0)).toLocaleString("ar-EG") + " " + (CFG.currency || "ج.م");
  }
  function isYes(v) {
    var s = norm(v);
    if (s === "") { return true; }
    return ["لا", "no", "false", "0", "مقفول", "off"].indexOf(s) < 0;
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cell = "", q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else { q = false; }
        } else { cell += c; }
      } else if (c === '"') { q = true; }
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") { cell += c; }
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ""; }); });
  }

  function sheetUrl(raw) {
    var u = String(raw || "").trim();
    if (!u) { return ""; }
    var m = u.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9\-_]+)/);
    if (m && !/output=csv|tqx=|\/export\?/.test(u)) {
      var gid = (u.match(/[#&?]gid=(\d+)/) || [])[1];
      return "https://docs.google.com/spreadsheets/d/" + m[1] + "/gviz/tq?tqx=out:csv" + (gid ? "&gid=" + gid : "");
    }
    return u;
  }

  function loadTable(url) {
    var u = sheetUrl(url);
    if (!u) { return Promise.resolve(null); }
    return fetch(u, { cache: "no-store" })
      .then(function (r) { if (!r.ok) { throw new Error("csv"); } return r.text(); })
      .then(function (t) { return parseCSV(t); })
      .catch(function () { return null; });
  }

  // بيحوّل صفوف الشيت لأوبجكتات بأسماء الأعمدة
  function rowsToObjects(rows) {
    if (!rows || rows.length < 2) { return []; }
    var head = rows[0].map(norm);
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = String(r[i] == null ? "" : r[i]).trim(); });
      return o;
    });
  }

  /* ---------- تحميل البيانات ---------- */
  function localData() {
    return {
      packages: (window.SITE_PACKAGES || []).map(function (p) {
        return { name: p.name, months: Number(p.months) || 1, price: Number(p.price) || 0, desc: p.desc, perks: p.perks, popular: p.popular, active: p.active };
      }),
      classes: (window.SITE_CLASSES || []).map(function (c) {
        return { day: c.day, from: c.from, to: c.to, name: c.name, coach: c.coach, level: c.level, active: c.active };
      }),
      trainers: (window.SITE_TRAINERS || []).map(function (t) {
        return { name: t.name, role: t.role, bio: t.bio, icon: t.icon, active: t.active };
      })
    };
  }

  function pkgFromRow(o) {
    return {
      name: o["الاسم"] || o["الباقه"] || "",
      months: Number(String(o["المده"] || "1").replace(/[^\d]/g, "")) || 1,
      price: Number(String(o["السعر"] || "0").replace(/[^\d.]/g, "")) || 0,
      desc: o["الوصف"] || "",
      perks: o["المميزات"] || o["مميزات"] || "",
      popular: o["الاكثر طلبا"] || o["مميز"] || "لا",
      active: o["مفعل"] || "نعم"
    };
  }
  function clsFromRow(o) {
    return {
      day: o["اليوم"] || "", from: o["من"] || "", to: o["الي"] || o["إلى"] || "",
      name: o["الحصه"] || o["الحصة"] || "", coach: o["المدرب"] || "",
      level: o["المستوي"] || o["المستوى"] || "",
      branch: o["الفرع"] || "", audience: o["الفئه"] || o["الفئة"] || "",
      active: o["مفعل"] || "نعم"
    };
  }
  function coachFromRow(o) {
    return {
      name: o["الاسم"] || "", role: o["التخصص"] || "", bio: o["نبذه"] || o["نبذة"] || "",
      icon: o["رمز"] || "💪", active: o["مفعل"] || "نعم"
    };
  }

  function loadAll() {
    var s = CFG.sheets || {};
    return Promise.all([
      loadTable(s.settings),
      loadTable(s.packages),
      loadTable(s.classes),
      loadTable(s.trainers)
    ]).then(function (res) {
      var local = localData();

      // settings
      var st = res[0] ? rowsToObjects(res[0]) : [];
      var map = {};
      st.forEach(function (o) { map[norm(o["المفتاح"] || o["key"] || "")] = o["القيمه"] || o["value"] || ""; });
      if (map["site_name"]) { CFG.brand = map["site_name"]; }
      if (map["tagline"]) { CFG.tagline = map["tagline"]; }
      if (map["whatsapp_number"]) { CFG.whatsapp = String(map["whatsapp_number"]).replace(/\D/g, ""); CFG.phone = "+" + CFG.whatsapp; }
      if (map["address"]) { CFG.address = map["address"]; }
      if (map["hours"]) { CFG.hours = map["hours"]; }
      if (map["hero_title"]) { CFG.hero = CFG.hero || {}; CFG.hero.title = map["hero_title"]; }
      if (map["hero_sub"]) { CFG.hero = CFG.hero || {}; CFG.hero.text = map["hero_sub"]; }

      var pk = res[1] ? rowsToObjects(res[1]).map(pkgFromRow) : [];
      var cl = res[2] ? rowsToObjects(res[2]).map(clsFromRow) : [];
      var tr = res[3] ? rowsToObjects(res[3]).map(coachFromRow) : [];

      state.packages = (pk.length ? pk : local.packages).filter(function (p) { return p.name && isYes(p.active); });
      state.classes = (cl.length ? cl : local.classes).filter(function (c) { return c.name && isYes(c.active); });
      state.trainers = (tr.length ? tr : local.trainers).filter(function (t) { return t.name && isYes(t.active); });
    });
  }

  /* ---------- رسم ---------- */
  function paintConfig() {
    document.title = CFG.brand + " — " + (CFG.tagline || "صالة رياضية");
    $("#brandName").textContent = CFG.brand;
    $("#brandTag").textContent = CFG.tagline || "";
    $("#brandMark").textContent = String(CFG.brand || "م").trim().charAt(0);
    $("#ftrBrand").textContent = CFG.brand;
    $("#ftrLine").textContent = CFG.deliveryNote || "";

    var h = CFG.hero || {};
    if (h.eyebrow) { $("#heroEyebrow").textContent = h.eyebrow; }
    if (h.title) { $("#heroTitle").textContent = h.title; }
    if (h.text) { $("#heroText").textContent = h.text; }
    if (h.cta) { $("#heroCta").textContent = h.cta; }
    if (h.chip) { $("#heroChip").textContent = h.chip; }

    var icons = {
      clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.6V12l3 1.8"/></svg>',
      coach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6M20 9v6M7 7v10M17 7v10M7 12h10"/></svg>',
      chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12.2c0 3.9-3.8 7-8.5 7-1 0-2-.14-2.9-.4L4 20.5l1.3-3.4A6.7 6.7 0 0 1 3.5 12.2c0-3.9 3.8-7 8.5-7s8.5 3.1 8.5 7Z"/></svg>'
    };
    $("#features").innerHTML = (CFG.features || []).map(function (f) {
      return '<div class="feat">' + (icons[f.icon] || icons.clock) +
        '<strong>' + esc(f.title) + '</strong><span>' + esc(f.sub) + '</span></div>';
    }).join("");

    $("#areaLine").textContent = CFG.address ? ("المكان: " + CFG.address) : "";
    $("#hoursLine").textContent = CFG.hours ? ("المواعيد: " + CFG.hours) : "";
    $("#waLink").href = waLink("السلام عليكم، عندي سؤال عن باقات " + CFG.brand);
    $("#telLink").href = "tel:" + String(CFG.phone || "").replace(/\s/g, "");
    $("#waTop").href = "#join";
  }

  function renderPackages() {
    var box = $("#pkgGrid");
    $("#pkgCount").textContent = state.packages.length ? (state.packages.length + " باقات") : "";
    box.innerHTML = state.packages.map(function (p, i) {
      var pop = isYes(p.popular);
      var perks = String(p.perks || "").split(/[؛;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
      return '<article class="pkg' + (pop ? " pop" : "") + '">' +
        (pop ? '<span class="pkg-tag">الأكثر اختيارًا</span>' : "") +
        '<div class="pkg-top"><span class="pkg-name">' + esc(p.name) + '</span>' +
        '<span class="pkg-dur">' + esc(p.months) + ' شهر</span></div>' +
        '<div class="pkg-price">' + money(p.price) + '</div>' +
        (p.desc ? '<p class="pkg-desc">' + esc(p.desc) + '</p>' : "") +
        (perks.length ? '<ul class="pkg-perks">' + perks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>' : "") +
        '<button class="btn btn-dark" type="button" data-pick="' + i + '">اشترك في ' + esc(p.name) + '</button>' +
        '</article>';
    }).join("");
  }

  function dayList() {
    var days = [];
    state.classes.forEach(function (c) { if (c.day && days.indexOf(c.day) < 0) { days.push(c.day); } });
    return days;
  }

  function renderDays() {
    var days = dayList();
    var html = ['<button class="chip' + (state.day === "الكل" ? " on" : "") + '" data-day="الكل" role="tab">كل الأيام</button>'];
    days.forEach(function (d) {
      var n = state.classes.filter(function (c) { return c.day === d; }).length;
      html.push('<button class="chip' + (state.day === d ? " on" : "") + '" data-day="' + esc(d) + '" role="tab">' + esc(d) + ' <b>' + n + '</b></button>');
    });
    $("#dayChips").innerHTML = html.join("");
  }

  function renderSchedule() {
    var list = state.classes.filter(function (c) { return state.day === "الكل" || c.day === state.day; });
    $("#clsCount").textContent = list.length ? (list.length + " حصة") : "";
    if (!list.length) {
      $("#schedList").innerHTML = '<p class="empty">مفيش حصص في اليوم ده.</p>';
      return;
    }
    $("#schedList").innerHTML = list.map(function (c) {
      var aud = norm(c.audience);
      var badge = aud.indexOf("بنات") >= 0
        ? '<span class="sched-lvl girls">بنات</span>'
        : (aud.indexOf("شباب") >= 0 ? '<span class="sched-lvl boys">شباب</span>' : "");
      return '<div class="sched-row">' +
        '<div class="sched-time"><b>' + esc(c.from) + '</b><span>' + esc(c.to) + '</span></div>' +
        '<div class="sched-mid"><div class="sched-name">' + esc(c.name) + '</div>' +
        '<div class="sched-meta">' + esc(c.day) + ' · ' + esc(c.coach) + (c.branch ? ' · ' + esc(c.branch) : '') + '</div></div>' +
        badge +
        '</div>';
    }).join("");
  }

  function renderCoaches() {
    $("#coachCount").textContent = state.trainers.length ? (state.trainers.length + " مدربين") : "";
    $("#coachGrid").innerHTML = state.trainers.map(function (t) {
      return '<article class="coach"><div class="coach-ic">' + esc(t.icon || "💪") + '</div>' +
        '<div><div class="coach-name">' + esc(t.name) + '</div>' +
        '<div class="coach-role">' + esc(t.role) + '</div>' +
        '<p class="coach-bio">' + esc(t.bio) + '</p></div></article>';
    }).join("");
  }

  function fillSelects() {
    var p = $("#jPkg");
    p.innerHTML = state.packages.map(function (x, i) {
      return '<option value="' + i + '">' + esc(x.name) + ' — ' + money(x.price) + '</option>';
    }).join("");
    var popIdx = 0;
    state.packages.forEach(function (x, i) { if (isYes(x.popular)) { popIdx = i; } });
    p.value = String(popIdx);

    var br = $("#jBranch");
    if (br) {
      var list = CFG.branches || ["فرع الشباب", "فرع البنات"];
      br.innerHTML = list.map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '</option>'; }).join("");
    }

    var t = $("#jTrainer");
    t.innerHTML = '<option value="">مش مهم</option>' + state.trainers.map(function (x) {
      return '<option value="' + esc(x.name) + '">' + esc(x.name) + '</option>';
    }).join("");

    var iso = cairoToday();
    $("#jStart").value = iso;
    $("#jStart").min = iso;
  }

  function cairoToday() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function currentPkg() {
    var i = Number($("#jPkg").value || 0);
    return state.packages[i] || state.packages[0] || null;
  }

  function paintSummary() {
    var p = currentPkg();
    if (!p) { return; }
    $("#sumPkg").textContent = p.name;
    $("#sumDur").textContent = p.months + " شهر";
    $("#sumPrice").textContent = money(p.price);
  }

  /* ---------- واتساب + السكربت ---------- */
  function waLink(text) {
    var num = String(CFG.whatsapp || "").replace(/\D/g, "");
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(text);
  }
  function apiOn() { return !!(CFG.apiUrl && /^https?:\/\//.test(String(CFG.apiUrl))); }

  var seq = 0;
  function apiGet(params) {
    return new Promise(function (resolve) {
      if (!apiOn()) { resolve(null); return; }
      var cb = "gymCb" + (++seq) + "_" + Date.now();
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + "=" + encodeURIComponent(params[k] == null ? "" : params[k]);
      }).join("&");
      var s = document.createElement("script");
      var done = false;
      var t = setTimeout(function () { finish(null); }, 20000);
      function finish(d) {
        if (done) { return; }
        done = true; clearTimeout(t);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (s.parentNode) { s.parentNode.removeChild(s); }
        resolve(d || null);
      }
      window[cb] = function (d) { finish(d); };
      s.onerror = function () { finish(null); };
      s.src = CFG.apiUrl + (CFG.apiUrl.indexOf("?") >= 0 ? "&" : "?") + q + "&callback=" + cb;
      document.head.appendChild(s);
    });
  }

  function apiPost(payload) {
    if (!apiOn()) { return Promise.resolve(false); }
    try {
      return fetch(CFG.apiUrl, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).then(function () { return true; }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function newSubNo() {
    var n = 1000 + Math.floor(Math.random() * 9000);
    return (CFG.orderPrefix || "GYM-") + n;
  }

  function subMessage(f, p, no) {
    var lines = [];
    lines.push("اشتراك جديد في " + CFG.brand);
    lines.push("رقم الاشتراك: " + no);
    lines.push("————————");
    lines.push("الاسم: " + f.name);
    lines.push("الموبايل: " + f.phone);
    lines.push("الباقة: " + p.name + " (" + p.months + " شهر)");
    lines.push("السعر: " + money(p.price));
    lines.push("يبدأ من: " + f.start);
    if (f.branch) { lines.push("الفرع: " + f.branch); }
    if (f.trainer) { lines.push("مدرب مفضل: " + f.trainer); }
    if (f.note) { lines.push("ملاحظات: " + f.note); }
    return lines.join("\n");
  }

  function showErr(msg) {
    var e = $("#joinErr");
    if (!msg) { e.hidden = true; e.textContent = ""; return; }
    e.hidden = false;
    e.textContent = msg;
  }

  function readForm() {
    return {
      name: String($("#jName").value || "").trim(),
      phone: String($("#jPhone").value || "").trim(),
      start: String($("#jStart").value || "").trim(),
      trainer: String($("#jTrainer").value || "").trim(),
      branch: String(($("#jBranch") || {}).value || "").trim(),
      note: String($("#jNote").value || "").trim()
    };
  }

  function checkForm(f) {
    if (f.name.length < 3) { return "اكتب اسمك (٣ حروف على الأقل)."; }
    if (String(f.phone).replace(/\D/g, "").length < 10) { return "اكتب رقم موبايل صح."; }
    if (!f.start) { return "اختار تاريخ البداية."; }
    return "";
  }

  function submit() {
    if (state.busy) { return; }
    var f = readForm();
    var err = checkForm(f);
    if (err) { showErr(err); return; }
    showErr("");
    var p = currentPkg();
    if (!p) { showErr("مفيش باقات متاحة دلوقتي."); return; }

    state.busy = true;
    $("#joinBtn").disabled = true;

    var no = newSubNo();
    var link = waLink(subMessage(f, p, no));
    var win = null;
    try { win = window.open(link, "_blank"); } catch (e) { win = null; }
    var payload = {
      action: "subscribe", no: no, name: f.name, phone: f.phone, pkg: p.name,
      months: p.months, price: p.price, start: f.start, trainer: f.trainer, branch: f.branch, note: f.note
    };

    apiPost(payload).then(function () {
      try { localStorage.setItem(LS_SUB, JSON.stringify({ no: no, phone: f.phone })); } catch (e) {}
      $("#subNo").hidden = false;
      $("#subNo").innerHTML = "رقم اشتراكك المؤقت: <b>" + esc(no) + "</b> — " +
        '<a href="' + esc(link) + '" target="_blank" rel="noopener">لو واتساب مفتحش، دوس هنا</a>';
      if (!win) { try { window.open(link, "_blank"); } catch (e) {} }
      toast("بعتنا اشتراكك على واتساب — " + no);
      initTrack();
      state.busy = false;
      $("#joinBtn").disabled = false;
    });
  }

  /* ---------- تتبع الاشتراك ---------- */
  var STEPS = ["اتسجل", "اتأكد", "مدفوع", "نشط"];

  function stepOf(s) {
    var t = norm(s);
    if (t.indexOf("ملغ") >= 0 || t.indexOf("cancel") >= 0) { return -1; }
    if (t.indexOf("نشط") >= 0 || t.indexOf("active") >= 0) { return 4; }
    if (t.indexOf("مدفوع") >= 0 || t.indexOf("paid") >= 0) { return 3; }
    if (t.indexOf("تاكد") >= 0 || t.indexOf("confirm") >= 0) { return 2; }
    return 1;
  }

  function trackCard(o) {
    var step = stepOf(o.status);
    var h = '<div class="track-card"><div class="track-top"><span class="track-no">' + esc(o.no) + '</span>' +
      '<span class="track-state' + (step < 0 ? " cancel" : "") + '">' + esc(o.status || "جديد") + '</span></div>';
    if (step < 0) {
      h += '<p class="track-cancel">الاشتراك ده ملغي. لو مش متأكد كلمنا على واتساب.</p>';
    } else {
      h += '<ol class="track-steps">';
      STEPS.forEach(function (name, i) {
        var cls = (i + 1 < step ? "done" : "") + (i + 1 === step ? " now" : "");
        h += '<li class="' + cls.trim() + '"><span class="dot"></span><span class="lbl">' + name + '</span></li>';
      });
      h += '</ol>';
    }
    var meta = [];
    if (o.date) { meta.push("تاريخ التسجيل: " + o.date); }
    if (o.pkg) { meta.push("الباقة: " + o.pkg); }
    if (o.start) { meta.push("يبدأ من: " + o.start); }
    if (o.price) { meta.push("السعر: " + money(o.price)); }
    if (meta.length) { h += '<p class="track-meta">' + esc(meta.join(" — ")) + '</p>'; }
    h += '<a class="btn btn-ghost small" target="_blank" rel="noopener" href="' +
      waLink("أهلاً، بستفسر عن اشتراك " + o.no) + '">كلمنا على واتساب</a></div>';
    return h;
  }

  function doTrack() {
    var no = String($("#tNo").value || "").trim();
    var phone = String($("#tPhone").value || "").trim();
    var out = $("#tOut");
    out.hidden = false;
    if (!no || String(phone).replace(/\D/g, "").length < 8) {
      out.innerHTML = '<p class="track-err">اكتب رقم الاشتراك ورقم الموبايل.</p>';
      return;
    }
    out.innerHTML = '<p class="track-load">بندوّر على اشتراكك…</p>';
    apiGet({ action: "status", no: no, phone: phone }).then(function (res) {
      if (!res) { out.innerHTML = '<p class="track-err">الخدمة مش راضية ترد دلوقتي. جرّب تاني أو كلمنا على واتساب.</p>'; return; }
      if (!res.ok) {
        out.innerHTML = '<p class="track-err">' + (res.error === "phone"
          ? "الرقم مش مطابق للاشتراك. جرّب الرقم اللي سجلت بيه."
          : "مفيش اشتراك بالرقم ده.") + '</p>';
        return;
      }
      out.innerHTML = trackCard(res.sub || {});
    });
  }

  function initTrack() {
    var sec = $("#track");
    if (!sec) { return; }
    sec.hidden = !apiOn();
    if (!apiOn()) { return; }
    var last = null;
    try { last = JSON.parse(localStorage.getItem(LS_SUB) || "null"); } catch (e) {}
    if (last) {
      if ($("#tNo") && !$("#tNo").value) { $("#tNo").value = last.no || ""; }
      if ($("#tPhone") && !$("#tPhone").value) { $("#tPhone").value = last.phone || ""; }
    }
    if (!sec.dataset.wired) {
      sec.dataset.wired = "1";
      $("#tBtn").addEventListener("click", doTrack);
      ["#tNo", "#tPhone"].forEach(function (s) {
        $(s).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); doTrack(); } });
      });
    }
  }

  /* ---------- ثيم + توست ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = $("#themeBtn");
    if (btn) { btn.setAttribute("aria-pressed", t === "dark" ? "true" : "false"); }
    var tc = document.getElementById("themeColor");
    if (tc) { tc.setAttribute("content", t === "dark" ? "#171310" : "#fbf7f1"); }
  }
  function themeNow() {
    var t = "";
    try { t = localStorage.getItem(LS_THEME) || ""; } catch (e) {}
    if (t === "dark" || t === "light") { return t; }
    return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  }

  var toastT = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) { return; }
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove("on"); }, 3200);
  }

  /* ---------- تشغيل ---------- */
  function wire() {
    $("#themeBtn").addEventListener("click", function () {
      var next = themeNow() === "dark" ? "light" : "dark";
      try { localStorage.setItem(LS_THEME, next); } catch (e) {}
      applyTheme(next);
    });

    $("#pkgGrid").addEventListener("click", function (e) {
      var b = e.target.closest("[data-pick]");
      if (!b) { return; }
      $("#jPkg").value = b.getAttribute("data-pick");
      paintSummary();
      document.getElementById("join").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("#dayChips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-day]");
      if (!b) { return; }
      state.day = b.getAttribute("data-day");
      renderDays();
      renderSchedule();
    });

    $("#jPkg").addEventListener("change", paintSummary);
    $("#joinBtn").addEventListener("click", submit);
  }

  function init() {
    applyTheme(themeNow());
    paintConfig();
    wire();
    initTrack();
    loadAll().then(function () {
      paintConfig();
      renderPackages();
      renderDays();
      renderSchedule();
      renderCoaches();
      fillSelects();
      paintSummary();
    });
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", init); }
  else { init(); }
})();
