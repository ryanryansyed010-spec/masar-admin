/* ============================================================
   مسار — لوحة الإدارة
   الجزء الرابع: البوابة، الراوتر، الأزرار، التشغيل
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR, UI = window.MASAR_UI, UI2 = window.MASAR_UI2, UI3 = window.MASAR_UI3;
  var CFG = M.CFG, S = M.S, $ = M.$, $$ = M.$$, esc = M.esc;

  var TOK_KEY = "masar_admin_token";
  var ROLE_KEY = "masar_admin_role";

  /* ---------- الشارات في التبويبات ---------- */
  function renderBadges() {
    var t = M.todayTasks().length;
    var el = $("#tabTasksN");
    el.textContent = t;
    el.hidden = !t;

    var d = M.clientsWithDebt().length;
    var el2 = $("#tabClientsN");
    el2.textContent = d;
    el2.hidden = !d;

    if (UI2 && UI2.renderBadges2) { UI2.renderBadges2(); }
  }

  function applyRole() {
    var role = S.role || "owner";
    var chip = $("#roleChip");
    chip.hidden = false;
    chip.textContent = role === "staff" ? (S.me || "موظف") : "مالك";
    chip.className = "chip " + (role === "staff" ? "warn" : "accent");
    $("#brandSub").textContent = role === "staff" ? "لوحة الموظف" : "لوحة الإدارة";
    $$("#tabs a").forEach(function (a) {
      a.hidden = !M.can("tab", a.getAttribute("data-tab"));
    });
    $("#homeMoney").hidden = !M.can("money");
    $("#clientsSub").textContent = M.can("money")
      ? "كل عميل وحالته والباقي عليه وآخر مرة اتكلمت معاه. آخر تواصل بيبقى أحمر بعد ٣ أيام."
      : "كل عميل وحالته وحالة السداد وآخر مرة اتكلمت معاه. الأرقام المالية للمالك بس.";
    $("#homeSub").textContent = M.can("money")
      ? "٣ حاجات وبس: مين مستني ردّك، وإيه اللي لازم يتعمل، ومين عليه فلوس."
      : "حاجتين وبس: مين مستني ردّك، وإيه اللي لازم يتعمل النهاردة.";
    if (!M.can("tab", S.screen)) { M.go("home"); }
  }

  function renderScreen(screen) {
    if (screen === "home") { UI.renderHome(); }
    else if (screen === "clients") { UI.renderClients(); }
    else if (screen === "tasks") { UI.renderTasks(); }
    else if (screen === "posts") { UI2.renderPosts(); }
    else if (screen === "replies") {
      $("#pendingWrap").hidden = S.replySeg !== "pending";
      $("#templatesWrap").hidden = S.replySeg !== "templates";
      UI2.renderReplies();
    }
    else if (screen === "money") { UI2.renderMoney(); }
    else if (screen === "reports") { UI2.renderReports(); }
    else if (screen === "pages") { UI2.renderPages(); }
    else if (screen === "ai") { UI2.renderAi(); }
    else if (screen === "team") { if (window.MASAR_TEAM) { window.MASAR_TEAM.renderTeam(); } }
    else if (screen === "follow") { UI3.renderFollow(); }
    else if (screen === "attendance") { UI3.renderAttendance(); }
    renderBadges();
  }
  window.renderScreen = renderScreen;
  window.renderBadges = renderBadges;

  /* ---------- فتح شيت حسب النوع ---------- */
  function findRow(tab, id) {
    var out = null;
    M.arr(tab).forEach(function (r) { if (String(r.id) === String(id)) { out = r; } });
    return out;
  }
  function openByType(type, id) {
    if (type === "client") { UI.clientSheet(id ? findRow("clients", id) : null); }
    else if (type === "task") { UI.taskSheet(id ? findRow("tasks", id) : null); }
    else if (type === "post") { UI2.postSheet(id ? findRow("posts", id) : null); }
    else if (type === "reply") { UI2.replySheet(id ? findRow("replies", id) : null); }
    else if (type === "template") { UI2.templateSheet(id ? findRow("templates", id) : null); }
    else if (type === "money") { UI2.moneySheet(id ? findRow("money", id) : null); }
    else if (type === "page") { UI2.pageSheet(id ? findRow("pages", id) : null); }
  }

  /* ---------- زر الإضافة ---------- */
  function fabAction() {
    var s = S.screen;
    if (s === "home") { quickAdd(); return; }
    if (s === "clients") { if (!M.can("write", "clients")) { M.toast("العملاء للعرض بس"); return; } UI.clientSheet(null); return; }
    if (s === "tasks") { UI.taskSheet(null); return; }
    if (s === "posts") { UI2.postSheet(null); return; }
    if (s === "replies") {
      if (S.replySeg === "templates") {
        if (!M.can("write", "templates")) { M.toast("القوالب للمالك"); return; }
        UI2.templateSheet(null);
      } else { UI2.replySheet(null); }
      return;
    }
    if (s === "money") { if (!M.can("money")) { return; } UI2.moneySheet(null); return; }
    if (s === "pages") { UI2.pageSheet(null); return; }
  }

  function quickAdd() {
    var html = '<div class="sheet-h"><h3>تضيف إيه؟</h3>' +
      '<button class="x" type="button" id="qaX" aria-label="قفل">&times;</button></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">' +
      '<button class="btn btn-ghost" type="button" data-qa="task">مهمة</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="client">عميل</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="reply">رد معلق</button>' +
      (M.can("money") ? '<button class="btn btn-ghost" type="button" data-qa="money">حركة فلوس</button>' : "") +
      '<button class="btn btn-ghost" type="button" data-qa="post">منشور</button>' +
      (M.can("tab", "pages") ? '<button class="btn btn-ghost" type="button" data-qa="page">صفحة</button>' : "") +
      "</div>";
    $("#sheetBox").innerHTML = html;
    $("#sheet").hidden = false;
    $("#qaX").addEventListener("click", UI.closeSheet);
    $$("[data-qa]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-qa");
        UI.closeSheet();
        openByType(k === "task" ? "task" : k, "");
      });
    });
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("click", function (e) {
    var el;
    if ((el = e.target.closest("[data-toggle-task]"))) {
      e.stopPropagation();
      UI.toggleTask(el.getAttribute("data-toggle-task"));
      return;
    }
    if ((el = e.target.closest("[data-answer]"))) {
      e.stopPropagation();
      UI2.markAnswered(el.getAttribute("data-answer"));
      return;
    }
    if ((el = e.target.closest("[data-copy-post]"))) {
      e.stopPropagation();
      var post = findRow("posts", el.getAttribute("data-copy-post"));
      if (!post || !String(post.title || "").trim()) {
        M.toast("اكتب نص المنشور الأول");
        return;
      }
      UI.copyText(String(post.title)).then(function (ok) {
        M.toast(ok ? "اتنسخ المنشور" : "مش قدرنا ننسخ، جرّب تحدّد النص بنفسك");
      });
      return;
    }
    if ((el = e.target.closest("[data-copy]"))) {
      e.stopPropagation();
      var t = findRow("templates", el.getAttribute("data-copy"));
      if (t) {
        UI.copyText(String(t.text || "")).then(function (ok) {
          M.toast(ok ? "اتنسخ — الصقه في الشات" : "مش قدرنا ننسخ، جرّب تحدّد النص بنفسك");
        });
      }
      return;
    }
    if ((el = e.target.closest("[data-day]"))) {
      var day = el.getAttribute("data-day");
      if (day) { S.calSel = day; UI2.renderPosts(); }
      return;
    }
    if ((el = e.target.closest("[data-openurl]"))) {
      /* لينكات صفحات العميل: تفتح في تاب جديد وما تفتحش شيت العميل */
      e.stopPropagation();
      return;
    }
    if ((el = e.target.closest("[data-open]"))) {
      openByType(el.getAttribute("data-open"), el.getAttribute("data-id"));
      return;
    }
    if ((el = e.target.closest("[data-f]"))) {
      S.clientFilter = el.getAttribute("data-f");
      $$("#clientFilters button").forEach(function (b) { b.classList.toggle("on", b === el); });
      UI.renderClients();
      return;
    }
    if ((el = e.target.closest("[data-seg]"))) {
      S.replySeg = el.getAttribute("data-seg");
      $$("#replySeg button").forEach(function (b) { b.classList.toggle("on", b === el); });
      $("#pendingWrap").hidden = S.replySeg !== "pending";
      $("#templatesWrap").hidden = S.replySeg !== "templates";
      return;
    }
  });

  function wire() {
    $("#fab").addEventListener("click", fabAction);
    var sb = $("#settingsBtn");
    if (sb) { sb.addEventListener("click", function () { settingsSheet(false); }); }
    $("#refreshBtn").addEventListener("click", function () {
      M.loadAll().then(function () {
        renderScreen(S.screen);
        M.toast("اتحدّث");
      }).catch(function () { M.toast("مش راضي يجيب البيانات دلوقتي."); });
    });

    $("#clientSearch").addEventListener("input", function (e) {
      S.clientQ = String(e.target.value || "");
      UI.renderClients();
    });

    $("#calPrev").addEventListener("click", function () {
      var p = UI2.calMonthParts();
      var d = new Date(p.y, p.m - 2, 1);
      S.calMonth = M.toISO(d).slice(0, 7);
      S.calSel = M.toISO(d);
      UI2.renderPosts();
    });
    $("#calNext").addEventListener("click", function () {
      var p = UI2.calMonthParts();
      var d = new Date(p.y, p.m, 1);
      S.calMonth = M.toISO(d).slice(0, 7);
      S.calSel = M.toISO(d);
      UI2.renderPosts();
    });

    window.addEventListener("hashchange", function () {
      var h = (location.hash || "#home").replace("#", "");
      if (h === S.screen) { return; }
      M.routeFromHash();
    });
  }

  /* ---------- البوابة: بابين ---------- */
  var DOORS = {
    owner: { pw: "#pwOwner", btn: "#btnOwner", err: "#errOwner", label: "المالك" }
  };

  function showGate() {
    $("#app").hidden = true;
    $("#gate").hidden = false;
    var live = M.apiOn();
    Object.keys(DOORS).forEach(function (k) {
      var d = DOORS[k];
      $(d.pw).value = "";
      $(d.pw).disabled = false;
      $(d.err).textContent = "";
    });
    // في الوضع التجريبي: باب المالك بيدخل مباشرة، والموظف من صفحته (staff.html)
    $("#pwOwner").disabled = !live;
    $("#pwOwner").placeholder = live ? "باسورد المالك" : "لسه بيتفعّل بعد الربط";
    $("#gateNote").textContent = live
      ? "الباسورد بيتأكد جوه جوجل سكريبت مش في الصفحة، ومفيش أي بيانات بتوصل قبل الدخول."
      : "اللوحة لسه مش مربوطة بجوجل شيت، فباب المالك بيفتح على بيانات تجريبية. شاشة الموظف شغالة من صفحتها (staff.html) بكود تجريبي 2001.";
  }

  function lockOut() {
    try { sessionStorage.removeItem(TOK_KEY); sessionStorage.removeItem(ROLE_KEY); } catch (e) {}
    S.token = "";
    S.role = "";
    showGate();
  }

  function enterApp() {
    $("#gate").hidden = true;
    $("#app").hidden = false;
    $("#demoFlag").hidden = !S.demo;
    $("#brandName").textContent = CFG.brand || "مسار";
    applyRole();
    document.title = (CFG.brand || "مسار") + " · " + (CFG.sub || "لوحة الإدارة");
    if (S.demo && !$("#demoResetBtn")) {
      var b = document.createElement("button");
      b.type = "button";
      b.id = "demoResetBtn";
      b.className = "btn btn-ghost btn-sm";
      b.style.marginInlineStart = "auto";
      b.textContent = "رجّع البيانات";
      b.addEventListener("click", function () {
        M.demoReset();
        renderScreen(S.screen);
        M.toast("رجعت البيانات التجريبية");
      });
      $("#demoFlag").appendChild(b);
    }
    if (!location.hash) { location.hash = "#follow"; }
    M.routeFromHash();
    maybeAskWhatsapp();
  }

  function startDemo(role) {
    S.demo = true;
    S.token = "";
    S.role = role === "staff" ? "staff" : "owner";
    M.loadAll().then(function () { enterApp(); });
  }

  function doorLogin(role) {
    var d = DOORS[role];

    // الوضع التجريبي: المالك بيدخل مباشرة
    if (!M.apiOn()) {
      startDemo("owner");
      return;
    }

    var pw = String($(d.pw).value || "");
    if (!pw) { $(d.err).textContent = "اكتب الباسورد الأول."; return; }
    $(d.err).textContent = "بنتأكد…";
    $(d.btn).disabled = true;
    M.apiLogin(pw, role).then(function (res) {
      $(d.btn).disabled = false;
      if (!res) { $(d.err).textContent = "الخدمة مش رادة دلوقتي. جرّب تاني بعد شوية."; return; }
      if (!res.ok) {
        if (res.error === "locked") {
          $(d.err).textContent = "محاولات كتير غلط. استنى " + (res.retry || 15) + " دقيقة وجرّب تاني.";
        } else if (res.error === "wrong") {
          $(d.err).textContent = "الباسورد غلط.";
        } else if (res.error === "setup") {
          $(d.err).textContent = "السكربت لسه مش متظبط: " + (res.message || "حدّد الباسورد من Apps Script.");
        } else {
          $(d.err).textContent = "مش قادرين ندخّلك دلوقتي. جرّب تاني.";
        }
        return;
      }
      var got = res.role === "staff" ? "staff" : "owner";
      if (got !== role) {
        $(d.err).textContent = role === "owner"
          ? "ده باسورد موظف. ادخل من باب الموظفين."
          : "ده باسورد المالك. ادخل من باب المالك.";
        return;
      }
      S.token = res.token || "";
      S.role = got;
      try {
        sessionStorage.setItem(TOK_KEY, S.token);
        sessionStorage.setItem(ROLE_KEY, S.role);
      } catch (e) {}
      S.demo = false;
      M.loadAll().then(function () { enterApp(); }).catch(function () {
        $(d.err).textContent = "دخلت، بس البيانات مش راضية تنزل. جرّب تحديث.";
      });
    });
  }

  /* ---------- إعدادات: رقم الواتساب بيتحفظ على الجهاز ---------- */
  var WA_ASKED_KEY = "masar_admin_wa_asked";

  function settingsSheet(firstTime) {
    try { localStorage.setItem(WA_ASKED_KEY, "1"); } catch (e) {}
    UI.openSheet({
      title: firstTime ? "إعداد أول مرة" : "الإعدادات",
      note: firstTime
        ? "اكتب رقم واتساب بتاعك عشان زرار الواتساب في شاشة العملاء يشتغل. الرقم بيتحفظ على الجهاز ده بس، ومش بيتكتب في كود الصفحة ولا بيتنشر."
        : "رقم واتساب بيتحفظ على الجهاز ده بس، ومش بيتكتب في كود الصفحة ولا بيتنشر. سيبه فاضي واحفظ لو عايز تمسحه.",
      okLabel: "حفظ",
      fields: [
        { k: "whatsapp", label: "رقم واتساب بتاعك", type: "tel", ph: "01xxxxxxxxx",
          hint: "بالكود الدولي من غير + أو 00. مثال: 201012345678" }
      ],
      values: { whatsapp: M.waNumber() },
      onSave: function (d) {
        var n = M.setWaNumber(d.whatsapp);
        UI.closeSheet();
        M.toast(n ? "الرقم اتحفظ على الجهاز" : "الرقم اتمسح من الجهاز");
      }
    });
  }

  function maybeAskWhatsapp() {
    try {
      if (!M.waNumber() && !localStorage.getItem(WA_ASKED_KEY)) { settingsSheet(true); }
    } catch (e) {}
  }

  function init() {
    wire();
    Object.keys(DOORS).forEach(function (k) {
      var d = DOORS[k];
      $(d.btn).addEventListener("click", function () { doorLogin(k); });
      $(d.pw).addEventListener("keydown", function (e) { if (e.key === "Enter") { doorLogin(k); } });
    });

    if (!M.apiOn()) {
      showGate();
      return;
    }
    var saved = "";
    try {
      saved = sessionStorage.getItem(TOK_KEY) || "";
      S.role = sessionStorage.getItem(ROLE_KEY) || "owner";
    } catch (e) {}
    if (saved) {
      S.token = saved;
      S.demo = false;
      M.loadAll().then(function () { enterApp(); }).catch(function () { showGate(); });
    } else {
      showGate();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
