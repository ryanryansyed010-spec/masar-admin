/**
 * مسار — لوحة الإدارة (الخلفية)
 * ------------------------------------------------------------
 * ده الكود اللي بيتلزق في Apps Script المرتبط بشيت مسار الخاص.
 * - الباسورد بيتأكد هنا، مش في الصفحة.
 * - الصفحة بتاخد توكن بعد الدخول، ومفيش أي بيانات بتوصل قبل التوكن.
 * - الشيت يفضل خاص على حسابك، والسكربت هو اللي بيقرا ويكتب فيه.
 * - مفيش باسورد ولا مفتاح مكتوب في الملف ده: الباسورد بيتخزن هاش بس
 *   في Script Properties (اسمه OWNER_PASS_HASH).
 * ------------------------------------------------------------
 * التشغيل مرة واحدة من داخل الشيت:
 *   ١) Extensions ← Apps Script، الزق الملف ده كله.
 *   ٢) اختار الدالة setup وشغّلها، ووافق على الصلاحيات.
 *   ٣) Deploy ← New deployment ← Web app
 *      Execute as: Me   |   Who has access: Anyone
 *   ٤) خد رابط الـ /exec وحطه في assets/config.js عند apiUrl.
 * التفاصيل كلها في apps-script/SETUP.md
 */

/* ================== التعريفات ================== */
var TABLES = {
  clients: {
    name: "عملاء",
    keys: ["name", "activity", "phone", "status", "price", "paid", "balance", "lastContact"],
    heads: ["الاسم", "النشاط", "الرقم", "الحالة", "السعر", "المدفوع", "الباقي", "آخر تواصل"],
    nums: ["price", "paid", "balance"],
    dates: ["lastContact"]
  },
  tasks: {
    name: "مهام",
    keys: ["title", "client", "due", "done"],
    heads: ["المهمة", "العميل", "تستحق امتى", "تم"],
    nums: [],
    dates: ["due"],
    bools: ["done"]
  },
  posts: {
    name: "منشورات",
    keys: ["client", "title", "date", "published", "reach", "eng", "replies"],
    heads: ["العميل", "المنشور", "التاريخ", "اتنشر", "وصول", "تفاعل", "ردود"],
    nums: ["reach", "eng", "replies"],
    dates: ["date"],
    bools: ["published"]
  },
  replies: {
    name: "ردود",
    keys: ["client", "platform", "text", "date", "answered"],
    heads: ["الاسم", "المنصة", "نص الرسالة", "التاريخ", "اترد؟"],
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
    keys: ["date", "dir", "amount", "reason", "client"],
    heads: ["التاريخ", "داخل/خارج", "المبلغ", "السبب", "العميل"],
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
  }
};

var ID_HEAD = "ID";
var P_PASS = "OWNER_PASS_HASH";
var P_LOCK = "LOCK_UNTIL";
var P_SHEET = "SPREADSHEET_ID";
var TOKEN_HOURS = 6;
var MAX_TRIES = 6;
var LOCK_MINUTES = 15;

/* ================== الدخول ================== */
function doGet(e) { return handle_(e); }
function doPost(e) { return handle_(e); }

