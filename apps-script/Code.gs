/**
 * مسار — لوحة الإدارة (الخلفية) · الإصدار 3
 * ------------------------------------------------------------
 * اللي جديد في الإصدار ده:
 *  ١) شاشة موظف بكود خاص لكل موظف (مش باسورد واحد للكل).
 *     الموظف بيشوف مهامه ومنشوراته وردوده وأرقامه هو بس — السيرفر
 *     بيرجّع صفوفه هو وبس، وبيقبلش يعدّل صف مش بتاعه.
 *  ٢) عمودين جداد في تبويب العملاء: «لينك الفيسبوك» و«لينك تيك توك».
 *     الهيدر بيتظبط لوحده (ensureHeads_) قبل أي قراءة أو كتابة — من غير ما
 *     يزحزح عمود ID ولا يضيّع قيمة أي صف.
 *  ٣) عمود «الرقم» بقى فورمات نص ("@") عشان الصفر الأول ميتحولش رقم
 *     (01000000000 كان بيتخزن 1000000000).
 *  ٤) الذكاء: زرار AI في اللوحة بينده Gemini من هنا. المفتاح بيتحفظ في
 *     Script Properties باسم GEMINI_API_KEY، ومش موجود في الشيت ولا في الريبو.
 *     لو المفتاح ناقص، اللوحة بتقول «الإعداد ناقص» وباقي الأقسام شغالة عادي.
 * ------------------------------------------------------------
 * المطلوب مرة واحدة من داخل Apps Script:
 *   ١) الزق الملف ده كله، واحفظ.
 *   ٢) Project Settings ← Script Properties ← ضيف:
 *        SPREADSHEET_ID   = ايدي شيت «مسار — الإدارة»
 *        OWNER_PASS_HASH  = هاش باسورد المالك (بيتعمل من setOwnerPassword)
 *        GEMINI_API_KEY   = مفتاح Gemini (اختياري: من غيره الذكاء بيقول الإعداد ناقص)
 *   ٣) شغّل setup مرة واحدة، بعدها Deploy ← Web app (Execute as: Me، Anyone).
 *   ٤) حط رابط /exec في assets/config.js عند apiUrl.
 * التفاصيل في apps-script/SETUP.md
 */

/* ================== الجداول ================== */
var TABLES = {
  clients: {
    name: "عملاء",
    keys: ["name", "activity", "phone", "status", "price", "paid", "balance", "lastContact", "source", "stage", "fb", "tiktok"],
    heads: ["الاسم", "النشاط", "الرقم", "الحالة", "السعر", "المدفوع", "الباقي", "آخر تواصل", "المصدر", "التصنيف", "لينك الفيسبوك", "لينك تيك توك"],
    nums: ["price", "paid", "balance"],
    dates: ["lastContact"],
    /* الأعمدة دي لازم تفضل نص: الرقم بيبدأ بصفر، واللينكات نص بطبيعتها */
    texts: ["phone", "fb", "tiktok"]
  },
  tasks: {
    name: "مهام",
    keys: ["title", "client", "due", "done", "priority", "doneAt", "assignee"],
    heads: ["المهمة", "العميل", "تستحق امتى", "تم", "الأولوية", "اتقفلت امتى", "مكلّف بيه"],
    nums: [],
    dates: ["due", "doneAt"],
    bools: ["done"]
  },
  posts: {
    name: "منشورات",
    keys: ["client", "title", "date", "published", "reach", "eng", "replies", "kind", "status", "link", "page", "assignee"],
    heads: ["العميل", "المنشور", "التاريخ", "اتنشر", "وصول", "تفاعل", "ردود", "النوع", "الحالة", "الرابط", "الصفحة", "مكلّف بيه"],
    nums: ["reach", "eng", "replies"],
    dates: ["date"],
    bools: ["published"]
  },
  replies: {
    name: "ردود",
    keys: ["client", "platform", "text", "date", "answered", "assignee"],
    heads: ["الاسم", "المنصة", "نص الرسالة", "التاريخ", "اترد؟", "مكلّف بيه"],
    nums: [],
    dates: ["date"],
    bools: ["answered"]
  },
  templates: {
    name: "قوالب",
    keys: ["name", "text"],
    heads: ["اسم القالب", "النص"],
    nums: [],
    dates: []
  },
  money: {
    name: "فلوس",
    keys: ["date", "dir", "amount", "reason", "client", "kind"],
    heads: ["التاريخ", "داخل/خارج", "المبلغ", "السبب", "العميل", "النوع"],
    nums: ["amount"],
    dates: ["date"]
  },
  pages: {
    name: "صفحات",
    keys: ["name", "url", "platform", "active"],
    heads: ["اسم الصفحة", "الرابط", "المنصة", "مفعلة"],
    nums: [],
    dates: [],
    bools: ["active"]
  },
  ai: {
    name: "الذكاء",
    keys: ["date", "ask", "by", "status", "reply"],
    heads: ["التاريخ", "الطلب", "مين طلبه", "الحالة", "الرد"],
    nums: [],
    dates: ["date"]
  },
  contacts: {
    name: "سجل التواصل",
    keys: ["date", "client", "type", "note"],
    heads: ["التاريخ", "العميل", "النوع", "الملاحظة"],
    nums: [],
    dates: ["date"]
  },
  attendance: {
    name: "الحضور",
    keys: ["date", "who", "start", "end", "hours"],
    heads: ["التاريخ", "الموظف", "بداية", "نهاية", "عدد الساعات"],
    nums: ["hours"],
    dates: ["date"]
  }
};

