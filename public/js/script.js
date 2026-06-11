(() => {
  "use strict";

  function showLoader() {
    const overlay = document.getElementById("loader-overlay");
    if (overlay) overlay.classList.remove("d-none");
  }

  const forms = document.querySelectorAll(".needs-validation");
  Array.from(forms).forEach((form) => {
    form.addEventListener(
      "submit",
      (event) => {
        if (!form.checkValidity()) {
          event.preventDefault();
          event.stopPropagation();
        } else {
          // valid; show loader while the request is processed
          showLoader();
        }
        form.classList.add("was-validated");
      },
      false,
    );
  });

  // also show loader when any form (not only validated ones) submits
  // this covers delete-confirm forms and other simple POSTs
  document.addEventListener("submit", (e) => {
    // Skip showing loader for lightweight AJAX-like forms (class `like-form`)
    const tgt = e.target;
    if (tgt && tgt.classList && tgt.classList.contains("like-form")) return;
    // if the event has not been prevented yet, show loader
    if (!e.defaultPrevented) showLoader();
  });

  /* ------------------------------------------------------------------------
     theme: enforce dark-only mode
  */

  document.addEventListener("DOMContentLoaded", () => {
    // Enforce dark mode only
    try {
      document.body.classList.add("dark-mode");
    } catch (e) {}

    // mark active navbar/offcanvas links based on current path
    function markActiveNav() {
      const path = location.pathname || "/";
      // desktop nav links
      document.querySelectorAll(".nav-link").forEach((a) => {
        try {
          const href = a.getAttribute("href");
          if (!href) return;
          if (href === "/" ? path === "/" : path.startsWith(href)) {
            a.classList.add("active");
          } else {
            a.classList.remove("active");
          }
        } catch (e) {}
      });
      // offcanvas/mobile links
      document.querySelectorAll(".offcanvas_anchorTags").forEach((a) => {
        try {
          const href = a.getAttribute("href");
          if (!href || href === "#") return;
          if (href === "/" ? path === "/" : path.startsWith(href)) {
            a.classList.add("active");
          } else {
            a.classList.remove("active");
          }
        } catch (e) {}
      });
    }
    markActiveNav();
  });

  // Like form handler: submit via fetch to avoid page reload and loader
  document.addEventListener("submit", async (e) => {
    try {
      const form = e.target;
      if (!form || !form.classList || !form.classList.contains("like-form"))
        return;
      e.preventDefault();
      // find heart icon and count span
      const btn = form.querySelector("button[type=submit]");
      const icon = btn && btn.querySelector("i.fa-heart");
      const countEl = form.querySelector(".like-count");
      const origText = countEl ? countEl.innerText : null;

      const res = await fetch(form.action, {
        method: form.method.toUpperCase() || "POST",
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data) return;
      // update count
      if (typeof data.likesCount === "number" && countEl) {
        countEl.innerText = String(data.likesCount);
      }
      // update color by toggling `liked` class (CSS controls exact color)
      if (icon) {
        if (data.liked) icon.classList.add("liked");
        else icon.classList.remove("liked");
      }
    } catch (err) {
      console.error("Like error:", err);
    }
  });
})();
