const $ = (selector, root = document) => root.querySelector(selector);

let meta = null;
let selectedProfile = null;
let selectedTaskId = null;
let selectedTask = null;
let currentRunId = null;
let currentState = null;
let pollTimer = null;
let lastLog = "";
let active = false;

const STAGE_TOOLS = {
  read: ["list_files", "read_file", "search_source"],
  write: ["write_tests"],
  run: ["run_tests"],
  review: ["review_tests"],
  finish: ["finish"],
};
const TOOL_STAGE = Object.fromEntries(
  Object.entries(STAGE_TOOLS).flatMap(([stage, tools]) => tools.map((tool) => [tool, stage]))
);
const STATUS_TEXT = {
  running: "运行中",
  stopping: "停止中",
  finished: "已完成",
  failed: "失败",
  stopped: "已停止",
  unknown: "已中断",
  idle: "等待开始",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    data = { error: "服务端返回了无法解析的数据" };
  }
  if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
  return data;
}

function currentProject() {
  return (meta?.projects || []).find((project) => project.profile === selectedProfile) || null;
}

function currentTask() {
  return (currentProject()?.tasks || []).find((task) => task.id === selectedTaskId) || null;
}

function renderKeyState() {
  const keyChip = $("#key-chip");
  const configured = Boolean(meta?.key_configured);
  keyChip.classList.toggle("ok", configured);
  keyChip.classList.toggle("warn", !configured);
  keyChip.querySelector("span").textContent = configured ? "API Key 已配置" : "API Key 未配置";
  if (!configured) {
    $("#key-hint").textContent = "服务端未配置 API Key。请设置 AGENT_LLM_API_KEY 或 DEEPSEEK_API_KEY 后重启 UI。";
    $("#key-hint").style.color = "#a15c07";
  }
}

function renderProjects() {
  const grid = $("#project-grid");
  grid.innerHTML = (meta?.projects || []).map((project) => {
    const selected = project.profile === selectedProfile;
    return `
      <button type="button" class="project-card${selected ? " selected" : ""}"
              data-profile="${escapeHtml(project.profile)}" ${active ? "disabled" : ""}>
        <div class="project-top">
          <span class="project-icon">${escapeHtml(project.icon)}</span>
          <span class="project-count">${project.tasks.length} 任务</span>
        </div>
        <div class="project-name">${escapeHtml(project.name)}</div>
        <div class="project-desc">${escapeHtml(project.description)}</div>
        <div class="project-tags">${(project.challenge || []).slice(0, 3).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
      </button>`;
  }).join("");
  grid.querySelectorAll(".project-card").forEach((button) => {
    button.addEventListener("click", () => selectProject(button.dataset.profile));
  });
}

function renderTasks() {
  const project = currentProject();
  const list = $("#task-list");
  const tasks = project?.tasks || [];
  if (!tasks.length) {
    list.innerHTML = `<span class="empty">这个项目还没有任务</span>`;
  } else {
    list.innerHTML = tasks.map((task) => {
      const selected = task.id === selectedTaskId;
      return `
        <button type="button" class="task-card${selected ? " selected" : ""}" data-task="${escapeHtml(task.id)}" ${active ? "disabled" : ""}>
          <span class="task-id">${escapeHtml(task.id)}</span>
          <span>
            <span class="task-title">${escapeHtml(task.title)}</span>
            <span class="task-meta">${(task.scope || []).join(" · ")}</span>
            <span class="task-scope">${(task.focus || "").split(/[，,、]/).filter(Boolean).slice(0, 3).map((item) => `<span class="tag">${escapeHtml(item.trim())}</span>`).join("")}</span>
          </span>
        </button>`;
    }).join("");
  }
  list.querySelectorAll(".task-card").forEach((button) => {
    button.addEventListener("click", () => selectTask(button.dataset.task));
  });
}

