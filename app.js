"use strict";

/* ==========================================
   বহুবর্ষী ফাইন্যান্স — Premium App
   Backend: Existing Read-only Apps Script
   ========================================== */

const APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwjPr0fiFxjHMye-H-GY_BvGmG4WyusJhUzdMZ8s4gkjxqZGqlBRrvdrCi82O6tfUDe3g/exec"
};

const REFRESH_INTERVAL = 5 * 60 * 1000;

const APP_STATE = {
  token: sessionStorage.getItem("bmf_token") || "",
  role: sessionStorage.getItem("bmf_role") || "",
  currentPage: "dashboard",
  year: 2026,
  selectedMonth: 1,
  meta: null,
  loading: false,
  requestId: 0,
  transactionRows: []
};

const $ = id => document.getElementById(id);

const PAGE_TITLES = {
  dashboard: "ড্যাশবোর্ড",
  month: "মাসিক হিসাব",
  annual: "বার্ষিক সারাংশ",
  compare: "বছর তুলনা",
  range: "সময়সীমার হিসাব",
  alltime: "সর্বমোট হিসাব",
  budget: "বাজেট",
  savings: "সঞ্চয় ও বিনিয়োগ",
  debts: "ঋণ ব্যবস্থাপনা",
  transactions: "লেনদেন"
};

const PAGE_ACTIONS = { ...PAGE_TITLES };
Object.keys(PAGE_ACTIONS).forEach(k => PAGE_ACTIONS[k] = k);

function money(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return "৳ " + n.toLocaleString("bn-BD", {
    maximumFractionDigits: 2
  });
}

function number(v) {
  return Number(v || 0).toLocaleString("bn-BD");
}

function pct(v) {
  return (Number(v || 0) * 100).toLocaleString("bn-BD", {
    maximumFractionDigits: 1
  }) + "%";
}

