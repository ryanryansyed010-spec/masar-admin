/* ============================================================
   مسار — لوحة الإدارة
   الجزء الخامس: مركز المتابعة، سجل التواصل، الدفعات، كشف الحساب
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR;
  var UI = window.MASAR_UI;
  var S = M.S, $ = M.$, esc = M.esc, money = M.money, num = M.num;

  /* ---------- أدوات ---------- */
  function clientByName(name) {
    var out = null;
    M.arr("clients").forEach(function (c) { if (String(c.name) === String(name)) { out = c; } });
    return out;
  }
  function contactsOf(name) {
    return M.sortBy(M.arr("contacts").filter(function (k) {
      return String(k.client || "") === String(name);
    }), "date", "desc");
  }
  function priorityCls(p) {
    var v = String(p || "");
    return v === "عاجل" ? "bad" : (v === "متوسط" ? "warn" : "");
  }
  function statusCls(st) {
    var v = String(st || "");
    if (v === "منشور") { return "ok"; }
    if (v === "جاهز") { return "accent"; }
    if (v === "قيد التجهيز") { return "warn"; }
    return "";
  }

  /* ---------- مركز المتابعة ---------- */
  function staleClients() {
    return M.sortBy(M.arr("clients").filter(function (c) { return M.isStale(c); }), "lastContact", "asc");
  }
  function hotTasks() {
    var today = M.todayISO();
    return M.sortBy(M.openTasks().filter(function (t) {
      return String(t.priority || "") === "عاجل" || (t.due && t.due < today);
    }), "due", "asc");
  }

  function renderFollow() {
    var stale = staleClients();
    var hot = hotTasks();
    var debt = M.can("money") ? M.sortBy(M.clientsWithDebt(), "lastContact", "asc") : [];
    var total = debt.reduce(function (n, c) { return n + M.balanceOf(c); }, 0);

    var html = '<div class="block">' +
      '<div class="block-h"><h2>عملاء مستنيين تواصل</h2><span class="count' + (stale.length ? "" : " zero") + '">' +
      (stale.length ? M.arNum(stale.length) + " عميل" : "تمام") + "</span></div>" +
      '<div class="block-b">' + (stale.length
        ? stale.slice(0, 6).map(function (c) {
            return '<div class="row" data-open="client" data-id="' + esc(c.id) + '">' +
              '<div class="row-main"><div class="row-t">' + esc(c.name) + "</div>" +
              '<div class="row-s red">آخر تواصل: ' + esc(M.relDays(c.lastContact)) + " · " + esc(c.stage || c.status || "") + "</div></div>" +
              '<div class="row-end"><span class="chip warn">تواصل</span></div></div>';
          }).join("")
        : '<div class="empty"><b>كل العملاء متتابعين</b>مفيش حد عدّى عليه ٣ أيام.</div>') +
      "</div></div>";

    html += '<div class="block">' +
      '<div class="block-h"><h2>مهام عاجلة أو متأخرة</h2><span class="count' + (hot.length ? "" : " zero") + '">' +
      (hot.length ? M.arNum(hot.length) + " مهمة" : "تمام") + "</span></div>" +
      '<div class="block-b">' + (hot.length
        ? hot.slice(0, 6).map(function (t) {
            var late = t.due && t.due < M.todayISO();
            return '<div class="row" data-open="task" data-id="' + esc(t.id) + '">' +
              '<span class="check" data-toggle-task="' + esc(t.id) + '">✓</span>' +
              '<div class="row-main"><div class="row-t">' + esc(t.title) + "</div>" +
              '<div class="row-s' + (late ? " red" : "") + '">' + esc(t.client || "بدون عميل") +
              (t.due ? " · " + esc(late ? "متأخرة " + M.relDays(t.due) : M.relDays(t.due)) : "") + "</div></div>" +
              '<div class="row-end"><span class="chip ' + priorityCls(t.priority) + '">' + esc(t.priority || "عادي") + "</span></div></div>";
          }).join("")
        : '<div class="empty"><b>مفيش حاجة عاجلة</b>المهام كلها تحت السيطرة.</div>') +
      "</div></div>";

    if (M.can("money")) {
      html += '<div class="block">' +
        '<div class="block-h"><h2>مبالغ مستحقة</h2><span class="count' + (debt.length ? "" : " zero") + '">' +
        (debt.length ? esc(money(total)) : "تمام") + "</span></div>" +
        '<div class="block-b">' + (debt.length
          ? debt.slice(0, 6).map(function (c) {
              return '<div class="row" data-open="client" data-id="' + esc(c.id) + '">' +
                '<div class="row-main"><div class="row-t">' + esc(c.name) + "</div>" +
                '<div class="row-s">' + esc(c.status || "") + " · مدفوع " + esc(money(c.paid)) + "</div></div>" +
                '<div class="row-end"><span class="amount out">' + esc(money(M.balanceOf(c))) + "</span></div></div>";
            }).join("")
          : '<div class="empty"><b>محدش عليه فلوس</b>كل المبالغ متحصّلة.</div>') +
        "</div></div>";
    } else {
      html += '<div class="block"><div class="block-h"><h2>حاجات تتعمل النهاردة</h2>' +
        '<span class="count zero">' + M.arNum(M.todayTasks().length) + " مهمة" + "</span></div>" +
        '<div class="block-b">' + (M.todayTasks().length
          ? M.sortBy(M.todayTasks(), "due", "asc").slice(0, 5).map(function (t) {
              return '<div class="row" data-open="task" data-id="' + esc(t.id) + '">' +
                '<span class="check" data-toggle-task="' + esc(t.id) + '">✓</span>' +
                '<div class="row-main"><div class="row-t">' + esc(t.title) + "</div>" +
                '<div class="row-s">' + esc(t.client || "بدون عميل") + (t.due ? " · " + esc(M.relDays(t.due)) : "") + "</div></div></div>";
            }).join("")
          : '<div class="empty"><b>مفيش مهام النهاردة</b>يومك فاضي.</div>') +
        "</div></div>";
    }

    $("#followBody").innerHTML = html;
    renderPunch();
  }

  /* ---------- سجل دفعة ---------- */
  function paymentSheet(c) {
    if (!M.can("money")) { M.toast("الفلوس للمالك بس"); return; }
    UI.openSheet({
      title: "سجل دفعة من " + (c.name || ""),
      okLabel: "سجّل الدفعة",
      note: "الدفعة بتتسجل في حركة الفلوس، والمدفوع والباقي بيتحدّثوا لوحدهم.",
      fields: [
        { k: "amount", label: "المبلغ", type: "number", required: true, ph: "0" },
        { k: "date", label: "التاريخ", type: "date" },
        { k: "reason", label: "السبب", type: "text", ph: "دفعة، مقدم، باقي…" }
      ],
      values: { amount: 0, date: M.todayISO(), reason: "دفعة" },
      onSave: function (d) {
        var amount = num(d.amount);
        if (amount <= 0) { M.toast("اكتب مبلغ أكبر من صفر"); return; }
        var paidNow = num(c.paid) + amount;
        M.saveRow("money", "", {
          date: d.date || M.todayISO(),
          dir: "داخل",
          amount: amount,
          reason: d.reason || "دفعة",
          client: c.name,
          kind: ""
        }).then(function (res) {
          (S.rows.money = S.rows.money || []).unshift({
            id: (res && res.id) || M.uid(), date: d.date || M.todayISO(), dir: "داخل",
            amount: amount, reason: d.reason || "دفعة", client: c.name, kind: ""
          });
          return M.saveRow("clients", c.id, { paid: paidNow, lastContact: M.todayISO() });
        }).then(function () {
          c.paid = paidNow;
          c.lastContact = M.todayISO();
          c.balance = Math.max(0, num(c.price) - num(c.paid));
          M.persist();
          UI.closeSheet();
          M.toast("الدفعة اتسجلت");
          renderFollow();
          if (window.renderScreen) { window.renderScreen(S.screen); }
        }).catch(function () { M.toast("مش راضي يسجل الدفعة دلوقتي."); });
      }
    });
  }

  /* ---------- مهمة للعميل ---------- */
  function clientTask(c) {
    var isNew = true;
    UI.openSheet({
      title: "مهمة لـ " + (c.name || ""),
      okLabel: "أضف المهمة",
      fields: [
        { k: "title", label: "المهمة", type: "text", required: true, ph: "المهمة بجملة قصيرة" },
        { k: "priority", label: "الأولوية", type: "select", options: M.PRIORITIES },
        { k: "due", label: "تاريخ التسليم", type: "date" }
      ],
      values: { client: c.name, due: M.todayISO(), priority: "متوسط" },
      onSave: function (d) {
        d.client = c.name;
        d.done = false;
        d.doneAt = "";
        UI.addOrUpdate("tasks", "", d, "المهمة اتضافت على العميل");
      }
    });
  }

  /* ---------- سجل التواصل ---------- */
  function contactLog(c) {
    var rows = contactsOf(c.name);
    var html = '<div class="sheet-h"><h3>سجل التواصل · ' + esc(c.name || "") + "</h3>" +
      '<button class="x" type="button" id="clX" aria-label="قفل">&times;</button></div>';
    html += '<div class="sheet-actions" style="margin:0 0 12px">' +
      '<button class="btn btn-primary btn-sm" type="button" id="clAdd">＋ سجل تواصل جديد</button></div>';
    html += rows.length
      ? rows.map(function (k) {
          return '<div class="block" style="margin-bottom:8px"><div class="row" style="cursor:default;border-bottom:0">' +
            '<div class="row-main"><div class="row-t">' + esc(k.type || "تواصل") + " · " + esc(M.fmtDate(k.date)) + "</div>" +
            '<div class="row-s" style="white-space:normal">' + esc(k.note || "") + "</div></div></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش تواصل مسجل</b>سجّل أول مكالمة أو رسالة.</div>';
    $("#sheetBox").innerHTML = html;
    $("#sheet").hidden = false;
    $("#clX").addEventListener("click", UI.closeSheet);
    $("#clAdd").addEventListener("click", function () { contactSheet(c); });
  }

  function contactSheet(c) {
    UI.openSheet({
      title: "تواصل جديد · " + (c.name || ""),
      okLabel: "سجّل",
      fields: [
        { k: "type", label: "النوع", type: "select", options: ["مكالمة", "رسالة", "زيارة", "واتساب"] },
        { k: "date", label: "التاريخ", type: "date" },
        { k: "note", label: "ملاحظة", type: "textarea", ph: "اتكلمنا في إيه" }
      ],
      values: { date: M.todayISO(), type: "مكالمة" },
      onSave: function (d) {
        d.client = c.name;
        M.saveRow("contacts", "", d).then(function (res) {
          (S.rows.contacts = S.rows.contacts || []).unshift({
            id: (res && res.id) || M.uid(), date: d.date || M.todayISO(),
            client: c.name, type: d.type, note: d.note || ""
          });
          return M.saveRow("clients", c.id, { lastContact: d.date || M.todayISO() });
        }).then(function () {
          c.lastContact = d.date || M.todayISO();
          M.persist();
          UI.closeSheet();
          M.toast("اتسجل");
          renderFollow();
          if (window.renderScreen) { window.renderScreen(S.screen); }
        }).catch(function () { M.toast("مش راضي يسجل دلوقتي."); });
      }
    });
  }

  /* ---------- كشف حساب ---------- */
  function statement(c) {
    var rows = M.sortBy(M.arr("money").filter(function (m) {
      return String(m.client || "") === String(c.name);
    }), "date", "desc");
    var paid = rows.filter(function (m) { return String(m.dir) === "داخل"; })
      .reduce(function (n, m) { return n + num(m.amount); }, 0);
    var bal = M.balanceOf(c);
    var html = '<div class="sheet-h"><h3>كشف حساب · ' + esc(c.name || "") + "</h3>" +
      '<button class="x" type="button" id="stX" aria-label="قفل">&times;</button></div>';
    html += '<div class="stats" style="margin-bottom:12px">' +
      '<div class="stat"><b>' + esc(money(c.price)) + "</b><span>السعر</span></div>" +
      '<div class="stat ok"><b>' + esc(money(paid)) + "</b><span>اتحصّل</span></div>" +
      '<div class="stat ' + (bal > 0 ? "bad" : "") + '"><b>' + esc(money(bal)) + "</b><span>الباقي</span></div>" +
      "</div>";
    html += rows.length
      ? '<table class="tbl"><thead><tr><th>التاريخ</th><th>السبب</th><th>المبلغ</th></tr></thead><tbody>' +
        rows.map(function (m) {
          var isIn = String(m.dir) === "داخل";
          return "<tr><td>" + esc(M.fmtDateShort(m.date)) + "</td><td>" + esc(m.reason || (isIn ? "دفعة" : "خارج")) +
            '</td><td><b style="color:' + (isIn ? "var(--ok)" : "var(--bad)") + '">' +
            (isIn ? "+" : "−") + esc(money(m.amount)) + "</b></td></tr>";
        }).join("") + "</tbody></table>"
      : '<div class="empty"><b>مفيش دفعات مسجلة</b>أول دفعة تتسجل من «سجل دفعة».</div>';
    $("#sheetBox").innerHTML = html;
    $("#sheet").hidden = false;
    $("#stX").addEventListener("click", UI.closeSheet);
  }

  /* ---------- الحضور ---------- */
  function nowHM() {
    var d = new Date();
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function hoursBetween(a, b) {
    var pa = String(a || "").split(":"), pb = String(b || "").split(":");
    if (pa.length < 2 || pb.length < 2) { return 0; }
    var mins = (Number(pb[0]) * 60 + Number(pb[1])) - (Number(pa[0]) * 60 + Number(pa[1]));
    return mins > 0 ? Math.round((mins / 60) * 100) / 100 : 0;
  }
  function hoursOf(r) {
    var calc = (r && r.start && r.end) ? hoursBetween(r.start, r.end) : 0;
    return calc > 0 ? calc : Number(r.hours || 0);
  }
  function myAttendance() {
    var role = M.S.role || "owner";
    var rows = M.arr("attendance").slice();
    if (role !== "owner") { rows = rows.filter(function (r) { return String(r.who || "") === "موظف"; }); }
    return M.sortBy(rows, "date", "desc");
  }
  function todayOpen() {
    var t = M.todayISO();
    var out = null;
    myAttendance().forEach(function (r) {
      if (String(r.date) === t && !String(r.end || "")) { out = r; }
    });
    return out;
  }
  function todayRows() {
    return myAttendance().filter(function (r) { return String(r.date) === M.todayISO(); });
  }

  function renderPunch() {
    var box = $("#punchBox");
    if (!box) { return; }
    if (!M.can("write", "attendance")) { box.innerHTML = ""; box.hidden = true; return; }
    box.hidden = false;
    var open = todayOpen();
    var rows = todayRows();
    var done = rows.filter(function (r) { return String(r.end || ""); });
    var total = done.reduce(function (n, r) { return n + hoursOf(r); }, 0);
    box.innerHTML = '<div class="block" style="margin-bottom:12px">' +
      '<div class="block-h"><h2>حضوري النهاردة</h2>' +
      '<span class="chip ' + (open ? "warn" : (total > 0 ? "ok" : "")) + '">' +
      (open ? "شغال من " + esc(open.start)
        : (done.length ? (total > 0 ? "خلصت · " + esc(M.arNum(total)) + " ساعة" : "خلصت · أقل من ساعة") : "لسه مبدأتش")) + "</span></div>" +
      '<div class="block-b"><div class="row" style="cursor:default;border-bottom:0;gap:8px">' +
      '<button class="btn btn-primary btn-sm" type="button" id="punchIn"' + (open ? " disabled" : "") + '>بدأت الشغل</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="punchOut"' + (open ? "" : " disabled") + '>خلصت</button>' +
      "</div></div></div>";
    var inBtn = $("#punchIn"), outBtn = $("#punchOut");
    if (inBtn) { inBtn.addEventListener("click", punchIn); }
    if (outBtn) { outBtn.addEventListener("click", punchOut); }
  }

  function punchIn() {
    var open = todayOpen();
    if (open) { M.toast("انت مسجل بداية النهاردة"); return; }
    var data = { date: M.todayISO(), who: "موظف", start: nowHM(), end: "", hours: 0 };
    M.saveRow("attendance", "", data).then(function (res) {
      (S.rows.attendance = S.rows.attendance || []).unshift({
        id: (res && res.id) || M.uid(), date: data.date, who: data.who, start: data.start, end: "", hours: 0
      });
      M.persist();
      M.toast("اتسجلت بداية " + data.start);
      renderPunch();
      if (window.renderScreen) { window.renderScreen(S.screen); }
    }).catch(function () { M.toast("مش راضي يسجل دلوقتي."); });
  }

  function punchOut() {
    var open = todayOpen();
    if (!open) { M.toast("مفيش بداية مسجلة النهاردة"); return; }
    var end = nowHM();
    var hrs = hoursBetween(open.start, end);
    M.saveRow("attendance", open.id, { end: end, hours: hrs }).then(function () {
      open.end = end;
      open.hours = hrs;
      M.persist();
      M.toast("اتسجلت نهاية " + end + " · " + M.arNum(hrs) + " ساعة");
      renderPunch();
      if (window.renderScreen) { window.renderScreen(S.screen); }
    }).catch(function () { M.toast("مش راضي يسجل دلوقتي."); });
  }

  function renderAttendance() {
    var rows = myAttendance();
    var month = M.thisMonth();
    var byWho = {};
    rows.forEach(function (r) {
      if (M.monthKey(r.date) !== month) { return; }
      var k = String(r.who || "موظف");
      byWho[k] = (byWho[k] || 0) + hoursOf(r);
    });
    var keys = Object.keys(byWho);
    var html = '<div class="stats" style="margin-bottom:12px">' +
      (keys.length
        ? keys.map(function (k) {
            return '<div class="stat"><b>' + esc(M.arNum(Math.round(byWho[k] * 10) / 10)) + " ساعة</b><span>" + esc(k) + " · الشهر ده</span></div>";
          }).join("")
        : '<div class="stat"><b>٠</b><span>مفيش ساعات الشهر ده</span></div>') +
      "</div>";
    html += rows.length
      ? '<div class="block"><div class="block-b"><table class="tbl"><thead><tr><th>التاريخ</th><th>الموظف</th><th>بداية</th><th>نهاية</th><th>ساعات</th></tr></thead><tbody>' +
        rows.slice(0, 60).map(function (r) {
          return "<tr><td>" + esc(M.fmtDateShort(r.date)) + "</td><td>" + esc(r.who || "") + "</td><td>" +
            esc(r.start || "") + "</td><td>" + esc(r.end || "—") + "</td><td><b>" +
            esc(r.end ? M.arNum(hoursOf(r)) : "—") + "</b></td></tr>";
        }).join("") + "</tbody></table></div></div>"
      : '<div class="empty"><b>مفيش حضور مسجل</b>الموظف بيدوس «بدأت الشغل» و«خلصت» من شاشته.</div>';
    $("#attBody").innerHTML = html;
  }

  window.MASAR_UI3 = {
    renderFollow: renderFollow, paymentSheet: paymentSheet, clientTask: clientTask,
    contactLog: contactLog, contactSheet: contactSheet, statement: statement,
    staleClients: staleClients, hotTasks: hotTasks, renderAttendance: renderAttendance, renderPunch: renderPunch
  };
})();
