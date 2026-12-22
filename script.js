"use strict";

/* =================================
   RISE 2.0 - STORAGE
================================= */

const KEY = "rise_offline_v1";
const JOURNAL_KEY = "rise_journal_v1";
const SETTINGS_KEY = "rise_settings_v2";

const $ = id => document.getElementById(id);


/* =================================
   POPUPS
================================= */

let toastTimer;

// Short message that fades away by itself
function toast(message) {
  const box = $("toast");

  box.textContent = message;
  box.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => box.classList.remove("show"),
    Math.max(2500, message.length * 70)
  );
}

let dialogQueue = Promise.resolve();

// Question box. Gives back true (OK) or false (Cancel)
function ask(message, okLabel = "OK", okOnly = false) {
  const answer = dialogQueue.then(() => new Promise(resolve => {
    $("dialogText").textContent = message;
    $("dialogOk").textContent = okLabel;
    $("dialogCancel").classList.toggle("hidden", okOnly);
    $("dialog").classList.remove("hidden");

    const close = result => {
      $("dialog").classList.add("hidden");
      resolve(result);
    };

    $("dialogOk").onclick = () => close(true);
    $("dialogCancel").onclick = () => close(false);
    $(okOnly ? "dialogOk" : "dialogCancel").focus();
  }));

  dialogQueue = answer;
  return answer;
}

function localDate(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function safeRead(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

let data = safeRead(KEY, {
  startDate: null,
  best: 0,
  goal: 30
});

data.best = Number(data.best) || 0;
data.goal = Number(data.goal) || 30;

function saveData() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

let settings = safeRead(SETTINGS_KEY, {
  reminderEnabled: false,
  reminderTime: "20:00",
  lastReminder: ""
});


/* =================================
   STREAK TRACKER
================================= */

function dayCount() {
  if (!data.startDate) return 0;

  const start = new Date(data.startDate + "T12:00:00");
  const today = new Date(localDate() + "T12:00:00");

  return Math.max(0, Math.round((today - start) / 86400000));
}

function render() {
  const days = dayCount();

  data.best = Math.max(data.best, days);
  saveData();

  $("streak").textContent = days;
  $("best").textContent = data.best;
  $("goal").textContent = data.goal;

  $("startDate").value = data.startDate || "";
  $("goalSelect").value = String(data.goal);

  const percent = data.goal > 0
    ? Math.min(100, Math.round(days / data.goal * 100))
    : 0;

  $("progressBar").style.width = percent + "%";
  $("progressText").textContent = percent + "% of your goal";

  $("message").textContent =
    !data.startDate
      ? "Start your journey today."
      : days >= data.goal
        ? "Amazing! You reached your goal! 🏆"
        : "One day at a time. Keep going!";

  [7, 14, 30, 90].forEach(n => {
    $("m" + n).classList.toggle("unlocked", days >= n);
  });
}


/* =================================
   SETTINGS
================================= */

$("saveDate").addEventListener("click", () => {
  const date = $("startDate").value;

  if (!date || date > localDate()) {
    toast("Choose a valid date.");
    return;
  }

  data.startDate = date;
  render();
  renderCalendar();
  renderStats();

  toast("Start date saved! 💜");
});

$("saveGoal").addEventListener("click", () => {
  data.goal = Number($("goalSelect").value);
  render();
  toast("Goal saved!");
});

$("reset").addEventListener("click", async () => {
  if (!(await ask("Start a new streak today?", "Start again"))) return;

  data.startDate = localDate();
  render();
  renderCalendar();
  renderStats();

  toast("New beginning! 💜");
});


/* =================================
   MOTIVATIONAL QUOTES
================================= */

const quotes = [
  "Progress, not perfection.",
  "Small steps create lasting change.",
  "You are building better habits.",
  "Consistency matters more than perfection.",
  "Focus on what you can control.",
  "A setback does not erase your progress.",
  "Keep going, one day at a time.",
  "Your future is built by today's choices.",
  "Be proud of every step forward."
];

$("newQuote").addEventListener("click", () => {
  const index = Math.floor(Math.random() * quotes.length);
  $("quote").textContent = quotes[index];
});


/* =================================
   NAVIGATION
================================= */

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {

    const pageId = button.dataset.page;
    const page = $(pageId);

    if (!page) {
      toast("Page not found: " + pageId);
      return;
    }

    document.querySelectorAll(".page").forEach(section => {
      section.classList.remove("active");
    });

    document.querySelectorAll(".nav-btn").forEach(nav => {
      nav.classList.remove("active");
    });

    page.classList.add("active");
    button.classList.add("active");

    if (pageId === "calendarPage") {
      renderCalendar();
      renderStats();
    }

    if (pageId === "journalPage") {
      updateJournalScreen();
    }

    if (pageId === "settingsPage") {
      loadSettings();
    }
  });
});


