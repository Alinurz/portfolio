// Обёртка SCORM 1.2 и SCORM 2004. Без LMS работает в демо-режиме (localStorage или память).
window.SCORM = (() => {
  const V = (window.COURSE && window.COURSE.scorm) === "2004" ? "2004" : "1.2";
  let api = null, demo = false, done = false;
  const mem = {};
  const key = k => "course:" + (window.COURSE ? window.COURSE.id : "x") + ":" + k;

  function find(win) {
    const name = V === "2004" ? "API_1484_11" : "API";
    for (let i = 0; win && i < 12; i++) {
      if (win[name]) return win[name];
      if (win.parent === win) break;
      win = win.parent;
    }
    return null;
  }
  function locate() {
    return find(window) || (window.opener ? find(window.opener) : null) ||
      (window.top && window.top.opener ? find(window.top.opener) : null);
  }

  // Имена полей в двух версиях стандарта
  const F = V === "2004" ? {
    location: "cmi.location", suspend: "cmi.suspend_data", exit: "cmi.exit",
    entry: "cmi.entry", raw: "cmi.score.raw", min: "cmi.score.min", max: "cmi.score.max"
  } : {
    location: "cmi.core.lesson_location", suspend: "cmi.suspend_data", exit: "cmi.core.exit",
    entry: "cmi.core.entry", raw: "cmi.core.score.raw", min: "cmi.core.score.min", max: "cmi.core.score.max"
  };

  function rawGet(k) {
    if (demo) { try { return localStorage.getItem(key(k)) || ""; } catch { return mem[k] || ""; } }
    return String(V === "2004" ? api.GetValue(k) : api.LMSGetValue(k));
  }
  function rawSet(k, v) {
    v = String(v);
    if (demo) { try { localStorage.setItem(key(k), v); } catch { mem[k] = v; } return true; }
    return V === "2004" ? api.SetValue(k, v) : api.LMSSetValue(k, v);
  }

  return {
    version: V,
    get isDemo() { return demo; },
    init() {
      api = locate();
      demo = !api;
      if (!demo) (V === "2004" ? api.Initialize("") : api.LMSInitialize(""));
      if (V === "2004") {
        if (!rawGet("cmi.completion_status") || rawGet("cmi.completion_status") === "unknown" || rawGet("cmi.completion_status") === "not attempted")
          rawSet("cmi.completion_status", "incomplete");
      } else {
        const s = rawGet("cmi.core.lesson_status");
        if (!s || s === "not attempted") rawSet("cmi.core.lesson_status", "incomplete");
      }
    },
    getLocation() { return rawGet(F.location); },
    setLocation(v) { rawSet(F.location, v); },
    getState() { try { return JSON.parse(rawGet(F.suspend) || "{}"); } catch { return {}; } },
    setState(o) { rawSet(F.suspend, JSON.stringify(o).slice(0, V === "2004" ? 64000 : 4000)); },
    setScore(pct) {
      rawSet(F.min, 0); rawSet(F.max, 100); rawSet(F.raw, Math.round(pct));
      if (V === "2004") rawSet("cmi.score.scaled", (pct / 100).toFixed(2));
    },
    complete() {
      if (V === "2004") rawSet("cmi.completion_status", "completed");
      else {
        const s = rawGet("cmi.core.lesson_status");
        if (s !== "passed" && s !== "failed") rawSet("cmi.core.lesson_status", "completed");
      }
    },
    setResult(passed) {
      if (V === "2004") { rawSet("cmi.success_status", passed ? "passed" : "failed"); rawSet("cmi.completion_status", "completed"); }
      else rawSet("cmi.core.lesson_status", passed ? "passed" : "failed");
    },
    commit() { if (!demo) (V === "2004" ? api.Commit("") : api.LMSCommit("")); },
    finish() {
      if (done) return; done = true;
      rawSet(F.exit, "suspend");
      this.commit();
      if (!demo) (V === "2004" ? api.Terminate("") : api.LMSFinish(""));
    }
  };
})();
