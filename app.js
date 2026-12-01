
/* =====================================================
   বহুবর্ষী ফাইন্যান্স
   Frontend Application Controller
   Version: 1.0.0
   Read-only Google Sheets API
   ===================================================== */

"use strict";

/* -----------------------------------------------------
   ১. অ্যাপ কনফিগারেশন
   ----------------------------------------------------- */

const APP_CONFIG = {
  NAME: "বহুবর্ষী ফাইন্যান্স",
  VERSION: "1.0.0",

  // এখানে আপনার Apps Script Web App URL বসাবেন।
  API_URL: "এখানে_আপনার_GOOGLE_APPS_SCRIPT_WEB_APP_URL_বসান",

  REFRESH_INTERVAL: 5 * 60 * 1000
};


/* -----------------------------------------------------
   ২. অ্যাপের অবস্থা
   ----------------------------------------------------- */

const APP_STATE = {
  token: sessionStorage.getItem("bahuborshi_token") || "",
  role: sessionStorage.getItem("bahuborshi_role") || "",
  currentPage: "dashboard",
  busy: false,
  lastSync: null,
  online: navigator.onLine
};


/* -----------------------------------------------------
   ৩. প্রয়োজনীয় HTML উপাদান
   ----------------------------------------------------- */

const ELEMENTS = {
  loginSection: document.getElementById("login-section"),
  dashboardSection: document.getElementById("dashboard-section"),
  loginForm: document.getElementById("login-form"),
  pin: document.getElementById("user-pin"),
  loginButton: document.getElementById("login-button"),
  loginMessage: document.getElementById("login-message"),
  connectionStatus: document.getElementById("connection-status"),
  pageContent: document.getElementById("page-content"),
  navigation: document.getElementById("main-navigation"),
  refreshButton: document.getElementById("refresh-button"),
  logoutButton: document.getElementById("logout-button"),
  lastSync: document.getElementById("last-sync")
};


/* -----------------------------------------------------
   ৪. সাধারণ সহায়ক ফাংশন
   ----------------------------------------------------- */

function showMessage(element, message, type) {
  if (!element) return;

  element.textContent = message;
  element.className = type || "";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (char) {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[char];
  });
}

function formatMoney(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return escapeHTML(value);
  }

  return new Intl.NumberFormat("bn-BD", {
    maximumFractionDigits: 2
  }).format(number) + " ৳";
}

function updateConnectionStatus(message, type) {
  if (!ELEMENTS.connectionStatus) return;

  ELEMENTS.connectionStatus.textContent = message;
  ELEMENTS.connectionStatus.dataset.status = type || "normal";
}

function updateLastSync() {
  APP_STATE.lastSync = new Date();

  if (ELEMENTS.lastSync) {
    ELEMENTS.lastSync.textContent =
      "সর্বশেষ আপডেট: " +
      APP_STATE.lastSync.toLocaleString("bn-BD");
  }
}

function setLoading(isLoading) {
  APP_STATE.busy = isLoading;

  if (ELEMENTS.loginButton) {
    ELEMENTS.loginButton.disabled = isLoading;
    ELEMENTS.loginButton.textContent =
      isLoading ? "অপেক্ষা করুন..." : "প্রবেশ করুন";
  }

  if (ELEMENTS.refreshButton) {
    ELEMENTS.refreshButton.disabled = isLoading;
    ELEMENTS.refreshButton.textContent =
      isLoading ? "লোড হচ্ছে..." : "তথ্য রিফ্রেশ করুন";
  }
}


/* -----------------------------------------------------
   ৫. API সংযোগ
   ----------------------------------------------------- */

async function apiRequest(action, params = {}) {

  if (
    !APP_CONFIG.API_URL ||
    APP_CONFIG.API_URL.includes("এখানে_আপনার")
  ) {
    throw new Error("প্রথমে Apps Script Web App URL বসাতে হবে।");
  }

  const requestData = {
    action: action,
    params: params
  };

  if (APP_STATE.token && action !== "login") {
    requestData.token = APP_STATE.token;
  }

  const response = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(requestData)
  });

  if (!response.ok) {
    throw new Error("সার্ভার থেকে উত্তর পাওয়া যায়নি।");
  }

  const result = await response.json();

  if (!result || result.ok !== true) {
    throw new Error(
      result && result.message
        ? result.message
        : "অনুরোধটি সম্পন্ন হয়নি।"
    );
  }

  return result;
}


