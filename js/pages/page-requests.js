/* page-requests.js — the Requests page and the new request popup.

   People ask for a resource here. Managers and admins can approve, reject or
   complete each request. */

/* ---------- Resource requests ---------- */

function renderRequests() {
  /* Members only ever see their own requests, even if the page was opened with
     a stale "all" choice. Reviewers may switch between the two views. */
  const scope = canReviewRequests() ? requestScope : "mine";
  const scopedRequests = scope === "all" ? getRequests() : myRequests();

  const visible = scopedRequests.filter(function (request) {
    return requestStatusFilter === "all" || request.status === requestStatusFilter;
  });

  const countsHtml = REQUEST_STATUSES.map(function (status) {
    return `
      <div class="stat-card">
        <span>${requestStatusLabel(status)}</span>
        <strong>${countRequests(status, scope)}</strong>
      </div>
    `;
  }).join("");

  let scopeHtml = "";

  if (canReviewRequests()) {
    scopeHtml = `
      <div class="toolbar" role="group" aria-label="Whose requests to show">
        <button class="chip${scope === "mine" ? " is-active" : ""}" type="button"
                data-request-scope="mine" aria-pressed="${scope === "mine"}">My requests</button>
        <button class="chip${scope === "all" ? " is-active" : ""}" type="button"
                data-request-scope="all" aria-pressed="${scope === "all"}">All requests</button>
      </div>
    `;
  }

  let statusHtml = `<div class="toolbar" role="group" aria-label="Filter requests by status">
    <button class="chip${requestStatusFilter === "all" ? " is-active" : ""}" type="button"
            data-request-status="all" aria-pressed="${requestStatusFilter === "all"}">
      All (${countRequests("all", scope)})
    </button>`;

  for (let i = 0; i < REQUEST_STATUSES.length; i++) {
    const status = REQUEST_STATUSES[i];

    statusHtml += `
      <button class="chip${requestStatusFilter === status ? " is-active" : ""}" type="button"
              data-request-status="${status}" aria-pressed="${requestStatusFilter === status}">
        ${requestStatusLabel(status)} (${countRequests(status, scope)})
      </button>
    `;
  }

  statusHtml += "</div>";

  let rows = "";

  for (let i = 0; i < visible.length; i++) {
    const request = visible[i];
    const reviewer = canReviewRequests();

    let actions = "";

    if (reviewer && request.status === "pending") {
      actions = `
        <div class="request-actions">
          <button class="button" type="button" data-approve-resource-request="${escapeHtml(request.id)}"
                  aria-label="Approve request for ${escapeHtml(request.title)}">Approve</button>
          <button class="button button--danger" type="button" data-reject-resource-request="${escapeHtml(request.id)}"
                  aria-label="Reject request for ${escapeHtml(request.title)}">Reject</button>
        </div>
      `;
    }

    if (reviewer && request.status === "approved") {
      actions = `
        <div class="request-actions">
          <button class="button" type="button" data-complete-resource-request="${escapeHtml(request.id)}"
                  aria-label="Mark request for ${escapeHtml(request.title)} as complete">Mark complete</button>
        </div>
      `;
    }

    rows += `
      <div class="list-row request-row">
        <div class="list-row-main">
          <strong>${escapeHtml(request.title)}</strong>
          <small>
            ${escapeHtml(request.category)} · ${escapeHtml(request.requesterName || "You")} ·
            ${escapeHtml(requestAge(request.createdAt))}
          </small>
          ${request.note ? `<small class="request-note">${escapeHtml(request.note)}</small>` : ""}
        </div>
        <div class="request-row-side">
          ${requestStatusPill(request.status)}
          ${actions}
        </div>
      </div>
    `;
  }

  if (visible.length === 0) {
    const reason = requestStatusFilter === "all"
      ? (scope === "mine" ? "You have not requested anything yet." : "Nobody has requested a resource yet.")
      : "No requests have this status.";

    rows = emptyState(reason + " Use \u201cRequest a resource\u201d to send one.");
  }

  const newRequestButton = `<button class="button" data-action="new-request">New request</button>`;

  const scopeNote = canReviewRequests()
    ? "<p class=\"muted small\">You can review requests across the team. Approve or reject a pending request, then mark it complete when the resource is delivered.</p>"
    : "<p class=\"muted small\">A manager or admin reviews your requests. Watch the status here: pending, approved, rejected or complete.</p>";

  return pageHeading("Requests", "Ask for a resource and follow its status.", newRequestButton)
    + `<div class="stats-grid is-four-up">${countsHtml}</div>`
    + contentCard(`
        ${scopeNote}
        ${scopeHtml}
        ${statusHtml}
        <div class="list" role="list">${rows}</div>
      `);
}

/* The popup used to send a new resource request. It reuses the shared dialog
   and gives the Save button its own handler, just like the event popup. */
function openRequestModal() {
  const modalEyebrow = document.getElementById("modalEyebrow");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalSave = document.getElementById("modalSave");
  const dialog = document.getElementById("appModal");

  if (!modalEyebrow || !modalTitle || !modalBody || !modalSave || !dialog) return;

  modalEyebrow.textContent = "RESOURCE REQUEST";
  modalTitle.textContent = "Request a resource";
  modalSave.textContent = "Submit request";

  modalBody.innerHTML = `
    <div class="field">
      <label for="requestTitle">What do you need?</label>
      <input class="input" id="requestTitle" required aria-required="true"
             placeholder="e.g. Brand style guide">
    </div>
    <div class="field">
      <label for="requestCategory">Category</label>
      <select class="select" id="requestCategory">
        <option>Guide</option>
        <option>Template</option>
        <option>Tool</option>
        <option>Security</option>
        <option>Other</option>
      </select>
    </div>
    <div class="field">
      <label for="requestNote">Why do you need it? (optional)</label>
      <textarea class="textarea" id="requestNote"
                placeholder="A sentence helps the reviewer decide"></textarea>
    </div>
    <p class="muted small">Your request starts as <strong>Pending</strong>. A manager or admin can approve or reject it.</p>
  `;

  dialog.showModal();

  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();

    const titleInput = document.getElementById("requestTitle");
    const categoryInput = document.getElementById("requestCategory");
    const noteInput = document.getElementById("requestNote");

    const title = titleInput.value.trim();

    if (title.length < 3) {
      titleInput.setAttribute("aria-invalid", "true");
      titleInput.focus();
      showToast("Describe the resource with at least 3 characters.", "error");
      return;
    }

    runBusy(modalSave, "Submitting...", function () {
      getRequests().push({
        id: createRequestId(),
        title: title,
        category: categoryInput.value,
        note: noteInput.value.trim(),
        requesterId: "you",
        requesterName: data.profile.name || "You",
        requesterEmail: data.profile.email || "",
        status: "pending",
        createdAt: new Date().toISOString()
      });

      if (!saveData()) return false;

      dialog.close();
      requestScope = "mine";
      requestStatusFilter = "all";
      renderPage("requests");
      showToast("Request submitted. Status: Pending.", "success");
    });
  };
}

