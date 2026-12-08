// Admin panel — edit project config inline. Writes back via GitHub save path.
// v3: removed draft buffer — all edits write directly to live project state,
//     synced via the same debounced GitHub save as the tracker. No more divergence.

const { useState: useStateAD, useRef: useRefAD, useEffect: useEffectAD } = React;

// Module-scope default stages — mirrors tracker.jsx DEFAULT_WORKFLOW_STAGES.
// Used by addPiece() to determine the correct initial status for new pieces.
const DEFAULT_WORKFLOW_STAGES_ADMIN = [
  { id: "not-started",      label: "Not Started",              actor: "jaggaer" },
  { id: "sme-review",       label: "SME Review (Confirmation of topics)", actor: "jaggaer" },
  { id: "brief-uploaded",   label: "Brief Uploaded",           actor: "ns" },
  { id: "writing",          label: "Writing",                  actor: "ns" },
  { id: "abhishek-review",  label: "Abhishek Review",          actor: "person:abhishek" },
  { id: "robert-review",    label: "Robert Review",            actor: "person:m-9toiv" },
  { id: "editors",          label: "Editors/Final Check",      actor: "jaggaer" },
  { id: "approved",         label: "Approved",                 actor: null },
];

// ─── Pillar colour map for schedule board ─────────────────────────────────────
const PILLAR_COLOURS = {
  "ai-in-s2p":              { bg: "rgba(30,111,168,0.10)", border: "rgba(30,111,168,0.32)", text: "#1e6fa8", tag: "AI" },
  "discrete-manufacturing": { bg: "rgba(91,59,158,0.09)",  border: "rgba(91,59,158,0.28)",  text: "#5a3d9e", tag: "Mfg" },
  "public-sector":          { bg: "rgba(200,64,26,0.08)",  border: "rgba(200,64,26,0.26)",  text: "#c8401a", tag: "Gov" },
  "higher-education":       { bg: "rgba(30,122,69,0.09)",  border: "rgba(30,122,69,0.28)",  text: "#1e7a45", tag: "HE" },
};
function pillarColour(pillarId) {
  return PILLAR_COLOURS[pillarId] || { bg: "rgba(17,24,32,0.06)", border: "rgba(17,24,32,0.20)", text: "#555", tag: "—" };
}

