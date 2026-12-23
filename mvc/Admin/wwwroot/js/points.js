// =============================================================================
// points.js — Simple interactions for the Admin "Point records" page (A2)
//
// What this file does (step by step):
//   PART 1: Refresh button -> disable button, spin icon, then open /Points/Refresh
//   PART 2: Search form -> disable Search button & show spinner while submitting
//   PART 3: Detail button -> fill #pointDetailModal from row data-* attributes
//           and close when clicking anywhere, clicking X, or pressing Esc
// =============================================================================

document.addEventListener("DOMContentLoaded", function () {

    // =========================================================================
    // PART 1: REFRESH BUTTON LOADING SPINNER (prevents double clicks)
    // =========================================================================
    var refreshBtn = document.getElementById("pointsRefreshBtn");
    var refreshIcon = document.getElementById("pointsRefreshIcon");
    var refreshBtnText = document.getElementById("pointsRefreshBtnText");

    if (refreshBtn) {
        refreshBtn.addEventListener("click", function () {
            var refreshUrl = refreshBtn.getAttribute("data-refresh-url") || "/Points/Refresh";

            // Disable the button and spin the icon so the user knows fresh data is loading.
            refreshBtn.disabled = true;
            if (refreshIcon) {
                refreshIcon.classList.add("dashboard-spin");
            }
            if (refreshBtnText) {
                refreshBtnText.textContent = "Refreshing...";
            }

            // Navigate to PointsController.Refresh -> reloads data and triggers SweetAlert2.
            window.location.href = refreshUrl;
        });
    }

    // =========================================================================
    // PART 2: SEARCH FORM SUBMIT SPINNER (prevents double submit)
    // =========================================================================
    var searchForm = document.getElementById("pointsSearchForm");
    var searchBtn = document.getElementById("pointsSearchBtn");
    var searchSpinner = document.getElementById("pointsSearchSpinner");
    var searchBtnText = document.getElementById("pointsSearchBtnText");

    if (searchForm && searchBtn) {
        searchForm.addEventListener("submit", function () {
            searchBtn.disabled = true;
            if (searchSpinner) {
                searchSpinner.classList.remove("d-none");
            }
            if (searchBtnText) {
                searchBtnText.textContent = "Searching...";
            }
        });
    }

    // =========================================================================
    // PART 3: POINT RECORD DETAIL MODAL (click Detail button on any table row)
    // =========================================================================
    var detailModalElement = document.getElementById("pointDetailModal");
    if (!detailModalElement) {
        return;
    }

    var detailModal = new bootstrap.Modal(detailModalElement);

    // Helper: safely put text inside an element by its id.
    function setText(elementId, value) {
        var el = document.getElementById(elementId);
        if (el) {
            el.textContent = value || "—";
        }
    }

    // Connect click event to every "Detail" button rendered in the table.
    var detailButtons = document.querySelectorAll(".points-detail-btn");
    for (var i = 0; i < detailButtons.length; i++) {
        detailButtons[i].addEventListener("click", function () {
            var btn = this;

            // Step 1: Read the record fields stored in data-* attributes on this button.
            var id = btn.getAttribute("data-id") || "";
            var avatar = btn.getAttribute("data-avatar") || "C";
            var customer = btn.getAttribute("data-customer") || "Unknown Customer";
            var phone = btn.getAttribute("data-phone") || "—";
            var pointsBadge = btn.getAttribute("data-points-badge") || "+0 pts";
            var pointsDetail = btn.getAttribute("data-points-detail") || "+0 points";
            var isNegative = btn.getAttribute("data-points-negative") === "true";
            var staff = btn.getAttribute("data-staff") || "—";
            var merchant = btn.getAttribute("data-merchant") || "—";
            var dateText = btn.getAttribute("data-date") || "—";
            var description = btn.getAttribute("data-description") || "—";
            var recordId = btn.getAttribute("data-record-id") || "—";

            // Step 2: Fill every label inside the Detail modal.
            setText("pointDetailAvatar", avatar);
            setText("pointDetailModalLabel", customer);
            setText("pointDetailPointsBadge", pointsBadge);
            setText("pointDetailRecordNum", id ? "Record #" + id : "Point Assignment Record");
            setText("pointDetailPhone", phone);
            setText("pointDetailPoints", pointsDetail);

            var modalBadge = document.getElementById("pointDetailPointsBadge");
            if (modalBadge) {
                modalBadge.className = isNegative ? "points-badge is-negative" : "points-badge";
            }

            var modalPointsText = document.getElementById("pointDetailPoints");
            if (modalPointsText) {
                modalPointsText.className = isNegative
                    ? "member-detail-value points-detail-negative"
                    : "member-detail-value points-detail-highlight";
            }
            setText("pointDetailStaff", staff);
            setText("pointDetailMerchant", merchant);
            setText("pointDetailDate", dateText);
            setText("pointDetailDescription", description);
            setText("pointDetailRecordId", recordId);

            // Step 3: Show the Bootstrap modal.
            detailModal.show();
        });
    }

    // Close the Detail popup when clicking anywhere inside the modal card (same as Members page).
    var modalCard = detailModalElement.querySelector(".member-detail-dismiss-surface");
    if (modalCard) {
        modalCard.addEventListener("click", function () {
            detailModal.hide();
        });
    }
});
