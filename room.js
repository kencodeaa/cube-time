/**
 * CUBE TIME — Giai đoạn 4: Module ONLINE ROOM (Simultaneous & Turn-Based)
 * Kết nối Supabase Database + Realtime + Presence.
 * Tách biệt hoàn toàn với lịch sử solve cá nhân (Timer cá nhân vẫn chạy độc lập khi offline).
 */

import {
  isSupabaseConfigured,
  getSupabaseClient,
  ensureAnonymousUser,
  calibrateServerClock,
  getServerNowMs,
} from "./supabase.js";
import { PENALTY, formatMs, formatSolveDisplay } from "./statistics.js";

const RECENT_ROOMS_KEY = "cubetime_recent_rooms_v1";
const ACTIVE_ROOM_KEY = "cubetime_active_room_v1";
const HOLD_DELAY_MS = 300;
const HEARTBEAT_INTERVAL_MS = 25000;

function loadRecentRooms() {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecentRoom(roomCode, mode, nickname) {
  try {
    const list = loadRecentRooms().filter((r) => r.roomCode !== roomCode);
    list.unshift({ roomCode, mode, nickname, visitedAt: Date.now() });
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // Bỏ qua lỗi quota
  }
}

function saveActiveRoomSession(roomCode, nickname) {
  try {
    localStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify({ roomCode, nickname }));
  } catch {
    // Bỏ qua
  }
}