/* -----------------------------------------------------
   ৬. API সংযোগ পরীক্ষা
   ----------------------------------------------------- */

async function checkServer() {
  try {
    const result = await apiRequest("ping");

    updateConnectionStatus(
      "সার্ভার সংযুক্ত",
      "online"
    );

    return result;

  } catch (error) {
    updateConnectionStatus(
      navigator.onLine ? "সার্ভার সংযোগ সমস্যা" : "অফলাইন",
      "offline"
    );

    console.error("Server check:", error.message);
    return null;
  }
}


/* -----------------------------------------------------
   ৭. PIN Login
   ----------------------------------------------------- */

async function login(pin) {

  if (!pin) {
    throw new Error("আপনার PIN লিখুন।");
  }

  const result = await apiRequest("login", {
    pin: pin
  });

  /*
   * Backend-এর Login Response থেকে Token ও Role নেওয়া হবে।
   * বাস্তব Login পরীক্ষায় Response-এর কাঠামোর সঙ্গে মিলিয়ে
   * এই অংশ নিশ্চিত করতে হবে।
   */

  const data = result.data || result;

  const token =
    data.token ||
    result.token ||
    "";

  const role =
    data.role ||
    result.role ||
    "";

  if (!token) {
    throw new Error(
      "Login উত্তর পাওয়া গেছে, কিন্তু Token পাওয়া যায়নি। Backend Response যাচাই প্রয়োজন।"
    );
  }

  APP_STATE.token = token;
  APP_STATE.role = role;

  sessionStorage.setItem("bahuborshi_token", token);
  sessionStorage.setItem("bahuborshi_role", role);

  ELEMENTS.loginSection.hidden = true;
  ELEMENTS.dashboardSection.hidden = false;

  if (ELEMENTS.pin) {
    ELEMENTS.pin.value = "";
  }

  showMessage(ELEMENTS.loginMessage, "", "");

  await loadPage("dashboard");
}


/* -----------------------------------------------------
   ৮. লগআউট
   ----------------------------------------------------- */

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

  sessionStorage.removeItem("bahuborshi_token");
  sessionStorage.removeItem("bahuborshi_role");

  ELEMENTS.dashboardSection.hidden = true;
  ELEMENTS.loginSection.hidden = false;

  if (ELEMENTS.pin) {
    ELEMENTS.pin.value = "";
    ELEMENTS.pin.focus();
  }

  showMessage(
    ELEMENTS.loginMessage,
    "আপনি সফলভাবে লগআউট করেছেন।",
    "message message-success"
  );
}


/* -----------------------------------------------------
   ৯. পেজের শিরোনাম
   ----------------------------------------------------- */

const PAGE_TITLES = {
  dashboard: "ড্যাশবোর্ড",
  month: "মাসিক হিসাব",
  annual: "বার্ষিক হিসাব",
  compare: "বছর তুলনা",
  range: "সময়সীমার হিসাব",
  alltime: "সর্বমোট হিসাব",
  budget: "বাজেট",
  savings: "সঞ্চয় ও বিনিয়োগ",
  debts: "ঋণের হিসাব",
  transactions: "লেনদেন",
  verify: "হিসাব যাচাই",
  guide: "নির্দেশিকা"
};


/* -----------------------------------------------------
   ১০. পেজের API Action
   ----------------------------------------------------- */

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


/* -----------------------------------------------------
   ১১. পেজের তথ্য প্রদর্শন
   ----------------------------------------------------- */

function renderPage(title, data) {

  if (!ELEMENTS.pageContent) return;

  const safeTitle = escapeHTML(title);

  ELEMENTS.pageContent.innerHTML = `
    <h2>${safeTitle}</h2>
    <div class="message message-success">
      তথ্য সার্ভার থেকে পাওয়া গেছে।
    </div>
    <div id="page-data"></div>
  `;

  const container = document.getElementById("page-data");

  if (!container) return;

  renderData(container, data);
}


/* -----------------------------------------------------
   ১২. সাধারণ JSON তথ্য প্রদর্শন
   ----------------------------------------------------- */

