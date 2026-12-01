
"use strict";

/* =========================================
   বহুবর্ষী ফাইন্যান্স
   MULTI-YEAR FINANCE
   ========================================= */

const APP_CONFIG = {
  NAME: "বহুবর্ষী ফাইন্যান্স",
  VERSION: "1.0.0",
  API_URL: "https://script.google.com/macros/s/AKfycbwjPr0fiFxjHMye-H-GY_BvGmG4WyusJhUzdMZ8s4gkjxqZGqlBRrvdrCi82O6tfUDe3g/exec"
};

const REFRESH_INTERVAL = 5 * 60 * 1000;

const APP_STATE = {
  token: sessionStorage.getItem("bmf_token") || "",
  role: sessionStorage.getItem("bmf_role") || "",
  currentPage: "dashboard",
  loading: false,
  lastSync: null,
  years: [],
  selectedYear: null,
  selectedMonth: new Date().getMonth() + 1,
  rangeFrom: null,
  rangeTo: null
};

/* =========================================
   HTML ELEMENT
   ========================================= */

const ELEMENTS = {
  loginForm: document.getElementById("login-form"),
  pin: document.getElementById("user-pin"),
  loginButton: document.getElementById("login-button"),
  loginMessage: document.getElementById("login-message"),
  dashboard: document.getElementById("dashboard-section"),
  pageContent: document.getElementById("page-content"),
  connectionStatus: document.getElementById("connection-status"),
  lastSync: document.getElementById("last-sync"),
  refreshButton: document.getElementById("refresh-button"),
  logoutButton: document.getElementById("logout-button")
};

/* =========================================
   পৃষ্ঠা তালিকা
   ========================================= */

const PAGE_TITLES = {
  dashboard: "ড্যাশবোর্ড",
  month: "মাসিক হিসাব",
  annual: "বার্ষিক সারাংশ",
  compare: "বছর তুলনা",
  range: "সময়সীমার হিসাব",
  alltime: "সর্বমোট হিসাব",
  budget: "বাজেট",
  savings: "সঞ্চয় ও বিনিয়োগ",
  debts: "ঋণ ব্যবস্থাপনা",
  transactions: "লেনদেন"
};

const PAGE_ACTIONS = {
  dashboard: "dashboard",
  month: "month",
  annual: "annual",
  compare: "compare",
  range: "range",
  alltime: "alltime",
  budget: "budget",
  savings: "savings",
  debts: "debts",
  transactions: "transactions"
};

/* =========================================
   সাধারণ সহায়ক ফাংশন
   ========================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (char) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return map[char];
  });
}

function formatMoney(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return "৳ " + number.toLocaleString("en-BD", {
    maximumFractionDigits: 2
  });
}

function showMessage(element, message, type = "error") {
  if (!element) return;

  element.textContent = message;
  element.className = "message " + type;
  element.hidden = false;
}

function hideMessage(element) {
  if (!element) return;

  element.textContent = "";
  element.hidden = true;
}

function setLoading(isLoading) {
  APP_STATE.loading = isLoading;

  if (ELEMENTS.loginButton) {
    ELEMENTS.loginButton.disabled = isLoading;
    ELEMENTS.loginButton.textContent =
      isLoading ? "অপেক্ষা করুন..." : "লগইন";
  }

  if (ELEMENTS.refreshButton) {
    ELEMENTS.refreshButton.disabled = isLoading;
  }
}

function updateConnectionStatus(online, message = "") {
  if (!ELEMENTS.connectionStatus) return;

  ELEMENTS.connectionStatus.textContent =
    message || (online ? "অনলাইন" : "অফলাইন");

  ELEMENTS.connectionStatus.classList.toggle("online", online);
  ELEMENTS.connectionStatus.classList.toggle("offline", !online);
}

function updateLastSync() {
  APP_STATE.lastSync = new Date();

  if (ELEMENTS.lastSync) {
    ELEMENTS.lastSync.textContent =
      "সর্বশেষ আপডেট: " +
      APP_STATE.lastSync.toLocaleString("bn-BD", {
        dateStyle: "medium",
        timeStyle: "short"
      });
  }
}

/* =========================================
   API সংযোগ
   ========================================= */

