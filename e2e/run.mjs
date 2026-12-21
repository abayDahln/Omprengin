// Omprengin end-to-end smoke test for all three roles.
//
// Run from the repo root:
//   node e2e/run.mjs
//
// Requirements:
//   - backend dev server on http://localhost:5000 with seeded demo accounts
//   - frontend dev server on http://localhost:5173
//   - Chrome or Edge installed (override with CHROME_PATH)
//
// The test creates its own class + student and only deletes rows it created.
// A menu is created only when today has none, and is deleted only if the test
// created it. Set E2E_BASE_URL / E2E_API_URL / E2E_PASSWORD to override defaults.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const API = process.env.E2E_API_URL ?? "http://localhost:5000/api";
const PASSWORD = process.env.E2E_PASSWORD ?? "Omprengin123!";
const ADMIN = "admin";
const STAFF = "staff-2@omprengin.local";
const STAMP = Date.now().toString(36);
const CLASS_NAME = "E2E " + STAMP;
const STUDENT_NAME = "Siswa E2E " + STAMP;
const STUDENT_USERNAME = "e2e-" + STAMP;
const STUDENT_PASSWORD = "E2ePassword123!";
const MENU_ITEM = "Nasi E2E " + STAMP;
const TODAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
const DAY = new Date(TODAY + "T00:00:00.000Z");

const results = [];
let page = null;
let chrome = null;
let profileDir = null;
let prisma = null;
let classId = null;
let studentId = null;
let staffId = null;
let menuId = null;
let menuOwned = false;
let originalMenuStatus = null;
let fatal = false;

function check(name, ok, detail) {
  results.push({ name, ok, detail: detail ?? "" });
  if (ok) console.log("  ok   " + name);
  else console.log("  FAIL " + name + (detail ? " - " + detail : ""));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(pathname, options = {}) {
  const res = await fetch(API + pathname, {
    method: options.method ?? "GET",
    headers: {
      ...(options.token ? { Authorization: "Bearer " + options.token } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error("API " + (options.method ?? "GET") + " " + pathname + " -> " + res.status + " " + text.slice(0, 300));
  }
  return data;
}

async function apiMaybe(pathname, options) {
  try {
    return await api(pathname, options);
  } catch (error) {
    if (String(error.message).includes(" -> 404 ")) return null;
    throw error;
  }
}

async function apiLogin(identifier, password) {
  return api("/auth/login", { method: "POST", body: { identifier, password } });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].filter(Boolean);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("Chrome/Edge not found. Set CHROME_PATH.");
  return found;
}

async function launchChrome(port, userDataDir) {
  const child = spawn(findChrome(), [
    "--headless=new",
    "--remote-debugging-port=" + port,
    "--user-data-dir=" + userDataDir,
    "--window-size=390,900",
    "--disable-gpu",
    "--no-first-run",
    "about:blank",
  ], { stdio: "ignore" });

  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const res = await fetch("http://localhost:" + port + "/json/version");
      if (res.ok) return child;
    } catch {
      // Chrome is still starting.
    }
    await sleep(250);
  }
  throw new Error("Chrome did not expose the debugging port.");
}

class CdpPage {
  constructor(socket) {
    this.socket = socket;
    this.seq = 0;
    this.pending = new Map();
    this.exceptions = [];
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        this.pending.get(message.id)(message);
        this.pending.delete(message.id);
      }
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params.exceptionDetails;
        this.exceptions.push(details.exception?.description ?? details.text ?? "unknown exception");
      }
    });
  }

  static async connect(port) {
    let target = null;
    for (let attempt = 0; attempt < 40 && !target; attempt += 1) {
      const targets = await (await fetch("http://localhost:" + port + "/json/list")).json();
      target = targets.find((item) => item.type === "page") ?? null;
      if (!target) await sleep(250);
    }
    if (!target) throw new Error("No page target in Chrome.");
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    const instance = new CdpPage(socket);
    await instance.send("Page.enable");
    await instance.send("Runtime.enable");
    return instance;
  }

  send(method, params = {}) {
    return new Promise((resolve) => {
      const id = ++this.seq;
      this.pending.set(id, resolve);
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const response = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (response.result?.exceptionDetails) {
      throw new Error("eval failed: " + JSON.stringify(response.result.exceptionDetails).slice(0, 400));
    }
    return response.result?.result?.value;
  }

  async waitFor(expression, label, timeout = 25000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await this.eval(expression)) return true;
      await sleep(250);
    }
    throw new Error("Timed out waiting for " + label);
  }

  async nav(url, readyExpression, label) {
    await this.send("Page.navigate", { url });
    await this.waitFor("document.readyState === 'complete'", "load " + url);
    if (readyExpression) await this.waitFor(readyExpression, label ?? url);
  }

  async setValue(selector, value) {
    const expression = "(() => {"
      + " const el = document.querySelector(" + JSON.stringify(selector) + ");"
      + " if (!el) return false;"
      + " const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype"
      + "   : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype"
      + "   : HTMLInputElement.prototype;"
      + " const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;"
      + " setter.call(el, " + JSON.stringify(value) + ");"
      + " el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));"
      + " return true;"
      + "})()";
    const ok = await this.eval(expression);
    if (!ok) throw new Error("Cannot set " + selector);
  }

  async clickButton(text, rootSelector) {
    const root = rootSelector ? "document.querySelector(" + JSON.stringify(rootSelector) + ")" : "document";
    const expression = "(() => {"
      + " const root = " + root + ";"
      + " if (!root) return false;"
      + " const wanted = " + JSON.stringify(text) + ";"
      + " const button = [...root.querySelectorAll('button')].find((item) => item.textContent.trim() === wanted || item.textContent.includes(wanted));"
      + " if (!button) return false;"
      + " button.click();"
      + " return true;"
      + "})()";
    const ok = await this.eval(expression);
    if (!ok) throw new Error("Button not found: " + text);
  }

  async text() {
    return this.eval("document.body.innerText");
  }

  async screenshot(file) {
    const response = await this.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(file, Buffer.from(response.result.data, "base64"));
  }
}