function AdminPanel({ project, setProject, adminTarget, setAdminTarget }) {
  const [tab, setTab] = useStateAD(adminTarget?.kind || "overview");

  // No draft buffer. All child tabs receive project + setProject directly.
  // Changes write immediately to live state → debounced GitHub save in app.jsx fires automatically.

  return (
    <main className="ns-admin">
      <header className="ns-admin-head">
        <div className="ns-admin-eyebrow">Admin</div>
        <h1 className="ns-admin-title">Manage the project</h1>
        <p className="ns-admin-deck">
          Start with <strong>Overview</strong> — it flags anything that could leave a piece stuck.
          Every change saves to GitHub automatically (watch for the "Saved" toast).
        </p>
      </header>

      <nav className="ns-admin-tabs" style={{ alignItems: "center", flexWrap: "wrap" }}>
        {[
          ["Day to day", [["overview","Overview"],["workflow","Review Stages"],["pillars","Pillars & Pieces"],["team","Team"]]],
          ["Setup", [["months","Months"],["schedule","Publishing Schedule"],["notifications","Notifications"],["topics","Topic CSV Sync"]]],
          ["Advanced", [["bwc","Build With Claude"],["raw","Raw JSON"]]],
        ].map(([group, items], gi) => (
          <React.Fragment key={group}>
            <span style={{ fontFamily: "Noto Sans, sans-serif", fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#b5afa5", margin: gi ? "0 6px 0 18px" : "0 6px 0 0" }}>{group}</span>
            {items.map(([id, label]) => (
              <button key={id} className={`ns-admin-tab ${tab===id?"is-active":""}`} onClick={() => setTab(id)}>{label}</button>
            ))}
          </React.Fragment>
        ))}
      </nav>

      <div className="ns-admin-body">
        {tab === "overview"      && <AdminOverview      project={project} />}
        {tab === "workflow"      && <AdminWorkflow      project={project} setProject={setProject} />}
        {tab === "pillars"       && <AdminPillars       project={project} setProject={setProject} adminTarget={adminTarget} />}
        {tab === "schedule"      && <AdminSchedule      project={project} setProject={setProject} />}
        {tab === "months"        && <AdminMonths        project={project} setProject={setProject} />}
        {tab === "team"          && <AdminTeam          project={project} setProject={setProject} />}
        {tab === "bwc"           && <AdminBWC           project={project} setProject={setProject} />}
        {tab === "notifications" && <AdminNotifications project={project} setProject={setProject} />}
        {tab === "topics"        && <window.CsvSyncPanel project={project} setProject={setProject} />}
        {tab === "raw"           && <AdminRaw           project={project} />}
      </div>
    </main>
  );
}

// ─── Overview ─────────────────────────────────────────────────────────────────
function AdminOverview({ project }) {
  const stats = window.computeStats(project);
  const clusterCount = project.pillars.reduce((n, p) => n + p.clusters.length, 0);
  const teamCount = project.team.ns.length + project.team.jaggaer.length;
  const tiles = [
    { num: stats.total,            label: "Pieces Total",    accent: false },
    { num: stats.approved,         label: "Approved",        accent: true  },
    { num: stats.awaiting,         label: "Awaiting Jaggaer",accent: false },
    { num: project.pillars.length, label: "Pillars",         accent: false },
    { num: clusterCount,           label: "Clusters",        accent: false },
    { num: Object.values(stats.byCluster).filter(c => c.ready).length, label: "Publish-Ready", accent: true },
    { num: teamCount,              label: "Team Members",    accent: false },
  ];
  const contentSplit = project.content_type_split || [];
  return (
    <div>
      <AdminPipelineHealth project={project} />
      <div className="ns-admin-overview">
        {tiles.map(t => (
          <div key={t.label} className={`ns-admin-stat-tile ${t.accent?"is-accent":""}`}>
            <div className="ns-admin-stat-num">{t.num}</div>
            <div className="ns-admin-stat-label">{t.label}</div>
          </div>
        ))}
      </div>
      {contentSplit.length > 0 && (
        <div style={{ marginTop: "24px", padding: "16px 20px", background: "#f8f6f2", border: "1px solid #e8e3da", borderRadius: "4px" }}>
          <div style={{ fontFamily: "Noto Sans, sans-serif", fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#888", marginBottom: "12px" }}>
            Content Type Split
          </div>
          <div style={{ display: "flex", gap: "0", borderRadius: "3px", overflow: "hidden", height: "8px", marginBottom: "14px" }}>
            {contentSplit.filter(ct => typeof ct.weight === "number").map((ct, i) => (
              <div key={ct.id} style={{
                flex: ct.weight,
                background: (window.CT_DISPLAY && window.CT_DISPLAY[ct.id]?.color) || (ct.id === "msv" ? "#1a6a3a" : ct.id === "ai-in-s2p" ? "#1e4fa8" : "#c8401a"),
                opacity: 0.75,
              }} title={`${ct.label}: ${Math.round(ct.weight * 100)}%`} />
            ))}
          </div>
          <div style={{ fontFamily: "Noto Sans, sans-serif", fontSize: "0.65rem", color: "#aaa", marginTop: "-10px", marginBottom: "14px" }}>
            Bar reflects the planned 30+ piece programme only — Ad-Hoc Articles are expedited and outside this split.
          </div>
          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
            {contentSplit.map(ct => (
              <div key={ct.id} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <div style={{
                  width: "8px", height: "8px", borderRadius: "1px", flexShrink: 0,
                  background: (window.CT_DISPLAY && window.CT_DISPLAY[ct.id]?.color) || (ct.id === "msv" ? "#1a6a3a" : ct.id === "ai-in-s2p" ? "#1e4fa8" : "#c8401a"),
                  opacity: 0.75,
                }} />
                <span style={{ fontFamily: "Noto Sans, sans-serif", fontSize: "0.78rem", color: "#444" }}>
                  {typeof ct.weight === "number" && <strong style={{ color: "#111" }}>{Math.round(ct.weight * 100)}% </strong>}{ct.label}
                  {ct.pieces_est && <span style={{ color: "#999", marginLeft: "4px" }}>~{ct.pieces_est} pieces</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


// ─── Pipeline health — flags anything that could leave a piece stuck ──────────
// Pure read-only checks against the live workflow. Each rule names the piece(s) so the fix is obvious.
const AD_TERMINAL = ["not-started", "approved", "live"];
const AD_IDLE_DAYS = 10;
function adPipelineIssues(project) {
  const stages = window.NS_getWorkflowStages ? window.NS_getWorkflowStages(project) : (project.workflow_stages || []);
  const stageIds = new Set(stages.map(s => s.id));
  const team = [...(project.team?.ns || []), ...(project.team?.jaggaer || [])];
  const teamIds = new Set(team.map(m => m.id));
  const issues = [];
  const add = (level, title, hint, items) => { if (items.length) issues.push({ level, title, hint, items }); };
  const unknown = [], nobody = [], badOwner = [], badReturn = [], strayReturn = [], legacy = [], idle = [];
  const now = Date.now();
  for (const pl of project.pillars || []) for (const cl of pl.clusters || []) for (const pc of cl.pieces || []) {
    const st = pc.status, t = pc.title || pc.id;
    if (pc.phase && pc.phase !== (window.NS_ACTIVE_PHASE || pc.phase) && AD_TERMINAL.includes(st)) continue;
    if (st === "ad-hoc-review") legacy.push(t);
    if (!stageIds.has(st) && st !== "ad-hoc-review") { unknown.push(`${t} (${st})`); continue; }
    if (!AD_TERMINAL.includes(st) && window.NS_pieceTurnFor && !team.some(m => window.NS_pieceTurnFor(pc, m, project).isTurn)) nobody.push(`${t} (${st})`);
    if (st === "marketing-review" && !(window.NS_reviewOwnerId && teamIds.has(window.NS_reviewOwnerId(pc, project)))) badOwner.push(t);
    if (st === "revisions" && !(pc.return_to_stage && stageIds.has(pc.return_to_stage))) badReturn.push(t);
    if (pc.return_to_stage && st !== "revisions") strayReturn.push(`${t} (${st})`);
    if (!AD_TERMINAL.includes(st) && st !== "stage-nq11b") {
      const hist = pc.status_history || [];
      const ts = Date.parse((hist.length ? hist[hist.length - 1].ts : null) || pc.last_updated || pc.last_upload || "");
      if (ts && (now - ts) / 86400000 > AD_IDLE_DAYS) idle.push(`${t} (${st}, ${Math.floor((now - ts) / 86400000)}d)`);
    }
  }
  add("bad", "Pieces with an unknown status", "These show in no column. Set a valid status in Pillars & Pieces.", unknown);
  add("bad", "Pieces nobody can act on", "No team member has a turn. Check the stage's actors in Review Stages.", nobody);
  add("bad", "Pieces in review with no valid reviewer", "Pick an Assigned reviewer in the Briefs tab.", badOwner);
  add("bad", "Pieces in Revisions with no return target", "NS can re-upload, but it will skip the reviewer. Set the status again from Pillars & Pieces.", badReturn);
  add("warn", "Pieces still in the retired Ad-Hoc Review stage", "Move them to Rishabh Review from Pillars & Pieces.", legacy);
  add("warn", "Stale return target on a piece not in Revisions", "Harmless but confusing; resave the status to clear it.", strayReturn);
  for (const st of stages) {
    const a = st.actor == null ? [] : (Array.isArray(st.actor) ? st.actor : [st.actor]);
    const gone = a.filter(x => typeof x === "string" && x.startsWith("person:") && !teamIds.has(x.slice(7)));
    add("warn", `Stage "${st.label}" lists someone who is no longer on the team`, "Open Review Stages → Edit and untick them.", gone.map(x => x.slice(7)));
  }
  add("info", `Pieces idle for more than ${AD_IDLE_DAYS} days in a stage`, "Worth a nudge to whoever's turn it is.", idle);
  return issues;
}
function AdminPipelineHealth({ project }) {
  const FONT = { fontFamily: "Noto Sans, sans-serif" };
  const issues = adPipelineIssues(project);
  const blocking = issues.filter(i => i.level === "bad").length;
  const colour = { bad: ["#b42318", "#fdeceb", "#f5c6c1"], warn: ["#b05e00", "#fef3e8", "#f0cfa6"], info: ["#1e6fa8", "#eef5fb", "#c5ddef"] };
  return (
    <div style={{ marginBottom: "22px", padding: "14px 18px", background: "#fff", border: "1px solid #e8e3da", borderLeft: `4px solid ${blocking ? "#b42318" : issues.length ? "#d18f2e" : "#1e7a45"}`, borderRadius: "4px" }}>
      <div style={{ ...FONT, fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#888", marginBottom: "6px" }}>Pipeline health</div>
      {issues.length === 0 ? (
        <div style={{ ...FONT, fontSize: "0.85rem", color: "#1e7a45", fontWeight: 600 }}>All clear — every piece has a valid status and someone whose turn it is.</div>
      ) : issues.map((i, k) => {
        const [fg, bg, bd] = colour[i.level];
        return (
          <div key={k} style={{ ...FONT, margin: "8px 0", padding: "8px 12px", background: bg, border: `1px solid ${bd}`, borderRadius: "3px" }}>
            <div style={{ fontSize: "0.8rem", fontWeight: 700, color: fg }}>{i.items.length} · {i.title}</div>
            <div style={{ fontSize: "0.72rem", color: "#555", margin: "2px 0 4px" }}>{i.hint}</div>
            <div style={{ fontSize: "0.72rem", color: "#333", lineHeight: 1.5 }}>{i.items.slice(0, 6).join(" · ")}{i.items.length > 6 ? ` · +${i.items.length - 6} more` : ""}</div>
          </div>
        );
      })}
    </div>
  );
}

// ─── ClusterChip — must live OUTSIDE AdminSchedule so React doesn't treat it as
//     a new component type on every render (which kills the native drag session).
function ClusterChip({ cluster, pillarId, fromWeek, removable, weekNum, isDraggingThis, stats, onDragStart, onDragEnd, onRemove }) {
  const cs = stats || { approved: 0, total: cluster.pieces?.length || 0 };
  const col = pillarColour(pillarId);
  return (
    <div
      className={`ns-scc ${isDraggingThis ? "is-dragging" : ""}`}
      draggable
      onDragStart={e => onDragStart(e, pillarId, cluster.id, fromWeek)}
      onDragEnd={onDragEnd}
      style={{ background: col.bg, borderColor: col.border }}
    >
      <span className="ns-scc-handle" style={{ pointerEvents: "none" }}>⠿</span>
      <div className="ns-scc-body" style={{ pointerEvents: "none" }}>
        <div className="ns-scc-tags">
          <span className="ns-scc-tag" style={{ color: col.text, background: col.bg, borderColor: col.border }}>{col.tag}</span>
          <span className="ns-scc-intent">{cluster.intent === "informational" ? "Info" : "Comm"}</span>
        </div>
        <div className="ns-scc-name">{cluster.label}</div>
        {cs.total > 0 && (
          <div className="ns-scc-progress">
            <div className="ns-scc-bar"><div className="ns-scc-fill" style={{ width: `${Math.round(cs.approved/cs.total*100)}%`, background: col.text, opacity: 0.7 }}></div></div>
            <span className="ns-scc-frac" style={{ color: col.text }}>{cs.approved}/{cs.total}</span>
          </div>
        )}
      </div>
      {removable && (
        <button className="ns-scc-rm" style={{ pointerEvents: "auto" }} onClick={e => { e.stopPropagation(); onRemove(weekNum, cluster.id); }} title="Remove from week">×</button>
      )}
    </div>
  );
}

// ─── Schedule editor — drag-and-drop cluster → week board ─────────────────────
function AdminSchedule({ project, setProject }) {
  // Seed local weeks from project.schedule, falling back to PUBLISHING_SEQUENCE.
  // This is purely local drag state — we write back to project on every mutation.
  function getInitialSchedule() {
    if (project.schedule && project.schedule.length) return project.schedule;
    const SEQ = window.PUBLISHING_SEQUENCE || [];
    return SEQ.map(w => ({
      week: w.week,
      label: w.label,
      goal: w.goal || "",
      slots: (w.slots || []).map(s => ({ pillar: s.pillar, cluster: s.cluster }))
    }));
  }

  const [weeks, setWeeks] = useStateAD(getInitialSchedule);
  const [dragging, setDragging] = useStateAD(null);
  const [dragOver, setDragOver] = useStateAD(null);
  const counters = useRefAD({});

  // Keep local weeks in sync if project.schedule changes externally (e.g. another tab saves)
  useEffectAD(() => {
    if (project.schedule && project.schedule.length) {
      setWeeks(project.schedule);
    }
  }, [project.schedule]);

  const assignedClusters = new Set(weeks.flatMap(w => w.slots.map(s => s.cluster)));
  const allClusters = project.pillars.flatMap(p => p.clusters.map(c => ({ ...c, pillarId: p.id })));
  const unscheduled = allClusters.filter(c => !assignedClusters.has(c.id));
  const clusterStats = window.computeStats(project).byCluster;

  function persist(newWeeks) {
    setWeeks(newWeeks);
    // Write directly to live project — triggers debounced GitHub save
    setProject(prev => ({ ...prev, schedule: newWeeks }));
  }

  function onEnter(e, zone) {
    e.preventDefault();
    counters.current[zone] = (counters.current[zone] || 0) + 1;
    setDragOver(zone);
  }
  function onLeave(e, zone) {
    counters.current[zone] = (counters.current[zone] || 1) - 1;
    if (counters.current[zone] <= 0) {
      counters.current[zone] = 0;
      setDragOver(prev => prev === zone ? null : prev);
    }
  }
  function onOver(e) { e.preventDefault(); }

  function handleDragStart(e, pillarId, clusterId, fromWeek) {
    counters.current = {};
    setDragging({ pillarId, clusterId, fromWeek });
    e.dataTransfer.setData("text/plain", clusterId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDrop(e, toWeek) {
    e.preventDefault();
    counters.current = {};
    setDragOver(null);
    if (!dragging) return;
    const { pillarId, clusterId, fromWeek } = dragging;
    const next = weeks.map(w => ({ ...w, slots: [...w.slots] }));
    if (fromWeek !== "pool") {
      const src = next.find(w => w.week === fromWeek);
      if (src) src.slots = src.slots.filter(s => s.cluster !== clusterId);
    }
    if (toWeek !== "pool") {
      const tgt = next.find(w => w.week === toWeek);
      if (tgt && !tgt.slots.find(s => s.cluster === clusterId)) {
        tgt.slots.push({ pillar: pillarId, cluster: clusterId });
      }
    }
    persist(next);
    setDragging(null);
  }

  function handleDragEnd() {
    counters.current = {};
    setDragging(null);
    setDragOver(null);
  }

  function removeFromWeek(weekNum, clusterId) {
    persist(weeks.map(w => ({ ...w, slots: w.week === weekNum ? w.slots.filter(s => s.cluster !== clusterId) : w.slots })));
  }

  function updateWeekGoal(weekNum, goal) {
    persist(weeks.map(w => w.week === weekNum ? { ...w, goal } : w));
  }

  function addWeek() {
    persist([...weeks, { week: weeks.length + 1, label: `Week ${weeks.length + 1}`, goal: "", slots: [] }]);
  }

  function removeWeek(weekNum) {
    persist(weeks.filter(w => w.week !== weekNum).map((w, i) => ({ ...w, week: i + 1, label: `Week ${i + 1}` })));
  }

  return (
    <div className="ns-admin-schedule">
      <div className="ns-admin-schedule-hd">
        <div>
          <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 6 }}>Publishing Schedule Editor</div>
          <p className="ns-admin-schedule-rule">Drag clusters between weeks to reorder. Changes save automatically.</p>
        </div>
        <button className="ns-schedule-add-week-btn" onClick={addWeek}>+ Add Week</button>
      </div>

      <div className="ns-schedule-board">
        {weeks.map(week => {
          const isOver = dragOver === week.week;
          return (
            <div
              key={week.week}
              className={`ns-schedule-col ${isOver ? "is-over" : ""}`}
              onDragEnter={e => onEnter(e, week.week)}
              onDragLeave={e => onLeave(e, week.week)}
              onDragOver={onOver}
              onDrop={e => handleDrop(e, week.week)}
            >
              <div className="ns-schedule-col-head">
                <div className="ns-schedule-col-label">
                  <span className="ns-schedule-col-num">{week.label}</span>
                  <span className="ns-schedule-col-count">{week.slots.length}c</span>
                </div>
                {(() => {
                  const activeMonth = (project.months || []).find(m => m.id === project.active_month) || (project.months || [])[0];
                  if (!activeMonth?.start_date) return null;
                  const start = new Date(activeMonth.start_date);
                  const weekStart = new Date(start.getTime() + (week.week - 1) * 7 * 24 * 60 * 60 * 1000);
                  const weekEnd   = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000);
                  const fmt = d => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
                  return (
                    <div style={{
                      fontFamily: "Noto Sans, sans-serif",
                      fontSize: "0.67rem", fontWeight: 600,
                      color: "#c8401a", letterSpacing: "0.02em",
                      marginBottom: "4px",
                    }}>{fmt(weekStart)} – {fmt(weekEnd)}</div>
                  );
                })()}
                <textarea
                  className="ns-schedule-goal-input"
                  value={week.goal}
                  onChange={e => updateWeekGoal(week.week, e.target.value)}
                  placeholder="Publishing goal for this week…"
                  rows={2}
                />
                {weeks.length > 1 && week.slots.length === 0 && (
                  <button className="ns-schedule-rm-week" onClick={() => removeWeek(week.week)}>✕ Remove</button>
                )}
              </div>
              <div className="ns-schedule-col-body">
                {week.slots.map(slot => {
                  const pillar = project.pillars.find(p => p.id === slot.pillar);
                  const cluster = pillar?.clusters.find(c => c.id === slot.cluster);
                  if (!cluster) return null;
                  return (
                    <ClusterChip
                      key={slot.cluster}
                      cluster={cluster} pillarId={slot.pillar}
                      fromWeek={week.week} removable={true} weekNum={week.week}
                      isDraggingThis={dragging?.clusterId === slot.cluster}
                      stats={clusterStats[slot.cluster]}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onRemove={removeFromWeek}
                    />
                  );
                })}
                {week.slots.length === 0 && (
                  <div className={`ns-schedule-col-empty ${isOver ? "is-over" : ""}`}>
                    {isOver ? "Release to add" : "Drop clusters here"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={`ns-schedule-pool ${dragOver === "pool" ? "is-over" : ""}`}
        onDragEnter={e => onEnter(e, "pool")}
        onDragLeave={e => onLeave(e, "pool")}
        onDragOver={onOver}
        onDrop={e => handleDrop(e, "pool")}
      >
        <div className="ns-schedule-pool-hd">
          <span className="ns-eyebrow ns-eyebrow-dark">Unscheduled</span>
          <span className="ns-schedule-pool-count">{unscheduled.length} cluster{unscheduled.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="ns-schedule-pool-chips">
          {unscheduled.length === 0 ? (
            <span className="ns-schedule-pool-done">All clusters scheduled ✓</span>
          ) : (
            unscheduled.map(cluster => (
              <ClusterChip
                key={cluster.id}
                cluster={cluster} pillarId={cluster.pillarId}
                fromWeek="pool" removable={false}
                isDraggingThis={dragging?.clusterId === cluster.id}
                stats={clusterStats[cluster.id]}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onRemove={removeFromWeek}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Month management ─────────────────────────────────────────────────────────
function AdminMonths({ project, setProject }) {
  const [newLabel, setNewLabel] = useStateAD("");
  const [confirmDelete, setConfirmDelete] = useStateAD(null);

  const months = project.months || [];

  function setActiveMonth(id) {
    setProject(prev => ({ ...prev, active_month: id }));
  }

  function addMonth() {
    const label = newLabel.trim();
    if (!label) return;
    const slug = label.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const id = "month-" + slug;
    if (months.find(m => m.id === id)) { alert("A month with that ID already exists. Try a different label."); return; }
    setProject(prev => ({
      ...prev,
      months: [...(prev.months || []), { id, label, active: false }]
    }));
    setNewLabel("");
  }

  function updateLabel(id, label) {
    setProject(prev => ({
      ...prev,
      months: (prev.months || []).map(m => m.id === id ? { ...m, label } : m)
    }));
  }

  function updateStartDate(id, start_date) {
    setProject(prev => ({
      ...prev,
      months: (prev.months || []).map(m => m.id === id ? { ...m, start_date } : m)
    }));
  }

  function deleteMonth(id) {
    if (id === project.active_month) { alert("Cannot delete the active month. Switch to another month first."); return; }
    setProject(prev => ({ ...prev, months: (prev.months || []).filter(m => m.id !== id) }));
    setConfirmDelete(null);
  }

  return (
    <div className="ns-admin-months">
      <div className="ns-admin-months-intro">
        <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 8 }}>Month Management</div>
        <p className="ns-admin-months-rule">
          Each month is an independent content cycle. The tracker shows the active month by default.
          Add Month 2 here — pillars and clusters carry over from the config, but the piece statuses
          are per-month. Content uploaded in the tracker goes into the active month's folder automatically.
        </p>
      </div>

      <div className="ns-admin-month-list">
        {months.length === 0 && (
          <div className="ns-admin-months-empty">No months defined yet. Add one below.</div>
        )}
        {months.map(m => {
          const isActive = m.id === project.active_month;
          return (
            <div key={m.id} className={`ns-admin-month-row ${isActive ? "is-active" : ""}`}>
              <div className={`ns-admin-month-dot ${isActive ? "is-active" : ""}`}></div>
              <input
                type="text"
                className="ns-admin-input ns-admin-month-label-input"
                value={m.label}
                onChange={e => updateLabel(m.id, e.target.value)}
              />
              <input
                type="date"
                className="ns-admin-input"
                value={m.start_date || ""}
                onChange={e => updateStartDate(m.id, e.target.value)}
                title="Week 1 start date — drives all publishing week date ranges"
                style={{ width: "140px", fontSize: "0.78rem" }}
              />
              <code className="ns-admin-month-id">{m.id}</code>
              <div className="ns-admin-month-actions">
                {isActive ? (
                  <span className="ns-admin-month-active-badge">Active</span>
                ) : (
                  <button className="ns-admin-month-set-btn" onClick={() => setActiveMonth(m.id)}>Set active</button>
                )}
                {!isActive && (
                  confirmDelete === m.id ? (
                    <span className="ns-confirm-del">
                      <button className="ns-admin-del-confirm" onClick={() => deleteMonth(m.id)}>✓ Delete</button>
                      <button className="ns-admin-del-cancel" onClick={() => setConfirmDelete(null)}>✕</button>
                    </span>
                  ) : (
                    <button className="ns-admin-del" onClick={() => setConfirmDelete(m.id)}>&times;</button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="ns-admin-month-add-block">
        <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 12 }}>Add a New Month</div>
        <div className="ns-admin-month-add-row">
          <input
            type="text"
            className="ns-admin-input"
            placeholder="e.g.  Month 2 — June 2026"
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            onKeyDown={e => e.key === "Enter" && addMonth()}
            style={{ flex: 1 }}
          />
          <button
            className={`ns-admin-month-add-btn ${!newLabel.trim() ? "is-disabled" : ""}`}
            onClick={addMonth}
            disabled={!newLabel.trim()}
          >
            + Add Month
          </button>
        </div>
        <p className="ns-admin-month-hint">
          After adding, click "Set active" to switch the tracker to that month. The GitHub folder <code>content/month-2/</code> will be created automatically on first upload.
        </p>
      </div>
    </div>
  );
}

// ─── Pillars & Clusters — with inline piece editing ───────────────────────────
function AdminPillars({ project, setProject, adminTarget }) {
  const [expandedPillar, setExpandedPillar] = useStateAD(project.pillars[0]?.id || null);
  const [expandedCluster, setExpandedCluster] = useStateAD(adminTarget?.clusterId || null);
  const [confirmDelete, setConfirmDelete] = useStateAD(null);

  function updatePillar(pillarId, patch) {
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); Object.assign(next.pillars.find(x=>x.id===pillarId), patch); return next; });
  }
  function updateCluster(pillarId, clusterId, patch) {
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); Object.assign(next.pillars.find(x=>x.id===pillarId).clusters.find(x=>x.id===clusterId), patch); return next; });
  }
  function updatePiece(clusterId, pieceId, patch) {
    setProject(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      for (const p of next.pillars) { const c = p.clusters.find(x=>x.id===clusterId); if(!c) continue; const pc = c.pieces.find(x=>x.id===pieceId); if(pc) Object.assign(pc, patch); }
      return next;
    });
  }
  function nudgeClusterSeq(pillarId, clusterId, dir) {
    setProject(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const p = next.pillars.find(x=>x.id===pillarId);
      const c = p.clusters.find(x=>x.id===clusterId);
      c.sequence = Math.max(1, (c.sequence || 1) + dir);
      return next;
    });
  }
  function addCluster(pillarId) {
    setProject(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const p = next.pillars.find(x=>x.id===pillarId);
      const maxSeq = p.clusters.reduce((m,c) => Math.max(m, c.sequence||0), 0);
      const newId = "c-"+Math.random().toString(36).slice(2,7);
      p.clusters.push({ id: newId, label: "New Cluster", sequence: maxSeq+1, intent: "informational", anchor_piece: "", pieces: [] });
      setExpandedCluster(newId);
      return next;
    });
  }
  function addPiece(pillarId, clusterId) {
    setProject(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const c = next.pillars.find(x=>x.id===pillarId).clusters.find(x=>x.id===clusterId);
      // Default to the second stage (sme-review / first actionable stage) — "not-started" is reserved
      // for the legacy pre-brief state; new pieces enter the workflow at stage index 1.
      const stages = next.workflow_stages && next.workflow_stages.length ? next.workflow_stages : DEFAULT_WORKFLOW_STAGES_ADMIN;
      const defaultStatus = stages.length > 1 ? stages[1].id : stages[0].id;
      c.pieces.push({ id: "piece-"+Math.random().toString(36).slice(2,8), title: "New piece", format: "Article", assignee: project.team.ns[0]?.id||"", status: defaultStatus, primary_keyword: "", geography: "all", revision_count: 0 });
      return next;
    });
  }
  function deleteCluster(pillarId, clusterId) {
    const cluster = project.pillars.find(p=>p.id===pillarId)?.clusters.find(c=>c.id===clusterId);
    // Block deletion if any piece has work in progress: has a revision or is approved
    if ((cluster?.pieces||[]).some(pc => pc.status === "approved" || (pc.revision_count && pc.revision_count > 0))) { alert("Cannot delete a cluster with pieces in progress."); setConfirmDelete(null); return; }
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); next.pillars.find(x=>x.id===pillarId).clusters = next.pillars.find(x=>x.id===pillarId).clusters.filter(c=>c.id!==clusterId); return next; });
    setConfirmDelete(null);
  }
  function deletePiece(clusterId, pieceId, status) {
    if (status === "approved") { alert("Cannot delete an approved piece."); setConfirmDelete(null); return; }
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); for (const p of next.pillars) { const c = p.clusters.find(x=>x.id===clusterId); if(c) c.pieces = c.pieces.filter(x=>x.id!==pieceId); } return next; });
    setConfirmDelete(null);
  }

  const allTeam = [...project.team.ns, ...project.team.jaggaer];

  return (
    <div className="ns-admin-pillars">
      {project.pillars.map((p, pi) => {
        const isOpen = expandedPillar === p.id;
        return (
          <section key={p.id} className="ns-admin-pillar-section">
            <div className={`ns-admin-pillar-h-row ${isOpen?"is-open":""}`} onClick={() => setExpandedPillar(isOpen ? null : p.id)}>
              <span className="ns-admin-pillar-badge">P{String(pi+1).padStart(2,"0")}</span>
              <input type="text" className="ns-admin-pillar-name-input" value={p.label}
                onClick={e => e.stopPropagation()}
                onChange={e => updatePillar(p.id, { label: e.target.value })} />
              <span className="ns-admin-pillar-count">{p.clusters.length} clusters · {p.clusters.reduce((n,c)=>n+c.pieces.length,0)} pieces</span>
              <span className="ns-admin-pillar-chevron">{isOpen?"▴":"▾"}</span>
            </div>

            {isOpen && (
              <div className="ns-admin-pillar-body">
                {p.clusters.map(c => {
                  const isClusterOpen = expandedCluster === c.id;
                  return (
                    <div key={c.id} className="ns-admin-cluster-section">
                      <div className={`ns-admin-cluster-h-row ${isClusterOpen?"is-open":""}`}>
                        <div className="ns-admin-cluster-seq-controls">
                          <button className="ns-seq-btn" onClick={() => nudgeClusterSeq(p.id, c.id, -1)}>▲</button>
                          <span className="ns-admin-cluster-seq">{c.sequence}</span>
                          <button className="ns-seq-btn" onClick={() => nudgeClusterSeq(p.id, c.id, 1)}>▼</button>
                        </div>
                        <input type="text" className="ns-admin-cluster-name-input"
                          value={c.label} onChange={e => updateCluster(p.id, c.id, { label: e.target.value })} />
                        <select className="ns-admin-input-sm" value={c.intent} onChange={e => updateCluster(p.id, c.id, { intent: e.target.value })}>
                          <option value="informational">Informational</option>
                          <option value="commercial">Commercial</option>
                        </select>
                        <select className="ns-admin-input-sm ns-admin-anchor-sel" value={c.anchor_piece} onChange={e => updateCluster(p.id, c.id, { anchor_piece: e.target.value })}>
                          <option value="">— no anchor —</option>
                          {c.pieces.map(piece => <option key={piece.id} value={piece.id}>{piece.title.replace(" (Anchor)","").slice(0,44)}</option>)}
                        </select>
                        <span className="ns-admin-cluster-piece-count">{c.pieces.length}p</span>
                        <button className="ns-admin-cluster-toggle" onClick={() => setExpandedCluster(isClusterOpen ? null : c.id)}>
                          {isClusterOpen ? "▴" : "▾"} pieces
                        </button>
                        {confirmDelete?.clusterId === c.id ? (
                          <span className="ns-confirm-del">
                            <button className="ns-admin-del-confirm" onClick={() => deleteCluster(p.id, c.id)}>✓ Delete</button>
                            <button className="ns-admin-del-cancel" onClick={() => setConfirmDelete(null)}>✕</button>
                          </span>
                        ) : (
                          <button className="ns-admin-del" onClick={() => setConfirmDelete({ clusterId: c.id })}>&times;</button>
                        )}
                      </div>

                      {isClusterOpen && (
                        <div className="ns-admin-pieces-inline">
                          {c.pieces.map(piece => (
                            <div key={piece.id} className={`ns-admin-piece-row ${adminTarget?.pieceId===piece.id?"is-target":""}`}>
                              <input type="text" className="ns-admin-input ns-admin-piece-title" value={piece.title}
                                onChange={e => updatePiece(c.id, piece.id, { title: e.target.value })} placeholder="Title" />
                              <input type="text" className="ns-admin-input-sm" value={piece.format}
                                onChange={e => updatePiece(c.id, piece.id, { format: e.target.value })} placeholder="Format" style={{width:110}} />
                              <select className="ns-admin-input-sm" value={piece.assignee} onChange={e => updatePiece(c.id, piece.id, { assignee: e.target.value })}>
                                {allTeam.map(m => <option key={m.id} value={m.id}>{m.name.split(" ")[0]}</option>)}
                              </select>
                              <select className="ns-admin-input-sm" value={piece.status} onChange={e => {
                                  const v = e.target.value, ts = new Date().toISOString();
                                  // Same rules as the piece edit panel: no stale return target, and the move shows in the timeline.
                                  updatePiece(c.id, piece.id, { status: v, return_to_stage: v === "revisions" ? (piece.return_to_stage || null) : null, revisions_from: v === "revisions" ? (piece.revisions_from || null) : null, last_updated: ts, last_updated_by: "admin", status_history: [...(piece.status_history || []), { stage: v, ts, by: "admin" }] });
                                }}>
                                {(() => {
                                  const live = window.NS_getWorkflowStages(project);
                                  const opts = live.some(x => x.id === piece.status) ? live : [{ id: piece.status, label: `${piece.status} (retired stage)` }, ...live];
                                  return opts.map(x => <option key={x.id} value={x.id}>{x.label}</option>);
                                })()}
                              </select>
                              {confirmDelete?.pieceId === piece.id ? (
                                <span className="ns-confirm-del">
                                  <button className="ns-admin-del-confirm" onClick={() => deletePiece(c.id, piece.id, piece.status)}>✓</button>
                                  <button className="ns-admin-del-cancel" onClick={() => setConfirmDelete(null)}>✕</button>
                                </span>
                              ) : (
                                <button className="ns-admin-del" onClick={() => setConfirmDelete({ pieceId: piece.id })}>&times;</button>
                              )}
                            </div>
                          ))}
                          <button className="ns-admin-add-piece-btn" onClick={() => addPiece(p.id, c.id)}>+ Add piece to this cluster</button>
                        </div>
                      )}
                    </div>
                  );
                })}
                <button className="ns-admin-add-cluster-btn" onClick={() => addCluster(p.id)}>+ Add cluster to {p.label}</button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ─── Team ─────────────────────────────────────────────────────────────────────
function AdminTeam({ project, setProject }) {
  const [confirmDelete, setConfirmDelete] = useStateAD(null);

  function updateMember(org, memberId, patch) {
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); Object.assign(next.team[org].find(x=>x.id===memberId), patch); return next; });
  }
  function addMember(org) {
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); next.team[org].push({ id:"m-"+Math.random().toString(36).slice(2,7), name:"New member", role:"Researcher", org }); return next; });
  }
  function deleteMember(org, memberId) {
    // Block removal of anyone the workflow itself depends on — otherwise pieces silently lose their reviewer.
    const asActor = (project.workflow_stages || []).filter(st => (Array.isArray(st.actor) ? st.actor : [st.actor]).includes("person:" + memberId)).map(st => st.label);
    const asOwner = (window.NS_REVIEW_OWNER_IDS || []).includes(memberId) || project.pillars.some(p => p.clusters.some(c => c.pieces.some(pc => pc.review_owner === memberId && !["approved","live"].includes(pc.status))));
    if (asActor.length || asOwner) {
      alert("Cannot remove this person: they are " + (asOwner ? "an assigned reviewer" : "") + (asOwner && asActor.length ? " and " : "") + (asActor.length ? "an actor on: " + asActor.join(", ") : "") + ". Reassign their stages/pieces first.");
      setConfirmDelete(null); return;
    }
    if (project.pillars.some(p => p.clusters.some(c => c.pieces.some(pc => pc.assignee===memberId && pc.status!=="not-started")))) {
      alert("Cannot remove a team member with pieces in progress. Reassign first."); setConfirmDelete(null); return;
    }
    setProject(prev => { const next = JSON.parse(JSON.stringify(prev)); next.team[org] = next.team[org].filter(m=>m.id!==memberId); return next; });
    setConfirmDelete(null);
  }

  return (
    <div className="ns-admin-team">
      {["ns","jaggaer"].map(org => (
        <section key={org} className="ns-admin-team-section">
          <header className="ns-admin-team-head">
            <h3>{org==="ns"?"Netscribes":"Jaggaer"}</h3>
            <button className="ns-admin-add" onClick={() => addMember(org)}>+ Add member</button>
          </header>
          <table className="ns-admin-table">
            <thead><tr><th>Name</th><th>Role</th><th style={{width:56,textAlign:"center"}}>Admin</th><th style={{width:40}}></th></tr></thead>
            <tbody>
              {project.team[org].map(m => (
                <tr key={m.id}>
                  <td><input type="text" className="ns-admin-input" value={m.name} onChange={e => updateMember(org,m.id,{name:e.target.value})} /></td>
                  <td><input type="text" className="ns-admin-input" value={m.role} onChange={e => updateMember(org,m.id,{role:e.target.value})} /></td>
                  <td style={{textAlign:"center"}}><input type="checkbox" checked={!!m.admin} onChange={e => updateMember(org,m.id,{admin:e.target.checked})} /></td>
                  <td>
                    {confirmDelete===m.id ? (
                      <span style={{display:"flex",gap:4}}>
                        <button className="ns-admin-del-confirm" onClick={() => deleteMember(org,m.id)}>✓</button>
                        <button className="ns-admin-del-cancel" onClick={() => setConfirmDelete(null)}>✕</button>
                      </span>
                    ) : (
                      <button className="ns-admin-del" onClick={() => setConfirmDelete(m.id)}>&times;</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

// ─── Build With Claude app manager ───────────────────────────────────────────
function AdminBWC({ project, setProject }) {
  const [confirmDelete, setConfirmDelete] = useStateAD(null);
  const apps = project.build_with_claude || [];

  const BWC_STATUSES = ["In Progress", "Ready for Review", "Live"];

  function updateApp(id, patch) {
    setProject(prev => ({
      ...prev,
      build_with_claude: (prev.build_with_claude || []).map(a => a.id === id ? { ...a, ...patch } : a),
    }));
  }

  function addApp() {
    const id = "bwc-" + Math.random().toString(36).slice(2, 8);
    setProject(prev => ({
      ...prev,
      build_with_claude: [...(prev.build_with_claude || []), {
        id,
        name: "new-app",
        label: "New App",
        description: "",
        status: "In Progress",
        path: "build-with-claude/new-app",
        updated: new Date().toISOString().slice(0, 10),
      }],
    }));
  }

  function deleteApp(id) {
    setProject(prev => ({
      ...prev,
      build_with_claude: (prev.build_with_claude || []).filter(a => a.id !== id),
    }));
    setConfirmDelete(null);
  }

  return (
    <div className="ns-admin-bwc">
      <div style={{ marginBottom: 20 }}>
        <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 8 }}>Build With Claude Apps</div>
        <p style={{ fontSize: "0.85rem", color: "rgba(245,242,236,0.5)", lineHeight: 1.6 }}>
          Manage the app cards shown in the Build With Claude panel. Code lives in the repo — this controls what the panel displays.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {apps.length === 0 && (
          <div style={{ color: "rgba(245,242,236,0.35)", fontSize: "0.85rem", padding: "20px 0" }}>No apps yet.</div>
        )}
        {apps.map((app, i) => (
          <div key={app.id} style={{
            background: "rgba(245,242,236,0.04)", border: "1px solid rgba(245,242,236,0.1)",
            borderRadius: 3, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 10,
          }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span style={{ fontSize: "0.7rem", color: "rgba(245,242,236,0.3)", fontVariant: "small-caps", letterSpacing: "0.08em", width: 24 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <input
                type="text"
                className="ns-admin-input"
                value={app.label || ""}
                onChange={e => updateApp(app.id, { label: e.target.value })}
                placeholder="Display name"
                style={{ flex: 1, fontWeight: 600 }}
              />
              <select
                className="ns-admin-input-sm"
                value={app.status}
                onChange={e => updateApp(app.id, { status: e.target.value })}
              >
                {BWC_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {confirmDelete === app.id ? (
                <span className="ns-confirm-del">
                  <button className="ns-admin-del-confirm" onClick={() => deleteApp(app.id)}>✓ Delete</button>
                  <button className="ns-admin-del-cancel" onClick={() => setConfirmDelete(null)}>✕</button>
                </span>
              ) : (
                <button className="ns-admin-del" onClick={() => setConfirmDelete(app.id)}>&times;</button>
              )}
            </div>
            <div style={{ display: "flex", gap: 10, paddingLeft: 34 }}>
              <input
                type="text"
                className="ns-admin-input"
                value={app.description || ""}
                onChange={e => updateApp(app.id, { description: e.target.value })}
                placeholder="Short description shown on the card"
                style={{ flex: 2 }}
              />
              <input
                type="text"
                className="ns-admin-input"
                value={app.path || ""}
                onChange={e => updateApp(app.id, { path: e.target.value })}
                placeholder="Repo path, e.g. build-with-claude/contract-analyser"
                style={{ flex: 2, fontFamily: "JetBrains Mono, monospace", fontSize: "0.78rem" }}
              />
              <input
                type="date"
                className="ns-admin-input-sm"
                value={app.updated || ""}
                onChange={e => updateApp(app.id, { updated: e.target.value })}
                style={{ width: 140 }}
              />
            </div>
          </div>
        ))}
      </div>

      <button className="ns-admin-add-cluster-btn" style={{ marginTop: 16 }} onClick={addApp}>
        + Add app
      </button>
    </div>
  );
}

// ─── Raw JSON ─────────────────────────────────────────────────────────────────
function AdminRaw({ project }) {
  const stripped = { ...project }; delete stripped.conversations;
  return (
    <div>
      <div className="ns-eyebrow ns-eyebrow-dark" style={{marginBottom:12}}>Config · Read-only view</div>
      <pre className="ns-admin-pre">{JSON.stringify(stripped, null, 2)}</pre>
    </div>
  );
}

// ─── Notifications settings ───────────────────────────────────────────────────
function AdminNotifications({ project, setProject }) {
  const notif = project.notifications || {};
  const [digestTo, setDigestTo] = useStateAD(
    Array.isArray(notif.digest_to) ? notif.digest_to.join(", ") : (notif.digest_to || "")
  );
  const [editorsTo, setEditorsTo] = useStateAD(
    Array.isArray(notif.editors_to) ? notif.editors_to.join(", ") : (notif.editors_to || "")
  );
  const [approvedTo, setApprovedTo] = useStateAD(
    Array.isArray(notif.approved_to) ? notif.approved_to.join(", ") : (notif.approved_to || "")
  );
  const [testState, setTestState] = useStateAD(null);
  const [testApprovedState, setTestApprovedState] = useStateAD(null);
  const FONT = { fontFamily: "Noto Sans, sans-serif" };

  function save() {
    const toArr = s => s.split(",").map(e => e.trim()).filter(Boolean);
    setProject(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        digest_to: toArr(digestTo),
        editors_to: toArr(editorsTo),
        approved_to: toArr(approvedTo),
      },
    }));
  }

  function onBlur() { save(); }

  async function sendTestDigest() {
    setTestState("sending");
    try {
      const res = await fetch("/api/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      setTestState(res.ok ? "sent" : "error");
      setTimeout(() => setTestState(null), 4000);
    } catch { setTestState("error"); setTimeout(() => setTestState(null), 4000); }
  }

  async function sendTestApproved() {
    setTestApprovedState("sending");
    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "piece-approved",
          piece: {
            id: "test-piece",
            title: "Test Piece — Email Preview",
            format: "How-to Guide",
            url: "",
            deliverablePath: null,
          },
          cluster: "Test Cluster",
          pillar: "Test Pillar",
          approvedBy: "Admin (test)",
          note: "This is a test email triggered from Admin → Notifications. No action required.",
        }),
      });
      const data = await res.json();
      const noRecipients = !data.stakeholder?.sent && !data.editors?.sent &&
        (data.stakeholder?.reason?.includes("No") || data.editors?.reason?.includes("No") || (data.reason || "").includes("No"));
      const anySent = data.stakeholder?.sent || data.editors?.sent;
      setTestApprovedState(anySent ? "sent" : noRecipients ? "no-recipients" : "error");
      setTimeout(() => setTestApprovedState(null), 5000);
    } catch { setTestApprovedState("error"); setTimeout(() => setTestApprovedState(null), 4000); }
  }

  const inputStyle = {
    ...FONT, width: "100%", padding: "8px 12px",
    fontSize: "0.82rem", border: "1px solid #e0dbd4",
    borderRadius: "3px", background: "#fff", color: "#1a2535",
    boxSizing: "border-box",
  };
  const labelStyle = { ...FONT, fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "#888", display: "block", marginBottom: "6px" };
  const hintStyle = { ...FONT, fontSize: "0.72rem", color: "#aaa", marginTop: "5px" };

  return (
    <div style={{ maxWidth: "600px", padding: "8px 0" }}>
      <div style={{ ...FONT, fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#888", marginBottom: "20px" }}>
        Notification Settings
      </div>

      <div style={{ background: "#fff", border: "1px solid #e8e3da", borderRadius: "4px", padding: "20px 24px", marginBottom: "16px" }}>
        <div style={{ ...FONT, fontSize: "0.88rem", fontWeight: 700, color: "#1a2535", marginBottom: "4px" }}>
          Daily Digest
        </div>
        <p style={{ ...FONT, fontSize: "0.78rem", color: "#888", marginBottom: "16px", lineHeight: 1.5 }}>
          Sent at <strong>6pm IST</strong> — only on days where uploads, feedback, or approvals happened.
          Uses Resend (free up to 3,000 emails/month — more than enough for this volume).
        </p>
        <label style={labelStyle}>Recipients (comma-separated)</label>
        <input
          type="text"
          style={inputStyle}
          value={digestTo}
          onChange={e => setDigestTo(e.target.value)}
          onBlur={onBlur}
          placeholder="e.g. indy@jaggaer.com, chahat@netscribes.com"
        />
        <div style={hintStyle}>Everyone listed gets the daily digest. Add both NS and Jaggaer stakeholders.</div>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e8e3da", borderRadius: "4px", padding: "20px 24px", marginBottom: "16px" }}>
        <div style={{ ...FONT, fontSize: "0.88rem", fontWeight: 700, color: "#1a2535", marginBottom: "4px" }}>
          Editors
        </div>
        <p style={{ ...FONT, fontSize: "0.78rem", color: "#888", marginBottom: "16px", lineHeight: 1.5 }}>
          Editors receive two emails per approved piece: one automatically when the piece is approved (with the HTML viewable inline and a download link), and a separate manual cluster handover via the <strong>Send to Editors</strong> button on a fully-approved cluster.
        </p>
        <label style={labelStyle}>Editor recipients (comma-separated)</label>
        <input
          type="text"
          style={inputStyle}
          value={editorsTo}
          onChange={e => setEditorsTo(e.target.value)}
          onBlur={onBlur}
          placeholder="e.g. editor@jaggaer.com, publishing@jaggaer.com"
        />
        <div style={hintStyle}>Gets the inline-HTML email automatically on each piece approval, plus the manual cluster handover when you click "Send to Editors".</div>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e8e3da", borderRadius: "4px", padding: "20px 24px", marginBottom: "16px" }}>
        <div style={{ ...FONT, fontSize: "0.88rem", fontWeight: 700, color: "#1a2535", marginBottom: "4px" }}>
          Piece Approved Alert
        </div>
        <p style={{ ...FONT, fontSize: "0.78rem", color: "#888", marginBottom: "16px", lineHeight: 1.5 }}>
          Sent automatically when any individual piece reaches <strong>Approved</strong> status.
          Separate from the daily digest and the cluster-level Send to Editors.
        </p>
        <label style={labelStyle}>Recipients (comma-separated)</label>
        <input
          type="text"
          style={inputStyle}
          value={approvedTo}
          onChange={e => setApprovedTo(e.target.value)}
          onBlur={onBlur}
          placeholder="e.g. indy@jaggaer.com, chahat@netscribes.com"
        />
        <div style={hintStyle}>These recipients are notified as soon as a piece is approved — useful for real-time visibility without waiting for the daily digest.</div>
      </div>

      <div style={{ background: "#faf8f4", border: "1px solid #e8e3da", borderRadius: "4px", padding: "20px 24px", marginBottom: "16px" }}>
        <div style={{ ...FONT, fontSize: "0.78rem", fontWeight: 700, color: "#1a2535", marginBottom: "12px" }}>Setup checklist</div>
        {[
          ["RESEND_API_KEY", "Add to Vercel env — get from resend.com (free account, no card required)"],
          ["DIGEST_FROM", "Your verified sender email in Resend (can be your own email on free plan)"],
          ["Recipients above", "Set in this panel — saved to project.json, no env var needed"],
          ["vercel.json cron", "Already included — requires Vercel Pro for automatic triggering; or trigger manually via POST /api/digest"],
        ].map(([key, desc]) => (
          <div key={key} style={{ display: "flex", gap: "10px", marginBottom: "8px" }}>
            <span style={{ ...FONT, fontSize: "0.72rem", fontWeight: 700, color: "#c8401a", flexShrink: 0, minWidth: "140px" }}>{key}</span>
            <span style={{ ...FONT, fontSize: "0.72rem", color: "#666" }}>{desc}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={sendTestDigest}
            disabled={testState === "sending" || testState === "sent"}
            style={{
              ...FONT, fontSize: "0.75rem", fontWeight: 700,
              letterSpacing: "0.06em", textTransform: "uppercase",
              color: testState === "sent" ? "#1e7a45" : testState === "error" ? "#b91c1c" : "#c8401a",
              background: "transparent",
              border: `1px solid ${testState === "sent" ? "#86efac" : testState === "error" ? "#fca5a5" : "#e8cfc8"}`,
              padding: "8px 18px", borderRadius: "3px",
              cursor: testState ? "default" : "pointer", whiteSpace: "nowrap",
            }}
          >
            {testState === "sending" ? "Sending…" : testState === "sent" ? "✓ Digest sent" : testState === "error" ? "Send failed" : "Send test digest →"}
          </button>
          <span style={{ ...FONT, fontSize: "0.7rem", color: "#aaa" }}>Fires to digest recipients — tests the daily digest template</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={sendTestApproved}
            disabled={testApprovedState === "sending" || testApprovedState === "sent"}
            style={{
              ...FONT, fontSize: "0.75rem", fontWeight: 700,
              letterSpacing: "0.06em", textTransform: "uppercase",
              color: testApprovedState === "sent" ? "#1e7a45" : testApprovedState === "error" ? "#b91c1c" : testApprovedState === "no-recipients" ? "#b05e00" : "#c8401a",
              background: "transparent",
              border: `1px solid ${testApprovedState === "sent" ? "#86efac" : testApprovedState === "error" ? "#fca5a5" : testApprovedState === "no-recipients" ? "#f0cfa0" : "#e8cfc8"}`,
              padding: "8px 18px", borderRadius: "3px",
              cursor: testApprovedState ? "default" : "pointer", whiteSpace: "nowrap",
            }}
          >
            {testApprovedState === "sending" ? "Sending…" : testApprovedState === "sent" ? "✓ Emails sent" : testApprovedState === "error" ? "Send failed" : testApprovedState === "no-recipients" ? "No recipients set" : "Send test approval →"}
          </button>
          <span style={{ ...FONT, fontSize: "0.7rem", color: "#aaa" }}>Fires to approved_to + editors_to — tests both piece-approval email templates</span>
        </div>
      </div>
    </div>
  );
}

// ─── Workflow Editor ──────────────────────────────────────────────────────────
// Lets admin drag stages to reorder, rename them, set the actor, and add/remove stages.
// Writes to project.workflow_stages → auto-saves to GitHub via app.jsx debounce.
const DEFAULT_STAGE_COLORS = [
  { color: "#0e6655", bg: "#e8f5f0" },
  { color: "#1e6fa8", bg: "#e8f2fa" },
  { color: "#7d6608", bg: "#fefde8" },
  { color: "#6c3483", bg: "#f5eef8" },
  { color: "#b05e00", bg: "#fdf0e0" },
  { color: "#5a3d9e", bg: "#f0ecfa" },
  { color: "#1e7a45", bg: "#e6f5ec" },
];

function AdminWorkflow({ project, setProject }) {
  const FONT = { fontFamily: "Noto Sans, sans-serif" };
  // Stages the tracker's logic is written around (upload routing, review gates, send-back, publishing).
  // They can be renamed and re-assigned, but not deleted or moved — that would strand pieces.
  const CORE = ["not-started", "brief-uploaded", "writing", "revisions", "marketing-review", "ed-review", "approved", "live"];
  const SKIPPED = { revisions: "Holding stage after a reviewer comments — not part of the forward path", "ed-review": "Optional — reached only when routed there (ad-hoc pieces always go here)" };
  const NOTES = { "marketing-review": "Reviewer is assigned per piece (Visnja or Prashanth) — only they get the turn" };

  // Always derive from the live project (no local mirror to drift out of sync).
  const stages = window.NS_getWorkflowStages(project);
  const [editingId, setEditingId] = useStateAD(null);
  const [dragging, setDragging] = useStateAD(null);
  const [dragOver, setDragOver] = useStateAD(null);
  const allMembers = [...(project.team?.ns || []), ...(project.team?.jaggaer || [])];

  const counts = {};
  for (const pl of project.pillars || []) for (const cl of pl.clusters || []) for (const pc of cl.pieces || []) counts[pc.status] = (counts[pc.status] || 0) + 1;

  function persist(next) { setProject(prev => ({ ...prev, workflow_stages: next })); }
  function updateStage(id, patch) { persist(stages.map(s => s.id === id ? { ...s, ...patch } : s)); }
  const approvedIdx = stages.findIndex(s => s.id === "approved");

  function moveStage(from, to) {
    // Only custom stages move, and only between "Not Started" and "Approved".
    if (from === to || to < 1 || to >= approvedIdx || CORE.includes(stages[from].id)) return;
    const next = [...stages]; const [m] = next.splice(from, 1); next.splice(to, 0, m); persist(next);
  }
  function addStage() {
    const c = DEFAULT_STAGE_COLORS[stages.length % DEFAULT_STAGE_COLORS.length];
    const id = "stage-" + Math.random().toString(36).slice(2, 7);
    const at = approvedIdx >= 0 ? approvedIdx : stages.length;   // always before Approved, never after Live
    persist([...stages.slice(0, at), { id, label: "New Stage", actor: "jaggaer", ...c }, ...stages.slice(at)]);
    setEditingId(id);
  }
  function removeStage(id) {
    if (CORE.includes(id) || (counts[id] || 0) > 0) return;
    persist(stages.filter(s => s.id !== id));
  }
  function actorLabel(actor) {
    const a = actor == null ? [] : (Array.isArray(actor) ? actor : [actor]);
    if (!a.length) return "— (terminal)";
    return a.map(x => x === "ns" ? "NS (writers)" : x === "jaggaer" ? "Any Jaggaer user" : (allMembers.find(m => m.id === x.slice(7))?.name || x.slice(7) + " (not on team)")).join(" + ");
  }
  const toArr = a => a == null ? [] : (Array.isArray(a) ? a : [a]);
  function toggleActor(stage, value) {
    const cur = toArr(stage.actor);
    const next = cur.includes(value) ? cur.filter(a => a !== value) : [...cur, value];
    updateStage(stage.id, { actor: next.length === 0 ? null : next.length === 1 ? next[0] : next });
  }
  const actorOptions = [
    { value: "ns", label: "NS (writers)" },
    { value: "jaggaer", label: "Any Jaggaer user" },
    ...allMembers.map(m => ({ value: `person:${m.id}`, label: `${m.name} (${m.org === "ns" ? "NS" : "Jaggaer"})` })),
  ];
  const chip = (txt, fg, bg, title) => <span title={title} style={{ ...FONT, fontSize: "0.62rem", fontWeight: 700, color: fg, background: bg, borderRadius: "999px", padding: "2px 8px", whiteSpace: "nowrap" }}>{txt}</span>;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 8 }}>Review stages</div>
        <p style={{ ...FONT, fontSize: "0.85rem", color: "#666", lineHeight: 1.6, maxWidth: 640 }}>
          The path a piece takes, top to bottom. Each stage has <strong>actors</strong> — whose turn it is there.
          🔒 <strong>Core stages</strong> are built into how the tracker routes work: rename them or change who acts, but they can't be moved or deleted.
          Custom stages can be added, dragged between Not Started and Approved, and removed once empty.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "20px" }}>
        {stages.map((stage, idx) => {
          const core = CORE.includes(stage.id);
          const n = counts[stage.id] || 0;
          const isEditing = editingId === stage.id;
          return (
            <div key={stage.id}
              draggable={!core}
              onDragStart={e => { setDragging(idx); e.dataTransfer.effectAllowed = "move"; }}
              onDragOver={e => { e.preventDefault(); setDragOver(idx); }}
              onDrop={e => { e.preventDefault(); if (dragging !== null) moveStage(dragging, idx); setDragging(null); setDragOver(null); }}
              onDragEnd={() => { setDragging(null); setDragOver(null); }}
              style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", padding: "10px 14px", background: dragOver === idx && dragging !== null ? "#f0f7ff" : "#fff", border: "1px solid #e8e3da", borderLeft: `4px solid ${stage.color}`, borderRadius: "4px", cursor: core ? "default" : "grab", opacity: dragging === idx ? 0.5 : 1 }}>
              <span style={{ color: core ? "#ccc" : "#bbb", fontSize: core ? "0.7rem" : "1rem", width: "16px", userSelect: "none" }}>{core ? "🔒" : "⠿"}</span>
              <span style={{ ...FONT, fontSize: "0.68rem", color: "#aaa", minWidth: "24px" }}>#{idx + 1}</span>
              <span style={{ ...FONT, fontSize: "0.72rem", fontWeight: 700, background: stage.bg, color: stage.color, padding: "3px 8px", borderRadius: "3px", whiteSpace: "nowrap", minWidth: "130px", textAlign: "center" }}>{stage.label}</span>
              {isEditing ? (
                <div style={{ display: "flex", gap: "8px", flex: 1, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <input autoFocus value={stage.label} onChange={e => updateStage(stage.id, { label: e.target.value })} placeholder="Stage name"
                    style={{ ...FONT, fontSize: "0.82rem", padding: "5px 8px", border: "1px solid #c5ddef", borderRadius: "3px", width: "180px" }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", background: "#f8f8f8", border: "1px solid #c5ddef", borderRadius: "3px", padding: "6px 10px", minWidth: "220px" }}>
                    <span style={{ ...FONT, fontSize: "0.66rem", color: "#888", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Who acts here (tick all that apply)</span>
                    {actorOptions.map(o => (
                      <label key={o.value} style={{ ...FONT, fontSize: "0.78rem", display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", color: toArr(stage.actor).includes(o.value) ? "#1a2535" : "#666" }}>
                        <input type="checkbox" checked={toArr(stage.actor).includes(o.value)} onChange={() => toggleActor(stage, o.value)} style={{ margin: 0 }} />{o.label}
                      </label>
                    ))}
                  </div>
                  <button onClick={() => setEditingId(null)} style={{ ...FONT, fontSize: "0.72rem", fontWeight: 600, color: "#1e7a45", background: "#e6f5ec", border: "1px solid #86efac", padding: "5px 12px", borderRadius: "3px", cursor: "pointer" }}>Done</button>
                </div>
              ) : (
                <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ ...FONT, fontSize: "0.78rem", color: "#555" }}>Acts: <strong>{actorLabel(stage.actor)}</strong></span>
                  {n > 0 && chip(`${n} piece${n === 1 ? "" : "s"}`, "#1a3a52", "#e8f2fa", "Pieces currently in this stage (all phases)")}
                  {SKIPPED[stage.id] && chip("not on the forward path", "#7a4a10", "#fff4e5", SKIPPED[stage.id])}
                  {NOTES[stage.id] && chip("reviewer set per piece", "#6c3483", "#f5eef8", NOTES[stage.id])}
                  {stage.actor != null && stage.id !== "live" && stage.id !== "approved" && (
                    <button onClick={() => setEditingId(stage.id)} style={{ ...FONT, fontSize: "0.68rem", color: "#888", background: "transparent", border: "1px solid #e8e3da", padding: "3px 8px", borderRadius: "3px", cursor: "pointer" }}>Edit</button>
                  )}
                </div>
              )}
              {!core && (
                <button onClick={() => removeStage(stage.id)} disabled={n > 0}
                  title={n > 0 ? `Move the ${n} piece${n === 1 ? "" : "s"} out of this stage first` : "Remove stage"}
                  style={{ ...FONT, fontSize: "0.72rem", color: n > 0 ? "#ccc" : "#b03a2e", background: "transparent", border: `1px solid ${n > 0 ? "#e8e3da" : "#fca5a5"}`, padding: "3px 8px", borderRadius: "3px", cursor: n > 0 ? "not-allowed" : "pointer", flexShrink: 0 }}>✕</button>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <button onClick={addStage} style={{ ...FONT, fontSize: "0.78rem", fontWeight: 600, color: "#c8401a", background: "transparent", border: "1px solid #e8cfc8", padding: "8px 16px", borderRadius: "3px", cursor: "pointer" }}>+ Add custom stage</button>
        <span style={{ ...FONT, fontSize: "0.7rem", color: "#aaa" }}>Changes save automatically to GitHub.</span>
      </div>

      <div style={{ marginTop: 28, padding: "16px 20px", background: "#faf9f7", border: "1px solid #e8e3da", borderRadius: "4px" }}>
        <div className="ns-eyebrow ns-eyebrow-dark" style={{ marginBottom: 8 }}>How the review flow works</div>
        <ul style={{ ...FONT, fontSize: "0.78rem", color: "#555", lineHeight: 1.7, paddingLeft: "16px" }}>
          <li><strong>Writing → Visnja/Prashanth review → Approved.</strong> The reviewer is chosen per piece (<em>Assigned reviewer</em> in the Briefs tab); only that person gets the turn.</li>
          <li><strong>Comments and Send Back move a piece to Revisions (with NS).</strong> NS re-uploads and it returns to the same reviewer automatically.</li>
          <li><strong>Rishabh Review</strong> is optional for standard pieces (a reviewer can route a send-back through it) and is the single review step for ad-hoc articles.</li>
          <li><strong>Actors</strong>: NS = upload button; named person = only they get Review; "Any Jaggaer user" = all of Jaggaer. NS can always re-upload at any non-final stage.</li>
        </ul>
      </div>
    </div>
  );
}

window.AdminPanel = AdminPanel;
