/**
 * CUBE TIME — Main Application Entry
 * Điều hướng SPA (Timer-first), WCA 3x3 Scramble (cubing/scramble),
 * Timer chính xác bằng performance.now(), Hold-to-Ready 0.3s (Desktop + Mobile),
 * Inspection 15s, Penalty (+2/DNF), Session, History, Statistics, Algorithms & Online Room.
 */

import {
  PENALTY,
  formatMs,
  formatSolveDisplay,
  calculateAverageOfN,
  calculateBestMs,
  createStatisticsController,
} from "./statistics.js";
import { createAlgorithmsController } from "./algorithms.js";
import { createRoomController } from "./room.js";

// ============================================================================
// 1. CẤU HÌNH & HẰNG SỐ
// ============================================================================

const STORAGE_KEY = "cubetime_state_v1";
const HOLD_DELAY_MS = 300;
const STOP_COOLDOWN_MS = 180;
const INSPECTION_LIMIT_MS = 15000;
const INSPECTION_DNF_MS = 17000;

const TIMER_STATE = {
  IDLE: "IDLE",
  INSPECTION: "INSPECTION",
  HOLDING: "HOLDING",
  READY: "READY",
  RUNNING: "RUNNING",
  STOPPED_LOCK: "STOPPED_LOCK",
};

// ============================================================================
// 2. LỚP LƯU TRỮ (LocalStorage — tương thích ngược với dữ liệu Phase 1, 2, 3)
// ============================================================================

const StorageAdapter = {
  createDefaultState() {
    return {
      activeSessionId: "default",
      settings: {
        inspectionEnabled: false,
      },
      sessions: [
        {
          id: "default",
          name: "Main 3x3",
          createdAt: Date.now(),
        },
      ],
      solves: [],
      algorithms: {
        favorites: [],
        learned: [],
        custom: [],
      },
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this.createDefaultState();
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed.sessions) || parsed.sessions.length === 0) {
        return this.createDefaultState();
      }
      if (!Array.isArray(parsed.solves)) {
        parsed.solves = [];
      }
      if (!parsed.settings) {
        parsed.settings = { inspectionEnabled: false };
      }
      if (!parsed.algorithms || typeof parsed.algorithms !== "object") {
        parsed.algorithms = { favorites: [], learned: [], custom: [] };
      } else {
        if (!Array.isArray(parsed.algorithms.favorites)) parsed.algorithms.favorites = [];
        if (!Array.isArray(parsed.algorithms.learned)) parsed.algorithms.learned = [];
        if (!Array.isArray(parsed.algorithms.custom)) parsed.algorithms.custom = [];
      }

      const hasActive = parsed.sessions.some((s) => s.id === parsed.activeSessionId);
      if (!hasActive) {
        parsed.activeSessionId = parsed.sessions[0].id;
      }
      return parsed;
    } catch (err) {
      console.error("Không thể đọc dữ liệu LocalStorage:", err);
      return this.createDefaultState();
    }
  },

  save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("Không thể lưu dữ liệu LocalStorage:", err);
    }
  },
};

function generateId(prefix = "id") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// 3. BỘ TẠO SCRAMBLE 3x3 CHUẨN WCA (cubing/scramble)
// ============================================================================

let scrambleFnPromise = null;

async function getWcaScrambleFn() {
  if (!scrambleFnPromise) {
    scrambleFnPromise = import("https://cdn.cubing.net/v0/js/cubing/scramble")
      .then((mod) => {
        if (typeof mod.randomScrambleForEvent !== "function") {
          throw new Error("Không tìm thấy hàm randomScrambleForEvent trong cubing/scramble.");
        }
        return mod.randomScrambleForEvent;
      })
      .catch((err) => {
        scrambleFnPromise = null;
        throw err;
      });
  }
  return scrambleFnPromise;
}

// ============================================================================
// 4. TRẠNG THÁI ỨNG DỤNG & DOM REFERENCES
// ============================================================================

const appState = StorageAdapter.load();

