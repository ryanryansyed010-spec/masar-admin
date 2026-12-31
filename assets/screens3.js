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

  window.MASAR_UI3 = {
    renderFollow: renderFollow, paymentSheet: paymentSheet, clientTask: clientTask,
    contactLog: contactLog, contactSheet: contactSheet, statement: statement,
    staleClients: staleClients, hotTasks: hotTasks
  };
})();