/* =================================
   CALENDAR
================================= */

function renderCalendar() {
  const grid = $("calendarGrid");
  const now = new Date();

  const year = now.getFullYear();
  const month = now.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  $("calendarMonth").textContent =
    now.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric"
    });

  grid.innerHTML = "";

  ["S", "M", "T", "W", "T", "F", "S"].forEach(day => {
    const cell = document.createElement("div");
    cell.textContent = day;
    grid.appendChild(cell);
  });

  for (let i = 0; i < firstDay; i++) {
    grid.appendChild(document.createElement("div"));
  }

  for (let day = 1; day <= totalDays; day++) {
    const cell = document.createElement("div");
    cell.textContent = day;

    const dateString = [
      year,
      String(month + 1).padStart(2, "0"),
      String(day).padStart(2, "0")
    ].join("-");

    if (
      data.startDate &&
      dateString >= data.startDate &&
      dateString < localDate()
    ) {
      cell.classList.add("completed");
    }

    if (day === now.getDate()) {
      cell.classList.add("today");
    }

    grid.appendChild(cell);
  }
}


/* =================================
   WEEKLY AND MONTHLY STATISTICS
================================= */

function renderStats() {
  const now = new Date();
  const dates = [];
  let weeklyCount = 0;
  let monthlyCount = 0;

  for (let i = 7; i >= 1; i--) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    dates.push(date);
  }

  $("weeklyChart").innerHTML = "";

  dates.forEach(date => {
    const dateString = localDate(date);

    const active = Boolean(
      data.startDate &&
      dateString >= data.startDate &&
      dateString < localDate()
    );

    if (active) weeklyCount++;

    const column = document.createElement("div");
    column.className = "chart-column";

    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = active ? "85px" : "12px";
    bar.style.background = active ? "#b47af0" : "#493653";

    const label = document.createElement("small");
    label.className = "chart-label";
    label.textContent = date.toLocaleDateString(undefined, {
      weekday: "short"
    });

    column.append(bar, label);
    $("weeklyChart").appendChild(column);
  });

  $("weeklyDays").textContent = weeklyCount;
  $("weeklyPercent").textContent =
    Math.round(weeklyCount / 7 * 100) + "%";

  $("weeklyMessage").textContent =
    weeklyCount === 7
      ? "Amazing consistency! 🏆"
      : "Keep going. Every day counts! 💜";

  const year = now.getFullYear();
  const month = now.getMonth();
  const total = data.startDate ? dayCount() : 0;

  for (let day = 1; day <= now.getDate(); day++) {
    const date = localDate(new Date(year, month, day));

    if (
      data.startDate &&
      date >= data.startDate &&
      date < localDate()
    ) {
      monthlyCount++;
    }
  }

  $("monthlyDays").textContent = monthlyCount;
  $("totalDays").textContent = total;
}


/* =================================
   JOURNAL ENCRYPTION
================================= */

let journalUnlocked = false;
let journalEntries = [];
let pinMode = "";
let pendingEncryptedJournal = null;
let journalKey = null;   // only held while unlocked
let journalSalt = null;

function cryptoAvailable() {
  return Boolean(
    window.crypto &&
    window.crypto.subtle &&
    window.crypto.getRandomValues
  );
}

async function deriveKey(pin, salt) {
  const encoder = new TextEncoder();

  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: 250000,
      hash: "SHA-256"
    },
    material,
    {
      name: "AES-GCM",
      length: 256
    },
    false,
    ["encrypt", "decrypt"]
  );
}

async function createKey(pin, salt) {
  if (!cryptoAvailable()) {
    throw new Error(
      "Secure encryption is unavailable in this Preview. Try Acode's local preview."
    );
  }

  salt = salt || crypto.getRandomValues(new Uint8Array(16));
  return { key: await deriveKey(pin, salt), salt: salt };
}

async function encryptJournal(entries, key, salt) {
  // A fresh IV for every save
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv },
    key,
    new TextEncoder().encode(JSON.stringify(entries))
  );

  return {
    version: 1,
    type: "rise-encrypted-journal",
    salt: Array.from(salt),
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(encrypted))
  };
}