const runtime = {
  currentView: "timer",
  currentScramble: "",
  isLoadingScramble: false,

  timerState: TIMER_STATE.IDLE,
  preHoldState: TIMER_STATE.IDLE,
  holdTimeoutId: null,
  activePointerId: null,
  lastStopTimestamp: 0,

  inspectionStartTime: 0,
  inspectionPenalty: PENALTY.OK,
  solveStartTime: 0,
  rafId: null,

  selectedModalSolveId: null,
  toastTimeoutId: null,
};

const dom = {
  views: document.querySelectorAll(".view"),
  navButtons: document.querySelectorAll("[data-nav]"),
  navItems: document.querySelectorAll(".nav-item"),

  // Session & Settings
  sessionSelect: document.getElementById("session-select"),
  btnNewSession: document.getElementById("btn-new-session"),
  btnRenameSession: document.getElementById("btn-rename-session"),
  btnDeleteSession: document.getElementById("btn-delete-session"),
  toggleInspection: document.getElementById("toggle-inspection"),

  // Scramble
  scrambleText: document.getElementById("scramble-text"),
  scrambleError: document.getElementById("scramble-error"),
  btnNewScramble: document.getElementById("btn-new-scramble"),
  btnCopyScramble: document.getElementById("btn-copy-scramble"),

  // Timer & Quick Stats
  timerTouchZone: document.getElementById("timer-touch-zone"),
  timerStatusPill: document.getElementById("timer-status-pill"),
  timerDisplay: document.getElementById("timer-display"),
  timerPb: document.getElementById("timer-pb"),
  timerAo5: document.getElementById("timer-ao5"),
  timerAo12: document.getElementById("timer-ao12"),
  btnLastOk: document.getElementById("btn-last-ok"),
  btnLastPlus2: document.getElementById("btn-last-plus2"),
  btnLastDnf: document.getElementById("btn-last-dnf"),
  btnLastDelete: document.getElementById("btn-last-delete"),

  // History
  historyPanel: document.getElementById("history-panel"),
  historyBackdrop: document.getElementById("history-backdrop"),
  btnMobileHistory: document.getElementById("btn-mobile-history"),
  btnCloseHistory: document.getElementById("btn-close-history"),
  mobileHistoryCount: document.getElementById("mobile-history-count"),
  mobileHistoryLast: document.getElementById("mobile-history-last"),
  historyCountLabel: document.getElementById("history-count-label"),
  historyBest: document.getElementById("history-best"),
  historyAo5: document.getElementById("history-ao5"),
  historyAo12: document.getElementById("history-ao12"),
  historyList: document.getElementById("history-list"),
  btnClearSession: document.getElementById("btn-clear-session"),

  // Modal
  solveModal: document.getElementById("solve-modal"),
  btnCloseModal: document.getElementById("btn-close-modal"),
  modalSolveTime: document.getElementById("modal-solve-time"),
  modalSolveDate: document.getElementById("modal-solve-date"),
  modalSolveScramble: document.getElementById("modal-solve-scramble"),
  modalBtnOk: document.getElementById("modal-btn-ok"),
  modalBtnPlus2: document.getElementById("modal-btn-plus2"),
  modalBtnDnf: document.getElementById("modal-btn-dnf"),
  modalBtnDelete: document.getElementById("modal-btn-delete"),

  toast: document.getElementById("toast"),
};

// Khởi tạo các module con
const statisticsController = createStatisticsController({
  getState: () => appState,
  onSelectSolve: (solveId) => openSolveModal(solveId),
  onDeleteSolve: (solveId) => deleteSolve(solveId),
});

const algorithmsController = createAlgorithmsController({
  getState: () => appState,
  saveState: () => StorageAdapter.save(appState),
  showToast,
});

const roomController = createRoomController({
  generateScramble: async () => {
    const fn = await getWcaScrambleFn();
    const alg = await fn("333");
    return alg.toString();
  },
  showToast,
  isViewActive: () => runtime.currentView === "room",
});

// ============================================================================
// 5. ĐIỀU HƯỚNG & UI HELPER
// ============================================================================

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.remove("hidden");
  clearTimeout(runtime.toastTimeoutId);
  runtime.toastTimeoutId = setTimeout(() => {
    dom.toast.classList.add("hidden");
  }, 2000);
}

