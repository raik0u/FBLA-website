/* topbar.js — controls that stay on screen all the time.

   Theme, page links, the sidebar drop-downs and the top bar search. They are
   connected once when the app starts. */

/* ---------- Fixed controls outside the page ---------- */

/* These elements stay on the screen all the time, so they only need
   one listener each. They are connected once at the bottom of the file. */

/* Apply the saved theme to the whole document.
   The CSS looks for [data-theme="dark"] on the <html> element. */
function applyTheme() {
  const theme = data.theme || "light";
  document.documentElement.setAttribute("data-theme", theme);
}

/* Any element with data-page opens that page. This one listener handles
   sidebar links, quick links and buttons, even after the page is redrawn. */
function setupPageLinks() {
  document.addEventListener("click", function (event) {
    const pageLink = event.target.closest("[data-page]");
    if (!pageLink) return;

    event.preventDefault();
    hideSearchPanel();
    renderPage(pageLink.getAttribute("data-page"));
  });
}

/* The Workspace and Account side menus fold away when their heading is pressed.
   The heading button carries aria-controls, which names the list it opens. */
function setupSidebarToggles() {
  const toggles = document.querySelectorAll(".sidebar-toggle");

  toggles.forEach(function (toggle) {
    toggle.addEventListener("click", function () {
      const nav = document.getElementById(toggle.getAttribute("aria-controls"));
      if (!nav) return;

      const willOpen = nav.hidden;
      nav.hidden = !willOpen;
      toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");

      const state = toggle.querySelector(".sidebar-toggle-state");
      if (state) state.textContent = willOpen ? "Hide" : "Show";

      const section = toggle.closest(".sidebar-section");
      if (section) section.classList.toggle("is-collapsed", !willOpen);
    });
  });
}

function setupGlobalButtons() {
  /* Open and close the sidebar menu on a narrow screen. */
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenu) {
    mobileMenu.addEventListener("click", function () {
      const sidebar = document.getElementById("sidebar");
      if (!sidebar) return;

      const isOpen = sidebar.classList.toggle("open");
      mobileMenu.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  }

  /* Sign out and return to the sign-in page. */
  const signOutButton = document.getElementById("signOutButton");
  if (signOutButton) {
    signOutButton.addEventListener("click", function () {
      const shouldSignOut = confirm("Sign out and return to the sign-in page?");
      if (!shouldSignOut) return;

      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
      window.location.href = "sign-in/index.html";
    });
  }

  /* Global search. Typing opens a panel with matches from the real pages
     (events, saved items, requests, announcements, coworkers, messages),
     and Enter opens the full Search results page. */
  const globalSearch = document.getElementById("globalSearch");
  const searchPanel = document.getElementById("searchPanel");

  if (globalSearch) {
    globalSearch.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        fillSearchPanel(globalSearch.value);
      }, 150);
    });

    globalSearch.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        hideSearchPanel();
        return;
      }

      if (event.key !== "Enter") return;

      event.preventDefault();

      const query = globalSearch.value.trim();
      if (!query) {
        hideSearchPanel();
        return;
      }

      currentSearch = query;
      hideSearchPanel();
      renderPage("search");
    });

    /* Coming back to the box reopens the last results. */
    globalSearch.addEventListener("focus", function () {
      if (globalSearch.value.trim()) fillSearchPanel(globalSearch.value);
    });
  }

  const searchAllButton = document.getElementById("searchAllButton");

  if (searchAllButton) {
    searchAllButton.addEventListener("click", function () {
      const query = globalSearch ? globalSearch.value.trim() : "";
      if (!query) return;

      currentSearch = query;
      hideSearchPanel();
      renderPage("search");
    });
  }

  /* Clicking anywhere outside the search box closes the results panel. */
  if (searchPanel) {
    document.addEventListener("click", function (event) {
      if (!searchPanel.hidden && !event.target.closest(".topbar-search")) {
        hideSearchPanel();
      }
    });
  }

  /* Escape closes the mobile menu from anywhere on the page. */
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;

    const sidebar = document.getElementById("sidebar");
    if (!sidebar || !sidebar.classList.contains("open")) return;

    sidebar.classList.remove("open");

    const menuButton = document.getElementById("mobileMenu");
    if (menuButton) {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.focus();
    }
  });
}