// Encrypts with a new PIN, stores the result and unlocks
async function protectJournal(entries, pin) {
  const { key, salt } = await createKey(pin);
  const record = await encryptJournal(entries, key, salt);

  localStorage.setItem(JOURNAL_KEY, JSON.stringify(record));

  journalKey = key;
  journalSalt = salt;
  journalEntries = entries;
  journalUnlocked = true;
}

async function decryptJournal(record, pin) {
  if (!cryptoAvailable()) {
    throw new Error("Secure encryption is unavailable.");
  }

  if (
    !record ||
    record.type !== "rise-encrypted-journal" ||
    record.version !== 1
  ) {
    throw new Error("Invalid encrypted journal backup.");
  }

  const key = await deriveKey(
    pin,
    new Uint8Array(record.salt)
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: new Uint8Array(record.iv)
    },
    key,
    new Uint8Array(record.data)
  );

  const entries = JSON.parse(
    new TextDecoder().decode(decrypted)
  );

  if (!Array.isArray(entries)) {
    throw new Error("Invalid journal data.");
  }

  return entries;
}

function storedJournal() {
  return safeRead(JOURNAL_KEY, []);
}

function isEncryptedJournal(value) {
  return value &&
    value.type === "rise-encrypted-journal";
}


/* =================================
   JOURNAL PIN MODAL
================================= */

function openPinModal(mode) {
  pinMode = mode;

  $("pinInput").value = "";
  $("pinConfirm").value = "";
  $("pinConfirm").classList.toggle("hidden", mode !== "setup");

  if (mode === "setup") {
    $("pinTitle").textContent = "Create journal PIN";
    $("pinDescription").textContent =
      "Choose a PIN with 4 to 12 digits.";
    $("pinSubmit").textContent = "Create PIN";
  } else if (mode === "change") {
    $("pinTitle").textContent = "Verify current PIN";
    $("pinDescription").textContent =
      "Enter your existing PIN first.";
    $("pinSubmit").textContent = "Continue";
  } else {
    $("pinTitle").textContent = "Unlock your journal";
    $("pinDescription").textContent = "Enter your journal PIN.";
    $("pinSubmit").textContent = "Unlock";
  }

  $("pinModal").classList.remove("hidden");
  $("pinInput").focus();
}

function closePinModal() {
  $("pinModal").classList.add("hidden");
  $("pinInput").value = "";
  $("pinConfirm").value = "";
}

$("pinCancel").addEventListener("click", () => {
  pendingEncryptedJournal = null;
  closePinModal();
});

function updateJournalScreen() {
  const stored = storedJournal();

  const needsPin = isEncryptedJournal(stored);

  $("journalLocked").classList.toggle(
    "hidden",
    journalUnlocked
  );

  $("journalEditor").classList.toggle(
    "hidden",
    !journalUnlocked
  );

  $("journalListPanel").classList.toggle(
    "hidden",
    !journalUnlocked
  );

  $("journalLocked").querySelector("p").textContent = needsPin
    ? "Your journal is protected by your PIN."
    : "Create a PIN to protect your journal.";

  if (journalUnlocked) {
    renderJournal();
  } else {
    $("journalEntries").innerHTML = "";
  }
}

$("unlockJournal").addEventListener("click", () => {
  const stored = storedJournal();

  if (isEncryptedJournal(stored)) {
    openPinModal("unlock");
  } else {
    openPinModal("setup");
  }
});

$("changePin").addEventListener("click", () => {
  const stored = storedJournal();

  if (isEncryptedJournal(stored)) {
    openPinModal("change");
  } else {
    openPinModal("setup");
  }
});

