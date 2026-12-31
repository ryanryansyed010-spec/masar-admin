/* ============================================================
   مسار — لوحة الإدارة · الفريق (الموظفين وأكوادهم وشغلهم)
   ============================================================ */
(function () {
  "use strict";
  var M = window.MASAR, UI = window.MASAR_UI;
  var S = M.S, $ = M.$, $$ = M.$$, esc = M.esc;

  function staffList() { return (S.staff || []); }

  function rowsOf(tab, name) {
    return M.arr(tab).filter(function (r) { return String(r.assignee || "") === String(name); });
  }

  function summaryOf(name) {
    var tasks = rowsOf("tasks", name);
    var posts = rowsOf("posts", name);
    var replies = rowsOf("replies", name);
    var ym = M.thisMonth();
    return {
      openTasks: tasks.filter(function (t) { return !M.isTrue(t.done); }),
      doneTasks: tasks.filter(function (t) { return M.isTrue(t.done); }),
      postsMonth: posts.filter(function (p) { return M.monthKey(p.date) === ym; }),
      postsAll: posts,
      pendReplies: replies.filter(function (r) { return !M.isTrue(r.answered); }),
      reach: posts.reduce(function (n, p) { return n + M.num(p.reach); }, 0),
      eng: posts.reduce(function (n, p) { return n + M.num(p.eng); }, 0)
    };
  }

  function codeBox(code, name) {
    var box = $("#staffCodeBox");
    box.hidden = false;
    var wa = M.waNumber()
      ? '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(M.waLink(M.waNumber(),
          "أهلاً " + name + "، ده كودك في لوحة مسار: " + code + "\nادخل من هنا: " + location.origin + location.pathname.replace(/[^/]*$/, "") + "staff.html")) + '">ابعته واتساب</a>'
      : "";
    box.innerHTML = '<div style="background:var(--accent-soft);border:1px solid #f0d3bf;border-radius:12px;padding:12px">' +
      '<p class="tiny" style="margin-bottom:6px">كود <b>' + esc(name) + "</b> — هيظهر مرة واحدة بس، ابعتهوله دلوقتي:</p>" +
      '<div class="staff-code" id="newStaffCode">' + esc(code) + "</div>" +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:9px">' +
      '<button class="btn btn-ghost btn-sm" type="button" id="copyStaffCode">انسخ الكود</button>' + wa + "</div></div>";
    $("#copyStaffCode").addEventListener("click", function () {
      UI.copyText(code).then(function (ok) { M.toast(ok ? "الكود اتنسخ" : "مش قدرنا ننسخ، اكتبه بإيدك"); });
    });
  }

  function renderTeam() {
    var list = staffList();
    var addBtn = $("#staffAddBtn");
    if (addBtn && !addBtn.__wired) {
      addBtn.__wired = true;
      addBtn.addEventListener("click", function () {
        var name = String($("#staffName").value || "").trim();
        if (name.length < 2) { M.toast("اكتب اسم الموظف"); return; }
        addBtn.disabled = true;
        addStaff(name).then(function (res) {
          addBtn.disabled = false;
          if (!res || !res.ok) {
            M.toast(res && res.error === "exists" ? "في موظف بالاسم ده" : "مش راضي يضيف دلوقتي");
            return;
          }
          $("#staffName").value = "";
          codeBox(res.code, res.name);
          renderTeam();
        });
      });
    }

    $("#staffList").innerHTML = list.length
      ? list.map(function (s) {
          var sum = summaryOf(s.name);
          var tasksHtml = sum.openTasks.slice(0, 4).map(function (t) {
            return '<div class="row" style="cursor:default"><div class="row-main">' +
              '<div class="row-t">' + esc(t.title || "") + "</div>" +
              '<div class="row-s">' + esc(t.client || "من غير عميل") + (t.due ? " · تستحق " + esc(M.relDays(t.due)) : "") + "</div>" +
              "</div></div>";
          }).join("");
          return '<div class="block" style="margin-bottom:10px">' +
            '<div class="block-h" style="gap:8px">' +
            '<h2 style="font-size:14px">' + esc(s.name) + "</h2>" +
            '<span class="chip ' + (s.active ? "ok" : "warn") + '">' + (s.active ? "شغال" : "موقوف") + "</span>" +
            "</div>" +
            '<div class="block-b">' +
            '<div class="stats" style="margin:0 0 8px">' +
            '<div class="stat"><b>' + esc(M.arNum(sum.openTasks.length)) + "</b><small>مهام مفتوحة</small></div>" +
            '<div class="stat"><b>' + esc(M.arNum(sum.doneTasks.length)) + "</b><small>خلصها</small></div>" +
            '<div class="stat"><b>' + esc(M.arNum(sum.postsMonth.length)) + "</b><small>منشورات الشهر</small></div>" +
            '<div class="stat"><b>' + esc(M.arNum(sum.pendReplies.length)) + "</b><small>ردود مستنية</small></div>" +
            "</div>" +
            (tasksHtml || '<p class="tiny">مفيش مهام مفتوحة عليه دلوقتي.</p>') +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' +
            '<button class="btn btn-ghost btn-sm" type="button" data-staff-code="' + esc(s.id) + '">كود جديد</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-staff-toggle="' + esc(s.id) + '" data-active="' + (s.active ? "1" : "0") + '">' +
            (s.active ? "إيقاف" : "تشغيل") + "</button>" +
            '<button class="btn btn-ghost btn-sm" type="button" data-staff-del="' + esc(s.id) + '">مسح</button>' +
            "</div></div></div>";
        }).join("")
      : '<div class="empty"><b>مفيش موظفين لسه</b>ضيف أول موظف من فوق، واديله الكود.</div>';

    $$("[data-staff-code]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-staff-code");
        newCode(id).then(function (res) {
          if (!res || !res.ok) { M.toast("مش راضي يعمل كود دلوقتي"); return; }
          var nm = "";
          staffList().forEach(function (s) { if (String(s.id) === String(id)) { nm = s.name; } });
          codeBox(res.code, nm);
          renderTeam();
        });
      });
    });
    $$("[data-staff-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-staff-toggle");
        var active = b.getAttribute("data-active") !== "1";
        setActive(id, active).then(function () { renderTeam(); });
      });
    });
    $$("[data-staff-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!confirm("تمسح الموظف؟ شغله المسجل مش هيتمسح، بس هو مش هيعرف يدخل تاني.")) { return; }
        delStaff(b.getAttribute("data-staff-del")).then(function () { renderTeam(); });
      });
    });
  }

  /* ---------- النداءات ---------- */
  function demoStaff() {
    if (!Array.isArray(S.rows.staff)) { S.rows.staff = []; }
    return S.rows.staff;
  }
  function setStaff(list) { S.staff = list; S.rows.staff = list; M.persist(); }

  function addStaff(name) {
    if (!M.apiOn()) {
      var list = demoStaff();
      for (var i = 0; i < list.length; i++) { if (String(list[i].name) === name) { return Promise.resolve({ ok: false, error: "exists" }); } }
      var code = String(100000 + Math.floor(Math.random() * 900000));
      list.push({ id: "s" + Date.now().toString(36), name: name, code: code, active: true });
      setStaff(list);
      return Promise.resolve({ ok: true, name: name, code: code });
    }
    return M.apiCall("staffAdd", { name: name }).then(function (res) {
      if (res && res.ok) { S.staff = res.staff || S.staff; }
      return res;
    }, function () { return null; });
  }

  function newCode(id) {
    if (!M.apiOn()) {
      var list = demoStaff(), code = String(100000 + Math.floor(Math.random() * 900000));
      list.forEach(function (s) { if (String(s.id) === String(id)) { s.code = code; s.active = true; } });
      setStaff(list);
      return Promise.resolve({ ok: true, code: code });
    }
    return M.apiCall("staffCode", { id: id }).then(function (res) {
      if (res && res.ok) { S.staff = res.staff || S.staff; }
      return res;
    }, function () { return null; });
  }

  function setActive(id, active) {
    if (!M.apiOn()) {
      var list = demoStaff();
      list.forEach(function (s) { if (String(s.id) === String(id)) { s.active = !!active; } });
      setStaff(list);
      return Promise.resolve({ ok: true });
    }
    return M.apiCall("staffActive", { id: id, active: active ? "true" : "false" }).then(function (res) {
      if (res && res.ok) { S.staff = res.staff || S.staff; }
      return res;
    }, function () { return null; });
  }

  function delStaff(id) {
    if (!M.apiOn()) {
      setStaff(demoStaff().filter(function (s) { return String(s.id) !== String(id); }));
      return Promise.resolve({ ok: true });
    }
    return M.apiCall("staffDel", { id: id }).then(function (res) {
      if (res && res.ok) { S.staff = res.staff || S.staff; }
      return res;
    }, function () { return null; });
  }

  window.MASAR_TEAM = { renderTeam: renderTeam, summaryOf: summaryOf };
})();