var ID_HEAD = "ID";
var P_PASS = "OWNER_PASS_HASH";
var P_PASS_STAFF = "STAFF_PASS_HASH";   // باسورد واحد قديم للكل — لسه شغال كحل احتياطي
var P_STAFF = "STAFF_JSON";             // قايمة الموظفين: [{id,name,hash,active}]
var P_GEMINI = "GEMINI_API_KEY";
var P_MODEL = "GEMINI_MODEL";
var P_LOCK = "LOCK_UNTIL";
var P_SHEET = "SPREADSHEET_ID";
var TOKEN_HOURS = 6;
var MAX_TRIES = 6;
var LOCK_MINUTES = 15;
var VERSION = 5;

/* الصلاحيات: المالك كل حاجة. الموظف: مهامه ومنشوراته وردوده، وعملاء وقوالب وصفحات للقراءة. */
var PERM = {
  owner: {
    read: ["clients", "tasks", "posts", "replies", "templates", "money", "pages", "ai", "contacts", "attendance"],
    write: ["clients", "tasks", "posts", "replies", "templates", "money", "pages", "ai", "contacts"],
    del: ["clients", "tasks", "posts", "replies", "templates", "money", "pages", "ai", "contacts"]
  },
  staff: {
    read: ["clients", "tasks", "posts", "replies", "templates", "pages", "ai", "contacts", "attendance"],
    write: ["tasks", "posts", "replies", "ai", "contacts", "attendance"],
    del: ["tasks", "posts", "replies"]
  }
};

/* الأعمدة اللي بتحدد صاحب الصف */
var OWNER_FIELD = { tasks: "assignee", posts: "assignee", replies: "assignee" };

/* ================== التوجيه ================== */
function doGet(e) { return handle_(e); }
function doPost(e) { return handle_(e); }

function handle_(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var action = String(p.action || "");
  var out;
  try {
    if (action === "login") {
      out = login_(String(p.mode || "owner"), String(p.pw || ""));
    } else if (action === "ping") {
      out = { ok: true, version: VERSION, ai: !!geminiKey_() };
    } else {
      var g = guard_(p.token);
      if (g.error) {
        out = g;
      } else if (action === "data") {
        out = { ok: true, role: g.role, me: g.name || "", rows: readAll_(g), staff: (g.role === "owner" ? staffPublic_() : []) };
      } else if (action === "save") {
        out = save_(g, String(p.tab || ""), String(p.id || ""), String(p.data || "{}"));
      } else if (action === "del") {
        out = del_(g, String(p.tab || ""), String(p.id || ""));
      } else if (action === "logout") {
        out = logout_(p.token);
      } else if (action === "aiStatus") {
        out = aiStatus_();
      } else if (action === "aiKey") {
        out = (g.role === "owner") ? aiSetKey_(String(p.key || "")) : { ok: false, error: "forbidden" };
      } else if (action === "aiRun") {
        out = aiRun_(g, String(p.kind || "reply"), String(p.target || ""), String(p.note || ""));
      } else if (action === "staffList") {
        out = (g.role === "owner") ? { ok: true, staff: staffPublic_() } : { ok: false, error: "forbidden" };
      } else if (action === "staffAdd") {
        out = (g.role === "owner") ? staffAdd_(String(p.name || "")) : { ok: false, error: "forbidden" };
      } else if (action === "staffCode") {
        out = (g.role === "owner") ? staffNewCode_(String(p.id || "")) : { ok: false, error: "forbidden" };
      } else if (action === "staffActive") {
        out = (g.role === "owner") ? staffSetActive_(String(p.id || ""), String(p.active || "") === "true") : { ok: false, error: "forbidden" };
      } else if (action === "staffDel") {
        out = (g.role === "owner") ? staffDel_(String(p.id || "")) : { ok: false, error: "forbidden" };
      } else {
        out = { ok: false, error: "action" };
      }
    }
  } catch (err) {
    out = { ok: false, error: "server", message: String(err && err.message ? err.message : err) };
  }
  return out_(out, p.callback);
}