$("pinSubmit").addEventListener("click", async () => {
  const pin = $("pinInput").value;

  if (!/^\d{4,12}$/.test(pin)) {
    toast("PIN must contain 4 to 12 digits.");
    return;
  }

  const stored = storedJournal();

  try {
    if (pinMode === "setup") {
      if ($("pinConfirm").value !== pin) {
        toast("The PINs do not match.");
        return;
      }

      if (isEncryptedJournal(stored)) {
        toast("A PIN already exists. Unlock first.");
        return;
      }

      await protectJournal(Array.isArray(stored) ? stored : [], pin);

      closePinModal();
      updateJournalScreen();
      toast("Your journal is now PIN-protected! 💜");
      return;
    }

    if (pinMode === "unlock") {
      if (!isEncryptedJournal(stored)) {
        openPinModal("setup");
        return;
      }

      const entries = await decryptJournal(stored, pin);
      const unlocked = await createKey(pin, new Uint8Array(stored.salt));

      journalKey = unlocked.key;
      journalSalt = unlocked.salt;
      journalEntries = entries;
      journalUnlocked = true;

      closePinModal();
      updateJournalScreen();
      return;
    }

    if (pinMode === "change") {
      if (!isEncryptedJournal(stored)) {
        toast("Set up your PIN first.");
        return;
      }

      const oldEntries = await decryptJournal(stored, pin);
      pendingEncryptedJournal = oldEntries;

      closePinModal();
      openPinModal("setup");
      pinMode = "newPin";
      $("pinTitle").textContent = "Create your new PIN";
      $("pinDescription").textContent =
        "Choose and confirm your new PIN.";
      $("pinSubmit").textContent = "Save new PIN";
      $("pinConfirm").classList.remove("hidden");
      return;
    }

    if (pinMode === "newPin") {
      if ($("pinConfirm").value !== pin) {
        toast("The PINs do not match.");
        return;
      }

      await protectJournal(pendingEncryptedJournal, pin);
      pendingEncryptedJournal = null;

      closePinModal();
      updateJournalScreen();
      toast("Your PIN has been changed! 💜");
    }

  } catch (error) {
    console.error("RISE PIN error:", error);
    toast("PIN error. Check your PIN or Preview support.");
  }
});


/* =================================
   JOURNAL ENTRIES
================================= */

function renderJournal() {
  const container = $("journalEntries");
  container.innerHTML = "";

  journalEntries.forEach((entry, index) => {
    const card = document.createElement("div");
    card.className = "journal-entry";

    const date = document.createElement("small");
    date.textContent = entry.date;

    const content = document.createElement("p");
    content.textContent = entry.text;

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const edit = document.createElement("button");
    edit.className = "secondary-button";
    edit.textContent = "Edit";

    edit.addEventListener("click", () => {
      const box = document.createElement("textarea");
      box.rows = 6;
      box.value = entry.text;

      const save = document.createElement("button");
      save.className = "secondary-button";
      save.textContent = "Save";

      const cancel = document.createElement("button");
      cancel.className = "secondary-button";
      cancel.textContent = "Cancel";

      save.addEventListener("click", async () => {
        const text = box.value.trim();

        if (!text) {
          toast("Entry cannot be empty.");
          return;
        }

        await persistJournal(journalEntries.map((item, i) =>
          i === index ? { ...item, text: text } : item
        ));
      });

      cancel.addEventListener("click", renderJournal);

      content.replaceWith(box);
      actions.replaceChildren(save, cancel);
      box.focus();
    });

    const remove = document.createElement("button");
    remove.className = "danger-button";
    remove.textContent = "Delete";

    remove.addEventListener("click", async () => {
      if (!(await ask("Delete this journal entry?", "Delete"))) return;

      await persistJournal(journalEntries.filter((_, i) => i !== index));
    });

    actions.append(edit, remove);
    card.append(date, content, actions);
    container.appendChild(card);
  });

  if (journalEntries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No entries yet. Start writing today! 💜";
    container.appendChild(empty);
  }
}

// The list only changes after the new version is safely stored
async function persistJournal(newEntries) {
  try {
    if (!journalUnlocked || !journalKey) {
      throw new Error("Unlock your journal first.");
    }

    const record = await encryptJournal(newEntries, journalKey, journalSalt);

    localStorage.setItem(JOURNAL_KEY, JSON.stringify(record));

    journalEntries = newEntries;
    renderJournal();
    return true;

  } catch (error) {
    console.error("RISE journal save error:", error);
    toast("Could not save: " + error.message);
    return false;
  }
}

$("saveJournal").addEventListener("click", async () => {
  if (!journalUnlocked) {
    toast("Unlock your journal first.");
    return;
  }

  const text = $("journalInput").value.trim();

  if (!text) {
    toast("Write something first! 💜");
    return;
  }

  const saved = await persistJournal([
    { date: localDate(), text: text },
    ...journalEntries
  ]);

  if (saved) {
    $("journalInput").value = "";
    toast("Journal entry saved securely! 💜");
  }
});

$("lockJournal").addEventListener("click", () => {
  journalUnlocked = false;
  journalEntries = [];
  journalKey = null;
  journalSalt = null;
  $("journalInput").value = "";
  updateJournalScreen();
});


/* =================================
   BACKUP AND RESTORE
================================= */

