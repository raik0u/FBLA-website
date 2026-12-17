/* page-messages.js — the Messages page.

   A small two-pane sample inbox. Click a message on the left to read it. */

/* ---------- Messages ---------- */

function renderMessages() {
  return pageHeading("Messages", "A simple local message-center layout.")
    + contentCard(`
        <div class="message-layout">
          <div class="message-list">
            <button class="message-person active" data-message="welcome">
              <strong>Workspace team</strong><br>
              <small class="muted">Welcome to your workspace</small>
            </button>
            <button class="message-person" data-message="tips">
              <strong>Helpful tips</strong><br>
              <small class="muted">A few ways to get started</small>
            </button>
          </div>
          <div class="message-thread" id="messageThread">
            <p class="eyebrow">Message</p>
            <h2>Welcome to COVA</h2>
            <p class="muted">
              This is your message area. Choose a message from the list to read it.
              You can connect this UI to a messaging API later.
            </p>
          </div>
        </div>
      `);
}