function updateSelection() {
  const project = currentProject();
  selectedTask = currentTask();
  const summary = $("#selected-summary");
  const budget = $("#budget-chip");
  if (!project || !selectedTask) {
    summary.textContent = "未选择任务";
    budget.textContent = "—";
  } else {
    summary.textContent = `${project.name} · ${selectedTask.id}`;
    const parts = [];
    if (selectedTask.max_steps) parts.push(`${selectedTask.max_steps} 回合`);
    if (selectedTask.max_test_runs) parts.push(`${selectedTask.max_test_runs} 执行`);
    budget.textContent = parts.join(" / ") || "默认预算";
    if (!currentState) {
      $("#run-task").textContent = `${project.name} · ${selectedTask.id} ${selectedTask.title}`;
    }
  }
  const ready = Boolean(meta?.key_configured && selectedTask && !active);
  $("#start-btn").disabled = !ready;
  $("#stop-btn").disabled = !(currentState && ["running", "stopping"].includes(currentState.status));
}

function selectProject(profile) {
  if (active && currentState && ["running", "stopping"].includes(currentState.status)) return;
  const project = (meta?.projects || []).find((item) => item.profile === profile);
  if (!project) return;
  selectedProfile = profile;
  selectedTaskId = project.tasks[0]?.id || null;
  renderProjects();
  renderTasks();
  updateSelection();
}

function selectTask(taskId) {
  if (active && currentState && ["running", "stopping"].includes(currentState.status)) return;
  selectedTaskId = taskId;
  renderTasks();
  updateSelection();
}

function setStatus(status, error = "") {
  const pill = $("#status-pill");
  pill.className = `status-pill status-${status}`;
  pill.textContent = error ? `失败 · ${error}` : (STATUS_TEXT[status] || status);
}

function renderPipeline(state) {
  const stages = [...document.querySelectorAll(".stage")];
  const steps = state?.steps || [];
  const visited = new Set();
  steps.forEach((step) => (step.tools || []).forEach((tool) => {
    if (TOOL_STAGE[tool]) visited.add(TOOL_STAGE[tool]);
  }));
  let activeStage = null;
  if (state && ["running", "stopping"].includes(state.status) && steps.length) {
    const tools = [...(steps[steps.length - 1].tools || [])].reverse();
    for (const tool of tools) {
      if (TOOL_STAGE[tool]) {
        activeStage = TOOL_STAGE[tool];
        break;
      }
    }
  }
  const finished = state?.status === "finished";
  stages.forEach((stage) => {
    const key = stage.dataset.stage;
    const done = finished || visited.has(key);
    stage.classList.toggle("done", done);
    stage.classList.toggle("active", activeStage === key && !finished);
  });
}

function renderConsole(state) {
  const target = $("#console");
  const text = state?.log ? state.log.replace(/\s+$/, "") : "";
  if (!text) {
    target.innerHTML = `<span class="console-empty">选择项目和任务，点击“开始测试”。Agent 会读取需求、写测试、在真实 Chrome 中执行，并把失败证据写入报告。</span>`;
    lastLog = "";
    return;
  }
  const changed = text !== lastLog;
  lastLog = text;
  target.textContent = text;
  $("#step-count").textContent = `${(state.steps || []).length} 步`;
  if (changed) target.scrollTop = target.scrollHeight;
}