async function apiRequest(action, params = {}) {
  const requestBody = {
    action: action,
    params: params
  };

  if (action === "login") {
    if (params.pin !== undefined) {
      requestBody.pin = params.pin;
    }
  } else if (APP_STATE.token) {
    requestBody.token = APP_STATE.token;
  }

  const response = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    throw new Error("সার্ভারের সঙ্গে সংযোগ করা যাচ্ছে না।");
  }

  const result = await response.json();

  if (result.ok !== true) {
    throw new Error(
      result.message || "অনুরোধটি সম্পন্ন করা যায়নি।"
    );
  }

  return result;
}

/* =========================================
   সার্ভার পরীক্ষা
   ========================================= */

async function checkServer() {
  try {
    const result = await apiRequest("ping");
    updateConnectionStatus(true, "সার্ভার সংযুক্ত");
    return result;
  } catch (error) {
    updateConnectionStatus(false, "সার্ভার সংযোগ নেই");
    throw error;
  }
}

/* =========================================
   লগইন
   ========================================= */

async function login(pin) {
  if (!pin || !pin.trim()) {
    showMessage(ELEMENTS.loginMessage, "আপনার PIN লিখুন।");
    return;
  }

  setLoading(true);
  hideMessage(ELEMENTS.loginMessage);

  try {
    const result = await apiRequest("login", {
      pin: pin.trim()
    });

    const data = result.data || result;
    const token = data.token || result.token;
    const role = data.role || result.role;

    if (!token) {
      throw new Error("লগইন টোকেন পাওয়া যায়নি।");
    }

    APP_STATE.token = token;
    APP_STATE.role = role || "family";

    sessionStorage.setItem("bmf_token", token);
    sessionStorage.setItem("bmf_role", APP_STATE.role);

    await loadMeta();
    showDashboard();
    await loadPage("dashboard");

  } catch (error) {
    showMessage(
      ELEMENTS.loginMessage,
      error.message || "লগইন করা যায়নি।"
    );
  } finally {
    setLoading(false);
  }
}

/* =========================================
   লগআউট
   ========================================= */

async function logout() {
  try {
    if (APP_STATE.token) {
      await apiRequest("logout");
    }
  } catch (error) {
    console.warn("Logout request:", error.message);
  }

  APP_STATE.token = "";
  APP_STATE.role = "";
  APP_STATE.currentPage = "dashboard";

  sessionStorage.removeItem("bmf_token");
  sessionStorage.removeItem("bmf_role");

  if (ELEMENTS.dashboard) {
    ELEMENTS.dashboard.hidden = true;
  }

  if (ELEMENTS.loginForm) {
    ELEMENTS.loginForm.hidden = false;
  }

  if (ELEMENTS.pin) {
    ELEMENTS.pin.value = "";
  }

  if (ELEMENTS.pageContent) {
    ELEMENTS.pageContent.innerHTML = "";
  }
}

/* =========================================
   ড্যাশবোর্ড দেখানো
   ========================================= */

function showDashboard() {
  if (ELEMENTS.loginForm) {
    ELEMENTS.loginForm.hidden = true;
  }

  if (ELEMENTS.dashboard) {
    ELEMENTS.dashboard.hidden = false;
  }
}

function showLogin() {
  if (ELEMENTS.loginForm) {
    ELEMENTS.loginForm.hidden = false;
  }

  if (ELEMENTS.dashboard) {
    ELEMENTS.dashboard.hidden = true;
  }
}

/* =========================================
   পৃষ্ঠা পরিবর্তন
   ========================================= */

function setActiveNavigation(pageName) {
  document.querySelectorAll("[data-page]").forEach(function (button) {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });
}

