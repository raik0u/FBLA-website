/* app.js — the start button for the dashboard.

   Load this file last. It connects the fixed controls, draws the first page
   and starts the small timer that removes old calendar events. */

/* Connect the controls that never get redrawn. */
setupPageLinks();
setupSidebarToggles();
setupGlobalButtons();

/* Load the saved theme and draw the Overview page. */
applyTheme();
saveData();
removeExpiredEvents();
renderPage("overview");
notifyTodayEvents();

/* Every 5 minutes, remove events that just passed. */
window.setInterval(function () {
  if (removeExpiredEvents() > 0) {
    renderPage(currentPage);
  }
}, 5 * 60 * 1000);

/* Handy check in the browser console. */
console.log("Dashboard started with this data:", data);