async function login(identifier, password, expectedPath) {
  await page.nav(APP + "/", "document.readyState === 'complete'", "app root");
  // Skip the first-run intro: it is exercised separately by testOnboarding().
  await page.eval("localStorage.clear(); sessionStorage.clear(); localStorage.setItem('omprengin.onboarded', '1'); true");
  await page.nav(APP + "/login", "!!document.querySelector('#identifier')", "login form");
  await page.setValue("#identifier", identifier);
  await page.setValue("#password", password);
  await page.eval("document.querySelector('form').requestSubmit(); true");
  await page.waitFor("location.pathname === " + JSON.stringify(expectedPath), "redirect to " + expectedPath);
}

async function setupData() {
  const admin = await apiLogin(ADMIN, PASSWORD);
  const staff = await apiLogin(STAFF, PASSWORD);
  staffId = staff.user.id;

  const createdClass = await api("/classes", {
    method: "POST",
    token: staff.token,
    body: { name: CLASS_NAME, student_capacity: 5 },
  });
  classId = createdClass.class.id;

  const createdStudent = await api("/students", {
    method: "POST",
    token: staff.token,
    body: {
      name: STUDENT_NAME,
      username: STUDENT_USERNAME,
      password: STUDENT_PASSWORD,
      class_id: classId,
    },
  });
  studentId = createdStudent.student.id;

  const existing = await apiMaybe("/menus?date=" + TODAY, { token: admin.token });
  if (existing?.menu) {
    menuId = existing.menu.id;
    menuOwned = false;
  }
  return { admin, staff };
}

async function testOnboarding() {
  // A fresh browser profile has no storage, so the intro must come before login.
  await page.nav(APP + "/", "location.pathname === '/welcome'", "onboarding screen");
  await page.waitFor("document.body.innerText.includes('Lewati')", "onboarding copy");
  check("first run shows onboarding", true);

  await page.clickButton("Lanjut");
  await sleep(400);
  const onLastSlide = await page.eval("document.body.innerText.includes('Mulai')");
  check("onboarding reaches the last slide", onLastSlide === true);

  await page.clickButton("Mulai");
  await page.waitFor("location.pathname === '/login' && !!document.querySelector('#identifier')", "login after onboarding");
  const flag = await page.eval("localStorage.getItem('omprengin.onboarded')");
  check("onboarding completion is stored", flag === "1");

  // A reload must not show the intro again.
  await page.send("Page.reload");
  await page.waitFor("document.readyState === 'complete'", "reload after onboarding");
  await page.waitFor("location.pathname === '/login'", "login stays after reload");
  check("onboarding is shown only once", true);
}

