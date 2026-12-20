// Минимальная обёртка SCORM 1.2. Без LMS работает в демо-режиме (localStorage).
const SCORM = (() => {
  let api = null, demo = false;
  function find(win) {
    let tries = 0;
    while (win && !win.API && win.parent && win.parent !== win && tries++ < 10) win = win.parent;
    return win && win.API ? win.API : null;
  }
  const store = {
    mem: {},
    get(k) { try { return localStorage.getItem("scorm_demo:" + k) || ""; } catch { return this.mem[k] || ""; } },
    set(k, v) { try { localStorage.setItem("scorm_demo:" + k, String(v)); } catch { this.mem[k] = String(v); } }
  };
  return {
    init() {
      api = find(window) || (window.opener && find(window.opener));
      demo = !api;
      if (!demo) api.LMSInitialize("");
      if (this.get("cmi.core.lesson_status") === "not attempted" || !this.get("cmi.core.lesson_status"))
        this.set("cmi.core.lesson_status", "incomplete");
      return !demo;
    },
    get(k) { return demo ? store.get(k) : api.LMSGetValue(k); },
    set(k, v) { return demo ? store.set(k, v) : api.LMSSetValue(k, String(v)); },
    commit() { if (!demo) api.LMSCommit(""); },
    finish() { if (!demo) api.LMSFinish(""); },
    get isDemo() { return demo; }
  };
})();