function renderData(container, data) {

  if (data === null || data === undefined) {
    container.textContent = "কোনো তথ্য পাওয়া যায়নি।";
    return;
  }

  if (typeof data !== "object") {
    container.textContent = String(data);
    return;
  }

  if (Array.isArray(data)) {
    renderArray(container, data);
    return;
  }

  const entries = Object.entries(data);

  if (!entries.length) {
    container.textContent = "তথ্য খালি।";
    return;
  }

  const grid = document.createElement("div");
  grid.className = "card-grid";

  entries.forEach(function ([key, value]) {

    const card = document.createElement("div");
    card.className = "stat-card";

    const label = document.createElement("div");
    label.className = "label";
    label.textContent = key;

    const content = document.createElement("div");
    content.className = "value";

    if (
      value !== null &&
      typeof value === "object"
    ) {
      content.textContent = Array.isArray(value)
        ? "তালিকা (" + value.length + ")"
        : "বিস্তারিত তথ্য";
    } else {
      content.textContent = String(value ?? "—");
    }

    card.appendChild(label);
    card.appendChild(content);

    if (
      value !== null &&
      typeof value === "object"
    ) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");

      summary.textContent = "বিস্তারিত দেখুন";

      const pre = document.createElement("pre");
      pre.textContent = JSON.stringify(value, null, 2);
      pre.style.whiteSpace = "pre-wrap";
      pre.style.overflowWrap = "anywhere";
      pre.style.fontSize = "12px";

      details.appendChild(summary);
      details.appendChild(pre);
      card.appendChild(details);
    }

    grid.appendChild(card);
  });

  container.appendChild(grid);
}


/* -----------------------------------------------------
   ১৩. তালিকা প্রদর্শন
   ----------------------------------------------------- */

