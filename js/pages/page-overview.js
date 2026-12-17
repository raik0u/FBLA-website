/* page-overview.js — the Overview page (the first screen after sign-in).

   Shows the welcome card, today's events note, stats, requests and quick links. */

/* ---------- Overview ---------- */

function renderOverview() {
  const addEventButton = `<button class="button" data-action="add-event">Add event</button>`;

  /* My requests that are still in play: waiting for a decision or approved
     but not yet handed over. */
  const myOpenRequests = myRequests().filter(function (request) {
    return request.status === "pending" || request.status === "approved";
  }).length;

  /* Everyone uses the same dashboard, so the cards below adapt to the role:
     members see their own request queue, reviewers also see what is waiting
     for them. */
  const statsHtml = `
    <div class="stats-grid is-four-up">
      <div class="stat-card">
        <span>Calendar events</span>
        <strong>${visibleEvents().length}</strong>
      </div>
      <div class="stat-card">
        <span>My open requests</span>
        <strong>${myOpenRequests}</strong>
      </div>
      <div class="stat-card">
        <span>Saved items</span>
        <strong>${data.saved.length}</strong>
      </div>
      <div class="stat-card">
        <span>Team members</span>
        <strong>${getTeam().length}</strong>
      </div>
    </div>
  `;

  const reviewLine = canReviewRequests()
    ? `<p class="muted small">${countRequests("pending", "all")} team ${countRequests("pending", "all") === 1 ? "request is" : "requests are"} waiting for review.</p>`
    : "";

  const welcomeCard = contentCard(`
    <div class="welcome-panel">
      <p class="eyebrow">Welcome back</p>
      <h2>Hello, ${escapeHtml(getFirstName(data.profile.name))}!</h2>
      <p class="toolbar" style="margin:0">
        ${accountRolePill()}
        <span class="muted small">${escapeHtml(ROLE_DEFS[currentRole()].summary)}</span>
      </p>
      <p>Organize events, request resources, follow updates, and keep your workspace up to date.</p>
      <div class="toolbar" style="margin-bottom:0">
        <button class="button" data-page="calendar">Open calendar</button>
        <button class="button button--secondary" data-page="messages">Messages</button>
      </div>
    </div>
  `);

  const upcomingCard = contentCard(`
    <h2>Upcoming events</h2>
    ${eventList(4)}
  `);

  /* The three newest requests, so the status is visible without leaving the
     overview page. */
  const recent = myRequests().slice(-3).reverse();
  let recentRows = "";

  if (recent.length === 0) {
    recentRows = emptyState("No requests yet. Ask for a resource to get started.");
  } else {
    recentRows = '<div class="list">';

    for (let i = 0; i < recent.length; i++) {
      const request = recent[i];

      recentRows += `
        <div class="list-row">
          <div class="list-row-main">
            <strong>${escapeHtml(request.title)}</strong>
            <small>${escapeHtml(request.category)} · ${escapeHtml(requestAge(request.createdAt))}</small>
          </div>
          ${requestStatusPill(request.status)}
        </div>
      `;
    }

    recentRows += "</div>";
  }

  const requestsCard = contentCard(`
    <div class="toolbar" style="margin-bottom:8px">
      <h2 style="margin:0">My requests</h2>
      <span class="spacer"></span>
      <button class="button button--secondary" data-page="requests">View all</button>
    </div>
    ${reviewLine}
    ${recentRows}
  `);

  const quickLinksCard = contentCard(`
    <h2>Quick links</h2>
    <div class="list">
      <div class="list-row">
        <div class="list-row-main">
          <strong>Resource requests</strong>
          <small>Ask for a guide, template, tool or document</small>
        </div>
        <button class="button button--secondary" data-page="requests">Open</button>
      </div>
      <div class="list-row">
        <div class="list-row-main">
          <strong>Calendar</strong>
          <small>Plan and manage your events</small>
        </div>
        <button class="button button--secondary" data-page="calendar">Open</button>
      </div>
      <div class="list-row">
        <div class="list-row-main">
          <strong>Updates</strong>
          <small>See the latest workspace news</small>
        </div>
        <button class="button button--secondary" data-page="updates">Open</button>
      </div>
      <div class="list-row">
        <div class="list-row-main">
          <strong>Saved items</strong>
          <small>Return to useful content</small>
        </div>
        <button class="button button--secondary" data-page="saved">Open</button>
      </div>
    </div>
  `);

  const savedCard = contentCard(`
    <h2>Saved items</h2>
    ${savedList(3)}
  `);

  return pageHeading("Overview", "Your workspace at a glance.", addEventButton)
    + todayEventsBanner()
    + statsHtml
    + `<div class="grid-two">
         <div>${welcomeCard}${upcomingCard}${requestsCard}</div>
         <div>${quickLinksCard}${savedCard}</div>
       </div>`;
}