function out_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback) {
    return ContentService.createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ================== الدخول ================== */
function login_(mode, pw) {
  var props = PropertiesService.getScriptProperties();
  var lockUntil = Number(props.getProperty(P_LOCK) || 0);
  if (lockUntil && Date.now() < lockUntil) {
    return { ok: false, error: "locked", retry: Math.ceil((lockUntil - Date.now()) / 60000) };
  }
  if (!pw) { return { ok: false, error: "wrong" }; }

  var got = sha256_(pw);
  var who = null;

  if (mode === "staff") {
    var list = staffAll_();
    for (var i = 0; i < list.length; i++) {
      if (list[i].active !== false && String(list[i].hash) === got) {
        who = { role: "staff", id: String(list[i].id), name: String(list[i].name) };
        break;
      }
    }
    // الباسورد القديم (واحد للكل) لسه بيشتغل لو موجود
    var legacy = String(props.getProperty(P_PASS_STAFF) || "");
    if (!who && legacy && got === legacy) {
      who = { role: "staff", id: "legacy", name: "موظف" };
    }
  } else {
    var ownerHash = String(props.getProperty(P_PASS) || "");
    if (!ownerHash) {
      return { ok: false, error: "setup", message: "لسه مفيش باسورد مالك. شغّل setOwnerPassword من Apps Script." };
    }
    if (got === ownerHash) { who = { role: "owner", id: "owner", name: "المالك" }; }
  }

  if (!who) {
    var cache = CacheService.getScriptCache();
    var fails = Number(cache.get("fails") || 0) + 1;
    if (fails >= MAX_TRIES) {
      cache.remove("fails");
      props.setProperty(P_LOCK, String(Date.now() + LOCK_MINUTES * 60000));
      return { ok: false, error: "locked", retry: LOCK_MINUTES };
    }
    cache.put("fails", String(fails), 900);
    return { ok: false, error: "wrong" };
  }

  CacheService.getScriptCache().remove("fails");
  props.deleteProperty(P_LOCK);
  var token = makeToken_();
  CacheService.getScriptCache().put("tok:" + token, JSON.stringify(who), TOKEN_HOURS * 3600);
  return { ok: true, token: token, role: who.role, name: who.name, hours: TOKEN_HOURS };
}

function guard_(token) {
  var t = String(token || "");
  if (!t) { return { ok: false, error: "auth" }; }
  var raw = CacheService.getScriptCache().get("tok:" + t);
  if (!raw) { return { ok: false, error: "auth" }; }
  var who = null;
  try { who = JSON.parse(raw); } catch (e) { who = null; }
  if (!who || !PERM[who.role]) { return { ok: false, error: "auth" }; }
  return who;
}

function logout_(token) {
  CacheService.getScriptCache().remove("tok:" + String(token || ""));
  return { ok: true };
}

function makeToken_() {
  var bytes = [];
  for (var i = 0; i < 24; i++) { bytes.push(Math.floor(Math.random() * 256)); }
  var raw = Utilities.getUuid() + Utilities.base64EncodeWebSafe(bytes);
  return sha256_(raw).slice(0, 40);
}

function sha256_(text) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return d.map(function (b) { return ((b < 0 ? b + 256 : b) + 0x100).toString(16).slice(1); }).join("");
}

/* ================== الموظفين (أكواد فردية) ================== */
function staffAll_() {
  var raw = PropertiesService.getScriptProperties().getProperty(P_STAFF);
  if (!raw) { return []; }
  try {
    var list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

function staffSave_(list) {
  PropertiesService.getScriptProperties().setProperty(P_STAFF, JSON.stringify(list));
}

/** اللي بيتنشر للوحة: الاسم والحالة بس — من غير هاش ولا كود */
function staffPublic_() {
  return staffAll_().map(function (s) {
    return { id: String(s.id), name: String(s.name), active: s.active !== false, created: String(s.created || "") };
  });
}

function staffAdd_(name) {
  var n = String(name || "").trim();
  if (n.length < 2) { return { ok: false, error: "name" }; }
  var list = staffAll_();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].name) === n) { return { ok: false, error: "exists" }; }
  }
  var code = newCode_();
  var row = { id: "s" + Date.now().toString(36), name: n, hash: sha256_(code), active: true, created: iso_(new Date()) };
  list.push(row);
  staffSave_(list);
  return { ok: true, id: row.id, name: n, code: code, staff: staffPublic_() };
}

function staffNewCode_(id) {
  var list = staffAll_();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].id) === String(id)) {
      var code = newCode_();
      list[i].hash = sha256_(code);
      list[i].active = true;
      staffSave_(list);
      return { ok: true, id: id, code: code, staff: staffPublic_() };
    }
  }
  return { ok: false, error: "notfound" };
}

function staffSetActive_(id, active) {
  var list = staffAll_();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].id) === String(id)) {
      list[i].active = !!active;
      staffSave_(list);
      return { ok: true, staff: staffPublic_() };
    }
  }
  return { ok: false, error: "notfound" };
}

function staffDel_(id) {
  var list = staffAll_().filter(function (s) { return String(s.id) !== String(id); });
  staffSave_(list);
  return { ok: true, staff: staffPublic_() };
}

/** كود من ٦ أرقام، مش بيبدأ بصفر عشان يبان زي ما هو في أي شات */
function newCode_() {
  return String(100000 + Math.floor(Math.random() * 900000));
}

