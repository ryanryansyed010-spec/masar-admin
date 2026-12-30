/* ============================================================
   مسار — لوحة الإدارة
   الجزء الرابع: البوابة، الراوتر، الأزرار، التشغيل
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR, UI = window.MASAR_UI, UI2 = window.MASAR_UI2;
  var CFG = M.CFG, S = M.S, $ = M.$, $$ = M.$$, esc = M.esc;

  var TOK_KEY = "masar_admin_token";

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
    if (s === "clients") { UI.clientSheet(null); return; }
    if (s === "tasks") { UI.taskSheet(null); return; }
    if (s === "posts") { UI2.postSheet(null); return; }
    if (s === "replies") { S.replySeg === "templates" ? UI2.templateSheet(null) : UI2.replySheet(null); return; }
    if (s === "money") { UI2.moneySheet(null); return; }
    if (s === "pages") { UI2.pageSheet(null); return; }
  }

  function quickAdd() {
    var html = '<div class="sheet-h"><h3>تضيف إيه؟</h3>' +
      '<button class="x" type="button" id="qaX" aria-label="قفل">&times;</button></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">' +
      '<button class="btn btn-ghost" type="button" data-qa="task">مهمة</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="client">عميل</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="reply">رد معلق</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="money">حركة فلوس</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="post">منشور</button>' +
      '<button class="btn btn-ghost" type="button" data-qa="page">صفحة</button>' +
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

  /* ---------- البوابة ---------- */
  function showGate() {
    $("#app").hidden = true;
    $("#gate").hidden = false;
    var live = M.apiOn();
    // شاشة القفل ظاهرة في الحالتين. في الوضع التجريبي الباسورد لسه مش متفعّل.
    $("#gatePwWrap").hidden = false;
    $("#gateDemoWrap").hidden = live;
    $("#gateErr").textContent = "";
    $("#gateErr2").textContent = "";
    var pwNote = $("#gatePwNote");
    pwNote.hidden = live;
    pwNote.textContent = live ? "" : "الباسورد بيتفعّل بعد ربط جوجل. لحد ساعتها استخدم «دخول العرض التجريبي» تحت.";
    $("#gateNote").textContent = live
      ? "الباسورد بيتأكد جوه جوجل سكريبت مش في الصفحة. مفيش أي بيانات بتوصل قبل الدخول."
      : "اللوحة لسه مش مربوطة بجوجل شيت، فهتفتح على بيانات تجريبية عشان تشوف الشكل. أول ما الشيت يتوصل، الدخول هيبقى بباسورد المالك.";
  }

  function lockOut() {
    try { sessionStorage.removeItem(TOK_KEY); } catch (e) {}
    S.token = "";
    showGate();
  }

  function enterApp() {
    $("#gate").hidden = true;
    $("#app").hidden = false;
    $("#demoFlag").hidden = !S.demo;
    $("#brandName").textContent = CFG.brand || "مسار";
    document.title = (CFG.brand || "مسار") + " — " + (CFG.sub || "لوحة الإدارة");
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
    if (!location.hash) { location.hash = "#home"; }
    M.routeFromHash();
  }

  function startDemo() {
    S.demo = true;
    S.token = "";
    M.loadAll().then(function () { enterApp(); });
  }

  function tryLogin() {
    if (!M.apiOn()) {
      $("#gateErr").textContent = "الباسورد بيتفعّل بعد ربط جوجل. دوس «دخول العرض التجريبي» تحت.";
      return;
    }
    var pw = String($("#gatePw").value || "");
    if (!pw) { $("#gateErr").textContent = "اكتب الباسورد الأول."; return; }
    $("#gateErr").textContent = "بنتأكد…";
    $("#gateBtn").disabled = true;
    M.apiLogin(pw).then(function (res) {
      $("#gateBtn").disabled = false;
      if (!res) {
        $("#gateErr").textContent = "الخدمة مش رادة دلوقتي. جرّب تاني بعد شوية.";
        return;
      }
      if (!res.ok) {
        if (res.error === "locked") {
          $("#gateErr").textContent = "محاولات كتير غلط. استنى " + (res.retry || 15) + " دقيقة وجرّب تاني.";
        } else if (res.error === "wrong") {
          $("#gateErr").textContent = "الباسورد غلط.";
        } else if (res.error === "setup") {
          $("#gateErr").textContent = "السكربت لسه مش متظبط: " + (res.message || "حدّد باسورد المالك من Apps Script.");
        } else {
          $("#gateErr").textContent = "مش قادرين ندخّلك دلوقتي. جرّب تاني.";
        }
        return;
      }
      S.token = res.token || "";
      try { sessionStorage.setItem(TOK_KEY, S.token); } catch (e) {}
      S.demo = false;
      M.loadAll().then(function () { enterApp(); }).catch(function () {
        $("#gateErr").textContent = "دخلت، بس البيانات مش راضية تنزل. جرّب تحديث.";
      });
    });
  }

  function init() {
    wire();
    if (!M.apiOn()) {
      showGate();
      $("#gateDemoBtn").addEventListener("click", startDemo);
      $("#gateBtn").addEventListener("click", tryLogin);
      $("#gatePw").addEventListener("keydown", function (e) { if (e.key === "Enter") { tryLogin(); } });
      return;
    }
    var saved = "";
    try { saved = sessionStorage.getItem(TOK_KEY) || ""; } catch (e) {}
    if (saved) {
      S.token = saved;
      S.demo = false;
      M.loadAll().then(function () { enterApp(); }).catch(function () { showGate(); });
    } else {
      showGate();
    }
    $("#gateBtn").addEventListener("click", tryLogin);
    $("#gatePw").addEventListener("keydown", function (e) { if (e.key === "Enter") { tryLogin(); } });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
