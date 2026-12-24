/*!
 * SlotFlow embed script. Add your booking page to any website.
 *
 *   <script src="https://slotflow-scheduler.vercel.app/embed.js" async></script>
 *
 * Inline (page section):
 *   <div class="slotflow-inline-widget" data-url="https://slotflow-scheduler.vercel.app/you/intro"></div>
 *
 * Popup from any link or button:
 *   <a href="https://slotflow-scheduler.vercel.app/you/intro" data-slotflow-popup>Book a call</a>
 *
 * Floating button (bottom-right):
 *   <script>
 *     window.addEventListener("load", function () {
 *       SlotFlow.initBadgeWidget({ url: "https://slotflow-scheduler.vercel.app/you/intro", text: "Book a meeting" });
 *     });
 *   </script>
 *
 * Events, on window: "slotflow:page_ready", "slotflow:time_selected", "slotflow:event_scheduled"
 * (event.detail holds the booking id, title, start/end and time zone, never personal details).
 */
(function () {
  "use strict";
  if (window.SlotFlow && window.SlotFlow.__loaded) return;

  var script = document.currentScript;
  var ORIGIN = (function () {
    try {
      return new URL(script && script.src ? script.src : "https://slotflow-scheduler.vercel.app/embed.js").origin;
    } catch (e) {
      return "https://slotflow-scheduler.vercel.app";
    }
  })();
  var DEFAULT_COLOR = "#FF922B";
  var STYLE_ID = "slotflow-embed-style";
  var frames = []; // { iframe, minHeight, autoHeight }

  // First path segments that are app pages, never someone's booking page
  // (kept in step with the frame-ancestors rule in next.config.ts).
  var RESERVED = ["dashboard", "admin", "api", "booking", "_next", "login", "signup", "verify-email", "403"];

  /** Only booking pages on the SlotFlow site may be embedded; returns the embed URL or null. */
  function embedUrl(raw) {
    var url;
    try {
      url = new URL(raw, ORIGIN);
    } catch (e) {
      return null;
    }
    var m = /^\/([a-z0-9][a-z0-9-]*)\/[a-z0-9][a-z0-9-]*\/?$/.exec(url.pathname);
    if (url.origin !== ORIGIN || !m || RESERVED.indexOf(m[1]) !== -1) {
      warn("not a SlotFlow booking link: " + raw);
      return null;
    }
    url.searchParams.set("embed", "1");
    return url.toString();
  }

  function warn(msg) {
    if (window.console) console.warn("[SlotFlow] " + msg);
  }

  function readable(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#3A2D1A";
    var n = parseInt(m[1], 16);
    var lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.6 ? "#3A2D1A" : "#FFFFFF";
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css =
      ".slotflow-frame{display:block;width:100%;border:0;background:transparent;color-scheme:normal}" +
      ".slotflow-overlay{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(58,45,26,.55)}" +
      ".slotflow-overlay[hidden]{display:none}" +
      ".slotflow-popup{position:relative;width:100%;max-width:1060px;height:100%;max-height:760px;border-radius:16px;overflow:hidden;background:#FAF6F1}" +
      ".slotflow-popup .slotflow-frame{height:100%}" +
      ".slotflow-close{position:absolute;top:10px;right:10px;z-index:1;width:36px;height:36px;border:1px solid #E8DFD3;border-radius:999px;background:#fff;color:#3A2D1A;font:600 20px/1 system-ui,sans-serif;cursor:pointer}" +
      ".slotflow-close:focus-visible{outline:2px solid #FF922B;outline-offset:2px}" +
      ".slotflow-badge{position:fixed;right:20px;bottom:20px;z-index:2147483645;padding:12px 20px;border:0;border-radius:999px;font:600 15px/1.2 system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer}" +
      ".slotflow-badge:focus-visible{outline:2px solid #3A2D1A;outline-offset:3px}" +
      ".slotflow-lock{overflow:hidden!important}" +
      "@media (max-width:640px){.slotflow-overlay{padding:0}.slotflow-popup{max-height:none;border-radius:0}}";
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function createFrame(src, title) {
    var iframe = document.createElement("iframe");
    iframe.className = "slotflow-frame";
    iframe.src = src;
    iframe.title = title || "Schedule a meeting";
    iframe.loading = "lazy";
    iframe.setAttribute("allow", "clipboard-write");
    return iframe;
  }

  // ─── Inline widget ────────────────────────────────────────────────────────
  function initInlineWidget(opts) {
    opts = opts || {};
    var parent = opts.parentElement;
    if (!parent || parent.getAttribute("data-slotflow-ready")) return;
    var src = embedUrl(opts.url || parent.getAttribute("data-url"));
    if (!src) return;
    injectStyles();
    parent.setAttribute("data-slotflow-ready", "1");
    var minHeight = parseInt(opts.minHeight || parent.getAttribute("data-min-height") || "640", 10);
    var iframe = createFrame(src, opts.title);
    iframe.style.height = minHeight + "px";
    // A fixed height on the container (e.g. style="height:700px") turns auto-height off.
    var autoHeight = !parent.style.height;
    if (!autoHeight) iframe.style.height = "100%";
    parent.appendChild(iframe);
    frames.push({ iframe: iframe, minHeight: minHeight, autoHeight: autoHeight });
  }

  function scan(root) {
    var nodes = (root || document).querySelectorAll(".slotflow-inline-widget[data-url]");
    for (var i = 0; i < nodes.length; i++) initInlineWidget({ parentElement: nodes[i] });
  }

  // ─── Popup ────────────────────────────────────────────────────────────────
  var overlay = null;
  var lastFocus = null;

  function closePopup() {
    if (!overlay) return;
    overlay.parentNode.removeChild(overlay);
    overlay = null;
    document.documentElement.classList.remove("slotflow-lock");
    document.removeEventListener("keydown", onKey, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === "Escape") closePopup();
  }

  function initPopupWidget(opts) {
    opts = opts || {};
    var src = embedUrl(opts.url);
    if (!src) return;
    // Very small screens: a full page works better than a popup.
    if (window.innerWidth < 360) {
      window.open(opts.url, "_blank", "noopener");
      return;
    }
    injectStyles();
    closePopup();
    lastFocus = document.activeElement;

    overlay = document.createElement("div");
    overlay.className = "slotflow-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", opts.title || "Schedule a meeting");
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closePopup();
    });

    var box = document.createElement("div");
    box.className = "slotflow-popup";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "slotflow-close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    close.addEventListener("click", closePopup);
    var iframe = createFrame(src, opts.title);
    iframe.loading = "eager";

    box.appendChild(close);
    box.appendChild(iframe);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.documentElement.classList.add("slotflow-lock");
    document.addEventListener("keydown", onKey, true);
    close.focus();
  }

  // ─── Floating badge ───────────────────────────────────────────────────────
  function initBadgeWidget(opts) {
    opts = opts || {};
    if (!embedUrl(opts.url)) return;
    injectStyles();
    var old = document.querySelector(".slotflow-badge");
    if (old) old.parentNode.removeChild(old);
    var color = /^#[0-9a-f]{6}$/i.test(opts.color || "") ? opts.color : DEFAULT_COLOR;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "slotflow-badge";
    button.textContent = opts.text || "Schedule time with me";
    button.style.background = color;
    button.style.color = /^#[0-9a-f]{6}$/i.test(opts.textColor || "") ? opts.textColor : readable(color);
    button.addEventListener("click", function () {
      initPopupWidget({ url: opts.url, title: opts.text });
    });
    document.body.appendChild(button);
    return button;
  }

  // Links and buttons with data-slotflow-popup open the popup.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-slotflow-popup]") : null;
    if (!el) return;
    var url = el.getAttribute("data-slotflow-popup") || el.getAttribute("href");
    if (!embedUrl(url)) return;
    e.preventDefault();
    initPopupWidget({ url: url, title: el.textContent && el.textContent.trim() });
  });

  // ─── Messages from booking pages ─────────────────────────────────────────
  window.addEventListener("message", function (e) {
    if (e.origin !== ORIGIN || !e.data || typeof e.data.type !== "string") return;
    var data = e.data;
    if (data.type === "slotflow:page_height") {
      for (var i = 0; i < frames.length; i++) {
        var f = frames[i];
        if (f.autoHeight && f.iframe.contentWindow === e.source) {
          f.iframe.style.height = Math.max(f.minHeight, Math.min(Number(data.height) || 0, 4000)) + "px";
        }
      }
      return;
    }
    if (/^slotflow:(page_ready|time_selected|event_scheduled)$/.test(data.type)) {
      var detail = {};
      for (var k in data) if (k !== "type") detail[k] = data[k];
      var evt;
      try {
        evt = new CustomEvent(data.type, { detail: detail });
      } catch (err) {
        evt = document.createEvent("CustomEvent");
        evt.initCustomEvent(data.type, false, false, detail);
      }
      window.dispatchEvent(evt);
    }
  });

  window.SlotFlow = {
    __loaded: true,
    initInlineWidget: initInlineWidget,
    initPopupWidget: initPopupWidget,
    initBadgeWidget: initBadgeWidget,
    closePopupWidget: closePopup,
    scan: scan,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { scan(); });
  else scan();
})();