/* ================== قراءة ================== */
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty(P_SHEET);
  if (id) { return SpreadsheetApp.openById(id); }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheetOf_(key) {
  var conf = TABLES[key];
  if (!conf) { return null; }
  var ss = ss_();
  var sh = ss.getSheetByName(conf.name);
  if (!sh) { sh = createSheet_(ss, key); }
  /* أي قراءة أو كتابة بتعدي من هنا، فالهيدر بيتأكد قبلها: لو الكود عنده عمود
     جديد لسه مش في الشيت، بيتضاف دلوقتي — قبل ما نقرأ أو نكتب. */
  ensureHeads_(sh, conf);
  ensureTextCols_(sh, conf);
  return sh;
}

/**
 * الأعمدة اللي لازم تفضل نص (زي «الرقم»). لو فورمات الخانة رقمي، الشيت بيحوّل
 * «01000000000» لرقم وبيضيع الصفر الأول. هنا بنظبط الفورمات على "@" مرة واحدة.
 */
function ensureTextCols_(sh, conf) {
  var texts = conf.texts || [];
  for (var i = 0; i < texts.length; i++) {
    var idx = conf.keys.indexOf(texts[i]);
    if (idx === -1) { continue; }
    var col = idx + 1;
    var fmt = String(sh.getRange(2, col).getNumberFormat() || "");
    if (fmt === "@") { continue; }
    sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("@");
  }
}

/* ================== الهيدر والترحيل (migration) ================== */
/**
 * بيتأكد إن هيدر الشيت فيه كل أعمدة conf.heads بنفس ترتيبها، وإن عمود ID
 * في آخرهم. أي عمود ناقص بيتضاف قبل عمود ID — فمفيش صف بيتزحزح ولا قيمة
 * بتضيع، و ID بيفضل هو هو. آمن إنه يتنفّذ كل مرة (idempotent).
 */
function ensureHeads_(sh, conf) {
  var want = conf.heads.length + 1;
  if (sh.getMaxColumns() < want) {
    sh.insertColumnsAfter(sh.getMaxColumns(), want - sh.getMaxColumns());
  }

  var row = headerRow_(sh);
  var blank = true;
  for (var b = 0; b < row.length; b++) {
    if (String(row[b]).trim() !== "") { blank = false; break; }
  }
  if (blank) { return writeHeads_(sh, conf); }

  for (var guard = 0; guard <= conf.heads.length + 2; guard++) {
    row = headerRow_(sh);
    var idCol = idColOf_(row);
    var missing = "";
    for (var i = 0; i < conf.heads.length; i++) {
      if (!hasHead_(row, conf.heads[i])) { missing = conf.heads[i]; break; }
    }
    if (!missing) {
      if (!idCol) { idCol = addIdCol_(sh, row); }
      sh.hideColumns(idCol);
      return idCol;
    }
    if (!idCol) { idCol = addIdCol_(sh, row); }
    /* العمود الجديد بيتحط قبل ID مباشرة، فالترتيب بيفضل زي conf.heads */
    sh.insertColumnBefore(idCol);
    sh.getRange(1, idCol)
      .setValue(missing)
      .setBackground("#1b1712").setFontColor("#fdf6ec").setFontWeight("bold")
      .setVerticalAlignment("middle").setHorizontalAlignment("right");
  }
  throw new Error("header:" + conf.name);
}

/** صف الهيدر (الصف الأول) بعرض الشيت الحالي */
function headerRow_(sh) {
  var cols = Math.max(sh.getLastColumn(), sh.getMaxColumns(), 1);
  return sh.getRange(1, 1, 1, cols).getValues()[0];
}

function hasHead_(row, head) {
  for (var i = 0; i < row.length; i++) {
    if (String(row[i]).trim() === String(head)) { return true; }
  }
  return false;
}

/** مكان عمود ID في صف الهيدر (1-based)، أو 0 لو مش موجود */
function idColOf_(row) {
  for (var i = row.length; i >= 1; i--) {
    if (String(row[i - 1]).trim() === ID_HEAD) { return i; }
  }
  return 0;
}

/** بيضيف عمود ID في آخر الشيت لو مش موجود، وبيرجّع مكانه */
function addIdCol_(sh, row) {
  var at = Math.max(sh.getLastColumn(), row.length, 1) + 1;
  if (sh.getMaxColumns() < at) { sh.insertColumnsAfter(sh.getMaxColumns(), at - sh.getMaxColumns()); }
  sh.getRange(1, at).setValue(ID_HEAD)
    .setBackground("#1b1712").setFontColor("#fdf6ec").setFontWeight("bold")
    .setVerticalAlignment("middle").setHorizontalAlignment("right");
  return at;
}

/** بيكتب هيدر التبويب كامل من conf.heads + ID، وبيظبط شكله. */
function writeHeads_(sh, conf) {
  var width = conf.heads.length + 1;
  if (sh.getMaxColumns() < width) {
    sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
  }
  sh.getRange(1, 1, 1, width).setValues([conf.heads.concat([ID_HEAD])]);
  sh.getRange(1, 1, 1, width)
    .setBackground("#1b1712").setFontColor("#fdf6ec").setFontWeight("bold")
    .setVerticalAlignment("middle").setHorizontalAlignment("right");
  sh.setRowHeight(1, 34);
  sh.setFrozenRows(1);
  sh.hideColumns(width);
  return width;
}