async function testAdmin() {
  await login(ADMIN, PASSWORD, "/admin");
  await page.waitFor("document.body.innerText.includes('Dapur hari ini')", "admin home");
  check("admin home renders", true);

  await page.nav(APP + "/admin/menu", "document.body.innerText.includes('Tambah menu')", "admin menu list");
  check("admin menu list renders", true);

  await page.nav(APP + "/admin/menu/edit", "document.body.innerText.includes('Tambah/Edit menu')", "admin menu editor");
  await page.waitFor("document.body.innerText.includes('Total produksi')", "menu form");
  check("admin menu page loads", true);

  if (!menuId) {
    await page.setValue("#menu-item-0", MENU_ITEM);
    await page.setValue("#total-produced", "10");
    await page.eval("document.querySelector('form').requestSubmit(); true");
    await page.waitFor("document.body.innerText.includes('Menu berhasil disimpan.')", "menu save notice");
    const saved = await api("/menus?date=" + TODAY, { token: (await apiLogin(ADMIN, PASSWORD)).token });
    menuId = saved.menu.id;
    menuOwned = true;
    check("admin creates today's menu", saved.menu.menuItems.includes(MENU_ITEM), JSON.stringify(saved.menu.menuItems));
  } else {
    check("admin menu page shows existing menu", true);
  }

  // Keep today's menu in transit first: the admin advances it through the UI, and
  // pickup/return stays closed until it reaches arrived. The original status is
  // restored in cleanup.
  const adminToken = (await apiLogin(ADMIN, PASSWORD)).token;
  const todayMenu = await api("/menus?date=" + TODAY, { token: adminToken });
  originalMenuStatus = todayMenu.menu.logisticsStatus;
  await api("/menus/" + todayMenu.menu.id + "/logistics", {
    method: "PATCH",
    token: adminToken,
    body: { logistics_status: "in_transit" },
  });

  const closedStaff = await apiLogin(STAFF, PASSWORD);
  const closedResponse = await fetch(API + "/qr/generate", {
    method: "POST",
    headers: { Authorization: "Bearer " + closedStaff.token, "Content-Type": "application/json" },
    body: "{}",
  });
  const closedText = await closedResponse.text();
  check(
    "QR generation is closed before MBG arrives",
    closedResponse.status === 409 && /transactions are closed/i.test(closedText),
    closedResponse.status + " " + closedText.slice(0, 120),
  );

  await page.nav(APP + "/admin", "document.body.innerText.includes('Status MBG')", "admin status card");
  await page.clickButton("Sudah sampai");
  await page.waitFor("document.body.innerText.includes('Status MBG diperbarui.')", "status update notice");
  check("admin updates MBG status", true);

  await page.nav(APP + "/admin/menu/edit", "document.body.innerText.includes('Tambah/Edit menu')", "admin menu draft");
  await page.setValue("#menu-item-0", "Draft makanan");
  // Use in-app links, not a full reload: the draft lives in memory for the app session.
  await page.eval("document.querySelector('a[href=\"/admin\"]').click(); true");
  await page.waitFor("location.pathname === '/admin'", "leave menu");
  await page.waitFor("!!document.querySelector('a[href=\"/admin/menu/edit\"]')", "admin menu edit link");
  await page.eval("document.querySelector('a[href=\"/admin/menu/edit\"]').click(); true");
  await page.waitFor("location.pathname === '/admin/menu/edit'", "return to menu");
  await page.waitFor("document.body.innerText.includes('Tambah/Edit menu')", "draft menu rendered");
  await page.waitFor("!!document.querySelector('#menu-item-0')", "draft input rendered");
  const draftValue = await page.eval("document.querySelector('#menu-item-0').value");
  check("menu draft survives navigation", draftValue === "Draft makanan", draftValue);

  await page.nav(APP + "/admin/rekap", "document.body.innerText.includes('Rekap')", "admin recap");
  check("admin recap renders", true);
  return true;
}