function renderArray(container, items) {

  if (!items.length) {
    container.textContent = "কোনো তথ্য পাওয়া যায়নি।";
    return;
  }

  if (
    items.every(function (item) {
      return item !== null &&
        typeof item === "object" &&
        !Array.isArray(item);
    })
  ) {

    const keys = Array.from(
      new Set(items.flatMap(function (item) {
        return Object.keys(item);
      }))
    );

    const wrapper = document.createElement("div");
    wrapper.className = "table-wrapper";

    const table = document.createElement("table");

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    keys.forEach(function (key) {
      const th = document.createElement("th");
      th.textContent = key;
      headerRow.appendChild(th);
    });

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    items.forEach(function (item) {
      const tr = document.createElement("tr");

      keys.forEach(function (key) {
        const td = document.createElement("td");
        const value = item[key];

        td.textContent =
          value === null || value === undefined
            ? "—"
            : typeof value === "object"
              ? JSON.stringify(value)
              : String(value);

        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    container.appendChild(wrapper);

    return;
  }

  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify(items, null, 2);
  pre.style.whiteSpace = "pre-wrap";
  pre.style.overflowWrap = "anywhere";

  container.appendChild(pre);
}


/* -----------------------------------------------------
   ১৪. পেজ লোড
   ----------------------------------------------------- */

async function loadPage(pageName) {

  if (!APP_STATE.token) {
    ELEMENTS.dashboardSection.hidden = true;
    ELEMENTS.loginSection.hidden = false;
    return;
  }

  const action = PAGE_ACTIONS[pageName];

  if (!action) {
    showPageError("এই পেজটি এখনো সংযুক্ত করা হয়নি।");
    return;
  }

  APP_STATE.currentPage = pageName;

  const title = PAGE_TITLES[pageName] || pageName;

  ELEMENTS.pageContent.innerHTML =
    '<div class="loading">তথ্য লোড হচ্ছে...</div>';

  updateActiveNavigation(pageName);

  try {

    const result = await apiRequest(action, {});

    if (result.role) {
      APP_STATE.role = result.role;
    }

    renderPage(title, result.data);

    updateLastSync();

    updateConnectionStatus(
      "সার্ভার সংযুক্ত",
      "online"
    );

  } catch (error) {

    showPageError(error.message);

    if (
      error.message.toLowerCase().includes("session") ||
      error.message.toLowerCase().includes("token")
    ) {
      await logout();
    }
  }
}


/* -----------------------------------------------------
   ১৫. নেভিগেশন
   ----------------------------------------------------- */

function updateActiveNavigation(pageName) {

  if (!ELEMENTS.navigation) return;

  const buttons = ELEMENTS.navigation.querySelectorAll(
    "[data-page]"
  );

  buttons.forEach(function (button) {

    const active = button.dataset.page === pageName;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}


/* -----------------------------------------------------
   ১৬. Error প্রদর্শন
   ----------------------------------------------------- */

function showPageError(message) {

  if (!ELEMENTS.pageContent) return;

  ELEMENTS.pageContent.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = "তথ্য পাওয়া যায়নি";

  const box = document.createElement("div");
  box.className = "message message-error";
  box.textContent = message;

  const retry = document.createElement("button");
  retry.className = "btn";
  retry.type = "button";
  retry.textContent = "আবার চেষ্টা করুন";

  retry.addEventListener("click", function () {
    loadPage(APP_STATE.currentPage);
  });

  ELEMENTS.pageContent.appendChild(heading);
  ELEMENTS.pageContent.appendChild(box);
  ELEMENTS.pageContent.appendChild(retry);
}


/* -----------------------------------------------------
   ১৭. Login Form
   ----------------------------------------------------- */

if (ELEMENTS.loginForm) {

  ELEMENTS.loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (APP_STATE.busy) return;

    const pin = ELEMENTS.pin.value.trim();

    try {

      setLoading(true);

      showMessage(
        ELEMENTS.loginMessage,
        "লগইন যাচাই হচ্ছে...",
        ""
      );

      await login(pin);

    } catch (error) {

      showMessage(
        ELEMENTS.loginMessage,
        error.message,
        "message message-error"
      );

    } finally {
      setLoading(false);
    }
  });
}


/* -----------------------------------------------------
   ১৮. Navigation Button
   ----------------------------------------------------- */

if (ELEMENTS.navigation) {

  ELEMENTS.navigation.addEventListener("click", function (event) {

    const button = event.target.closest("[data-page]");

    if (!button) return;

    const page = button.dataset.page;

    loadPage(page);
  });
}


/* -----------------------------------------------------
   ১৯. Refresh Button
   ----------------------------------------------------- */

if (ELEMENTS.refreshButton) {

  ELEMENTS.refreshButton.addEventListener("click", async function () {

    if (APP_STATE.busy) return;

    try {

      setLoading(true);

      await loadPage(APP_STATE.currentPage);

    } finally {
      setLoading(false);
    }
  });
}


/* -----------------------------------------------------
   ২০. Logout Button
   ----------------------------------------------------- */

if (ELEMENTS.logoutButton) {
  ELEMENTS.logoutButton.addEventListener("click", logout);
}


/* -----------------------------------------------------
   ২১. Internet সংযোগ পর্যবেক্ষণ
   ----------------------------------------------------- */

window.addEventListener("online", async function () {

  APP_STATE.online = true;

  updateConnectionStatus(
    "ইন্টারনেট সংযুক্ত",
    "online"
  );

  if (APP_STATE.token) {
    await loadPage(APP_STATE.currentPage);
  } else {
    await checkServer();
  }
});


window.addEventListener("offline", function () {

  APP_STATE.online = false;

  updateConnectionStatus(
    "অফলাইন",
    "offline"
  );
});


/* -----------------------------------------------------
   ২২. নির্দিষ্ট সময় পর তথ্য Refresh
   ----------------------------------------------------- */

setInterval(function () {

  if (
    APP_STATE.token &&
    navigator.onLine &&
    !APP_STATE.busy
  ) {
    loadPage(APP_STATE.currentPage);
  }

}, APP_CONFIG.REFRESH_INTERVAL);


/* -----------------------------------------------------
   ২৩. অ্যাপ চালু
   ----------------------------------------------------- */

async function initializeApp() {

  updateConnectionStatus(
    "সংযোগ পরীক্ষা হচ্ছে...",
    "normal"
  );

  if (!navigator.onLine) {
    updateConnectionStatus("অফলাইন", "offline");
    return;
  }

  await checkServer();

  if (APP_STATE.token) {

    ELEMENTS.loginSection.hidden = true;
    ELEMENTS.dashboardSection.hidden = false;

    await loadPage("dashboard");

  } else {

    ELEMENTS.loginSection.hidden = false;
    ELEMENTS.dashboardSection.hidden = true;
  }
}


/* -----------------------------------------------------
   ২৪. Start
   ----------------------------------------------------- */

document.addEventListener("DOMContentLoaded", initializeApp);