function navigateTo(viewName) {
  if (runtime.timerState === TIMER_STATE.RUNNING) return;
  if (runtime.timerState === TIMER_STATE.INSPECTION) {
    cancelTimerFlow();
  }

  runtime.currentView = viewName;
  dom.views.forEach((el) => {
    el.classList.toggle("active", el.id === `view-${viewName}`);
  });
  dom.navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === viewName);
  });

  closeHistoryDrawer();

  if (viewName === "statistics") {
    statisticsController.render();
    requestAnimationFrame(() => statisticsController.redrawChart());
  } else if (viewName === "algorithms") {
    algorithmsController.render();
  } else if (viewName === "room") {
    roomController.onEnterView();
  }
}

function getActiveSession() {
  return (
    appState.sessions.find((s) => s.id === appState.activeSessionId) ||
    appState.sessions[0]
  );
}

function getSessionSolves() {
  return appState.solves
    .filter((solve) => solve.sessionId === appState.activeSessionId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ============================================================================
// 6. QUẢN LÝ SCRAMBLE
// ============================================================================

async function loadNextScramble() {
  if (runtime.isLoadingScramble) return;
  runtime.isLoadingScramble = true;
  dom.btnNewScramble.disabled = true;
  dom.scrambleError.classList.add("hidden");
  dom.scrambleText.textContent = "Generating WCA 3x3 scramble...";

  try {
    const randomScrambleForEvent = await getWcaScrambleFn();
    const alg = await randomScrambleForEvent("333");
    runtime.currentScramble = alg.toString();
    dom.scrambleText.textContent = runtime.currentScramble;
  } catch (err) {
    console.error("Lỗi tạo scramble WCA:", err);
    runtime.currentScramble = "";
    dom.scrambleText.textContent = "Unable to load WCA scramble";
    dom.scrambleError.textContent =
      "Cần kết nối mạng lần đầu (và chạy qua http://) để tải thư viện cubing/scramble. Nhấn New Scramble để thử lại.";
    dom.scrambleError.classList.remove("hidden");
  } finally {
    runtime.isLoadingScramble = false;
    dom.btnNewScramble.disabled = false;
  }
}

// ============================================================================
// 7. ENGINE TIMER (performance.now + requestAnimationFrame)
// ============================================================================

function clearHoldTimer() {
  if (runtime.holdTimeoutId !== null) {
    clearTimeout(runtime.holdTimeoutId);
    runtime.holdTimeoutId = null;
  }
}

function stopAnimationLoop() {
  if (runtime.rafId !== null) {
    cancelAnimationFrame(runtime.rafId);
    runtime.rafId = null;
  }
}

function setTimerVisualState(stateClass, statusText) {
  dom.timerTouchZone.classList.remove(
    "state-holding",
    "state-ready",
    "state-inspection",
    "state-running",
    "inspect-warn",
    "inspect-danger"
  );
  if (stateClass) {
    dom.timerTouchZone.classList.add(stateClass);
  }
  if (statusText) {
    dom.timerStatusPill.textContent = statusText;
  }
}

function setFocusMode(enabled) {
  document.body.classList.toggle("is-solving", enabled);
}

function startInspection() {
  stopAnimationLoop();
  runtime.timerState = TIMER_STATE.INSPECTION;
  runtime.inspectionStartTime = performance.now();
  runtime.inspectionPenalty = PENALTY.OK;
  setTimerVisualState("state-inspection", "Inspection — Hold 0.3s to Start");

  const tickInspection = () => {
    if (
      runtime.timerState !== TIMER_STATE.INSPECTION &&
      runtime.timerState !== TIMER_STATE.HOLDING &&
      runtime.timerState !== TIMER_STATE.READY
    ) {
      return;
    }

    const elapsed = performance.now() - runtime.inspectionStartTime;

    if (elapsed < INSPECTION_LIMIT_MS) {
      const remaining = Math.ceil((INSPECTION_LIMIT_MS - elapsed) / 1000);
      dom.timerDisplay.textContent = String(remaining);
      runtime.inspectionPenalty = PENALTY.OK;

      if (runtime.timerState === TIMER_STATE.INSPECTION) {
        dom.timerTouchZone.classList.toggle("inspect-warn", elapsed >= 8000 && elapsed < 12000);
        dom.timerTouchZone.classList.toggle("inspect-danger", elapsed >= 12000);
      }
    } else if (elapsed < INSPECTION_DNF_MS) {
      dom.timerDisplay.textContent = "+2";
      runtime.inspectionPenalty = PENALTY.PLUS_TWO;
      if (runtime.timerState === TIMER_STATE.INSPECTION) {
        dom.timerTouchZone.classList.remove("inspect-warn");
        dom.timerTouchZone.classList.add("inspect-danger");
      }
    } else {
      runtime.inspectionPenalty = PENALTY.DNF;
      clearHoldTimer();
      stopAnimationLoop();
      recordSolve(0, PENALTY.DNF);
      runtime.timerState = TIMER_STATE.IDLE;
      setTimerVisualState("", "Inspection DNF");
      dom.timerDisplay.textContent = "DNF";
      showToast("Quá 17 giây inspection: ghi nhận DNF");
      return;
    }

    runtime.rafId = requestAnimationFrame(tickInspection);
  };

  runtime.rafId = requestAnimationFrame(tickInspection);
}

function beginHoldToReady() {
  if (performance.now() - runtime.lastStopTimestamp < STOP_COOLDOWN_MS) return;

  runtime.preHoldState = runtime.timerState;
  runtime.timerState = TIMER_STATE.HOLDING;
  setTimerVisualState("state-holding", "Keep Holding...");

  clearHoldTimer();
  runtime.holdTimeoutId = setTimeout(() => {
    if (runtime.timerState === TIMER_STATE.HOLDING) {
      runtime.timerState = TIMER_STATE.READY;
      setTimerVisualState("state-ready", "Ready — Release");
    }
  }, HOLD_DELAY_MS);
}

function releaseHold() {
  clearHoldTimer();

  if (runtime.timerState === TIMER_STATE.READY) {
    startRunningSolve();
    return;
  }

  if (runtime.timerState === TIMER_STATE.HOLDING) {
    if (runtime.preHoldState === TIMER_STATE.INSPECTION) {
      runtime.timerState = TIMER_STATE.INSPECTION;
      setTimerVisualState("state-inspection", "Inspection — Hold 0.3s to Start");
    } else {
      runtime.timerState = TIMER_STATE.IDLE;
      setTimerVisualState("", "Hold Space or Touch (0.3s)");
    }
  }
}

function startRunningSolve() {
  stopAnimationLoop();
  runtime.timerState = TIMER_STATE.RUNNING;
  runtime.solveStartTime = performance.now();
  setFocusMode(true);
  setTimerVisualState("state-running", "Solving");

  const tickSolve = () => {
    if (runtime.timerState !== TIMER_STATE.RUNNING) return;
    const elapsed = performance.now() - runtime.solveStartTime;
    dom.timerDisplay.textContent = formatMs(elapsed);
    runtime.rafId = requestAnimationFrame(tickSolve);
  };

  runtime.rafId = requestAnimationFrame(tickSolve);
}

function stopRunningSolve() {
  const finalMs = Math.max(10, Math.round(performance.now() - runtime.solveStartTime));
  stopAnimationLoop();
  setFocusMode(false);

  runtime.timerState = TIMER_STATE.STOPPED_LOCK;
  runtime.lastStopTimestamp = performance.now();

  const appliedPenalty = appState.settings.inspectionEnabled
    ? runtime.inspectionPenalty
    : PENALTY.OK;
  runtime.inspectionPenalty = PENALTY.OK;

  const savedSolve = recordSolve(finalMs, appliedPenalty);
  dom.timerDisplay.textContent = formatSolveDisplay(savedSolve);
  setTimerVisualState("", "Hold Space or Touch (0.3s)");

  loadNextScramble();
}

function cancelTimerFlow() {
  clearHoldTimer();
  stopAnimationLoop();
  setFocusMode(false);
  runtime.timerState = TIMER_STATE.IDLE;
  runtime.inspectionPenalty = PENALTY.OK;
  setTimerVisualState("", "Cancelled");

  const solves = getSessionSolves();
  dom.timerDisplay.textContent = solves.length > 0 ? formatSolveDisplay(solves[0]) : "0.00";
}

// ============================================================================
// 8. XỬ LÝ DỮ LIỆU SOLVE & SESSION
// ============================================================================

function recordSolve(timeMs, penalty = PENALTY.OK) {
  const solve = {
    id: generateId("solve"),
    sessionId: appState.activeSessionId,
    timeMs,
    penalty,
    scramble: runtime.currentScramble || "N/A",
    createdAt: Date.now(),
  };

  appState.solves.unshift(solve);
  StorageAdapter.save(appState);
  renderAll();
  return solve;
}

function updateSolvePenalty(solveId, newPenalty) {
  const target = appState.solves.find((s) => s.id === solveId);
  if (!target) return;

  target.penalty = target.penalty === newPenalty && newPenalty !== PENALTY.OK
    ? PENALTY.OK
    : newPenalty;

  StorageAdapter.save(appState);
  renderAll();

  const latest = getSessionSolves()[0];
  if (latest && latest.id === solveId && runtime.timerState === TIMER_STATE.IDLE) {
    dom.timerDisplay.textContent = formatSolveDisplay(latest);
  }
  if (runtime.selectedModalSolveId === solveId) {
    openSolveModal(solveId);
  }
}

function deleteSolve(solveId) {
  const index = appState.solves.findIndex((s) => s.id === solveId);
  if (index === -1) return;

  appState.solves.splice(index, 1);
  StorageAdapter.save(appState);
  closeSolveModal();
  renderAll();

  if (runtime.timerState === TIMER_STATE.IDLE) {
    const latest = getSessionSolves()[0];
    dom.timerDisplay.textContent = latest ? formatSolveDisplay(latest) : "0.00";
  }
  showToast("Đã xóa lần giải");
}

function createSession() {
  const name = prompt("Nhập tên session mới:", `Session ${appState.sessions.length + 1}`);
  if (!name || !name.trim()) return;

  const newSession = {
    id: generateId("session"),
    name: name.trim(),
    createdAt: Date.now(),
  };
  appState.sessions.push(newSession);
  appState.activeSessionId = newSession.id;
  StorageAdapter.save(appState);
  dom.timerDisplay.textContent = "0.00";
  renderAll();
  showToast(`Đã tạo session "${newSession.name}"`);
}

function renameActiveSession() {
  const active = getActiveSession();
  const nextName = prompt("Đổi tên session:", active.name);
  if (!nextName || !nextName.trim()) return;

  active.name = nextName.trim();
  StorageAdapter.save(appState);
  renderAll();
  showToast("Đã đổi tên session");
}

function deleteActiveSession() {
  if (appState.sessions.length <= 1) {
    showToast("Cần giữ lại ít nhất 1 session");
    return;
  }
  const active = getActiveSession();
  const confirmed = confirm(
    `Xóa session "${active.name}" cùng toàn bộ lịch sử giải trong session này?`
  );
  if (!confirmed) return;

  appState.solves = appState.solves.filter((s) => s.sessionId !== active.id);
  appState.sessions = appState.sessions.filter((s) => s.id !== active.id);
  appState.activeSessionId = appState.sessions[0].id;
  StorageAdapter.save(appState);
  renderAll();

  const latest = getSessionSolves()[0];
  dom.timerDisplay.textContent = latest ? formatSolveDisplay(latest) : "0.00";
  showToast(`Đã xóa session "${active.name}"`);
}

function clearActiveSessionSolves() {
  const solves = getSessionSolves();
  if (solves.length === 0) return;

  const active = getActiveSession();
  if (!confirm(`Xóa toàn bộ ${solves.length} lần giải trong "${active.name}"?`)) return;

  appState.solves = appState.solves.filter((s) => s.sessionId !== active.id);
  StorageAdapter.save(appState);
  dom.timerDisplay.textContent = "0.00";
  renderAll();
  showToast("Đã xóa sạch lịch sử session");
}

// ============================================================================
// 9. RENDER GIAO DIỆN
// ============================================================================

function renderSessions() {
  dom.sessionSelect.innerHTML = "";
  appState.sessions.forEach((session) => {
    const opt = document.createElement("option");
    opt.value = session.id;
    opt.textContent = session.name;
    opt.selected = session.id === appState.activeSessionId;
    dom.sessionSelect.appendChild(opt);
  });
}

function renderQuickStats(solves) {
  const bestMs = calculateBestMs(solves);
  const ao5Ms = calculateAverageOfN(solves, 5);
  const ao12Ms = calculateAverageOfN(solves, 12);

  const bestText = formatMs(bestMs);
  const ao5Text = formatMs(ao5Ms);
  const ao12Text = formatMs(ao12Ms);

  dom.timerPb.textContent = bestText;
  dom.timerAo5.textContent = ao5Text;
  dom.timerAo12.textContent = ao12Text;

  dom.historyBest.textContent = bestText;
  dom.historyAo5.textContent = ao5Text;
  dom.historyAo12.textContent = ao12Text;
  dom.historyCountLabel.textContent = `${solves.length} ${solves.length === 1 ? "solve" : "solves"}`;

  dom.mobileHistoryCount.textContent = String(solves.length);
  dom.mobileHistoryLast.textContent = `Last: ${solves.length > 0 ? formatSolveDisplay(solves[0]) : "--"}`;
}

function renderLastSolveActions(solves) {
  const latest = solves[0] || null;
  const disabled = !latest;

  dom.btnLastOk.disabled = disabled;
  dom.btnLastPlus2.disabled = disabled;
  dom.btnLastDnf.disabled = disabled;
  dom.btnLastDelete.disabled = disabled;

  dom.btnLastOk.classList.toggle("active-penalty", Boolean(latest && latest.penalty === PENALTY.OK));
  dom.btnLastPlus2.classList.toggle("active-penalty", Boolean(latest && latest.penalty === PENALTY.PLUS_TWO));
  dom.btnLastDnf.classList.toggle("active-penalty", Boolean(latest && latest.penalty === PENALTY.DNF));
}

function renderHistoryList(solves) {
  dom.historyList.innerHTML = "";

  if (solves.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "history-empty";
    emptyLi.textContent = "No solves yet";
    dom.historyList.appendChild(emptyLi);
    return;
  }

  const fragment = document.createDocumentFragment();
  solves.forEach((solve, idx) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.dataset.solveId = solve.id;

    const indexSpan = document.createElement("span");
    indexSpan.className = "history-index mono";
    indexSpan.textContent = `#${solves.length - idx}`;

    const timeSpan = document.createElement("span");
    timeSpan.className = "history-time mono";
    if (solve.penalty === PENALTY.DNF) timeSpan.classList.add("is-dnf");
    if (solve.penalty === PENALTY.PLUS_TWO) timeSpan.classList.add("is-plus2");
    timeSpan.textContent = formatSolveDisplay(solve);

    li.append(indexSpan, timeSpan);

    if (solve.penalty !== PENALTY.OK) {
      const badge = document.createElement("span");
      badge.className = `penalty-tag ${solve.penalty === PENALTY.DNF ? "dnf" : ""}`;
      badge.textContent = solve.penalty === PENALTY.DNF ? "DNF" : "+2";
      li.appendChild(badge);
    }

    fragment.appendChild(li);
  });

  dom.historyList.appendChild(fragment);
}

function renderAll() {
  const solves = getSessionSolves();
  renderSessions();
  renderQuickStats(solves);
  renderLastSolveActions(solves);
  renderHistoryList(solves);
  dom.toggleInspection.checked = Boolean(appState.settings.inspectionEnabled);
  statisticsController.render();
}

// ============================================================================
// 10. MODAL & MOBILE DRAWER
// ============================================================================

function openSolveModal(solveId) {
  const solve = appState.solves.find((s) => s.id === solveId);
  if (!solve) return;

  runtime.selectedModalSolveId = solveId;
  dom.modalSolveTime.textContent = formatSolveDisplay(solve);
  dom.modalSolveDate.textContent = new Date(solve.createdAt).toLocaleString("vi-VN");
  dom.modalSolveScramble.textContent = solve.scramble;

  dom.modalBtnOk.classList.toggle("active-penalty", solve.penalty === PENALTY.OK);
  dom.modalBtnPlus2.classList.toggle("active-penalty", solve.penalty === PENALTY.PLUS_TWO);
  dom.modalBtnDnf.classList.toggle("active-penalty", solve.penalty === PENALTY.DNF);

  dom.solveModal.classList.remove("hidden");
}

function closeSolveModal() {
  runtime.selectedModalSolveId = null;
  dom.solveModal.classList.add("hidden");
}

function openHistoryDrawer() {
  dom.historyPanel.classList.add("open");
  dom.historyBackdrop.classList.remove("hidden");
}

function closeHistoryDrawer() {
  dom.historyPanel.classList.remove("open");
  dom.historyBackdrop.classList.add("hidden");
}

// ============================================================================
// 11. SỰ KIỆN BÀN PHÍM & CẢM ỨNG
// ============================================================================

function isTypingOrModalOpen() {
  if (!dom.solveModal.classList.contains("hidden")) return true;
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isInteractiveElement(target) {
  return Boolean(target && target.closest("button, select, input, a, label"));
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dom.solveModal.classList.contains("hidden")) {
    closeSolveModal();
    return;
  }

  if (runtime.currentView !== "timer") return;
  if (isTypingOrModalOpen()) return;

  if (runtime.timerState === TIMER_STATE.RUNNING) {
    if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "Escape") {
      cancelTimerFlow();
    } else {
      stopRunningSolve();
    }
    return;
  }

  if (e.key === "Escape" && runtime.timerState === TIMER_STATE.INSPECTION) {
    e.preventDefault();
    cancelTimerFlow();
    return;
  }

  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;

    if (runtime.timerState === TIMER_STATE.IDLE) {
      if (appState.settings.inspectionEnabled) {
        startInspection();
      } else {
        beginHoldToReady();
      }
    } else if (runtime.timerState === TIMER_STATE.INSPECTION) {
      beginHoldToReady();
    }
    return;
  }

  if (runtime.timerState === TIMER_STATE.IDLE && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const key = e.key.toLowerCase();
    const latest = getSessionSolves()[0];

    if (key === "n") {
      e.preventDefault();
      loadNextScramble();
    } else if (key === "2" && latest) {
      e.preventDefault();
      updateSolvePenalty(latest.id, PENALTY.PLUS_TWO);
    } else if (key === "d" && latest) {
      e.preventDefault();
      updateSolvePenalty(latest.id, PENALTY.DNF);
    } else if ((e.key === "Delete" || e.key === "Backspace") && e.shiftKey && latest) {
      e.preventDefault();
      deleteSolve(latest.id);
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (runtime.currentView !== "timer") return;

  if (runtime.timerState === TIMER_STATE.STOPPED_LOCK) {
    runtime.timerState = TIMER_STATE.IDLE;
    return;
  }

  if (e.code === "Space") {
    e.preventDefault();
    releaseHold();
  }
});

