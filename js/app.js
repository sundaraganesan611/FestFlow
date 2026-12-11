
// ========================================
// FESTFLOW - SUPABASE EVENT MANAGEMENT
// ========================================

let events = [];

const categoryColors = {
    Cultural: "#F43F5E",
    Workshops: "#10B981",
    Sports: "#F59E0B"
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatDate(value) {
    return new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function mapEvent(row) {
    return {
        id: row.id,
        title: row.title,
        category: row.category,
        date: formatDate(row.event_date),
        venue: row.location,
        description: row.description,
        color: categoryColors[row.category] || "#2563EB"
    };
}

// ========================================
// FETCH EVENTS
// ========================================

async function loadEvents() {
    const eventContainer = document.getElementById("featured-events");

    if (eventContainer) {
        eventContainer.innerHTML = "<p>Loading events...</p>";
    }

    try {
        const { data, error } = await window.supabaseClient
            .from("events")
            .select("*")
            .order("event_date", { ascending: true });

        if (error) throw error;

        events = (data || []).map(mapEvent);
        displayEvents();

    } catch (error) {
        console.error("Event loading error:", error);

        if (eventContainer) {
            eventContainer.innerHTML =
                "<p>Unable to load events. Please try again.</p>";
        }
    }
}

// ========================================
// DISPLAY EVENTS
// ========================================

function displayEvents() {
    const eventContainer = document.getElementById("featured-events");

    if (!eventContainer) return;

    if (events.length === 0) {
        eventContainer.innerHTML = "<p>No events available right now.</p>";
        return;
    }

    eventContainer.innerHTML = events.map((event, index) => `
        <div class="event-card">
            <span class="event-category"
                style="background:${event.color}18;color:${event.color}">
                ${escapeHTML(event.category)}
            </span>

            <h3>${escapeHTML(event.title)}</h3>
            <p>${escapeHTML(event.description)}</p>
            <p>📅 ${escapeHTML(event.date)}</p>
            <p>📍 ${escapeHTML(event.venue)}</p>

            <button class="event-btn" onclick="openEvent(${index})">
                View Details →
            </button>
        </div>
    `).join("");
}

function openEvent(index) {
    const selectedEvent = events[index];

    if (!selectedEvent) return;

    localStorage.setItem("selectedEvent", JSON.stringify(selectedEvent));
    window.location.href = "event-details.html";
}

// ========================================
// EVENT DETAILS PAGE
// ========================================

const selectedEvent = JSON.parse(
    localStorage.getItem("selectedEvent")
);

if (document.getElementById("event-venue")) {
    if (selectedEvent) {
        document.getElementById("event-title").textContent = selectedEvent.title;
        document.getElementById("event-category").textContent = selectedEvent.category;
        document.getElementById("event-description").textContent = selectedEvent.description;
        document.getElementById("event-date").textContent = selectedEvent.date;
        document.getElementById("event-venue").textContent = selectedEvent.venue;
        document.getElementById("event-category").style.color = selectedEvent.color;
    } else {
        document.getElementById("event-title").textContent = "No Event Selected";
    }
}

// ========================================
// EVENT REGISTRATION
// ========================================

const registerButton = document.getElementById("register-button");
const registrationMessage = document.getElementById("registration-message");

async function checkRegistrationStatus() {
    if (!registerButton || !selectedEvent) return;

    const { data: { user }, error: authError } =
        await window.supabaseClient.auth.getUser();

    if (authError || !user) return;

    const { data, error } = await window.supabaseClient
        .from("registration")
        .select("id")
        .eq("student_id", user.id)
        .eq("event_id", selectedEvent.id)
        .maybeSingle();

    if (error) {
        console.error("Registration check failed:", error);
        return;
    }

    if (data) {
        registerButton.textContent = "Registered ✓";
        registerButton.disabled = true;
    }
}

if (registerButton) {
    registerButton.addEventListener("click", async function () {
        if (!selectedEvent) {
            alert("Please select an event first!");
            return;
        }

        registerButton.disabled = true;
        registerButton.textContent = "Processing...";

        if (registrationMessage) registrationMessage.textContent = "";

        try {
            const { data: { user }, error: authError } =
                await window.supabaseClient.auth.getUser();

            if (authError || !user) {
                alert("Please login before registering!");
                window.location.href = "login.html";
                return;
            }

            const { error } = await window.supabaseClient
                .from("registration")
                .insert({
                    student_id: user.id,
                    event_id: selectedEvent.id
                });

            if (error) throw error;

            registerButton.textContent = "Registered ✓";

            if (registrationMessage) {
                registrationMessage.textContent =
                    "Registration successful! 🎉";
            }

        } catch (error) {
            console.error("Registration error:", error);

            if (registrationMessage) {
                registrationMessage.textContent =
                    error.code === "23505"
                        ? "You have already registered for this event!"
                        : error.message;
            }

            registerButton.disabled = false;
            registerButton.textContent = "Register for Event →";
        }
    });

    checkRegistrationStatus();
}

// ========================================
// MY REGISTRATIONS
// ========================================

const registrationList = document.getElementById("registration-list");

async function displayRegistrations() {
    if (!registrationList) return;

    registrationList.innerHTML = "<p>Loading your registrations...</p>";

    try {
        const { data: { user }, error: authError } =
            await window.supabaseClient.auth.getUser();

        if (authError || !user) {
            window.location.href = "login.html";
            return;
        }

        const { data, error } = await window.supabaseClient
            .from("registration")
            .select(`
                id,
                registered_at,
                events (
                    id,
                    title,
                    description,
                    category,
                    event_date,
                    location
                )
            `)
            .eq("student_id", user.id)
            .order("registered_at", { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {
            registrationList.innerHTML = `
                <div class="empty-state">
                    <div style="font-size:45px;">📅</div>
                    <h3>No registrations yet</h3>
                    <p>Explore events and register for your favourites!</p>
                    <br>
                    <a href="events.html" class="hero-btn">Explore Events →</a>
                </div>
            `;
            return;
        }

        registrationList.innerHTML = data.map(registration => {
            const event = Array.isArray(registration.events)
                ? registration.events[0]
                : registration.events;

            if (!event) return "";

            const mappedEvent = mapEvent(event);

            return `
                <div class="event-card">
                    <span class="event-category"
                        style="background:${mappedEvent.color}18;color:${mappedEvent.color}">
                        ${escapeHTML(mappedEvent.category)}
                    </span>

                    <h3>${escapeHTML(mappedEvent.title)}</h3>
                    <p>${escapeHTML(mappedEvent.description)}</p>
                    <p>📅 ${escapeHTML(mappedEvent.date)}</p>
                    <p>📍 ${escapeHTML(mappedEvent.venue)}</p>

                    <button class="cancel-btn"
                        onclick="cancelRegistration('${escapeHTML(registration.id)}')">
                        Cancel Registration
                    </button>
                </div>
            `;
        }).join("");

    } catch (error) {
        console.error("Registration loading error:", error);
        registrationList.innerHTML =
            "<p>Unable to load registrations. Please refresh the page.</p>";
    }
}

// ========================================
// CANCEL REGISTRATION
// ========================================

async function cancelRegistration(registrationId) {
    const confirmed = confirm(
        "Are you sure you want to cancel this registration?"
    );

    if (!confirmed) return;

    try {
        const { data: { user }, error: authError } =
            await window.supabaseClient.auth.getUser();

        if (authError || !user) {
            window.location.href = "login.html";
            return;
        }

        const { error } = await window.supabaseClient
            .from("registration")
            .delete()
            .eq("id", registrationId)
            .eq("student_id", user.id);

        if (error) throw error;

        alert("Registration cancelled successfully!");
        await displayRegistrations();

    } catch (error) {
        console.error("Cancellation error:", error);
        alert("Unable to cancel registration. Please try again.");
    }
}

// ========================================
// DYNAMIC HEADER AUTHENTICATION
// ========================================

async function updateHeaderAuth() {
    const headerActions = document.querySelector(".header-actions");

    if (!headerActions) return;

    try {
        const { data: { user }, error } =
            await window.supabaseClient.auth.getUser();

        if (error) throw error;

        if (user) {
            const { data: profile } = await window.supabaseClient
                .from("profiles")
                .select("full_name")
                .eq("id", user.id)
                .maybeSingle();

            const displayName = profile?.full_name || user.email;

            headerActions.innerHTML = `
                <span class="welcome-user">
                    Hi, ${escapeHTML(displayName)}
                </span>
                <button class="logout-btn" onclick="logoutUser()">Logout</button>
            `;
        } else {
            headerActions.innerHTML = `
                <a href="login.html" class="login-btn">Login</a>
                <a href="register.html" class="signup-btn">Get Started</a>
            `;
        }

    } catch (error) {
        console.error("Header authentication error:", error);
    }
}

// ========================================
// LOGOUT
// ========================================

async function logoutUser() {
    const confirmed = confirm("Are you sure you want to logout?");
    if (!confirmed) return;

    const { error } = await window.supabaseClient.auth.signOut();

    if (error) {
        alert("Logout failed. Please try again.");
        console.error(error);
        return;
    }

    window.location.href = "index.html";
}

// ========================================
// ADMIN DASHBOARD AUTHENTICATION
// ========================================

async function loadAdminDashboard() {
    if (!document.getElementById("admin-events-list")) return;

    try {
        const { data: { user }, error: authError } =
            await window.supabaseClient.auth.getUser();

        if (authError || !user) {
            window.location.href = "login.html";
            return;
        }

        const { data: profile, error: profileError } =
            await window.supabaseClient
                .from("profiles")
                .select("full_name, role")
                .eq("id", user.id)
                .single();

        if (profileError || profile.role !== "admin") {
            alert("Access denied. Admins only!");
            window.location.href = "index.html";
            return;
        }

        document.getElementById("admin-name").textContent =
            profile.full_name || "Admin";

        await Promise.all([
            loadAdminStats(),
            loadAdminEvents(),
            loadAdminRegistrations(),
            loadAdminStudents(),
            loadAdminAnalytics()
        ]);

    } catch (error) {
        console.error("Admin dashboard error:", error);
        alert("Unable to load admin dashboard.");
    }
}

// ========================================
// DASHBOARD STATISTICS
// ========================================

async function loadAdminStats() {
    const [eventResult, registrationResult, studentResult] =
        await Promise.all([
            window.supabaseClient
                .from("events")
                .select("id", { count: "exact", head: true }),

            window.supabaseClient
                .from("registration")
                .select("id", { count: "exact", head: true }),

            window.supabaseClient
                .from("profiles")
                .select("id", { count: "exact", head: true })
                .eq("role", "student")
        ]);

    if (eventResult.error) throw eventResult.error;
    if (registrationResult.error) throw registrationResult.error;
    if (studentResult.error) throw studentResult.error;

    document.getElementById("total-events").textContent =
        eventResult.count ?? 0;

    document.getElementById("total-registrations").textContent =
        registrationResult.count ?? 0;

    document.getElementById("total-students").textContent =
        studentResult.count ?? 0;
}

// ========================================
// ADMIN EVENT MANAGEMENT
// SEARCH + FILTER + SORT + PAGINATION
// ========================================

let adminEventsData = [];
let adminCurrentPage = 1;
const ADMIN_EVENTS_PER_PAGE = 5;

async function loadAdminEvents() {
    const container = document.getElementById("admin-events-list");
    if (!container) return;

    container.innerHTML = "<tr><td colspan='5'>Loading events...</td></tr>";

    const { data, error } = await window.supabaseClient
        .from("events")
        .select("*")
        .order("event_date", { ascending: true });

    if (error) {
        console.error("Admin events loading error:", error);
        container.innerHTML =
            "<tr><td colspan='5'>Unable to load events.</td></tr>";

        const pagination =
            document.getElementById("admin-events-pagination");

        if (pagination) pagination.innerHTML = "";
        return;
    }

    adminEventsData = data || [];
    adminCurrentPage = 1;

    setupAdminEventFilters();
    renderAdminEventsTable();
}

function renderAdminEventsTable() {
    const container = document.getElementById("admin-events-list");
    const pagination = document.getElementById("admin-events-pagination");

    if (!container) return;

    const searchTerm =
        document.getElementById("event-search")?.value.trim().toLowerCase() || "";

    const selectedCategory =
        document.getElementById("event-category-filter")?.value || "all";

    const selectedSort =
        document.getElementById("event-sort")?.value || "date-asc";

    let filteredEvents = adminEventsData.filter(event => {
        const title = String(event.title || "").toLowerCase();
        const location = String(event.location || "").toLowerCase();

        return (
            (title.includes(searchTerm) || location.includes(searchTerm)) &&
            (selectedCategory === "all" ||
                event.category === selectedCategory)
        );
    });

    filteredEvents.sort((a, b) => {
        switch (selectedSort) {
            case "date-desc":
                return new Date(b.event_date) - new Date(a.event_date);
            case "title-asc":
                return (a.title || "").localeCompare(b.title || "");
            case "title-desc":
                return (b.title || "").localeCompare(a.title || "");
            default:
                return new Date(a.event_date) - new Date(b.event_date);
        }
    });

    if (filteredEvents.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="5" style="text-align:center;padding:25px;">
                    No matching events found.
                </td>
            </tr>
        `;

        if (pagination) pagination.innerHTML = "";
        return;
    }

    const totalEvents = filteredEvents.length;
    const totalPages = Math.ceil(totalEvents / ADMIN_EVENTS_PER_PAGE);

    adminCurrentPage = Math.max(1, Math.min(adminCurrentPage, totalPages));

    const startIndex = (adminCurrentPage - 1) * ADMIN_EVENTS_PER_PAGE;
    const endIndex = Math.min(startIndex + ADMIN_EVENTS_PER_PAGE, totalEvents);

    const currentEvents = filteredEvents.slice(startIndex, endIndex);

    container.innerHTML = currentEvents.map(event => `
        <tr>
            <td>${escapeHTML(event.title)}</td>
            <td>${escapeHTML(event.category)}</td>
            <td>${escapeHTML(formatDate(event.event_date))}</td>
            <td>${escapeHTML(event.location)}</td>
            <td>
                <div class="event-action-buttons">
                    <button type="button" class="event-edit-btn"
                        data-action="edit" data-id="${escapeHTML(event.id)}">
                        Edit
                    </button>
                    <button type="button" class="event-delete-btn"
                        data-action="delete" data-id="${escapeHTML(event.id)}">
                        Delete
                    </button>
                </div>
            </td>
        </tr>
    `).join("");

    if (pagination) {
        pagination.innerHTML = `
            <div class="pagination-info">
                Showing ${startIndex + 1}–${endIndex} of ${totalEvents} events
            </div>
            <div class="pagination-controls">
                <button type="button" class="pagination-btn"
                    data-page="${adminCurrentPage - 1}"
                    ${adminCurrentPage === 1 ? "disabled" : ""}>
                    Previous
                </button>

                <span class="pagination-current">
                    Page ${adminCurrentPage} of ${totalPages}
                </span>

                <button type="button" class="pagination-btn"
                    data-page="${adminCurrentPage + 1}"
                    ${adminCurrentPage === totalPages ? "disabled" : ""}>
                    Next
                </button>
            </div>
        `;
    }
}

function setupAdminEventFilters() {
    const search = document.getElementById("event-search");
    const category = document.getElementById("event-category-filter");
    const sort = document.getElementById("event-sort");
    const pagination = document.getElementById("admin-events-pagination");

    if (search && search.dataset.initialized !== "true") {
        search.addEventListener("input", () => {
            adminCurrentPage = 1;
            renderAdminEventsTable();
        });
        search.dataset.initialized = "true";
    }

    if (category && category.dataset.initialized !== "true") {
        category.addEventListener("change", () => {
            adminCurrentPage = 1;
            renderAdminEventsTable();
        });
        category.dataset.initialized = "true";
    }

    if (sort && sort.dataset.initialized !== "true") {
        sort.addEventListener("change", () => {
            adminCurrentPage = 1;
            renderAdminEventsTable();
        });
        sort.dataset.initialized = "true";
    }

    if (pagination && pagination.dataset.initialized !== "true") {
        pagination.addEventListener("click", event => {
            const button = event.target.closest("[data-page]");
            if (!button || button.disabled) return;

            const nextPage = Number(button.dataset.page);
            if (!Number.isInteger(nextPage)) return;

            adminCurrentPage = nextPage;
            renderAdminEventsTable();
        });

        pagination.dataset.initialized = "true";
    }
}


// ========================================
// REGISTRATION MANAGEMENT
// ========================================

let adminRegistrationsData = [];
let registrationCurrentPage = 1;

const REGISTRATIONS_PER_PAGE = 10;

async function loadAdminRegistrations() {
    const container =
        document.getElementById("admin-registrations-list");

    if (!container) return;

    container.innerHTML =
        '<tr><td colspan="7">Loading registrations...</td></tr>';

    try {
        let allRows = [];
        let from = 0;
        const batchSize = 1000;

        while (true) {
            const { data, error } = await window.supabaseClient
                .from("registration_details")
                .select("*")
                .order("registered_at", { ascending: false })
                .range(from, from + batchSize - 1);

            if (error) throw error;

            allRows = allRows.concat(data || []);

            if (!data || data.length < batchSize) break;

            from += batchSize;
        }

        adminRegistrationsData = allRows;
        registrationCurrentPage = 1;

        setupRegistrationFilters();
        populateRegistrationDepartmentFilter();
        renderAdminRegistrations();

    } catch (error) {
        console.error("Registration loading error:", error);

        container.innerHTML =
            '<tr><td colspan="7">Unable to load registrations.</td></tr>';
    }
}

// ========================================
// DEPARTMENT FILTER
// ========================================

function populateRegistrationDepartmentFilter() {
    const filter =
        document.getElementById("registration-department-filter");

    if (!filter) return;

    const currentValue = filter.value || "all";

    const departments = [
        ...new Set(
            adminRegistrationsData
                .map(item => item.department?.trim())
                .filter(Boolean)
        )
    ].sort();

    filter.innerHTML = `
        <option value="all">All Departments</option>
        ${departments.map(department => `
            <option value="${escapeHTML(department)}">
                ${escapeHTML(department)}
            </option>
        `).join("")}
    `;

    if (departments.includes(currentValue)) {
        filter.value = currentValue;
    }
}

// ========================================
// RENDER REGISTRATIONS
// ========================================

function renderAdminRegistrations() {
    const container =
        document.getElementById("admin-registrations-list");

    const pagination =
        document.getElementById("registration-pagination");

    if (!container) return;

    const searchTerm =
        document.getElementById("registration-search")
            ?.value.trim().toLowerCase() || "";

    const department =
        document.getElementById("registration-department-filter")
            ?.value || "all";

    const year =
        document.getElementById("registration-year-filter")
            ?.value || "all";

    const sort =
        document.getElementById("registration-sort")
            ?.value || "newest";

    let filtered = adminRegistrationsData.filter(item => {
        const searchable = [
            item.student_name,
            item.student_email,
            item.event_name
        ].join(" ").toLowerCase();

        return (
            searchable.includes(searchTerm) &&
            (department === "all" || item.department === department) &&
            (year === "all" || String(item.student_year) === year)
        );
    });

    filtered.sort((a, b) => {
        const difference =
            new Date(a.registered_at) - new Date(b.registered_at);

        return sort === "oldest" ? difference : -difference;
    });

    const resultsInfo =
        document.getElementById("registration-results-info");

    if (resultsInfo) {
        resultsInfo.textContent =
            `Showing ${filtered.length} of ${adminRegistrationsData.length} registrations`;
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;padding:25px;">
                    No matching registrations found.
                </td>
            </tr>
        `;

        if (pagination) pagination.innerHTML = "";
        return;
    }

    const totalPages =
        Math.ceil(filtered.length / REGISTRATIONS_PER_PAGE);

    registrationCurrentPage = Math.max(
        1,
        Math.min(registrationCurrentPage, totalPages)
    );

    const start =
        (registrationCurrentPage - 1) * REGISTRATIONS_PER_PAGE;

    const currentRows =
        filtered.slice(start, start + REGISTRATIONS_PER_PAGE);

    container.innerHTML = currentRows.map(item => `
        <tr>
            <td>${escapeHTML(item.student_name || "Unknown")}</td>
            <td>${escapeHTML(item.student_email || "-")}</td>
            <td>${escapeHTML(item.department || "-")}</td>
            <td>${escapeHTML(item.student_year || "-")}</td>
            <td>${escapeHTML(item.event_name || "Unknown event")}</td>
            <td>${escapeHTML(
                item.registered_at
                    ? new Date(item.registered_at).toLocaleString("en-IN")
                    : "-"
            )}</td>
            <td>
                <button type="button"
                    class="registration-delete-btn"
                    data-registration-id="${escapeHTML(item.registration_id)}">
                    Cancel
                </button>
            </td>
        </tr>
    `).join("");

    if (pagination) {
        pagination.innerHTML = `
            <div class="pagination-info">
                Page ${registrationCurrentPage} of ${totalPages}
            </div>

            <div class="pagination-controls">
                <button type="button" class="pagination-btn"
                    data-registration-page="${registrationCurrentPage - 1}"
                    ${registrationCurrentPage === 1 ? "disabled" : ""}>
                    Previous
                </button>

                <span class="pagination-current">
                    ${registrationCurrentPage} / ${totalPages}
                </span>

                <button type="button" class="pagination-btn"
                    data-registration-page="${registrationCurrentPage + 1}"
                    ${registrationCurrentPage === totalPages ? "disabled" : ""}>
                    Next
                </button>
            </div>
        `;
    }
}

// ========================================
// REGISTRATION FILTER LISTENERS
// ========================================

function setupRegistrationFilters() {
    const controls = [
        "registration-search",
        "registration-department-filter",
        "registration-year-filter",
        "registration-sort"
    ];

    controls.forEach(id => {
        const element = document.getElementById(id);

        if (!element || element.dataset.initialized === "true") return;

        element.addEventListener("input", () => {
            registrationCurrentPage = 1;
            renderAdminRegistrations();
        });

        element.addEventListener("change", () => {
            registrationCurrentPage = 1;
            renderAdminRegistrations();
        });

        element.dataset.initialized = "true";
    });

    const pagination =
        document.getElementById("registration-pagination");

    if (pagination && pagination.dataset.initialized !== "true") {
        pagination.addEventListener("click", event => {
            const button = event.target.closest(
                "[data-registration-page]"
            );

            if (!button || button.disabled) return;

            registrationCurrentPage =
                Number(button.dataset.registrationPage);

            renderAdminRegistrations();
        });

        pagination.dataset.initialized = "true";
    }

    const container =
        document.getElementById("admin-registrations-list");

    if (container && container.dataset.initialized !== "true") {
        container.addEventListener("click", event => {
            const button = event.target.closest(
                "[data-registration-id]"
            );

            if (!button) return;

            cancelStudentRegistration(
                button.dataset.registrationId
            );
        });

        container.dataset.initialized = "true";
    }
}

// ========================================
// CANCEL STUDENT REGISTRATION
// ========================================

async function cancelStudentRegistration(registrationId) {
    const registration = adminRegistrationsData.find(
        item => item.registration_id === registrationId
    );

    if (!registration) {
        alert("Registration not found.");
        return;
    }

    const confirmed = confirm(
        `Cancel registration for ${registration.student_name || "this student"}?\n\n` +
        `Event: ${registration.event_name || "Unknown event"}`
    );

    if (!confirmed) return;

    try {
        const { error } = await window.supabaseClient
            .from("registration")
            .delete()
            .eq("id", registrationId);

        if (error) throw error;

        alert("Registration cancelled successfully!");

        await Promise.all([
            loadAdminRegistrations(),
            loadAdminStats(),
            loadAdminAnalytics()
        ]);

    } catch (error) {
        console.error("Admin cancellation error:", error);

        alert(
            "Unable to cancel registration.\n" + error.message
        );
    }
}

// ========================================
// STUDENT MANAGEMENT
// SEARCH + DEPARTMENT FILTER + YEAR FILTER
// ========================================

let adminStudentsData = [];

async function loadAdminStudents() {
    const container = document.getElementById("admin-students-list");
    if (!container) return;

    container.innerHTML =
        "<tr><td colspan='5'>Loading students...</td></tr>";

    try {
        const { data, error } = await window.supabaseClient
            .from("profiles")
            .select("id, full_name, email, department, year, created_at")
            .eq("role", "student")
            .order("created_at", { ascending: false });

        if (error) throw error;

        adminStudentsData = data || [];

        setupAdminStudentFilters();
        setupStudentActions();
        populateStudentDepartmentFilter();
        renderStudentSummary();
        renderAdminStudents();

    } catch (error) {
        console.error("Admin students loading error:", error);

        container.innerHTML =
            "<tr><td colspan='5'>Unable to load students.</td></tr>";
    }
}

// ========================================
// POPULATE DEPARTMENT FILTER
// ========================================

function populateStudentDepartmentFilter() {
    const departmentFilter =
        document.getElementById("student-department-filter");

    if (!departmentFilter) return;

    const currentValue = departmentFilter.value || "all";

    const departments = [
        ...new Set(
            adminStudentsData
                .map(student => student.department?.trim())
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b));

    departmentFilter.innerHTML = `
        <option value="all">All Departments</option>
        ${departments.map(department => `
            <option value="${escapeHTML(department)}">
                ${escapeHTML(department)}
            </option>
        `).join("")}
    `;

    if (departments.includes(currentValue)) {
        departmentFilter.value = currentValue;
    }
}

// ========================================
// STUDENT SUMMARY
// ========================================

function renderStudentSummary() {
    const total = adminStudentsData.length;

    const departments = new Set(
        adminStudentsData
            .map(student => student.department?.trim())
            .filter(Boolean)
    );

    document.getElementById("student-summary-total").textContent = total;
    document.getElementById("student-summary-departments").textContent =
        departments.size;

    [1, 2, 3, 4].forEach(year => {
        const count = adminStudentsData.filter(
            student => Number(student.year) === year
        ).length;

        const element =
            document.getElementById(`student-summary-year-${year}`);

        if (element) element.textContent = count;
    });
}

// ========================================
// RENDER STUDENTS
// ========================================

function renderAdminStudents() {
    const container = document.getElementById("admin-students-list");
    if (!container) return;

    const searchTerm =
        document.getElementById("student-search")?.value
            .trim()
            .toLowerCase() || "";

    const selectedDepartment =
        document.getElementById("student-department-filter")?.value || "all";

    const selectedYear =
        document.getElementById("student-year-filter")?.value || "all";

    const filteredStudents = adminStudentsData.filter(student => {
        const name = String(student.full_name || "").toLowerCase();
        const email = String(student.email || "").toLowerCase();
        const department = String(student.department || "");

        return (
            (name.includes(searchTerm) || email.includes(searchTerm)) &&
            (selectedDepartment === "all" ||
                department === selectedDepartment) &&
            (selectedYear === "all" ||
                String(student.year) === selectedYear)
        );
    });

    const resultsInfo = document.getElementById("student-results-info");

    if (resultsInfo) {
        resultsInfo.textContent =
            `Showing ${filteredStudents.length} of ${adminStudentsData.length} students`;
    }

    if (filteredStudents.length === 0) {
        container.innerHTML = `
            <tr>
                <td colspan="5" style="text-align:center;padding:25px;">
                    No matching students found.
                </td>
            </tr>
        `;
        return;
    }

    container.innerHTML = filteredStudents.map(student => `
        <tr>
            <td>${escapeHTML(student.full_name || "Unknown")}</td>
            <td>${escapeHTML(student.email || "-")}</td>
            <td>${escapeHTML(student.department || "-")}</td>
            <td>
                ${student.year
                    ? `${escapeHTML(student.year)}${student.year == 1 ? "st" : student.year == 2 ? "nd" : student.year == 3 ? "rd" : "th"} Year`
                    : "-"
                }
            </td>
            <td>
                <div class="student-action-buttons">
                    <button type="button"
                        class="student-view-btn"
                        data-action="view-student"
                        data-id="${escapeHTML(student.id)}">
                        View
                    </button>

                    <button type="button"
                        class="student-delete-btn"
                        data-action="delete-student"
                        data-id="${escapeHTML(student.id)}">
                        Delete
                    </button>
                </div>
            </td>
        </tr>
    `).join("");
}

// ========================================
// STUDENT FILTER EVENT LISTENERS
// ========================================

function setupAdminStudentFilters() {
    const search = document.getElementById("student-search");
    const department = document.getElementById("student-department-filter");
    const year = document.getElementById("student-year-filter");

    if (search && search.dataset.initialized !== "true") {
        search.addEventListener("input", renderAdminStudents);
        search.dataset.initialized = "true";
    }

    if (department && department.dataset.initialized !== "true") {
        department.addEventListener("change", renderAdminStudents);
        department.dataset.initialized = "true";
    }

    if (year && year.dataset.initialized !== "true") {
        year.addEventListener("change", renderAdminStudents);
        year.dataset.initialized = "true";
    }
}

// ========================================
// VIEW STUDENT DETAILS
// ========================================

async function viewStudentDetails(studentId) {
    const student = adminStudentsData.find(
        item => item.id === studentId
    );

    if (!student) {
        alert("Student not found.");
        return;
    }

    const modal = document.getElementById("student-details-modal");
    const body = document.getElementById("student-details-body");

    if (!modal || !body) return;

    body.innerHTML = "<p>Loading student details...</p>";
    modal.classList.add("active");

    try {
        const { count, error } = await window.supabaseClient
            .from("registration")
            .select("id", { count: "exact", head: true })
            .eq("student_id", student.id);

        if (error) throw error;

        const createdDate = student.created_at
            ? new Date(student.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric"
            })
            : "-";

        body.innerHTML = `
            <div class="student-detail-row">
                <span>Full Name</span>
                <strong>${escapeHTML(student.full_name || "-")}</strong>
            </div>

            <div class="student-detail-row">
                <span>Email Address</span>
                <strong>${escapeHTML(student.email || "-")}</strong>
            </div>

            <div class="student-detail-row">
                <span>Department</span>
                <strong>${escapeHTML(student.department || "-")}</strong>
            </div>

            <div class="student-detail-row">
                <span>Academic Year</span>
                <strong>${student.year ? escapeHTML(student.year) + " Year" : "-"}</strong>
            </div>

            <div class="student-detail-row">
                <span>Account Created</span>
                <strong>${escapeHTML(createdDate)}</strong>
            </div>

            <div class="student-detail-row">
                <span>Event Registrations</span>
                <strong>${count ?? 0}</strong>
            </div>
        `;

    } catch (error) {
        console.error("Student details error:", error);
        body.innerHTML = "<p>Unable to load student details.</p>";
    }
}


// ========================================
// DELETE STUDENT
// ========================================

async function deleteStudent(studentId) {
    const student = adminStudentsData.find(
        item => item.id === studentId
    );

    if (!student) {
        alert("Student not found.");
        return;
    }

    const confirmed = confirm(
        `Delete ${student.full_name || student.email}?\n\n` +
        "This will permanently delete the student's event registrations " +
        "and profile. Their Supabase Auth account will remain."
    );

    if (!confirmed) return;

    try {
        // Delete student's event registrations first.
        const { error: registrationError } = await window.supabaseClient
            .from("registration")
            .delete()
            .eq("student_id", studentId);

        if (registrationError) throw registrationError;

        // Delete student's profile.
        const { error: profileError } = await window.supabaseClient
            .from("profiles")
            .delete()
            .eq("id", studentId)
            .eq("role", "student");

        if (profileError) throw profileError;

        alert("Student profile and registrations deleted successfully.");

        // Refresh student data and dashboard.
        await Promise.all([
            loadAdminStudents(),
            loadAdminStats(),
            loadAdminRegistrations()
        ]);

    } catch (error) {
        console.error("Student deletion error:", error);

        alert(
            "Unable to delete student.\n\n" +
            error.message
        );
    }
}


// ========================================
// STUDENT ACTION EVENT LISTENERS
// ========================================

function setupStudentActions() {
    const container = document.getElementById("admin-students-list");

    if (container && container.dataset.actionsInitialized !== "true") {
        container.addEventListener("click", event => {
            const button = event.target.closest("[data-action]");
            if (!button) return;

            const studentId = button.dataset.id;
            const action = button.dataset.action;

            if (action === "view-student") {
                viewStudentDetails(studentId);
            }

            if (action === "delete-student") {
                deleteStudent(studentId);
            }
        });

        container.dataset.actionsInitialized = "true";
    }

    const modal = document.getElementById("student-details-modal");
    const closeButton = document.getElementById("close-student-details");

    if (closeButton && closeButton.dataset.initialized !== "true") {
        closeButton.addEventListener("click", () => {
            modal?.classList.remove("active");
        });

        closeButton.dataset.initialized = "true";
    }

    if (modal && modal.dataset.initialized !== "true") {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.classList.remove("active");
            }
        });

        modal.dataset.initialized = "true";
    }
}

