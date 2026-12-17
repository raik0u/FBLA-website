/* page-calendar.js — the Calendar page and the add/edit event popup.

   The month grid, colored event chips and the popup that saves or deletes an
   event all live here. */

/* ---------- Calendar ---------- */

function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  /* new Date(year, month, 1) is the first day of this month.
     first.getDay() gives its weekday (0 = Sunday).
     Subtracting that many days moves the grid back to Sunday. */
  const firstDayOfMonth = new Date(year, month, 1);
  const gridStart = new Date(year, month, 1 - firstDayOfMonth.getDay());

  const monthName = calendarDate.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });

  /* Build the seven weekday labels. */
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let weekdayHtml = "";

  for (let i = 0; i < weekdayNames.length; i++) {
    /* Each day button's label already names its weekday, so the column
       headers are only a visual aid here. */
    weekdayHtml += `<div class="calendar-weekday" aria-hidden="true">${weekdayNames[i]}</div>`;
  }

  /* Build 42 day buttons (six full weeks).
     The grid starts on a Sunday and always has the same size, so the
     page does not jump around when you move between months. */
  let daysHtml = "";

  for (let i = 0; i < 42; i++) {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + i);

    const iso = dateToISO(day);
    const isOutsideMonth = day.getMonth() !== month;
    const isToday = iso === todayISO();
    const todaysEvents = getEventsForDate(iso);

    let dayClasses = "calendar-day";
    if (isOutsideMonth) dayClasses += " outside";
    if (isToday) dayClasses += " today";

    /* Show at most two event chips inside the day, then a "+N more" note.
       The day and its events are separate buttons, so every event can be
       reached with Tab and read by a screen reader. */
    let chipsHtml = "";

    for (let j = 0; j < todaysEvents.length && j < 2; j++) {
      const event = todaysEvents[j];
      const colorKey = eventColorKey(event);
      const chipLabel = "Edit " + event.title + (event.time ? " at " + event.time : "") + ", " + EVENT_COLORS[colorKey].label;

      chipsHtml += `
        <button class="event-chip is-color-${colorKey}" type="button"
                data-edit-event="${escapeHtml(event.id)}"
                aria-label="${escapeHtml(chipLabel)}">
          <span aria-hidden="true">${escapeHtml(event.time || "")} ${escapeHtml(event.title)}</span>
        </button>
      `;
    }

    if (todaysEvents.length > 2) {
      chipsHtml += `<small aria-hidden="true">+${todaysEvents.length - 2} more</small>`;
    }

    /* One sentence that says the full date, how busy the day is, and what
       activating the day button does. */
    let dayLabel = (isToday ? "Today, " : "") + formatLongDate(iso) + ".";
    if (todaysEvents.length === 0) {
      dayLabel += " No events.";
    } else if (todaysEvents.length === 1) {
      dayLabel += " 1 event.";
    } else {
      dayLabel += " " + todaysEvents.length + " events.";
    }
    dayLabel += " Add an event.";

    daysHtml += `
      <div class="${dayClasses}">
        <button class="calendar-day-add" type="button" data-calendar-date="${iso}"
                aria-label="${escapeHtml(dayLabel)}">
          <span class="day-number" aria-hidden="true">${day.getDate()}</span>
        </button>
        <div class="day-events">${chipsHtml}</div>
      </div>
    `;
  }

  const addEventButton = `<button class="button" data-action="add-event">Add event</button>`;

  const calendarCard = contentCard(`
    <div class="calendar-top">
      <div class="toolbar">
        <button class="button button--secondary" type="button" data-calendar="prev"
                aria-label="Previous month">Previous</button>
        <button class="button button--secondary" type="button" data-calendar="today">Today</button>
        <button class="button button--secondary" type="button" data-calendar="next"
                aria-label="Next month">Next</button>
      </div>
      <h2 class="calendar-month" id="calendarMonthHeading" tabindex="-1">${monthName}</h2>
    </div>
    <div class="calendar-grid" role="group" aria-label="Calendar for ${monthName}">
      ${weekdayHtml}
      ${daysHtml}
    </div>
    <p class="muted small" style="margin:12px 0 0">
      Select a day to add an event. Select an event chip to edit it. Past events
      are removed ${EVENT_KEEP_HOURS} hours after they end.
    </p>
  `);

  const allEventsCard = contentCard(`
    <h2>All upcoming events</h2>
    ${eventList(30)}
  `);

  return pageHeading(
    "Calendar",
    "Create events and keep track of important dates.",
    addEventButton
  ) + todayEventsBanner() + calendarCard + allEventsCard;
}