async function testStaff() {
  await login(STAFF, PASSWORD, "/staff");
  await page.waitFor("document.body.innerText.includes('Kondisi MBG')", "staff home");
  check("staff home renders", true);

  await page.nav(APP + "/staff/qr", "document.body.innerText.includes('QR & scan')", "staff QR page");
  await page.clickButton("Buat QR");
  await page.waitFor("!!document.querySelector('code')", "QR token rendered");
  const token = await page.eval("document.querySelector('code').textContent.trim()");
  check("staff generates QR", token.length === 6, "token length " + token.length);

  await page.nav(APP + "/staff/qr?tab=scan", "document.body.innerText.includes('Pindai QR')", "staff scan tab");
  await page.waitFor("!!document.querySelector('#qr-token')", "staff scan token input");
  await page.setValue("#qr-token", token);
  await page.clickButton("Lanjut");
  await page.waitFor("location.pathname === '/staff/request' && !!document.querySelector('#student-search')", "student picker loaded");
  await page.setValue("#student-search", STUDENT_NAME);
  // The picker is a shadcn/Radix Select: open the trigger, then click the rendered option.
  await page.waitFor("!!document.querySelector('#requester-student')", "student picker ready");
  await page.eval("document.querySelector('#requester-student').click(); true");
  await page.waitFor(
    "(() => { const trigger = document.querySelector('#requester-student'); return trigger && trigger.getAttribute('aria-expanded') === 'true'; })()",
    "student picker opened",
  );
  await page.waitFor(
    "(() => { return [...document.querySelectorAll('[role=\"option\"]')].some((option) => option.textContent.includes(" + JSON.stringify(STUDENT_NAME) + ")); })()",
    "student option",
  );
  const selected = await page.eval("(() => {"
    + " const option = [...document.querySelectorAll('[role=\"option\"]')].find((item) => item.textContent.includes(" + JSON.stringify(STUDENT_NAME) + "));"
    + " if (!option) return false;"
    + " option.click();"
    + " return true;"
    + "})()");
  check("staff selects student", selected === true);
  await page.eval("document.querySelector('form').requestSubmit(); true");
  await page.waitFor("document.body.innerText.includes('terkirim')", "staff scan notice");
  check("staff scans for student", true);

  await page.waitFor(
    "(() => { const badge = document.querySelector('aside a[href=\"/staff/requests\"] span[aria-label]'); return badge && badge.textContent.trim() === '1'; })()",
    "desktop request badge",
  );
  check("desktop nav shows realtime pending badge", true);

  await page.nav(APP + "/staff/requests", "document.body.innerText.includes('Antrean request')", "staff requests");
  await page.waitFor("document.body.innerText.includes(" + JSON.stringify(STUDENT_NAME) + ")", "pending request row");
  const clicked = await page.eval("(() => {"
    + " const row = [...document.querySelectorAll('[data-slot=\"card\"]')].find((item) => item.innerText.includes(" + JSON.stringify(STUDENT_NAME) + "));"
    + " if (!row) return false;"
    + " const button = [...row.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Setujui');"
    + " if (!button) return false;"
    + " button.click();"
    + " return true;"
    + "})()");
  check("staff sees approve action", clicked === true);
  await page.waitFor("document.body.innerText.includes('Request disetujui.')", "approve notice");
  check("staff approves request", true);

  await page.waitFor(
    "!document.querySelector('aside a[href=\"/staff/requests\"] span[aria-label]')",
    "desktop badge cleared",
  );
  check("desktop nav clears the badge after approval", true);

  await page.nav(APP + "/staff", "document.body.innerText.includes('Rekap hari ini')", "staff recap summary");
  await page.waitFor("document.body.innerText.includes('Selisih')", "recap summary metrics");
  check("staff recap summary shows on home", true);
  const staffNav = await page.eval(
    "(() => { const links = [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));"
    + " const mobile = [...document.querySelectorAll('nav[aria-label=\"Navigasi bawah\"] a')].map((a) => a.getAttribute('href'));"
    + " return { noRecap: !links.includes('/staff/recap'), profileLast: mobile[mobile.length - 1] === '/staff/profil' && document.querySelector('a[href=\"/staff/profil\"]') !== null }; })()",
  );
  check("staff nav has profile last and no recap", staffNav.noRecap && staffNav.profileLast, JSON.stringify(staffNav));

  // The token above is single-use and was consumed by the staff scan. Generate a
  // fresh one for the student flow.
  const freshStaff = await apiLogin(STAFF, PASSWORD);
  const fresh = await api("/qr/generate", { method: "POST", token: freshStaff.token, body: {} });
  return fresh.session.token;
}