// ========================================
// INITIALIZE APPLICATION
// ========================================

displayRegistrations();
loadEvents();
updateHeaderAuth();
loadAdminDashboard();

// ========================================
// FESTFLOW - ADMIN CSV EXPORT
// ========================================

function downloadCSV(filename, headers, rows) {
    const escapeCSV = (value) => {
        return `"${String(value ?? "").replace(/"/g, '""')}"`;
    };

    const csvContent = [
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

function getExportDate() {
    return new Date().toISOString().slice(0, 10);
}


// ========================================
// EXPORT STUDENTS
// ========================================

async function exportStudentsCSV() {
    const button = document.getElementById("export-students-btn");

    try {
        button.disabled = true;
        button.textContent = "Exporting...";

        const { data, error } = await window.supabaseClient
            .from("profiles")
            .select("full_name, email, department, year, created_at")
            .eq("role", "student")
            .order("full_name", { ascending: true });

        if (error) throw error;

        const headers = [
            "Student Name",
            "Email",
            "Department",
            "Year",
            "Account Created"
        ];

        const rows = (data || []).map(student => [
            student.full_name,
            student.email,
            student.department,
            student.year,
            student.created_at
                ? new Date(student.created_at).toLocaleDateString("en-IN")
                : ""
        ]);

        downloadCSV(
            `festflow-students-${getExportDate()}.csv`,
            headers,
            rows
        );

        alert(`${rows.length} students exported successfully!`);

    } catch (error) {
        console.error("Student export error:", error);
        alert("Unable to export students. Please try again.");
    } finally {
        button.disabled = false;
        button.textContent = "Export Students";
    }
}


// ========================================
// EXPORT REGISTRATIONS
// ========================================

async function exportRegistrationsCSV() {
    const button = document.getElementById("export-registrations-btn");

    try {
        button.disabled = true;
        button.textContent = "Exporting...";

        let allRegistrations = [];
        let from = 0;
        const batchSize = 1000;

        while (true) {
            const { data, error } = await window.supabaseClient
                .from("registration_details")
                .select(`
                    student_name,
                    student_email,
                    department,
                    student_year,
                    event_name,
                    registered_at
                `)
                .order("registered_at", { ascending: false })
                .range(from, from + batchSize - 1);

            if (error) throw error;

            allRegistrations = allRegistrations.concat(data || []);

            if (!data || data.length < batchSize) break;

            from += batchSize;
        }

        const headers = [
            "Student Name",
            "Email",
            "Department",
            "Year",
            "Event Name",
            "Registration Date"
        ];

        const rows = allRegistrations.map(registration => [
            registration.student_name,
            registration.student_email,
            registration.department,
            registration.student_year,
            registration.event_name,
            registration.registered_at
                ? new Date(registration.registered_at).toLocaleString("en-IN")
                : ""
        ]);

        downloadCSV(
            `festflow-registrations-${getExportDate()}.csv`,
            headers,
            rows
        );

        alert(`${rows.length} registrations exported successfully!`);

    } catch (error) {
        console.error("Registration export error:", error);
        alert("Unable to export registrations. Please try again.");
    } finally {
        button.disabled = false;
        button.textContent = "Export Registrations";
    }
}


// ========================================
// INITIALIZE EXPORT BUTTONS
// ========================================

function setupAdminExportButtons() {
    const studentButton = document.getElementById("export-students-btn");
    const registrationButton = document.getElementById("export-registrations-btn");

    if (studentButton && !studentButton.dataset.initialized) {
        studentButton.addEventListener("click", exportStudentsCSV);
        studentButton.dataset.initialized = "true";
    }

    if (registrationButton && !registrationButton.dataset.initialized) {
        registrationButton.addEventListener("click", exportRegistrationsCSV);
        registrationButton.dataset.initialized = "true";
    }
}

document.addEventListener("DOMContentLoaded", setupAdminExportButtons);

// ========================================
// FESTFLOW - EXPORT EVENTS CSV
// ========================================

async function exportEventsCSV() {
    const button = document.getElementById("export-events-btn");

    try {
        button.disabled = true;
        button.textContent = "Exporting...";

        let allEvents = [];
        let from = 0;
        const batchSize = 1000;

        while (true) {
            const { data, error } = await window.supabaseClient
                .from("events")
                .select("title, category, event_date, location, description, image_url")
                .order("event_date", { ascending: true })
                .range(from, from + batchSize - 1);

            if (error) throw error;

            allEvents = allEvents.concat(data || []);

            if (!data || data.length < batchSize) break;

            from += batchSize;
        }

        const headers = [
            "Event Name",
            "Category",
            "Event Date",
            "Location",
            "Description",
            "Image URL"
        ];

        const rows = allEvents.map(event => [
            event.title,
            event.category,
            event.event_date
                ? new Date(event.event_date).toLocaleString("en-IN")
                : "",
            event.location,
            event.description,
            event.image_url
        ]);

        downloadCSV(
            `festflow-events-${getExportDate()}.csv`,
            headers,
            rows
        );

        alert(`${rows.length} events exported successfully!`);

    } catch (error) {
        console.error("Event export error:", error);
        alert("Unable to export events. Please try again.");
    } finally {
        button.disabled = false;
        button.textContent = "↓ Export Events";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("export-events-btn");

    if (button && !button.dataset.initialized) {
        button.addEventListener("click", exportEventsCSV);
        button.dataset.initialized = "true";
    }
});


// ========================================
// FESTFLOW - ADMIN ANALYTICS
// ========================================

async function fetchAllRows(table, columns, orderColumn) {
    let results = [];
    let from = 0;
    const batchSize = 1000;

    while (true) {
        const { data, error } = await window.supabaseClient
            .from(table)
            .select(columns)
            .order(orderColumn, { ascending: true })
            .range(from, from + batchSize - 1);

        if (error) throw error;

        results = results.concat(data || []);

        if (!data || data.length < batchSize) break;

        from += batchSize;
    }

    return results;
}

async function loadAdminAnalytics() {
    const monthlyContainer =
        document.getElementById("monthly-registration-chart");

    if (!monthlyContainer) return;

    monthlyContainer.innerHTML =
        '<p class="analytics-empty">Loading analytics...</p>';

    try {
        const [eventRows, registrationRows, studentRows] =
            await Promise.all([
                fetchAllRows("events", "id, title, category", "title"),
                fetchAllRows(
                    "registration_details",
                    "event_id, event_name, event_category, registered_at",
                    "registered_at"
                ),
                fetchAllRows(
                    "profiles",
                    "id, department, role",
                    "id"
                )
            ]);

        renderCategoryAnalytics(eventRows);
        renderMonthlyRegistrationAnalytics(registrationRows);
        renderDepartmentAnalytics(studentRows);
        renderPopularEvents(registrationRows);

    } catch (error) {
        console.error("Analytics loading error:", error);

        monthlyContainer.innerHTML =
            '<p class="analytics-empty">Unable to load analytics. Check database permissions and try again.</p>';

        document.getElementById("department-analytics").innerHTML =
            '<p class="analytics-empty">Unable to load department data.</p>';

        document.getElementById("popular-events-list").innerHTML =
            '<tr><td colspan="4">Unable to load popular events.</td></tr>';
    }
}

// ========================================
// CATEGORY ANALYTICS
// ========================================

function renderCategoryAnalytics(eventRows) {
    const counts = {
        Cultural: 0,
        Workshops: 0,
        Sports: 0,
        Other: 0
    };

    eventRows.forEach(event => {
        if (Object.prototype.hasOwnProperty.call(counts, event.category)) {
            counts[event.category]++;
        } else {
            counts.Other++;
        }
    });

    document.getElementById("analytics-cultural").textContent =
        counts.Cultural;

    document.getElementById("analytics-workshops").textContent =
        counts.Workshops;

    document.getElementById("analytics-sports").textContent =
        counts.Sports;

    document.getElementById("analytics-other").textContent =
        counts.Other;
}

// ========================================
// MONTHLY REGISTRATION TRENDS
// ========================================

function renderMonthlyRegistrationAnalytics(registrationRows) {
    const container =
        document.getElementById("monthly-registration-chart");

    if (!container) return;

    const now = new Date();
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date(
            now.getFullYear(),
            now.getMonth() - i,
            1
        );

        const key =
            `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

        months.push({
            key,
            label: date.toLocaleDateString("en-IN", {
                month: "short"
            }),
            count: 0
        });
    }

    const monthMap = new Map(
        months.map(month => [month.key, month])
    );

    registrationRows.forEach(registration => {
        if (!registration.registered_at) return;

        const date = new Date(registration.registered_at);

        if (Number.isNaN(date.getTime())) return;

        const key =
            `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

        const month = monthMap.get(key);

        if (month) month.count++;
    });

    const maxCount = Math.max(
        1,
        ...months.map(month => month.count)
    );

    container.innerHTML = months.map(month => {
        const height = month.count === 0
            ? 4
            : Math.max(8, (month.count / maxCount) * 155);

        return `
            <div class="analytics-bar-item">
                <span class="analytics-bar-value">
                    ${month.count}
                </span>

                <div class="analytics-bar"
                    style="height:${height}px"
                    title="${month.count} registrations">
                </div>

                <span class="analytics-bar-label">
                    ${escapeHTML(month.label)}
                </span>
            </div>
        `;
    }).join("");
}