dom.timerTouchZone.addEventListener("pointerdown", (e) => {
  if (isInteractiveElement(e.target)) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;

  e.preventDefault();

  if (runtime.timerState === TIMER_STATE.RUNNING) {
    stopRunningSolve();
    return;
  }

  runtime.activePointerId = e.pointerId;
  try {
    dom.timerTouchZone.setPointerCapture(e.pointerId);
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ capture
  }

  if (runtime.timerState === TIMER_STATE.IDLE) {
    if (appState.settings.inspectionEnabled) {
      startInspection();
    } else {
      beginHoldToReady();
    }
  } else if (runtime.timerState === TIMER_STATE.INSPECTION) {
    beginHoldToReady();
  }
});

function handlePointerEnd(e) {
  if (runtime.timerState === TIMER_STATE.STOPPED_LOCK) {
    runtime.timerState = TIMER_STATE.IDLE;
    runtime.activePointerId = null;
    return;
  }

  if (runtime.activePointerId !== null && e.pointerId !== runtime.activePointerId) return;
  runtime.activePointerId = null;
  releaseHold();
}

dom.timerTouchZone.addEventListener("pointerup", handlePointerEnd);
dom.timerTouchZone.addEventListener("pointercancel", handlePointerEnd);
dom.timerTouchZone.addEventListener("contextmenu", (e) => e.preventDefault());

