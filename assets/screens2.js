/* ============================================================
   مسار — لوحة الإدارة
   الجزء الثالث: المنشورات، الردود، الفلوس، التقارير، الصفحات
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR;
  var UI = window.MASAR_UI;
  var S = M.S, $ = M.$, esc = M.esc, money = M.money, num = M.num;

  /* ================= المنشورات ================= */
  var DOW = ["السبت", "الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة"];

  function calMonthParts() {
    var ym = S.calMonth || M.thisMonth();
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
    return { y: y, m: m, key: ym };
  }

  function postsOn(iso) {
    return M.arr("posts").filter(function (p) { return String(p.date || "").slice(0, 10) === iso; });
  }

  function renderPosts() {
    var p = calMonthParts();
    var first = new Date(p.y, p.m - 1, 1);
    var last = new Date(p.y, p.m, 0);
    var title = first.toLocaleDateString("ar-EG-u-nu-latn", { month: "long", year: "numeric" });
    $("#calTitle").textContent = title;

    if (!S.calSel || String(S.calSel).slice(0, 7) !== p.key) {
      var today = M.todayISO();
      S.calSel = (today.slice(0, 7) === p.key) ? today : M.toISO(first);
    }

    var html = DOW.map(function (d) { return '<div class="cal-dow">' + esc(d) + "</div>"; }).join("");
    var startCol = (first.getDay() + 1) % 7;
    for (var i = 0; i < startCol; i++) { html += '<div class="cal-d out"></div>'; }
    for (var day = 1; day <= last.getDate(); day++) {
      var iso = M.toISO(new Date(p.y, p.m - 1, day));
      var has = postsOn(iso).length;
      var cls = "cal-d" + (iso === M.todayISO() ? " today" : "") + (has ? " has" : "") + (iso === S.calSel ? " sel" : "");
      html += '<div class="' + cls + '" data-day="' + iso + '">' + M.arNum(day) + (has ? '<span class="dot"></span>' : "") + "</div>";
    }
    $("#calGrid").innerHTML = html;

    var dayPosts = M.sortBy(postsOn(S.calSel), "client", "asc");
    $("#dayHead").textContent = "منشورات " + M.fmtDate(S.calSel);
    $("#dayList").innerHTML = dayPosts.length
      ? dayPosts.map(postCard).join("")
      : '<div class="empty"><b>مفيش منشورات في اليوم ده</b>دوس «＋ منشور» وتضيف واحد.</div>';

    var monthPosts = M.arr("posts").filter(function (x) {
      return M.monthKey(x.date) === p.key && String(x.date || "").slice(0, 10) !== S.calSel;
    });
    monthPosts = M.sortBy(monthPosts, "date", "desc");
    $("#monthHead").textContent = monthPosts.length ? "باقي منشورات الشهر" : "منشورات الشهر";
    $("#monthList").innerHTML = monthPosts.length
      ? monthPosts.map(postCard).join("")
      : '<div class="empty">مفيش منشورات تانية في الشهر ده.</div>';
  }

  function postCard(p) {
    var pub = M.isTrue(p.published);
    var ready = !pub && String(p.status || "") === "جاهز";
    var actions = ready
      ? '<div class="post-actions"><button class="btn btn-primary btn-sm" type="button" data-copy-post="' + esc(p.id) + '">انسخ المنشور</button></div>'
      : "";
    return '<div class="block" style="margin-bottom:9px"><div class="row" data-open="post" data-id="' + esc(p.id) + '" style="border-bottom:0">' +
      '<div class="row-main">' +
      '<div class="row-t">' + esc(p.title || "منشور") + "</div>" +
      '<div class="row-s">' + esc(p.client || "بدون عميل") + " · " + esc(M.fmtDateShort(p.date)) + "</div>" +
      '<div class="row-s" style="margin-top:3px">وصول ' + esc(num(p.reach).toLocaleString("ar-EG-u-nu-latn")) +
      " · تفاعل " + esc(num(p.eng).toLocaleString("ar-EG-u-nu-latn")) + " · ردود " + esc(num(p.replies).toLocaleString("ar-EG-u-nu-latn")) + "</div>" +
      "</div>" +
      '<div class="row-end"><span class="chip ' + (pub ? "ok" : "warn") + '">' + (pub ? "اتنشر" : "لسه") + "</span>" +
      (p.kind ? '<span class="chip">' + esc(p.kind) + "</span>" : "") +
      (p.status ? '<span class="chip">' + esc(p.status) + "</span>" : "") + "</div>" +
      "</div>" + actions + "</div>";
  }

  function postSheet(p) {
    var isNew = !p;
    p = p || { date: S.calSel || M.todayISO(), published: false, reach: 0, eng: 0, replies: 0 };
    var names = M.arr("clients").map(function (c) { return c.name; });
    UI.openSheet({
      title: isNew ? "منشور جديد" : "تعديل منشور",
      okLabel: isNew ? "أضف المنشور" : "حفظ",
      note: "أرقام الوصول والتفاعل والردود بتكتبها إنت من صفحة فيسبوك. مفيش سحب تلقائي.",
      fields: [
        { k: "client", label: "العميل", type: "select", options: [""].concat(names) },
        { k: "page", label: "الصفحة", type: "select", options: [""].concat(M.arr("pages").map(function (p) { return p.name; })) },
        { k: "title", label: "نص المنشور", type: "textarea", required: true, ph: "اكتب نص المنشور كامل" },
        { k: "kind", label: "النوع", type: "select", options: M.POST_KINDS },
        { k: "status", label: "الحالة", type: "select", options: M.POST_STATUS },
        { k: "assignee", label: "مكلّف بيه", type: "select", options: M.assignees() },
        { k: "date", label: "التاريخ", type: "date" },
        { k: "link", label: "رابط المنشور", type: "text", ph: "بعد النشر" },
        { k: "published", label: "اتنشر؟", type: "check", checkLabel: "أيوه اتنشر" },
        { k: "reach", label: "وصول", type: "number", ph: "0" },
        { k: "eng", label: "تفاعل", type: "number", ph: "0" },
        { k: "replies", label: "ردود", type: "number", ph: "0", hint: "الأرقام دي إدخال يدوي منك." }
      ],
      values: p,
      onSave: function (d) {
        d.published = !!d.published;
        if (d.published && String(d.status || "") !== "منشور") { d.status = "منشور"; }
        UI.addOrUpdate("posts", isNew ? "" : p.id, d, isNew ? "المنشور اتضاف" : "اتحفظ");
      },
      onDelete: isNew ? null : function () {
        M.deleteRow("posts", p.id).then(function () {
          S.rows.posts = M.arr("posts").filter(function (x) { return String(x.id) !== String(p.id); });
          M.toast("اتمسح");
          UI.closeSheet();
          renderPosts();
        });
      }
    });
  }

  /* ================= الردود ================= */
  function renderReplies() {
    var pend = M.sortBy(M.arr("replies").filter(function (r) { return !M.isTrue(r.answered); }), "date", "asc");
    $("#pendingList").innerHTML = pend.length
      ? pend.map(function (r) {
          return '<div class="block" style="margin-bottom:9px"><div class="row" data-open="reply" data-id="' + esc(r.id) + '" style="border-bottom:0">' +
            '<span class="check" data-answer="' + esc(r.id) + '" title="اترد">✓</span>' +
            '<div class="row-main">' +
            '<div class="row-t">' + esc(r.client || "بدون اسم") + "</div>" +
            '<div class="row-s">' + esc(r.text || "") + "</div>" +
            '<div class="row-s" style="margin-top:3px">' + esc(r.platform || "") + " · " + esc(M.relDays(r.date)) + "</div>" +
            "</div></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش ردود معلقة</b>كل اللي وصلك اترد عليه.</div>';

    var tpl = M.arr("templates");
    $("#tplList").innerHTML = tpl.length
      ? tpl.map(function (t) {
          return '<div class="tpl"><div class="tpl-h"><b>' + esc(t.name || "قالب") + "</b>" +
            '<button class="btn btn-ghost btn-sm" type="button" data-copy="' + esc(t.id) + '">انسخ</button></div>' +
            '<div class="tpl-t" data-open="template" data-id="' + esc(t.id) + '">' + esc(t.text || "") + "</div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش قوالب</b>دوس «＋ رد» وتضيف قالب.</div>';
  }

  function replySheet(r) {
    var isNew = !r;
    r = r || { date: M.todayISO(), answered: false, platform: "فيسبوك" };
    var names = M.arr("clients").map(function (c) { return c.name; });
    UI.openSheet({
      title: isNew ? "رد معلق جديد" : "تعديل الرد",
      okLabel: isNew ? "أضف" : "حفظ",
      note: "سجّل الرسالة اللي مستنية رد، واقفلها لما ترد.",
      fields: [
        { k: "client", label: "اسم العميل", type: "select", options: [""].concat(names) },
        { k: "platform", label: "المنصة", type: "select", options: ["فيسبوك", "واتساب", "إنستجرام", "تيك توك", "مكالمة", "تاني"] },
        { k: "text", label: "نص الرسالة", type: "textarea", required: true, ph: "الرسالة اللي وصلته" },
        { k: "date", label: "تاريخ الرسالة", type: "date" },
        { k: "assignee", label: "مكلّف بيه", type: "select", options: M.assignees() },
        { k: "answered", label: "اترد؟", type: "check", checkLabel: "أيوه رديت" }
      ],
      values: r,
      onSave: function (d) {
        d.answered = !!d.answered;
        UI.addOrUpdate("replies", isNew ? "" : r.id, d, isNew ? "اتضاف" : "اتحفظ");
      },
      onDelete: isNew ? null : function () {
        M.deleteRow("replies", r.id).then(function () {
          S.rows.replies = M.arr("replies").filter(function (x) { return String(x.id) !== String(r.id); });
          M.toast("اتمسح");
          UI.closeSheet();
          renderReplies();
          renderBadges2();
        });
      }
    });
  }

  function templateSheet(t) {
    var isNew = !t;
    var ro = !M.can("write", "templates");
    t = t || {};
    UI.openSheet({
      readOnly: ro,
      title: ro ? "القالب" : (isNew ? "قالب جديد" : "تعديل قالب"),
      okLabel: isNew ? "أضف القالب" : "حفظ",
      fields: [
        { k: "name", label: "اسم القالب", type: "text", required: true, ph: "عرض سعر، متابعة…" },
        { k: "text", label: "النص", type: "textarea", required: true, ph: "اكتب نص الرد" }
      ],
      values: t,
      onSave: function (d) { UI.addOrUpdate("templates", isNew ? "" : t.id, d, isNew ? "القالب اتضاف" : "اتحفظ"); },
      onDelete: isNew ? null : function () {
        M.deleteRow("templates", t.id).then(function () {
          S.rows.templates = M.arr("templates").filter(function (x) { return String(x.id) !== String(t.id); });
          M.toast("اتمسح");
          UI.closeSheet();
          renderReplies();
        });
      }
    });
  }

  function markAnswered(id) {
    var r = null;
    M.arr("replies").forEach(function (x) { if (String(x.id) === String(id)) { r = x; } });
    if (!r) { return; }
    M.saveRow("replies", id, { answered: true }).then(function () {
      r.answered = true;
      M.persist();
      renderReplies();
      renderBadges2();
      M.toast("اتقفل ✓");
    }).catch(function () { M.toast("مش راضي يحفظ دلوقتي."); });
  }

  /* ================= الفلوس ================= */
  function renderMoney() {
    var ym = M.thisMonth();
    var rows = M.monthRows(ym);
    var inM = M.moneyIn(rows), outM = M.moneyOut(rows);
    $("#moneyStats").innerHTML = [
      { v: money(inM), l: "دخل الشهر", c: "ok" },
      { v: money(outM), l: "خارج الشهر", c: "bad" },
      { v: money(inM - outM), l: "صافي الشهر", c: "" },
      { v: money(M.debtTotal()), l: "مستحق على العملاء", c: "bad" }
    ].map(function (x) {
      return '<div class="stat ' + x.c + '"><b>' + esc(x.v) + "</b><span>" + esc(x.l) + "</span></div>";
    }).join("");

    var clientRows = M.sortBy(M.arr("clients").slice(), "name", "asc");
    $("#clientBalances").innerHTML = clientRows.length
      ? '<table class="tbl"><thead><tr><th>العميل</th><th>السعر</th><th>اتدفع</th><th>الباقي</th></tr></thead><tbody>' +
        clientRows.map(function (c) {
          var balance = M.balanceOf(c);
          return '<tr><td>' + esc(c.name || "بدون اسم") + '</td><td>' + esc(money(c.price)) +
            '</td><td>' + esc(money(c.paid)) + '</td><td><b class="' + (balance > 0 ? 'amount out' : 'amount in') + '">' +
            esc(money(balance)) + '</b></td></tr>';
        }).join("") + '</tbody></table>'
      : '<div class="empty">مفيش عملاء مسجلين.</div>';

    var byKind = {};
    M.arr("money").forEach(function (m) {
      if (String(m.dir) !== "خارج") { return; }
      var k = String(m.kind || "غير كده");
      byKind[k] = (byKind[k] || 0) + num(m.amount);
    });
    var kindKeys = Object.keys(byKind).sort(function (a, b) { return byKind[b] - byKind[a]; });
    $("#moneyKinds").innerHTML = kindKeys.length
      ? '<table class="tbl"><thead><tr><th>نوع المصروف</th><th>الإجمالي</th></tr></thead><tbody>' +
        kindKeys.map(function (k) {
          return "<tr><td>" + esc(k) + "</td><td><b>" + esc(money(byKind[k])) + "</b></td></tr>";
        }).join("") + "</tbody></table>"
      : '<p class="empty">مفيش مصاريف مسجلة.</p>';

    var all = M.sortBy(M.arr("money"), "date", "desc");
    if (!all.length) {
      $("#moneyList").innerHTML = '<div class="empty"><b>مفيش حركة فلوس</b>دوس «＋ حركة» وتسجّل أول دخل أو خارج.</div>';
      return;
    }
    var groups = {};
    all.forEach(function (m) { (groups[M.monthKey(m.date)] = groups[M.monthKey(m.date)] || []).push(m); });
    var keys = Object.keys(groups).sort().reverse();
    $("#moneyList").innerHTML = keys.map(function (k) {
      var d = M.fromISO(k + "-01");
      var head = d ? d.toLocaleDateString("ar-EG-u-nu-latn", { month: "long", year: "numeric" }) : k;
      var list = groups[k];
      var tin = M.moneyIn(list), tout = M.moneyOut(list);
      return '<div class="block" style="margin-bottom:10px">' +
        '<div class="block-h"><h2>' + esc(head) + '</h2><span class="tiny">داخل ' + esc(money(tin)) + " · خارج " + esc(money(tout)) + "</span></div>" +
        '<div class="block-b">' + list.map(function (m) {
          var isIn = String(m.dir) === "داخل";
          return '<div class="row" data-open="money" data-id="' + esc(m.id) + '">' +
            '<div class="row-main"><div class="row-t">' + esc(m.reason || (isIn ? "دخل" : "خارج")) + "</div>" +
            '<div class="row-s">' + esc(M.fmtDateShort(m.date)) + (m.client ? " · " + esc(m.client) : "") + "</div></div>" +
            '<div class="row-end"><span class="amount ' + (isIn ? "in" : "out") + '">' + (isIn ? "+" : "−") + esc(money(m.amount)) + "</span></div></div>";
        }).join("") + "</div></div>";
    }).join("");
  }

  function moneySheet(m) {
    var isNew = !m;
    m = m || { date: M.todayISO(), dir: "داخل", amount: 0 };
    var names = M.arr("clients").map(function (c) { return c.name; });
    UI.openSheet({
      title: isNew ? "حركة فلوس" : "تعديل حركة",
      okLabel: isNew ? "أضف" : "حفظ",
      fields: [
        { k: "date", label: "التاريخ", type: "date" },
        { k: "dir", label: "داخل/خارج", type: "select", options: ["داخل", "خارج"] },
        { k: "amount", label: "المبلغ", type: "number", required: true, ph: "0" },
        { k: "kind", label: "نوع المصروف", type: "select", options: [""].concat(M.MONEY_KINDS), hint: "للمصروف بس. الدخل سيبه فاضي." },
        { k: "reason", label: "السبب", type: "text", ph: "مقدم، دفعة، اشتراك…" },
        { k: "client", label: "العميل", type: "select", options: [""].concat(names) }
      ],
      values: m,
      onSave: function (d) { UI.addOrUpdate("money", isNew ? "" : m.id, d, isNew ? "اتسجلت" : "اتحفظ"); },
      onDelete: isNew ? null : function () {
        M.deleteRow("money", m.id).then(function () {
          S.rows.money = M.arr("money").filter(function (x) { return String(x.id) !== String(m.id); });
          M.toast("اتمسح");
          UI.closeSheet();
          renderMoney();
        });
      }
    });
  }

  /* ================= التقارير ================= */
  function renderReports() {
    var ym = M.thisMonth();
    var rows = M.monthRows(ym);
    var inM = M.moneyIn(rows);
    var inAll = M.moneyIn(M.arr("money"));
    var outAll = M.moneyOut(M.arr("money"));

    var perClient = {};
    M.arr("money").forEach(function (m) {
      if (String(m.dir) !== "داخل") { return; }
      var k = m.client || "بدون عميل";
      perClient[k] = perClient[k] || { sum: 0, n: 0 };
      perClient[k].sum += num(m.amount);
      perClient[k].n += 1;
    });
    var pc = Object.keys(perClient).map(function (k) { return { name: k, sum: perClient[k].sum, n: perClient[k].n }; });
    pc = pc.sort(function (a, b) { return b.sum - a.sum; });

    var months = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      var key = M.toISO(d).slice(0, 7);
      var mr = M.monthRows(key);
      months.push({ key: key, label: d.toLocaleDateString("ar-EG-u-nu-latn", { month: "long" }), in: M.moneyIn(mr), out: M.moneyOut(mr) });
    }
    var maxIn = Math.max.apply(null, months.map(function (x) { return x.in; }).concat([1]));

    var html = "";
    html += '<div class="card"><h3>الشهر ده</h3><div class="stats">' +
      '<div class="stat ok"><b>' + esc(money(inM)) + "</b><span>دخل الشهر</span></div>" +
      '<div class="stat bad"><b>' + esc(money(M.debtTotal())) + "</b><span>مستحق على العملاء</span></div>" +
      '<div class="stat"><b>' + esc(money(inAll - outAll)) + "</b><span>الصافي الكلي</span></div>" +
      "</div></div>";

    html += '<div class="card"><h3>دخل كل عميل</h3>';
    html += pc.length
      ? '<table class="tbl"><thead><tr><th>العميل</th><th>الدخل</th><th>حركات</th></tr></thead><tbody>' +
        pc.map(function (x) {
          return "<tr><td>" + esc(x.name) + "</td><td><b>" + esc(money(x.sum)) + "</b></td><td>" + esc(x.n) + "</td></tr>";
        }).join("") + "</tbody></table>"
      : '<p class="empty">مفيش دخل مسجل لسه.</p>';
    html += "</div>";

    html += '<div class="card"><h3>آخر ٦ شهور</h3><table class="tbl"><thead><tr><th>الشهر</th><th>داخل</th><th></th><th>خارج</th></tr></thead><tbody>' +
      months.map(function (x) {
        var w = Math.round((x.in / maxIn) * 100);
        return "<tr><td>" + esc(x.label) + "</td><td><b>" + esc(money(x.in)) + '</b></td><td><div class="bar"><i style="width:' + w + '%"></i></div></td><td class="muted">' + esc(money(x.out)) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p class="tiny" style="margin-top:8px">الأرقام دي من الشيت بس: حركات تبويب «فلوس».</p></div>';

    $("#reportBody").innerHTML = html;
  }

  /* ================= الصفحات ================= */
  function renderPages() {
    var list = M.arr("pages");
    $("#pagesList").innerHTML = list.length
      ? list.map(function (p) {
          return '<div class="block" style="margin-bottom:9px"><div class="row" data-open="page" data-id="' + esc(p.id) + '" style="border-bottom:0">' +
            '<div class="row-main"><div class="row-t">' + esc(p.name || "صفحة") + "</div>" +
            '<div class="row-s" dir="ltr" style="text-align:right">' + esc(p.url || "") + "</div>" +
            '<div class="row-s" style="margin-top:3px">' + esc(p.platform || "") + "</div></div>" +
            '<div class="row-end"><span class="chip ' + (M.isTrue(p.active) ? "ok" : "") + '">' + (M.isTrue(p.active) ? "مفعلة" : "مقفولة") + "</span></div>" +
            "</div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش صفحات</b>دوس «＋ صفحة» وتسجّل صفحتك الأولى.</div>';
  }

  function pageSheet(p) {
    var isNew = !p;
    var ro = !M.can("write", "pages");
    p = p || { active: true, platform: "فيسبوك" };
    UI.openSheet({
      readOnly: ro,
      title: ro ? "بيانات الصفحة" : (isNew ? "صفحة جديدة" : "تعديل صفحة"),
      okLabel: isNew ? "أضف" : "حفظ",
      note: ro ? "عرض بس: إضافة الصفحات وتعديلها للمالك." : "ده تخزين بيانات بس. مفيش ربط فعلي بفيسبوك ومفيش سحب أرقام.",
      fields: [
        { k: "name", label: "اسم الصفحة", type: "text", required: true },
        { k: "url", label: "الرابط", type: "text", ph: "https://…" },
        { k: "platform", label: "المنصة", type: "select", options: ["فيسبوك", "إنستجرام", "تيك توك", "تليجرام", "واتساب", "تاني"] },
        { k: "active", label: "مفعلة؟", type: "check", checkLabel: "أيوه شغالة" }
      ],
      values: p,
      onSave: function (d) {
        d.active = !!d.active;
        UI.addOrUpdate("pages", isNew ? "" : p.id, d, isNew ? "اتضافت" : "اتحفظ");
      },
      onDelete: isNew ? null : function () {
        M.deleteRow("pages", p.id).then(function () {
          S.rows.pages = M.arr("pages").filter(function (x) { return String(x.id) !== String(p.id); });
          M.toast("اتمسح");
          UI.closeSheet();
          renderPages();
        });
      }
    });
  }

  /* ================= الذكاء (طابور طلبات وردود) ================= */
  function aiRows() {
    var role = M.S.role || "owner";
    var rows = M.arr("ai").slice();
    if (role !== "owner") {
      // الموظف بيشوف طلباته هو بس
      rows = rows.filter(function (r) { return String(r.by || "") === "موظف"; });
    }
    return M.sortBy(rows, "date", "desc");
  }

  /* ---------- الذكاء: Gemini عن طريق Apps Script ---------- */
  var aiReady = null;

  function aiStatusCard() {
    var box = $("#aiStatus");
    if (!box) { return; }
    if (aiReady === null) {
      box.innerHTML = '<div class="card" style="padding:14px"><p class="tiny">بنسأل على إعداد الذكاء…</p></div>';
      return;
    }
    if (aiReady) {
      box.innerHTML = '<div class="card" style="padding:14px;background:var(--ok-soft);border-color:#cfe8da">' +
        '<b style="color:#14603f">الذكاء متوصل</b>' +
        '<p class="tiny" style="margin-top:4px">الطلب بيروح لـ Gemini من Apps Script، والمفتاح محفوظ في Script Properties — مش في الصفحة ولا في الريبو.</p></div>';
    } else {
      box.innerHTML = '<div class="card" style="padding:14px;background:var(--warn-soft);border-color:#f0dcae">' +
        '<b style="color:var(--warn)">الإعداد ناقص</b>' +
        '<p class="tiny" style="margin-top:4px">مفتاح Gemini لسه مش متحفظ في Apps Script، فزرار الذكاء مش هيشتغل. باقي اللوحة شغال عادي. ' +
        'عشان تظبّطه: Apps Script ← Project Settings ← Script Properties ← ضيف <code>GEMINI_API_KEY</code> بالمفتاح من Google AI Studio، وبعدها Deploy لنسخة جديدة.</p></div>';
    }
  }

  function askAiStatus() {
    if (!M.apiOn()) { aiReady = false; return Promise.resolve(false); }
    return M.apiCall("aiStatus", {}).then(function (res) {
      aiReady = !!(res && res.ok && res.ready);
      return aiReady;
    }, function () { aiReady = false; return false; });
  }

  function aiHistory() {
    return M.sortBy(M.arr("ai"), "date", "desc");
  }

  function wireAiKey() {
    var card = $("#aiKeyCard");
    if (!card) { return; }
    if ((M.S.role || "owner") !== "owner") { card.hidden = true; return; }
    var btn = $("#aiKeySave"), inp = $("#aiKeyInput"), msg = $("#aiKeyMsg");
    if (!btn || btn.__wired) { return; }
    btn.__wired = true;
    function say(t, ok) {
      if (!msg) { return; }
      msg.textContent = t;
      msg.style.color = ok ? "#14603f" : "var(--bad)";
    }
    btn.addEventListener("click", function () {
      var v = String((inp && inp.value) || "").trim();
      if (v.length < 20) { say("المفتاح قصير — الصقه كامل من Google AI Studio.", false); return; }
      if (!M.apiOn()) { say("اللوحة مش مربوطة بـ Apps Script.", false); return; }
      say("بنسجّل المفتاح…", true);
      M.apiCall("aiKey", { key: v }).then(function (res) {
        if (res && res.ok) {
          if (inp) { inp.value = ""; }
          aiReady = true; aiStatusCard();
          say("تم. المفتاح اتحفظ والذكاء شغال.", true);
          M.toast("المفتاح اتحفظ ✓");
        } else if (res && res.error === "forbidden") {
          say("الباب ده للمالك بس.", false);
        } else if (res && res.error === "short") {
          say("المفتاح قصير — الصقه كامل.", false);
        } else if (res && res.error === "auth") {
          say("الجلسة خلصت — اعمل دخول تاني.", false);
        } else {
          say("مش عارف أحفظ المفتاح دلوقتي.", false);
        }
      }, function () { say("مش قادرين نوصل للسكربت دلوقتي.", false); });
    });
  }

  function renderAi() {
    aiStatusCard();
    wireAiKey();
    var rows = aiHistory();
    $("#aiList").innerHTML = rows.length
      ? rows.map(function (r) {
          var done = String(r.status || "") === "تم";
          return '<div class="block" style="margin-bottom:9px">' +
            '<div class="block-h" style="gap:8px">' +
            '<h2 style="font-size:13px">' + esc(M.fmtDate(r.date)) + " · " + esc(r.by || "") + "</h2>" +
            '<span class="chip ' + (done ? "ok" : "warn") + '">' + esc(done ? "تم" : "جديد") + "</span></div>" +
            '<div class="block-b"><div class="row" style="cursor:default">' +
            '<div class="row-main"><div class="row-t" style="white-space:normal;line-height:1.75">' + esc(r.ask || "") + "</div></div></div>" +
            (done && r.reply
              ? '<div style="padding:0 14px 12px"><div style="background:var(--ok-soft);border:1px solid #cfe8da;border-radius:12px;padding:11px 12px;font-size:12.5px;line-height:1.9;white-space:pre-wrap;color:#14603f">' + esc(r.reply) + "</div>" +
                '<button class="btn btn-ghost btn-sm" type="button" data-copyai="' + esc(r.id) + '" style="margin-top:8px">انسخ الرد</button></div>'
              : '<div style="padding:0 14px 12px"><p class="tiny">مستني رد المساعد.</p></div>') +
            "</div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش طلبات لسه</b>اختار نوع الطلب من فوق.</div>';

    M.$$("[data-ai]").forEach(function (b) {
      if (b.__wired) { return; }
      b.__wired = true;
      b.addEventListener("click", function () {
        if (aiReady === false) { M.toast("الإعداد ناقص: مفتاح Gemini مش متحفظ في Apps Script."); }
        openAiSheet(b.getAttribute("data-ai"));
      });
    });
    M.$$("[data-copyai]").forEach(function (b) {
      if (b.__wired) { return; }
      b.__wired = true;
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-copyai"), txt = "";
        aiHistory().forEach(function (r) { if (String(r.id) === String(id)) { txt = String(r.reply || ""); } });
        UI.copyText(txt).then(function (ok) { M.toast(ok ? "اتنسخ" : "مش قدرنا ننسخ"); });
      });
    });
    if (aiReady === null) { askAiStatus().then(aiStatusCard); }
  }

  var AI_KINDS = {
    reply: { label: "رد جاهز لعميل", hint: "اكتب رد على رسالة عميل مستنية" },
    post: { label: "منشور", hint: "منشور جديد لعميل" },
    follow: { label: "متابعة", hint: "رسالة متابعة تقفل الشغل أو الفلوس" }
  };

  function openAiSheet(kind) {
    var k = AI_KINDS[kind] || AI_KINDS.reply;
    var names = M.arr("clients").map(function (c) { return c.name; });
    UI.openSheet({
      title: "الذكاء · " + k.label,
      okLabel: "اكتبه",
      note: "المساعد بيقرا بيانات العميل ومهامه ورسايله من الشيت ويكتب النص. " + k.hint + ".",
      fields: [
        { k: "target", label: "العميل", type: "select", options: [""].concat(names) },
        { k: "note", label: "ملاحظة (اختياري)", type: "textarea", ph: "مثال: عايز الرد يذكر إن التسليم الأسبوع الجاي" }
      ],
      values: { target: S.aiTarget || "" },
      onSave: function (d) {
        S.aiTarget = d.target;
        UI.closeSheet();
        runAi(kind, d.target, d.note);
      }
    });
  }

  function runAi(kind, target, note) {
    var out = $("#aiOut");
    out.innerHTML = '<div class="card" style="padding:16px"><p class="tiny">بيكتب…</p></div>';
    out.hidden = false;
    if (!M.apiOn()) {
      out.innerHTML = '<div class="card" style="padding:16px;background:var(--warn-soft);border-color:#f0dcae">' +
        '<b style="color:var(--warn)">الإعداد ناقص</b><p class="tiny" style="margin-top:4px">الذكاء بيشتغل بعد ربط اللوحة بـ Apps Script وتحط مفتاح Gemini في Script Properties.</p></div>';
      return;
    }
    M.apiCall("aiRun", { kind: kind, target: target, note: note }).then(function (res) {
      if (!res || !res.ok) {
        var msg = "مش عارف يكتب دلوقتي.";
        if (res && res.error === "nokey") { aiReady = false; aiStatusCard(); msg = "الإعداد ناقص: مفتاح Gemini مش متحفظ في Apps Script."; }
        else if (res && res.error === "limit") { msg = res.message || "الحد اليومي خلص."; }
        else if (res && res.error === "key") { msg = "المفتاح مش راضي يشتغل: " + (res.message || ""); }
        else if (res && res.error === "gemini") { msg = "Gemini مش راضي يرد: " + (res.message || ""); }
        else if (res && res.message) { msg = res.message; }
        out.innerHTML = '<div class="card" style="padding:16px;background:var(--bad-soft);border-color:#f3cdc9"><b style="color:var(--bad)">' + esc(msg) + "</b></div>";
        return;
      }
      aiReady = true;
      showAiResult(res, target);
      M.loadAll().then(function () { renderAi(); }, function () {});
    }, function () {
      out.innerHTML = '<div class="card" style="padding:16px;background:var(--bad-soft);border-color:#f3cdc9"><b style="color:var(--bad)">مش قادرين نوصل للسكربت دلوقتي.</b></div>';
    });
  }

  function showAiResult(res, target) {
    var txt = String(res.text || "");
    var out = $("#aiOut");
    out.innerHTML = '<div class="card" style="padding:14px">' +
      '<div class="block-h" style="gap:8px"><h2 style="font-size:13px">اللي كتبه المساعد</h2><span class="chip ok">' + esc(res.model || "Gemini") + "</span></div>" +
      '<div id="aiText" style="white-space:pre-wrap;line-height:1.95;font-size:13.5px;margin:10px 0">' + esc(txt) + "</div>" +
      '<div style="display:flex;flex-wrap:wrap;gap:7px">' +
      '<button class="btn btn-ghost btn-sm" type="button" id="aiCopy">انسخ</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="aiToReply">حطه في الردود</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="aiToPost">سجله كمنشور</button>' +
      "</div></div>";
    out.hidden = false;
    $("#aiCopy").addEventListener("click", function () {
      UI.copyText(txt).then(function (ok) { M.toast(ok ? "اتنسخ" : "مش قدرنا ننسخ"); });
    });
    $("#aiToReply").addEventListener("click", function () {
      UI.addOrUpdate("replies", "", {
        client: target || "", platform: "واتساب", text: txt, date: M.todayISO(),
        answered: false, assignee: "المالك"
      }, "الرد اتحفظ في الردود المعلقة");
    });
    $("#aiToPost").addEventListener("click", function () {
      UI.addOrUpdate("posts", "", {
        client: target || "", title: txt.split("\n")[0].slice(0, 70), date: M.todayISO(),
        published: false, reach: 0, eng: 0, replies: 0, kind: "تصميم", status: "جاهز",
        link: "", page: "", assignee: "المالك"
      }, "المنشور اتحفظ كمسودة");
    });
  }

  function renderBadges2() {
    var n = M.pendingReplies().length;
    var el = $("#tabRepliesN");
    el.textContent = n;
    el.hidden = !n;
  }

  window.MASAR_UI2 = {
    renderPosts: renderPosts, postSheet: postSheet, renderReplies: renderReplies, replySheet: replySheet,
    templateSheet: templateSheet, markAnswered: markAnswered, renderMoney: renderMoney, moneySheet: moneySheet,
    renderReports: renderReports, renderPages: renderPages, pageSheet: pageSheet, renderBadges2: renderBadges2,
    renderAi: renderAi, runAi: runAi, askAiStatus: askAiStatus,
    calMonthParts: calMonthParts
  };
})();