// ========================================
// DEPARTMENT ANALYTICS
// ========================================

function renderDepartmentAnalytics(studentRows) {
    const container =
        document.getElementById("department-analytics");

    if (!container) return;

    const departmentCounts = {};

    studentRows
        .filter(student => student.role === "student")
        .forEach(student => {
            const department =
                student.department?.trim() || "Not Specified";

            departmentCounts[department] =
                (departmentCounts[department] || 0) + 1;
        });

    const departments = Object.entries(departmentCounts)
        .sort((a, b) => b[1] - a[1]);

    if (departments.length === 0) {
        container.innerHTML =
            '<p class="analytics-empty">No student department data available.</p>';
        return;
    }

    const maxCount = Math.max(...departments.map(item => item[1]));

    container.innerHTML = departments.map(([name, count]) => {
        const percentage = (count / maxCount) * 100;

        return `
            <div class="department-analytics-item">
                <div class="department-analytics-heading">
                    <strong>${escapeHTML(name)}</strong>
                    <span>${count} students</span>
                </div>

                <div class="department-analytics-track">
                    <div class="department-analytics-fill"
                        style="width:${percentage}%">
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

// ========================================
// MOST POPULAR EVENTS
// ========================================

function renderPopularEvents(registrationRows) {
    const container =
        document.getElementById("popular-events-list");

    if (!container) return;

    const eventCounts = {};

    registrationRows.forEach(registration => {
        const eventId = registration.event_id;

        if (!eventId) return;

        if (!eventCounts[eventId]) {
            eventCounts[eventId] = {
                title: registration.event_name || "Untitled Event",
                category: registration.event_category || "-",
                count: 0
            };
        }

        eventCounts[eventId].count++;
    });

    const popularEvents = Object.values(eventCounts)
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    if (popularEvents.length === 0) {
        container.innerHTML =
            '<tr><td colspan="4" class="analytics-empty">No event registrations yet.</td></tr>';
        return;
    }

    container.innerHTML = popularEvents.map((event, index) => `
        <tr>
            <td>#${index + 1}</td>
            <td>${escapeHTML(event.title)}</td>
            <td>${escapeHTML(event.category)}</td>
            <td><strong>${event.count}</strong></td>
        </tr>
    `).join("");
}

// ========================================
// REFRESH ANALYTICS BUTTON
// ========================================

function setupAnalyticsRefresh() {
    const button =
        document.getElementById("refresh-analytics-btn");

    if (!button || button.dataset.initialized === "true") return;

    button.addEventListener("click", async () => {
        button.disabled = true;
        button.textContent = "Refreshing...";

        try {
            await loadAdminAnalytics();
        } finally {
            button.disabled = false;
            button.textContent = "↻ Refresh Analytics";
        }
    });

    button.dataset.initialized = "true";
}

setupAnalyticsRefresh();