function safe(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function showError(message) {
  const el = $("login-message");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

function hideError() {
  const el = $("login-message");
  if (!el) return;
  el.textContent = "";
  el.hidden = true;
}

function setConnection(ok, message) {
  const el = $("connection-status");
  if (!el) return;
  el.textContent = message || (ok ? "সার্ভার সংযুক্ত" : "সংযোগ নেই");
  el.classList.toggle("online", ok);
  el.classList.toggle("offline", !ok);
}

function setLastSync() {
  const el = $("last-sync");
  if (el) {
    el.textContent = "সর্বশেষ আপডেট: " +
      new Date().toLocaleString("bn-BD");
  }
}

/* ==========================================
   API
   ========================================== */

async function apiRequest(action, params = {}) {
  const body = { action, params };

  if (action === "login") {
    body.pin = params.pin;
  } else if (APP_STATE.token) {
    body.token = APP_STATE.token;
  }

  const response = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error("সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না।");
  }

  const result = await response.json();

  if (result.ok !== true) {
    throw new Error(result.message || "অনুরোধ সম্পন্ন হয়নি।");
  }

  return result;
}

/* ==========================================
   LOGIN / LOGOUT
   ========================================== */

async function login(pin) {
  if (!pin.trim()) {
    showError("আপনার PIN লিখুন।");
    return;
  }

  const button = $("login-button");
  button.disabled = true;
  button.textContent = "অপেক্ষা করুন...";
  hideError();

  try {
    const result = await apiRequest("login", { pin: pin.trim() });

    const data = result.data || result;
    if (!data.token) throw new Error("লগইন টোকেন পাওয়া যায়নি।");

    APP_STATE.token = data.token;
    APP_STATE.role = data.role || result.role || "family";

    sessionStorage.setItem("bmf_token", APP_STATE.token);
    sessionStorage.setItem("bmf_role", APP_STATE.role);

    showDashboard();
    await loadMeta();
    await loadPage("dashboard");

  } catch (e) {
    showError(e.message);
  } finally {
    button.disabled = false;
    button.textContent = "প্রবেশ করুন";
  }
}

async function logout() {
  try {
    if (APP_STATE.token) await apiRequest("logout");
  } catch (e) {
    console.warn(e);
  }

  APP_STATE.token = "";
  APP_STATE.role = "";
  APP_STATE.requestId++;
  APP_STATE.transactionRows = [];
  sessionStorage.removeItem("bmf_token");
  sessionStorage.removeItem("bmf_role");

  $("dashboard-section").hidden = true;
  $("login-section").hidden = false;
  $("user-pin").value = "";
}

function showDashboard() {
  $("login-section").hidden = true;
  $("dashboard-section").hidden = false;
}

/* ==========================================
   YEAR / META
   ========================================== */

async function loadMeta() {
  const result = await apiRequest("meta");
  const data = result.data || {};
  APP_STATE.meta = data;

  // API থেকে আসা বছরগুলো Number-এ রূপান্তর করা হচ্ছে,
  // যাতে "2027" এবং 2027-এর মধ্যে তুলনার সমস্যা না হয়।
  const years = Array.isArray(data.years)
    ? data.years.map(Number).filter(Number.isFinite)
    : [];

  const select = $("year-selector");

  if (select && years.length) {
    select.innerHTML = years.map(y =>
      `<option value="${y}">${number(y)}</option>`
    ).join("");

    const current = Number(select.value);
    APP_STATE.year = years.includes(current)
      ? current
      : (years.includes(APP_STATE.year) ? APP_STATE.year : years[0]);

    select.value = String(APP_STATE.year);
  }
}

/* ==========================================
   NAVIGATION
   ========================================== */

function setActiveNavigation(page) {
  document.querySelectorAll("[data-page]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });
}

function navigate(page) {
  if (!PAGE_ACTIONS[page]) return;
  loadPage(page);
}

/* ==========================================
   COMMON UI
   ========================================== */

function pageHeading(page) {
  return `
    <div class="page-heading">
      <h2>${safe(PAGE_TITLES[page] || "হিসাব")}</h2>
      <p>${number(APP_STATE.year)} সালের আর্থিক তথ্য</p>
    </div>
  `;
}

function statCard(label, value, note = "", icon = "◈") {
  return `
    <article class="stat-card">
      <span class="data-label">${icon} ${safe(label)}</span>
      <strong>${safe(value)}</strong>
      <small>${safe(note)}</small>
    </article>
  `;
}

function section(title, content) {
  return `
    <section class="data-card">
      <h3>${safe(title)}</h3>
      ${content}
    </section>
  `;
}

function table(headers, rows) {
  if (!rows || !rows.length) {
    return `<p>এই অংশে কোনো তথ্য পাওয়া যায়নি।</p>`;
  }

  return `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>${headers.map(h => `<th>${safe(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>${row.map(v => `<td>${safe(v)}</td>`).join("")}</tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function bar(label, value, max, colorClass = "") {
  const width = max > 0
    ? Math.max(0, Math.min(100, value / max * 100))
    : 0;

  return `
    <div class="chart-row">
      <div class="chart-label">
        <span>${safe(label)}</span>
        <strong>${money(value)}</strong>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${colorClass}"
             style="width:${width}%"></div>
      </div>
    </div>
  `;
}

/* ==========================================
   DASHBOARD RENDERER
   ========================================== */

function renderDashboard(d) {
  if (!d || !d.totals) {
    return `<p>ড্যাশবোর্ডের তথ্য পাওয়া যায়নি।</p>`;
  }

  const t = d.totals;
  const w = d.wealth || {};
  const b = d.budget || {};
  const h = d.health || {};

  const total = Math.max(
    t.income || 0,
    t.dist || 0,
    1
  );

  const healthMonths = h.emergencyMonths;
  let healthText = "তথ্য অপর্যাপ্ত";
  let healthClass = "health-unknown";

  if (healthMonths !== null && healthMonths !== undefined) {
    if (healthMonths >= 6) {
      healthText = "আর্থিক অবস্থা ভালো";
      healthClass = "health-green";
    } else if (healthMonths >= 3) {
      healthText = "আর্থিক সতর্কতা";
      healthClass = "health-yellow";
    } else {
      healthText = "আর্থিক ঝুঁকি";
      healthClass = "health-red";
    }
  }

  const months = d.months || [];
  const maxMonth = Math.max(
    1,
    ...months.map(m => Math.max(m.income || 0, m.dist || 0))
  );

  const monthChart = months.map(m =>
    bar(m.name, m.income, maxMonth)
  ).join("");

  const budgetRows = (b.mains || []).map(x => [
    x.name,
    money(x.budget),
    money(x.actual),
    pct(x.usage)
  ]);

  const budgetUsage = b.total > 0
    ? b.actual / b.total
    : 0;

  return `
    <section class="hero-card">
      <div class="hero-label">বছরের উদ্বৃত্ত • ${number(d.year)}</div>
      <strong class="hero-amount">${money(t.balance)}</strong>
      <p class="hero-description">
        আয় থেকে ব্যয়/বণ্টন বাদ দিয়ে অবশিষ্ট
      </p>

      <div class="progress-track">
        <div class="progress-fill"
             style="width:${Math.min(100, t.income ? t.dist / t.income * 100 : 0)}%">
        </div>
      </div>

      <div class="progress-legend">
        <span>ব্যয়/বণ্টন ${pct(t.income ? t.dist / t.income : 0)}</span>
        <span>সঞ্চয় ${pct(t.savingsRate)}</span>
        <span>ঋণ পরিশোধ ${money(t.debtPaid)}</span>
      </div>

      <div class="health-status ${healthClass}">
        ● ${healthText}
      </div>
    </section>

    <div class="stats-grid">
      ${statCard("মোট আয়", money(t.income), "নির্বাচিত বছরের মোট আয়", "↑")}
      ${statCard("মোট ব্যয়/বণ্টন", money(t.dist), "ক্যাটাগরি অনুযায়ী বণ্টন", "↓")}
      ${statCard("মোট সঞ্চয়", money(t.savingsDist), "এই বছরে জমা", "◈")}
      ${statCard("ঋণ পরিশোধ", money(t.debtPaid), "এই বছরে পরিশোধ", "⌁")}
      ${statCard("মোট সম্পদ", money(w.assets), "সঞ্চয় ও বিনিয়োগ", "◆")}
      ${statCard("বিনিয়োগ", money(w.investments), "বিনিয়োগের মূল্য", "◉")}
      ${statCard("ঋণ বাকি", money(w.debt), "বর্তমান দায়", "−")}
      ${statCard("নিট সম্পদ", money(w.netWorth), "সম্পদ + নগদ − ঋণ", "✦")}
    </div>

    ${section("আয় ও ব্যয়ের তুলনা", `
      ${bar("মোট আয়", t.income, total)}
      ${bar("মোট ব্যয়/বণ্টন", t.dist, total)}
      ${bar("সঞ্চয়", t.savingsDist, total)}
      ${bar("ঋণ পরিশোধ", t.debtPaid, total)}
    `)}

    ${section("১২ মাসের আয় বিশ্লেষণ", monthChart)}

    ${section("বাজেট বনাম প্রকৃত ব্যয়", `
      <p>বাজেট: ${money(b.total)}</p>
      <p>প্রকৃত ব্যয়: ${money(b.actual)}</p>
      <p>অবশিষ্ট বাজেট: ${money(b.remaining)}</p>
      <div class="progress-track">
        <div class="progress-fill"
             style="width:${Math.min(100, budgetUsage * 100)}%">
        </div>
      </div>
      ${table(
        ["বিভাগ", "বাজেট", "প্রকৃত ব্যয়", "ব্যবহার"],
        budgetRows
      )}
    `)}

    ${section("আর্থিক নিরাপত্তা", `
      <p>জরুরি তহবিল: <strong>${money(h.emergencyFund)}</strong></p>
      <p>গড় মাসিক জীবনযাত্রার ব্যয়: <strong>${money(h.avgMonthlyLiving)}</strong></p>
      <p>জরুরি তহবিল দিয়ে চলবে: <strong>${healthMonths == null ? "তথ্য অপর্যাপ্ত" : number(healthMonths) + " মাস"}</strong></p>
      <p>বর্তমান নগদ: <strong>${money(h.cashToday)}</strong></p>
    `)}
  `;
}/* ==========================================
   MONTHLY PAGE
   ========================================== */

function renderMonth(d) {
  const rows = (d.mains || []).map(x => [
    x.name, money(x.budget), money(x.actual),
    money(x.diff), pct(x.pct)
  ]);

  const monthNames = APP_STATE.meta?.monthNames || [];
  const selectedMonth = Number(d.month || APP_STATE.selectedMonth || 1);

  return `
    <div class="stats-grid">
      ${statCard("মাসের আয়", money(d.income))}
      ${statCard("বণ্টন", money(d.dist))}
      ${statCard("অবশিষ্ট", money(d.remaining))}
      ${statCard("সঞ্চয়", money(d.savingsDist))}
    </div>
    ${section("মাস নির্বাচন", `
      <select id="month-filter">
        ${monthNames.map((n,i) =>
          `<option value="${i+1}" ${i+1 === selectedMonth ? "selected" : ""}>${safe(n)}</option>`
        ).join("")}
      </select>
    `)}
    ${section("বিভাগ অনুযায়ী হিসাব",
      table(["বিভাগ","বাজেট","প্রকৃত","পার্থক্য","শতাংশ"], rows)
    )}
  `;
}

/* ==========================================
   ANNUAL PAGE
   ========================================== */

function renderAnnual(d) {
  const rows = (d.months || []).map(m => [
    m.name, money(m.income), money(m.dist),
    money(m.balance), money(m.savings)
  ]);

  return `
    <div class="stats-grid">
      ${statCard("মোট আয়", money(d.stats?.total))}
      ${statCard("মাসিক গড়", money(d.stats?.monthlyAvg))}
      ${statCard("সর্বোচ্চ মাস", money(d.stats?.maxMonth))}
      ${statCard("সর্বনিম্ন মাস", money(d.stats?.minMonthNonZero))}
    </div>
    ${section("১২ মাসের রিপোর্ট",
      table(["মাস","আয়","ব্যয়/বণ্টন","উদ্বৃত্ত","সঞ্চয়"], rows)
    )}
    ${section("বিভাগ অনুযায়ী বার্ষিক ব্যয়",
      table(["বিভাগ","মোট ব্যয়"],
        (d.mainsActual || []).map(x => [x.name, money(x.total)])
      )
    )}
    ${section("আয়ের উৎস",
      table(["উৎস","মোট আয়"],
        (d.sources || []).map(x => [x.name, money(x.total)])
      )
    )}
  `;
}

/* ==========================================
   COMPARE PAGE
   ========================================== */

function renderCompare(d) {
  return section("বছর অনুযায়ী তুলনা",
    table(
      ["বছর","আয়","ব্যয়","সঞ্চয়","ঋণ","নিট সম্পদ"],
      (d.rows || []).map(x => [
        number(x.year), money(x.income), money(x.dist),
        money(x.savingsDist), money(x.debt), money(x.netWorth)
      ])
    )
  );
}

/* ==========================================
   RANGE / ALLTIME
   ========================================== */

function renderRange(d) {
  return `
    <div class="stats-grid">
      ${statCard("মোট আয়", money(d.totals?.income))}
      ${statCard("মোট বণ্টন", money(d.totals?.dist))}
      ${statCard("সঞ্চয়", money(d.totals?.savingsDist))}
      ${statCard("ঋণ পরিশোধ", money(d.totals?.debtPaid))}
      ${statCard("নিট সম্পদের পরিবর্তন", money(d.wealth?.netChange))}
    </div>
    ${section("বছর অনুযায়ী রিপোর্ট",
      table(["বছর","আয়","ব্যয়","সঞ্চয়","নিট সম্পদ"],
        (d.rows || []).map(x => [
          number(x.year), money(x.income), money(x.dist),
          money(x.savingsDist), money(x.netWorth)
        ])
      )
    )}
  `;
}

function renderAlltime(d) {
  if (!d.available) return `<p>${safe(d.message || "তথ্য নেই")}</p>`;

  return `
    <div class="stats-grid">
      ${statCard("সর্বমোট আয়", money(d.totals.income))}
      ${statCard("সর্বমোট ব্যয়", money(d.totals.dist))}
      ${statCard("সঞ্চয়", money(d.totals.savingsDist))}
      ${statCard("নিট সম্পদ", money(d.wealth.netWorth))}
    </div>
    ${section("সর্বমোট হিসাব",
      table(["বছর","আয়","ব্যয়","সঞ্চয়","ঋণ পরিশোধ"],
        (d.years || []).map(x => [
          number(x.year), money(x.income), money(x.dist),
          money(x.savingsDist), money(x.debtPaid)
        ])
      )
    )}
  `;
}

/* ==========================================
   BUDGET PAGE
   ========================================== */

function renderBudget(d) {
  return `
    <div class="stats-grid">
      ${statCard("বাজেটের ভিত্তি", d.basis || "—")}
      ${statCard("হিসাবের আয়", money(d.baseIncome))}
    </div>
    ${section("বিভাগভিত্তিক বাজেট",
      table(["বিভাগ","বরাদ্দ","প্রকৃত ব্যয়","অবশিষ্ট","ব্যবহার"],
        (d.mains || []).map(x => [
          x.name, money(x.budget), money(x.actual),
          money(x.remaining), pct(x.usage)
        ])
      )
    )}
    ${section("খাতভিত্তিক বাজেট",
      table(["খাত","বিভাগ","শতাংশ","বাজেট"],
        (d.items || []).map(x => [
          x.name, x.main, pct(x.pct), money(x.budget)
        ])
      )
    )}
  `;
}

/* ==========================================
   SAVINGS PAGE
   ========================================== */

function renderSavings(d) {
  return `
    <div class="stats-grid">
      ${statCard("বছরের শুরু", money(d.totals?.yearStart))}
      ${statCard("জমা", money(d.totals?.deposits))}
      ${statCard("লভ্যাংশ", money(d.totals?.dividends))}
      ${statCard("বর্তমান মূল্য", money(d.totals?.value))}
    </div>
    ${section("সঞ্চয় ও বিনিয়োগের হিসাব",
      table(["অ্যাকাউন্ট","ধরন","শুরুর টাকা","জমা","উত্তোলন","বর্তমান মূল্য"],
        (d.accounts || []).map(x => [
          x.name, x.type, money(x.yearStart), money(x.deposits),
          money(x.withdrawals), money(x.value)
        ])
      )
    )}
  `;
}

/* ==========================================
   DEBT PAGE
   ========================================== */

function renderDebts(d) {
  return `
    <div class="stats-grid">
      ${statCard("শুরুর ঋণ", money(d.totals?.yearStart))}
      ${statCard("নতুন ঋণ", money(d.totals?.newDebt))}
      ${statCard("পরিশোধ", money(d.totals?.paid))}
      ${statCard("বাকি ঋণ", money(d.totals?.closing))}
    </div>
    ${section("ঋণদাতা অনুযায়ী হিসাব",
      table(["ঋণদাতা","শুরুর ঋণ","নতুন ঋণ","পরিশোধ","বাকি"],
        (d.creditors || []).map(x => [
          x.name, money(x.yearStart), money(x.newDebt),
          money(x.paid), money(x.closing)
        ])
      )
    )}
  `;
}

/* ==========================================
   TRANSACTIONS PAGE
   ========================================== */

function renderTransactions(d) {
  const rows = Array.isArray(d.rows) ? d.rows : [];

  return `
    ${section("লেনদেন অনুসন্ধান", `
      <p>মোট পাওয়া লেনদেন: ${number(d.total ?? rows.length)}</p>
      <input id="transaction-search" type="search"
        placeholder="তারিখ, ধরন, উৎস, খাত বা বিবরণ লিখুন">
    `)}
    <div id="transaction-results">
      ${section("লেনদেনের তালিকা",
        table(["তারিখ","ধরন","উৎস","খাত","টাকা","বিবরণ"],
          rows.map(x => [
            x.date, x.type, x.source, x.item,
            money(x.amount), x.note
          ])
        )
      )}
    </div>
  `;
}

/* ==========================================
   PAGE LOADER
   ========================================== */

async function loadPage(page) {
  if (!APP_STATE.token) {
    $("login-section").hidden = false;
    $("dashboard-section").hidden = true;
    return;
  }

  APP_STATE.currentPage = page;
  const requestId = ++APP_STATE.requestId;
  setActiveNavigation(page);

  const content = $("page-content");
  content.innerHTML = pageHeading(page) +
    `<div class="loading">তথ্য লোড হচ্ছে...</div>`;

  try {
    const params = {};

    if (["dashboard", "month", "annual", "budget", "savings", "debts"].includes(page)) {
      params.year = APP_STATE.year;
    }

    if (page === "month") params.month = APP_STATE.selectedMonth;
    if (page === "transactions") {
      params.limit = 50;
      params.sort = "desc";
    }

    if (page === "range") {
      params.from = APP_STATE.year;
      params.to = APP_STATE.year;
    }

    const result = await apiRequest(page, params);

    // পুরোনো কোনো request পরে শেষ হলে নতুন পৃষ্ঠার UI যেন বদলে না দেয়।
    if (requestId !== APP_STATE.requestId || page !== APP_STATE.currentPage) return;

    const d = result.data || {};
    if (page === "transactions") {
      APP_STATE.transactionRows = Array.isArray(d.rows) ? d.rows : [];
    }

    const renderers = {
      dashboard: renderDashboard,
      month: renderMonth,
      annual: renderAnnual,
      compare: renderCompare,
      range: renderRange,
      alltime: renderAlltime,
      budget: renderBudget,
      savings: renderSavings,
      debts: renderDebts,
      transactions: renderTransactions
    };

    content.innerHTML = pageHeading(page) +
      (renderers[page] ? renderers[page](d) :
        `<p>এই পৃষ্ঠার তথ্য পাওয়া যায়নি।</p>`);

    setConnection(true);
    setLastSync();

  } catch (e) {
    if (requestId !== APP_STATE.requestId) return;

    content.innerHTML = pageHeading(page) +
      `<div class="message error">${safe(e.message)}</div>`;

    if (/AUTH_REQUIRED|session|token/i.test(e.message)) {
      await logout();
      showError("সেশন শেষ হয়েছে। আবার PIN দিয়ে প্রবেশ করুন।");
    }
  }
}/* ==========================================
   EVENTS
   ========================================== */

$("login-form").addEventListener("submit", e => {
  e.preventDefault();
  login($("user-pin").value);
});

/* Family / Owner selector:
   Backend PIN থেকেই প্রকৃত role নির্ধারণ করে।
   এই নির্বাচন শুধু দৃশ্যমান পছন্দ। */

let selectedRole = "family";

document.querySelectorAll(".role-option").forEach(btn => {
  btn.addEventListener("click", () => {
    selectedRole = btn.dataset.role;
    document.querySelectorAll(".role-option").forEach(x =>
      x.classList.toggle("active", x === btn)
    );
  });
});

document.querySelectorAll("[data-page]").forEach(btn => {
  btn.addEventListener("click", () => navigate(btn.dataset.page));
});

$("refresh-button").addEventListener("click", () => {
  loadPage(APP_STATE.currentPage);
});

$("logout-button").addEventListener("click", logout);

$("year-selector").addEventListener("change", e => {
  APP_STATE.year = Number(e.target.value);
  loadPage(APP_STATE.currentPage);
});

document.addEventListener("change", e => {
  if (e.target.id === "month-filter") {
    loadMonth(Number(e.target.value));
  }
});

document.addEventListener("input", e => {
  if (e.target.id !== "transaction-search") return;

  const query = e.target.value.trim().toLocaleLowerCase();
  const filtered = APP_STATE.transactionRows.filter(row => {
    const searchable = [
      row.date, row.type, row.source, row.item, row.note, row.amount
    ].join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  });

  const results = $("transaction-results");
  if (!results) return;

  results.innerHTML = section("লেনদেনের তালিকা",
    table(["তারিখ","ধরন","উৎস","খাত","টাকা","বিবরণ"],
      filtered.map(x => [
        x.date, x.type, x.source, x.item,
        money(x.amount), x.note
      ])
    )
  );
});

async function loadMonth(month) {
  const selected = Number(month);
  if (!Number.isInteger(selected) || selected < 1 || selected > 12) return;

  APP_STATE.selectedMonth = selected;
  APP_STATE.currentPage = "month";
  const requestId = ++APP_STATE.requestId;
  const content = $("page-content");
  content.innerHTML = `<div class="loading">তথ্য লোড হচ্ছে...</div>`;

  try {
    const result = await apiRequest("month", {
      year: APP_STATE.year,
      month: selected
    });

    if (requestId !== APP_STATE.requestId) return;

    content.innerHTML = pageHeading("month") + renderMonth(result.data || {});
    setActiveNavigation("month");
    setConnection(true);
    setLastSync();
  } catch (e) {
    if (requestId !== APP_STATE.requestId) return;
    content.innerHTML = pageHeading("month") +
      `<div class="message error">${safe(e.message)}</div>`;
  }
}

window.addEventListener("online", () => {
  setConnection(true);
  if (APP_STATE.token) loadPage(APP_STATE.currentPage);
});

window.addEventListener("offline", () => {
  setConnection(false, "অফলাইন");
});

setInterval(() => {
  if (navigator.onLine && APP_STATE.token) {
    loadPage(APP_STATE.currentPage);
  }
}, REFRESH_INTERVAL);

/* ==========================================
   INITIALIZE
   ========================================== */

async function initializeApp() {
  if (!navigator.onLine) {
    setConnection(false, "অফলাইন");
  } else {
    try {
      await apiRequest("ping");
      setConnection(true);
    } catch (e) {
      setConnection(false, "সার্ভার সংযোগ নেই");
    }
  }

  if (APP_STATE.token) {
    showDashboard();

    try {
      await loadMeta();
      await loadPage("dashboard");
    } catch (e) {
      console.error(e);
      await logout();
    }
  } else {
    $("login-section").hidden = false;
    $("dashboard-section").hidden = true;
  }
}

initializeApp();
