/* page-buttons.js — click and form handlers for the page content.

   Every new page gets fresh buttons, so bindPageEvents() connects them again
   after each redraw. Short comments below mark each group of handlers. */

/* ---------- Page button wiring ---------- */

/* renderPage() replaces the page HTML, so any button inside that HTML
   needs a fresh listener every time. This function does that job. */
function bindPageEvents() {
  /* Every "Add event" button on the current page. */
  document.querySelectorAll("[data-action='add-event']").forEach(function (button) {
    button.addEventListener("click", function () {
      openEventModal();
    });
  });

  /* The day button adds a new event on that day. */
  document.querySelectorAll("[data-calendar-date]").forEach(function (dayButton) {
    dayButton.addEventListener("click", function () {
      openEventModal(dayButton.getAttribute("data-calendar-date"));
    });
  });

  /* Edit buttons in the event lists and the chips inside the calendar. */
  document.querySelectorAll("[data-edit-event]").forEach(function (button) {
    button.addEventListener("click", function () {
      openEventModal(todayISO(), button.getAttribute("data-edit-event"));
    });
  });

  /* Remove an item from the Saved items list. */
  document.querySelectorAll("[data-remove-saved]").forEach(function (button) {
    button.addEventListener("click", function () {
      removeSavedById(button.getAttribute("data-remove-saved"));
      saveData();
      renderPage("saved");
      showToast("Removed from saved items.");
    });
  });

  /* Search form on the full Search results page. */
  const searchPageForm = document.getElementById("searchPageForm");

  if (searchPageForm) {
    searchPageForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const input = document.getElementById("searchPageInput");
      if (!input) return;

      const query = input.value.trim();
      if (!query) {
        showToast("Type something to search for.", "error");
        input.focus();
        return;
      }

      currentSearch = query;
      renderPage("search");
    });
  }

  /* Previous month / Today / Next month. */
  document.querySelectorAll("[data-calendar]").forEach(function (button) {
    button.addEventListener("click", function () {
      const direction = button.getAttribute("data-calendar");

      const year = calendarDate.getFullYear();
      const month = calendarDate.getMonth();

      /* Always land on the 1st of the month. Using the current day of the
         month would make Jan 31 + 1 month skip February. */
      if (direction === "prev") {
        calendarDate = new Date(year, month - 1, 1);
      }

      if (direction === "next") {
        calendarDate = new Date(year, month + 1, 1);
      }

      if (direction === "today") {
        calendarDate = new Date();
      }

      renderPage("calendar");

      /* renderPage focuses the page heading; the month is the useful context
         after changing months, so focus and announce that instead. */
      const monthHeading = document.getElementById("calendarMonthHeading");
      if (monthHeading) {
        monthHeading.focus();
        announce(monthHeading.textContent + " calendar.");
      }
    });
  });

  /* "Mark read" is saved in localStorage, so the read/unread state is still
     there after closing the browser. "Mark all as read" does the same for
     every announcement at once. */
  document.querySelectorAll("[data-read-update]").forEach(function (button) {
    button.addEventListener("click", function () {
      const updateId = button.getAttribute("data-read-update");
      if (!updateId) return;

      if (!Array.isArray(data.readUpdates)) data.readUpdates = [];
      if (data.readUpdates.indexOf(updateId) === -1) data.readUpdates.push(updateId);

      if (!saveData()) return;

      renderPage("updates");
      showToast("Announcement marked as read.", "success");
    });
  });

  const readAllButton = document.querySelector("[data-read-all-updates]");

  if (readAllButton) {
    readAllButton.addEventListener("click", function () {
      runBusy(readAllButton, "Marking...", function () {
        const readIds = [];

        for (let i = 0; i < updatesData.length; i++) {
          readIds.push(updatesData[i].id);
        }

        data.readUpdates = readIds;

        if (!saveData()) return false;

        renderPage("updates");
        showToast("All announcements marked as read.", "success");
      });
    });
  }

  /* Save the profile form. */
  const profileForm = document.getElementById("profileForm");

  if (profileForm) {
    profileForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameInput = document.getElementById("profileName");
      const emailInput = document.getElementById("profileEmail");
      const locationInput = document.getElementById("profileLocation");
      const bioInput = document.getElementById("profileBio");
      const saveButton = profileForm.querySelector("button[type='submit']");

      runBusy(saveButton, "Saving...", function () {
        /* Keep the title: only an admin can change it on the Users page. */
        data.profile = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          location: locationInput.value.trim(),
          bio: bioInput.value.trim(),
          title: data.profile.title || "Team member"
        };

        if (!saveData()) return false;

        renderPage("profile");
        showToast("Profile saved.", "success");
      });
    });
  }

  /* Dark mode switch. */
  const darkModeToggle = document.getElementById("darkMode");

  if (darkModeToggle) {
    darkModeToggle.addEventListener("change", function () {
      if (darkModeToggle.checked) {
        data.theme = "dark";
      } else {
        data.theme = "light";
      }

      saveData();
      applyTheme();
      showToast("Appearance updated.", "success");
    });
  }

  /* Notifications switch. */
  const notificationsToggle = document.getElementById("notificationsToggle");

  if (notificationsToggle) {
    notificationsToggle.addEventListener("change", function () {
      data.notifications = notificationsToggle.checked;
      saveData();
      showToast("Notification setting updated.", "success");
    });
  }

  /* Reset everything back to the example data. */
  const resetButton = document.getElementById("resetData");

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      const shouldReset = confirm("Reset all local demo data? This cannot be undone.");
      if (!shouldReset) return;

      runBusy(resetButton, "Resetting...", function () {
        data = createDefaultData();
        if (!saveData()) return false;

        applyTheme();
        renderPage("overview");
        showToast("Demo data reset.", "success");
      });
    });
  }

  /* Switch between the two sample messages. */
  document.querySelectorAll("[data-message]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll("[data-message]").forEach(function (otherButton) {
        otherButton.classList.remove("active");
      });

      button.classList.add("active");

      const thread = document.getElementById("messageThread");
      if (!thread) return;

      const isTips = button.getAttribute("data-message") === "tips";

      if (isTips) {
        thread.innerHTML = `
          <p class="eyebrow">Message</p>
          <h2>Helpful tips</h2>
          <p class="muted">
            Try adding a calendar event, sending a request, and updating your
            profile to explore the dashboard features.
          </p>
        `;
      } else {
        thread.innerHTML = `
          <p class="eyebrow">Message</p>
          <h2>Welcome to COVA</h2>
          <p class="muted">
            Your workspace is ready. Use the navigation to explore your calendar,
            updates, messages, and personal settings.
          </p>
        `;
      }
    });
  });

  /* "Request a resource" and "New request" open the request popup. */
  document.querySelectorAll("[data-action='new-request']").forEach(function (button) {
    button.addEventListener("click", function () {
      openRequestModal();
    });
  });

  /* The two request views. Reviewers only; the member view is forced in
     renderRequests even if one of these buttons is somehow activated. */
  document.querySelectorAll("[data-request-scope]").forEach(function (button) {
    button.addEventListener("click", function () {
      requestScope = button.getAttribute("data-request-scope");
      renderPage("requests");
    });
  });

  /* Status filter chips. */
  document.querySelectorAll("[data-request-status]").forEach(function (button) {
    button.addEventListener("click", function () {
      requestStatusFilter = button.getAttribute("data-request-status");
      renderPage("requests");
    });
  });

  /* Approve, reject and complete buttons. One tiny helper wires all three,
     because they differ only in the value they store. */
  function wireRequestDecision(attribute, nextStatus, busyLabel, successMessage) {
    document.querySelectorAll("[" + attribute + "]").forEach(function (button) {
      button.addEventListener("click", function () {
        const requestId = button.getAttribute(attribute);

        runBusy(button, busyLabel, function () {
          const request = findRequestById(requestId);

          if (!request) {
            showToast("That request could not be found.", "error");
            return false;
          }

          request.status = nextStatus;
          request.updatedAt = new Date().toISOString();

          if (!saveData()) return false;

          renderPage("requests");
          showToast(successMessage, "success");
        });
      });
    });
  }

  wireRequestDecision("data-approve-resource-request", "approved", "Approving...", "Request approved.");
  wireRequestDecision("data-reject-resource-request", "rejected", "Rejecting...", "Request rejected.");
  wireRequestDecision("data-complete-resource-request", "complete", "Completing...", "Request marked complete.");

  /* Invite form on the Users page. */
  const inviteForm = document.getElementById("inviteUserForm");

  if (inviteForm) {
    inviteForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameInput = document.getElementById("inviteName");
      const emailInput = document.getElementById("inviteEmail");
      const roleInput = document.getElementById("inviteRole");
      const submitButton = inviteForm.querySelector("button[type='submit']");

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (name.length < 2) {
        nameInput.setAttribute("aria-invalid", "true");
        nameInput.focus();
        showToast("Enter the person's name.", "error");
        return;
      }

      if (!emailPattern.test(email)) {
        emailInput.setAttribute("aria-invalid", "true");
        emailInput.focus();
        showToast("Enter a valid email address.", "error");
        return;
      }

      const duplicate = getTeam().some(function (member) {
        return (member.email || "").toLowerCase() === email;
      });

      if (duplicate) {
        emailInput.setAttribute("aria-invalid", "true");
        emailInput.focus();
        showToast("Someone with that email is already on the team.", "error");
        return;
      }

      runBusy(submitButton, "Inviting...", function () {
        inviteTeamMember(name, email, roleInput.value);

        if (!saveData()) return false;

        renderPage("users");
        showToast(name + " was added as " + roleLabel(roleInput.value) + ".", "success");
      });
    });
  }

  /* Role dropdowns in the team list. Changing your own role is allowed so the
     three roles can be tested; Settings can always restore admin. */
  document.querySelectorAll("[data-team-role]").forEach(function (select) {
    select.addEventListener("change", function () {
      const memberId = select.getAttribute("data-team-role");
      const newRole = select.value;
      const team = getTeam();

      let member = null;
      for (let i = 0; i < team.length; i++) {
        if (team[i].id === memberId) member = team[i];
      }

      if (!member) return;

      if (memberId === "you") {
        if (newRole === currentRole()) return;

        const confirmed = confirm(
          "Change your own role to " + roleLabel(newRole) + "? " +
          (newRole === "member"
            ? "You will lose the Users page and request review tools. You can restore Admin from Settings > Demo role."
            : "The visible tools will update immediately.")
        );

        if (!confirmed) {
          renderPage("users");
          return;
        }

        data.role = newRole;
      } else {
        member.role = newRole;
      }

      if (!saveData()) return;

      updateUserLabels();
      renderPage("users");
      showToast(member.name + " is now a " + roleLabel(newRole) + ".", "success");
    });
  });

  /* Remove a teammate. The signed-in row has no remove button. */
  document.querySelectorAll("[data-remove-user]").forEach(function (button) {
    button.addEventListener("click", function () {
      const memberId = button.getAttribute("data-remove-user");

      let memberName = "This user";
      getTeam().forEach(function (member) {
        if (member.id === memberId) memberName = member.name;
      });

      const confirmed = confirm("Remove " + memberName + " from this workspace?");
      if (!confirmed) return;

      runBusy(button, "Removing...", function () {
        removeTeamMember(memberId);

        if (!saveData()) return false;

        updateUserLabels();
        renderPage("users");
        showToast(memberName + " was removed.", "success");
      });
    });
  });

  /* The demo role switch in Settings. */
  const demoRole = document.getElementById("demoRole");

  if (demoRole) {
    demoRole.addEventListener("change", function () {
      data.role = demoRole.value;

      if (!saveData()) return;

      updateUserLabels();
      renderPage("settings");
      showToast("Demo role changed to " + roleLabel(demoRole.value) + ".", "success");
    });
  }

  /* Title buttons in the admin team list. Only an admin may change a title. */
  document.querySelectorAll("[data-save-title]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (!canManageUsers()) {
        showToast("Only an admin can change titles.", "error");
        return;
      }

      const memberId = button.getAttribute("data-save-title");
      const editor = button.closest(".title-edit");
      const input = editor ? editor.querySelector("input") : null;
      if (!input) return;

      const newTitle = input.value.trim() || "Team member";
      const team = getTeam();
      let member = null;

      for (let i = 0; i < team.length; i++) {
        if (team[i].id === memberId) member = team[i];
      }

      if (!member) return;

      if (memberId === "you") {
        data.profile.title = newTitle;
      } else {
        member.title = newTitle;
      }

      if (!saveData()) return;

      updateUserLabels();
      renderPage("users");
      showToast(member.name + "'s title is now " + newTitle + ".", "success");
    });
  });

  /* Help and support report form. A sent report is saved and shown again in
     the Your reports list with a Sent tag. */
  const helpReportForm = document.getElementById("helpReportForm");

  if (helpReportForm) {
    helpReportForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const categoryInput = document.getElementById("helpReportCategory");
      const textInput = document.getElementById("helpReportText");
      const submitButton = helpReportForm.querySelector("button[type='submit']");

      if (!textInput) return;

      const message = textInput.value.trim();

      if (message.length < 5) {
        textInput.setAttribute("aria-invalid", "true");
        textInput.focus();
        showToast("Write at least 5 characters so we can understand the report.", "error");
        return;
      }

      runBusy(submitButton, "Sending...", function () {
        if (!Array.isArray(data.feedback)) data.feedback = [];

        data.feedback.push({
          id: "report-" + Date.now(),
          category: categoryInput ? categoryInput.value : "Other",
          message: message,
          name: data.profile.name || "",
          email: data.profile.email || "",
          sentAt: new Date().toISOString()
        });

        if (!saveData()) return false;

        helpReportSent = true;
        renderPage("help");
        showToast("Report sent. Thank you for your feedback.", "success");
      });
    });
  }
}