function backupData() {
  return {
    app: "RISE",
    version: 2,
    created: new Date().toISOString(),
    streak: safeRead(KEY, {}),
    journal: storedJournal(),
    settings: safeRead(SETTINGS_KEY, {})
  };
}

async function restoreBackup(text) {
  try {
    const backup = JSON.parse(text);

    if (backup.app !== "RISE" || !backup.streak || !backup.journal) {
      throw new Error("This is not a valid RISE backup.");
    }

    const made = backup.created
      ? " made " + new Date(backup.created).toLocaleString()
      : "";

    if (!(await ask(
      "Replace your current RISE data with the backup" + made + "?",
      "Replace"
    ))) return;

    localStorage.setItem(KEY, JSON.stringify(backup.streak));
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(backup.journal));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(backup.settings || {}));

    await ask("Backup restored! RISE will reload.", "OK", true);
    location.reload();

  } catch (error) {
    toast("Restore failed: " + error.message);
  }
}

// Acode's preview crashes on file downloads, so hide that button there
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  $("exportBackup").classList.add("hidden");
}

$("copyBackup").addEventListener("click", async () => {
  const box = $("backupText");
  box.value = JSON.stringify(backupData());
  box.select();

  let copied = false;

  try {
    copied = document.execCommand("copy");
    if (!copied) {
      await navigator.clipboard.writeText(box.value);
      copied = true;
    }
  } catch (error) {
    console.warn("RISE copy failed:", error);
  }

  toast(copied
    ? "Backup copied! Paste it into your notes to keep it."
    : "Press and hold the backup text, tap Select all, then Copy.");
});

$("restoreText").addEventListener("click", () => {
  restoreBackup($("backupText").value.trim());
});

$("exportBackup").addEventListener("click", () => {
  try {
    const backup = backupData();

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "RISE-backup.json";
    link.click();

    URL.revokeObjectURL(url);

    toast("RISE backup exported! 💜");

  } catch (error) {
    toast("Backup error: " + error.message);
  }
});

$("importFile").addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => restoreBackup(reader.result);

  reader.readAsText(file);
  event.target.value = "";
});


/* =================================
   DAILY REMINDERS
================================= */

function loadSettings() {
  $("reminderEnabled").checked =
    Boolean(settings.reminderEnabled);

  $("reminderTime").value =
    settings.reminderTime || "20:00";
}

$("saveReminder").addEventListener("click", async () => {
  settings.reminderEnabled = $("reminderEnabled").checked;
  settings.reminderTime = $("reminderTime").value;

  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(settings)
    );

    if (
      settings.reminderEnabled &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      await Notification.requestPermission();
    }

    toast(
      "Reminder settings saved! 💜 Keep RISE open for reminder checks."
    );

    checkReminder();

  } catch (error) {
    toast("Reminder settings error: " + error.message);
  }
});

function checkReminder() {
  if (!settings.reminderEnabled) return;

  const now = new Date();
  const today = localDate();
  const currentTime =
    String(now.getHours()).padStart(2, "0") + ":" +
    String(now.getMinutes()).padStart(2, "0");

  if (
    currentTime >= settings.reminderTime &&
    settings.lastReminder !== today
  ) {
    settings.lastReminder = today;

    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(settings)
    );

    showReminder();
  }
}

function showReminder() {
  const body = "Take a moment to reflect on your progress today.";

  try {
    if (
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification("RISE 💜", { body: body });
      return;
    }
  } catch (error) {
    // Android browsers throw here; fall back to an alert
    console.warn("RISE notification unavailable:", error);
  }

  ask("RISE reminder 💜 " + body, "OK", true);
}


/* =================================
   START APP
================================= */

function startApp() {
  render();
  renderCalendar();
  renderStats();
  loadSettings();

  const saved = storedJournal();

  if (isEncryptedJournal(saved)) {
    journalUnlocked = false;
  } else {
    // Old journal entries remain available until PIN setup.
    journalUnlocked = false;
  }

  updateJournalScreen();
  checkReminder();

  console.log("RISE 2.0 loaded successfully 💜");
}

let shownDay = localDate();

function tick() {
  if (localDate() !== shownDay) {
    shownDay = localDate();
    render();
    renderCalendar();
    renderStats();
  }

  checkReminder();
}

setInterval(tick, 30000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});

startApp();


// Offline support and "Add to Home screen"
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(error => {
    console.warn("RISE offline setup failed:", error);
  });
}
