/* router.js — page switching.

   renderPage() puts the right page HTML in #pageContent and connects its buttons. */

/* ---------- Drawing whichever page was requested ---------- */

/* This is the heart of the page switching.
   1. Remember which page is open.
   2. Put that page's HTML inside #pageContent.
   3. Highlight the matching sidebar link.
   4. Update the browser tab title.
   5. Close the mobile menu.
   6. Connect listeners to the new buttons.
   7. Scroll back to the top. */
function renderPage(page) {
  /* Clean out events that ended a few hours ago before drawing the page. */
  removeExpiredEvents();

  currentPage = page;

  const renderers = {
    overview: renderOverview,
    calendar: renderCalendar,
    updates: renderUpdates,
    saved: renderSaved,
    requests: renderRequests,
    users: renderUsers,
    group: renderWorkgroup,
    "group-messages": renderGroupMessagesPage,
    search: renderSearchResults,
    profile: renderProfile,
    settings: renderSettings,
    messages: renderMessages,
    help: renderHelp
  };

  const pageContent = document.getElementById("pageContent");
  if (!pageContent) return;

  const renderer = renderers[page];
  if (renderer) {
    pageContent.innerHTML = renderer();
  } else {
    pageContent.innerHTML = renderOverview();
  }

  /* Only sidebar links get the active style. aria-current tells a screen
     reader which page it is on, not just which link looks highlighted. */
  const sidebarLinks = document.querySelectorAll(".sidebar-link");

  sidebarLinks.forEach(function (link) {
    if (link.getAttribute("data-page") === page) {
      link.classList.add("is-active");
      link.setAttribute("aria-current", "page");
    } else {
      link.classList.remove("is-active");
      link.removeAttribute("aria-current");
    }
  });

  const pageTitles = { "group-messages": "Group messages" };
  document.title = (pageTitles[page] || capitalize(page)) + " | COVA";

  const sidebar = document.getElementById("sidebar");
  if (sidebar) {
    sidebar.classList.remove("open");
  }

  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenu) {
    mobileMenu.setAttribute("aria-expanded", "false");
  }

  bindPageEvents();

  /* Move focus to the new page's heading so a keyboard or screen-reader user
     starts at the content instead of at the top of the whole app again. */
  const pageTitle = pageContent.querySelector("h1");
  if (pageTitle) {
    pageTitle.setAttribute("tabindex", "-1");
    pageTitle.focus({ preventScroll: true });
  }

  announce(capitalize(page) + " page loaded.");
  scrollToTop();
}