/* =========================================
   পৃষ্ঠা শিরোনাম ও ফিল্টার
   ========================================= */

function renderPageTitle(pageName) {
  const title = PAGE_TITLES[pageName] || "হিসাব";

  const yearPages = [
    "dashboard",
    "month",
    "annual",
    "budget",
    "savings",
    "debts",
    "transactions"
  ];

  const yearOptions = APP_STATE.years.map(function (year) {
    return `<option value="${year}" ${
      Number(APP_STATE.selectedYear) === Number(year)
        ? "selected"
        : ""
    }>${year}</option>`;
  }).join("");

  let filters = "";

  if (yearPages.includes(pageName) && APP_STATE.years.length) {
    filters += `
      <label class="app-filter">
        <span>বছর</span>
        <select id="page-year-filter" aria-label="বছর নির্বাচন">
          ${yearOptions}
        </select>
      </label>`;
  }

  if (pageName === "month") {
    const months = [
      "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল",
      "মে", "জুন", "জুলাই", "আগস্ট",
      "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
    ];

    filters += `
      <label class="app-filter">
        <span>মাস</span>
        <select id="page-month-filter">
          ${months.map((name, i) => `
            <option value="${i + 1}"
              ${APP_STATE.selectedMonth === i + 1 ? "selected" : ""}>
              ${name}
            </option>
          `).join("")}
        </select>
      </label>`;
  }

  if (pageName === "range") {
    const from = APP_STATE.rangeFrom ?? APP_STATE.years[0];
    const to = APP_STATE.rangeTo ?? APP_STATE.years[APP_STATE.years.length - 1];

    filters = `
      <label class="app-filter">
        <span>শুরুর বছর</span>
        <select id="range-from-filter">
          ${APP_STATE.years.map(y => `
            <option value="${y}" ${Number(from) === Number(y) ? "selected" : ""}>
              ${y}
            </option>
          `).join("")}
        </select>
      </label>

      <label class="app-filter">
        <span>শেষের বছর</span>
        <select id="range-to-filter">
          ${APP_STATE.years.map(y => `
            <option value="${y}" ${Number(to) === Number(y) ? "selected" : ""}>
              ${y}
            </option>
          `).join("")}
        </select>
      </label>`;
  }

  return `
    <div class="page-heading">
      <h2>${escapeHTML(title)}</h2>
      <div class="page-filters">${filters}</div>
    </div>
  `;
}

/* =========================================
   ডেটা প্রদর্শন
   ========================================= */

function renderValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    return escapeHTML(JSON.stringify(value));
  }

  return escapeHTML(value);
}

