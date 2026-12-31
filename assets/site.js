/* ============================================================
   BARAA GYM — سكربت الموقع
   البيانات من data/config.js + data/fallback.js
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.SITE_CONFIG || {};
  var PKGS = (window.SITE_PACKAGES || []).filter(function (p) { return p.active !== "لا"; });
  var CLASSES = (window.SITE_CLASSES || []).filter(function (c) { return c.active !== "لا"; });
  var TRAINERS = (window.SITE_TRAINERS || []).filter(function (t) { return t.active !== "لا"; });
  var WA = String(CFG.whatsapp || "").replace(/\D/g, "");
  var CUR = CFG.currency || "ج.م";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function money(n) { return (Math.round(Number(n) || 0)).toLocaleString("en-US") + " " + CUR; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    if (!t) { return; }
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  /* ---------- إعدادات ---------- */
  function applyConfig() {
    var brand = CFG.brand || "BARAA GYM";
    if ($("#brandName")) { $("#brandName").textContent = brand; }
    if ($("#ftrBrand")) { $("#ftrBrand").textContent = brand; }
    if ($("#brandMark")) { $("#brandMark").textContent = brand.trim().charAt(0).toUpperCase(); }
    if ($("#ftrMark")) { $("#ftrMark").textContent = brand.trim().charAt(0).toUpperCase(); }
    if ($("#brandTag") && CFG.tagline) { $("#brandTag").textContent = CFG.tagline; }
    document.title = brand + " — صالة رياضية في " + ((CFG.area || "").split("—")[0] || "كفر منصور");
    if ($("#heroArea") && CFG.area) { $("#heroArea").textContent = CFG.area; }
    if ($("#heroLead") && CFG.hero && CFG.hero.text) { $("#heroLead").textContent = CFG.hero.text; }
    if ($("#cAddr") && CFG.address) { $("#cAddr").textContent = CFG.address; }
    if ($("#ftrAddr") && CFG.address) { $("#ftrAddr").textContent = CFG.address; }
    if ($("#cHours") && CFG.hours) { $("#cHours").textContent = CFG.hours; }
    if ($("#cPhone") && CFG.phone) { $("#cPhone").textContent = CFG.phone; }
    if ($("#year")) { $("#year").textContent = new Date().getFullYear(); }
    if ($("#factClasses")) { $("#factClasses").textContent = CLASSES.length; }
    if ($("#factCoaches")) { $("#factCoaches").textContent = TRAINERS.length; }

    var wa = "https://wa.me/" + WA + "?text=" + encodeURIComponent("السلام عليكم، عايز أعرف تفاصيل الاشتراك في " + brand);
    ["#waTop", "#waContact", "#waFoot"].forEach(function (sel) {
      var el = $(sel); if (el) { el.setAttribute("href", wa); }
    });
    ["#telContact", "#telFoot"].forEach(function (sel) {
      var el = $(sel); if (el) { el.setAttribute("href", "tel:+" + WA); }
    });
  }

  /* ---------- الباقات ---------- */
  function perksOf(p) {
    if (!p.perks) { return []; }
    return String(p.perks).split(/[؛;]/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function renderPkgs() {
    var grid = $("#pkgGrid");
    if (!grid) { return; }
    grid.innerHTML = PKGS.map(function (p, i) {
      var pop = String(p.popular || "").indexOf("نعم") === 0;
      var perks = perksOf(p);
      return '<article class="pkg' + (pop ? " pop" : "") + '">' +
        (pop ? '<span class="pkg-tag">الأكثر اختيارًا</span>' : "") +
        '<div class="pkg-top"><span class="pkg-name">' + esc(p.name) + '</span>' +
          '<span class="pkg-dur">' + esc(p.months) + ' شهر</span></div>' +
        '<div class="pkg-price"><b>' + money(p.price) + '</b></div>' +
        (p.desc ? '<p class="pkg-desc">' + esc(p.desc) + '</p>' : "") +
        (perks.length ? '<ul class="pkg-perks">' + perks.map(function (x) {
          return '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' + esc(x) + '</li>';
        }).join("") + '</ul>' : "") +
        '<button class="btn ' + (pop ? "btn-terra" : "btn-dark") + '" type="button" data-pkg="' + i + '">اختار الباقة</button>' +
        '<p class="pkg-note">' + (p.months > 1 ? "توفير " + money(Math.round((PKGS[0].price * p.months) - p.price)) + " عن الشهري" : "أول حصة تجريبية مجانًا") + '</p>' +
      '</article>';
    }).join("");

    grid.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pkg]");
      if (!b) { return; }
      var p = PKGS[Number(b.getAttribute("data-pkg"))];
      var sel = $("#bPkg");
      if (sel && p) { sel.value = p.name; }
      $("#join").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () { var n = $("#bName"); if (n) { n.focus({ preventScroll: true }); } }, 400);
    });
  }

  /* ---------- الحصص ---------- */
  var DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  var day = "الكل";

  function renderDays() {
    var box = $("#dayChips");
    if (!box) { return; }
    var used = DAYS.filter(function (d) { return CLASSES.some(function (c) { return c.day === d; }); });
    box.innerHTML = '<button class="day on" type="button" data-day="الكل">كل الأيام</button>' +
      used.map(function (d) { return '<button class="day" type="button" data-day="' + esc(d) + '">' + esc(d) + '</button>'; }).join("");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-day]");
      if (!b) { return; }
      day = b.getAttribute("data-day");
      $$(".day", box).forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-day") === day); });
      renderClasses();
    });
  }

  function renderClasses() {
    var list = $("#clsList");
    if (!list) { return; }
    var rows = CLASSES.filter(function (c) { return day === "الكل" || c.day === day; });
    if ($("#clsCount")) { $("#clsCount").textContent = rows.length + " حصة" + (day !== "الكل" ? " يوم " + day : " في الأسبوع"); }
    if (!rows.length) {
      list.innerHTML = '<p class="cls-empty">مفيش حصص في اليوم ده.</p>';
      return;
    }
    list.innerHTML = rows.map(function (c) {
      var aud = String(c.audience || c.level || "");
      var cls = aud.indexOf("بنات") >= 0 ? "women" : "men";
      return '<div class="cls">' +
        '<div class="cls-time">' + esc(c.from) + ' <span>' + esc(c.to) + '</span></div>' +
        '<div><div class="cls-name">' + esc(c.name) + '<span class="tag ' + cls + '">' + esc(aud) + '</span></div>' +
          '<div class="cls-meta">' + esc(c.day) + ' · ' + esc(c.coach) + (c.branch ? ' · ' + esc(c.branch) : '') + '</div></div>' +
      '</div>';
    }).join("");
  }

  /* ---------- المدربين ---------- */
  function renderCoaches() {
    var grid = $("#coachGrid");
    if (!grid) { return; }
    if ($("#coachCount")) { $("#coachCount").textContent = TRAINERS.length + " مدربين"; }
    grid.innerHTML = TRAINERS.map(function (t) {
      var img = (window.TRAINER_IMGS || {})[t.name] || window.TRAINER_FALLBACK || "";
      return '<article class="coach">' +
        '<figure><img src="' + esc(img) + '" alt="' + esc(t.name) + '" loading="lazy" width="700" height="800"></figure>' +
        '<div class="coach-b"><b>' + esc(t.name) + '</b><span>' + esc(t.role) + '</span><p>' + esc(t.bio) + '</p></div>' +
      '</article>';
    }).join("");
  }

  /* ---------- الحجز ---------- */
  function fillSelects() {
    var pkg = $("#bPkg");
    if (pkg) {
      pkg.innerHTML = PKGS.map(function (p) {
        return '<option value="' + esc(p.name) + '">' + esc(p.name) + ' — ' + money(p.price) + '</option>';
      }).join("");
    }
    var br = $("#bBranch");
    if (br) {
      var branches = CFG.branches || ["فرع الشباب", "فرع البنات"];
      br.innerHTML = branches.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join("");
    }
    var tr = $("#bTrainer");
    if (tr) {
      tr.innerHTML = '<option value="">مش مهم</option>' + TRAINERS.map(function (t) {
        return '<option value="' + esc(t.name) + '">' + esc(t.name) + ' — ' + esc(t.role) + '</option>';
      }).join("");
    }
    var st = $("#bStart");
    if (st) {
      var d = new Date(); d.setDate(d.getDate() + 1);
      st.value = d.toISOString().slice(0, 10);
      st.min = new Date().toISOString().slice(0, 10);
    }
  }

  function pkgByName(name) {
    for (var i = 0; i < PKGS.length; i++) { if (PKGS[i].name === name) { return PKGS[i]; } }
    return PKGS[0] || null;
  }

  function paintSum() {
    var p = pkgByName(($("#bPkg") || {}).value);
    if (!p) { return; }
    if ($("#sumPkg")) { $("#sumPkg").textContent = p.name; }
    if ($("#sumDur")) { $("#sumDur").textContent = p.months + " شهر"; }
    if ($("#sumPrice")) { $("#sumPrice").textContent = money(p.price); }
  }

  function orderNo() {
    var d = new Date();
    return (CFG.orderPrefix || "GYM-") + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(Math.floor(Math.random() * 9000) + 1000);
  }

  function submitBook(e) {
    e.preventDefault();
    var p = pkgByName($("#bPkg").value);
    var name = $("#bName").value.trim();
    var phone = $("#bPhone").value.replace(/\D/g, "");
    var start = $("#bStart").value;
    var branch = $("#bBranch").value;
    var trainer = $("#bTrainer").value;
    var err = $("#bookErr");
    function fail(m) { err.textContent = m; err.hidden = false; }
    err.hidden = true;

    if (!p) { return fail("اختار الباقة الأول."); }
    if (name.length < 3) { return fail("اكتب اسمك."); }
    if (!/^01[0125]\d{8}$/.test(phone)) { return fail("رقم الموبايل لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015."); }
    if (!start) { return fail("اختار تاريخ البداية."); }

    var no = orderNo();
    var msg = "حجز اشتراك جديد — " + (CFG.brand || "BARAA GYM") + "\n" +
      "رقم الحجز: " + no + "\n" +
      "----------------\n" +
      "الباقة: " + p.name + " (" + p.months + " شهر)\n" +
      "السعر: " + money(p.price) + "\n" +
      "يبدأ من: " + start + "\n" +
      "الفرع: " + branch + "\n" +
      (trainer ? "مدرب مفضل: " + trainer + "\n" : "") +
      "----------------\n" +
      "الاسم: " + name + "\n" +
      "الموبايل: " + phone + "\n" +
      "أول حصة تجريبية مجانًا";

    if (CFG.apiUrl && /^https?:\/\//.test(String(CFG.apiUrl))) {
      try {
        fetch(CFG.apiUrl, {
          method: "POST", mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "subscribe", no: no, name: name, phone: phone,
            pkg: p.name, months: p.months, price: p.price,
            start: start, trainer: trainer, branch: branch, note: "حصة تجريبية مجانية"
          })
        }).catch(function () {});
      } catch (e2) {}
    }

    window.open("https://wa.me/" + WA + "?text=" + encodeURIComponent(msg), "_blank");

    var card = $("#bookCard");
    card.innerHTML = '<div class="done-box">' +
      '<span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></span>' +
      '<h4>حجزك جاهز على واتساب</h4>' +
      '<p>فتحنا واتساب برسالة فيها باقتك وبياناتك. ابعتها وهنأكد الحجز ونحدد معاك ميعاد أول حصة.</p>' +
      '<span class="done-no">' + esc(no) + '</span>' +
      '<p style="margin-top:12px">لو حصلت مشكلة في واتساب، كلمنا على ' + esc(CFG.phone || "") + '.</p>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="againBtn" style="margin-top:14px">احجز تاني</button>' +
    '</div>';
    var again = $("#againBtn");
    if (again) { again.addEventListener("click", function () { window.location.hash = "#join"; window.location.reload(); }); }
  }

  /* ---------- تشغيل ---------- */
  applyConfig();
  renderPkgs();
  renderDays();
  renderClasses();
  renderCoaches();
  fillSelects();
  paintSum();

  var pkgSel = $("#bPkg");
  if (pkgSel) { pkgSel.addEventListener("change", paintSum); }
  var form = $("#bookForm");
  if (form) { form.addEventListener("submit", submitBook); }
})();