function coveragePercent(result) {
  const files = result?.last_run?.coverage?.files || [];
  if (!files.length) return "—";
  const value = files.reduce((sum, item) => sum + Number(item.percent || 0), 0) / files.length;
  return `${value.toFixed(1)}%`;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatDuration(ms) {
  const seconds = Math.round(Number(ms || 0) / 1000);
  if (!seconds) return "—";
  return seconds >= 60 ? `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒` : `${seconds} 秒`;
}

function metric(value, label) {
  return `<div class="metric"><div class="label">${escapeHtml(label)}</div><div class="value">${escapeHtml(value)}</div></div>`;
}

function evidenceList(evidence) {
  const items = Array.isArray(evidence) ? evidence : (evidence ? [evidence] : []);
  if (!items.length) return "";
  return `<div class="evidence-title">失败证据</div><div class="evidence">${items.map((item) => `<span>✓ ${escapeHtml(item)}</span>`).join("")}</div>`;
}

function renderResult(state) {
  const result = state.result;
  if (!result || !result.final_report) {
    $("#result-panel").classList.add("is-hidden");
    return;
  }
  const report = result.final_report || {};
  const defects = report.defects || [];
  const summary = result.last_run?.summary || report.last_run_summary || {};
  const coverage = coveragePercent(result);
  const metaData = state.meta || {};
  const tokens = result.usage?.total_tokens || metaData.usage?.total_tokens || 0;

  $("#result-panel").classList.remove("is-hidden");
  $("#result-summary").innerHTML = `
    <strong>${escapeHtml(state.project || "项目")} · ${escapeHtml(state.task_id || "")}</strong>
    ：发现 <strong>${defects.length}</strong> 条缺陷，${summary.total || 0} 条用例中
    ${summary.passed || 0} 条通过、${summary.failed || 0} 条失败；语句行覆盖率 ${escapeHtml(coverage)}，
    独立评审 ${result.review_count || 0} 次。`;
  $("#result-metrics").innerHTML = [
    metric(defects.length, "发现缺陷"),
    metric(`${summary.passed || 0}/${summary.total || 0}`, "通过 / 用例"),
    metric(coverage, "行覆盖率"),
    metric(formatNumber(tokens), "tokens"),
    metric(metaData.llm_call_count ?? "—", "LLM 调用"),
    metric(formatDuration(result.duration_ms || metaData.duration_ms), "耗时"),
  ].join("");
  $("#defect-count").textContent = `${defects.length} 条`;
  if (!defects.length) {
    $("#defects").innerHTML = `<div class="result-summary">本次运行没有提交缺陷报告；请结合具体任务范围阅读测试结果。</div>`;
  } else {
    $("#defects").innerHTML = defects.map((defect, index) => `
      <details class="defect" ${index === 0 ? "open" : ""}>
        <summary>
          <span class="req-badge">${escapeHtml(defect.requirement || "?")}</span>
          <span class="defect-title">${escapeHtml(defect.title || "未命名缺陷")}</span>
        </summary>
        <div class="defect-body">
          <p><b>期望：</b>${escapeHtml(defect.expected || "—")}</p>
          <p><b>实际：</b>${escapeHtml(defect.actual || "—")}</p>
          ${evidenceList(defect.evidence)}
        </div>
      </details>`).join("");
  }
  const testCode = result.final_test_code || "";
  $("#test-code").textContent = testCode || "（没有可展示的测试代码）";
  $("#download-btn").disabled = false;
}

function renderRun(state) {
  currentState = state;
  active = ["running", "stopping"].includes(state.status);
  setStatus(state.status, state.error || "");
  $("#run-task").textContent = state.project
    ? `${state.project} · ${state.task_id || ""} ${state.task_title || ""}`.trim()
    : "选择左侧项目与任务";
  $("#run-id").textContent = state.id || "—";
  $("#run-model").textContent = state.model || meta?.model || "deepseek-flash";
  renderPipeline(state);
  renderConsole(state);
  renderResult(state);
  $("#stop-btn").disabled = !active;
  if (state.profile && meta?.projects?.some((project) => project.profile === state.profile)) {
    selectedProfile = state.profile;
    selectedTaskId = state.task_id;
    selectedTask = currentTask();
    renderProjects();
    renderTasks();
  }
  updateSelection();
  renderKeyState();
  if (state.error) {
    $("#result-summary").innerHTML = `<strong>运行失败：</strong>${escapeHtml(state.error)}`;
    $("#result-panel").classList.remove("is-hidden");
  }
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function pollRun() {
  if (!currentRunId) return;
  try {
    const state = await api(`/api/runs/${encodeURIComponent(currentRunId)}`);
    renderRun(state);
    if (!["running", "stopping"].includes(state.status)) {
      stopPolling();
      loadRecent();
    }
  } catch (error) {
    stopPolling();
    setStatus("failed", error.message);
  }
}

function startPolling() {
  stopPolling();
  pollRun();
  pollTimer = setInterval(pollRun, 1000);
}

function showConsoleMessage(text) {
  const target = $("#console");
  target.textContent = text;
  target.scrollTop = target.scrollHeight;
}

async function startRun() {
  if (!meta?.key_configured) return;
  if (!selectedTask || active) return;
  $("#result-panel").classList.add("is-hidden");
  $("#start-btn").disabled = true;
  $("#stop-btn").disabled = false;
  setStatus("running");
  showConsoleMessage("正在启动 Agent…");
  try {
    const state = await api("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: selectedProfile, task_id: selectedTaskId }),
    });
    currentRunId = state.id;
    currentState = { ...state, steps: [], log: "" };
    renderRun(currentState);
    startPolling();
  } catch (error) {
    active = false;
    setStatus("failed", error.message);
    $("#start-btn").disabled = false;
    $("#result-panel").classList.remove("is-hidden");
    $("#result-summary").innerHTML = `<strong>无法启动：</strong>${escapeHtml(error.message)}`;
    showConsoleMessage(error.message);
    loadRecent();
  }
}

async function stopRun() {
  if (!currentRunId) return;
  $("#stop-btn").disabled = true;
  setStatus("stopping");
  try {
    await api(`/api/runs/${encodeURIComponent(currentRunId)}/stop`, { method: "POST" });
  } catch (error) {
    setStatus("failed", error.message);
  }
}

function statusLabel(status) {
  return STATUS_TEXT[status] || status || "未知";
}

async function loadRecent() {
  const list = $("#recent-runs");
  try {
    const data = await api("/api/runs");
    const runs = data.runs || [];
    if (!runs.length) {
      list.innerHTML = `<span class="empty">还没有本机运行记录</span>`;
      return;
    }
    list.innerHTML = runs.map((run) => `
      <button type="button" class="recent-item" data-run="${escapeHtml(run.id)}">
        <span><strong>${escapeHtml(run.task_id || "")}</strong> · ${escapeHtml(run.project || run.task_title || "")}</span>
        <span class="rid">${escapeHtml(statusLabel(run.status))}</span>
      </button>`).join("");
    list.querySelectorAll(".recent-item").forEach((button) => {
      button.addEventListener("click", () => openRun(button.dataset.run));
    });
  } catch (error) {
    list.innerHTML = `<span class="empty">加载失败：${escapeHtml(error.message)}</span>`;
  }
}

async function loadExamples() {
  const list = $("#example-list");
  try {
    const data = await api("/api/examples");
    const examples = data.examples || [];
    if (!examples.length) {
      list.innerHTML = `<span class="empty">没有已保存示例</span>`;
      return;
    }
    list.innerHTML = examples.map((example) => `
      <button type="button" class="recent-item" data-example="${escapeHtml(example.id)}">
        <span><strong>${escapeHtml(example.task_id || "")}</strong> · ${escapeHtml(example.project || "")}</span>
        <span class="rid">${escapeHtml(example.cases ?? "—")} 用例 · ${escapeHtml(example.defects ?? "—")} 缺陷</span>
      </button>`).join("");
    list.querySelectorAll(".recent-item").forEach((button) => {
      button.addEventListener("click", () => openExample(button.dataset.example));
    });
  } catch (error) {
    list.innerHTML = `<span class="empty">加载失败：${escapeHtml(error.message)}</span>`;
  }
}

async function openExample(exampleId) {
  try {
    const state = await api(`/api/examples/${encodeURIComponent(exampleId)}`);
    currentRunId = state.id;
    renderRun(state);
    stopPolling();
  } catch (error) {
    setStatus("failed", error.message);
  }
}

async function openRun(runId) {
  currentRunId = runId;
  try {
    const state = await api(`/api/runs/${encodeURIComponent(runId)}`);
    renderRun(state);
    if (["running", "stopping"].includes(state.status)) {
      startPolling();
    } else {
      stopPolling();
    }
  } catch (error) {
    setStatus("failed", error.message);
  }
}

function downloadReport() {
  const report = currentState?.result?.final_report;
  if (!report) return;
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `report-${currentRunId || "run"}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function init() {
  try {
    meta = await api("/api/meta");
  } catch (error) {
    setStatus("failed", `无法连接本地服务：${error.message}`);
    return;
  }
  $("#model-chip").textContent = meta.model || "deepseek-flash";
  $("#run-model").textContent = meta.model || "deepseek-flash";
  selectedProfile = meta.projects?.[0]?.profile || null;
  selectedTaskId = meta.projects?.[0]?.tasks?.[0]?.id || null;
  renderKeyState();
  renderProjects();
  renderTasks();
  updateSelection();
  await loadRecent();
  await loadExamples();
  if ($("#key-chip").classList.contains("warn")) {
    showConsoleMessage("服务端未配置 API Key。配置 AGENT_LLM_API_KEY 或 DEEPSEEK_API_KEY 后重启 UI，即可开始测试。");
  }
}

$("#start-btn").addEventListener("click", startRun);
$("#stop-btn").addEventListener("click", stopRun);
$("#download-btn").addEventListener("click", downloadReport);
init();