function renderObject(data) {
  if (!data || typeof data !== "object") {
    return `<p>কোনো তথ্য পাওয়া যায়নি।</p>`;
  }

  const entries = Object.entries(data);

  if (!entries.length) {
    return `<p>এই অংশে এখনো প্রদর্শনের মতো তথ্য নেই।</p>`;
  }

  return `
    <div class="data-grid">
      ${entries.map(function ([key, value]) {
        if (Array.isArray(value) || (value && typeof value === "object")) {
          return `
            <div class="data-card">
              <h3>${escapeHTML(key)}</h3>
              <pre>${escapeHTML(JSON.stringify(value, null, 2))}</pre>
            </div>
          `;
        }

        return `
          <div class="data-card">
            <span class="data-label">${escapeHTML(key)}</span>
            <strong class="data-value">${renderValue(value)}</strong>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderArray(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return `<p>কোনো তথ্য পাওয়া যায়নি।</p>`;
  }

  const firstObject = data.find(function (item) {
    return item && typeof item === "object" && !Array.isArray(item);
  });

  if (!firstObject) {
    return `
      <ul>
        ${data.map(item => `<li>${renderValue(item)}</li>`).join("")}
      </ul>
    `;
  }

  const headers = Object.keys(firstObject);

  return `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            ${headers.map(key => `<th>${escapeHTML(key)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${data.map(function (item) {
            return `
              <tr>
                ${headers.map(function (key) {
                  return `<td>${renderValue(item?.[key])}</td>`;
                }).join("")}
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderData(data) {
  if (data === null || data === undefined) {
    return `<p>কোনো তথ্য পাওয়া যায়নি।</p>`;
  }

  if (Array.isArray(data)) {
    return renderArray(data);
  }

  if (typeof data === "object") {
    return renderObject(data);
  }

  return `<p>${renderValue(data)}</p>`;
}

/* =========================================
   বছর ও মাসের তালিকা
   ========================================= */

async function loadMeta() {
  const result = await apiRequest("meta", {});
  const data = result.data || {};

  const years = Array.isArray(data.years)
    ? data.years.map(Number).filter(Number.isFinite)
    : [];

  if (!years.length) {
    throw new Error("সার্ভার থেকে বছরের তালিকা পাওয়া যায়নি।");
  }

  APP_STATE.years = years;

  const todayYear = new Date().getFullYear();

  if (
    !APP_STATE.selectedYear ||
    !years.includes(Number(APP_STATE.selectedYear))
  ) {
    APP_STATE.selectedYear = years.includes(todayYear)
      ? todayYear
      : years[0];
  }

  if (
    !APP_STATE.rangeFrom ||
    !years.includes(Number(APP_STATE.rangeFrom))
  ) {
    APP_STATE.rangeFrom = years[0];
  }

  if (
    !APP_STATE.rangeTo ||
    !years.includes(Number(APP_STATE.rangeTo))
  ) {
    APP_STATE.rangeTo = years[years.length - 1];
  }
}

/* =========================================
   নির্বাচিত বছরের তথ্য পাঠানো
   ========================================= */

function getPageParams(pageName) {
  const year = Number(APP_STATE.selectedYear);

  if (
    pageName === "dashboard" ||
    pageName === "annual" ||
    pageName === "budget" ||
    pageName === "savings" ||
    pageName === "debts"
  ) {
    return { year: year };
  }

  if (pageName === "month") {
    return {
      year: year,
      month: Number(APP_STATE.selectedMonth)
    };
  }

  if (pageName === "range") {
    return {
      from: Number(APP_STATE.rangeFrom),
      to: Number(APP_STATE.rangeTo)
    };
  }

  if (pageName === "transactions") {
    const y = String(year);

    return {
      from: y + "-01-01",
      to: y + "-12-31",
      limit: 50,
      offset: 0
    };
  }

  return {};
}

/* =========================================
   ফিল্টার ইভেন্ট
   ========================================= */

function bindPageFilters(pageName) {
  const yearSelect = document.getElementById("page-year-filter");

  if (yearSelect) {
    yearSelect.addEventListener("change", function () {
      const nextYear = Number(yearSelect.value);

      if (APP_STATE.years.includes(nextYear)) {
        APP_STATE.selectedYear = nextYear;
        loadPage(pageName);
      }
    });
  }

  const monthSelect = document.getElementById("page-month-filter");

  if (monthSelect) {
    monthSelect.addEventListener("change", function () {
      APP_STATE.selectedMonth = Number(monthSelect.value);
      loadPage(pageName);
    });
  }

  const fromSelect = document.getElementById("range-from-filter");
  const toSelect = document.getElementById("range-to-filter");

  if (fromSelect && toSelect) {
    const reload = function () {
      APP_STATE.rangeFrom = Number(fromSelect.value);
      APP_STATE.rangeTo = Number(toSelect.value);

      if (APP_STATE.rangeTo < APP_STATE.rangeFrom) {
        APP_STATE.rangeTo = APP_STATE.rangeFrom;
      }

      loadPage(pageName);
    };

    fromSelect.addEventListener("change", reload);
    toSelect.addEventListener("change", reload);
  }
}

/* =========================================
   পৃষ্ঠা লোড
   ========================================= */

async function loadPage(pageName) {
  if (!APP_STATE.token) {
    showLogin();
    return;
  }

  const action = PAGE_ACTIONS[pageName];

  if (!action) {
    showMessage(
      ELEMENTS.pageContent,
      "এই পৃষ্ঠাটি পাওয়া যায়নি।"
    );
    return;
  }

  APP_STATE.currentPage = pageName;
  setActiveNavigation(pageName);

  if (ELEMENTS.pageContent) {
    ELEMENTS.pageContent.innerHTML =
      renderPageTitle(pageName) +
      `<div class="loading">তথ্য লোড হচ্ছে...</div>`;
  }

  try {
    const params = getPageParams(pageName);
    const result = await apiRequest(action, params);
    const data = result.data;

    if (ELEMENTS.pageContent) {
      ELEMENTS.pageContent.innerHTML =
        renderPageTitle(pageName) +
        renderData(data);

      bindPageFilters(pageName);
    }

    updateConnectionStatus(true);
    updateLastSync();

  } catch (error) {
    if (ELEMENTS.pageContent) {
      ELEMENTS.pageContent.innerHTML =
        renderPageTitle(pageName) +
        `<div class="message error">
          ${escapeHTML(error.message)}
        </div>`;
    }

    if (
      error.message &&
      /session|token|অনুমতি|login/i.test(error.message)
    ) {
      await logout();

      showMessage(
        ELEMENTS.loginMessage,
        "আপনার সেশন শেষ হয়েছে। আবার PIN দিয়ে লগইন করুন।"
      );
    }
  }
}

/* =========================================
   রিফ্রেশ
   ========================================= */

async function refreshCurrentPage() {
  if (!APP_STATE.token) {
    await checkServer();
    return;
  }

  await loadPage(APP_STATE.currentPage);
}

/* =========================================
   নেভিগেশন ইভেন্ট
   ========================================= */

document.querySelectorAll("[data-page]").forEach(function (button) {
  button.addEventListener("click", function () {
    const pageName = button.dataset.page;

    if (pageName) {
      loadPage(pageName);
    }
  });
});

/* =========================================
   লগইন ইভেন্ট
   ========================================= */

if (ELEMENTS.loginForm) {
  ELEMENTS.loginForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const pin = ELEMENTS.pin?.value || "";
    login(pin);
  });
}

/* =========================================
   রিফ্রেশ বাটন
   ========================================= */

if (ELEMENTS.refreshButton) {
  ELEMENTS.refreshButton.addEventListener("click", function () {
    refreshCurrentPage();
  });
}

/* =========================================
   লগআউট বাটন
   ========================================= */

if (ELEMENTS.logoutButton) {
  ELEMENTS.logoutButton.addEventListener("click", function () {
    logout();
  });
}

/* =========================================
   অনলাইন / অফলাইন
   ========================================= */

window.addEventListener("online", function () {
  updateConnectionStatus(true, "অনলাইন");

  if (APP_STATE.token) {
    refreshCurrentPage();
  }
});

window.addEventListener("offline", function () {
  updateConnectionStatus(false, "অফলাইন");
});

/* =========================================
   স্বয়ংক্রিয় রিফ্রেশ
   ========================================= */

setInterval(function () {
  if (navigator.onLine && APP_STATE.token) {
    refreshCurrentPage();
  }
}, REFRESH_INTERVAL);

/* =========================================
   অ্যাপ চালু
   ========================================= */

async function initializeApp() {
  if (!navigator.onLine) {
    updateConnectionStatus(false, "অফলাইন");
  } else {
    try {
      await checkServer();
    } catch (error) {
      console.warn("Server check:", error.message);
    }
  }

  if (APP_STATE.token) {
    try {
      await loadMeta();
      showDashboard();
      await loadPage("dashboard");
    } catch (error) {
      console.error(error);
    }
  } else {
    showLogin();
  }
}

initializeApp();