function loadActiveRoomSession() {
  try {
    const raw = localStorage.getItem(ACTIVE_ROOM_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearActiveRoomSession() {
  try {
    localStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // Bỏ qua
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function createRoomController({ generateScramble, showToast, isViewActive }) {
  const state = {
    user: null,
    room: null,
    members: [],
    rounds: [],
    results: [],
    currentRound: null,
    myMember: null,

    channel: null,
    presenceOnlineUserIds: new Set(),
    heartbeatId: null,
    connectionStatus: "DISCONNECTED",

    timerPhase: "IDLE", // IDLE | COUNTDOWN | HOLDING | READY | SOLVING | REVIEW | SUBMITTED
    holdTimeoutId: null,
    activePointerId: null,
    rafId: null,
    solveStartPerf: 0,
    pendingTimeMs: 0,
    pendingPenalty: PENALTY.OK,
    isSubmitting: false,
    isStartingRound: false,
  };

  const els = {
    configAlert: document.getElementById("room-config-alert"),
    connBanner: document.getElementById("room-connection-banner"),
    expiredBanner: document.getElementById("room-expired-banner"),

    homeScreen: document.getElementById("room-home-screen"),
    lobbyScreen: document.getElementById("room-lobby-screen"),

    createForm: document.getElementById("room-create-form"),
    createNick: document.getElementById("room-create-nick"),
    createMode: document.getElementById("room-create-mode"),
    createRounds: document.getElementById("room-create-rounds"),
    createBtn: document.getElementById("room-create-btn"),

    joinForm: document.getElementById("room-join-form"),
    joinCode: document.getElementById("room-join-code"),
    joinNick: document.getElementById("room-join-nick"),
    joinBtn: document.getElementById("room-join-btn"),
    recentList: document.getElementById("room-recent-list"),

    codeText: document.getElementById("room-code-display"),
    modeBadge: document.getElementById("room-mode-badge"),
    roundBadge: document.getElementById("room-round-badge"),
    statusBadge: document.getElementById("room-status-badge"),
    copyCodeBtn: document.getElementById("room-copy-code-btn"),
    readyBtn: document.getElementById("room-ready-btn"),
    startRoundBtn: document.getElementById("room-start-round-btn"),
    arenaReadyBtn: document.getElementById("room-arena-ready-btn"),
    arenaStartRoundBtn: document.getElementById("room-arena-start-round-btn"),
    nextRoundActions: document.getElementById("room-next-round-actions"),
    leaveBtn: document.getElementById("room-leave-btn"),
    expiredBackBtn: document.getElementById("room-expired-back-btn"),

    arenaBox: document.getElementById("room-arena-box"),
    turnBanner: document.getElementById("room-turn-banner"),
    skipTurnBtn: document.getElementById("room-skip-turn-btn"),
    scrambleText: document.getElementById("room-scramble-text"),
    timerPad: document.getElementById("room-timer-pad"),
    timerStatus: document.getElementById("room-timer-status"),
    timerDisplay: document.getElementById("room-timer-display"),
    submitRow: document.getElementById("room-submit-row"),
    penOkBtn: document.getElementById("room-pen-ok"),
    penPlus2Btn: document.getElementById("room-pen-plus2"),
    penDnfBtn: document.getElementById("room-pen-dnf"),
    submitResultBtn: document.getElementById("room-submit-result-btn"),

    memberCount: document.getElementById("room-member-count"),
    membersList: document.getElementById("room-members-list"),
    resultsTbody: document.getElementById("room-results-tbody"),
  };

  async function fetchFullRoomState(roomId) {
    const supabase = getSupabaseClient();

    const { data: roomData, error: roomErr } = await supabase
      .from("rooms")
      .select("*")
      .eq("id", roomId)
      .single();

    if (roomErr || !roomData) {
      throw new Error("Không tìm thấy phòng hoặc bạn không có quyền truy cập.");
    }

    if (roomData.status === "EXPIRED" || new Date(roomData.expires_at).getTime() <= Date.now()) {
      state.room = { ...roomData, status: "EXPIRED" };
      showExpiredState();
      return;
    }

    const [{ data: membersData, error: memErr }, { data: roundsData, error: rndErr }] =
      await Promise.all([
        supabase
          .from("room_members")
          .select("*")
          .eq("room_id", roomId)
          .neq("status", "LEFT")
          .order("turn_order", { ascending: true })
          .order("joined_at", { ascending: true }),
        supabase
          .from("room_rounds")
          .select("*")
          .eq("room_id", roomId)
          .order("round_number", { ascending: true }),
      ]);

    if (memErr) throw memErr;
    if (rndErr) throw rndErr;

    const roundIds = (roundsData || []).map((r) => r.id);
    let resultsData = [];
    if (roundIds.length > 0) {
      const { data: resData, error: resErr } = await supabase
        .from("room_results")
        .select("*")
        .in("round_id", roundIds)
        .order("submitted_at", { ascending: true });
      if (resErr) throw resErr;
      resultsData = resData || [];
    }

    state.room = roomData;
    state.members = membersData || [];
    state.rounds = roundsData || [];
    state.results = resultsData;
    state.currentRound =
      state.rounds.find((r) => r.round_number === roomData.current_round) || null;
    state.myMember = state.members.find((m) => m.user_id === state.user?.id) || null;

    syncTimerPhaseWithServer();
    renderLobby();
  }

  async function subscribeToRoom(roomId) {
    await unsubscribeFromRoom();
    const supabase = getSupabaseClient();

    const channel = supabase.channel(`cubetime-room:${roomId}`, {
      config: {
        presence: { key: state.user.id },
      },
    });

    const refresh = () => {
      if (state.room?.id === roomId) {
        fetchFullRoomState(roomId).catch((err) => console.error("Sync error:", err));
      }
    };

    channel
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        refresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` },
        refresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "room_rounds", filter: `room_id=eq.${roomId}` },
        refresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "room_results" },
        () => {
          refresh();
        }
      )
      .on("presence", { event: "sync" }, () => {
        const presenceState = channel.presenceState();
        state.presenceOnlineUserIds = new Set(Object.keys(presenceState));
        renderMembers();
      });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnectionStatus("CONNECTED");
        if (state.myMember) {
          await channel.track({
            user_id: state.user.id,
            nickname: state.myMember.nickname,
          });
        }
        refresh();
      } else if (status === "TIMED_OUT" || status === "CHANNEL_ERROR" || status === "CLOSED") {
        if (state.room) {
          setConnectionStatus("RECONNECTING");
        }
      }
    });

    state.channel = channel;

    clearInterval(state.heartbeatId);
    state.heartbeatId = setInterval(() => {
      if (state.room && state.connectionStatus === "CONNECTED") {
        supabase.rpc("heartbeat_member", { p_room_id: state.room.id }).then(({ error }) => {
          if (error) console.warn("Heartbeat warning:", error.message);
        });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  async function unsubscribeFromRoom() {
    clearInterval(state.heartbeatId);
    state.heartbeatId = null;
    state.presenceOnlineUserIds.clear();

    if (state.channel) {
      const supabase = getSupabaseClient();
      try {
        await supabase.removeChannel(state.channel);
      } catch {
        // Bỏ qua lỗi khi remove
      }
      state.channel = null;
    }
  }

  function setConnectionStatus(status) {
    state.connectionStatus = status;
    if (status === "RECONNECTING") {
      els.connBanner.textContent = "Mất kết nối tạm thời — đang đồng bộ lại phòng từ server...";
      els.connBanner.classList.remove("hidden", "banner-error");
    } else if (status === "ERROR") {
      els.connBanner.textContent = "Lỗi kết nối Supabase. Bạn vẫn có thể quay lại Timer cá nhân bình thường.";
      els.connBanner.classList.remove("hidden");
      els.connBanner.classList.add("banner-error");
    } else {
      els.connBanner.classList.add("hidden");
    }
  }

  async function handleCreateRoom(e) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      showToast("Chưa cấu hình Supabase trong supabase.js");
      return;
    }

    const nickname = els.createNick.value.trim();
    const mode = els.createMode.value;
    const rounds = Number(els.createRounds.value);

    if (!nickname) {
      showToast("Vui lòng nhập nickname");
      return;
    }

    els.createBtn.disabled = true;
    try {
      state.user = await ensureAnonymousUser();
      await calibrateServerClock();

      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc("create_room", {
        p_nickname: nickname,
        p_mode: mode,
        p_rounds: rounds,
      });

      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;

      saveRecentRoom(room.room_code, room.mode, nickname);
      saveActiveRoomSession(room.room_code, nickname);
      await enterRoom(room.id);
      showToast(`Đã tạo phòng ${room.room_code}`);
    } catch (err) {
      console.error("Create room error:", err);
      showToast(err.message || "Không thể tạo phòng");
    } finally {
      els.createBtn.disabled = false;
    }
  }

  async function joinByCode(roomCode, nickname) {
    if (!isSupabaseConfigured()) {
      showToast("Chưa cấu hình Supabase trong supabase.js");
      return;
    }

    const cleanCode = String(roomCode || "").trim().toUpperCase();
    const cleanNick = String(nickname || "").trim();
    if (!cleanCode || !cleanNick) {
      showToast("Vui lòng nhập đầy đủ mã phòng và nickname");
      return;
    }

    els.joinBtn.disabled = true;
    try {
      state.user = await ensureAnonymousUser();
      await calibrateServerClock();

      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc("join_room", {
        p_room_code: cleanCode,
        p_nickname: cleanNick,
      });

      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;

      saveRecentRoom(room.room_code, room.mode, cleanNick);
      saveActiveRoomSession(room.room_code, cleanNick);
      await enterRoom(room.id);
      showToast(`Đã tham gia phòng ${room.room_code}`);
    } catch (err) {
      console.error("Join room error:", err);
      showToast(err.message || "Không thể tham gia phòng");
    } finally {
      els.joinBtn.disabled = false;
    }
  }

  async function enterRoom(roomId) {
    els.expiredBanner.classList.add("hidden");
    els.homeScreen.classList.add("hidden");
    els.lobbyScreen.classList.remove("hidden");

    await fetchFullRoomState(roomId);
    await subscribeToRoom(roomId);
  }

  async function leaveCurrentRoom() {
    stopRoomTimerLoop();
    clearHoldTimer();
    const roomId = state.room?.id;

    await unsubscribeFromRoom();
    clearActiveRoomSession();

    if (roomId && isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseClient();
        await supabase.rpc("leave_room", { p_room_id: roomId });
      } catch (err) {
        console.warn("Leave room RPC warning:", err.message);
      }
    }

    state.room = null;
    state.members = [];
    state.rounds = [];
    state.results = [];
    state.currentRound = null;
    state.myMember = null;
    state.timerPhase = "IDLE";

    els.lobbyScreen.classList.add("hidden");
    els.expiredBanner.classList.add("hidden");
    els.homeScreen.classList.remove("hidden");
    setConnectionStatus("DISCONNECTED");
    renderRecentRooms();
  }

  async function toggleReady() {
    if (!state.room || !state.myMember) return;
    els.readyBtn.disabled = true;
    if (els.arenaReadyBtn) els.arenaReadyBtn.disabled = true;
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc("set_member_ready", {
        p_room_id: state.room.id,
        p_ready: !state.myMember.ready,
      });
      if (error) throw error;
      await fetchFullRoomState(state.room.id);
    } catch (err) {
      showToast(err.message || "Không thể đổi trạng thái Ready");
    } finally {
      els.readyBtn.disabled = false;
      if (els.arenaReadyBtn) els.arenaReadyBtn.disabled = false;
    }
  }

  async function startNextRound() {
    if (!state.room || state.isStartingRound) return;
    state.isStartingRound = true;
    els.startRoundBtn.disabled = true;
    if (els.arenaStartRoundBtn) els.arenaStartRoundBtn.disabled = true;

    try {
      const scramble = await generateScramble();
      if (!scramble) throw new Error("Không tạo được scramble WCA.");

      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc("start_room_round", {
        p_room_id: state.room.id,
        p_scramble: scramble,
      });
      if (error) throw error;
      await fetchFullRoomState(state.room.id);
    } catch (err) {
      showToast(err.message || "Chưa thể bắt đầu round");
    } finally {
      state.isStartingRound = false;
      renderLobby();
    }
  }

  async function submitPendingResult() {
    if (!state.currentRound || state.isSubmitting) return;
    state.isSubmitting = true;
    els.submitResultBtn.disabled = true;

    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc("submit_room_result", {
        p_round_id: state.currentRound.id,
        p_time_ms: state.pendingTimeMs,
        p_penalty: state.pendingPenalty,
      });
      if (error) throw error;

      state.timerPhase = "SUBMITTED";
      showToast("Đã gửi kết quả lên phòng");
      await fetchFullRoomState(state.room.id);
    } catch (err) {
      showToast(err.message || "Không thể gửi kết quả");
    } finally {
      state.isSubmitting = false;
      els.submitResultBtn.disabled = false;
    }
  }

  async function skipOfflineTurn() {
    if (!state.currentRound) return;
    if (!confirm("Bỏ qua lượt của người chơi đang offline (ghi nhận SKIPPED)?")) return;

    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc("skip_turn_member", {
        p_round_id: state.currentRound.id,
      });
      if (error) throw error;
      showToast("Đã chuyển sang người chơi tiếp theo");
      await fetchFullRoomState(state.room.id);
    } catch (err) {
      showToast(err.message || "Không thể bỏ qua lượt");
    }
  }

  function clearHoldTimer() {
    if (state.holdTimeoutId !== null) {
      clearTimeout(state.holdTimeoutId);
      state.holdTimeoutId = null;
    }
  }

  function stopRoomTimerLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function hasSubmittedForRound(roundId, memberId) {
    return state.results.some((r) => r.round_id === roundId && r.member_id === memberId);
  }

  function syncTimerPhaseWithServer() {
    const round = state.currentRound;
    const room = state.room;
    const me = state.myMember;

    if (!round || !room || !me || room.status === "LOBBY" || room.status === "FINISHED") {
      stopRoomTimerLoop();
      state.timerPhase = "IDLE";
      return;
    }

    if (hasSubmittedForRound(round.id, me.id) || round.status === "COMPLETED") {
      stopRoomTimerLoop();
      state.timerPhase = "SUBMITTED";
      return;
    }

    if (room.mode === "SIMULTANEOUS") {
      const startAtMs = new Date(round.start_at).getTime();
      if (state.timerPhase === "REVIEW") return;

      const startCountdownAndSolveLoop = () => {
        stopRoomTimerLoop();
        const tick = () => {
          if (!state.currentRound || state.currentRound.id !== round.id) return;
          const nowServerMs = getServerNowMs();
          const diff = startAtMs - nowServerMs;

          if (diff > 0) {
            state.timerPhase = "COUNTDOWN";
            const sec = Math.ceil(diff / 1000);
            els.timerDisplay.textContent = String(sec);
            els.timerStatus.textContent = "Get Ready — Simultaneous Start";
            setPadVisual("state-inspection");
          } else {
            if (state.timerPhase !== "SOLVING") {
              state.timerPhase = "SOLVING";
              els.timerStatus.textContent = "Solving — Tap or Press Any Key to Stop";
              setPadVisual("state-running");
            }
            const elapsedMs = Math.max(0, nowServerMs - startAtMs);
            els.timerDisplay.textContent = formatMs(elapsedMs);
          }

          if (state.timerPhase === "COUNTDOWN" || state.timerPhase === "SOLVING") {
            state.rafId = requestAnimationFrame(tick);
          }
        };
        state.rafId = requestAnimationFrame(tick);
      };

      if (state.timerPhase === "IDLE" || state.timerPhase === "SUBMITTED") {
        startCountdownAndSolveLoop();
      }
    } else if (room.mode === "TURN_BASED") {
      if (
        state.timerPhase === "HOLDING" ||
        state.timerPhase === "READY" ||
        state.timerPhase === "SOLVING" ||
        state.timerPhase === "REVIEW"
      ) {
        return;
      }
      state.timerPhase = "IDLE";
    }
  }

  function setPadVisual(stateClass) {
    els.timerPad.classList.remove("state-holding", "state-ready", "state-inspection", "state-running");
    if (stateClass) els.timerPad.classList.add(stateClass);
  }

  function canUseTurnBasedTimer() {
    return (
      state.room?.mode === "TURN_BASED" &&
      state.currentRound &&
      state.currentRound.status !== "COMPLETED" &&
      state.myMember &&
      state.currentRound.current_turn_member_id === state.myMember.id &&
      !hasSubmittedForRound(state.currentRound.id, state.myMember.id)
    );
  }

  function beginRoomHold() {
    if (!canUseTurnBasedTimer()) return;
    if (state.timerPhase !== "IDLE") return;

    state.timerPhase = "HOLDING";
    setPadVisual("state-holding");
    els.timerStatus.textContent = "Keep Holding...";

    clearHoldTimer();
    state.holdTimeoutId = setTimeout(() => {
      if (state.timerPhase === "HOLDING") {
        state.timerPhase = "READY";
        setPadVisual("state-ready");
        els.timerStatus.textContent = "Ready — Release to Start";
      }
    }, HOLD_DELAY_MS);
  }

  function releaseRoomHold() {
    clearHoldTimer();
    if (state.timerPhase === "READY") {
      startTurnBasedSolve();
    } else if (state.timerPhase === "HOLDING") {
      state.timerPhase = "IDLE";
      setPadVisual("");
      els.timerStatus.textContent = "Your Turn — Hold Space or Touch (0.3s)";
    }
  }

  function startTurnBasedSolve() {
    stopRoomTimerLoop();
    state.timerPhase = "SOLVING";
    state.solveStartPerf = performance.now();
    setPadVisual("state-running");
    els.timerStatus.textContent = "Solving...";

    const tick = () => {
      if (state.timerPhase !== "SOLVING") return;
      els.timerDisplay.textContent = formatMs(performance.now() - state.solveStartPerf);
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function stopRoomSolve() {
    stopRoomTimerLoop();
    let elapsedMs = 0;

    if (state.room?.mode === "SIMULTANEOUS" && state.currentRound?.start_at) {
      const startAtMs = new Date(state.currentRound.start_at).getTime();
      elapsedMs = Math.max(10, Math.round(getServerNowMs() - startAtMs));
    } else {
      elapsedMs = Math.max(10, Math.round(performance.now() - state.solveStartPerf));
    }

    state.timerPhase = "REVIEW";
    state.pendingTimeMs = elapsedMs;
    state.pendingPenalty = PENALTY.OK;
    setPadVisual("");
    els.timerStatus.textContent = "Review & Submit Result";
    renderReviewBar();
  }

  function showExpiredState() {
    stopRoomTimerLoop();
    clearHoldTimer();
    els.expiredBanner.classList.remove("hidden");
    els.arenaBox.classList.add("hidden");
  }

  function renderRecentRooms() {
    const recents = loadRecentRooms();
    els.recentList.innerHTML = "";
    if (recents.length === 0) {
      els.recentList.innerHTML = '<li class="history-meta">Chưa có phòng gần đây.</li>';
      return;
    }

    recents.forEach((item) => {
      const li = document.createElement("li");
      li.className = "room-recent-item";
      li.innerHTML = `
        <div>
          <strong class="mono">${escapeHtml(item.roomCode)}</strong>
          <span class="history-meta">${escapeHtml(item.mode)} · ${escapeHtml(item.nickname)}</span>
        </div>
        <button type="button" class="alg-mini-btn alg-mini-accent" data-rejoin-code="${escapeHtml(item.roomCode)}" data-rejoin-nick="${escapeHtml(item.nickname)}">Rejoin</button>
      `;
      els.recentList.appendChild(li);
    });
  }

  function renderMembers() {
    const members = state.members;
    els.memberCount.textContent = String(members.length);
    els.membersList.innerHTML = "";

    members.forEach((m) => {
      const isOnline =
        state.presenceOnlineUserIds.has(m.user_id) ||
        Date.now() - new Date(m.last_seen_at).getTime() < 45000;
      const isMe = state.myMember && m.id === state.myMember.id;
      const isTurn =
        state.room?.mode === "TURN_BASED" &&
        state.currentRound?.current_turn_member_id === m.id &&
        state.currentRound?.status !== "COMPLETED";

      let solveStateText = m.ready ? "Ready" : "Not Ready";
      const roundDoneWaitingNext = state.currentRound?.status === "COMPLETED" &&
        state.room?.current_round < state.room?.rounds &&
        state.room?.status !== "FINISHED";
      if (roundDoneWaitingNext) {
        solveStateText = m.ready ? "Ready" : "Waiting";
      } else if (state.currentRound && state.room.status === "ACTIVE") {
        const res = state.results.find(
          (r) => r.round_id === state.currentRound.id && r.member_id === m.id
        );
        if (res) solveStateText = res.status === "SKIPPED" ? "Skipped" : "Completed";
        else if (isTurn) solveStateText = "Solving";
        else if (state.room.mode === "SIMULTANEOUS") solveStateText = "Solving";
        else solveStateText = "Waiting";
      }

      const li = document.createElement("li");
      li.className = `room-member-item ${isTurn ? "is-turn" : ""}`;
      li.innerHTML = `
        <div class="room-member-left">
          <span class="presence-dot ${isOnline ? "online" : "offline"}" title="${isOnline ? "Online" : "Offline"}"></span>
          <span class="room-member-name">${escapeHtml(m.nickname)}${isMe ? " (You)" : ""}</span>
        </div>
        <div class="room-member-right">
          <span class="room-state-pill ${m.ready ? "ready" : ""}">${escapeHtml(solveStateText)}</span>
        </div>
      `;
      els.membersList.appendChild(li);
    });
  }

  function renderReviewBar() {
    const showReview = state.timerPhase === "REVIEW";
    els.submitRow.classList.toggle("hidden", !showReview);
    if (!showReview) return;

    const preview = formatSolveDisplay({
      timeMs: state.pendingTimeMs,
      penalty: state.pendingPenalty,
    });
    els.timerDisplay.textContent = preview;
    els.penOkBtn.classList.toggle("active-penalty", state.pendingPenalty === PENALTY.OK);
    els.penPlus2Btn.classList.toggle("active-penalty", state.pendingPenalty === PENALTY.PLUS_TWO);
    els.penDnfBtn.classList.toggle("active-penalty", state.pendingPenalty === PENALTY.DNF);
  }

  function renderResultsTable() {
    els.resultsTbody.innerHTML = "";
    if (state.results.length === 0) {
      els.resultsTbody.innerHTML =
        '<tr><td colspan="5" class="stats-table-empty">Chưa có kết quả nào trong phòng.</td></tr>';
      return;
    }

    const memberMap = new Map(state.members.map((m) => [m.id, m]));
    const roundMap = new Map(state.rounds.map((r) => [r.id, r]));

    const sorted = [...state.results].sort(
      (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
    );

    sorted.forEach((res) => {
      const mem = memberMap.get(res.member_id);
      const rnd = roundMap.get(res.round_id);
      const nick = mem ? mem.nickname : "Unknown";
      const roundNum = rnd ? rnd.round_number : "?";
      const displayTime =
        res.status === "SKIPPED"
          ? "SKIPPED"
          : formatSolveDisplay({ timeMs: res.time_ms, penalty: res.penalty });

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(nick)}</td>
        <td class="mono">#${roundNum}</td>
        <td class="mono ${res.penalty === PENALTY.DNF ? "is-dnf" : res.penalty === PENALTY.PLUS_TWO ? "is-plus2" : ""}">${displayTime}</td>
        <td>${res.penalty === PENALTY.DNF ? '<span class="penalty-tag dnf">DNF</span>' : res.penalty === PENALTY.PLUS_TWO ? '<span class="penalty-tag">+2</span>' : '<span class="penalty-normal">OK</span>'}</td>
        <td>${escapeHtml(res.status)}</td>
      `;
      els.resultsTbody.appendChild(tr);
    });
  }

  function renderLobby() {
    const room = state.room;
    if (!room) return;

    els.codeText.textContent = room.room_code;
    els.modeBadge.textContent = room.mode === "SIMULTANEOUS" ? "Simultaneous" : "Turn-Based";
    els.roundBadge.textContent = `Round ${room.current_round} / ${room.rounds}`;
    els.statusBadge.textContent = room.status;

    const myReady = Boolean(state.myMember?.ready);
    const roundInProgress = Boolean(state.currentRound && state.currentRound.status !== "COMPLETED");
    const roundCompleted = Boolean(state.currentRound && state.currentRound.status === "COMPLETED");
    const hasMoreRounds = room.current_round < room.rounds;
    const roomCanContinue = room.status !== "FINISHED" && room.status !== "EXPIRED";
    const canToggleReady =
      roomCanContinue && (room.status === "LOBBY" || (roundCompleted && hasMoreRounds));
    const allReady = state.members.length > 0 &&
      state.members.filter((m) => m.status !== "LEFT").every((m) => m.ready);
    const canStart =
      roomCanContinue &&
      !roundInProgress &&
      allReady &&
      hasMoreRounds &&
      !state.isStartingRound;

    const readyLabel = myReady ? "✓ Ready — Click to Unready" : "Ready for Next Round";
    els.readyBtn.textContent = room.current_round === 0
      ? (myReady ? "✓ Ready — Click to Unready" : "Ready")
      : readyLabel;
    els.readyBtn.classList.toggle("active-penalty", myReady);
    els.readyBtn.classList.toggle("hidden", !canToggleReady);

    els.startRoundBtn.disabled = !canStart;
    els.startRoundBtn.classList.toggle("hidden", !roomCanContinue || !hasMoreRounds);
    els.startRoundBtn.textContent =
      room.current_round === 0 ? "Start Round 1" : `Start Round ${room.current_round + 1}`;

    // Show a second, contextual control directly below the completed arena.
    // This keeps the next-round action visible to participants without scrolling
    // back to the lobby header.
    if (els.nextRoundActions) {
      const showNextRoundActions = roundCompleted && hasMoreRounds && roomCanContinue;
      els.nextRoundActions.classList.toggle("hidden", !showNextRoundActions);
    }
    if (els.arenaReadyBtn) {
      els.arenaReadyBtn.textContent = myReady ? "✓ Ready — Click to Unready" : "Ready for Next Round";
      els.arenaReadyBtn.classList.toggle("active-penalty", myReady);
      els.arenaReadyBtn.disabled = !canToggleReady;
    }
    if (els.arenaStartRoundBtn) {
      els.arenaStartRoundBtn.textContent = `Start Round ${room.current_round + 1}`;
      els.arenaStartRoundBtn.disabled = !canStart;
    }

    const showArena = Boolean(state.currentRound);
    els.arenaBox.classList.toggle("hidden", !showArena);

    if (showArena) {
      els.scrambleText.textContent = state.currentRound.scramble;

      if (room.mode === "TURN_BASED") {
        const turnMember = state.members.find(
          (m) => m.id === state.currentRound.current_turn_member_id
        );
        const isMyTurn = canUseTurnBasedTimer();
        const turnOnline =
          turnMember &&
          (state.presenceOnlineUserIds.has(turnMember.user_id) ||
            Date.now() - new Date(turnMember.last_seen_at).getTime() < 45000);

        if (state.currentRound.status === "COMPLETED") {
          els.turnBanner.textContent = hasMoreRounds && roomCanContinue
            ? "Round Completed — Ready for next round"
            : "All rounds completed";
          els.skipTurnBtn.classList.add("hidden");
        } else if (isMyTurn) {
          els.turnBanner.textContent = "Your Turn! Hold Space or Touch (0.3s) to solve";
          els.skipTurnBtn.classList.add("hidden");
        } else if (turnMember) {
          els.turnBanner.textContent = `Current Turn: ${turnMember.nickname}${turnOnline ? "" : " (Offline)"}`;
          els.skipTurnBtn.classList.toggle("hidden", turnOnline);
        } else {
          els.turnBanner.textContent = "Waiting...";
          els.skipTurnBtn.classList.add("hidden");
        }

        if (state.timerPhase === "IDLE") {
          els.timerDisplay.textContent = "0.00";
          els.timerStatus.textContent = isMyTurn
            ? "Your Turn — Hold Space or Touch (0.3s)"
            : state.currentRound.status === "COMPLETED"
              ? "Round Completed"
              : "Waiting for current player";
        } else if (state.timerPhase === "SUBMITTED") {
          const myRes = state.results.find(
            (r) => r.round_id === state.currentRound.id && r.member_id === state.myMember?.id
          );
          els.timerDisplay.textContent = myRes
            ? myRes.status === "SKIPPED"
              ? "SKIPPED"
              : formatSolveDisplay({ timeMs: myRes.time_ms, penalty: myRes.penalty })
            : "0.00";
          els.timerStatus.textContent = "Result Submitted";
        }
      } else {
        els.turnBanner.textContent =
          state.currentRound.status === "COMPLETED"
            ? (hasMoreRounds && roomCanContinue ? "Round Completed — Ready for next round" : "All rounds completed")
            : "Simultaneous Round — Everyone shares the same scramble & start time";
        els.skipTurnBtn.classList.add("hidden");

        if (state.timerPhase === "SUBMITTED") {
          const myRes = state.results.find(
            (r) => r.round_id === state.currentRound.id && r.member_id === state.myMember?.id
          );
          els.timerDisplay.textContent = myRes
            ? formatSolveDisplay({ timeMs: myRes.time_ms, penalty: myRes.penalty })
            : "0.00";
          els.timerStatus.textContent = "Result Submitted";
        }
      }
    }

    renderReviewBar();
    renderMembers();
    renderResultsTable();
  }

  window.addEventListener("keydown", (e) => {
    if (!isViewActive() || !state.room) return;
    const activeEl = document.activeElement;
    if (activeEl && ["INPUT", "TEXTAREA", "SELECT"].includes(activeEl.tagName)) return;

    if (state.timerPhase === "SOLVING") {
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      e.preventDefault();
      stopRoomSolve();
      return;
    }

    if (e.code === "Space" && canUseTurnBasedTimer()) {
      e.preventDefault();
      if (!e.repeat) beginRoomHold();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (!isViewActive() || !state.room) return;
    if (e.code === "Space" && state.room.mode === "TURN_BASED") {
      e.preventDefault();
      releaseRoomHold();
    }
  });

  els.timerPad.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();

    if (state.timerPhase === "SOLVING") {
      stopRoomSolve();
      return;
    }

    if (canUseTurnBasedTimer()) {
      state.activePointerId = e.pointerId;
      beginRoomHold();
    }
  });

  const handlePadUp = (e) => {
    if (state.activePointerId !== null && e.pointerId !== state.activePointerId) return;
    state.activePointerId = null;
    if (state.room?.mode === "TURN_BASED") {
      releaseRoomHold();
    }
  };
  els.timerPad.addEventListener("pointerup", handlePadUp);
  els.timerPad.addEventListener("pointercancel", handlePadUp);

  els.createForm.addEventListener("submit", handleCreateRoom);
  els.joinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    joinByCode(els.joinCode.value, els.joinNick.value);
  });

  els.recentList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rejoin-code]");
    if (!btn) return;
    joinByCode(btn.dataset.rejoinCode, btn.dataset.rejoinNick);
  });

  els.copyCodeBtn.addEventListener("click", async () => {
    if (!state.room?.room_code) return;
    try {
      await navigator.clipboard.writeText(state.room.room_code);
      showToast(`Đã sao chép mã phòng ${state.room.room_code}`);
    } catch {
      showToast("Không thể sao chép tự động");
    }
  });

  els.readyBtn.addEventListener("click", toggleReady);
  els.startRoundBtn.addEventListener("click", startNextRound);
  if (els.arenaReadyBtn) els.arenaReadyBtn.addEventListener("click", toggleReady);
  if (els.arenaStartRoundBtn) els.arenaStartRoundBtn.addEventListener("click", startNextRound);
  els.leaveBtn.addEventListener("click", leaveCurrentRoom);
  els.expiredBackBtn.addEventListener("click", leaveCurrentRoom);
  els.skipTurnBtn.addEventListener("click", skipOfflineTurn);

  els.penOkBtn.addEventListener("click", () => {
    state.pendingPenalty = PENALTY.OK;
    renderReviewBar();
  });
  els.penPlus2Btn.addEventListener("click", () => {
    state.pendingPenalty = state.pendingPenalty === PENALTY.PLUS_TWO ? PENALTY.OK : PENALTY.PLUS_TWO;
    renderReviewBar();
  });
  els.penDnfBtn.addEventListener("click", () => {
    state.pendingPenalty = state.pendingPenalty === PENALTY.DNF ? PENALTY.OK : PENALTY.DNF;
    renderReviewBar();
  });
  els.submitResultBtn.addEventListener("click", submitPendingResult);

  async function init() {
    els.configAlert.classList.toggle("hidden", isSupabaseConfigured());
    renderRecentRooms();

    const saved = loadActiveRoomSession();
    if (saved && saved.roomCode && saved.nickname && isSupabaseConfigured()) {
      try {
        await joinByCode(saved.roomCode, saved.nickname);
      } catch {
        clearActiveRoomSession();
      }
    }
  }

  return {
    init,
    onEnterView: () => {
      els.configAlert.classList.toggle("hidden", isSupabaseConfigured());
      renderRecentRooms();
    },
  };
}
