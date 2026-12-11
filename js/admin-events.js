
/* ========================================
   FESTFLOW - ADMIN EVENT MANAGEMENT
   ADD + EDIT + DELETE
======================================== */

(() => {
    const addButton = document.getElementById("add-event-btn");
    const modal = document.getElementById("event-modal");
    const closeButton = document.getElementById("close-event-modal");
    const cancelButton = document.getElementById("cancel-event-btn");
    const form = document.getElementById("add-event-form");
    const message = document.getElementById("event-form-message");
    const saveButton = document.getElementById("save-event-btn");
    const eventsTable = document.getElementById("admin-events-list");

    if (!addButton || !modal || !form || !eventsTable) {
        console.error("FestFlow: Admin event elements not found.");
        return;
    }

    const modalTitle = modal.querySelector(".modal-header h2");

    let editingEventId = null;

    console.log("FestFlow Admin Event Management Ready");

    // ========================================
    // HELPERS
    // ========================================

    function showMessage(text, color = "#dc2626") {
        message.textContent = text;
        message.style.color = color;
    }

    function resetForm() {
        form.reset();
        editingEventId = null;

        modalTitle.textContent = "Add New Event";
        saveButton.textContent = "Create Event";

        showMessage("");
    }

    function openModal() {
        resetForm();
        modal.classList.add("active");
    }

    function closeModal() {
        modal.classList.remove("active");
    }

    function toDateTimeLocal(value) {
        const date = new Date(value);

        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return localDate.toISOString().slice(0, 16);
    }

    async function verifyAdmin() {
        const {
            data: { user },
            error: authError
        } = await window.supabaseClient.auth.getUser();

        if (authError) throw authError;

        if (!user) {
            throw new Error("Please login again.");
        }

        const { data: profile, error } =
            await window.supabaseClient
                .from("profiles")
                .select("role")
                .eq("id", user.id)
                .single();

        if (error) throw error;

        if (profile.role !== "admin") {
            throw new Error("Only administrators can manage events.");
        }

        return user;
    }

    async function refreshDashboard() {
        if (typeof loadAdminEvents === "function") {
            await loadAdminEvents();
        }

        if (typeof loadAdminStats === "function") {
            await loadAdminStats();
        }
    }

    // ========================================
    // OPEN / CLOSE MODAL
    // ========================================

    addButton.addEventListener("click", openModal);

    closeButton.addEventListener("click", closeModal);
    cancelButton.addEventListener("click", closeModal);

    modal.addEventListener("click", (event) => {
        if (event.target === modal) {
            closeModal();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (
            event.key === "Escape" &&
            modal.classList.contains("active")
        ) {
            closeModal();
        }
    });

    // ========================================
    // EDIT EVENT
    // ========================================

    async function editEvent(eventId) {
        try {
            const { data, error } = await window.supabaseClient
                .from("events")
                .select("*")
                .eq("id", eventId)
                .single();

            if (error) throw error;

            if (!data) {
                throw new Error("Event not found.");
            }

            editingEventId = eventId;

            document.getElementById("event-title").value =
                data.title || "";

            document.getElementById("event-category").value =
                data.category || "";

            document.getElementById("event-date").value =
                toDateTimeLocal(data.event_date);

            document.getElementById("event-location").value =
                data.location || "";

            document.getElementById("event-description").value =
                data.description || "";

            document.getElementById("event-image").value =
                data.image_url || "";

            modalTitle.textContent = "Edit Event";
            saveButton.textContent = "Update Event";

            showMessage("");

            modal.classList.add("active");

        } catch (error) {
            console.error("Edit event error:", error);
            alert(error.message || "Unable to open event.");
        }
    }

    // ========================================
    // DELETE EVENT
    // ========================================

    async function deleteEvent(eventId) {
        const confirmed = confirm(
            "Are you sure you want to delete this event?\n\n" +
            "This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            await verifyAdmin();

            const { error } = await window.supabaseClient
                .from("events")
                .delete()
                .eq("id", eventId);

            if (error) throw error;

            alert("Event deleted successfully!");

            await refreshDashboard();

        } catch (error) {
            console.error("Delete event error:", error);
            alert(error.message || "Unable to delete event.");
        }
    }

    // ========================================
    // EVENT TABLE ACTIONS
    // ========================================

    eventsTable.addEventListener("click", (event) => {
        const button = event.target.closest("[data-action]");

        if (!button) return;

        const eventId = button.dataset.id;
        const action = button.dataset.action;

        if (!eventId) return;

        if (action === "edit") {
            editEvent(eventId);
        }

        if (action === "delete") {
            deleteEvent(eventId);
        }
    });

    // ========================================
    // ADD / UPDATE EVENT
    // ========================================

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        saveButton.disabled = true;
        saveButton.textContent = editingEventId
            ? "Updating..."
            : "Creating...";

        showMessage("");

        try {
            await verifyAdmin();

            const title =
                document.getElementById("event-title").value.trim();

            const category =
                document.getElementById("event-category").value;

            const dateValue =
                document.getElementById("event-date").value;

            const location =
                document.getElementById("event-location").value.trim();

            const description =
                document.getElementById("event-description").value.trim();

            const imageUrl =
                document.getElementById("event-image").value.trim();

            if (
                !title ||
                !category ||
                !dateValue ||
                !location ||
                !description
            ) {
                throw new Error("Please complete all required fields.");
            }

            const eventDate = new Date(dateValue);

            if (Number.isNaN(eventDate.getTime())) {
                throw new Error("Please enter a valid event date.");
            }

            const eventData = {
                title,
                category,
                event_date: eventDate.toISOString(),
                location,
                description,
                image_url: imageUrl || null
            };

            let result;

            if (editingEventId) {
                // UPDATE EXISTING EVENT
                result = await window.supabaseClient
                    .from("events")
                    .update(eventData)
                    .eq("id", editingEventId);

            } else {
                // CREATE NEW EVENT
                result = await window.supabaseClient
                    .from("events")
                    .insert(eventData);
            }

            if (result.error) throw result.error;

            const successMessage = editingEventId
                ? "Event updated successfully!"
                : "Event created successfully!";

            closeModal();

            alert(successMessage);

            resetForm();

            await refreshDashboard();

        } catch (error) {
            console.error("FestFlow Event Management Error:", error);

            showMessage(
                error.message || "Unable to save event."
            );

        } finally {
            saveButton.disabled = false;

            saveButton.textContent = editingEventId
                ? "Update Event"
                : "Create Event";
        }
    });

})();