/* ---------- Add and edit event popup ---------- */

/* Open the <dialog> for a new event, or for an existing one.
   - date: which day the form should start on
   - eventId: the event to edit, or null for a new event */
function openEventModal(date, eventId) {
  if (date === undefined || date === null) {
    date = todayISO();
  }

  const eventToEdit = eventId ? findEventById(eventId) : null;

  const modalEyebrow = document.getElementById("modalEyebrow");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalSave = document.getElementById("modalSave");
  const dialog = document.getElementById("appModal");

  /* If the dashboard page is incomplete, stop quietly instead of
     throwing errors all over the console. */
  if (!modalEyebrow || !modalTitle || !modalBody || !modalSave || !dialog) {
    return;
  }

  const isEditing = eventToEdit !== null;

  modalEyebrow.textContent = isEditing ? "EDIT EVENT" : "CALENDAR";
  modalTitle.textContent = isEditing ? "Edit event" : "Add calendar event";

  /* The Save button is reused by other popups (such as joining a work group),
     so its label is set again every time this one opens. */
  modalSave.textContent = isEditing ? "Save changes" : "Save event";

  const titleValue = isEditing ? eventToEdit.title : "";
  const dateValue = isEditing ? eventToEdit.date : date;
  const timeValue = isEditing ? eventToEdit.time : "09:00";
  const notesValue = isEditing ? eventToEdit.notes : "";
  const colorValue = isEditing ? eventColorKey(eventToEdit) : "blue";

  /* One round choice per event color, so the color is picked by name. */
  let colorOptionsHtml = "";

  for (const key in EVENT_COLORS) {
    const checked = key === colorValue ? " checked" : "";
    colorOptionsHtml += `
      <label class="color-option is-color-${key}">
        <input type="radio" name="eventColor" value="${key}"${checked}>
        <span class="color-swatch" aria-hidden="true"></span>
        <span>${EVENT_COLORS[key].label}</span>
      </label>
    `;
  }

  /* Only admins and group admins can choose who sees an event. Everyone else
     adds events for the whole workspace. */
  const canTarget = canChooseEventAudience();
  let audienceHtml = "";

  if (canTarget) {
    const audienceValue = isEditing && eventToEdit.audience === "selected" ? "selected" : "everyone";
    const selectedEmails = isEditing && Array.isArray(eventToEdit.visibleTo)
      ? eventToEdit.visibleTo.map(function (email) { return String(email).trim().toLowerCase(); })
      : [];
    const people = getAudiencePeople();
    let peopleHtml = "";

    for (let i = 0; i < people.length; i++) {
      const person = people[i];
      const checked = selectedEmails.indexOf(person.email) !== -1 ? " checked" : "";

      peopleHtml += `
        <label class="check-row">
          <input type="checkbox" name="eventPerson" value="${escapeHtml(person.email)}"${checked}>
          <span>
            <strong>${escapeHtml(person.name)}</strong>
            <small class="muted">${escapeHtml(person.email)}</small>
          </span>
        </label>
      `;
    }

    if (people.length === 0) {
      peopleHtml = `<p class="muted small" style="margin:0">No other people are in the workspace yet. Add people on the Users page or Co-workers page first.</p>`;
    }

    audienceHtml = `
      <div class="field">
        <label for="eventAudience">Who can see this event?</label>
        <select class="select" id="eventAudience">
          <option value="everyone"${audienceValue === "everyone" ? " selected" : ""}>Everybody in the workspace</option>
          <option value="selected"${audienceValue === "selected" ? " selected" : ""}>Specific people</option>
        </select>
      </div>
      <div class="field" id="eventPeopleField"${audienceValue === "selected" ? "" : " hidden"}>
        <label>Choose people</label>
        <div class="check-list" id="eventPeopleList">${peopleHtml}</div>
      </div>
    `;
  }

  let deleteButtonHtml = "";
  if (isEditing) {
    deleteButtonHtml = `
      <button type="button" class="button button--danger" id="deleteEvent">
        Delete event
      </button>
    `;
  }

  modalBody.innerHTML = `
    <div class="field">
      <label for="eventTitle">Event title</label>
      <input class="input" id="eventTitle" required aria-required="true"
             value="${escapeHtml(titleValue)}" placeholder="e.g. Project meeting">
    </div>
    <div class="field">
      <label for="eventDate">Date</label>
      <input class="input" id="eventDate" type="date" required aria-required="true"
             value="${escapeHtml(dateValue)}">
    </div>
    <div class="field">
      <label for="eventTime">Time</label>
      <input class="input" id="eventTime" type="time"
             value="${escapeHtml(timeValue)}">
    </div>
    <div class="field">
      <label>Event color and purpose</label>
      <div class="color-options" role="radiogroup" aria-label="Event color and purpose">
        ${colorOptionsHtml}
      </div>
    </div>
    <div class="field">
      <label for="eventNotes">Notes</label>
      <textarea class="textarea" id="eventNotes"
                placeholder="Optional details">${escapeHtml(notesValue)}</textarea>
    </div>
    ${audienceHtml}
    ${deleteButtonHtml}
  `;

  dialog.showModal();

  /* Show or hide the people list when the audience choice changes. */
  const audienceSelect = document.getElementById("eventAudience");
  const peopleField = document.getElementById("eventPeopleField");

  if (audienceSelect && peopleField) {
    audienceSelect.addEventListener("change", function () {
      peopleField.hidden = audienceSelect.value !== "selected";
    });
  }

  /* The Save button already exists in the HTML, so it is reused each time
     the dialog opens. Assigning .onclick replaces the previous handler
     rather than stacking up another copy of it. */
  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();

    const titleInput = document.getElementById("eventTitle");
    const dateInput = document.getElementById("eventDate");
    const timeInput = document.getElementById("eventTime");
    const notesInput = document.getElementById("eventNotes");

    const title = titleInput.value.trim();
    const chosenDate = dateInput.value;
    const time = timeInput.value;
    const notes = notesInput.value.trim();
    const colorInput = document.querySelector("input[name='eventColor']:checked");
    const color = colorInput && EVENT_COLORS[colorInput.value] ? colorInput.value : "blue";

    /* Point at whichever field is wrong and move focus there, so the message
       is not the only clue. aria-invalid is read out with the field. */
    if (!title) {
      titleInput.setAttribute("aria-invalid", "true");
      titleInput.focus();
      showToast("Please enter an event title.", "error");
      return;
    }

    if (!chosenDate) {
      dateInput.setAttribute("aria-invalid", "true");
      dateInput.focus();
      showToast("Please choose a date for the event.", "error");
      return;
    }

    /* Work out who can see the event. Non-admins keep the existing audience
       when editing, and new events from them are for everybody. */
    let audience = "everyone";
    let visibleTo = [];

    if (canTarget) {
      const audienceChoice = document.getElementById("eventAudience");
      audience = audienceChoice ? audienceChoice.value : "everyone";

      if (audience === "selected") {
        const checkedBoxes = document.querySelectorAll("input[name='eventPerson']:checked");

        for (let i = 0; i < checkedBoxes.length; i++) {
          visibleTo.push(checkedBoxes[i].value);
        }

        if (visibleTo.length === 0) {
          showToast("Choose at least one person, or pick Everybody in the workspace.", "error");
          const firstBox = document.querySelector("input[name='eventPerson']");
          if (firstBox) firstBox.focus();
          return;
        }
      }
    } else if (isEditing) {
      audience = eventToEdit.audience === "selected" ? "selected" : "everyone";
      visibleTo = Array.isArray(eventToEdit.visibleTo) ? eventToEdit.visibleTo.slice() : [];
    }

    const nextEvent = {
      id: isEditing ? eventToEdit.id : createEventId(),
      title: title,
      date: chosenDate,
      time: time,
      notes: notes,
      color: color,
      audience: audience,
      visibleTo: visibleTo,
      createdBy: isEditing && eventToEdit.createdBy ? eventToEdit.createdBy : signedInEmail()
    };

    runBusy(modalSave, "Saving...", function () {
      if (isEditing) {
        for (let i = 0; i < data.events.length; i++) {
          if (data.events[i].id === eventToEdit.id) {
            data.events[i] = nextEvent;
          }
        }
      } else {
        data.events.push(nextEvent);
      }

      if (!saveData()) return false;

      dialog.close();

      /* Jump the calendar to the month the event belongs to and refresh the
         page the person was on. Without this, an event added on a greyed-out
         "next month" day would be saved where it could not be seen. */
      showMonthOf(nextEvent.date);
      renderPage(currentPage);
      showToast(isEditing ? "Event updated." : "Event added.", "success");
    });
  };

  const deleteButton = document.getElementById("deleteEvent");

  if (deleteButton) {
    deleteButton.onclick = function () {
      runBusy(deleteButton, "Deleting...", function () {
        removeEventById(eventToEdit.id);
        if (!saveData()) return false;

        dialog.close();
        renderPage(currentPage);
        showToast("Event deleted.", "success");
      });
    };
  }
}


