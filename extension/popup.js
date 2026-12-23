// SlotFlow popup (Manifest V3). Plain JS, no build step.
//
// The user pastes a personal API token once (Dashboard → Browser Extension).
// It is kept in chrome.storage.local and sent as "Authorization: Bearer …" to
// GET /api/extension/event-types. host_permissions in manifest.json allow the
// request without CORS. For another deployment, change SLOTFLOW_URL here and
// host_permissions in manifest.json.

const SLOTFLOW_URL = "https://slotflow-scheduler.vercel.app";
const TOKEN_KEY = "slotflowToken";
const LOCATION_LABELS = { google_meet: "Google Meet", in_person: "In person", phone: "Phone call" };

const $ = (id) => document.getElementById(id);

const storage = {
  async get() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) return (await chrome.storage.local.get(TOKEN_KEY))[TOKEN_KEY] ?? null;
    return localStorage.getItem(TOKEN_KEY);
  },
  async set(value) {
    if (typeof chrome !== "undefined" && chrome.storage?.local) return chrome.storage.local.set({ [TOKEN_KEY]: value });
    localStorage.setItem(TOKEN_KEY, value);
  },
  async clear() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) return chrome.storage.local.remove(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  },
};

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

function show(view) {
  $("setup").hidden = view !== "setup";
  $("links").hidden = view !== "links";
}

function setupError(text) {
  $("setup-error").textContent = text;
  $("setup-error").hidden = !text;
}

function message(text) {
  $("empty").textContent = text;
  $("empty").hidden = !text;
}

/** Fetch event types. Returns "unauthorized" when the token is rejected. */
async function fetchEventTypes(token) {
  const res = await fetch(`${SLOTFLOW_URL}/api/extension/event-types`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    credentials: "omit",
  });
  if (res.status === 401) return "unauthorized";
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `SlotFlow returned ${res.status}.`);
  }
  return res.json();
}

function renderList(data) {
  $("user").textContent = data.user.name;
  const list = $("event-list");
  list.replaceChildren();
  $("hint").hidden = data.eventTypes.length === 0;
  if (data.eventTypes.length === 0) {
    message("No active event types yet. Create one in your dashboard.");
    return;
  }
  message("");

  for (const et of data.eventTypes) {
    if (!et.bookingUrl) continue;
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.title = et.bookingUrl;
    button.innerHTML = `
      <span class="dot" aria-hidden="true"></span>
      <span class="meta">
        <span class="title"></span>
        <span class="sub"></span>
      </span>
      <span class="action">Copy link</span>`;
    button.querySelector(".title").textContent = et.title;
    button.querySelector(".sub").textContent =
      `${et.durationMinutes} min · ${LOCATION_LABELS[et.locationKind] ?? ""} · ${new URL(et.bookingUrl).pathname}`;

    let timer;
    button.addEventListener("click", async () => {
      const ok = await copy(et.bookingUrl);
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
  const token = await storage.get();
  if (!token) {
    $("user").textContent = "";
    show("setup");
    return;
  }
  show("links");
  message("Loading your event types…");
  try {
    const data = await fetchEventTypes(token);
    if (data === "unauthorized") {
      await storage.clear();
      show("setup");
      setupError("That token was revoked or is no longer valid. Paste a new one.");
      return;
    }
    renderList(data);
  } catch (err) {
    message(err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Couldn't reach SlotFlow. Check your connection.");
  }
}

$("token-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = $("token").value.trim();
  setupError("");
  if (!/^sfx_[A-Za-z0-9_-]{43}$/.test(token)) {
    setupError("That doesn't look like a SlotFlow token (it starts with sfx_).");
    return;
  }
  $("save-token").disabled = true;
  try {
    const data = await fetchEventTypes(token);
    if (data === "unauthorized") {
      setupError("SlotFlow didn't accept this token. Generate a new one in your dashboard.");
      return;
    }
    await storage.set(token);
    $("token").value = "";
    show("links");
    renderList(data);
  } catch (err) {
    setupError(err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Couldn't reach SlotFlow. Check your connection.");
  } finally {
    $("save-token").disabled = false;
  }
});

$("get-token").addEventListener("click", () => openTab("/dashboard/extension"));
$("open-dashboard").addEventListener("click", () => openTab("/dashboard"));
$("refresh").addEventListener("click", load);
$("disconnect").addEventListener("click", async () => {
  await storage.clear();
  $("event-list").replaceChildren();
  load();
});

document.addEventListener("DOMContentLoaded", load);