function readAll_(who) {
  var role = who.role;
  var allowed = (PERM[role] && PERM[role].read) || [];
  var out = {};
  Object.keys(TABLES).forEach(function (key) {
    out[key] = allowed.indexOf(key) === -1 ? [] : readTable_(key);
  });
  if (role === "staff") { out = scopeForStaff_(out, who.name); }
  return out;
}

/** الموظف بيشوف صفوفه هو بس. الفلتر هنا في السيرفر، مش في الصفحة. */
function scopeForStaff_(rows, name) {
  var me = String(name || "");
  ["tasks", "posts", "replies"].forEach(function (k) {
    rows[k] = (rows[k] || []).filter(function (r) { return String(r.assignee || "") === me; });
  });
  rows.ai = (rows.ai || []).filter(function (r) { return String(r.by || "") === me; });
  rows.attendance = (rows.attendance || []).filter(function (r) { return String(r.who || "") === me; });
  return rows;
}

function readTable_(key) {
  var conf = TABLES[key];
  var sh = sheetOf_(key);
  if (!sh) { return []; }
  var width = conf.heads.length + 1;
  var last = sh.getLastRow();
  if (last < 2) { return []; }
  var values = sh.getRange(2, 1, last - 1, width).getValues();
  var rows = [];
  values.forEach(function (r) {
    var obj = { id: String(r[conf.heads.length] || "").trim() };
    var empty = true;
    conf.keys.forEach(function (k, i) {
      var v = r[i];
      if (v instanceof Date) { v = iso_(v); }
      if (v !== "" && v !== null && typeof v !== "undefined") { empty = false; }
      obj[k] = v;
    });
    if (!empty) { rows.push(obj); }
  });
  return rows;
}

/* ================== كتابة ================== */
function save_(who, tab, id, dataJson) {
  var role = who.role;
  if (!TABLES[tab]) { return { ok: false, error: "tab" }; }
  if (!PERM[role] || PERM[role].write.indexOf(tab) === -1) {
    return { ok: false, error: "forbidden" };
  }
  var conf = TABLES[tab];
  var data;
  try { data = JSON.parse(dataJson || "{}"); } catch (e) { return { ok: false, error: "json" }; }

  var sh = sheetOf_(tab);
  if (!sh) { return { ok: false, error: "sheet" }; }
  var width = conf.heads.length + 1;
  var ids = idColumn_(sh, width);
  var target = -1;
  if (id) {
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i]) === String(id)) { target = i + 2; break; }
    }
  }

  /* الموظف: صفوفه هو بس، ومين مسؤول بيتكتب من السيرفر مش من الصفحة */
  if (role === "staff") {
    var of = OWNER_FIELD[tab];
    if (of) {
      if (target > 0) {
        var old = rowAt_(sh, conf, target);
        if (String(old[of] || "") !== String(who.name)) { return { ok: false, error: "forbidden" }; }
      }
      data[of] = who.name;
    }
    if (tab === "ai") { data.by = who.name; }
    if (tab === "attendance") { data.who = who.name; }
  }

  var row = conf.keys.map(function (k) { return cell_(conf, k, data[k]); });

  if (tab === "clients") {
    var price = Number(data.price || 0), paid = Number(data.paid || 0);
    row[conf.keys.indexOf("balance")] = String(Math.max(0, price - paid));
  }

  if (target > 0) {
    sh.getRange(target, 1, 1, width).setValues([row.concat([id])]);
    return { ok: true, id: id };
  }

  var newId = id || ("r" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100));
  sh.appendRow(row.concat([newId]));
  return { ok: true, id: newId };
}

function del_(who, tab, id) {
  var role = who.role;
  if (!TABLES[tab]) { return { ok: false, error: "tab" }; }
  if (!PERM[role] || PERM[role].del.indexOf(tab) === -1) {
    return { ok: false, error: "forbidden" };
  }
  var conf = TABLES[tab];
  var sh = sheetOf_(tab);
  if (!sh) { return { ok: false, error: "sheet" }; }
  var ids = idColumn_(sh, conf.heads.length + 1);
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i]) === String(id)) {
      if (role === "staff") {
        var of = OWNER_FIELD[tab];
        var old = rowAt_(sh, conf, i + 2);
        if (of && String(old[of] || "") !== String(who.name)) { return { ok: false, error: "forbidden" }; }
      }
      sh.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, error: "notfound" };
}

function rowAt_(sh, conf, rowNumber) {
  var width = conf.heads.length + 1;
  var r = sh.getRange(rowNumber, 1, 1, width).getValues()[0];
  var obj = { id: String(r[conf.heads.length] || "").trim() };
  conf.keys.forEach(function (k, i) {
    var v = r[i];
    if (v instanceof Date) { v = iso_(v); }
    obj[k] = v;
  });
  return obj;
}