async function testStudent(token) {
  await login(STUDENT_USERNAME, STUDENT_PASSWORD, "/siswa");
  await page.waitFor("document.body.innerText.includes('Halo,')", "student home");
  await page.waitFor("document.body.innerText.includes('Menu hari ini')", "student menu section");
  check("student home renders", true);

  await page.nav(APP + "/siswa/scan", "document.body.innerText.includes('Scan QR')", "student scan page");
  await page.waitFor("!!document.querySelector('#student-qr-token')", "student scan token input");
  await page.setValue("#student-qr-token", token);
  await page.clickButton("Lanjut");
  await page.waitFor(
    "location.pathname === '/siswa/scan/request' && (() => { const b = document.querySelector('form button[type=submit]'); return b && !b.disabled; })()",
    "student request form ready",
  );
  await page.eval("document.querySelector('form').requestSubmit(); true");
  await page.waitFor("document.body.innerText.includes('terkirim')", "student request notice");
  check("student submits request", true);

  await page.nav(APP + "/siswa/riwayat", "document.body.innerText.includes('Riwayat request')", "student history");
  await page.waitFor("document.body.innerText.includes('Pengambilan')", "history row");
  check("student history shows pending request", true);

  const studentAuth = await apiLogin(STUDENT_USERNAME, STUDENT_PASSWORD);
  const pending = await api("/distribution-requests/mine?status=PENDING&limit=100", { token: studentAuth.token });
  const request = pending.requests[0];
  check("student request exists in API", Boolean(request));
  if (request) {
    const staffAuth = await apiLogin(STAFF, PASSWORD);
    await api("/distribution-requests/" + request.id + "/approve", { method: "POST", token: staffAuth.token });
    await page.send("Page.reload");
    await page.waitFor("document.readyState === 'complete'", "history reload");
    await page.waitFor("document.body.innerText.includes('Tercatat pada distribusi kelas')", "approved history state");
    check("student history shows approved request", true);
  }

  await page.nav(APP + "/siswa/profil", "document.body.innerText.includes('Profil')", "student profile");
  check("student profile renders", true);

  await page.clickButton("Keluar");
  await page.waitFor("document.body.innerText.includes('Keluar dari akun?')", "logout confirmation");
  check("logout asks for confirmation", true);
  await page.clickButton("Batal");
  await page.waitFor("!document.body.innerText.includes('Keluar dari akun?')", "logout cancelled");
  check("logout confirmation can be cancelled", true);

  const profile = await api("/auth/me", { token: studentAuth.token });
  const patched = await api("/auth/me", {
    method: "PATCH",
    token: studentAuth.token,
    body: { name: profile.user.name, username: profile.user.username },
  });
  check(
    "profile update keeps data",
    patched.user.name === profile.user.name && patched.user.username === profile.user.username,
  );

  // 1x1 PNG, enough to prove the avatar route validates, resizes, and stores a photo.
  const avatarForm = new FormData();
  avatarForm.append(
    "image",
    new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWM4ISeHFTEMLQkAkL9BAaxyLUcAAAAASUVORK5CYII=", "base64")], { type: "image/png" }),
    "avatar.png",
  );
  const avatarRes = await fetch(API + "/auth/me/avatar", {
    method: "POST",
    headers: { Authorization: "Bearer " + studentAuth.token },
    body: avatarForm,
  });
  const avatarData = await avatarRes.json();
  check(
    "profile avatar uploads",
    avatarRes.ok && typeof avatarData.user.avatarUrl === "string" && avatarData.user.avatarUrl.startsWith("/uploads/avatars/"),
    avatarData.user?.avatarUrl,
  );

  await page.send("Page.reload");
  await page.waitFor("document.readyState === 'complete'", "profile reload");
  await page.waitFor(
    "location.pathname === '/siswa/profil' && document.body.innerText.includes('Edit profil')",
    "profile after avatar",
  );
  check(
    "view mode hides photo actions",
    await page.eval(
      `!document.querySelector("button[aria-label='Ubah foto profil']") && !document.querySelector("button[aria-label='Hapus foto profil']")`,
    ),
  );
  await page.clickButton("Edit profil");
  await page.waitFor(
    `!!document.querySelector("button[aria-label='Ubah foto profil']") && !!document.querySelector("button[aria-label='Hapus foto profil']")`,
    "photo actions in edit mode",
  );
  check("edit mode shows photo actions", true);
  await page.clickButton("Batal");

  await api("/auth/me/avatar", { method: "DELETE", token: studentAuth.token });
}

