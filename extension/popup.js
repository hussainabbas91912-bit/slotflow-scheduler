// SlotFlow popup (Manifest V3). Plain JS, no build step.
//
// Phase 1 uses the same mock event types as the web app.
// Phase 2: fetch them from `${SLOTFLOW_URL}/api/event-types` with the user's session.

const SLOTFLOW_URL = "http://localhost:3000";

const USER = { name: "Hussain Abbas", username: "hussain" };

const EVENT_TYPES = [
  { title: "15-min Quick Chat", slug: "quick-chat", duration: 15, location: "Google Meet", active: true },
  { title: "30-min Discovery Call", slug: "discovery-call", duration: 30, location: "Google Meet", active: true },
  { title: "60-min Strategy Session", slug: "strategy-session", duration: 60, location: "Google Meet", active: true },
];

function bookingLink(slug) {
  return `${SLOTFLOW_URL}/${USER.username}/${slug}`;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

function render() {
  document.getElementById("user").textContent = USER.name;
  const list = document.getElementById("event-list");
  const active = EVENT_TYPES.filter((e) => e.active);
  document.getElementById("empty").hidden = active.length > 0;

  for (const et of active) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.title = bookingLink(et.slug);
    button.innerHTML = `
      <span class="dot" aria-hidden="true"></span>
      <span class="meta">
        <span class="title"></span>
        <span class="sub"></span>
      </span>
      <span class="action">Copy link</span>`;
    button.querySelector(".title").textContent = et.title;
    button.querySelector(".sub").textContent = `${et.duration} min · ${et.location} · /${USER.username}/${et.slug}`;

    let timer;
    button.addEventListener("click", async () => {
      const ok = await copy(bookingLink(et.slug));
      const action = button.querySelector(".action");
      action.textContent = ok ? "Copied!" : "Copy failed";
      button.classList.toggle("copied", ok);
      clearTimeout(timer);
      timer = setTimeout(() => {
        action.textContent = "Copy link";
        button.classList.remove("copied");
      }, 1600);
    });

    li.appendChild(button);
    list.appendChild(li);
  }

  document.getElementById("open-dashboard").addEventListener("click", () => {
    const url = `${SLOTFLOW_URL}/dashboard`;
    if (typeof chrome !== "undefined" && chrome.tabs) chrome.tabs.create({ url });
    else window.open(url, "_blank");
  });
}

document.addEventListener("DOMContentLoaded", render);
