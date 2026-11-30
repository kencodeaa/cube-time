/**
 * CUBE TIME — Giai đoạn 2: Module STATISTICS
 * Chứa toàn bộ logic tính toán chuẩn WCA (Ao5, Ao12, Ao50, Ao100, Best Single, PB, DNF, +2),
 * biểu đồ tiến bộ bằng Canvas thuần (không dùng thư viện ngoài),
 * bảng phân tích lịch sử (lọc, sắp xếp, phân trang) và bộ lọc theo session.
 */

// ============================================================================
// 1. HẰNG SỐ & HÀM TIỆN ÍCH THUẦN (Dùng chung cho cả Timer và Statistics)
// ============================================================================

export const PENALTY = {
  OK: "OK",
  PLUS_TWO: "PLUS_TWO",
  DNF: "DNF",
};

/**
 * Trả về thời gian hiệu lực (ms) để so sánh và tính trung bình.
 * KHÔNG thay đổi dữ liệu timeMs gốc.
 */
export function getEffectiveTimeMs(solve) {
  if (!solve || solve.penalty === PENALTY.DNF) return Infinity;
  return solve.penalty === PENALTY.PLUS_TWO ? solve.timeMs + 2000 : solve.timeMs;
}

/**
 * Định dạng milliseconds thành chuỗi hiển thị (chỉ cắt/làm tròn ở bước hiển thị).
 */
export function formatMs(ms) {
  if (ms === null || ms === undefined) return "--";
  if (!Number.isFinite(ms)) return "DNF";

  const clamped = Math.max(0, ms);
  const totalCentiseconds = Math.floor(clamped / 10);
  const cs = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  const csStr = String(cs).padStart(2, "0");
  if (minutes > 0) {
    const secStr = String(seconds).padStart(2, "0");
    return `${minutes}:${secStr}.${csStr}`;
  }
  return `${seconds}.${csStr}`;
}

export function formatSolveDisplay(solve) {
  if (!solve) return "--";
  if (solve.penalty === PENALTY.DNF) return "DNF";
  const base = formatMs(getEffectiveTimeMs(solve));
  return solve.penalty === PENALTY.PLUS_TWO ? `${base}+` : base;
}

/**
 * Số lượt bị loại ở mỗi đầu (nhanh nhất & chậm nhất) theo quy tắc:
 * - Ao5: bỏ 1 nhanh nhất, 1 chậm nhất (tính TB 3 lượt)
 * - Ao12: bỏ 1 nhanh nhất, 1 chậm nhất (tính TB 10 lượt)
 * - Ao50: bỏ 5 nhanh nhất, 5 chậm nhất (tính TB 40 lượt)
 * - Ao100: bỏ 5 nhanh nhất, 5 chậm nhất (tính TB 90 lượt)
 */
export function getTrimCount(n) {
  if (n === 5 || n === 12) return 1;
  if (n === 50 || n === 100) return 5;
  return Math.max(1, Math.ceil(n * 0.05));
}

/**
 * Tính trung bình chuẩn WCA từ một mảng giá trị effectiveMs có độ dài n.
 * - DNF (Infinity) được xem là giá trị xấu nhất.
 * - Nếu số DNF > số lượt được phép loại ở đầu chậm nhất => trả về Infinity (DNF).
 */
export function calculateTrimmedAverageFromValues(values, n) {
  if (!Array.isArray(values) || values.length < n) return null;
  const trim = getTrimCount(n);

  let dnfCount = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(values[i])) dnfCount++;
  }
  if (dnfCount > trim) return Infinity;

  const sorted = values.slice(0, n).sort((a, b) => a - b);
  let sum = 0;
  const count = n - trim * 2;
  for (let i = trim; i < n - trim; i++) {
    sum += sorted[i];
  }
  return sum / count;
}

/**
 * Tính AoN cho N lượt gần nhất từ danh sách sắp xếp mới nhất -> cũ nhất.
 */