async function cleanup() {
  if (!classId) return;
  try {
    const backendDir = path.resolve(HERE, "../backend");
    process.chdir(backendDir);
    if (!prisma) {
      const module = await import(pathToFileURL(path.join(backendDir, "src/config/database.js")).href);
      prisma = module.prisma;
    }

    const requests = await prisma.distributionRequest.findMany({
      where: { classId },
      select: { id: true, qrSessionId: true },
    });
    const sessionIds = [...new Set(requests.map((item) => item.qrSessionId))];

    await prisma.distributionLog.deleteMany({ where: { distribution: { classId } } });
    await prisma.distributionRequest.deleteMany({ where: { classId } });
    await prisma.distribution.deleteMany({ where: { classId, date: DAY } });
    if (sessionIds.length) {
      await prisma.qrSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    if (studentId) await prisma.user.deleteMany({ where: { id: studentId } });
    await prisma.class.deleteMany({ where: { id: classId } });
    if (menuOwned && menuId) {
      await prisma.dailyMenu.deleteMany({ where: { id: menuId } });
    } else if (menuId && originalMenuStatus) {
      const admin = await apiLogin(ADMIN, PASSWORD);
      await api("/menus/" + menuId + "/logistics", {
        method: "PATCH",
        token: admin.token,
        body: { logistics_status: originalMenuStatus },
      });
    }
    console.log("cleanup: removed E2E class, student, requests, QR sessions" + (menuOwned ? ", and menu" : ", and restored today's MBG status"));
  } catch (error) {
    console.log("cleanup warning: " + (error instanceof Error ? error.message : String(error)));
  }
}

async function main() {
  console.log("Omprengin E2E - " + TODAY + " - " + APP);
  const health = await fetch(API + "/health");
  if (!health.ok) throw new Error("API is not healthy at " + API);
  const frontend = await fetch(APP + "/login");
  if (!frontend.ok) throw new Error("Frontend is not reachable at " + APP);

  const data = await setupData();
  console.log("setup: class #" + classId + ", student #" + studentId + (menuId ? ", menu #" + menuId : ", no menu yet"));

  const port = 9400 + Math.floor(Math.random() * 200);
  profileDir = path.join(tmpdir(), "omprengin-e2e-" + STAMP);
  mkdirSync(profileDir, { recursive: true });
  chrome = await launchChrome(port, profileDir);
  page = await CdpPage.connect(port);

  await testOnboarding();
  await testAdmin();
  const token = await testStaff();
  await testStudent(token);

  check("no uncaught JS errors", page.exceptions.length === 0, page.exceptions.join(" | "));
  return data;
}

try {
  await main();
} catch (error) {
  const cause = error instanceof Error && error.cause ? " cause: " + String(error.cause) : "";
  console.error("E2E failed: " + (error instanceof Error ? error.stack ?? error.message : String(error)) + cause);
  if (page) {
    if (page.exceptions.length > 0) console.error("page exceptions: " + page.exceptions.join(" | "));
    try {
      mkdirSync(path.join(HERE, "artifacts"), { recursive: true });
      await page.screenshot(path.join(HERE, "artifacts", "failure.png"));
      console.error("screenshot: e2e/artifacts/failure.png");
    } catch {
      // Ignore screenshot failures.
    }
  }
  fatal = true;
  process.exitCode = 1;
} finally {
  await cleanup();
  if (prisma) await prisma.$disconnect().catch(() => {});
  if (chrome) {
    spawnSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
  }
  if (profileDir) {
    await sleep(1000);
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // Chrome may still hold a file; the temp profile is safe to leave behind.
    }
  }
  const failed = results.filter((item) => !item.ok);
  console.log("");
  console.log(!fatal && failed.length === 0
    ? "All " + results.length + " checks passed."
    : failed.length + " of " + results.length + " checks failed" + (fatal ? " (run aborted)" : "") + ".");
  if (fatal || results.length === 0) process.exitCode = 1;
}
