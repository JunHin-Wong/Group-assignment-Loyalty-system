// =============================================================================
// members.js — Controls all interactive features on the Admin "Members" page
//
// What this file does (step by step):
//   PART 1: Read the initial member list sent by MembersController.Index
//   PART 2: Simple helper functions (format dates, initials, escape HTML)
//   PART 3: Update the 3 KPI summary cards (Total, Active, Deactive)
//   PART 4: Filter members by search box + status buttons, then draw the table & pagination
//   PART 5: Refresh button -> fetch latest data from GET /Members/ListData
//   PART 6: Detail popup -> load member from GET /Members/Details/{id}, close on X or click anywhere
//   PART 7: Add Member modal -> validate -> SweetAlert2 double confirm -> POST /Members/Create -> SweetAlert2 success
//   PART 8: Edit Member modal -> load member -> validate -> SweetAlert2 double confirm -> POST /Members/Edit -> SweetAlert2 success
//   PART 9: Connect all button click and typing events when the page loads
// =============================================================================

document.addEventListener("DOMContentLoaded", function () {

    // =========================================================================
    // PART 1: PAGE STATE & INITIAL DATA
    // =========================================================================

    // Step 1: Find the hidden <script id="members-initial-data"> tag rendered by Index.cshtml.
    var dataScript = document.getElementById("members-initial-data");
    if (!dataScript) {
        return; // Stop if we are not on the Members page.
    }

    // Step 2: Convert the JSON text inside that tag into a JavaScript object.
    var pageData = JSON.parse(dataScript.textContent || "{}");
    var allMembers = pageData.members || [];

    // Step 3: Variables that remember the current search text, status filter, and page number.
    var PAGE_SIZE = 15; // Show 15 members per page.
    var searchText = (pageData.initialSearch || "").trim();
    var selectedStatus = "all"; // Can be "all", "active", or "deactive".
    var currentPage = 1;
    var isRefreshing = false;

    // Step 4: Set up Bootstrap 5 modal objects for the 3 popups (Detail, Add, Edit).
    var detailModalElement = document.getElementById("memberDetailModal");
    var addModalElement = document.getElementById("addMemberModal");
    var editModalElement = document.getElementById("editMemberModal");

    var detailModal = new bootstrap.Modal(detailModalElement);
    var addModal = new bootstrap.Modal(addModalElement);
    var editModal = new bootstrap.Modal(editModalElement);


    // =========================================================================
    // PART 2: SIMPLE HELPER FUNCTIONS
    // =========================================================================

    // Prevent unsafe HTML characters inside member names or emails from breaking the table.
    function escapeHtml(text) {
        if (text === null || text === undefined) {
            return "";
        }
        return String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // Turn a member's name like "G1 Aina Sofia" into 2 avatar letters like "AS".
    function getAvatarLetters(fullName) {
        if (!fullName) {
            return "M";
        }
        // Remove a group prefix like "G1 " at the start so initials use the person's name.
        var cleanName = String(fullName).replace(/^G\d+\s+/i, "").trim();
        if (!cleanName) {
            return "M";
        }
        var words = cleanName.split(/\s+/);
        if (words.length >= 2) {
            return (words[0][0] + words[1][0]).toUpperCase();
        }
        return cleanName.substring(0, 2).toUpperCase();
    }

    // Format a date/time into "HH:mm:ss" for the "Last updated" label.
    function formatTimeOnly(dateValue) {
        var dateObj = dateValue ? new Date(dateValue) : new Date();
        if (isNaN(dateObj.getTime())) {
            dateObj = new Date();
        }
        return dateObj.toTimeString().substring(0, 8);
    }

    // Format a date into readable text like "18 Dec 2026".
    function formatReadableDate(dateValue) {
        if (!dateValue) {
            return "—";
        }
        var dateObj = new Date(dateValue);
        if (isNaN(dateObj.getTime()) || dateObj.getFullYear() < 1900) {
            return "—";
        }
        return dateObj.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // Convert a BirthDate string into "YYYY-MM-DD" so <input type="date"> can display it.
    function convertToDateInput(rawDate) {
        if (!rawDate) {
            return "";
        }
        var text = String(rawDate).trim();

        // Already "YYYY-MM-DD"
        if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
            return text;
        }
        // ISO format like "2001-05-14T00:00:00"
        if (text.length >= 10 && /^\d{4}-\d{2}-\d{2}T/.test(text)) {
            return text.substring(0, 10);
        }
        // Format like "14/05/2001"
        var dmy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (dmy) {
            var day = dmy[1].padStart(2, "0");
            var month = dmy[2].padStart(2, "0");
            var year = dmy[3];
            return year + "-" + month + "-" + day;
        }
        // Fallback: let JavaScript Date try to parse it
        var parsed = new Date(text);
        if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 1900) {
            var y = parsed.getFullYear();
            var m = String(parsed.getMonth() + 1).padStart(2, "0");
            var d = String(parsed.getDate()).padStart(2, "0");
            return y + "-" + m + "-" + d;
        }
        return "";
    }

    // Pick the CSS badge color class based on Active / Deactive / Other.
    function getStatusBadgeClass(status) {
        var lower = String(status || "").trim().toLowerCase();
        if (lower === "active") {
            return "is-active";
        }
        if (lower === "deactive") {
            return "is-deactive";
        }
        return "is-other";
    }

    // Helper: show or hide an HTML element by its id using Bootstrap's "d-none" class.
    function showElement(elementId, shouldShow) {
        var el = document.getElementById(elementId);
        if (!el) {
            return;
        }
        if (shouldShow) {
            el.classList.remove("d-none");
        } else {
            el.classList.add("d-none");
        }
    }

    // Helper: safely set text inside an HTML element by its id.
    function setElementText(elementId, text) {
        var el = document.getElementById(elementId);
        if (el) {
            el.textContent = text;
        }
    }

    // Helper: find one member inside our allMembers array by id.
    function findMemberInList(memberId) {
        for (var i = 0; i < allMembers.length; i++) {
            if (Number(allMembers[i].id) === Number(memberId)) {
                return allMembers[i];
            }
        }
        return null;
    }


    // =========================================================================
    // PART 3: UPDATE KPI SUMMARY CARDS (Total, Active, Deactive)
    // =========================================================================
    function updateKpiCards() {
        var totalCount = allMembers.length;
        var activeCount = 0;
        var deactiveCount = 0;

        // Step 1: Loop through all members and count Active vs Deactive.
        for (var i = 0; i < allMembers.length; i++) {
            var status = String(allMembers[i].accountStatus || "").trim().toLowerCase();
            if (status === "active") {
                activeCount++;
            } else if (status === "deactive") {
                deactiveCount++;
            }
        }

        // Step 2: Calculate percentages (avoid dividing by zero if list is empty).
        var activePercent = "0.0";
        var deactivePercent = "0.0";
        if (totalCount > 0) {
            activePercent = ((activeCount / totalCount) * 100).toFixed(1);
            deactivePercent = ((deactiveCount / totalCount) * 100).toFixed(1);
        }

        // Step 3: Put the numbers onto the 3 KPI cards.
        setElementText("kpiTotalMembers", totalCount.toLocaleString());
        setElementText("kpiActiveMembers", activeCount.toLocaleString());
        setElementText("kpiDeactiveMembers", deactiveCount.toLocaleString());
        setElementText("kpiActivePctPill", activePercent + "%");
        setElementText("kpiDeactivePctPill", deactivePercent + "%");
    }


    // =========================================================================
    // PART 4: FILTER, RENDER TABLE, AND DRAW PAGINATION
    // =========================================================================

    // Return a new array containing only members that match the search text and status filter.
    function getFilteredMembers() {
        var keyword = searchText.trim().toLowerCase();
        var keywordDigitsOnly = keyword.replace(/[\s\-()]/g, "");
        var matchedList = [];

        for (var i = 0; i < allMembers.length; i++) {
            var member = allMembers[i];
            var memberStatus = String(member.accountStatus || "").trim().toLowerCase();

            // Step 1: Check status filter button (All / Active / Deactive).
            if (selectedStatus === "active" && memberStatus !== "active") {
                continue;
            }
            if (selectedStatus === "deactive" && memberStatus !== "deactive") {
                continue;
            }

            // Step 2: If search box is empty, keep this member.
            if (keyword === "") {
                matchedList.push(member);
                continue;
            }

            // Step 3: Check if name, phone, email, or userId contains the search text.
            var name = String(member.name || "").toLowerCase();
            var email = String(member.email || "").toLowerCase();
            var phone = String(member.phoneNumber || "").toLowerCase();
            var phoneDigitsOnly = phone.replace(/[\s\-()]/g, "");
            var userId = String(member.userId || "").toLowerCase();

            var isMatch =
                name.indexOf(keyword) !== -1 ||
                email.indexOf(keyword) !== -1 ||
                userId.indexOf(keyword) !== -1 ||
                phone.indexOf(keyword) !== -1 ||
                (keywordDigitsOnly.length > 0 && phoneDigitsOnly.indexOf(keywordDigitsOnly) !== -1);

            if (isMatch) {
                matchedList.push(member);
            }
        }

        return matchedList;
    }

    // Main render function: updates KPIs, banners, table rows, empty states, and page buttons.
    function renderMembersTable() {
        // Step 1: Update the 3 summary KPI cards.
        updateKpiCards();

        // Step 2: Show or hide the API error banner.
        var hasApiError = Boolean(pageData.hasError);
        showElement("membersErrorBanner", hasApiError);
        if (hasApiError) {
            setElementText("membersErrorMessage", pageData.errorMessage || "Unable to load members.");
        }

        // Step 3: Filter members based on search input + status filter.
        var filteredList = getFilteredMembers();
        var totalAll = allMembers.length;
        var totalFiltered = filteredList.length;

        // Step 4: Update the small "X members" counter next to the filter buttons.
        if (totalFiltered === totalAll) {
            var word = totalFiltered === 1 ? " member" : " members";
            setElementText("membersResultsBadge", totalFiltered.toLocaleString() + word);
        } else {
            setElementText("membersResultsBadge", totalFiltered.toLocaleString() + " of " + totalAll.toLocaleString() + " matched");
        }

        // Step 5: Handle empty states (either no members exist, or search matched 0 rows).
        if (totalAll === 0 && !hasApiError) {
            showElement("membersTableWrapper", false);
            showElement("membersPaginationFooter", false);
            showElement("membersEmptySearch", false);
            showElement("membersEmptyAll", true);
            return;
        }

        if (totalFiltered === 0) {
            showElement("membersTableWrapper", false);
            showElement("membersPaginationFooter", false);
            showElement("membersEmptyAll", false);
            showElement("membersEmptySearch", !hasApiError);
            return;
        }

        // Step 6: We have rows to show — hide empty states and show the table.
        showElement("membersEmptyAll", false);
        showElement("membersEmptySearch", false);
        showElement("membersTableWrapper", true);
        showElement("membersPaginationFooter", true);

        // Step 7: Calculate which slice of members belongs to the current page.
        var totalPages = Math.ceil(totalFiltered / PAGE_SIZE);
        if (totalPages < 1) {
            totalPages = 1;
        }
        if (currentPage > totalPages) {
            currentPage = totalPages;
        }
        if (currentPage < 1) {
            currentPage = 1;
        }

        var startIndex = (currentPage - 1) * PAGE_SIZE;
        var endIndex = startIndex + PAGE_SIZE;
        var pageMembers = filteredList.slice(startIndex, endIndex);

        // Step 8: Build the HTML <tr> rows for this page and insert them into <tbody>.
        var tbody = document.getElementById("membersTableBody");
        var rowsHtml = "";

        for (var i = 0; i < pageMembers.length; i++) {
            var m = pageMembers[i];
            var displayName = m.name || "Unnamed Member";
            var displayEmail = m.email || "No email";
            var displayPhone = m.phoneNumber || "—";
            var displayTier = m.tier || "Standard";
            var displayJoined = formatReadableDate(m.registerTime);
            var displayStatus = m.accountStatus || "Unknown";
            var badgeClass = getStatusBadgeClass(displayStatus);
            var initials = getAvatarLetters(displayName);

            rowsHtml +=
                '<tr>' +
                '  <td class="ps-4">' +
                '    <div class="members-name-cell">' +
                '      <span class="members-avatar" aria-hidden="true">' + escapeHtml(initials) + '</span>' +
                '      <div class="min-w-0">' +
                '        <div class="members-name-text text-truncate">' + escapeHtml(displayName) + '</div>' +
                '        <div class="members-email-text text-truncate">' + escapeHtml(displayEmail) + '</div>' +
                '      </div>' +
                '    </div>' +
                '  </td>' +
                '  <td><span class="members-phone">' + escapeHtml(displayPhone) + '</span></td>' +
                '  <td class="d-none d-lg-table-cell">' +
                '    <span class="members-tier-badge">' + escapeHtml(displayTier) + '</span>' +
                '    <div class="members-joined-text">' + escapeHtml(displayJoined) + '</div>' +
                '  </td>' +
                '  <td>' +
                '    <span class="members-status-pill ' + badgeClass + '">' +
                '      <span class="members-status-dot" aria-hidden="true"></span>' +
                '      <span>' + escapeHtml(displayStatus) + '</span>' +
                '    </span>' +
                '  </td>' +
                '  <td class="text-end pe-4">' +
                '    <div class="members-action-group">' +
                '      <button type="button" class="btn btn-table-detail" data-action="detail" data-id="' + Number(m.id) + '">' +
                '        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                '          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />' +
                '          <circle cx="12" cy="12" r="3" />' +
                '        </svg>' +
                '        <span>Detail</span>' +
                '      </button>' +
                '      <button type="button" class="btn btn-table-edit" data-action="edit" data-id="' + Number(m.id) + '">' +
                '        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                '          <path d="M12 20h9" />' +
                '          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />' +
                '        </svg>' +
                '        <span>Edit</span>' +
                '      </button>' +
                '    </div>' +
                '  </td>' +
                '</tr>';
        }

        tbody.innerHTML = rowsHtml;

        // Step 9: Update the "Showing X-Y of Z members" footer text and page buttons.
        var showingFrom = startIndex + 1;
        var showingTo = Math.min(endIndex, totalFiltered);
        setElementText(
            "membersPaginationInfo",
            "Showing " + showingFrom.toLocaleString() + "–" + showingTo.toLocaleString() + " of " + totalFiltered.toLocaleString() + " members"
        );

        drawPaginationButtons(totalPages);
    }

    // Build the Prev / 1 2 3 / Next buttons at the bottom of the table.
    function drawPaginationButtons(totalPages) {
        var container = document.getElementById("membersPaginationButtons");
        if (!container) {
            return;
        }

        var buttonsHtml = "";

        // Prev button
        var prevDisabled = currentPage <= 1 ? " disabled" : "";
        buttonsHtml += '<button type="button" class="btn btn-page-nav" data-page="' + (currentPage - 1) + '"' + prevDisabled + '>Prev</button>';

        // Page number buttons (show first page, last page, and pages right next to currentPage)
        var lastWasDots = false;
        for (var p = 1; p <= totalPages; p++) {
            var shouldShowPage = (p === 1) || (p === totalPages) || (Math.abs(p - currentPage) <= 1);
            if (shouldShowPage) {
                var activeClass = p === currentPage ? " is-active" : "";
                buttonsHtml += '<button type="button" class="btn btn-page-num' + activeClass + '" data-page="' + p + '">' + p + '</button>';
                lastWasDots = false;
            } else if (!lastWasDots) {
                buttonsHtml += '<span class="members-page-ellipsis">&hellip;</span>';
                lastWasDots = true;
            }
        }

        // Next button
        var nextDisabled = currentPage >= totalPages ? " disabled" : "";
        buttonsHtml += '<button type="button" class="btn btn-page-nav" data-page="' + (currentPage + 1) + '"' + nextDisabled + '>Next</button>';

        container.innerHTML = buttonsHtml;
    }


    // =========================================================================
    // PART 5: REFRESH MEMBERS FROM SERVER (GET /Members/ListData)
    // =========================================================================
    async function refreshMembersFromServer(showSuccessPopup) {
        if (isRefreshing) {
            return;
        }
        isRefreshing = true;

        // Step 1: Disable the Refresh button and spin the icon while loading.
        var refreshBtn = document.getElementById("membersRefreshBtn");
        var refreshIcon = document.getElementById("membersRefreshIcon");
        var refreshBtnText = document.getElementById("membersRefreshBtnText");

        refreshBtn.disabled = true;
        refreshIcon.classList.add("dashboard-spin");
        refreshBtnText.textContent = "Refreshing...";

        try {
            // Step 2: Ask MembersController.ListData for fresh member data.
            var response = await fetch("/Members/ListData", {
                method: "GET",
                headers: { "Accept": "application/json" },
                cache: "no-store"
            });

            // Step 3: If session expired (401), go back to Login page.
            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            if (!response.ok) {
                throw new Error("Server returned HTTP " + response.status);
            }

            // Step 4: Save the new member list and redraw the table.
            var freshData = await response.json();
            pageData = freshData;
            allMembers = freshData.members || [];
            setElementText("membersLastUpdated", "Last updated: " + formatTimeOnly(freshData.lastUpdated));
            renderMembersTable();

            // Step 5: If user clicked Refresh manually, show a SweetAlert2 popup.
            if (showSuccessPopup) {
                if (freshData.hasError) {
                    Swal.fire({
                        icon: "error",
                        title: "Refresh Failed",
                        text: freshData.errorMessage || "Unable to load members from the API.",
                        confirmButtonColor: "#D95D39"
                    });
                } else {
                    Swal.fire({
                        icon: "success",
                        title: "Members Refreshed",
                        text: "Loaded " + allMembers.length.toLocaleString() + " members at " + formatTimeOnly(freshData.lastUpdated) + ".",
                        confirmButtonColor: "#D95D39",
                        timer: 2500,
                        timerProgressBar: true
                    });
                }
            }
        } catch (error) {
            if (showSuccessPopup) {
                Swal.fire({
                    icon: "error",
                    title: "Refresh Failed",
                    text: error.message || "Could not refresh members list.",
                    confirmButtonColor: "#D95D39"
                });
            }
        } finally {
            // Step 6: Always re-enable the Refresh button and stop spinning.
            isRefreshing = false;
            refreshBtn.disabled = false;
            refreshIcon.classList.remove("dashboard-spin");
            refreshBtnText.textContent = "Refresh";
        }
    }


    // =========================================================================
    // PART 6: MEMBER DETAIL POPUP (Click X, Esc, or anywhere to close)
    // =========================================================================

    // Fill all labels inside the Detail modal with one member's information.
    function fillDetailPopup(member) {
        var name = member.name || "Unnamed Member";
        var status = member.accountStatus || "Unknown";
        var badgeClass = getStatusBadgeClass(status);

        setElementText("detailAvatar", getAvatarLetters(name));
        setElementText("memberDetailModalLabel", name);

        if (member.userId) {
            setElementText("detailUserId", member.userId);
        } else {
            setElementText("detailUserId", "Member ID #" + member.id);
        }

        // Update Active/Deactive status pill in the popup header.
        var statusBadge = document.getElementById("detailStatusBadge");
        statusBadge.className = "members-status-pill " + badgeClass;
        statusBadge.innerHTML =
            '<span class="members-status-dot" aria-hidden="true"></span>' +
            '<span>' + escapeHtml(status) + '</span>';

        setElementText("detailPhone", member.phoneNumber || "—");
        setElementText("detailEmail", member.email || "—");
        setElementText("detailBirthDate", member.birthDate || "Not set");
        setElementText("detailTier", member.tier || "Standard");
        setElementText("detailReferralCode", member.referralCode || "—");
        setElementText("detailReferralBy", member.referralBy || "—");
        setElementText("detailRegisterTime", formatReadableDate(member.registerTime));

        // Combine Email subscription and Notification status into one readable line.
        var prefParts = [];
        if (member.emailSubcribe) {
            prefParts.push("Email: " + member.emailSubcribe);
        }
        if (member.notificationStatus) {
            prefParts.push("Notify: " + member.notificationStatus);
        }
        setElementText("detailPreferences", prefParts.length > 0 ? prefParts.join(" • ") : "—");

        // Show Email / Phone verified badges if the API returned them.
        var verifyRow = document.getElementById("detailVerificationRow");
        var verifyHtml = "";
        if (member.emailVerified !== null && member.emailVerified !== undefined) {
            var emailClass = member.emailVerified ? "is-verified" : "is-unverified";
            var emailLabel = member.emailVerified ? "Email Verified" : "Email Unverified";
            verifyHtml += '<span class="member-verify-pill ' + emailClass + '">' + emailLabel + '</span>';
        }
        if (member.phoneVerified !== null && member.phoneVerified !== undefined) {
            var phoneClass = member.phoneVerified ? "is-verified" : "is-unverified";
            var phoneLabel = member.phoneVerified ? "Phone Verified" : "Phone Unverified";
            verifyHtml += '<span class="member-verify-pill ' + phoneClass + '">' + phoneLabel + '</span>';
        }

        if (verifyHtml !== "") {
            verifyRow.innerHTML = verifyHtml;
            verifyRow.classList.remove("d-none");
        } else {
            verifyRow.innerHTML = "";
            verifyRow.classList.add("d-none");
        }
    }

    // Open the Member Detail popup when clicking the "Detail" button on a row.
    async function openDetailPopup(memberId) {
        // Step 1: Show cached info immediately so the popup feels instant.
        var cachedMember = findMemberInList(memberId);
        if (cachedMember) {
            fillDetailPopup(cachedMember);
            showElement("detailLoadingState", false);
            showElement("detailContentBody", true);
        } else {
            showElement("detailLoadingState", true);
            showElement("detailContentBody", false);
        }

        // Step 2: Open the Bootstrap modal.
        detailModal.show();

        // Step 3: Fetch the freshest data from GET /Members/Details/{id} in the background.
        try {
            var response = await fetch("/Members/Details/" + memberId, {
                method: "GET",
                headers: { "Accept": "application/json" },
                cache: "no-store"
            });

            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            if (response.ok) {
                var result = await response.json();
                if (result.success && result.member) {
                    fillDetailPopup(result.member);
                }
            }
        } catch (err) {
            // If refresh fails, the cached info already shown stays visible.
        } finally {
            showElement("detailLoadingState", false);
            showElement("detailContentBody", true);
        }
    }


    // =========================================================================
    // SHARED FORM VALIDATION HELPERS (used by both Add and Edit modals)
    // =========================================================================

    function clearFormErrors(formElement, alertBoxId) {
        var errorBoxes = formElement.querySelectorAll("[data-error-for]");
        for (var i = 0; i < errorBoxes.length; i++) {
            errorBoxes[i].textContent = "";
            errorBoxes[i].classList.add("d-none");
        }

        var redInputs = formElement.querySelectorAll(".is-invalid");
        for (var j = 0; j < redInputs.length; j++) {
            redInputs[j].classList.remove("is-invalid");
        }

        var alertBox = document.getElementById(alertBoxId);
        if (alertBox) {
            alertBox.textContent = "";
            alertBox.classList.add("d-none");
        }
    }

    function showFieldError(formElement, fieldName, errorMessage) {
        var errorBox = formElement.querySelector('[data-error-for="' + fieldName + '"]');
        var inputField = formElement.querySelector('[name="' + fieldName + '"]');

        if (errorBox) {
            errorBox.textContent = errorMessage;
            errorBox.classList.remove("d-none");
        }
        if (inputField) {
            inputField.classList.add("is-invalid");
        }
    }

    function showServerErrors(formElement, alertBoxId, responseData) {
        if (responseData && responseData.errors) {
            var fieldNames = Object.keys(responseData.errors);
            for (var i = 0; i < fieldNames.length; i++) {
                var field = fieldNames[i];
                var messages = responseData.errors[field];
                var firstMessage = Array.isArray(messages) ? messages[0] : String(messages);
                showFieldError(formElement, field, firstMessage);
            }
        }

        if (responseData && responseData.message) {
            var alertBox = document.getElementById(alertBoxId);
            if (alertBox) {
                alertBox.textContent = responseData.message;
                alertBox.classList.remove("d-none");
            }
        }
    }

    function isEmailValid(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function isPhoneValid(phone) {
        return /^[0-9+\-\s()]{7,25}$/.test(phone);
    }


    // =========================================================================
    // PART 7: ADD MEMBER MODAL
    // Flow: Validate -> SweetAlert2 Double Confirm -> POST /Members/Create -> SweetAlert2 Success
    // =========================================================================
    var addForm = document.getElementById("addMemberForm");

    function openAddMemberModal() {
        // Step 1: Clear old typed values and old error messages.
        addForm.reset();
        clearFormErrors(addForm, "addFormAlert");
        document.getElementById("addPassword").type = "password";

        // Step 2: Show the Add Member modal.
        addModal.show();
    }

    addForm.addEventListener("submit", async function (event) {
        // Step 1: Stop the browser from doing a normal full-page reload.
        event.preventDefault();
        clearFormErrors(addForm, "addFormAlert");

        // Step 2: Read what the admin typed into the form.
        var name = document.getElementById("addName").value.trim();
        var phone = document.getElementById("addPhone").value.trim();
        var email = document.getElementById("addEmail").value.trim();
        var password = document.getElementById("addPassword").value;
        var status = document.getElementById("addAccountStatus").value;

        // Step 3: Validate required fields before asking for confirmation.
        var isFormValid = true;
        if (name === "") {
            showFieldError(addForm, "Name", "Full name is required.");
            isFormValid = false;
        }
        if (phone === "") {
            showFieldError(addForm, "PhoneNumber", "Phone number is required.");
            isFormValid = false;
        } else if (!isPhoneValid(phone)) {
            showFieldError(addForm, "PhoneNumber", "Enter a valid phone number (7-25 digits).");
            isFormValid = false;
        }
        if (email === "") {
            showFieldError(addForm, "Email", "Email address is required.");
            isFormValid = false;
        } else if (!isEmailValid(email)) {
            showFieldError(addForm, "Email", "Enter a valid email address.");
            isFormValid = false;
        }
        if (password === "") {
            showFieldError(addForm, "Password", "Password is required.");
            isFormValid = false;
        } else if (password.length < 6) {
            showFieldError(addForm, "Password", "Password must be at least 6 characters.");
            isFormValid = false;
        }

        if (!isFormValid) {
            return; // Stop here and let the admin fix the red fields.
        }

        // Step 4: Ask SweetAlert2 double confirmation before creating the member.
        var confirmResult = await Swal.fire({
            icon: "question",
            title: "Add this member?",
            text: "Create account for " + name + " (" + phone + ") with status " + status + "?",
            showCancelButton: true,
            confirmButtonColor: "#D95D39",
            cancelButtonColor: "#6B7280",
            confirmButtonText: "Yes, create member",
            cancelButtonText: "Cancel"
        });

        if (!confirmResult.isConfirmed) {
            return; // Admin clicked Cancel, so do not submit.
        }

        // Step 5: Disable the submit button and show the loading spinner to prevent double clicks.
        var submitBtn = document.getElementById("addMemberSubmitBtn");
        var spinner = document.getElementById("addMemberSpinner");
        var submitText = document.getElementById("addMemberSubmitText");

        submitBtn.disabled = true;
        spinner.classList.remove("d-none");
        submitText.textContent = "Creating...";

        try {
            // Step 6: Send the form data (including AntiForgeryToken) to POST /Members/Create.
            var formData = new FormData(addForm);
            var response = await fetch("/Members/Create", {
                method: "POST",
                body: formData,
                headers: { "Accept": "application/json" }
            });

            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            var result = await response.json();

            // Step 7: If server returned an error, show it in the form and/or SweetAlert2.
            if (!response.ok || !result.success) {
                showServerErrors(addForm, "addFormAlert", result);
                if (!result.errors) {
                    Swal.fire({
                        icon: "error",
                        title: "Could Not Add Member",
                        text: result.message || "Unable to create member. Please try again.",
                        confirmButtonColor: "#D95D39"
                    });
                }
                return;
            }

            // Step 8: Success! Close modal, go back to page 1, reload the table, and show SweetAlert2 success!
            addModal.hide();
            currentPage = 1;
            await refreshMembersFromServer(false);

            Swal.fire({
                icon: "success",
                title: "Member Added!",
                text: result.message || (name + " has been added to the loyalty system."),
                confirmButtonColor: "#D95D39",
                timer: 2500,
                timerProgressBar: true
            });
        } catch (error) {
            Swal.fire({
                icon: "error",
                title: "Request Failed",
                text: error.message || "Network error while creating member.",
                confirmButtonColor: "#D95D39"
            });
        } finally {
            // Step 9: Always restore the submit button back to normal.
            submitBtn.disabled = false;
            spinner.classList.add("d-none");
            submitText.textContent = "Create member";
        }
    });


    // =========================================================================
    // PART 8: EDIT MEMBER MODAL
    // Flow: Load details -> Validate -> SweetAlert2 Double Confirm -> POST /Members/Edit -> SweetAlert2 Success
    // =========================================================================
    var editForm = document.getElementById("editMemberForm");

    // Put a member's existing values into the Edit modal inputs.
    function fillEditForm(member) {
        var tierSelect = document.getElementById("editTier");
        var statusSelect = document.getElementById("editAccountStatus");

        // Remove any temporary tier option added from a previous edit.
        for (var i = tierSelect.options.length - 1; i >= 0; i--) {
            if (tierSelect.options[i].getAttribute("data-custom-tier") === "yes") {
                tierSelect.remove(i);
            }
        }

        document.getElementById("editId").value = member.id;
        setElementText("editMetaUserId", member.userId ? member.userId : "ID #" + member.id);
        setElementText("editMetaJoined", formatReadableDate(member.registerTime));

        document.getElementById("editName").value = member.name || "";
        document.getElementById("editPhone").value = member.phoneNumber || "";
        document.getElementById("editEmail").value = member.email || "";
        document.getElementById("editBirthDate").value = convertToDateInput(member.birthDate);

        // Select Active or Deactive in the Status dropdown.
        var currentStatus = String(member.accountStatus || "").trim().toLowerCase();
        if (currentStatus === "deactive") {
            statusSelect.value = "Deactive";
        } else {
            statusSelect.value = "Active";
        }

        // Select the member's Tier (add it temporarily if it is a custom tier name).
        var currentTier = (member.tier || "Bronze").trim();
        var foundTierOption = false;
        for (var j = 0; j < tierSelect.options.length; j++) {
            if (tierSelect.options[j].value.toLowerCase() === currentTier.toLowerCase()) {
                tierSelect.value = tierSelect.options[j].value;
                foundTierOption = true;
                break;
            }
        }
        if (!foundTierOption && currentTier !== "") {
            var newOption = document.createElement("option");
            newOption.value = currentTier;
            newOption.textContent = currentTier;
            newOption.setAttribute("data-custom-tier", "yes");
            tierSelect.appendChild(newOption);
            tierSelect.value = currentTier;
        }

        // Always start with an empty "New Password" box (blank means keep current password).
        var newPasswordBox = document.getElementById("editNewPassword");
        newPasswordBox.value = "";
        newPasswordBox.type = "password";
    }

    // Open the Edit modal and fetch the latest member record from GET /Members/Details/{id}.
    async function openEditMemberModal(memberId) {
        clearFormErrors(editForm, "editFormAlert");
        var submitBtn = document.getElementById("editMemberSubmitBtn");

        // Step 1: Pre-fill with cached row data if available, then show loading spinner while checking API.
        var cachedMember = findMemberInList(memberId);
        if (cachedMember) {
            fillEditForm(cachedMember);
        }

        showElement("editLoadingState", true);
        showElement("editFormFields", false);
        submitBtn.disabled = true;
        editModal.show();

        try {
            // Step 2: Fetch fresh details from MembersController.Details.
            var response = await fetch("/Members/Details/" + memberId, {
                method: "GET",
                headers: { "Accept": "application/json" },
                cache: "no-store"
            });

            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            var result = await response.json();
            if (response.ok && result.success && result.member) {
                fillEditForm(result.member);
            } else if (!cachedMember) {
                editModal.hide();
                Swal.fire({
                    icon: "error",
                    title: "Unable to Load Member",
                    text: result.message || "Could not load member details for editing.",
                    confirmButtonColor: "#D95D39"
                });
                return;
            }
        } catch (err) {
            if (!cachedMember) {
                editModal.hide();
                Swal.fire({
                    icon: "error",
                    title: "Unable to Load Member",
                    text: "Failed to reach the server. Please try again.",
                    confirmButtonColor: "#D95D39"
                });
                return;
            }
        } finally {
            // Step 3: Hide loading spinner and show the editable form fields.
            showElement("editLoadingState", false);
            showElement("editFormFields", true);
            submitBtn.disabled = false;
        }
    }

    editForm.addEventListener("submit", async function (event) {
        // Step 1: Stop normal browser form submit.
        event.preventDefault();
        clearFormErrors(editForm, "editFormAlert");

        // Step 2: Read all edited input values.
        var name = document.getElementById("editName").value.trim();
        var phone = document.getElementById("editPhone").value.trim();
        var email = document.getElementById("editEmail").value.trim();
        var status = document.getElementById("editAccountStatus").value;
        var newPassword = document.getElementById("editNewPassword").value;

        // Step 3: Validate inputs (NewPassword is optional, but if typed must be >= 6 characters).
        var isFormValid = true;
        if (name === "") {
            showFieldError(editForm, "Name", "Full name is required.");
            isFormValid = false;
        }
        if (phone === "") {
            showFieldError(editForm, "PhoneNumber", "Phone number is required.");
            isFormValid = false;
        } else if (!isPhoneValid(phone)) {
            showFieldError(editForm, "PhoneNumber", "Enter a valid phone number (7-25 digits).");
            isFormValid = false;
        }
        if (email === "") {
            showFieldError(editForm, "Email", "Email address is required.");
            isFormValid = false;
        } else if (!isEmailValid(email)) {
            showFieldError(editForm, "Email", "Enter a valid email address.");
            isFormValid = false;
        }
        if (newPassword !== "" && newPassword.length < 6) {
            showFieldError(editForm, "NewPassword", "New password must be at least 6 characters.");
            isFormValid = false;
        }

        if (!isFormValid) {
            return;
        }

        // Step 4: Ask SweetAlert2 double confirmation before saving changes.
        var confirmResult = await Swal.fire({
            icon: "question",
            title: "Save member changes?",
            text: "Update " + name + " (" + phone + ") — Status: " + status + "?",
            showCancelButton: true,
            confirmButtonColor: "#D95D39",
            cancelButtonColor: "#6B7280",
            confirmButtonText: "Yes, save changes",
            cancelButtonText: "Cancel"
        });

        if (!confirmResult.isConfirmed) {
            return; // Admin clicked Cancel.
        }

        // Step 5: Disable Save button and show loading spinner.
        var submitBtn = document.getElementById("editMemberSubmitBtn");
        var spinner = document.getElementById("editMemberSpinner");
        var submitText = document.getElementById("editMemberSubmitText");

        submitBtn.disabled = true;
        spinner.classList.remove("d-none");
        submitText.textContent = "Saving...";

        try {
            // Step 6: Send the edited form to POST /Members/Edit.
            var formData = new FormData(editForm);
            var response = await fetch("/Members/Edit", {
                method: "POST",
                body: formData,
                headers: { "Accept": "application/json" }
            });

            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            var result = await response.json();

            // Step 7: Show error if saving failed.
            if (!response.ok || !result.success) {
                showServerErrors(editForm, "editFormAlert", result);
                if (!result.errors) {
                    Swal.fire({
                        icon: "error",
                        title: "Could Not Save Changes",
                        text: result.message || "Unable to update member. Please try again.",
                        confirmButtonColor: "#D95D39"
                    });
                }
                return;
            }

            // Step 8: Success! Close modal, refresh table, and show SweetAlert2 success alert!
            editModal.hide();
            await refreshMembersFromServer(false);

            Swal.fire({
                icon: "success",
                title: "Member Updated!",
                text: result.message || ("Changes saved for " + name + "."),
                confirmButtonColor: "#D95D39",
                timer: 2500,
                timerProgressBar: true
            });
        } catch (error) {
            Swal.fire({
                icon: "error",
                title: "Request Failed",
                text: error.message || "Network error while saving changes.",
                confirmButtonColor: "#D95D39"
            });
        } finally {
            // Step 9: Restore Save button back to normal.
            submitBtn.disabled = false;
            spinner.classList.add("d-none");
            submitText.textContent = "Save changes";
        }
    });


    // =========================================================================
    // PART 9: CONNECT ALL BUTTONS, INPUTS, AND CLICK EVENTS
    // =========================================================================

    // 1. Search box typing -> filter table right away.
    var searchInput = document.getElementById("memberSearchInput");
    var clearSearchBtn = document.getElementById("memberSearchClearBtn");

    searchInput.addEventListener("input", function () {
        searchText = searchInput.value;
        showElement("memberSearchClearBtn", searchText.length > 0);
        currentPage = 1;
        renderMembersTable();
    });

    // 2. Clear search (X) button inside search box.
    clearSearchBtn.addEventListener("click", function () {
        searchInput.value = "";
        searchText = "";
        showElement("memberSearchClearBtn", false);
        currentPage = 1;
        renderMembersTable();
        searchInput.focus();
    });

    // 3. Status filter buttons (All / Active / Deactive).
    var statusButtons = document.querySelectorAll(".member-status-filter");
    for (var s = 0; s < statusButtons.length; s++) {
        statusButtons[s].addEventListener("click", function () {
            selectedStatus = this.getAttribute("data-status");
            currentPage = 1;

            // Highlight only the clicked button.
            for (var k = 0; k < statusButtons.length; k++) {
                statusButtons[k].classList.remove("is-active-brand");
            }
            this.classList.add("is-active-brand");

            renderMembersTable();
        });
    }

    // 4. "Clear search & filters" button inside the "No members found" empty state.
    document.getElementById("resetMemberFiltersBtn").addEventListener("click", function () {
        searchInput.value = "";
        searchText = "";
        showElement("memberSearchClearBtn", false);
        selectedStatus = "all";
        currentPage = 1;

        for (var k = 0; k < statusButtons.length; k++) {
            if (statusButtons[k].getAttribute("data-status") === "all") {
                statusButtons[k].classList.add("is-active-brand");
            } else {
                statusButtons[k].classList.remove("is-active-brand");
            }
        }
        renderMembersTable();
    });

    // 5. Table row buttons ("Detail" and "Edit") using one click listener on <tbody>.
    document.getElementById("membersTableBody").addEventListener("click", function (event) {
        var clickedBtn = event.target.closest("button[data-action]");
        if (!clickedBtn) {
            return;
        }

        var memberId = Number(clickedBtn.getAttribute("data-id"));
        var action = clickedBtn.getAttribute("data-action");

        if (action === "detail") {
            openDetailPopup(memberId);
        } else if (action === "edit") {
            openEditMemberModal(memberId);
        }
    });

    // 6. Click anywhere on the Member Detail popup to close it (unless highlighting text).
    var detailCard = detailModalElement.querySelector(".member-detail-dismiss-surface");
    detailCard.addEventListener("click", function (event) {
        if (event.target.closest("[data-bs-dismiss]")) {
            return; // Let the top-right X button close normally.
        }
        var highlightedText = window.getSelection ? window.getSelection().toString() : "";
        if (highlightedText.length > 0) {
            return; // Do not close if the admin is copying a phone number or email.
        }
        detailModal.hide();
    });

    // 7. Pagination button clicks (Prev, 1, 2, ..., Next).
    document.getElementById("membersPaginationButtons").addEventListener("click", function (event) {
        var pageBtn = event.target.closest("button[data-page]");
        if (!pageBtn || pageBtn.disabled) {
            return;
        }
        currentPage = Number(pageBtn.getAttribute("data-page"));
        renderMembersTable();
    });

    // 8. Password show/hide eye buttons inside Add and Edit modals.
    var eyeButtons = document.querySelectorAll(".member-eye-toggle");
    for (var e = 0; e < eyeButtons.length; e++) {
        eyeButtons[e].addEventListener("click", function () {
            var targetInputId = this.getAttribute("data-target");
            var passwordInput = document.getElementById(targetInputId);
            if (passwordInput.type === "password") {
                passwordInput.type = "text";
                this.setAttribute("aria-label", "Hide password");
            } else {
                passwordInput.type = "password";
                this.setAttribute("aria-label", "Show password");
            }
        });
    }

    // 9. Focus the Name input automatically when the Add Member modal finishes opening.
    addModalElement.addEventListener("shown.bs.modal", function () {
        document.getElementById("addName").focus();
    });

    // 10. Connect "+ Add member", "Refresh", and "Retry" buttons.
    document.getElementById("openAddMemberBtn").addEventListener("click", openAddMemberModal);
    document.getElementById("emptyAddMemberBtn").addEventListener("click", openAddMemberModal);
    document.getElementById("membersRefreshBtn").addEventListener("click", function () {
        refreshMembersFromServer(true);
    });
    document.getElementById("membersRetryBtn").addEventListener("click", function () {
        refreshMembersFromServer(true);
    });

    // 11. Draw the table for the first time right when the page opens!
    renderMembersTable();
});
