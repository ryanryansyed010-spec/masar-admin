/* ============================================================
   مسار — لوحة الإدارة
   الجزء الأول: الأساسيات (سكيما، أدوات، تخزين، API، راوتر)
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.ADMIN_CONFIG || {};
  var CUR = CFG.currency || "ج.م";

  /* ---------- سكيما الشيت: نفس ترتيب الأعمدة بالظبط ---------- */
  var SCHEMA = {
    clients:   { sheet: "عملاء",   cols: ["name", "activity", "phone", "status", "price", "paid", "balance", "lastContact", "source", "stage", "fb", "tiktok"] },
    tasks:     { sheet: "مهام",    cols: ["title", "client", "due", "done", "priority", "doneAt", "assignee"] },
    posts:     { sheet: "منشورات", cols: ["client", "title", "date", "published", "reach", "eng", "replies", "kind", "status", "link", "page", "assignee"] },
    replies:   { sheet: "ردود",    cols: ["client", "platform", "text", "date", "answered", "assignee"] },
    templates: { sheet: "قوالب",   cols: ["name", "text"] },
    money:     { sheet: "فلوس",    cols: ["date", "dir", "amount", "reason", "client", "kind"] },
    pages:     { sheet: "صفحات",   cols: ["name", "url", "platform", "active"] },
    ai:        { sheet: "الذكاء",  cols: ["date", "ask", "by", "status", "reply"] },
    contacts:  { sheet: "سجل التواصل", cols: ["date", "client", "type", "note"] },
    attendance:{ sheet: "الحضور",  cols: ["date", "who", "start", "end", "hours"] }
  };
  var TABLES = Object.keys(SCHEMA);
  var STATUSES = ["اتكلمت", "مهتم", "دفع مقدم", "بينفذ", "اتسلم", "مدفوعش"];
  var STAGES = ["جديد", "مهتم", "متعاقد", "متوقف"];
  var SOURCES = ["فيسبوك", "واتساب", "توصية", "مشي", "غير معروف"];
  var PRIORITIES = ["عاجل", "متوسط", "عادي"];
  var POST_KINDS = ["تصميم", "فيديو", "ستوري", "إعلان"];
  var POST_STATUS = ["فكرة", "قيد التجهيز", "جاهز", "منشور"];
  var MONEY_KINDS = ["اشتراك", "إعلان", "أدوات", "مواصلات", "غير كده"];
  var ASSIGNEES = ["المالك", "الموظف"];
  /** مين مسؤول: المالك + كل الموظفين اللي في اللوحة */
  function assignees() {
    var out = ["المالك"];
    (S.staff || []).forEach(function (s) { if (s && s.name && out.indexOf(String(s.name)) === -1) { out.push(String(s.name)); } });
    return out;
  }
  function staffNames() { return (S.staff || []).map(function (s) { return String(s.name); }); }

  /**
   * نفس الصلاحيات اللي في Apps Script.
   * دي عشان نخفي اللي مالوش لازمة في الواجهة. الرفض الحقيقي بيحصل في السيرفر:
   * لو موظف طلب الفلوس من غير ما يعدي على الواجهة، السيرفر مش بيرجّعها أصلاً.
   */
  var PERMS = {
    owner: {
      tabs: ["follow", "home", "clients", "tasks", "posts", "replies", "money", "reports", "pages", "ai", "attendance", "team"],
      write: ["clients", "tasks", "posts", "replies", "templates", "money", "pages", "ai", "contacts"],
      money: true
    },
    staff: {
      tabs: ["follow", "home", "clients", "tasks", "posts", "replies", "pages", "ai", "attendance"],
      write: ["tasks", "posts", "replies", "ai", "contacts", "attendance"],
      money: false
    }
  };
  function perms(role) { return PERMS[role] || PERMS.owner; }
  function can(what, tab) {
    var p = perms(S.role || "owner");
    if (what === "tab") { return p.tabs.indexOf(tab) !== -1; }
    if (what === "money") { return !!p.money; }
    if (what === "write") { return !tab || p.write.indexOf(tab) !== -1; }
    return true;
  }

  /* ---------- الحالة ---------- */
  var S = {
    token: "",
    role: "",
    me: "",
    staff: [],
    demo: false,
    rows: {},
    screen: "home",
    clientFilter: "all",
    clientQ: "",
    replySeg: "pending",
    calMonth: null,
    calSel: null
  };

  /* ---------- أدوات صغيرة ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) {
    var n = Number(String(v == null ? "" : v).replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function money(v) {
    return Math.round(num(v)).toLocaleString("ar-EG-u-nu-latn") + " " + CUR;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function toISO(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayISO() { return toISO(new Date()); }
  function fromISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    if (!m) { return null; }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function addDays(iso, n) {
    var d = fromISO(iso) || new Date();
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  function daysBetween(a, b) {
    var d1 = fromISO(a), d2 = fromISO(b);
    if (!d1 || !d2) { return null; }
    return Math.round((d2 - d1) / 86400000);
  }
  function fmtDate(iso) {
    var d = fromISO(iso);
    if (!d) { return ""; }
    return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" });
  }
  function fmtDateShort(iso) {
    var d = fromISO(iso);
    if (!d) { return ""; }
    return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" });
  }
  function arNum(n) { return Number(n).toLocaleString("ar-EG-u-nu-latn"); }
  function relDays(iso) {
    var n = daysBetween(iso, todayISO());
    if (n === null) { return ""; }
    if (n === 0) { return "النهاردة"; }
    if (n === 1) { return "امبارح"; }
    if (n === -1) { return "بكرة"; }
    var a = Math.abs(n);
    var word = (a === 2) ? "يومين" : (a <= 10 ? arNum(a) + " أيام" : arNum(a) + " يوم");
    return n > 1 ? "من " + word : "بعد " + word;
  }
  function isTrue(v) {
    if (v === true || v === 1) { return true; }
    var s = String(v == null ? "" : v).trim().toLowerCase();
    return s === "true" || s === "1" || s === "نعم" || s === "تم" || s === "yes" || s === "✓";
  }
  function uid() {
    return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  var toastT = null;
  function toast(msg) {
    var t = $("#toast");
    if (!t) { return; }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.hidden = true; }, 2100);
  }
  function arr(tab) { return (S.rows[tab] || []); }
  function sortBy(list, key, dir) {
    return list.slice().sort(function (a, b) {
      var x = a[key], y = b[key];
      if (x == null) { x = ""; }
      if (y == null) { y = ""; }
      if (x < y) { return dir === "desc" ? 1 : -1; }
      if (x > y) { return dir === "desc" ? -1 : 1; }
      return 0;
    });
  }

  /* ---------- حسابات ---------- */
  /**
   * لينك نضيف للفتح: لو مكتوب من غير https:// نكمّله، وأي بروتوكول غير
   * http/https بيترجع فاضي (مش بنفتح حاجة زي javascript:).
   */
  function normUrl(v) {
    var s = String(v == null ? "" : v).trim();
    if (!s) { return ""; }
    if (/^https?:\/\//i.test(s)) { return s; }
    if (/^[a-z][a-z0-9+.\-]*:/i.test(s)) { return ""; }
    return "https://" + s.replace(/^\/+/, "");
  }

  function balanceOf(c) {
    var b = num(c.price) - num(c.paid);
    return b > 0 ? b : 0;
  }
  function clientsWithDebt() {
    return arr("clients").filter(function (c) { return balanceOf(c) > 0; });
  }
  function debtTotal() {
    return clientsWithDebt().reduce(function (n, c) { return n + balanceOf(c); }, 0);
  }
  function isStale(c) {
    var d = daysBetween(c.lastContact, todayISO());
    if (d === null) { return true; }
    return d >= (Number(CFG.staleDays) || 3);
  }
  function openTasks() {
    return arr("tasks").filter(function (t) { return !isTrue(t.done); });
  }
  function todayTasks() {
    var today = todayISO();
    return openTasks().filter(function (t) { return !t.due || t.due <= today; });
  }
  function pendingReplies() {
    return arr("replies").filter(function (r) { return !isTrue(r.answered); });
  }
  function monthKey(iso) { return String(iso || "").slice(0, 7); }
  function thisMonth() { return todayISO().slice(0, 7); }
  function moneyIn(rows) {
    return rows.filter(function (m) { return String(m.dir) === "داخل"; })
      .reduce(function (n, m) { return n + num(m.amount); }, 0);
  }
  function moneyOut(rows) {
    return rows.filter(function (m) { return String(m.dir) === "خارج"; })
      .reduce(function (n, m) { return n + num(m.amount); }, 0);
  }
  function monthRows(ym) {
    return arr("money").filter(function (m) { return monthKey(m.date) === ym; });
  }

  /* ---------- رقم واتساب صاحب المشروع: بيتحفظ على الجهاز، مش في الكود ---------- */
  var WA_KEY = "masar_admin_whatsapp";
  function waDigits(v) {
    var s = String(v == null ? "" : v).replace(/[^\d]/g, "");
    if (s.indexOf("00") === 0) { s = s.slice(2); }
    return s;
  }
  function waNumber() {
    var saved = "";
    try { saved = localStorage.getItem(WA_KEY) || ""; } catch (e) {}
    return waDigits(saved) || waDigits(CFG.whatsapp);
  }
  function setWaNumber(v) {
    var n = waDigits(v);
    try {
      if (n) { localStorage.setItem(WA_KEY, n); } else { localStorage.removeItem(WA_KEY); }
    } catch (e) {}
    return n;
  }
  /**
   * أرقام مصر المحلية (01xxxxxxxxx) لازم تتحول للصيغة الدولية 20xxxxxxxxxx
   * عشان رابط wa.me يفتح مع الواتساب صح. أي رقم دولي بيتساب زي ما هو.
   */
  function waIntl(phone) {
    var d = waDigits(phone);
    if (d.length === 11 && d.indexOf("01") === 0) { return "20" + d.slice(1); }
    if (d.length === 10 && d.indexOf("1") === 0) { return "20" + d; }
    return d;
  }
  function waLink(phone, text) {
    var n = waIntl(phone);
    if (!n) { return ""; }
    return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
  }

  /* ---------- البيانات التجريبية ---------- */
  var LS_KEY = "masar_admin_demo_v2";
  function demoData() {
    var t = todayISO();
    return {
      clients: [
        { id: "c1", name: "أ. سامي (سنتر تعليمي)", activity: "دروس خصوصية", phone: "01000000001", status: "بينفذ", price: 600, paid: 300, lastContact: addDays(t, -1), source: "توصية", stage: "متعاقد" },
        { id: "c2", name: "مكتبة الهدى", activity: "مكتبة وقرطاسية", phone: "01000000002", status: "مهتم", price: 450, paid: 0, lastContact: addDays(t, -6), source: "فيسبوك", stage: "مهتم" },
        { id: "c3", name: "مركز النور الطبي", activity: "عيادة", phone: "01000000003", status: "اتسلم", price: 900, paid: 900, lastContact: addDays(t, -2), source: "واتساب", stage: "متعاقد" },
        { id: "c4", name: "كافيه البستان", activity: "كافيه", phone: "01000000004", status: "مدفوعش", price: 750, paid: 200, lastContact: addDays(t, -4), source: "مشي", stage: "متوقف" },
        { id: "c5", name: "حضانة براعم", activity: "حضانة", phone: "01000000005", status: "دفع مقدم", price: 500, paid: 250, lastContact: t, source: "فيسبوك", stage: "جديد" }
      ],
      tasks: [
        { id: "t1", title: "اكتب ٣ منشورات لمركز النور", client: "مركز النور الطبي", due: t, done: false, priority: "عاجل", doneAt: "", assignee: "أحمد" },
        { id: "t2", title: "ابعت عرض السعر لمكتبة الهدى", client: "مكتبة الهدى", due: addDays(t, -1), done: false, priority: "عاجل", doneAt: "", assignee: "المالك" },
        { id: "t3", title: "اتابع باقي فلوس كافيه البستان", client: "كافيه البستان", due: t, done: false, priority: "متوسط", doneAt: "", assignee: "المالك" },
        { id: "t4", title: "صمم غلاف كتالوج العيادة", client: "مركز النور الطبي", due: addDays(t, -2), done: true, priority: "عادي", doneAt: addDays(t, -2), assignee: "أحمد" },
        { id: "t5", title: "جهّز نماذج للسنتر التعليمي", client: "أ. سامي (سنتر تعليمي)", due: addDays(t, 2), done: false, priority: "عادي", doneAt: "", assignee: "منة" }
      ],
      posts: [
        { id: "p1", client: "مركز النور الطبي", title: "عروض الشتا", date: addDays(t, -2), published: true, reach: 1200, eng: 85, replies: 6, kind: "تصميم", status: "منشور", link: "https://www.facebook.com/", page: "صفحة مسار (تجريبي)", assignee: "أحمد" },
        { id: "p2", client: "كافيه البستان", title: "المنيو الجديد", date: t, published: false, reach: 0, eng: 0, replies: 0, kind: "فيديو", status: "قيد التجهيز", link: "", page: "إنستجرام مسار (تجريبي)", assignee: "منة" },
        { id: "p3", client: "مكتبة الهدى", title: "خصم الأدوات المدرسية", date: addDays(t, -6), published: true, reach: 2400, eng: 140, replies: 11, kind: "إعلان", status: "منشور", link: "https://www.facebook.com/", page: "صفحة مسار (تجريبي)", assignee: "أحمد" }
      ],
      replies: [
        { id: "r1", client: "مكتبة الهدى", platform: "فيسبوك", text: "السعر ده شامل التصميم؟", date: addDays(t, -1), answered: false, assignee: "أحمد" },
        { id: "r2", client: "أ. سامي (سنتر تعليمي)", platform: "واتساب", text: "ينفع أبعتلك المحتوى النهاردة؟", date: t, answered: false, assignee: "منة" },
        { id: "r3", client: "كافيه البستان", platform: "إنستجرام", text: "ممكن نشوف نموذج قبل ما ندفع؟", date: addDays(t, -3), answered: true, assignee: "أحمد" }
      ],
      templates: [
        { id: "q1", name: "عرض سعر", text: "أهلًا [الاسم]،\nالعرض: [إيه اللي هيتعمل]\nالسعر: [المبلغ] ج.م\nالمدة: [كام يوم]\nولو عايز تعديل بنعدّل." },
        { id: "q2", name: "متابعة بعد يومين", text: "أهلًا [الاسم]، بتابع معاك بخصوص [الموضوع]. تحب نبدأ إمتى؟" },
        { id: "q3", name: "رد على «غالي»", text: "فاهم إن السعر مهم. السعر ده شامل [الحاجات]. لو الميزانية أقل، نقدر نبدأ بباكدج أصغر ونزوّد بعدين." },
        { id: "q4", name: "طلب بيانات", text: "عشان أبدأ محتاج منك: الاسم على الصفحة، اللوجو لو موجود، والأرقام اللي تحب تظهر." }
      ],
      money: [
        { id: "m1", date: addDays(t, -2), dir: "داخل", amount: 300, reason: "مقدم ٣ منشورات", client: "أ. سامي (سنتر تعليمي)", kind: "" },
        { id: "m2", date: addDays(t, -5), dir: "داخل", amount: 900, reason: "دفعة كاملة كتالوج", client: "مركز النور الطبي", kind: "" },
        { id: "m3", date: addDays(t, -4), dir: "خارج", amount: 120, reason: "اشتراك كانفا", client: "", kind: "اشتراك" },
        { id: "m4", date: addDays(t, -20), dir: "داخل", amount: 450, reason: "تصميم بروشور", client: "مكتبة الهدى", kind: "" },
        { id: "m5", date: addDays(t, -3), dir: "خارج", amount: 80, reason: "إعلان ممول", client: "", kind: "إعلان" },
        { id: "m6", date: addDays(t, -8), dir: "خارج", amount: 40, reason: "مواصلات مشوار عميل", client: "", kind: "مواصلات" }
      ],
      attendance: [
        { id: "h1", date: addDays(t, -2), who: "أحمد", start: "10:00", end: "15:30", hours: 5.5 },
        { id: "h2", date: addDays(t, -1), who: "منة", start: "11:15", end: "16:00", hours: 4.75 },
        { id: "h3", date: addDays(t, -4), who: "أحمد", start: "09:30", end: "14:00", hours: 4.5 }
      ],
      contacts: [
        { id: "k1", date: addDays(t, -1), client: "أ. سامي (سنتر تعليمي)", type: "واتساب", note: "بعتله المحتوى ووافق على الاتجاه" },
        { id: "k2", date: addDays(t, -2), client: "مركز النور الطبي", type: "زيارة", note: "اتفقنا على الكتالوج والتسليم الأسبوع الجاي" },
        { id: "k3", date: addDays(t, -4), client: "كافيه البستان", type: "مكالمة", note: "طلب تعديل السعر، قلتله أرد عليه" },
        { id: "k4", date: addDays(t, -6), client: "مكتبة الهدى", type: "رسالة", note: "بعتله عرض السعر" }
      ],
      staff: [
        { id: "s1", name: "أحمد", code: "2001", active: true },
        { id: "s2", name: "منة", code: "2002", active: true }
      ],
      pages: [
        { id: "g1", name: "صفحة مسار (تجريبي)", url: "https://www.facebook.com/", platform: "فيسبوك", active: true },
        { id: "g2", name: "إنستجرام مسار (تجريبي)", url: "https://www.instagram.com/", platform: "إنستجرام", active: false }
      ],
      ai: [
        { id: "a1", date: addDays(t, -1), ask: "اكتبلي ٣ منشورات لمكتبة الهدى عن الأدوات المدرسية", by: "مالك", status: "تم", reply: "١) «الأدوات المدرسية وصلت»: ابدأ بالسعر وأهم ٣ حاجات بتتطلب.\n٢) «شنطة ابنك جاهزة في ٥ دقايق»: قايمة مختصرة.\n٣) «خصم أول أسبوع دراسة»: عرض واضح بمدة." },
        { id: "a2", date: t, ask: "مين أتابعه النهاردة؟", by: "مالك", status: "جديد", reply: "" },
        { id: "a3", date: t, ask: "جهزلي عرض سعر لمركز النور الطبي", by: "أحمد", status: "جديد", reply: "" }
      ]
    };
  }
  function demoLoad() {
    var raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        var d = JSON.parse(raw);
        if (d && d.clients) { return d; }
      } catch (e) {}
    }
    var fresh = demoData();
    demoSave(fresh);
    return fresh;
  }
  function demoSave(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data || S.rows)); } catch (e) {}
  }
  function demoReset() {
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    S.rows = demoData();
    demoSave();
  }

  /* ---------- API (Apps Script) ---------- */
  function apiOn() { return !!(CFG.apiUrl && /^https?:\/\//.test(String(CFG.apiUrl))); }
  var seq = 0;
  function jsonp(params) {
    return new Promise(function (resolve) {
      if (!apiOn()) { resolve(null); return; }
      var cb = "msrCb" + (++seq) + "_" + Date.now();
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + "=" + encodeURIComponent(params[k] == null ? "" : params[k]);
      }).join("&");
      var sc = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { finish(null); }, 20000);
      function finish(data) {
        if (done) { return; }
        done = true;
        clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (sc.parentNode) { sc.parentNode.removeChild(sc); }
        resolve(data || null);
      }
      window[cb] = function (d) { finish(d); };
      sc.onerror = function () { finish(null); };
      sc.src = CFG.apiUrl + (CFG.apiUrl.indexOf("?") >= 0 ? "&" : "?") + q + "&callback=" + cb;
      document.head.appendChild(sc);
    });
  }
  function apiLogin(pw, mode) { return jsonp({ action: "login", pw: pw, mode: mode || "owner" }); }
  function apiCall(action, params) {
    var p = params || {};
    p.action = action;
    p.token = S.token;
    return jsonp(p);
  }
  function apiData() { return jsonp({ action: "data", token: S.token }); }
  function apiSave(tab, id, data) {
    return jsonp({ action: "save", token: S.token, tab: tab, id: id || "", data: JSON.stringify(data) });
  }
  function apiDel(tab, id) { return jsonp({ action: "del", token: S.token, tab: tab, id: id }); }

  /* ---------- التخزين الموحد ---------- */
  function loadAll() {
    if (S.demo) {
      S.rows = demoLoad();
      // لو البيانات المحفوظة على الجهاز أقدم من جدول جديد، نكمّل الجدول من العيّنة
      var seed = null;
      TABLES.forEach(function (k) {
        if (!Array.isArray(S.rows[k])) {
          if (!seed) { seed = demoData(); }
          S.rows[k] = seed[k] || [];
        }
      });
      if (!Array.isArray(S.rows.staff) || !S.rows.staff.length) {
        if (!seed) { seed = demoData(); }
        S.rows.staff = seed.staff || [];
      }
      S.staff = S.rows.staff;
      demoSave();
      return Promise.resolve(true);
    }
    return apiData().then(function (res) {
      if (!res || !res.ok) {
        if (res && res.error === "auth") { lockOut(); }
        throw new Error((res && res.error) || "net");
      }
      if (res.role) { S.role = res.role; }
      S.me = String(res.me || "");
      S.staff = Array.isArray(res.staff) ? res.staff : [];
      S.rows = res.rows || {};
      TABLES.forEach(function (k) { if (!Array.isArray(S.rows[k])) { S.rows[k] = []; } });
      return true;
    });
  }
  /**
   * في الوضع التجريبي: saveRow بيبعت الآي دي بس.
   * الإضافة/التعديل في الحالة المحلية بيعملها اللي بينادي (addOrUpdate)،
   * وبعدها بينادي persist() عشان تتحفظ على الجهاز. لو الاتنين ضافوا، الصف بيتكرر.
   */
  function saveRow(tab, id, data) {
    if (S.demo) {
      return Promise.resolve({ ok: true, id: id || uid() });
    }
    return apiSave(tab, id, data).then(function (res) {
      if (!res || !res.ok) { throw new Error((res && res.error) || "net"); }
      return res;
    });
  }
  function deleteRow(tab, id) {
    if (S.demo) {
      S.rows[tab] = (S.rows[tab] || []).filter(function (r) { return String(r.id) !== String(id); });
      demoSave();
      return Promise.resolve({ ok: true });
    }
    return apiDel(tab, id).then(function (res) {
      if (!res || !res.ok) { throw new Error((res && res.error) || "net"); }
      return res;
    });
  }

  /* ---------- الراوتر ---------- */
  var FAB_LABEL = {
    follow: "", home: "إضافة", clients: "عميل", tasks: "مهمة", posts: "منشور",
    replies: "رد", money: "حركة", reports: "", pages: "صفحة", ai: "", attendance: "", team: ""
  };
  function go(screen) {
    if (!can("tab", screen)) { screen = "home"; }
    S.screen = screen;
    $$(".screen").forEach(function (el) {
      el.hidden = el.getAttribute("data-screen") !== screen;
    });
    $$("#tabs a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-tab") === screen);
    });
    var fab = $("#fab");
    var label = FAB_LABEL[screen];
    if (label === "") { fab.hidden = true; }
    else {
      fab.hidden = false;
      $("#fabLabel").textContent = label;
    }
    renderScreen(screen);
    window.scrollTo(0, 0);
  }
  function routeFromHash() {
    var h = (location.hash || "#follow").replace("#", "");
    if (!FAB_LABEL.hasOwnProperty(h)) { h = "home"; }
    go(h);
  }

  /* ---------- تصدير للنطاق ---------- */
  window.MASAR = {
    CFG: CFG, CUR: CUR, SCHEMA: SCHEMA, TABLES: TABLES, STATUSES: STATUSES, S: S,
    STAGES: STAGES, SOURCES: SOURCES, PRIORITIES: PRIORITIES, POST_KINDS: POST_KINDS, POST_STATUS: POST_STATUS, MONEY_KINDS: MONEY_KINDS, ASSIGNEES: ASSIGNEES,
    $: $, $$: $$, esc: esc, num: num, money: money, pad: pad, toISO: toISO, todayISO: todayISO,
    fromISO: fromISO, addDays: addDays, daysBetween: daysBetween, fmtDate: fmtDate, fmtDateShort: fmtDateShort,
    relDays: relDays, arNum: arNum, isTrue: isTrue, uid: uid, toast: toast, arr: arr, sortBy: sortBy,
    balanceOf: balanceOf, clientsWithDebt: clientsWithDebt, debtTotal: debtTotal, isStale: isStale, normUrl: normUrl,
    openTasks: openTasks, todayTasks: todayTasks, pendingReplies: pendingReplies,
    monthKey: monthKey, thisMonth: thisMonth, monthRows: monthRows, moneyIn: moneyIn, moneyOut: moneyOut,
    apiOn: apiOn, apiLogin: apiLogin, apiCall: apiCall, loadAll: loadAll, saveRow: saveRow, deleteRow: deleteRow,
    assignees: assignees, staffNames: staffNames,
    persist: function () { if (S.demo) { demoSave(); } },
    PERMS: PERMS, can: can, perms: perms,
    waNumber: waNumber, setWaNumber: setWaNumber, waLink: waLink, waDigits: waDigits, waIntl: waIntl,
    demoReset: demoReset, go: go, routeFromHash: routeFromHash
  };
})();
