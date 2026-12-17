/* page-help.js — the Help & support page.

   Short answers plus a report form, so people can tell us what they like or
   what is broken. Sent reports are listed at the bottom. */

/* ---------- Help & support ---------- */

/* The Help answers live in one list so the page and global search can both
   read them, instead of search only finding the "Help" page title. */
const helpFaqs = [
  {
    question: "Where is my data saved?",
    answer: "This demo saves changes in your browser's local storage. It does not sync between devices."
  },
  {
    question: "How do I add a calendar event?",
    answer: "Open Calendar and select Add event, or click any day in the calendar grid. Pick a color for the event purpose. Past events are removed a few hours after they end."
  },
  {
    question: "Who can change my role or title?",
    answer: "Your role and title are shown on your Profile page. Only an admin can give people a title, on the Users page."
  },
  {
    question: "Can I use this for real user accounts?",
    answer: "The front end is ready to connect, but authentication and shared storage require a backend."
  }
];

/* "Dec 17, 2:30 PM" for a report row. */
function formatReportTime(isoText) {
  const when = new Date(isoText);
  if (isNaN(when.getTime())) return "";

  return when.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function renderHelp() {
  let faqHtml = `<h2>Frequently asked questions</h2>`;

  for (let i = 0; i < helpFaqs.length; i++) {
    faqHtml += `
      <details${i === 0 ? " open" : ""}>
        <summary>${escapeHtml(helpFaqs[i].question)}</summary>
        <p class="muted">${escapeHtml(helpFaqs[i].answer)}</p>
      </details>
      ${i < helpFaqs.length - 1 ? "<hr>" : ""}
    `;
  }

  /* Show the success note once, right after a report is sent. */
  const wasSent = helpReportSent;
  helpReportSent = false;

  const sentHtml = wasSent
    ? `<div class="success-banner" role="status">
         <strong>Your report has been sent.</strong>
         <p class="muted small">Thank you. Your message is listed under Your reports below.</p>
       </div>`
    : "";

  if (!Array.isArray(data.feedback)) data.feedback = [];

  let reportsHtml = "";

  if (data.feedback.length === 0) {
    reportsHtml = emptyState("You have not sent a report yet.");
  } else {
    reportsHtml = '<div class="list">';

    /* Newest report first. */
    for (let i = data.feedback.length - 1; i >= 0; i--) {
      const report = data.feedback[i];

      reportsHtml += `
        <div class="list-row">
          <span class="pill">${escapeHtml(report.category || "Other")}</span>
          <div class="list-row-main">
            <strong>${escapeHtml(report.message)}</strong>
            <small>Sent ${escapeHtml(formatReportTime(report.sentAt))}</small>
          </div>
          <span class="status-pill is-complete">Sent</span>
        </div>
      `;
    }

    reportsHtml += "</div>";
  }

  const reportFormCard = contentCard(`
      <h2>Send a report</h2>
      <p class="muted">
        Tell us about a problem, an idea, or anything you like or do not like
        in this workspace.
      </p>
      <form id="helpReportForm">
        <div class="field" style="max-width:280px">
          <label for="helpReportCategory">What is it about?</label>
          <select class="select" id="helpReportCategory">
            <option value="Problem">A problem</option>
            <option value="Idea">An idea</option>
            <option value="I do not like this">Something I do not like</option>
            <option value="Other">Something else</option>
          </select>
        </div>
        <div class="field">
          <label for="helpReportText">Your message</label>
          <textarea class="textarea" id="helpReportText" maxlength="1000" required
                    placeholder="Type what happened or what you would like to change..."></textarea>
        </div>
        <button class="button" type="submit">Send report</button>
        <p class="muted small" style="margin:10px 0 0">
          This demo keeps reports in this browser only.
        </p>
      </form>
    `);

  const reportsCard = contentCard(`
      <h2>Your reports</h2>
      ${reportsHtml}
    `);

  return pageHeading("Help & support", "Quick answers and a place to tell us what you think.")
    + sentHtml
    + contentCard(faqHtml)
    + reportFormCard
    + reportsCard;
}

