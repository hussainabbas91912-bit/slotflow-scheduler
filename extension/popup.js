// SlotFlow popup (Manifest V3). Plain JS, no build step.
//
// Loads the signed-in user's event types from the SlotFlow API using the
// browser's existing SlotFlow session (the manifest's host_permissions let
// the popup send that cookie). Signed out: shows a Sign in button.
// For another deployment, change SLOTFLOW_URL here and host_permissions in manifest.json.

const SLOTFLOW_URL = "https://slotflow-scheduler.vercel.app";

const LOCATION_LABELS = { google_meet: "Google Meet", in_person: "In person", phone: "Phone call" };

function openTab(path) {
  const url = `${SLOTFLOW_URL}${path}`;
  if (typeof chrome !== "undefined" && chrome.tabs) chrome.tabs.create({ url });
  else window.open(url, "_blank");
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

function showMessage(text) {
  const empty = document.getElementById("empty");
  empty.textContent = text;
  empty.hidden = false;
}

function setFooter(label, path) {
  const button = document.getElementById("open-dashboard");
  button.textContent = label;
  button.onclick = () => openTab(path);
}

function renderList(username, eventTypes) {
  const list = document.getElementById("event-list");
  list.replaceChildren();
  const active = eventTypes.filter((e) => e.active);
  if (active.length === 0) {
    showMessage("No active event types yet. Create one in your dashboard.");
    return;
  }
  document.getElementById("hint").hidden = false;

  for (const et of active) {
    const link = `${SLOTFLOW_URL}/${username}/${et.slug}`;
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.title = link;
    button.innerHTML = `
      <span class="dot" aria-hidden="true"></span>
      <span class="meta">
        <span class="title"></span>
        <span class="sub"></span>
      </span>
      <span class="action">Copy link</span>`;
    button.querySelector(".title").textContent = et.title;
    button.querySelector(".sub").textContent =
      `${et.durationMinutes} min · ${LOCATION_LABELS[et.locationKind] ?? ""} · /${username}/${et.slug}`;

    let timer;
    button.addEventListener("click", async () => {
      const ok = await copy(link);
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
}

async function load() {
  setFooter("Open Dashboard", "/dashboard");
  showMessage("Loading your event types…");
  try {
    const res = await fetch(`${SLOTFLOW_URL}/api/dashboard`, { credentials: "include", cache: "no-store" });
    if (res.status === 401) {
      showMessage("Sign in to SlotFlow to see your booking links, then open this popup again.");
      setFooter("Sign in", "/login");
      return;
    }
    if (res.status === 403) {
      showMessage("Your SlotFlow account is suspended.");
      return;
    }
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    document.getElementById("user").textContent = data.profile.name;
    document.getElementById("empty").hidden = true;
    renderList(data.profile.username, data.eventTypes);
  } catch {
    showMessage("Couldn't reach SlotFlow. Check your connection and try again.");
  }
}

document.addEventListener("DOMContentLoaded", load);
