/* helpers.js — small tools used by every page.

   Things like safe text, popups, busy buttons and date formatting live here,
   so the page files stay short and easy to read. */

/* ---------- Text and button helpers ---------- */

/* Make text safe to put inside HTML.
   Without this, an event title like <b>Hello</b> would be treated as a
   real tag, and a title containing a quote could break an attribute.
   The five replacements cover the characters that matter in HTML. */
function escapeHtml(value) {
  let text = String(value === undefined || value === null ? "" : value);

  text = text.replace(/&/g, "&amp;");
  text = text.replace(/</g, "&lt;");
  text = text.replace(/>/g, "&gt;");
  text = text.replace(/"/g, "&quot;");
  text = text.replace(/'/g, "&#39;");

  return text;
}

/* Change the text of an element found by its id.
   The "if" check means a missing element cannot crash the page. */
function setText(elementId, text) {
  const element = document.getElementById(elementId);
  if (element) {
    element.textContent = text;
  }
}

/* Show the little message near the bottom of the screen for 2.6 seconds.
   Each new toast restarts the timer so the newest message stays visible.
   The optional tone is "success", "error" or "info" (the default). Errors
   are announced assertively because they usually mean an action failed. */
function showToast(message, tone) {
  const toastElement = document.getElementById("toast");
  if (!toastElement) return;

  const kind = tone || "info";

  toastElement.textContent = message;
  toastElement.classList.remove("is-success", "is-error");

  if (kind === "success") toastElement.classList.add("is-success");
  if (kind === "error") toastElement.classList.add("is-error");

  toastElement.setAttribute("role", kind === "error" ? "alert" : "status");
  toastElement.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  toastElement.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastElement.classList.remove("show");
  }, 3200);
}

/* Put a button into a short "working" state while an action saves. The
   original label is remembered so it can be put back even after a failure. */
function setBusy(button, label) {
  if (!button || button.disabled) return;

  button.dataset.originalLabel = button.textContent;
  button.textContent = label;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
}

/* Remove the working state and restore the button's own label. */
function clearBusy(button) {
  if (!button) return;

  if (button.dataset.originalLabel) {
    button.textContent = button.dataset.originalLabel;
    delete button.dataset.originalLabel;
  }

  button.disabled = false;
  button.removeAttribute("aria-busy");
}

/* Run a saving action behind a short busy state, so quick local writes still
   give clear feedback. The action returns false to mean "stop here" (it has
   already shown its own error). */
function runBusy(button, workingLabel, action) {
  setBusy(button, workingLabel);

  window.setTimeout(function () {
    try {
      action();
    } catch (error) {
      showToast("Something went wrong. Please try again.", "error");
    }

    /* Always restore the button: a failed save usually leaves the dialog open
       and the person needs to be able to press it again. */
    clearBusy(button);
  }, 320);
}

/* The first letter of a name, for the round avatar bubbles.
   "Alex Morgan" becomes "A". An empty name becomes "U". */
function getInitial(name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) return "U";
  return cleanName.charAt(0).toUpperCase();
}

/* The first word of a name, used for "Hello, Alex!" */
function getFirstName(name) {
  return String(name || "").trim().split(" ")[0];
}

/* Make the first letter of a page name uppercase for the browser tab:
   "calendar" becomes "Calendar". */
function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}


/* ---------- Date helpers ---------- */

/* Turn "2026-12-04" back into a Date at local midnight. Returns null when the
   text is not a usable date, so malformed saved data cannot crash a page. */
function parseISODate(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length !== 3) return null;

  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(date.getTime())) return null;

  return date;
}

/* "Fri, 4 Dec" for compact date labels. */
function formatShortDate(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return String(isoDate || "");

  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}

/* "Friday, 4 December 2026" for screen-reader labels, where the weekday and
   the year matter even though they are too long for a pill. */
function formatLongDate(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return String(isoDate || "");

  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

/* ---------- Announcements and scrolling ---------- */

/* Read a short message aloud through the live region outside #pageContent.
   The brief pause lets repeated messages be announced again. */
function announce(message) {
  const region = document.getElementById("pageStatus");
  if (!region) return;

  region.textContent = "";

  /* A newer announcement replaces an older one that has not been spoken yet. */
  clearTimeout(announceTimer);
  announceTimer = setTimeout(function () {
    region.textContent = message;
  }, 50);
}

/* Scroll to the top, unless the person asked their system to reduce motion. */
function scrollToTop() {
  const prefersStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: prefersStill ? "auto" : "smooth" });
}



/* ---------- Saved item helper ---------- */

/* Remove a saved item by id. */
function removeSavedById(itemId) {
  data.saved = data.saved.filter(function (item) {
    return item.id !== itemId;
  });
}