// ============================================================================
// 12. GẮN SỰ KIỆN CHO CÁC NÚT GIAO DIỆN
// ============================================================================

dom.navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetView = btn.dataset.nav;
    if (targetView) navigateTo(targetView);
  });
});

dom.sessionSelect.addEventListener("change", (e) => {
  appState.activeSessionId = e.target.value;
  StorageAdapter.save(appState);
  const latest = getSessionSolves()[0];
  dom.timerDisplay.textContent = latest ? formatSolveDisplay(latest) : "0.00";
  renderAll();
});

dom.btnNewSession.addEventListener("click", createSession);
dom.btnRenameSession.addEventListener("click", renameActiveSession);
dom.btnDeleteSession.addEventListener("click", deleteActiveSession);

dom.toggleInspection.addEventListener("change", (e) => {
  appState.settings.inspectionEnabled = e.target.checked;
  StorageAdapter.save(appState);
  showToast(e.target.checked ? "Đã bật Inspection 15s" : "Đã tắt Inspection");
});

dom.btnNewScramble.addEventListener("click", loadNextScramble);

dom.btnCopyScramble.addEventListener("click", async () => {
  if (!runtime.currentScramble) return;
  try {
    await navigator.clipboard.writeText(runtime.currentScramble);
    showToast("Đã sao chép scramble");
  } catch {
    showToast("Không thể sao chép tự động");
  }
});

