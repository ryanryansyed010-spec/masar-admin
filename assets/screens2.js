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
      "</div></div>";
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
        { k: "title", label: "المنشور", type: "text", required: true, ph: "عن إيه المنشور" },
        { k: "kind", label: "النوع", type: "select", options: M.POST_KINDS },
        { k: "status", label: "الحالة", type: "select", options: M.POST_STATUS },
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

  function renderAi() {
    var rows = aiRows();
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
              ? '<div style="padding:0 14px 12px"><div style="background:var(--ok-soft);border:1px solid #cfe8da;border-radius:12px;padding:11px 12px;font-size:12.5px;line-height:1.9;white-space:pre-wrap;color:#14603f">' + esc(r.reply) + "</div></div>"
              : '<div style="padding:0 14px 12px"><p class="tiny">مستني رد المساعد.</p></div>') +
            "</div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش طلبات لسه</b>اكتب طلبك فوق وابعته.</div>';

    var btn = $("#aiSend");
    if (btn && !btn.__wired) {
      btn.__wired = true;
      btn.addEventListener("click", sendAi);
    }
  }

  function sendAi() {
    var box = $("#aiAsk");
    var ask = String(box.value || "").trim();
    if (ask.length < 3) { M.toast("اكتب طلبك الأول"); return; }
    var btn = $("#aiSend");
    btn.disabled = true;
    var data = {
      date: M.todayISO(),
      ask: ask,
      by: (M.S.role === "staff" ? "موظف" : "مالك"),
      status: "جديد",
      reply: ""
    };
    UI.addOrUpdate("ai", "", data, "الطلب اتبعت — الرد بييجي من المساعد").then(function () {
      box.value = "";
      btn.disabled = false;
    }).catch(function () { btn.disabled = false; });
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
    renderAi: renderAi,
    calMonthParts: calMonthParts
  };
})();
