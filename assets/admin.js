/* ============================================================
   إدارة الصالة — بارا جيم
   بتتكلم مع Apps Script (apiUrl) بالكود: إحصائيات، اشتراكات،
   تغيير حالة، سجل، تصدير، وطباعة إيصال اشتراك.
   ============================================================ */
(function () {
  var CFG = window.SITE_CONFIG || {};
  var LS_CODE = "masargym_admin_code";
  var LS_UNLOCK = "masargym_admin_v1";

  var $ = function (s) { return document.querySelector(s); };
  var state = { code: "", subs: [], stats: null, timer: null, fetching: false };

  function money(n) { return (Math.round(Number(n) || 0)).toLocaleString("ar-EG") + " " + (CFG.currency || "ج.م"); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function apiOn() { return !!(CFG.apiUrl && /^https?:\/\//.test(String(CFG.apiUrl))); }

  var seq = 0;
  function api(params) {
    return new Promise(function (resolve) {
      if (!apiOn()) { resolve(null); return; }
      var cb = "gaCb" + (++seq) + "_" + Date.now();
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + "=" + encodeURIComponent(params[k] == null ? "" : params[k]);
      }).join("&");
      var s = document.createElement("script");
      var done = false;
      var t = setTimeout(function () { finish(null); }, 25000);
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

  function admin(sub, extra) {
    var p = { action: "admin", sub: sub, code: state.code };
    Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; });
    return api(p);
  }

  function unlock() {
    $("#gate").hidden = true;
    $("#panel").hidden = false;
    load();
    startAuto();
  }

  function tryGate() {
    var got = String($("#code").value || "").trim();
    if (!got) { $("#gateMsg").textContent = "اكتب كود الإدارة."; return; }
    $("#gateMsg").textContent = "بنتأكد من الكود…";
    state.code = got;
    admin("stats").then(function (res) {
      if (res && res.ok) {
        try { sessionStorage.setItem(LS_UNLOCK, "1"); sessionStorage.setItem(LS_CODE, got); } catch (e) {}
        $("#gateMsg").textContent = "";
        unlock();
        return;
      }
      $("#gateMsg").textContent = (res && res.error === "code") ? "الكود غلط، جرّب تاني."
        : (!apiOn() ? "مفيش خدمة اشتراكات متظبطة في data/config.js" : "الخدمة مش راضية ترد دلوقتي. جرّب تاني.");
      state.code = "";
    });
  }

  function clockNow() {
    try {
      return new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(new Date());
    } catch (e) {
      return new Date().toTimeString().slice(0, 5);
    }
  }

  function load(silent) {
    if (!state.code) { return; }
    if (state.fetching) { return; }
    state.fetching = true;
    if (!silent) { $("#countLine").textContent = "بنجيب الاشتراكات…"; }
    Promise.all([admin("stats"), admin("list")]).then(function (r) {
      state.fetching = false;
      state.stats = r[0] && r[0].ok ? r[0] : null;
      state.subs = (r[1] && r[1].ok && r[1].subs) ? r[1].subs : [];
      renderStats();
      renderSubs();
      var lu = $("#lastUpd");
      if (lu) { lu.textContent = state.stats ? ("آخر تحديث " + clockNow()) : ""; }
    });
  }

  /* تحديث أوتوماتيك: كل 30 ثانية، وبس لما التاب مفتوح ومفيش حاجة بتتعدل */
  var AUTO_MS = 30000;
  function busyUi() {
    if (document.hidden) { return true; }
    var a = document.activeElement;
    if (a && a.closest && a.closest("#tbl")) { return true; }
    var hb = $("#histBox");
    if (hb && !hb.hidden) { return true; }
    return false;
  }
  function autoTick() {
    if (busyUi()) { return; }
    load(true);
  }
  function startAuto() {
    if (state.timer) { return; }
    state.timer = setInterval(autoTick, AUTO_MS);
  }

  function renderStats() {
    var s = state.stats;
    if (!s) {
      $("#stats").innerHTML = '<p class="empty">مفيش أرقام — الخدمة مش بترد.</p>';
      $("#top").innerHTML = "";
      return;
    }
    $("#stats").innerHTML = [
      ["عدد الاشتراكات", s.count],
      ["إجمالي التحصيل", money(s.sales)],
      ["اشتراكات نشطة", s.active],
      ["آخر ٧ أيام", s.week]
    ].map(function (x) {
      return '<div class="stat"><b>' + esc(x[1]) + '</b><span>' + esc(x[0]) + '</span></div>';
    }).join("");

    $("#top").innerHTML = (s.top && s.top.length)
      ? s.top.map(function (t) {
          return '<div class="top-item"><span>' + esc(t[0]) + '</span><b>' + esc(t[1]) + ' اشتراك</b></div>';
        }).join("")
      : '<p class="empty">لسه مفيش اشتراكات.</p>';
  }

  var STATUSES = ["اتسجل", "اتأكد", "مدفوع", "نشط", "ملغي"];

  function renderSubs() {
    var list = state.subs;
    $("#countLine").textContent = list.length ? (list.length + " اشتراك") : "";
    if (!list.length) {
      $("#tbl").innerHTML = '<p class="empty">مفيش اشتراكات لسه.</p>';
      return;
    }
    var rows = list.map(function (o, i) {
      var opts = STATUSES.map(function (s) {
        return '<option value="' + s + '"' + (String(o.status || "") === s ? " selected" : "") + '>' + s + '</option>';
      }).join("");
      return '<tr>' +
        '<td><b dir="ltr">' + esc(o.no) + '</b><div class="mini">' + esc(o.date || "") + '</div></td>' +
        '<td>' + esc(o.name) + '<div class="mini" dir="ltr">' + esc(o.phone) + '</div></td>' +
        '<td>' + esc(o.pkg) + (o.branch ? '<div class="mini">' + esc(o.branch) + '</div>' : "") + '</td>' +
        '<td><b>' + money(o.price) + '</b><div class="mini">يبدأ: ' + esc(o.start || "—") + '</div></td>' +
        '<td><select class="st" data-i="' + i + '">' + opts + '</select></td>' +
        '<td class="acts">' +
          '<button class="btn btn-ghost small" type="button" data-hist="' + i + '">السجل</button> ' +
          '<button class="btn btn-ghost small" type="button" data-rcpt="' + i + '">إيصال</button>' +
        '</td></tr>';
    }).join("");

    $("#tbl").innerHTML = '<table><thead><tr>' +
      '<th>الاشتراك</th><th>المشترك</th><th>الباقة</th><th>السعر والبداية</th><th>الحالة</th><th>أدوات</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';

    Array.prototype.forEach.call(document.querySelectorAll("select.st"), function (sel) {
      sel.addEventListener("change", function () {
        var i = Number(sel.getAttribute("data-i"));
        var o = state.subs[i];
        if (!o) { return; }
        sel.disabled = true;
        admin("setStatus", { no: o.no, status: sel.value }).then(function (res) {
          sel.disabled = false;
          if (res && res.ok) { o.status = res.status; load(); }
          else { sel.value = o.status; alert("مش قدرنا نغيّر الحالة. جرّب تاني."); }
        });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-hist]"), function (b) {
      b.addEventListener("click", function () {
        var o = state.subs[Number(b.getAttribute("data-hist"))];
        if (o) { showHistory(o); }
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rcpt]"), function (b) {
      b.addEventListener("click", function () {
        var o = state.subs[Number(b.getAttribute("data-rcpt"))];
        if (o) { printReceipt(o); }
      });
    });
  }

  function showHistory(o) {
    var box = $("#histBox");
    box.hidden = false;
    box.innerHTML = '<p class="mini">بنجيب السجل…</p>';
    admin("history", { no: o.no }).then(function (res) {
      if (!res || !res.ok) { box.innerHTML = '<p class="empty">مش قدرنا نجيب السجل.</p>'; return; }
      var rows = res.rows || [];
      box.innerHTML = '<div class="hist-head"><b>سجل الاشتراك ' + esc(o.no) + '</b>' +
        '<button class="x" type="button" id="histClose" aria-label="قفل">&times;</button></div>' +
        (rows.length
          ? '<table class="hist-tbl"><thead><tr><th>التاريخ</th><th>الحالة</th><th>ملاحظات</th><th>بواسطة</th></tr></thead><tbody>' +
            rows.map(function (r) {
              return '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.status) + '</td><td>' + esc(r.note) + '</td><td>' + esc(r.by) + '</td></tr>';
            }).join("") + '</tbody></table>'
          : '<p class="empty">مفيش حركات مسجلة.</p>');
      $("#histClose").addEventListener("click", function () { box.hidden = true; });
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  function printReceipt(o) {
    var w = window.open("", "_blank");
    if (!w) { alert("المتصفح منع نافذة الطباعة. اسمح بالنوافذ المنبثقة وجرّب تاني."); return; }
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>إيصال ' + esc(o.no) + '</title><style>' +
      'body{font-family:Tahoma,Arial,sans-serif;padding:26px;color:#1b1712}' +
      'h1{font-size:22px;margin:0}.muted{color:#6b5f52;font-size:12px}' +
      '.head{display:flex;justify-content:space-between;border-bottom:2px solid #c0552b;padding-bottom:10px;margin-bottom:16px}' +
      'table{width:100%;border-collapse:collapse;font-size:13px}' +
      'th,td{border-bottom:1px solid #e6dccd;padding:9px;text-align:right}' +
      'th{width:130px;color:#6b5f52;font-weight:700}' +
      '.tot{margin-top:16px;border-top:2px solid #1b1712;padding-top:10px;display:flex;justify-content:space-between;font-size:16px;font-weight:bold}' +
      '.sign{margin-top:44px;display:flex;justify-content:space-between;font-size:12px;color:#6b5f52}' +
      '</style></head><body>' +
      '<div class="head"><div><h1>' + esc(CFG.brand || "BARAA GYM") + '</h1>' +
      '<div class="muted">' + esc(CFG.address || "") + '</div>' +
      '<div class="muted">' + esc(CFG.phone || "") + '</div></div>' +
      '<div class="muted">إيصال اشتراك<br><b dir="ltr">' + esc(o.no) + '</b><br>' + esc(o.date || "") + '</div></div>' +
      '<table><tbody>' +
      '<tr><th>الاسم</th><td>' + esc(o.name) + '</td></tr>' +
      '<tr><th>الموبايل</th><td dir="ltr">' + esc(o.phone) + '</td></tr>' +
      '<tr><th>الباقة</th><td>' + esc(o.pkg) + (o.months ? ' — ' + esc(o.months) + ' شهر' : '') + '</td></tr>' +
      '<tr><th>الفرع</th><td>' + esc(o.branch || "—") + '</td></tr>' +
      '<tr><th>يبدأ من</th><td>' + esc(o.start || "—") + '</td></tr>' +
      '<tr><th>الحالة</th><td>' + esc(o.status || "") + '</td></tr>' +
      (o.note ? '<tr><th>ملاحظات</th><td>' + esc(o.note) + '</td></tr>' : '') +
      '</tbody></table>' +
      '<div class="tot"><span>المدفوع</span><span>' + money(o.price) + '</span></div>' +
      '<div class="sign"><span>توقيع المشترك: ....................</span><span>توقيع الصالة: ....................</span></div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script>' +
      '</body></html>';
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  function exportCSV() {
    var btn = $("#csvBtn");
    btn.disabled = true;
    admin("export").then(function (res) {
      btn.disabled = false;
      if (!res || !res.ok || !res.csv) { alert("التصدير مش راضي يشتغل دلوقتي. جرّب تاني."); return; }
      var blob = new Blob(["\ufeff" + res.csv], { type: "text/csv;charset=utf-8;" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "baraa-gym-subs-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }

  $("#brandName").textContent = CFG.brand || "BARAA GYM";
  $("#brandMark").textContent = String(CFG.brand || "م").trim().charAt(0);
  document.title = "إدارة الصالة — " + (CFG.brand || "BARAA GYM");
  $("#gateBtn").addEventListener("click", tryGate);
  $("#code").addEventListener("keydown", function (e) { if (e.key === "Enter") { tryGate(); } });
  $("#csvBtn").addEventListener("click", exportCSV);
  $("#reloadBtn").addEventListener("click", function () { load(); });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && state.code) { load(true); }
  });

  var unlocked = false, saved = "";
  try { unlocked = sessionStorage.getItem(LS_UNLOCK) === "1"; saved = sessionStorage.getItem(LS_CODE) || ""; } catch (e) {}
  if (unlocked && saved) { state.code = saved; unlock(); }
})();
