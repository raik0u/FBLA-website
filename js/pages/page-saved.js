/* page-saved.js — the Saved items page.

   A simple list of bookmarked guides with a Remove button on each row. */

/* ---------- Saved items ---------- */

function renderSaved() {
  return pageHeading("Saved items", "Your bookmarked guides and useful content.")
    + contentCard(`
        <p class="muted small">${data.saved.length} saved item(s)</p>
        ${savedList(100)}
      `);
}

