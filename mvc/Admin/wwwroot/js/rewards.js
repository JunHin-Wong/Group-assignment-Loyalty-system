// =============================================================================
// rewards.js — Beginner-friendly interactions for Rewards & Vouchers (A3 & A4*)
//
// What this file does (step by step):
//   PART 1: Refresh button -> disable button, spin icon, reload via /Rewards/Refresh
//   PART 2: Live search -> filter table rows instantly as you type (no Search button)
//   PART 3: Detail button -> open #rewardDetailModal (same style as Point records)
//   PART 4: Edit buttons -> fill Edit Voucher / Edit Reward modals (with current image)
//   PART 5: Image picker preview -> preview chosen image immediately in Add/Edit Reward
//   PART 6: SweetAlert2 double-confirmation when adding a Voucher or Reward
//   PART 7: Edit submit spinner + SweetAlert2 confirmation before deleting a Reward
// =============================================================================

document.addEventListener("DOMContentLoaded", function () {

    // Helper: safely put text into an element by id.
    function setText(elementId, value) {
        var el = document.getElementById(elementId);
        if (el) {
            el.textContent = value || "—";
        }
    }

    // Helper: disable submit button and show spinner to prevent double submissions.
    function showFormSubmitting(form, loadingLabel) {
        var btn = form.querySelector(".js-submit-btn");
        var spinner = form.querySelector(".js-submit-spinner");
        var textSpan = form.querySelector(".js-submit-text");

        if (btn) {
            btn.disabled = true;
        }
        if (spinner) {
            spinner.classList.remove("d-none");
        }
        if (textSpan && loadingLabel) {
            textSpan.textContent = loadingLabel;
        }
    }

    // Helper: show or hide a preview <img> inside Add/Edit Reward modals.
    function updateImagePreview(imgId, emptyId, captionId, srcUrl, captionText) {
        var img = document.getElementById(imgId);
        var emptyBox = document.getElementById(emptyId);
        var caption = document.getElementById(captionId);

        if (!img || !emptyBox) {
            return;
        }

        if (srcUrl) {
            img.src = srcUrl;
            img.classList.remove("d-none");
            emptyBox.classList.add("d-none");
            if (caption) {
                caption.textContent = captionText || "Current reward image";
            }
        } else {
            img.src = "";
            img.classList.add("d-none");
            emptyBox.classList.remove("d-none");
            if (caption) {
                caption.textContent = captionText || "No image uploaded yet";
            }
        }
    }

    // =========================================================================
    // PART 1: REFRESH BUTTON (spins icon, opens /Rewards/Refresh for SweetAlert2)
    // =========================================================================
    var refreshBtn = document.getElementById("rewardsRefreshBtn");
    var refreshIcon = document.getElementById("rewardsRefreshIcon");
    var refreshBtnText = document.getElementById("rewardsRefreshBtnText");

    if (refreshBtn) {
        refreshBtn.addEventListener("click", function () {
            var refreshUrl = refreshBtn.getAttribute("data-refresh-url") || "/Rewards/Refresh";

            refreshBtn.disabled = true;
            if (refreshIcon) {
                refreshIcon.classList.add("dashboard-spin");
            }
            if (refreshBtnText) {
                refreshBtnText.textContent = "Refreshing...";
            }

            window.location.href = refreshUrl;
        });
    }

    // =========================================================================
    // PART 2: LIVE SEARCH (filters rows as you type — no Search button needed)
    // =========================================================================
    var searchInput = document.getElementById("rewardsLiveSearchInput");
    var searchClearBtn = document.getElementById("rewardsLiveSearchClear");
    var resetSearchBtn = document.getElementById("rewardsResetSearchBtn");
    var resultsBadge = document.getElementById("rewardsResultsBadge");
    var tableWrapper = document.getElementById("rewardsTableWrapper");
    var emptySearchBox = document.getElementById("rewardsEmptySearch");
    var rows = document.querySelectorAll(".rewards-searchable-row");

    function runLiveSearch() {
        if (!searchInput) {
            return;
        }

        var keyword = searchInput.value.trim().toLowerCase();

        if (searchClearBtn) {
            if (keyword.length > 0) {
                searchClearBtn.classList.remove("d-none");
            } else {
                searchClearBtn.classList.add("d-none");
            }
        }

        // Only filter if there are table rows rendered on this tab.
        if (rows.length === 0) {
            return;
        }

        var visibleCount = 0;
        for (var i = 0; i < rows.length; i++) {
            var rowText = (rows[i].getAttribute("data-search") || "").toLowerCase();
            if (keyword === "" || rowText.indexOf(keyword) !== -1) {
                rows[i].classList.remove("d-none");
                visibleCount++;
            } else {
                rows[i].classList.add("d-none");
            }
        }

        // Update the results badge text (e.g. "2 of 6 matched" or "6 vouchers").
        if (resultsBadge) {
            var singular = resultsBadge.getAttribute("data-singular") || "item";
            var plural = resultsBadge.getAttribute("data-plural") || "items";
            if (keyword.length > 0) {
                resultsBadge.textContent = visibleCount + " of " + rows.length + " matched";
            } else {
                resultsBadge.textContent = rows.length + " " + (rows.length === 1 ? singular : plural);
            }
        }

        // Show "No matching ..." empty state if 0 rows match the search keyword.
        if (tableWrapper && emptySearchBox) {
            if (visibleCount === 0) {
                tableWrapper.classList.add("d-none");
                emptySearchBox.classList.remove("d-none");
            } else {
                tableWrapper.classList.remove("d-none");
                emptySearchBox.classList.add("d-none");
            }
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", runLiveSearch);
    }

    function clearLiveSearch() {
        if (searchInput) {
            searchInput.value = "";
            searchInput.focus();
            runLiveSearch();
        }
    }

    if (searchClearBtn) {
        searchClearBtn.addEventListener("click", clearLiveSearch);
    }
    if (resetSearchBtn) {
        resetSearchBtn.addEventListener("click", clearLiveSearch);
    }

    // =========================================================================
    // PART 3: DETAIL MODAL (same style as Point Records Detail Modal)
    // =========================================================================
    var detailModalElement = document.getElementById("rewardDetailModal");
    if (detailModalElement) {
        var detailModal = new bootstrap.Modal(detailModalElement);
        var detailButtons = document.querySelectorAll(".rewards-detail-btn");

        for (var d = 0; d < detailButtons.length; d++) {
            detailButtons[d].addEventListener("click", function () {
                var btn = this;
                var kind = btn.getAttribute("data-kind") || "Voucher";
                var id = btn.getAttribute("data-id") || "";
                var name = btn.getAttribute("data-name") || "Item Detail";
                var status = btn.getAttribute("data-status") || "Active";
                var isExpired = btn.getAttribute("data-expired") === "true";
                var valueLabel = btn.getAttribute("data-value-label") || "Value";
                var valueText = btn.getAttribute("data-value") || "—";
                var expiry = btn.getAttribute("data-expiry") || "—";
                var created = btn.getAttribute("data-created") || "—";
                var desc = btn.getAttribute("data-desc") || "—";
                var code = btn.getAttribute("data-code") || "—";
                var imageUrl = btn.getAttribute("data-image") || "";

                setText("rewardDetailAvatar", kind === "Reward" ? "R" : "V");
                setText("rewardDetailModalLabel", name);
                setText("rewardDetailRecordNum", id ? kind + " #" + id : kind);
                setText("rewardDetailType", kind);
                setText("rewardDetailValueLabel", valueLabel);
                setText("rewardDetailValue", valueText);
                setText("rewardDetailExpiry", expiry);
                setText("rewardDetailCreated", created);
                setText("rewardDetailDesc", desc);
                setText("rewardDetailCode", code);

                var statusBadge = document.getElementById("rewardDetailStatusBadge");
                if (statusBadge) {
                    statusBadge.textContent = status;
                    statusBadge.className = isExpired
                        ? "members-status-pill is-deactive"
                        : "members-status-pill is-active";
                }

                // Show reward image at top of Detail modal if available.
                var imgWrap = document.getElementById("rewardDetailImgWrap");
                var imgEl = document.getElementById("rewardDetailImg");
                if (imgWrap && imgEl) {
                    if (imageUrl) {
                        imgEl.src = imageUrl;
                        imgEl.onerror = function () {
                            imgWrap.classList.add("d-none");
                        };
                        imgWrap.classList.remove("d-none");
                    } else {
                        imgEl.src = "";
                        imgWrap.classList.add("d-none");
                    }
                }

                detailModal.show();
            });
        }

        // Click anywhere inside the Detail modal card to close (same as Point records).
        var modalCard = detailModalElement.querySelector(".member-detail-dismiss-surface");
        if (modalCard) {
            modalCard.addEventListener("click", function () {
                detailModal.hide();
            });
        }
    }

    // =========================================================================
    // PART 4: EDIT VOUCHER & EDIT REWARD MODALS (pre-fill from data-* attributes)
    // =========================================================================
    var editVoucherModalEl = document.getElementById("editVoucherModal");
    if (editVoucherModalEl) {
        var editVoucherModal = new bootstrap.Modal(editVoucherModalEl);
        var editVoucherButtons = document.querySelectorAll(".edit-voucher-btn");

        for (var v = 0; v < editVoucherButtons.length; v++) {
            editVoucherButtons[v].addEventListener("click", function () {
                var btn = this;
                document.getElementById("editVoucherId").value = btn.getAttribute("data-id") || "";
                setText("editVoucherMetaId", "#" + (btn.getAttribute("data-id") || "0"));
                document.getElementById("editVoucherName").value = btn.getAttribute("data-name") || "";
                document.getElementById("editVoucherDesc").value = btn.getAttribute("data-desc") || "";
                document.getElementById("editVoucherDiscount").value = btn.getAttribute("data-discount") || "";
                document.getElementById("editVoucherExpiry").value = btn.getAttribute("data-expiry") || "";
                document.getElementById("editVoucherStatus").value = btn.getAttribute("data-status") || "Active";

                editVoucherModal.show();
            });
        }
    }

    var editRewardModalEl = document.getElementById("editRewardModal");
    if (editRewardModalEl) {
        var editRewardModal = new bootstrap.Modal(editRewardModalEl);
        var editRewardButtons = document.querySelectorAll(".edit-reward-btn");

        for (var r = 0; r < editRewardButtons.length; r++) {
            editRewardButtons[r].addEventListener("click", function () {
                var btn = this;
                var imgUrl = btn.getAttribute("data-image") || "";
                var imgName = btn.getAttribute("data-image-name") || "";

                document.getElementById("editRewardId").value = btn.getAttribute("data-id") || "";
                setText("editRewardMetaId", "#" + (btn.getAttribute("data-id") || "0"));
                document.getElementById("editRewardName").value = btn.getAttribute("data-name") || "";
                document.getElementById("editRewardDesc").value = btn.getAttribute("data-desc") || "";
                document.getElementById("editRewardPoints").value = btn.getAttribute("data-points") || "1";
                document.getElementById("editRewardExpiry").value = btn.getAttribute("data-expiry") || "";
                document.getElementById("editRewardStatus").value = btn.getAttribute("data-status") || "Active";

                // Reset file input and show the reward's current image!
                var fileInput = document.getElementById("editRewardImageFile");
                if (fileInput) {
                    fileInput.value = "";
                }
                var caption = imgUrl ? ("Current: " + (imgName || "reward image")) : "No image uploaded yet";
                updateImagePreview("editRewardPreviewImg", "editRewardPreviewEmpty", "editRewardPreviewCaption", imgUrl, caption);

                // If the image URL fails to load, gracefully fall back to the No Img box.
                var editImgEl = document.getElementById("editRewardPreviewImg");
                if (editImgEl) {
                    editImgEl.onerror = function () {
                        updateImagePreview("editRewardPreviewImg", "editRewardPreviewEmpty", "editRewardPreviewCaption", "", "No image uploaded yet");
                    };
                }

                editRewardModal.show();
            });
        }
    }

    // =========================================================================
    // PART 5: STATUS <-> EXPIRY DATE SYNC (matches backend API expiry behavior)
    // =========================================================================
    function formatDateInput(dateObj) {
        var year = dateObj.getFullYear();
        var month = String(dateObj.getMonth() + 1).padStart(2, "0");
        var day = String(dateObj.getDate()).padStart(2, "0");
        return year + "-" + month + "-" + day;
    }

    function wireStatusAndExpirySync(statusId, expiryId) {
        var statusSelect = document.getElementById(statusId);
        var expiryInput = document.getElementById(expiryId);

        if (!statusSelect || !expiryInput) {
            return;
        }

        // When Status changes, make sure Expiry Date matches (Expired -> yesterday, Active -> +30 days).
        statusSelect.addEventListener("change", function () {
            var today = new Date();
            today.setHours(0, 0, 0, 0);
            var todayStr = formatDateInput(today);

            if (statusSelect.value === "Expired") {
                if (!expiryInput.value || expiryInput.value >= todayStr) {
                    var yesterday = new Date(today);
                    yesterday.setDate(yesterday.getDate() - 1);
                    expiryInput.value = formatDateInput(yesterday);
                }
            } else {
                if (!expiryInput.value || expiryInput.value < todayStr) {
                    var nextMonth = new Date(today);
                    nextMonth.setDate(nextMonth.getDate() + 30);
                    expiryInput.value = formatDateInput(nextMonth);
                }
            }
        });

        // When Expiry Date changes, update the Status dropdown automatically.
        expiryInput.addEventListener("change", function () {
            if (!expiryInput.value) {
                return;
            }
            var today = new Date();
            today.setHours(0, 0, 0, 0);
            var todayStr = formatDateInput(today);

            if (expiryInput.value < todayStr) {
                statusSelect.value = "Expired";
            } else {
                statusSelect.value = "Active";
            }
        });
    }

    wireStatusAndExpirySync("addVoucherStatus", "addVoucherExpiry");
    wireStatusAndExpirySync("editVoucherStatus", "editVoucherExpiry");
    wireStatusAndExpirySync("addRewardStatus", "addRewardExpiry");
    wireStatusAndExpirySync("editRewardStatus", "editRewardExpiry");

    // =========================================================================
    // PART 6: LIVE IMAGE FILE PREVIEW (for Add Reward & Edit Reward file pickers)
    // =========================================================================
    function wireImageFilePreview(inputId, imgId, emptyId, captionId) {
        var fileInput = document.getElementById(inputId);
        if (!fileInput) {
            return;
        }

        fileInput.addEventListener("change", function () {
            if (fileInput.files && fileInput.files[0]) {
                var selectedFile = fileInput.files[0];
                var reader = new FileReader();
                reader.onload = function (e) {
                    updateImagePreview(imgId, emptyId, captionId, e.target.result, "New image: " + selectedFile.name);
                };
                reader.readAsDataURL(selectedFile);
            }
        });
    }

    wireImageFilePreview("addRewardImageFile", "addRewardPreviewImg", "addRewardPreviewEmpty", "addRewardPreviewCaption");
    wireImageFilePreview("editRewardImageFile", "editRewardPreviewImg", "editRewardPreviewEmpty", "editRewardPreviewCaption");

    // Reset Add Reward image preview whenever the Add Reward modal is opened fresh.
    var addRewardModalEl = document.getElementById("addRewardModal");
    if (addRewardModalEl) {
        addRewardModalEl.addEventListener("show.bs.modal", function () {
            var addFile = document.getElementById("addRewardImageFile");
            if (addFile) {
                addFile.value = "";
            }
            updateImagePreview("addRewardPreviewImg", "addRewardPreviewEmpty", "addRewardPreviewCaption", "", "No image chosen");
        });
    }

    // =========================================================================
    // PART 6: SWEETALERT2 DOUBLE-CONFIRMATION BEFORE ADDING VOUCHER OR REWARD
    // =========================================================================
    var addVoucherForm = document.getElementById("addVoucherForm");
    if (addVoucherForm) {
        addVoucherForm.addEventListener("submit", function (event) {
            event.preventDefault();

            // Step 1: Run normal browser required-field checks first.
            if (!addVoucherForm.checkValidity()) {
                addVoucherForm.reportValidity();
                return;
            }

            var name = document.getElementById("addVoucherName").value.trim();
            var discount = document.getElementById("addVoucherDiscount").value.trim();
            var expiry = document.getElementById("addVoucherExpiry").value;

            // Step 2: Ask SweetAlert2 double-confirmation before creating.
            Swal.fire({
                icon: "question",
                title: "Add this voucher?",
                text: "Create \"" + name + "\" (" + discount + ", expires " + expiry + ")?",
                showCancelButton: true,
                confirmButtonColor: "#D95D39",
                cancelButtonColor: "#6B7280",
                confirmButtonText: "Yes, add voucher"
            }).then(function (result) {
                if (result.isConfirmed) {
                    showFormSubmitting(addVoucherForm, "Adding...");
                    addVoucherForm.submit();
                }
            });
        });
    }

    var addRewardForm = document.getElementById("addRewardForm");
    if (addRewardForm) {
        addRewardForm.addEventListener("submit", function (event) {
            event.preventDefault();

            if (!addRewardForm.checkValidity()) {
                addRewardForm.reportValidity();
                return;
            }

            var name = document.getElementById("addRewardName").value.trim();
            var points = document.getElementById("addRewardPoints").value;
            var expiry = document.getElementById("addRewardExpiry").value;

            Swal.fire({
                icon: "question",
                title: "Add this reward?",
                text: "Create \"" + name + "\" (" + points + " pts, expires " + expiry + ")?",
                showCancelButton: true,
                confirmButtonColor: "#D95D39",
                cancelButtonColor: "#6B7280",
                confirmButtonText: "Yes, add reward"
            }).then(function (result) {
                if (result.isConfirmed) {
                    showFormSubmitting(addRewardForm, "Adding...");
                    addRewardForm.submit();
                }
            });
        });
    }

    // =========================================================================
    // PART 7: EDIT SUBMIT SPINNER & DELETE REWARD SWEETALERT2 CONFIRMATION
    // =========================================================================
    var editVoucherForm = document.getElementById("editVoucherForm");
    if (editVoucherForm) {
        editVoucherForm.addEventListener("submit", function () {
            showFormSubmitting(editVoucherForm, "Saving...");
        });
    }

    var editRewardForm = document.getElementById("editRewardForm");
    if (editRewardForm) {
        editRewardForm.addEventListener("submit", function () {
            showFormSubmitting(editRewardForm, "Saving...");
        });
    }

    var deleteButtons = document.querySelectorAll(".delete-reward-btn");
    var deleteForm = document.getElementById("deleteRewardForm");
    var deleteIdInput = document.getElementById("deleteRewardIdInput");

    for (var k = 0; k < deleteButtons.length; k++) {
        deleteButtons[k].addEventListener("click", function () {
            var rewardId = this.getAttribute("data-id") || "";
            var rewardName = this.getAttribute("data-name") || "this reward";

            Swal.fire({
                icon: "warning",
                title: "Delete reward?",
                text: "Are you sure you want to delete \"" + rewardName + "\"? This cannot be undone.",
                showCancelButton: true,
                confirmButtonColor: "#DC2626",
                cancelButtonColor: "#6B7280",
                confirmButtonText: "Yes, delete"
            }).then(function (result) {
                if (result.isConfirmed && deleteForm && deleteIdInput) {
                    deleteIdInput.value = rewardId;
                    deleteForm.submit();
                }
            });
        });
    }
});