function idColumn_(sh, width) {
  var last = sh.getLastRow();
  if (last < 2) { return []; }
  var col = sh.getRange(2, width, last - 1, 1).getValues();
  return col.map(function (r) { return String(r[0] || "").trim(); });
}

function cell_(conf, key, v) {
  if (conf.bools && conf.bools.indexOf(key) !== -1) { return (v === true || v === "true" || v === 1) ? "نعم" : "لا"; }
  if (conf.nums && conf.nums.indexOf(key) !== -1) {
    var n = Number(v);
    return isFinite(n) ? String(n) : "0";
  }
  if (conf.dates && conf.dates.indexOf(key) !== -1) {
    return String(v || "").slice(0, 10);
  }
  return String(v == null ? "" : v);
}

function iso_(d) {
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
}

/* ================== التجهيز (مرة واحدة) ================== */
function setup() {
  var ss = ss_();
  Object.keys(TABLES).forEach(function (key) { createSheet_(ss, key); });
  return "تم تجهيز " + Object.keys(TABLES).length + " تبويب: " +
    Object.keys(TABLES).map(function (k) { return TABLES[k].name; }).join(" · ");
}

/**
 * ترحيل الهيدر بس (من غير أي حاجة تانية): بيضيف أي عمود جديد ناقص في أي
 * تبويب، من غير ما يمسح صف ولا يغيّر ID. بتتنفّذ أوتوماتيك قبل أي قراءة/
 * كتابة، والزرار ده للتنفيذ اليدوي من قايمة «مسار» في الشيت.
 */
function migrate() {
  var ss = ss_();
  var done = Object.keys(TABLES).map(function (key) {
    var conf = TABLES[key];
    var sh = sheetOf_(key);          // بيعمل الهيدر + فورمات الأعمدة النصية
    var idCol = idColOf_(headerRow_(sh));
    return conf.name + " (" + (conf.heads.length + 1) + " عمود، ID في " + idCol + ")";
  });
  return "الهيدر اتظبط: " + done.join(" · ");
}

function createSheet_(ss, key) {
  var conf = TABLES[key];
  var sh = ss.getSheetByName(conf.name);
  if (!sh) { sh = ss.insertSheet(conf.name); }

  writeHeads_(sh, conf);

  conf.heads.forEach(function (h, i) {
    var col = i + 1;
    if (conf.dates && conf.dates.indexOf(conf.keys[i]) !== -1) {
      sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("@");
    }
    if (conf.nums && conf.nums.indexOf(conf.keys[i]) !== -1) {
      sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("0");
    }
    if (conf.texts && conf.texts.indexOf(conf.keys[i]) !== -1) {
      sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("@");
    }
  });
  return sh;
}

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("مسار")
    .addItem("تجهيز الشيت (١٠ تبويبات)", "setup")
    .addItem("تظبيط أعمدة الشيت (migration)", "migrate")
    .addItem("تغيير باسورد المالك", "promptPassword")
    .addItem("إضافة موظف (كود)", "promptAddStaff")
    .addItem("كود جديد لموظف", "promptStaffCode")
    .addItem("مفتاح Gemini", "promptGeminiKey")
    .addToUi();
}

function promptPassword() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt("باسورد المالك", "اكتب الباسورد الجديد للوحة (٨ حروف على الأقل):", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) { return; }
  var pw = String(res.getResponseText() || "");
  if (pw.length < 8) {
    ui.alert("الباسورد قصير", "خليه ٨ حروف على الأقل.", ui.ButtonSet.OK);
    return;
  }
  PropertiesService.getScriptProperties().setProperty(P_PASS, sha256_(pw));
  CacheService.getScriptCache().remove("fails");
  PropertiesService.getScriptProperties().deleteProperty(P_LOCK);
  ui.alert("تم", "الباسورد اتسجل. مفيش أي نسخة منه في الشيت ولا في الصفحة.", ui.ButtonSet.OK);
}

function setOwnerPassword() { promptPassword(); }

/** إضافة موظف من الشيت: بيسأل على الاسم وبيطلع كود من ٦ أرقام مرة واحدة. */
function promptAddStaff() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt("موظف جديد", "اكتب اسم الموظف:", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) { return; }
  var out = staffAdd_(res.getResponseText());
  if (!out.ok) {
    ui.alert("مش عارف", out.error === "exists" ? "في موظف بالاسم ده." : "الاسم قصير.", ui.ButtonSet.OK);
    return;
  }
  ui.alert("الموظف اتضاف: " + out.name,
    "الكود بتاعه: " + out.code + "\n\nالكود ده مش بيتخزن ولا بيظهر تاني. ابعتهوله دلوقتي.",
    ui.ButtonSet.OK);
}