export function calculateAverageOfN(solvesNewestFirst, n) {
  if (!Array.isArray(solvesNewestFirst) || solvesNewestFirst.length < n) return null;
  const slice = new Array(n);
  for (let i = 0; i < n; i++) {
    slice[i] = getEffectiveTimeMs(solvesNewestFirst[i]);
  }
  return calculateTrimmedAverageFromValues(slice, n);
}

/**
 * Tìm thời gian đơn tốt nhất hợp lệ (không tính DNF).
 */
export function calculateBestMs(solves) {
  if (!Array.isArray(solves) || solves.length === 0) return null;
  let best = Infinity;
  for (let i = 0; i < solves.length; i++) {
    const val = getEffectiveTimeMs(solves[i]);
    if (val < best) best = val;
  }
  return Number.isFinite(best) ? best : null;
}

// ============================================================================
// 2. TÍNH TOÁN ROLLING AVERAGES HIỆU NĂNG CAO (Cho hàng nghìn lượt giải)
// ============================================================================

function binarySearchIndex(sortedArr, target) {
  let lo = 0;
  let hi = sortedArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedArr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Tính chuỗi AoN tại từng thời điểm theo thứ tự thời gian (cũ nhất -> mới nhất).
 * Dùng cửa sổ trượt đã sắp xếp để giữ hiệu năng mượt ngay cả với hàng nghìn lượt giải.
 */
export function computeRollingAverages(effectiveTimesChronological, n) {
  const len = effectiveTimesChronological.length;
  const series = new Array(len).fill(null);
  if (len < n) return series;

  const trim = getTrimCount(n);
  const keepCount = n - trim * 2;
  const sortedWindow = [];
  let dnfCount = 0;

  for (let i = 0; i < len; i++) {
    const val = effectiveTimesChronological[i];
    if (!Number.isFinite(val)) {
      dnfCount++;
      sortedWindow.push(Infinity);
    } else {
      const insertAt = binarySearchIndex(sortedWindow, val);
      sortedWindow.splice(insertAt, 0, val);
    }

    if (i >= n) {
      const outgoing = effectiveTimesChronological[i - n];
      if (!Number.isFinite(outgoing)) {
        dnfCount--;
        sortedWindow.pop();
      } else {
        const removeAt = binarySearchIndex(sortedWindow, outgoing);
        sortedWindow.splice(removeAt, 1);
      }
    }

    if (i >= n - 1) {
      if (dnfCount > trim) {
        series[i] = Infinity;
      } else {
        let sum = 0;
        for (let k = trim; k < n - trim; k++) {
          sum += sortedWindow[k];
        }
        series[i] = sum / keepCount;
      }
    }
  }

  return series;
}

function summarizeSeries(series) {
  if (!series || series.length === 0) {
    return { current: null, best: null };
  }
  const current = series[series.length - 1];
  let best = Infinity;
  let hasAnyWindow = false;

  for (let i = 0; i < series.length; i++) {
    const v = series[i];
    if (v !== null) {
      hasAnyWindow = true;
      if (v < best) best = v;
    }
  }

  if (!hasAnyWindow) {
    return { current: null, best: null };
  }
  return { current, best };
}

/**
 * Tổng hợp toàn bộ số liệu Statistics cho tập solve đang chọn (session hoặc all)
 * và toàn bộ lịch sử (để tính Personal Best mọi thời đại).
 */
export function computeStatisticsSnapshot(scopedSolves, allSolves) {
  const chronological = [...scopedSolves].sort((a, b) => a.createdAt - b.createdAt);
  const effectiveTimes = chronological.map(getEffectiveTimeMs);

  const ao5Series = computeRollingAverages(effectiveTimes, 5);
  const ao12Series = computeRollingAverages(effectiveTimes, 12);
  const ao50Series = computeRollingAverages(effectiveTimes, 50);
  const ao100Series = computeRollingAverages(effectiveTimes, 100);

  const ao5 = summarizeSeries(ao5Series);
  const ao12 = summarizeSeries(ao12Series);
  const ao50 = summarizeSeries(ao50Series);
  const ao100 = summarizeSeries(ao100Series);

  const enrichedChronological = chronological.map((solve, idx) => ({
    solve,
    solveNumber: idx + 1,
    effectiveMs: effectiveTimes[idx],
    ao5: ao5Series[idx],
    ao12: ao12Series[idx],
  }));

  return {
    totalSolves: chronological.length,
    bestSingle: calculateBestMs(chronological),
    personalBest: calculateBestMs(allSolves),
    ao5,
    ao12,
    ao50,
    ao100,
    ao5Series,
    ao12Series,
    enrichedChronological,
  };
}

// ============================================================================
// 3. BIỂU ĐỒ TIẾN BỘ BẰNG CANVAS THUẦN (Responsive + Hover/Touch Tooltip)
// ============================================================================

class ProgressChart {
  constructor(canvas, tooltipEl, emptyEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.tooltipEl = tooltipEl;
    this.emptyEl = emptyEl;

    this.points = [];
    this.options = {
      showSolves: true,
      showAo5: true,
      showAo12: true,
    };
    this.hoveredIdx = -1;
    this.plotRect = null;
    this.xCoords = [];
    this.yScale = null;

    this._bindEvents();
  }

  _bindEvents() {
    const handlePointer = (e) => {
      if (this.points.length === 0 || !this.plotRect) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (
        x < this.plotRect.left - 12 ||
        x > this.plotRect.right + 12 ||
        y < this.plotRect.top - 12 ||
        y > this.plotRect.bottom + 12
      ) {
        this._clearHover();
        return;
      }

      let nearestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < this.xCoords.length; i++) {
        const d = Math.abs(this.xCoords[i] - x);
        if (d < minDist) {
          minDist = d;
          nearestIdx = i;
        }
      }

      if (nearestIdx !== this.hoveredIdx) {
        this.hoveredIdx = nearestIdx;
        this.draw();
      }
      this._positionTooltip(nearestIdx, rect);
    };

    this.canvas.addEventListener("pointermove", handlePointer);
    this.canvas.addEventListener("pointerdown", handlePointer);
    this.canvas.addEventListener("pointerleave", () => this._clearHover());
  }

  _clearHover() {
    if (this.hoveredIdx !== -1) {
      this.hoveredIdx = -1;
      this.draw();
    }
    this.tooltipEl.classList.add("hidden");
  }

  _positionTooltip(idx, canvasRect) {
    const item = this.points[idx];
    if (!item) return;

    const dateStr = new Date(item.solve.createdAt).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

    this.tooltipEl.innerHTML = `
      <div class="chart-tooltip-head">
        <span class="mono">#${item.solveNumber}</span>
        <span>${dateStr}</span>
      </div>
      <div class="chart-tooltip-row">
        <span>Time</span>
        <strong class="mono">${formatSolveDisplay(item.solve)}</strong>
      </div>
      <div class="chart-tooltip-row">
        <span>Ao5</span>
        <strong class="mono">${formatMs(item.ao5)}</strong>
      </div>
      <div class="chart-tooltip-row">
        <span>Ao12</span>
        <strong class="mono">${formatMs(item.ao12)}</strong>
      </div>
    `;

    this.tooltipEl.classList.remove("hidden");

    const anchorX = this.xCoords[idx];
    const tipWidth = this.tooltipEl.offsetWidth || 150;
    const tipHeight = this.tooltipEl.offsetHeight || 96;

    let left = anchorX + 14;
    if (left + tipWidth > canvasRect.width - 8) {
      left = Math.max(8, anchorX - tipWidth - 14);
    }

    let top = 12;
    if (this.yScale && Number.isFinite(item.effectiveMs)) {
      const pointY = this.yScale(item.effectiveMs);
      top = Math.max(8, Math.min(canvasRect.height - tipHeight - 8, pointY - tipHeight / 2));
    }

    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  setData(points, options) {
    this.points = points || [];
    this.options = { ...this.options, ...options };
    this.hoveredIdx = -1;
    this.tooltipEl.classList.add("hidden");
    this.draw();
  }

  draw() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const width = parent.clientWidth;
    const height = parent.clientHeight || 260;
    if (width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (this.points.length === 0) {
      this.emptyEl.classList.remove("hidden");
      this.plotRect = null;
      return;
    }

    const finiteValues = [];
    for (const p of this.points) {
      if (this.options.showSolves && Number.isFinite(p.effectiveMs)) {
        finiteValues.push(p.effectiveMs);
      }
      if (this.options.showAo5 && p.ao5 !== null && Number.isFinite(p.ao5)) {
        finiteValues.push(p.ao5);
      }
      if (this.options.showAo12 && p.ao12 !== null && Number.isFinite(p.ao12)) {
        finiteValues.push(p.ao12);
      }
    }

    if (finiteValues.length === 0) {
      this.emptyEl.textContent = "Chưa có dữ liệu hợp lệ để vẽ biểu đồ (hoặc tất cả đường đều đang tắt).";
      this.emptyEl.classList.remove("hidden");
      this.plotRect = null;
      return;
    }

    this.emptyEl.classList.add("hidden");

    const padLeft = 50;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = Math.max(10, width - padLeft - padRight);
    const plotH = Math.max(10, height - padTop - padBottom);

    this.plotRect = {
      left: padLeft,
      right: width - padRight,
      top: padTop,
      bottom: height - padBottom,
    };

    let minVal = Math.min(...finiteValues);
    let maxVal = Math.max(...finiteValues);
    if (maxVal - minVal < 500) {
      minVal = Math.max(0, minVal - 500);
      maxVal = maxVal + 500;
    } else {
      const margin = (maxVal - minVal) * 0.1;
      minVal = Math.max(0, minVal - margin);
      maxVal = maxVal + margin;
    }

    const yScale = (ms) => padTop + plotH - ((ms - minVal) / (maxVal - minVal)) * plotH;
    this.yScale = yScale;

    const count = this.points.length;
    this.xCoords = this.points.map((_, i) =>
      count === 1 ? padLeft + plotW / 2 : padLeft + (i / (count - 1)) * plotW
    );

    // 1. Lưới ngang & trục Y (giây)
    const yTicks = 4;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let t = 0; t <= yTicks; t++) {
      const ratio = t / yTicks;
      const y = padTop + ratio * plotH;
      const valMs = maxVal - ratio * (maxVal - minVal);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.fillText(`${(valMs / 1000).toFixed(1)}s`, padLeft - 8, y);
    }

    // 2. Nhãn trục X (số thứ tự solve)
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#64748b";
    const maxLabels = width < 480 ? 4 : 6;
    const step = Math.max(1, Math.ceil((count - 1) / Math.max(1, maxLabels - 1)));
    for (let i = 0; i < count; i += step) {
      ctx.fillText(`#${this.points[i].solveNumber}`, this.xCoords[i], height - padBottom + 8);
    }
    if (count > 1 && (count - 1) % step !== 0) {
      const lastX = this.xCoords[count - 1];
      const prevLabeledX = this.xCoords[Math.floor((count - 1) / step) * step];
      if (lastX - prevLabeledX > 36) {
        ctx.fillText(`#${this.points[count - 1].solveNumber}`, lastX, height - padBottom + 8);
      }
    }

    // 3. Đường & điểm Solves
    if (this.options.showSolves) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let penDown = false;
      for (let i = 0; i < count; i++) {
        const val = this.points[i].effectiveMs;
        if (!Number.isFinite(val)) {
          penDown = false;
          continue;
        }
        const x = this.xCoords[i];
        const y = yScale(val);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      const dotRadius = count > 120 ? 1.8 : 2.8;
      for (let i = 0; i < count; i++) {
        const p = this.points[i];
        const x = this.xCoords[i];
        if (!Number.isFinite(p.effectiveMs)) {
          ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
          ctx.beginPath();
          ctx.arc(x, padTop + 3, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.solve.penalty === PENALTY.PLUS_TWO ? "#f59e0b" : "#38bdf8";
          ctx.beginPath();
          ctx.arc(x, yScale(p.effectiveMs), dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 4. Đường Ao5
    if (this.options.showAo5) {
      this._drawSeriesLine(
        this.points.map((p) => p.ao5),
        yScale,
        "#818cf8",
        2
      );
    }

    // 5. Đường Ao12
    if (this.options.showAo12) {
      this._drawSeriesLine(
        this.points.map((p) => p.ao12),
        yScale,
        "#22c55e",
        2
      );
    }

    // 6. Crosshair khi hover/chạm
    if (this.hoveredIdx >= 0 && this.hoveredIdx < count) {
      const hx = this.xCoords[this.hoveredIdx];
      const item = this.points[this.hoveredIdx];

      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, height - padBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      if (this.options.showSolves && Number.isFinite(item.effectiveMs)) {
        const hy = yScale(item.effectiveMs);
        ctx.fillStyle = "#070a10";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  _drawSeriesLine(values, yScale, color, lineWidth) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (v === null || !Number.isFinite(v)) {
        penDown = false;
        continue;
      }
      const x = this.xCoords[i];
      const y = yScale(v);
      if (!penDown) {
        ctx.moveTo(x, y);
        penDown = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
}

// ============================================================================
// 4. CONTROLLER GIAO DIỆN STATISTICS
// ============================================================================

const HISTORY_PAGE_SIZE = 40;

export function createStatisticsController({ getState, onSelectSolve, onDeleteSolve }) {
  const uiState = {
    sessionFilter: "__CURRENT__", // "__CURRENT__" | "__ALL__" | <sessionId>
    chartRange: "50",             // "20" | "50" | "100" | "ALL"
    showSolves: true,
    showAo5: true,
    showAo12: true,
    penaltyFilter: "ALL",         // "ALL" | "OK" | "PLUS_TWO" | "DNF"
    sortBy: "NEWEST",             // "NEWEST" | "OLDEST" | "FASTEST" | "SLOWEST"
    visibleCount: HISTORY_PAGE_SIZE,
  };

  const els = {
    sessionSelect: document.getElementById("stats-session-select"),
    scopeBadge: document.getElementById("stats-scope-badge"),

    // Overview
    ovTotal: document.getElementById("stats-ov-total"),
    ovBest: document.getElementById("stats-ov-best"),
    ovAo5: document.getElementById("stats-ov-ao5"),
    ovAo12: document.getElementById("stats-ov-ao12"),
    ovPb: document.getElementById("stats-ov-pb"),
    ovBestSub: document.getElementById("stats-ov-best-sub"),
    ovAo5Sub: document.getElementById("stats-ov-ao5-sub"),
    ovAo12Sub: document.getElementById("stats-ov-ao12-sub"),

    // Chart
    canvas: document.getElementById("stats-progress-canvas"),
    tooltip: document.getElementById("stats-chart-tooltip"),
    chartEmpty: document.getElementById("stats-chart-empty"),
    rangeButtons: document.querySelectorAll("[data-chart-range]"),
    toggleSolves: document.getElementById("chart-toggle-solves"),
    toggleAo5: document.getElementById("chart-toggle-ao5"),
    toggleAo12: document.getElementById("chart-toggle-ao12"),

    // Average Analysis
    avgCurrentAo5: document.getElementById("stats-cur-ao5"),
    avgBestAo5: document.getElementById("stats-best-ao5"),
    avgCurrentAo12: document.getElementById("stats-cur-ao12"),
    avgBestAo12: document.getElementById("stats-best-ao12"),
    avgCurrentAo50: document.getElementById("stats-cur-ao50"),
    avgBestAo50: document.getElementById("stats-best-ao50"),
    avgCurrentAo100: document.getElementById("stats-cur-ao100"),
    avgBestAo100: document.getElementById("stats-best-ao100"),

    // History Analysis
    filterButtons: document.querySelectorAll("[data-penalty-filter]"),
    sortSelect: document.getElementById("stats-history-sort"),
    historySummary: document.getElementById("stats-history-summary"),
    historyTbody: document.getElementById("stats-history-tbody"),
    loadMoreBtn: document.getElementById("stats-load-more"),
  };

  const chart = new ProgressChart(els.canvas, els.tooltip, els.chartEmpty);

  function getScopedSolvesAndLabel(state) {
    const activeSession =
      state.sessions.find((s) => s.id === state.activeSessionId) || state.sessions[0];

    if (uiState.sessionFilter === "__ALL__") {
      return { solves: state.solves, label: "All Sessions" };
    }

    if (uiState.sessionFilter === "__CURRENT__") {
      return {
        solves: state.solves.filter((s) => s.sessionId === activeSession.id),
        label: activeSession.name,
      };
    }

    const chosen = state.sessions.find((s) => s.id === uiState.sessionFilter);
    if (!chosen) {
      uiState.sessionFilter = "__CURRENT__";
      return {
        solves: state.solves.filter((s) => s.sessionId === activeSession.id),
        label: activeSession.name,
      };
    }

    return {
      solves: state.solves.filter((s) => s.sessionId === chosen.id),
      label: chosen.name,
    };
  }

  function renderSessionSelector(state) {
    const activeSession =
      state.sessions.find((s) => s.id === state.activeSessionId) || state.sessions[0];

    els.sessionSelect.innerHTML = "";

    const optCurrent = document.createElement("option");
    optCurrent.value = "__CURRENT__";
    optCurrent.textContent = `Current Session (${activeSession.name})`;
    els.sessionSelect.appendChild(optCurrent);

    const optAll = document.createElement("option");
    optAll.value = "__ALL__";
    optAll.textContent = "All Sessions";
    els.sessionSelect.appendChild(optAll);

    const group = document.createElement("optgroup");
    group.label = "Sessions";
    state.sessions.forEach((session) => {
      const opt = document.createElement("option");
      opt.value = session.id;
      opt.textContent = session.name;
      group.appendChild(opt);
    });
    els.sessionSelect.appendChild(group);

    els.sessionSelect.value = uiState.sessionFilter;
  }

  function formatAverageCell(val, totalSolves, required) {
    if (totalSolves < required || val === null) return "--";
    return formatMs(val);
  }

  function renderOverviewAndAverages(snapshot, scopeLabel) {
    els.scopeBadge.textContent = scopeLabel;

    els.ovTotal.textContent = String(snapshot.totalSolves);
    els.ovBest.textContent = formatMs(snapshot.bestSingle);
    els.ovAo5.textContent = formatAverageCell(snapshot.ao5.current, snapshot.totalSolves, 5);
    els.ovAo12.textContent = formatAverageCell(snapshot.ao12.current, snapshot.totalSolves, 12);
    els.ovPb.textContent = formatMs(snapshot.personalBest);

    els.ovBestSub.textContent = snapshot.bestSingle === null ? "No valid solve" : scopeLabel;
    els.ovAo5Sub.textContent =
      snapshot.totalSolves < 5 ? `Need ${5 - snapshot.totalSolves} more` : `Best: ${formatMs(snapshot.ao5.best)}`;
    els.ovAo12Sub.textContent =
      snapshot.totalSolves < 12 ? `Need ${12 - snapshot.totalSolves} more` : `Best: ${formatMs(snapshot.ao12.best)}`;

    els.avgCurrentAo5.textContent = formatAverageCell(snapshot.ao5.current, snapshot.totalSolves, 5);
    els.avgBestAo5.textContent = formatAverageCell(snapshot.ao5.best, snapshot.totalSolves, 5);

    els.avgCurrentAo12.textContent = formatAverageCell(snapshot.ao12.current, snapshot.totalSolves, 12);
    els.avgBestAo12.textContent = formatAverageCell(snapshot.ao12.best, snapshot.totalSolves, 12);

    els.avgCurrentAo50.textContent = formatAverageCell(snapshot.ao50.current, snapshot.totalSolves, 50);
    els.avgBestAo50.textContent = formatAverageCell(snapshot.ao50.best, snapshot.totalSolves, 50);

    els.avgCurrentAo100.textContent = formatAverageCell(snapshot.ao100.current, snapshot.totalSolves, 100);
    els.avgBestAo100.textContent = formatAverageCell(snapshot.ao100.best, snapshot.totalSolves, 100);
  }

  function renderChart(snapshot) {
    const allPoints = snapshot.enrichedChronological;
    let sliced = allPoints;

    if (uiState.chartRange !== "ALL") {
      const limit = Number(uiState.chartRange);
      if (allPoints.length > limit) {
        sliced = allPoints.slice(allPoints.length - limit);
      }
    }

    els.chartEmpty.textContent = "Chưa có lượt giải nào để hiển thị biểu đồ tiến bộ.";
    chart.setData(sliced, {
      showSolves: uiState.showSolves,
      showAo5: uiState.showAo5,
      showAo12: uiState.showAo12,
    });
  }

  function renderHistoryTable(snapshot) {
    let rows = snapshot.enrichedChronological;

    if (uiState.penaltyFilter !== "ALL") {
      rows = rows.filter((item) => item.solve.penalty === uiState.penaltyFilter);
    }

    const sorted = [...rows];
    if (uiState.sortBy === "NEWEST") {
      sorted.sort((a, b) => b.solve.createdAt - a.solve.createdAt);
    } else if (uiState.sortBy === "OLDEST") {
      sorted.sort((a, b) => a.solve.createdAt - b.solve.createdAt);
    } else if (uiState.sortBy === "FASTEST") {
      sorted.sort((a, b) => a.effectiveMs - b.effectiveMs);
    } else if (uiState.sortBy === "SLOWEST") {
      sorted.sort((a, b) => {
        if (!Number.isFinite(a.effectiveMs) && !Number.isFinite(b.effectiveMs)) {
          return b.solve.createdAt - a.solve.createdAt;
        }
        if (!Number.isFinite(a.effectiveMs)) return -1;
        if (!Number.isFinite(b.effectiveMs)) return 1;
        return b.effectiveMs - a.effectiveMs;
      });
    }

    const totalFiltered = sorted.length;
    const displayRows = sorted.slice(0, uiState.visibleCount);

    els.historySummary.textContent = `Showing ${displayRows.length} of ${totalFiltered}`;
    els.historyTbody.innerHTML = "";

    if (displayRows.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="7" class="stats-table-empty">Không có lượt giải nào phù hợp bộ lọc hiện tại.</td>`;
      els.historyTbody.appendChild(tr);
      els.loadMoreBtn.classList.add("hidden");
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of displayRows) {
      const { solve, solveNumber, ao5, ao12 } = item;
      const tr = document.createElement("tr");
      tr.className = "stats-row";
      tr.dataset.solveId = solve.id;

      const penaltyLabel =
        solve.penalty === PENALTY.DNF
          ? '<span class="penalty-tag dnf">DNF</span>'
          : solve.penalty === PENALTY.PLUS_TWO
            ? '<span class="penalty-tag">+2</span>'
            : '<span class="penalty-normal">OK</span>';

      const timeClass =
        solve.penalty === PENALTY.DNF
          ? "is-dnf"
          : solve.penalty === PENALTY.PLUS_TWO
            ? "is-plus2"
            : "";

      const scrambleText = solve.scramble && solve.scramble !== "N/A" ? solve.scramble : "--";

      tr.innerHTML = `
        <td class="mono muted-cell">#${solveNumber}</td>
        <td class="mono time-cell ${timeClass}">${formatSolveDisplay(solve)}</td>
        <td>${penaltyLabel}</td>
        <td class="mono">${formatMs(ao5)}</td>
        <td class="mono">${formatMs(ao12)}</td>
        <td class="mono scramble-cell" title="${scrambleText.replace(/"/g, "&quot;")}">${scrambleText}</td>
        <td class="action-cell">
          <button type="button" class="table-del-btn" data-delete-solve="${solve.id}" title="Xóa lượt giải">✕</button>
        </td>
      `;
      fragment.appendChild(tr);
    }

    els.historyTbody.appendChild(fragment);

    if (totalFiltered > displayRows.length) {
      els.loadMoreBtn.textContent = `Load more (${totalFiltered - displayRows.length} remaining)`;
      els.loadMoreBtn.classList.remove("hidden");
    } else {
      els.loadMoreBtn.classList.add("hidden");
    }
  }

  function render() {
    const state = getState();
    renderSessionSelector(state);
    const { solves, label } = getScopedSolvesAndLabel(state);
    const snapshot = computeStatisticsSnapshot(solves, state.solves);

    renderOverviewAndAverages(snapshot, label);
    renderChart(snapshot);
    renderHistoryTable(snapshot);
  }

  els.sessionSelect.addEventListener("change", (e) => {
    uiState.sessionFilter = e.target.value;
    uiState.visibleCount = HISTORY_PAGE_SIZE;
    render();
  });

  els.rangeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.chartRange = btn.dataset.chartRange;
      els.rangeButtons.forEach((b) =>
        b.classList.toggle("active", b.dataset.chartRange === uiState.chartRange)
      );
      render();
    });
  });

  els.toggleSolves.addEventListener("change", (e) => {
    uiState.showSolves = e.target.checked;
    render();
  });
  els.toggleAo5.addEventListener("change", (e) => {
    uiState.showAo5 = e.target.checked;
    render();
  });
  els.toggleAo12.addEventListener("change", (e) => {
    uiState.showAo12 = e.target.checked;
    render();
  });

  els.filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.penaltyFilter = btn.dataset.penaltyFilter;
      uiState.visibleCount = HISTORY_PAGE_SIZE;
      els.filterButtons.forEach((b) =>
        b.classList.toggle("active", b.dataset.penaltyFilter === uiState.penaltyFilter)
      );
      render();
    });
  });

  els.sortSelect.addEventListener("change", (e) => {
    uiState.sortBy = e.target.value;
    uiState.visibleCount = HISTORY_PAGE_SIZE;
    render();
  });

  els.loadMoreBtn.addEventListener("click", () => {
    uiState.visibleCount += HISTORY_PAGE_SIZE;
    render();
  });

  els.historyTbody.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-delete-solve]");
    if (delBtn) {
      e.stopPropagation();
      const solveId = delBtn.dataset.deleteSolve;
      if (confirm("Xóa lượt giải này khỏi lịch sử?")) {
        onDeleteSolve(solveId);
      }
      return;
    }

    const row = e.target.closest(".stats-row");
    if (row && row.dataset.solveId) {
      onSelectSolve(row.dataset.solveId);
    }
  });

  if (typeof ResizeObserver !== "undefined" && els.canvas.parentElement) {
    const observer = new ResizeObserver(() => {
      if (els.canvas.offsetParent !== null) {
        chart.draw();
      }
    });
    observer.observe(els.canvas.parentElement);
  } else {
    window.addEventListener("resize", () => chart.draw());
  }

  return {
    render,
    redrawChart: () => chart.draw(),
  };
}