"use strict";
/* Live clean-time counter. Loads after script.js. */

function elapsed() {
  if (!data.startDate) return 0;
  const start = new Date(data.startDate + "T" + (data.startTime || "00:00"));
  return Math.max(0, Date.now() - start);
}

// Replaces the calendar-day count with full 24-hour days
dayCount = () => Math.floor(elapsed() / 86400000);

function refresh() {
  render();
  renderCalendar();
  renderStats();
  showButtons();
  $("startTime").value = data.startTime || "";
  $("sun").style.bottom =
    (-60 + Math.min(1, dayCount() / data.goal) * 120) + "px";
}

function updateClock() {
  const total = Math.floor(elapsed() / 1000);
  const pad = n => String(n).padStart(2, "0");
  $("hh").textContent = pad(Math.floor(total / 3600) % 24);
  $("mm").textContent = pad(Math.floor(total / 60) % 60);
  $("ss").textContent = pad(total % 60);
  if (String(dayCount()) !== $("streak").textContent) refresh();
}

// Swap in fresh buttons to drop the old date-only handlers
function takeOver(id, handler) {
  const button = $(id).cloneNode(true);
  $(id).replaceWith(button);
  button.addEventListener("click", handler);
}

takeOver("saveDate", () => {
  const date = $("startDate").value;
  const time = $("startTime").value || "00:00";
  if (!date || new Date(date + "T" + time) > new Date()) {
    toast("Choose a date and time that isn't in the future.");
    return;
  }
  data.startDate = date;
  data.startTime = time;
  refresh();
  updateClock();
  toast("Start saved! 💜");
});

// Start and Relapse buttons under the counter
const clock = document.querySelector(".clock");

function makeButton(label) {
  const button = document.createElement("button");
  button.className = "main-button";
  button.textContent = label;
  return button;
}

const startButton = makeButton("Start");
const relapseButton = makeButton("Relapse");
clock.after(startButton, relapseButton);

function showButtons() {
  startButton.classList.toggle("hidden", Boolean(data.startDate));
  relapseButton.classList.toggle("hidden", !data.startDate);
}

startButton.addEventListener("click", () => {
  data.startDate = localDate();
  data.startTime = new Date().toTimeString().slice(0, 8);
  refresh();
  updateClock();
  toast("Your clean time has started 💜");
});

async function relapse() {
  if (!(await ask("Reset your clean time to zero? Your best streak is kept.", "Reset"))) return;
  data.startDate = null;
  data.startTime = null;
  refresh();
  updateClock();
  toast("Back to zero. Tap Start when you're ready 💜");
}

relapseButton.addEventListener("click", relapse);
takeOver("reset", relapse);

$("saveGoal").addEventListener("click", refresh);

data.best = Math.max(savedBest, dayCount());
refresh();
updateClock();
setInterval(updateClock, 1000);

/* "I'm having an urge" screen */
const urgeButton = makeButton("I’m having an urge");
urgeButton.className = "secondary-button";
urgeButton.style.cssText = "width:100%;margin-bottom:14px";
document.querySelector(".hero").after(urgeButton);

const urge = document.createElement("div");
urge.className = "modal hidden";
urge.setAttribute("role", "dialog");
urge.setAttribute("aria-label", "Urge support");
urge.style.cssText = "overflow:auto;align-items:flex-start";
urge.innerHTML = `
<div class="modal-card center" style="margin:auto">
 <h2>This urge can pass</h2>
 <p id="breath" style="font:500 28px var(--serif);color:var(--sun)" aria-live="polite"></p>
 <label for="reasons">My reasons for staying clean</label>
 <textarea id="reasons" rows="4" placeholder="Write them on a calm day"></textarea>
 <p id="urgeQuote" style="font:500 20px var(--serif)"></p>
 <p class="small-note">Put your phone down, leave the room or take a short walk. If you ever feel unsafe or might hurt yourself, call your local emergency number.</p>
 <button class="secondary-button" id="urgeClose" style="width:100%">Save and close</button>
</div>`;
document.body.appendChild(urge);

let breathTimer;

function breathe() {
  let second = 0;
  const show = () => {
    const t = second++ % 14;
    $("breath").textContent =
      t < 4 ? "Breathe in " + (4 - t) :
      t < 8 ? "Hold " + (8 - t) :
      "Breathe out " + (14 - t);
  };
  show();
  breathTimer = setInterval(show, 1000);
}

function saveUrge() {
  data.reasons = $("reasons").value;
  delete data.phone;
  saveData();
}

urgeButton.addEventListener("click", () => {
  $("reasons").value = data.reasons || "";
  $("urgeQuote").textContent =
    quotes[Math.floor(Math.random() * quotes.length)];
  urge.classList.remove("hidden");
  breathe();
});

$("urgeClose").addEventListener("click", () => {
  saveUrge();
  clearInterval(breathTimer);
  urge.classList.add("hidden");
});