function promptStaffCode() {
  var ui = SpreadsheetApp.getUi();
  var list = staffAll_();
  if (!list.length) { ui.alert("مفيش موظفين", "ضيف موظف الأول.", ui.ButtonSet.OK); return; }
  var names = list.map(function (s) { return s.name; });
  var res = ui.prompt("كود جديد", "اسم الموظف: " + names.join(" · "), ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) { return; }
  var want = String(res.getResponseText() || "").trim();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].name) === want) {
      var out = staffNewCode_(list[i].id);
      ui.alert("كود جديد لـ " + want, "الكود: " + out.code + "\n\nالكود القديم اتبطّل.", ui.ButtonSet.OK);
      return;
    }
  }
  ui.alert("مفيش موظف بالاسم ده", names.join(" · "), ui.ButtonSet.OK);
}

/** مفتاح Gemini بيتحفظ في Script Properties بس. */
function promptGeminiKey() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt("مفتاح Gemini", "الصق المفتاح من Google AI Studio (بيتحفظ في Script Properties ومش بيظهر في الشيت):", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) { return; }
  var key = String(res.getResponseText() || "").trim();
  var props = PropertiesService.getScriptProperties();
  if (!key) {
    props.deleteProperty(P_GEMINI);
    ui.alert("تم", "المفتاح اتمسح. زرار الذكاء هيقول «الإعداد ناقص» لحد ما تحط مفتاح.", ui.ButtonSet.OK);
    return;
  }
  props.setProperty(P_GEMINI, key);
  ui.alert("تم", "المفتاح اتحفظ. زرار الذكاء شغال دلوقتي.", ui.ButtonSet.OK);
}

function setGeminiKey() { promptGeminiKey(); }

/* ================== الذكاء (Gemini) ================== */
function geminiKey_() {
  return String(PropertiesService.getScriptProperties().getProperty(P_GEMINI) || "").trim();
}

function geminiModel_() {
  return String(PropertiesService.getScriptProperties().getProperty(P_MODEL) || "").trim();
}

/** المالك بس هو اللي بيحط المفتاح أو يغيّره. بيتحفظ في Script Properties. */
function aiSetKey_(key) {
  var k = String(key || "").trim();
  if (k.length < 20) { return { ok: false, error: "short" }; }
  if (!/^[A-Za-z0-9._\-]+$/.test(k)) { return { ok: false, error: "chars" }; }
  var props = PropertiesService.getScriptProperties();
  props.setProperty(P_GEMINI, k);
  if (!String(props.getProperty(P_MODEL) || "").trim()) { props.setProperty(P_MODEL, "gemini-3.5-flash-lite"); }
  return { ok: true, ready: true, model: geminiModel_() };
}

function aiStatus_() {
  return {
    ok: true,
    ready: !!geminiKey_(),
    model: geminiModel_() || "(افتراضي)",
    version: VERSION
  };
}

function aiRun_(who, kind, target, note) {
  var key = geminiKey_();
  if (!key) { return { ok: false, error: "nokey" }; }
  var kinds = { reply: "رد جاهز للعميل", post: "منشور", follow: "متابعة" };
  if (!kinds[kind]) { return { ok: false, error: "kind" }; }

  var ctx = aiContext_(target);
  var prompt = aiPrompt_(kind, ctx, note, who.name);
  var res = callGemini_(prompt, key);
  if (!res.ok) { return res; }

  var ask = kinds[kind] + (target ? " · " + target : "") + (note ? " · " + note : "");
  var row = { date: iso_(new Date()), ask: ask, by: String(who.name || "المالك"), status: "تم", reply: res.text };
  var sh = sheetOf_("ai");
  var conf = TABLES.ai;
  sh.appendRow(conf.keys.map(function (k) { return cell_(conf, k, row[k]); })
    .concat(["r" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100)]));

  return { ok: true, text: res.text, model: res.model, kind: kind, target: target };
}

function aiContext_(target) {
  var clients = readTable_("clients");
  var tasks = readTable_("tasks");
  var replies = readTable_("replies");
  var posts = readTable_("posts");
  var contacts = readTable_("contacts");
  var client = null;
  var want = String(target || "").trim();
  if (want) {
    clients.forEach(function (c) { if (String(c.name) === want) { client = c; } });
  }
  function byClient(list) {
    if (!want) { return list.slice(0, 8); }
    return list.filter(function (r) { return String(r.client || "") === want; }).slice(0, 8);
  }
  return {
    client: client,
    clients: clients.slice(0, 20),
    tasks: byClient(tasks),
    openTasks: tasks.filter(function (t) { return String(t.done) !== "نعم"; }).slice(0, 10),
    replies: byClient(replies),
    pendingReplies: replies.filter(function (r) { return String(r.answered) !== "نعم"; }).slice(0, 10),
    posts: byClient(posts),
    contacts: byClient(contacts)
  };
}

function lineOf_(o, keys) {
  return keys.filter(function (k) { return o[k] !== "" && o[k] != null; })
    .map(function (k) { return k + ": " + o[k]; }).join(" | ");
}

