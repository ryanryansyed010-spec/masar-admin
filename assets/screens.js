/* ============================================================
   مسار — لوحة الإدارة
   الجزء الثاني: الشاشات والأزرار
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR;
  var CFG = M.CFG, S = M.S, $ = M.$, $$ = M.$$, esc = M.esc, money2 = M.money, num = M.num;
  var money = money2;

  /* ---------- شيت الإدخال ---------- */
  var sheetSave = null, sheetDelete = null;

  function closeSheet() {
    $("#sheet").hidden = true;
    $("#sheetBox").innerHTML = "";
    sheetSave = null;
    sheetDelete = null;
  }

  function fieldHTML(f, v) {
    var val = v == null ? "" : v;
    var h = '<div class="field" data-k="' + esc(f.k) + '"><label for="f_' + esc(f.k) + '">' + esc(f.label) +
      (f.required ? ' <span style="color:#b42318">*</span>' : "") + "</label>";
    if (f.type === "select") {
      h += '<select id="f_' + esc(f.k) + '">';
      (f.options || []).forEach(function (o) {
        h += '<option value="' + esc(o) + '"' + (String(val) === String(o) ? " selected" : "") + ">" + esc(o) + "</option>";
      });
      h += "</select>";
    } else if (f.type === "textarea") {
      h += '<textarea id="f_' + esc(f.k) + '" placeholder="' + esc(f.ph || "") + '">' + esc(val) + "</textarea>";
    } else if (f.type === "url") {
      h += '<div style="display:flex;gap:6px;align-items:stretch">' +
        '<input id="f_' + esc(f.k) + '" type="url" dir="ltr" value="' + esc(val) + '" placeholder="' + esc(f.ph || "https://") + '" style="flex:1;min-width:0">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-openlink="' + esc(f.k) + '" style="flex:0 0 auto">افتح</button>' +
        "</div>";
    } else if (f.type === "check") {
      h += '<label class="chip" style="display:inline-flex;align-items:center;gap:7px;padding:8px 12px;cursor:pointer">' +
        '<input id="f_' + esc(f.k) + '" type="checkbox" style="width:18px;height:18px"' + (M.isTrue(val) ? " checked" : "") + ">" +
        esc(f.checkLabel || "نعم") + "</label>";
    } else {
      var type = f.type === "number" ? "number" : (f.type === "tel" ? "tel" : (f.type === "date" ? "date" : "text"));
      var extra = "";
      if (f.type === "number") { extra = ' inputmode="decimal" step="any"'; }
      if (f.type === "tel") { extra = ' inputmode="tel"'; }
      h += '<input id="f_' + esc(f.k) + '" type="' + type + '" value="' + esc(val) + '" placeholder="' + esc(f.ph || "") + '"' + extra + ">";
    }
    if (f.hint) { h += '<div class="hint">' + esc(f.hint) + "</div>"; }
    h += "</div>";
    return h;
  }

  function openSheet(opt) {
    var values = opt.values || {};
    var html = '<div class="sheet-h"><h3>' + esc(opt.title) + "</h3>" +
      '<button class="x" type="button" id="sheetX" aria-label="قفل">&times;</button></div>';
    if (opt.note) { html += '<p class="tiny" style="margin:-6px 0 12px">' + esc(opt.note) + "</p>"; }
    html += '<form id="sheetForm" autocomplete="off">';
    html += opt.fields.map(function (f) { return fieldHTML(f, values[f.k]); }).join("");
    if (opt.actions && opt.actions.length && !opt.readOnly) {
      html += '<div class="sheet-actions" style="flex-wrap:wrap;gap:7px;margin-top:4px">';
      opt.actions.forEach(function (a, i) {
        html += '<button class="btn btn-ghost btn-sm" type="button" data-act="' + i + '" style="flex:1 1 44%">' + esc(a.label) + "</button>";
      });
      html += "</div>";
    }
    if (opt.readOnly) {
      html += '<div class="sheet-actions"><button class="btn btn-ghost btn-block" type="button" id="sheetCancel">قفل</button></div></form>';
    } else {
      html += '<div class="sheet-actions"><button class="btn btn-primary" type="submit" id="sheetOk">' + esc(opt.okLabel || "حفظ") +
        '</button><button class="btn btn-ghost" type="button" id="sheetCancel">إلغاء</button></div></form>';
    }
    if (opt.onDelete && !opt.readOnly) {
      html += '<div class="danger-line"><span class="tiny">مش محتاجه؟</span><button type="button" id="sheetDel">امسح</button></div>';
    }
    $("#sheetBox").innerHTML = html;
    $("#sheet").hidden = false;
    if (opt.readOnly) {
      $$("#sheetForm input, #sheetForm select, #sheetForm textarea").forEach(function (el) { el.disabled = true; });
    }
    $$("[data-openlink]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        var el = $("#f_" + btn.getAttribute("data-openlink"));
        var raw = String(el ? el.value : "").trim();
        var url = M.normUrl(raw);
        if (!url) { M.toast(raw ? "اللينك مش صح — لازم يبدأ بـ https://" : "مفيش لينك محفوظ لسه"); return; }
        window.open(url, "_blank", "noopener");
      });
    });
    $("#sheetX").addEventListener("click", closeSheet);
    $("#sheetCancel").addEventListener("click", closeSheet);
    $("#sheet").addEventListener("click", function (e) {
      if (e.target && e.target.id === "sheet") { closeSheet(); }
    });
    if (opt.actions && opt.actions.length && !opt.readOnly) {
      $$("[data-act]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var a = opt.actions[Number(btn.getAttribute("data-act"))];
          if (a && a.fn) { a.fn(); }
        });
      });
    }
    if (opt.onDelete && !opt.readOnly) {
      $("#sheetDel").addEventListener("click", function () {
        if (confirm("متأكد تمسحه؟")) { opt.onDelete(); }
      });
    }
    sheetSave = function () {
      var data = {}, bad = null;
      opt.fields.forEach(function (f) {
        var el = $("#f_" + f.k);
        if (!el) { return; }
        var v;
        if (f.type === "check") { v = el.checked; }
        else if (f.type === "number") { v = num(el.value); }
        else { v = String(el.value || "").trim(); }
        if (f.required && (v === "" || v === null)) {
          if (!bad) { bad = f; }
        }
        data[f.k] = v;
      });
      if (bad) {
        M.toast("محتاج تكتب: " + bad.label);
        return;
      }
      opt.onSave(data);
    };
    if (!opt.readOnly) {
      $("#sheetForm").addEventListener("submit", function (e) {
        e.preventDefault();
        if (sheetSave) { sheetSave(); }
      });
    }
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return false; });
    }
    return new Promise(function (res) {
      var ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      res(ok);
    });
  }

  /* ---------- تحديث صف بعد الحفظ ---------- */
  function patchRow(tab, id, fields) {
    var list = S.rows[tab] || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) {
        Object.keys(fields).forEach(function (k) { list[i][k] = fields[k]; });
        if (tab === "clients") { list[i].balance = M.balanceOf(list[i]); }
        break;
      }
    }
  }

  function addOrUpdate(tab, id, data, okMsg) {
    return M.saveRow(tab, id, data).then(function (res) {
      if (id) {
        patchRow(tab, id, data);
      } else {
        var row = { id: (res && res.id) || M.uid() };
        Object.keys(data).forEach(function (k) { row[k] = data[k]; });
        if (tab === "clients") { row.balance = M.balanceOf(row); }
        (S.rows[tab] = S.rows[tab] || []).unshift(row);
      }
      M.persist();
      M.toast(okMsg || "اتحفظ");
      closeSheet();
      renderScreen(S.screen);
      renderBadges();
    }).catch(function () {
      M.toast("مش راضي يحفظ دلوقتي. جرّب تاني.");
      throw new Error("save");
    });
  }

  /* ---------- واتساب: للعميل لو له رقم، وإلا لصاحب المشروع ---------- */
  function waToClient(c) {
    var clientPhone = M.waDigits(c.phone);
    var target = clientPhone || M.waNumber();
    var txt = clientPhone
      ? "أهلًا " + String(c.name || "") + "،"
      : "متابعة عميل: " + String(c.name || "");
    var url = M.waLink(target, txt);
    if (!url) {
      M.toast("مفيش رقم للعميل. اكتب رقمه في بياناته، أو حدّد رقمك من الإعدادات ⚙");
      return;
    }
    window.open(url, "_blank", "noopener");
  }

  /* ---------- الشاشة الرئيسية ---------- */
  function renderHome() {
    var pend = M.pendingReplies();
    var pendSorted = M.sortBy(pend, "date", "asc");
    $("#hrCount").textContent = pend.length ? M.arNum(pend.length) + " رد" : "مفيش";
    $("#hrCount").className = "count" + (pend.length ? "" : " zero");
    $("#hrBody").innerHTML = pend.length
      ? pendSorted.slice(0, 3).map(function (r) {
          return '<div class="row" data-open="reply" data-id="' + esc(r.id) + '">' +
            '<div class="row-main"><div class="row-t">' + esc(r.client || "بدون اسم") + "</div>" +
            '<div class="row-s">' + esc(r.text || "") + "</div></div>" +
            '<div class="row-end"><span class="chip warn">' + esc(M.relDays(r.date)) + "</span>" +
            '<span class="tiny">' + esc(r.platform || "") + "</span></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش حد مستني ردّك</b>كل الردود اللي وصلتك اترد عليها.</div>';

    var tt = M.todayTasks();
    var ttSorted = M.sortBy(tt, "due", "asc");
    $("#htCount").textContent = tt.length ? M.arNum(tt.length) + " مهمة" : "مفيش";
    $("#htCount").className = "count" + (tt.length ? "" : " zero");
    $("#htBody").innerHTML = tt.length
      ? ttSorted.slice(0, 4).map(function (t) {
          var late = t.due && t.due < M.todayISO();
          return '<div class="row" data-task="' + esc(t.id) + '">' +
            '<span class="check" data-toggle-task="' + esc(t.id) + '">✓</span>' +
            '<div class="row-main"><div class="row-t">' + esc(t.title) + "</div>" +
            '<div class="row-s' + (late ? " red" : "") + '">' + esc(t.client || "بدون عميل") +
            (t.due ? " · " + esc(late ? "متأخرة " + M.relDays(t.due) : M.relDays(t.due)) : "") + "</div></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش مهام النهاردة</b>يومك فاضي، استغله في حاجة جديدة.</div>';

    if (!M.can("money")) {
      $("#homeMoney").hidden = true;
      return;
    }
    $("#homeMoney").hidden = false;
    var debt = M.sortBy(M.clientsWithDebt(), "lastContact", "asc");
    $("#hmCount").textContent = debt.length ? M.arNum(debt.length) + " عميل" : "مفيش";
    $("#hmCount").className = "count" + (debt.length ? "" : " zero");
    $("#hmBody").innerHTML = debt.length
      ? debt.slice(0, 3).map(function (c) {
          return '<div class="row" data-open="client" data-id="' + esc(c.id) + '">' +
            '<div class="row-main"><div class="row-t">' + esc(c.name) + "</div>" +
            '<div class="row-s">' + esc(c.status || "") + " · مدفوع " + esc(money(c.paid)) + "</div></div>" +
            '<div class="row-end"><span class="amount out">' + esc(money(M.balanceOf(c))) + "</span>" +
            '<span class="tiny">باقي</span></div></div>';
        }).join("") + '<div class="block-f" style="border-top:1px solid var(--line)">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<span class="tiny">إجمالي المستحق على العملاء</span><b style="color:var(--bad)">' + esc(money(M.debtTotal())) + "</b></div></div>"
      : '<div class="empty"><b>محدش عليه فلوس</b>كل المبالغ متحصّلة.</div>';
  }

  /* ---------- العملاء ---------- */
  function clientMatches(c) {
    var q = S.clientQ.trim();
    if (q) {
      var hay = (c.name || "") + " " + (c.phone || "") + " " + (c.activity || "");
      if (hay.indexOf(q) === -1) { return false; }
    }
    if (S.clientFilter === "money") { return M.balanceOf(c) > 0; }
    if (S.clientFilter === "stale") { return M.isStale(c); }
    if (S.clientFilter === "work") { return ["مهتم", "دفع مقدم", "بينفذ"].indexOf(String(c.status)) !== -1; }
    return true;
  }

  // حالة السداد: المالك بيشوف المبلغ، والموظف بيشوف الحالة بس من غير أي رقم
  function payState(c) {
    var bal = M.balanceOf(c);
    if (bal <= 0) { return { text: "مسدد", cls: "ok" }; }
    return Number(c.paid) > 0 ? { text: "دفع مقدم", cls: "warn" } : { text: "عليه باقي", cls: "bad" };
  }

  function renderClients() {
    var list = M.sortBy(M.arr("clients").filter(clientMatches), "lastContact", "asc");
    if (!list.length) {
      $("#clientsList").innerHTML = '<div class="empty"><b>مفيش عملاء هنا</b>دوس «＋ عميل» وتضيف أول عميل.</div>';
      return;
    }
    var showMoney = M.can("money");
    $("#clientsList").innerHTML = list.map(function (c) {
      var stale = M.isStale(c);
      var bal = M.balanceOf(c);
      var st = payState(c);
      var statusCls = bal > 0 ? "bad" : (String(c.status) === "اتسلم" ? "ok" : "accent");
      var stage = String(c.stage || "");
      var first = (stage ? esc(stage) + " · " : "") + esc(c.activity || "") + (c.phone ? ' · <span dir="ltr">' + esc(c.phone) + "</span>" : "");
      var fbUrl = M.normUrl(c.fb), ttUrl = M.normUrl(c.tiktok);
      var links = (fbUrl || ttUrl)
        ? '<div class="row-s" style="margin-top:5px;display:flex;gap:6px;flex-wrap:wrap">' +
          (fbUrl ? '<a class="chip accent" href="' + esc(fbUrl) + '" target="_blank" rel="noopener" data-openurl="1">فيسبوك ↗</a>' : "") +
          (ttUrl ? '<a class="chip accent" href="' + esc(ttUrl) + '" target="_blank" rel="noopener" data-openurl="1">تيك توك ↗</a>' : "") +
          "</div>"
        : "";
      var end = showMoney
        ? '<span class="chip ' + statusCls + '">' + esc(c.status || "بدون حالة") + "</span>" +
          (bal > 0 ? '<span class="amount out">' + esc(money2(bal)) + "</span>" : '<span class="chip ok">مسدد</span>')
        : '<span class="chip ' + st.cls + '">' + esc(st.text) + "</span>";
      return '<div class="block" style="margin-bottom:9px">' +
        '<div class="row" data-open="client" data-id="' + esc(c.id) + '" style="border-bottom:0">' +
        '<div class="row-main">' +
        '<div class="row-t">' + esc(c.name) + "</div>" +
        '<div class="row-s">' + first + "</div>" +
        '<div class="row-s' + (stale ? " red" : "") + '" style="margin-top:4px">آخر تواصل: ' +
        esc(c.lastContact ? M.fmtDateShort(c.lastContact) + " (" + M.relDays(c.lastContact) + ")" : "مش مسجل") + "</div>" +
        links +
        "</div>" +
        '<div class="row-end">' + end + "</div></div></div>";
    }).join("");
  }

  function clientSheet(c) {
    var isNew = !c;
    var ro = !M.can("write", "clients");
    c = c || { status: "اتكلمت", price: 0, paid: 0, lastContact: M.todayISO() };
    openSheet({
      readOnly: ro,
      title: ro ? "بيانات العميل" : (isNew ? "عميل جديد" : "تعديل عميل"),
      okLabel: isNew ? "أضف العميل" : "حفظ",
      fields: ro ? [
        { k: "name", label: "الاسم", type: "text" },
        { k: "activity", label: "النشاط", type: "text" },
        { k: "phone", label: "الرقم", type: "tel" },
        { k: "fb", label: "لينك الفيسبوك", type: "url", ph: "https://www.facebook.com/…" },
        { k: "tiktok", label: "لينك تيك توك", type: "url", ph: "https://www.tiktok.com/@…" },
        { k: "stage", label: "التصنيف", type: "select", options: M.STAGES },
        { k: "source", label: "المصدر", type: "select", options: M.SOURCES },
        { k: "status", label: "الحالة", type: "select", options: M.STATUSES },
        { k: "lastContact", label: "آخر تواصل", type: "date", hint: "لو عدّى ٣ أيام بيبقى أحمر في القايمة." }
      ] : [
        { k: "name", label: "الاسم", type: "text", required: true, ph: "اسم العميل أو النشاط" },
        { k: "activity", label: "النشاط", type: "text", ph: "مكتبة، عيادة، كافيه…" },
        { k: "phone", label: "الرقم", type: "tel", ph: "01xxxxxxxxx" },
        { k: "fb", label: "لينك الفيسبوك", type: "url", ph: "https://www.facebook.com/…", hint: "دوس «افتح» يفتح الصفحة في تاب جديد." },
        { k: "tiktok", label: "لينك تيك توك", type: "url", ph: "https://www.tiktok.com/@…" },
        { k: "stage", label: "التصنيف", type: "select", options: M.STAGES },
        { k: "source", label: "المصدر", type: "select", options: M.SOURCES },
        { k: "status", label: "الحالة", type: "select", options: M.STATUSES },
        { k: "price", label: "السعر", type: "number", ph: "0" },
        { k: "paid", label: "المدفوع", type: "number", ph: "0" },
        { k: "lastContact", label: "آخر تواصل", type: "date", hint: "لو عدّى ٣ أيام بيبقى أحمر في القايمة." }
      ],
      values: c,
      note: ro ? "عرض بس: تعديل بيانات العملاء للمالك." : "الباقي بيتحسب لوحده: السعر ناقص المدفوع.",
      actions: isNew ? null : (window.MASAR_UI3 ? [
        { label: "سجل دفعة", fn: function () { window.MASAR_UI3.paymentSheet(c); } },
        { label: "مهمة للعميل", fn: function () { window.MASAR_UI3.clientTask(c); } },
        { label: "سجل التواصل", fn: function () { window.MASAR_UI3.contactLog(c); } },
        { label: "واتساب", fn: function () { waToClient(c); } },
        { label: M.can("money") ? "كشف حساب" : "", fn: function () { window.MASAR_UI3.statement(c); } }
      ].filter(function (a) { return a.label; }) : null),
      onSave: function (d) {
        if (d.fb && !M.normUrl(d.fb)) { M.toast("لينك الفيسبوك مش صح — لازم يبدأ بـ https://"); return; }
        if (d.tiktok && !M.normUrl(d.tiktok)) { M.toast("لينك تيك توك مش صح — لازم يبدأ بـ https://"); return; }
        d.fb = M.normUrl(d.fb);
        d.tiktok = M.normUrl(d.tiktok);
        d.balance = Math.max(0, num(d.price) - num(d.paid));
        addOrUpdate("clients", isNew ? "" : c.id, d, isNew ? "العميل اتضاف" : "اتحفظ");
      },
      onDelete: isNew ? null : function () {
        M.deleteRow("clients", c.id).then(function () {
          S.rows.clients = M.arr("clients").filter(function (x) { return String(x.id) !== String(c.id); });
          M.toast("اتمسح");
          closeSheet();
          renderScreen("clients");
          renderBadges();
        });
      }
    });
  }

  /* ---------- المهام ---------- */
  function taskRow(t) {
    var done = M.isTrue(t.done);
    var late = !done && t.due && t.due < M.todayISO();
    var pr = String(t.priority || "عادي");
    var prCls = pr === "عاجل" ? "bad" : (pr === "متوسط" ? "warn" : "");
    return '<div class="row' + (done ? " task-done" : "") + '" data-open="task" data-id="' + esc(t.id) + '">' +
      '<span class="check' + (done ? " on" : "") + '" data-toggle-task="' + esc(t.id) + '">✓</span>' +
      '<div class="row-main"><div class="row-t">' + esc(t.title) + "</div>" +
      '<div class="row-s' + (late ? " red" : "") + '">' + esc(t.client || "بدون عميل") +
      (t.due ? " · " + esc(late ? "متأخرة " + M.relDays(t.due) : M.relDays(t.due)) : "") +
      (done && t.doneAt ? " · اتقفلت " + esc(M.relDays(t.doneAt)) : "") + "</div></div>" +
      '<div class="row-end"><span class="chip ' + prCls + '">' + esc(pr) + "</span>" +
      (t.assignee ? '<span class="chip">' + esc(t.assignee) + "</span>" : "") + "</div></div>";
  }

  function renderTasks() {
    var all = M.arr("tasks");
    var today = M.todayISO();
    var late = [], now = [], soon = [], done = [];
    all.forEach(function (t) {
      if (M.isTrue(t.done)) { done.push(t); return; }
      if (t.due && t.due < today) { late.push(t); }
      else if (!t.due || t.due === today) { now.push(t); }
      else { soon.push(t); }
    });
    late = M.sortBy(late, "due", "asc");
    now = M.sortBy(now, "due", "asc");
    soon = M.sortBy(soon, "due", "asc");
    done = M.sortBy(done, "due", "desc").slice(0, 6);

    var html = "";
    function group(title, list, cls) {
      if (!list.length) { return; }
      html += '<div class="block-h" style="background:var(--paper)"><h2>' + esc(title) + "</h2>" +
        '<span class="count ' + (cls || "") + '">' + list.length + "</span></div>";
      html += list.map(taskRow).join("");
    }
    group("متأخرة", late, "zero");
    group("النهاردة", now);
    group("جاية", soon, "zero");
    if (!late.length && !now.length && !soon.length) {
      html += '<div class="empty"><b>مفيش مهام مفتوحة</b>دوس «＋ مهمة» وتضيف حاجة.</div>';
    }
    if (done.length) {
      html += '<div class="block-h" style="background:var(--paper);border-top:1px solid var(--line)"><h2>خلصت</h2>' +
        '<span class="count zero">' + done.length + "</span></div>";
      html += done.map(taskRow).join("");
    }
    $("#tasksList").innerHTML = html;
  }

  function taskSheet(t) {
    var isNew = !t;
    t = t || { due: M.todayISO(), done: false };
    var names = M.arr("clients").map(function (c) { return c.name; });
    openSheet({
      title: isNew ? "مهمة جديدة" : "تعديل مهمة",
      okLabel: isNew ? "أضف المهمة" : "حفظ",
      fields: [
        { k: "title", label: "المهمة", type: "text", required: true, ph: "اكتب المهمة بجملة قصيرة" },
        { k: "client", label: "العميل", type: "select", options: [""].concat(names) },
        { k: "priority", label: "الأولوية", type: "select", options: M.PRIORITIES },
        { k: "assignee", label: "مكلّف بيه", type: "select", options: M.assignees() },
        { k: "due", label: "تاريخ التسليم", type: "date" },
        { k: "done", label: "خلصت؟", type: "check", checkLabel: "أيوه خلصت" }
      ],
      values: t,
      onSave: function (d) {
        d.doneAt = d.done ? (t.doneAt || M.todayISO()) : "";
        addOrUpdate("tasks", isNew ? "" : t.id, d, isNew ? "المهمة اتضافت" : "اتحفظ");
      },
      onDelete: isNew ? null : function () {
        M.deleteRow("tasks", t.id).then(function () {
          S.rows.tasks = M.arr("tasks").filter(function (x) { return String(x.id) !== String(t.id); });
          M.toast("اتمسح");
          closeSheet();
          renderScreen("tasks");
          renderBadges();
        });
      }
    });
  }

  function toggleTask(id) {
    var t = null;
    M.arr("tasks").forEach(function (x) { if (String(x.id) === String(id)) { t = x; } });
    if (!t) { return; }
    var next = !M.isTrue(t.done);
    M.saveRow("tasks", id, { done: next, doneAt: next ? M.todayISO() : "" }).then(function () {
      t.done = next;
      t.doneAt = next ? M.todayISO() : "";
      M.persist();
      renderScreen(S.screen);
      renderBadges();
      M.toast(next ? "اتقفلت ✓" : "اتفتحت تاني");
    }).catch(function () { M.toast("مش راضي يحفظ دلوقتي."); });
  }

  window.MASAR_UI = {
    openSheet: openSheet, closeSheet: closeSheet, copyText: copyText, addOrUpdate: addOrUpdate,
    patchRow: patchRow, renderHome: renderHome, renderClients: renderClients, clientSheet: clientSheet,
    renderTasks: renderTasks, taskSheet: taskSheet, toggleTask: toggleTask
  };
})();