dom.btnLastOk.addEventListener("click", () => {
  const latest = getSessionSolves()[0];
  if (latest) updateSolvePenalty(latest.id, PENALTY.OK);
});
dom.btnLastPlus2.addEventListener("click", () => {
  const latest = getSessionSolves()[0];
  if (latest) updateSolvePenalty(latest.id, PENALTY.PLUS_TWO);
});
dom.btnLastDnf.addEventListener("click", () => {
  const latest = getSessionSolves()[0];
  if (latest) updateSolvePenalty(latest.id, PENALTY.DNF);
});
dom.btnLastDelete.addEventListener("click", () => {
  const latest = getSessionSolves()[0];
  if (latest) deleteSolve(latest.id);
});

dom.historyList.addEventListener("click", (e) => {
  const item = e.target.closest(".history-item");
  if (!item) return;
  openSolveModal(item.dataset.solveId);
});

dom.btnClearSession.addEventListener("click", clearActiveSessionSolves);
dom.btnMobileHistory.addEventListener("click", openHistoryDrawer);
dom.btnCloseHistory.addEventListener("click", closeHistoryDrawer);
dom.historyBackdrop.addEventListener("click", closeHistoryDrawer);

dom.btnCloseModal.addEventListener("click", closeSolveModal);
dom.solveModal.addEventListener("click", (e) => {
  if (e.target === dom.solveModal) closeSolveModal();
});
dom.modalBtnOk.addEventListener("click", () => {
  if (runtime.selectedModalSolveId) updateSolvePenalty(runtime.selectedModalSolveId, PENALTY.OK);
});
dom.modalBtnPlus2.addEventListener("click", () => {
  if (runtime.selectedModalSolveId) updateSolvePenalty(runtime.selectedModalSolveId, PENALTY.PLUS_TWO);
});
dom.modalBtnDnf.addEventListener("click", () => {
  if (runtime.selectedModalSolveId) updateSolvePenalty(runtime.selectedModalSolveId, PENALTY.DNF);
});
dom.modalBtnDelete.addEventListener("click", () => {
  if (runtime.selectedModalSolveId) deleteSolve(runtime.selectedModalSolveId);
});

// ============================================================================
// 13. KHỞI CHẠY BAN ĐẦU
// ============================================================================

function init() {
  renderAll();
  algorithmsController.render();
  roomController.init();
  const latest = getSessionSolves()[0];
  if (latest) {
    dom.timerDisplay.textContent = formatSolveDisplay(latest);
  }
  loadNextScramble();
}

init();