function aiPrompt_(kind, ctx, note, who) {
  var c = ctx.client;
  var parts = [];
  parts.push("إنت مساعد شغل لصاحب مشروع صغير في مصر اسمه «مسار» (تصميم وإدارة صفحات لعملاء محليين).");
  parts.push("اكتب بالمصري العامي، قصير ومباشر، من غير مقدمات ولا كلام فاضي. من غير إيموجي كتير (أقصى ٢).");
  parts.push("");
  if (c) {
    parts.push("بيانات العميل: " + lineOf_(c, ["name", "activity", "status", "price", "paid", "balance", "lastContact", "source", "stage"]));
  } else {
    parts.push("العملاء عندي: " + ctx.clients.map(function (x) { return x.name + " (" + (x.activity || "") + ")"; }).join(" · "));
  }
  if (ctx.tasks.length) {
    parts.push("مهام مرتبطة: " + ctx.tasks.map(function (t) { return t.title + (String(t.done) === "نعم" ? " [خلصت]" : " [مفتوحة]"); }).join(" · "));
  }
  if (ctx.openTasks.length) {
    parts.push("مهام مفتوحة بشكل عام: " + ctx.openTasks.map(function (t) { return t.title; }).join(" · "));
  }
  if (ctx.replies.length) {
    parts.push("رسايل جاية: " + ctx.replies.map(function (r) { return "«" + r.text + "»"; }).join(" · "));
  }
  if (ctx.posts.length) {
    parts.push("منشورات قبل كده: " + ctx.posts.map(function (p) { return (p.title || "") + " (" + (p.reach || 0) + " وصول، " + (p.eng || 0) + " تفاعل)"; }).join(" · "));
  }
  if (ctx.contacts.length) {
    parts.push("آخر كلام معاهم: " + ctx.contacts.map(function (k) { return (k.date || "") + " " + (k.note || ""); }).join(" · "));
  }
  if (note) { parts.push("ملاحظة من صاحب المشروع: " + note); }
  parts.push("");
  if (kind === "reply") {
    parts.push("اكتب رد واتساب جاهز أبعتّه للعميل ده. لازم: يفتكر اللي اتكلمنا فيه، يجاوب على السؤال لو موجود، ويقفل بخطوة واحدة واضحة (ميعاد أو سعر أو طلب بسيط). ٤ سطور كتير.");
    parts.push("اكتب نص الرد بس، من غير أي شرح قبله أو بعده.");
  } else if (kind === "post") {
    parts.push("اكتب منشور سوشيال ميديا جاهز للعميل ده: أول سطر يشد، وبعده ٣ لـ ٤ سطور فايدة، وقفلة بدعوة واحدة (كلمنا/اطلب). وحط في الآخر ٥ هاشتاجات محلية.");
    parts.push("اكتب المنشور بس، من غير أي شرح.");
  } else {
    parts.push("اكتب رسالة متابعة قصيرة (٣ سطور) أبعتها للعميل ده النهاردة عشان نحرّك الشغل أو نقفل الفلوس، على حسب حالته.");
    parts.push("اكتب الرسالة بس، من غير أي شرح.");
  }
  return parts.join("\n");
}

function callGemini_(prompt, key) {
  var list = [];
  var chosen = geminiModel_();
  if (chosen) { list.push(chosen); }
  ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3-flash-preview"].forEach(function (m) {
    if (list.indexOf(m) === -1) { list.push(m); }
  });

  var lastErr = "";
  for (var i = 0; i < list.length; i++) {
    var model = list[i];
    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key);
    var payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.75, maxOutputTokens: 900 }
    };
    try {
      var resp = UrlFetchApp.fetch(url, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      var code = resp.getResponseCode();
      var body = resp.getContentText();
      if (code === 200) {
        var data = JSON.parse(body);
        var text = "";
        try {
          var cands = data.candidates || [];
          if (cands.length) {
            var ps = (cands[0].content && cands[0].content.parts) || [];
            ps.forEach(function (p) { if (p.text) { text += p.text; } });
          }
        } catch (e2) {}
        text = String(text || "").trim();
        if (text) { return { ok: true, text: text, model: model }; }
        lastErr = "empty:" + model;
      } else if (code === 404) {
        lastErr = "model:" + model;
      } else if (code === 400 || code === 403) {
        // مفتاح غلط أو مفيهوش صلاحية — مفيش فايدة من تجربة موديل تاني
        var msg = "المفتاح مش راضي يشتغل";
        try { var err = JSON.parse(body).error; if (err && err.message) { msg = err.message; } } catch (e3) {}
        return { ok: false, error: "key", message: msg };
      } else if (code === 503) {
        // الموديل مشغول — نجرّب اللي بعده فورًا بدل ما نعلّق
        lastErr = "busy:" + model;
      } else if (code === 429) {
        return { ok: false, error: "limit", message: "الحد اليومي بتاع المفتاح خلص. جرّب بعد شوية." };
      } else {
        lastErr = "http:" + code;
      }
    } catch (err) {
      lastErr = String(err && err.message ? err.message : err);
    }
  }
  return { ok: false, error: "gemini", message: lastErr || "مش عارف أوصل لـ Gemini" };
}
