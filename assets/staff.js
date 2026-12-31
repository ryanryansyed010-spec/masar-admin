/* ============================================================
   مسار — شاشة الموظف (صفحة منفصلة)
   الموظف بيدخل بكوده، وبيشوف شغله هو بس. الفلترة الحقيقية في Apps Script،
   والسيرفر مش بيرجّع للموظف غير صفوفه، ومش بيقبل يعدّل صف مش بتاعه.
   ============================================================ */
(function () {
  "use strict";
  var CFG = window.ADMIN_CONFIG || {};
  var TOK = "masar_staff_token";
  var LS = "masar_admin_demo_v2";
  var state = { token: "", name: "", rows: {}, demo: false };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) { var n = Number(String(v == null ? "" : v).replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : 0; }
  function ar(n) { return Number(n || 0).toLocaleString("ar-EG-u-nu-latn"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function isTrue(v) { var s = String(v == null ? "" : v).trim(); return v === true || s === "نعم" || s === "true"; }
  function monthOf(iso) { return String(iso || "").slice(0, 7); }
  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!m) { return ""; }
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" });
  }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2100);
  }
  function apiOn() { return !!(CFG.apiUrl && /^https?:\/\//.test(String(CFG.apiUrl))); }

  var seq = 0;
  function jsonp(params) {
    return new Promise(function (resolve) {
      var cb = "msrS" + (++seq) + "_" + Date.now();
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + "=" + encodeURIComponent(params[k] == null ? "" : params[k]);
      }).join("&");
      var sc = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { finish(null); }, 25000);
      function finish(d) {
        if (done) { return; }
        done = true; clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (sc.parentNode) { sc.parentNode.removeChild(sc); }
        resolve(d || null);
      }
      window[cb] = finish;
      sc.onerror = function () { finish(null); };
      sc.src = CFG.apiUrl + (CFG.apiUrl.indexOf("?") >= 0 ? "&" : "?") + q + "&callback=" + cb;
      document.head.appendChild(sc);
    });
  }

  /* ---------- الدخول ---------- */
  function login(code) {
    if (!apiOn()) {
      var data = demoRead();
      var list = (data && data.staff) || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].active !== false && String(list[i].code) === String(code)) {
          state.demo = true;
          state.name = String(list[i].name);
          state.rows = filterRows(data, state.name);
          return Promise.resolve({ ok: true });
        }
      }
      return Promise.resolve({ ok: false, error: "wrong" });
    }
    return jsonp({ action: "login", mode: "staff", pw: code }).then(function (res) {
      if (!res || !res.ok) { return res || { ok: false, error: "net" }; }
      state.token = res.token;
      state.name = String(res.name || "موظف");
      try { sessionStorage.setItem(TOK, res.token); } catch (e) {}
      return res;
    });
  }

  function filterRows(data, name) {
    var out = {};
    ["tasks", "posts", "replies"].forEach(function (k) {
      out[k] = ((data && data[k]) || []).filter(function (r) { return String(r.assignee || "") === name; });
    });
    out.clients = (data && data.clients) || [];
    out.ai = ((data && data.ai) || []).filter(function (r) { return String(r.by || "") === name; });
    return out;
  }

  function demoRead() {
    try {
      var raw = localStorage.getItem(LS);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function demoSave() {
    if (!state.demo) { return; }
    try {
      var d = demoRead() || {};
      ["tasks", "posts", "replies"].forEach(function (k) {
        var others = (d[k] || []).filter(function (r) { return String(r.assignee || "") !== state.name; });
        d[k] = others.concat(state.rows[k] || []);
      });
      localStorage.setItem(LS, JSON.stringify(d));
    } catch (e) {}
  }

  function load() {
    if (state.demo) { return Promise.resolve(true); }
    return jsonp({ action: "data", token: state.token }).then(function (res) {
      if (!res || !res.ok) { throw new Error((res && res.error) || "net"); }
      state.rows = res.rows || {};
      state.name = String(res.me || state.name);
      return true;
    });
  }

  function saveRow(tab, id, data) {
    if (state.demo) {
      var list = state.rows[tab] || [];
      if (id) {
        list.forEach(function (r) { if (String(r.id) === String(id)) { Object.keys(data).forEach(function (k) { r[k] = data[k]; }); } });
      } else {
        var row = { id: "r" + Date.now().toString(36) };
        Object.keys(data).forEach(function (k) { row[k] = data[k]; });
        row.assignee = state.name;
        list.unshift(row);
      }
      state.rows[tab] = list;
      demoSave();
      return Promise.resolve({ ok: true });
    }
    return jsonp({ action: "save", token: state.token, tab: tab, id: id || "", data: JSON.stringify(data) }).then(function (res) {
      if (!res || !res.ok) { throw new Error((res && res.error) || "net"); }
      return res;
    });
  }

  /* ---------- العرض ---------- */
  function rows(tab) { return state.rows[tab] || []; }

  function render() {
    var tasks = rows("tasks");
    var open = tasks.filter(function (t) { return !isTrue(t.done); });
    var done = tasks.filter(function (t) { return isTrue(t.done); });
    var replies = rows("replies");
    var pend = replies.filter(function (r) { return !isTrue(r.answered); });
    var posts = rows("posts");
    var myMonth = posts.filter(function (p) { return monthOf(p.date) === monthOf(today()); });
    var reach = posts.reduce(function (n, p) { return n + num(p.reach); }, 0);
    var eng = posts.reduce(function (n, p) { return n + num(p.eng); }, 0);

    $("#hello").textContent = "أهلاً " + state.name;
    $("#myName").textContent = state.name;
    $("#demoFlag").hidden = !state.demo;

    $("#stats").innerHTML =
      '<div class="stat"><b>' + ar(open.length) + "</b><small>مهام مفتوحة</small></div>" +
      '<div class="stat"><b>' + ar(done.length) + "</b><small>خلصتها</small></div>" +
      '<div class="stat"><b>' + ar(pend.length) + "</b><small>ردود مستنية</small></div>" +
      '<div class="stat"><b>' + ar(reach) + "</b><small>وصول منشوراتك</small></div>";

    $("#tasksN").textContent = ar(open.length);
    $("#repliesN").textContent = ar(pend.length);
    $("#postsN").textContent = ar(myMonth.length);

    var list = open.concat(done);
    $("#tasks").innerHTML = list.length
      ? list.map(function (t) {
          var ok = isTrue(t.done);
          return '<div class="row" data-open-task="' + esc(t.id) + '">' +
            '<button class="tick' + (ok ? " on" : "") + '" type="button" data-toggle="' + esc(t.id) + '" aria-label="خلصت">' + (ok ? "✓" : "") + "</button>" +
            '<div class="row-main"><div class="row-t"' + (ok ? ' style="text-decoration:line-through;color:var(--muted)"' : "") + ">" + esc(t.title || "") + "</div>" +
            '<div class="row-s">' + esc(t.client || "من غير عميل") + (t.due ? " · " + esc(fmtDate(t.due)) : "") +
            (String(t.priority || "") === "عاجل" ? ' · <b style="color:var(--bad)">عاجل</b>' : "") + "</div></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش مهام</b>مفيش حاجة عليك دلوقتي.</div>';

    $("#replies").innerHTML = pend.length
      ? pend.map(function (r) {
          return '<div class="row" style="cursor:default"><div class="row-main">' +
            '<div class="row-t" style="white-space:normal">' + esc(r.text || "") + "</div>" +
            '<div class="row-s">' + esc(r.client || "") + " · " + esc(r.platform || "") + " · " + esc(fmtDate(r.date)) + "</div></div>" +
            '<button class="btn btn-ghost btn-sm" type="button" data-answered="' + esc(r.id) + '">رديت</button></div>';
        }).join("")
      : '<div class="empty"><b>مفيش ردود مستنية</b>كل الرسايل اترد عليها.</div>';

    $("#posts").innerHTML = myMonth.length
      ? myMonth.map(function (p) {
          return '<div class="row" style="cursor:default"><div class="row-main">' +
            '<div class="row-t">' + esc(p.title || "") + "</div>" +
            '<div class="row-s">' + esc(p.client || "") + " · " + esc(fmtDate(p.date)) +
            " · " + ar(num(p.reach)) + " وصول · " + ar(num(p.eng)) + " تفاعل</div></div>" +
            '<span class="chip ' + (isTrue(p.published) ? "ok" : "warn") + '">' + (isTrue(p.published) ? "اتنشر" : "مسودة") + "</span></div>";
        }).join("")
      : '<div class="empty"><b>مفيش منشورات الشهر ده</b>لسه مفيش حاجة عليك.</div>';
  }

  function toggleTask(id) {
    var t = null;
    rows("tasks").forEach(function (x) { if (String(x.id) === String(id)) { t = x; } });
    if (!t) { return; }
    var done = !isTrue(t.done);
    saveRow("tasks", id, { done: done, doneAt: done ? today() : "" }).then(function () {
      t.done = done;
      t.doneAt = done ? today() : "";
      render();
      toast(done ? "اتقفلت ✓" : "رجعت مفتوحة");
    }).catch(function () { toast("مش راضي يحفظ دلوقتي"); });
  }

  function markAnswered(id) {
    saveRow("replies", id, { answered: true }).then(function () {
      rows("replies").forEach(function (r) { if (String(r.id) === String(id)) { r.answered = true; } });
      render();
      toast("اتعلم إنك رديت");
    }).catch(function () { toast("مش راضي يحفظ دلوقتي"); });
  }

  function addTaskSheet() {
    var names = rows("clients").map(function (c) { return c.name; });
    $("#sheetBox").innerHTML = '<div class="sheet-h"><h3>مهمة لنفسي</h3><button class="x" type="button" id="sx">&times;</button></div>' +
      '<form id="f" autocomplete="off">' +
      '<div class="field"><label for="ft">المهمة</label><input id="ft" type="text" placeholder="اكتب المهمة"></div>' +
      '<div class="field"><label for="fc">العميل</label><select id="fc">' +
      ['<option value="">من غير عميل</option>'].concat(names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + "</option>"; })).join("") +
      "</select></div>" +
      '<div class="field"><label for="fd">تستحق امتى</label><input id="fd" type="date" value="' + today() + '"></div>' +
      '<div class="sheet-actions"><button class="btn btn-primary" type="submit">أضف</button>' +
      '<button class="btn btn-ghost" type="button" id="cx">إلغاء</button></div></form>';
    $("#sheet").hidden = false;
    $("#sx").addEventListener("click", closeSheet);
    $("#cx").addEventListener("click", closeSheet);
    $("#f").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = String($("#ft").value || "").trim();
      if (!title) { toast("اكتب المهمة"); return; }
      saveRow("tasks", "", { title: title, client: $("#fc").value, due: $("#fd").value, done: false, priority: "عادي", doneAt: "", assignee: state.name })
        .then(function (res) {
          state.rows.tasks.unshift({ id: (res && res.id) || "tmp", title: title, client: $("#fc").value, due: $("#fd").value, done: false, priority: "عادي", assignee: state.name });
          closeSheet(); render(); toast("المهمة اتضافت");
        })
        .catch(function () { toast("مش راضي يحفظ دلوقتي"); });
    });
  }
  function closeSheet() { $("#sheet").hidden = true; $("#sheetBox").innerHTML = ""; }

  function enter() {
    $("#gate").hidden = true;
    $("#app").hidden = false;
    render();
  }

  function showGate() {
    $("#app").hidden = true;
    $("#gate").hidden = false;
    $("#hint").hidden = apiOn();
    $("#code").value = "";
    $("#note").textContent = apiOn()
      ? "الكود بيتأكد جوه Apps Script. مفيش أي بيانات بتوصل قبل ما تدخل."
      : "اللوحة لسه مش مربوطة بجوجل شيت، فالشاشة شغالة على بيانات تجريبية.";
  }

  function doLogin() {
    var code = String($("#code").value || "").trim();
    if (!code) { $("#err").textContent = "اكتب الكود الأول."; return; }
    $("#err").textContent = "بنتأكد…";
    $("#go").disabled = true;
    login(code).then(function (res) {
      $("#go").disabled = false;
      if (!res || !res.ok) {
        $("#err").textContent = (res && res.error === "locked") ? "محاولات كتير. استنى ربع ساعة." : "الكود غلط.";
        return;
      }
      $("#err").textContent = "";
      load().then(enter).catch(function () { $("#err").textContent = "دخلت، بس البيانات مش راضية تنزل."; });
    });
  }

  function init() {
    $("#go").addEventListener("click", doLogin);
    $("#code").addEventListener("keydown", function (e) { if (e.key === "Enter") { doLogin(); } });
    $("#refresh").addEventListener("click", function () {
      load().then(function () { render(); toast("اتحدّث"); }).catch(function () { toast("مش راضي يجيب البيانات"); });
    });
    $("#out").addEventListener("click", function () {
      try { sessionStorage.removeItem(TOK); } catch (e) {}
      state.token = ""; state.name = ""; state.rows = {};
      showGate();
    });
    $("#addTask").addEventListener("click", addTaskSheet);
    document.addEventListener("click", function (e) {
      var el;
      if ((el = e.target.closest("[data-toggle]"))) { e.stopPropagation(); toggleTask(el.getAttribute("data-toggle")); return; }
      if ((el = e.target.closest("[data-answered]"))) { e.stopPropagation(); markAnswered(el.getAttribute("data-answered")); return; }
      if (e.target && e.target.id === "sheet") { closeSheet(); }
    });

    if (!apiOn()) { showGate(); return; }
    var saved = "";
    try { saved = sessionStorage.getItem(TOK) || ""; } catch (e) {}
    if (saved) {
      state.token = saved;
      load().then(enter).catch(showGate);
    } else { showGate(); }
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", init); }
  else { init(); }
})();