function handle_(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var action = String(p.action || "");
  var out;
  try {
    if (action === "login") {
      out = login_(String(p.pw || ""));
    } else if (action === "data") {
      out = guard_(p.token) || { ok: true, rows: readAll_() };
    } else if (action === "save") {
      out = guard_(p.token) || save_(String(p.tab || ""), String(p.id || ""), String(p.data || "{}"));
    } else if (action === "del") {
      out = guard_(p.token) || del_(String(p.tab || ""), String(p.id || ""));
    } else if (action === "logout") {
      out = guard_(p.token) || logout_(p.token);
    } else if (action === "ping") {
      out = { ok: true, version: 1 };
    } else {
      out = { ok: false, error: "action" };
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

function login_(pw) {
  var props = PropertiesService.getScriptProperties();
  var lockUntil = Number(props.getProperty(P_LOCK) || 0);
  if (lockUntil && Date.now() < lockUntil) {
    return { ok: false, error: "locked", retry: Math.ceil((lockUntil - Date.now()) / 60000) };
  }

  var saved = String(props.getProperty(P_PASS) || "");
  if (!saved) {
    return { ok: false, error: "setup", message: "لسه مفيش باسورد متسجل. شغّل setOwnerPassword من Apps Script." };
  }
  if (!pw) { return { ok: false, error: "wrong" }; }

  var got = sha256_(pw);
  if (got !== saved) {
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
  CacheService.getScriptCache().put("tok:" + token, "1", TOKEN_HOURS * 3600);
  return { ok: true, token: token, hours: TOKEN_HOURS };
}

function guard_(token) {
  var t = String(token || "");
  if (!t) { return { ok: false, error: "auth" }; }
  var v = CacheService.getScriptCache().get("tok:" + t);
  if (!v) { return { ok: false, error: "auth" }; }
  return null;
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
  return sh;
}

function readAll_() {
  var out = {};
  Object.keys(TABLES).forEach(function (key) {
    out[key] = readTable_(key);
  });
  return out;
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
function save_(tab, id, dataJson) {
  if (!TABLES[tab]) { return { ok: false, error: "tab" }; }
  var conf = TABLES[tab];
  var data;
  try { data = JSON.parse(dataJson || "{}"); } catch (e) { return { ok: false, error: "json" }; }

  var sh = sheetOf_(tab);
  if (!sh) { return { ok: false, error: "sheet" }; }
  var width = conf.heads.length + 1;
  var row = conf.keys.map(function (k) { return cell_(conf, k, data[k]); });

  if (tab === "clients") {
    var price = Number(data.price || 0), paid = Number(data.paid || 0);
    row[conf.keys.indexOf("balance")] = String(Math.max(0, price - paid));
  }

  var ids = idColumn_(sh, width);
  var target = -1;
  if (id) {
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i]) === String(id)) { target = i + 2; break; }
    }
  }

  if (target > 0) {
    sh.getRange(target, 1, 1, width).setValues([row.concat([id])]);
    return { ok: true, id: id };
  }

  var newId = id || ("r" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100));
  sh.appendRow(row.concat([newId]));
  return { ok: true, id: newId };
}

function del_(tab, id) {
  if (!TABLES[tab]) { return { ok: false, error: "tab" }; }
  var conf = TABLES[tab];
  var sh = sheetOf_(tab);
  if (!sh) { return { ok: false, error: "sheet" }; }
  var ids = idColumn_(sh, conf.heads.length + 1);
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i]) === String(id)) {
      sh.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, error: "notfound" };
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
  return "تم تجهيز ٧ تبويبات: " + Object.keys(TABLES).map(function (k) { return TABLES[k].name; }).join(" · ");
}

function createSheet_(ss, key) {
  var conf = TABLES[key];
  var sh = ss.getSheetByName(conf.name);
  if (!sh) { sh = ss.insertSheet(conf.name); }

  var width = conf.heads.length + 1;
  sh.getRange(1, 1, 1, width).setValues([conf.heads.concat([ID_HEAD])]);
  sh.getRange(1, 1, 1, width)
    .setBackground("#1b1712").setFontColor("#fdf6ec").setFontWeight("bold")
    .setVerticalAlignment("middle").setHorizontalAlignment("right");
  sh.setRowHeight(1, 34);
  sh.setFrozenRows(1);

  conf.heads.forEach(function (h, i) {
    var col = i + 1;
    if (conf.dates && conf.dates.indexOf(conf.keys[i]) !== -1) {
      sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("@");
    }
    if (conf.nums && conf.nums.indexOf(conf.keys[i]) !== -1) {
      sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("0");
    }
  });
  sh.getRange(1, width).setValue(ID_HEAD);
  sh.hideColumns(width);
  return sh;
}

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("مسار")
    .addItem("تجهيز الشيت (٧ تبويبات)", "setup")
    .addItem("تغيير باسورد المالك", "promptPassword")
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

/**
 * بديل لو مش عايز تستخدم القايمة: نادي الدالة دي من المحرر
 * وهي هتسألك على الباسورد في نافذة.
 */
function setOwnerPassword() {
  promptPassword();
}
