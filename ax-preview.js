/* ApostilleXpress — device preview (prototype tool, shared by every page).
   Press P (when not typing in a field) to open a preview of the current page
   at desktop, tablet and mobile sizes, including the 320 x 256 reflow check.
   Press P or Esc again, or the Close button, to return to the page.
   Pages that already had their own P panel (Order Details' Preview controls)
   keep it on Shift+P, and plain P still opens it inside the preview frame.
   The page is shown in a frame, so its own layout and media queries respond
   to the chosen size exactly as they would on that screen. */
(function () {
  if (window.__axPreview) return;
  window.__axPreview = true;
  // Inside the preview frame itself: do nothing, so previews never nest.
  try { if (/(^|[?&])axpreview=1(&|$)/.test(location.search)) return; } catch (e) {}

  var SIZES = [
    { id: "desktop", label: "Desktop", w: 1440, h: 900, icon: "bi-display" },
    { id: "laptop", label: "Laptop", w: 1280, h: 800, icon: "bi-laptop" },
    { id: "tablet", label: "Tablet", w: 768, h: 1024, icon: "bi-tablet" },
    { id: "mobile", label: "Mobile", w: 390, h: 844, icon: "bi-phone" },
    { id: "small", label: "Small mobile", w: 320, h: 568, icon: "bi-phone" },
    { id: "reflow", label: "Reflow 320 × 256", w: 320, h: 256, icon: "bi-zoom-in" }
  ];
  var KEY = "ax_preview_size";
  var root, stage, frame, wrap, readout, rotBtn, lastFocus, current, rotated = false;

  var css =
    ".axp{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#1d2433;font-family:Roboto,system-ui,-apple-system,sans-serif;color:#fff}" +
    ".axp-bar{display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;padding:0.625rem 1rem;background:#111827;border-bottom:1px solid #2f3a4f}" +
    ".axp-title{font-size:0.9375rem;font-weight:600;margin-right:0.5rem;white-space:nowrap}" +
    ".axp-sizes{display:flex;gap:0.375rem;flex-wrap:wrap}" +
    ".axp-btn{display:inline-flex;align-items:center;gap:0.4375rem;min-height:2.25rem;padding:0.375rem 0.75rem;border:1px solid #3d4a63;border-radius:0.5rem;background:#1f2937;color:#fff;font:inherit;font-size:0.875rem;cursor:pointer;white-space:nowrap}" +
    ".axp-btn:hover{background:#2b3648}" +
    ".axp-btn[aria-pressed=true]{background:#e6f6f7;border-color:#e6f6f7;color:#0b3d40;font-weight:600}" +
    ".axp-btn:focus-visible{outline:3px solid #5fd4da;outline-offset:2px}" +
    ".axp-btn:disabled{opacity:.45;cursor:not-allowed}" +
    ".axp-spacer{flex:1}" +
    ".axp-read{font-size:0.875rem;color:#d0d5dd;white-space:nowrap;font-variant-numeric:tabular-nums}" +
    ".axp-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:1.25rem}" +
    ".axp-wrap{position:relative;flex-shrink:0;background:#fff;border-radius:0.375rem;box-shadow:0 0 0 1px #3d4a63,0 20px 50px -12px rgba(0,0,0,.6);overflow:hidden;transform-origin:center center}" +
    ".axp-frame{display:block;border:0;background:#fff}" +
    ".axp-hint{font-size:0.8125rem;color:#d0d5dd;padding:0 1rem 0.625rem;background:#111827}" +
    "@media (prefers-reduced-motion:no-preference){.axp-wrap{transition:width .2s ease,height .2s ease}}";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function frameUrl() {
    var u = location.pathname + location.search;
    u += (location.search ? "&" : "?") + "axpreview=1";
    return u + location.hash;
  }

  function fit() {
    if (!current) return;
    var w = rotated ? current.h : current.w, h = rotated ? current.w : current.h;
    wrap.style.width = w + "px";
    wrap.style.height = h + "px";
    frame.style.width = w + "px";
    frame.style.height = h + "px";
    var aw = stage.clientWidth - 40, ah = stage.clientHeight - 40;
    var s = Math.min(1, aw / w, ah / h);
    if (!(s > 0)) s = 1;
    wrap.style.transform = "scale(" + s + ")";
    // reserve the scaled size so the frame stays centred
    wrap.style.margin = (-(h - h * s) / 2) + "px " + (-(w - w * s) / 2) + "px";
    readout.textContent = w + " × " + h + " px" + (s < 1 ? "  ·  shown at " + Math.round(s * 100) + "%" : "");
  }

  function choose(size) {
    current = size;
    try { localStorage.setItem(KEY, size.id); } catch (e) {}
    Array.prototype.forEach.call(root.querySelectorAll("[data-size]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-size") === size.id ? "true" : "false");
    });
    rotBtn.disabled = size.w === size.h;
    fit();
  }

  function open() {
    if (root) return;
    lastFocus = document.activeElement;
    if (!document.getElementById("axp-style")) {
      var st = el("style"); st.id = "axp-style"; st.textContent = css; document.head.appendChild(st);
    }
    root = el("div", "axp");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Device preview");

    var bar = el("div", "axp-bar");
    bar.appendChild(el("span", "axp-title", "Preview"));
    var sizes = el("div", "axp-sizes");
    sizes.setAttribute("role", "group");
    sizes.setAttribute("aria-label", "Screen size");
    SIZES.forEach(function (s) {
      var b = el("button", "axp-btn");
      b.type = "button";
      b.setAttribute("data-size", s.id);
      b.setAttribute("aria-pressed", "false");
      b.title = s.label + " (" + s.w + " × " + s.h + ")";
      var i = el("i", "bi " + s.icon); i.setAttribute("aria-hidden", "true");
      b.appendChild(i);
      b.appendChild(document.createTextNode(s.label));
      b.addEventListener("click", function () { choose(s); });
      sizes.appendChild(b);
    });
    bar.appendChild(sizes);

    rotBtn = el("button", "axp-btn");
    rotBtn.type = "button";
    rotBtn.setAttribute("aria-pressed", "false");
    var ri = el("i", "bi bi-arrow-repeat"); ri.setAttribute("aria-hidden", "true");
    rotBtn.appendChild(ri);
    rotBtn.appendChild(document.createTextNode("Rotate"));
    rotBtn.addEventListener("click", function () {
      rotated = !rotated;
      rotBtn.setAttribute("aria-pressed", rotated ? "true" : "false");
      fit();
    });
    bar.appendChild(rotBtn);

    bar.appendChild(el("span", "axp-spacer"));
    readout = el("span", "axp-read");
    readout.setAttribute("aria-live", "polite");
    bar.appendChild(readout);

    var close = el("button", "axp-btn");
    close.type = "button";
    var ci = el("i", "bi bi-x-lg"); ci.setAttribute("aria-hidden", "true");
    close.appendChild(ci);
    close.appendChild(document.createTextNode("Close"));
    close.addEventListener("click", shut);
    bar.appendChild(close);
    root.appendChild(bar);

    root.appendChild(el("div", "axp-hint", "Press Esc (or P out here) to close. The page inside responds to the chosen size like a real screen."));

    stage = el("div", "axp-stage");
    wrap = el("div", "axp-wrap");
    frame = el("iframe", "axp-frame");
    frame.title = "Page preview";
    frame.src = frameUrl();
    // Esc inside the previewed page closes the preview too (P stays with the
    // page, so its own P panel still works inside the frame)
    frame.addEventListener("load", function () {
      try {
        frame.contentWindow.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && root) { e.preventDefault(); shut(); }
        });
      } catch (e) {}
    });
    wrap.appendChild(frame);
    stage.appendChild(wrap);
    root.appendChild(stage);
    document.body.appendChild(root);
    document.documentElement.style.overflow = "hidden";

    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    var start = SIZES.filter(function (s) { return s.id === saved; })[0] || SIZES[3];
    rotated = false;
    choose(start);
    var pressed = root.querySelector("[aria-pressed=true]");
    (pressed || close).focus();
    window.addEventListener("resize", fit);
  }

  function shut() {
    if (!root) return;
    window.removeEventListener("resize", fit);
    root.parentNode.removeChild(root);
    root = null; current = null;
    document.documentElement.style.overflow = "";
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function typing(t) {
    if (!t) return false;
    var tag = (t.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (root && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); shut(); return; }
    // Shift+P is left to the page (Order Details' own Preview controls)
    if ((e.key === "p" || e.key === "P") && !e.shiftKey && !typing(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (root) shut(); else open();
    }
  }

  // capture phase on window, so this runs before a page's own P shortcut
  window.addEventListener("keydown", onKey, true);
  window.axPreview = { open: open, close: shut };
})();
