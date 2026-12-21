(function () {
    "use strict";

    const dataElement = document.getElementById("dashboard-initial-data");
    if (!dataElement || typeof Chart === "undefined") {
        return;
    }

    let currentData = JSON.parse(dataElement.textContent || "{}");
    let memberMode = "strict"; // "strict" | "grouped"
    let merchantMetric = "records"; // "records" | "points"

    let memberChart = null;
    let rewardChart = null;
    let merchantChart = null;

    // Consistent font across all Chart.js canvases
    Chart.defaults.font.family = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    Chart.defaults.color = "#6B625D";

    // Lightweight Chart.js plugin to draw value labels cleanly above each column bar
    const barValueLabelPlugin = {
        id: "barValueLabels",
        afterDatasetsDraw: function (chart) {
            if (chart.config.type !== "bar") return;
            const ctx = chart.ctx;
            const meta = chart.getDatasetMeta(0);
            if (!meta || !meta.data) return;

            ctx.save();
            ctx.font = '700 12px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.fillStyle = "#241B17";
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";

            meta.data.forEach(function (bar, index) {
                const value = chart.data.datasets[0].data[index];
                if (value !== null && value !== undefined) {
                    ctx.fillText(Number(value).toLocaleString(), bar.x, bar.y - 6);
                }
            });

            ctx.restore();
        }
    };

    function formatPct(value) {
        return Number(value || 0).toFixed(1) + "%";
    }

    function formatTime(dateInput) {
        const d = dateInput ? new Date(dateInput) : new Date();
        if (isNaN(d.getTime())) return new Date().toTimeString().slice(0, 8);
        return d.toTimeString().slice(0, 8);
    }

    function setVisible(id, visible) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle("d-none", !visible);
    }

    function setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    function updateBanners(data) {
        setVisible("dashboardErrorBanner", Boolean(data.hasError));
        if (data.hasError) {
            setText("dashboardErrorMessage", data.errorMessage || "An unexpected error occurred.");
        }

        const warnings = Array.isArray(data.partialWarnings) ? data.partialWarnings : [];
        const showWarnings = warnings.length > 0 && !data.hasError;
        setVisible("dashboardWarningBanner", showWarnings);
        if (showWarnings) {
            setText("dashboardWarningMessage", warnings.join(" "));
        }
    }

    function renderMembersDashboard(data) {
        const m = data.members || {};
        const totalMembers = m.totalMembers || 0;
        const activeCount = m.activeCount || 0;
        const deactiveCount = memberMode === "strict" ? (m.deactiveCount || 0) : (m.groupedDeactiveCount || 0);
        const otherCount = m.otherStatusCount || 0;
        const activePct = memberMode === "strict" ? (m.activePercentage || 0) : (m.groupedActivePercentage || 0);
        const deactivePct = memberMode === "strict" ? (m.deactivePercentage || 0) : (m.groupedDeactivePercentage || 0);

        // Top KPI updates
        setText("kpiTotalMembers", totalMembers.toLocaleString());
        setText("kpiActiveCountPill", activeCount.toLocaleString() + " active");
        setText("kpiActiveMemberPct", formatPct(activePct));
        setText("kpiDeactiveMemberPill", formatPct(deactivePct) + " deactive");
        setText(
            "kpiMemberSub",
            memberMode === "strict"
                ? "Out of " + (m.validStatusTotal || 0).toLocaleString() + " Active/Deactive"
                : "Out of all " + totalMembers.toLocaleString() + " members"
        );

        const hasData = (activeCount + deactiveCount) > 0;
        setVisible("memberChartContent", hasData);
        setVisible("memberEmptyState", !hasData);

        if (!hasData) {
            if (memberChart) {
                memberChart.destroy();
                memberChart = null;
            }
            return;
        }

        setText("memberCenterPct", formatPct(activePct));
        setText("memberActivePctText", formatPct(activePct));
        setText("memberActiveCountText", activeCount.toLocaleString() + " members");
        setText("memberDeactivePctText", formatPct(deactivePct));
        setText("memberDeactiveCountText", deactiveCount.toLocaleString() + " members");
        setText(
            "memberDeactiveDesc",
            memberMode === "strict"
                ? "Deactive accounts"
                : "Deactive + " + otherCount.toLocaleString() + " other"
        );

        const footnoteEl = document.getElementById("memberFootnote");
        if (footnoteEl) {
            if (otherCount > 0) {
                footnoteEl.classList.remove("d-none");
                footnoteEl.innerHTML = memberMode === "strict"
                    ? "Note: <strong>" + otherCount.toLocaleString() + "</strong> record(s) have other/unset status values and are excluded from the strict Active/Deactive ratio above."
                    : "Grouped mode: All <strong>" + otherCount.toLocaleString() + "</strong> other/unset status record(s) are counted under <strong>Deactive</strong> (total " + totalMembers.toLocaleString() + " members).";
            } else {
                footnoteEl.classList.add("d-none");
            }
        }

        const chartData = [activeCount, deactiveCount];
        const chartPcts = [activePct, deactivePct];

        if (memberChart) {
            memberChart.data.datasets[0].data = chartData;
            memberChart.options.plugins.tooltip.callbacks.label = function (ctx) {
                return " " + ctx.label + ": " + Number(ctx.raw).toLocaleString() + " members (" + formatPct(chartPcts[ctx.dataIndex]) + ")";
            };
            memberChart.update();
            return;
        }

        const canvas = document.getElementById("memberStatusChart");
        if (!canvas) return;

        memberChart = new Chart(canvas, {
            type: "doughnut",
            data: {
                labels: ["Active", "Deactive"],
                datasets: [{
                    data: chartData,
                    backgroundColor: ["#2A9D8F", "#D95D39"],
                    hoverBackgroundColor: ["#21867A", "#C24B28"],
                    borderColor: "#FFFFFF",
                    borderWidth: 3,
                    hoverOffset: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                cutout: "68%",
                animation: { duration: 450 },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#241B17",
                        padding: 10,
                        cornerRadius: 8,
                        callbacks: {
                            label: function (ctx) {
                                return " " + ctx.label + ": " + Number(ctx.raw).toLocaleString() + " members (" + formatPct(chartPcts[ctx.dataIndex]) + ")";
                            }
                        }
                    }
                }
            }
        });
    }

    function renderVoucherRewardDashboard(data) {
        const vr = data.vouchersAndRewards || {};
        const total = vr.totalItems || 0;
        const activeCount = vr.activeCount || 0;
        const expiredCount = vr.expiredCount || 0;
        const activePct = vr.activePercentage || 0;
        const expiredPct = vr.expiredPercentage || 0;

        // Top KPI updates
        setText("kpiActiveRewardPct", formatPct(activePct));
        setText("kpiExpiredRewardPill", formatPct(expiredPct) + " expired");
        setText("kpiRewardSub", activeCount + " active \u2022 " + expiredCount + " expired (" + total + " unique)");

        const hasData = total > 0;
        setVisible("rewardChartContent", hasData);
        setVisible("rewardEmptyState", !hasData);

        if (!hasData) {
            if (rewardChart) {
                rewardChart.destroy();
                rewardChart = null;
            }
            return;
        }

        setText("rewardCenterPct", formatPct(activePct));
        setText("rewardActivePctText", formatPct(activePct));
        setText("rewardActiveCountText", activeCount.toLocaleString() + " items");
        setText("rewardExpiredPctText", formatPct(expiredPct));
        setText("rewardExpiredCountText", expiredCount.toLocaleString() + " items");

        // Per-type breakdown bars
        setText("subVoucherTitle", "Vouchers (" + (vr.voucherTotal || 0) + ")");
        setText("subVoucherPct", formatPct(vr.voucherActivePercentage) + " Active");
        setText("subVoucherActiveCount", (vr.voucherActiveCount || 0) + " Active");
        setText("subVoucherExpiredCount", (vr.voucherExpiredCount || 0) + " Expired");
        const vActBar = document.getElementById("subVoucherActiveBar");
        const vExpBar = document.getElementById("subVoucherExpiredBar");
        if (vActBar) vActBar.style.width = (vr.voucherActivePercentage || 0) + "%";
        if (vExpBar) vExpBar.style.width = (vr.voucherExpiredPercentage || 0) + "%";

        setText("subRewardTitle", "Rewards (" + (vr.rewardTotal || 0) + ")");
        setText("subRewardPct", formatPct(vr.rewardActivePercentage) + " Active");
        setText("subRewardActiveCount", (vr.rewardActiveCount || 0) + " Active");
        setText("subRewardExpiredCount", (vr.rewardExpiredCount || 0) + " Expired");
        const rActBar = document.getElementById("subRewardActiveBar");
        const rExpBar = document.getElementById("subRewardExpiredBar");
        if (rActBar) rActBar.style.width = (vr.rewardActivePercentage || 0) + "%";
        if (rExpBar) rExpBar.style.width = (vr.rewardExpiredPercentage || 0) + "%";

        const chartData = [activeCount, expiredCount];
        const chartPcts = [activePct, expiredPct];

        if (rewardChart) {
            rewardChart.data.datasets[0].data = chartData;
            rewardChart.options.plugins.tooltip.callbacks.label = function (ctx) {
                return " " + ctx.label + ": " + Number(ctx.raw).toLocaleString() + " items (" + formatPct(chartPcts[ctx.dataIndex]) + ")";
            };
            rewardChart.update();
            return;
        }

        const canvas = document.getElementById("voucherRewardChart");
        if (!canvas) return;

        rewardChart = new Chart(canvas, {
            type: "doughnut",
            data: {
                labels: ["Active", "Expired"],
                datasets: [{
                    data: chartData,
                    backgroundColor: ["#2A9D8F", "#8A7F78"],
                    hoverBackgroundColor: ["#21867A", "#6B625D"],
                    borderColor: "#FFFFFF",
                    borderWidth: 3,
                    hoverOffset: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                cutout: "68%",
                animation: { duration: 450 },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#241B17",
                        padding: 10,
                        cornerRadius: 8,
                        callbacks: {
                            label: function (ctx) {
                                return " " + ctx.label + ": " + Number(ctx.raw).toLocaleString() + " items (" + formatPct(chartPcts[ctx.dataIndex]) + ")";
                            }
                        }
                    }
                }
            }
        });
    }

    function renderMerchantPointsDashboard(data) {
        const mp = data.merchantPoints || {};
        const totalRecords = mp.totalRecords || 0;
        const totalPoints = mp.totalPointsAssigned || 0;
        const rawList = Array.isArray(mp.merchants) ? mp.merchants : [];

        // Top KPI updates
        setText("kpiTotalPointRecords", totalRecords.toLocaleString());
        setText("kpiTotalMerchantsPill", rawList.length.toLocaleString() + " merchants");
        setText("kpiTotalPointsSub", totalPoints.toLocaleString() + " total points assigned");

        const hasData = totalRecords > 0 && rawList.length > 0;
        setVisible("merchantChartContent", hasData);
        setVisible("merchantEmptyState", !hasData);

        if (!hasData) {
            if (merchantChart) {
                merchantChart.destroy();
                merchantChart = null;
            }
            return;
        }

        const sorted = rawList.slice().sort(function (a, b) {
            if (merchantMetric === "records") {
                return (b.recordCount - a.recordCount) || (b.totalPoints - a.totalPoints);
            }
            return (b.totalPoints - a.totalPoints) || (b.recordCount - a.recordCount);
        });

        const labels = sorted.map(function (item) { return item.merchantId; });
        const values = sorted.map(function (item) {
            return merchantMetric === "records" ? item.recordCount : item.totalPoints;
        });
        const yAxisLabel = merchantMetric === "records" ? "Total Records" : "Total Points";

        const maxVal = Math.max.apply(null, values.concat([1]));
        const suggestedMax = merchantMetric === "records"
            ? Math.ceil(maxVal * 1.18)
            : Math.ceil((maxVal * 1.15) / 100) * 100;

        const tooltipCallbacks = {
            title: function (items) {
                const idx = items[0].dataIndex;
                const entry = sorted[idx];
                if (!entry) return "";
                return entry.merchantName && entry.merchantName !== entry.merchantId
                    ? entry.merchantId + " \u00B7 " + entry.merchantName
                    : entry.merchantId;
            },
            label: function (ctx) {
                const entry = sorted[ctx.dataIndex];
                if (!entry) return "";
                return [
                    " Total Records: " + Number(entry.recordCount).toLocaleString(),
                    " Total Points: " + Number(entry.totalPoints).toLocaleString() + " pts"
                ];
            }
        };

        if (merchantChart) {
            merchantChart.data.labels = labels;
            merchantChart.data.datasets[0].label = yAxisLabel;
            merchantChart.data.datasets[0].data = values;
            merchantChart.options.scales.y.title.text = yAxisLabel;
            merchantChart.options.scales.y.suggestedMax = suggestedMax;
            merchantChart.options.scales.y.ticks.precision = 0;
            merchantChart.options.plugins.tooltip.callbacks = tooltipCallbacks;
            merchantChart.update();
            return;
        }

        const canvas = document.getElementById("merchantPointsChart");
        if (!canvas) return;

        merchantChart = new Chart(canvas, {
            type: "bar",
            data: {
                labels: labels,
                datasets: [{
                    label: yAxisLabel,
                    data: values,
                    backgroundColor: "#D95D39",
                    hoverBackgroundColor: "#C24B28",
                    borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
                    borderSkipped: "bottom",
                    maxBarThickness: 62
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: { top: 24, right: 8, bottom: 4, left: 4 }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#241B17",
                        padding: 12,
                        cornerRadius: 10,
                        displayColors: false,
                        callbacks: tooltipCallbacks
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: "#3D332E",
                            font: { weight: "600", size: 12 }
                        },
                        title: {
                            display: true,
                            text: "Merchant ID",
                            color: "#6B625D",
                            font: { weight: "700", size: 12 },
                            padding: { top: 8 }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        suggestedMax: suggestedMax,
                        grid: {
                            color: "#EFEAE5"
                        },
                        ticks: {
                            precision: 0,
                            color: "#6B625D",
                            font: { size: 12 }
                        },
                        title: {
                            display: true,
                            text: yAxisLabel,
                            color: "#6B625D",
                            font: { weight: "700", size: 12 },
                            padding: { bottom: 8 }
                        }
                    }
                }
            },
            plugins: [barValueLabelPlugin]
        });
    }

    function renderAll(data) {
        currentData = data;
        setText("dashboardLastUpdated", "Last updated: " + formatTime(data.lastUpdated));
        updateBanners(data);
        renderMembersDashboard(data);
        renderVoucherRewardDashboard(data);
        renderMerchantPointsDashboard(data);
    }

    // Wire Dashboard 1 mode toggle
    const memberModeStrictBtn = document.getElementById("memberModeStrictBtn");
    const memberModeGroupedBtn = document.getElementById("memberModeGroupedBtn");

    if (memberModeStrictBtn && memberModeGroupedBtn) {
        memberModeStrictBtn.addEventListener("click", function () {
            memberMode = "strict";
            memberModeStrictBtn.classList.add("is-active");
            memberModeGroupedBtn.classList.remove("is-active");
            renderMembersDashboard(currentData);
        });

        memberModeGroupedBtn.addEventListener("click", function () {
            memberMode = "grouped";
            memberModeGroupedBtn.classList.add("is-active");
            memberModeStrictBtn.classList.remove("is-active");
            renderMembersDashboard(currentData);
        });
    }

    // Wire Dashboard 3 metric toggle
    const metricRecordsBtn = document.getElementById("metricRecordsBtn");
    const metricPointsBtn = document.getElementById("metricPointsBtn");

    if (metricRecordsBtn && metricPointsBtn) {
        metricRecordsBtn.addEventListener("click", function () {
            merchantMetric = "records";
            metricRecordsBtn.classList.add("is-active-brand");
            metricPointsBtn.classList.remove("is-active-brand");
            setText(
                "merchantChartSubtitle",
                "Total point assignment records grouped by Merchant ID (hover bars for merchant name & total points)"
            );
            renderMerchantPointsDashboard(currentData);
        });

        metricPointsBtn.addEventListener("click", function () {
            merchantMetric = "points";
            metricPointsBtn.classList.add("is-active-brand");
            metricRecordsBtn.classList.remove("is-active-brand");
            setText(
                "merchantChartSubtitle",
                "Total loyalty points assigned grouped by Merchant ID (hover bars for merchant name & record count)"
            );
            renderMerchantPointsDashboard(currentData);
        });
    }

    // Wire Refresh & Retry buttons with SweetAlert2 feedback
    async function refreshDashboardData() {
        const refreshBtn = document.getElementById("dashboardRefreshBtn");
        const refreshIcon = document.getElementById("dashboardRefreshIcon");
        const refreshBtnText = document.getElementById("dashboardRefreshBtnText");

        if (refreshBtn) refreshBtn.disabled = true;
        if (refreshIcon) refreshIcon.classList.add("dashboard-spin");
        if (refreshBtnText) refreshBtnText.textContent = "Refreshing...";

        try {
            const response = await fetch("/Home/DashboardData", {
                method: "GET",
                headers: { "Accept": "application/json" },
                cache: "no-store"
            });

            if (response.status === 401) {
                window.location.href = "/Account/Login";
                return;
            }

            if (!response.ok) {
                throw new Error("Server returned HTTP " + response.status);
            }

            const freshData = await response.json();
            renderAll(freshData);

            if (typeof Swal !== "undefined") {
                if (freshData.hasError) {
                    Swal.fire({
                        icon: "error",
                        title: "Refresh Failed",
                        text: freshData.errorMessage || "Unable to load dashboard data from the API.",
                        confirmButtonColor: "#D95D39"
                    });
                } else {
                    Swal.fire({
                        icon: "success",
                        title: "Dashboard Refreshed",
                        text: "Latest dashboard data loaded at " + formatTime(freshData.lastUpdated) + ".",
                        confirmButtonColor: "#D95D39",
                        timer: 2500,
                        timerProgressBar: true
                    });
                }
            }
        } catch (err) {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "error",
                    title: "Refresh Failed",
                    text: (err && err.message) ? err.message : "Could not refresh dashboard data. Please try again.",
                    confirmButtonColor: "#D95D39"
                });
            }
        } finally {
            if (refreshBtn) refreshBtn.disabled = false;
            if (refreshIcon) refreshIcon.classList.remove("dashboard-spin");
            if (refreshBtnText) refreshBtnText.textContent = "Refresh data";
        }
    }

    const refreshBtn = document.getElementById("dashboardRefreshBtn");
    if (refreshBtn) {
        refreshBtn.addEventListener("click", refreshDashboardData);
    }

    const retryBtn = document.getElementById("dashboardRetryBtn");
    if (retryBtn) {
        retryBtn.addEventListener("click", refreshDashboardData);
    }

    // Initial render
    renderAll(currentData);
})();
