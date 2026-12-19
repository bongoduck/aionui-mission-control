"use strict";
// AionUI Mission Control - Renderer Preload UI

const { AION_SUITE_DICT, normalizeSuiteLang, isRtlLang } = require("./i18n.cjs");

function initMissionControlPreload(host) {
  if (typeof window === "undefined" || window.top !== window) return;
  if (window.__aionSuiteMounted) return;
  window.__aionSuiteMounted = true;

  const ipc = host?.ipc || require("electron").ipcRenderer;
  const invoke = (ch, ...args) => ipc.invoke("aion-suite:" + ch, ...args);

  function detectActiveLang() {
    if (host?.getLang) return normalizeSuiteLang(host.getLang());
    try {
      const s = localStorage.getItem("i18nextLng");
      if (s && s.trim()) return normalizeSuiteLang(s);
    } catch {}
    return normalizeSuiteLang(navigator.language || "en-US");
  }

  let currentLang = detectActiveLang();
  function t(key, fallback) {
    const dict = AION_SUITE_DICT[currentLang] || AION_SUITE_DICT["en-US"];
    return dict[key] ?? AION_SUITE_DICT["en-US"][key] ?? fallback ?? key;
  }

  let suiteCfg = { autoTranslate: true, defaultOllamaModel: "", freeApi: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash", apiKey: "" } };

  // Persistent workbench state (NEVER wiped on refreshSystem() or tab switch!)
  let wbDraft = "";
  let wbOutput = "";
  let wbModelLabel = "";
  let wbStatText = "";
  let wbSelectedVal = "";
  let toolMode = "refine_prompt";
  let currentReqId = null;

  let hostPage = null, navBtn = null, prevMainPos = null, hostMainRef = null, shellLang = "";
  let isOpen = false, activeTab = "control", lastTabIdx = 0, sysInfo = null, hubData = null;
  const TAB_ORDER = ["control", "radar", "ext", "plugins"];
  const EXT_PAGE_SIZE = 10;
  let extMode = "online", extCat = "all", extFuncFilter = "all", extSource = "all", extOnlineItems = [], extInstalledItems = [], extScopes = [], extScopeFilter = "all", extPage = 1, extShowOrig = new Set(), extLastLang = "", extRateLimited = false, extGhRateLimited = false, extSkillUpdates = {};
  let taskFilter = "open", updatesCache = null;

  const SVG = {
    grid: '<svg class="as-ic" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/></svg>',
    search: '<svg class="as-ic as-ic-sm" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    close: '<svg class="as-ic" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  };

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function injectStyles() {
    if (document.getElementById("aion-suite-style")) return;
    const st = document.createElement("style");
    st.id = "aion-suite-style";
    st.textContent = `
      .as-ic{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;display:block}
      .as-ic-sm{width:13px;height:13px}
      #as-host-page{position:absolute;inset:0;z-index:45;background:var(--bg-1,#f9fafb);color:var(--color-text-1,#1d2129);display:none;flex-direction:column;font-family:inherit;-webkit-font-smoothing:antialiased;overflow:hidden}
      body[arco-theme="dark"] #as-host-page,[data-theme="dark"] #as-host-page{background:var(--bg-1,#1a1a1a)}
      #as-host-page.as-visible{display:flex;animation:asHostIn .14s ease}
      #as-host-page button,#as-host-page input,#as-host-page select,#as-host-page textarea{font-family:inherit}
      @keyframes asHostIn{from{opacity:0}to{opacity:1}}
      @keyframes asSlideLeft{from{opacity:.25;transform:translateX(16px)}to{opacity:1;transform:translateX(0)}}
      @keyframes asSlideRight{from{opacity:.25;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
      .as-head-wrap{flex-shrink:0;background:var(--bg-1,#f9fafb);padding:32px 40px 0;box-sizing:border-box}
      body[arco-theme="dark"] .as-head-wrap,[data-theme="dark"] .as-head-wrap{background:var(--bg-1,#1a1a1a)}
      .as-scroll{flex:1;overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable;padding:18px 40px 48px;box-sizing:border-box}
      .as-scroll::-webkit-scrollbar{width:6px}
      .as-scroll::-webkit-scrollbar-thumb{background:rgba(100,116,139,.28);border-radius:99px}
      .as-scroll::-webkit-scrollbar-track{background:transparent}
      .as-wrap{max-width:800px;width:100%;margin:0 auto;box-sizing:border-box}
      .as-hero{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;min-height:34px}
      .as-brand{margin:0;font-size:24px;font-weight:700;letter-spacing:0;color:var(--text-primary,var(--color-text-1,#000));line-height:1.2}
      .as-subtitle{margin:8px 0 0;font-size:13px;color:var(--text-secondary,var(--color-text-2,#5c6470));line-height:1.625}
      .as-top-r{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary,var(--color-text-2,#5c6470))}
      .as-stats-row{display:inline-flex;align-items:center;gap:10px;height:34px;padding:0 13px;box-sizing:border-box;border-radius:999px;background:var(--bg-base,#fff);border:1px solid var(--color-border-2,#e5e7eb);font-variant-numeric:tabular-nums;color:var(--text-secondary,var(--color-text-2,#4e5969))}
      body[arco-theme="dark"] .as-stats-row,[data-theme="dark"] .as-stats-row{background:var(--bg-2,#262626)}
      .as-stat{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
      .as-tabs{display:flex;gap:26px;flex-wrap:wrap;margin-top:18px;border-bottom:1px solid var(--border-2,transparent)}
      .as-tab{display:inline-flex;align-items:center;height:28px;box-sizing:border-box;border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:500;line-height:16px;color:var(--text-secondary,var(--color-text-2,#5c6470));cursor:pointer;position:relative;padding:0 2px 12px;white-space:nowrap;transition:color .14s ease}
      .as-tab:hover{color:var(--text-primary,var(--color-text-1,#1d2129))}
      .as-tab.active{color:var(--text-primary,var(--color-text-1,#000));font-weight:600}
      .as-tab.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--primary-6,#4e5969);border-radius:2px}
      body[arco-theme="dark"] .as-tab.active::after,[data-theme="dark"] .as-tab.active::after{background:var(--primary-6,#e5e7eb)}
      .as-dot{width:6px;height:6px;border-radius:50%;background:#4d806e;display:inline-block}
      .as-dot.off{background:#9ca3af}
      .as-dot.warn{background:#c2842c}
      .as-mono{font-family:'Cascadia Mono','Consolas',monospace;font-size:11.5px;color:var(--color-text-2,#4b5563)}
      .as-close{width:34px;height:34px;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--text-secondary,var(--color-text-2,#5c6470));display:grid;place-items:center;cursor:pointer;transition:background .12s,color .12s}
      .as-close:hover{background:var(--color-bg-1,#fff);border-color:var(--color-border-2,#e5e7eb);color:var(--color-text-1,#1d2129)}
      .as-pane{display:none}
      .as-pane.active{display:block}
      .as-pane.slide-l{animation:asSlideLeft .19s cubic-bezier(.22,1,.36,1)}
      .as-pane.slide-r{animation:asSlideRight .19s cubic-bezier(.22,1,.36,1)}
      .as-sec-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}
      .as-sec-title{font-size:14px;font-weight:600;color:var(--color-text-1,#1d2129)}
      .as-note{font-size:12.5px;color:var(--text-secondary,var(--color-text-2,#5c6470))}
      .as-banner{padding:10px 14px;border-radius:10px;border:1px solid rgba(194,132,44,.32);background:rgba(194,132,44,.07);color:var(--color-text-1,#1d2129);font-size:12.5px;margin-bottom:14px}
      .as-btn{height:32px;padding:0 13px;border-radius:8px;border:1px solid var(--color-border-2,#dfe3e8);background:var(--color-bg-1,#fff);color:var(--color-text-1,#1d2129);font-family:inherit;font-size:12.5px;font-weight:500;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap;transition:background .14s,border-color .14s}
      .as-btn:hover{background:var(--color-fill-2,#f2f3f5);border-color:var(--color-border-3,#cbd5e1)}
      .as-btn:disabled{opacity:.5;cursor:not-allowed}
      .as-btn.dark{background:#3f4a59;border-color:#3f4a59;color:#fff}
      .as-btn.dark:hover{background:#333d4b;border-color:#333d4b}
      body[arco-theme="dark"] .as-btn.dark{background:#e5e7eb;border-color:#e5e7eb;color:#111827}
      .as-btn.ghost{border-color:transparent;background:transparent;color:var(--color-text-2,#4b5563)}
      .as-btn.ghost:hover{background:var(--color-fill-2,#eef0f4);color:var(--color-text-1,#1d2129)}
      .as-btn.sm{height:28px;padding:0 11px;font-size:12px;border-radius:7px}
      .as-btn.danger{color:#c84b4b;border-color:rgba(200,75,75,.32)}
      .as-btn.danger:hover{background:rgba(200,75,75,.08);border-color:#c84b4b}
      .as-btn.danger.arm{background:#c84b4b;border-color:#c84b4b;color:#fff}
      .as-btn.arm-warn{background:#c2842c;border-color:#c2842c;color:#fff}
      .as-list{display:flex;flex-direction:column;gap:12px}
      .as-row{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:15px 20px;border-radius:12px;background:var(--bg-base,#fff);border:1px solid rgba(15,23,42,.04);box-shadow:0 1px 2px rgba(15,23,42,.025);flex-wrap:nowrap;transition:border-color .14s,box-shadow .14s}
      body[arco-theme="dark"] .as-row,[data-theme="dark"] .as-row{background:var(--bg-2,#262626);border-color:rgba(255,255,255,.06);box-shadow:none}
      .as-row:hover{border-color:rgba(15,23,42,.11);box-shadow:0 2px 6px rgba(15,23,42,.04)}
      body[arco-theme="dark"] .as-row:hover,[data-theme="dark"] .as-row:hover{border-color:rgba(255,255,255,.14)}
      .as-row-main{min-width:0;flex:1;overflow:hidden}
      .as-row-title{line-height:1.5;padding-block:1px;font-size:14px;font-weight:600;color:var(--color-text-1,#1d2129);display:flex;align-items:center;gap:8px;min-width:0}
      .as-row-title-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}
      .as-row-sub{font-size:12.5px;color:var(--color-text-2,#5c6470);margin-top:4px;line-height:1.55}
      .as-row-en{font-size:11.5px;color:var(--text-secondary,var(--color-text-2,#64748b));margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .as-row-act{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-shrink:0}
      #as-pane-radar .as-row-act{min-width:204px}
      #as-pane-ext .as-row-act{min-width:256px}
      .as-btn.slot-w{min-width:104px;justify-content:center}
      @media (max-width:720px){#as-pane-radar .as-row-act,#as-pane-ext .as-row-act,.as-btn.slot-w{min-width:0}}
      .as-tag{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:500;color:var(--color-text-2,#5c6470);background:var(--color-fill-2,#f1f3f6);border:0;padding:2px 8px;border-radius:6px;white-space:nowrap;flex-shrink:0}
      .as-tag.live{color:#3a6e5b;background:rgba(77,128,110,.11)}
      body[arco-theme="dark"] .as-tag.live,[data-theme="dark"] .as-tag.live{color:#5fc29b;background:rgba(95,194,155,.15)}
      .as-tag.warn{color:#a16207;background:rgba(194,132,44,.12)}
      .as-tag.err{color:#c84b4b;background:rgba(200,75,75,.11)}
      .as-seg{display:inline-flex;background:var(--color-fill-2,#eef0f4);border-radius:9px;padding:3px;gap:2px;flex-wrap:wrap}
      .as-seg-btn{border:0;background:transparent;padding:5px 12px;border-radius:7px;font-family:inherit;font-size:12.5px;font-weight:500;color:var(--color-text-2,#5c6470);cursor:pointer;white-space:nowrap;transition:background .14s,color .14s,box-shadow .14s}
      .as-seg-btn.active{background:var(--color-bg-1,#fff);color:var(--color-text-1,#1d2129);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.07)}
      .as-wb{margin-top:22px;padding:18px 20px;border-radius:12px;background:var(--bg-base,#fff);border:1px solid rgba(15,23,42,.04);box-shadow:0 1px 2px rgba(15,23,42,.025)}
      body[arco-theme="dark"] .as-wb,[data-theme="dark"] .as-wb{background:var(--bg-2,#262626);border-color:rgba(255,255,255,.06)}
      .as-wb-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap}
      .as-select,.as-input{height:32px;padding:0 11px;border-radius:8px;border:1px solid var(--color-border-2,#dfe3e8);background:var(--bg-base,#fff);color:var(--color-text-1,#1d2129);font-family:inherit;font-size:12.5px}
      .as-wb-grid{display:grid;grid-template-columns:1fr 1.15fr;gap:16px}
      @media (max-width:820px){.as-wb-grid{grid-template-columns:1fr}.as-head-wrap{padding:18px 16px 0}.as-scroll{padding:16px}}
      .as-col{display:flex;flex-direction:column;gap:8px}
      .as-textarea{width:100%;height:196px;padding:12px 14px;border-radius:10px;border:1px solid var(--color-border-2,#dfe3e8);background:var(--bg-1,#f9fafb);color:var(--color-text-1,#1d2129);font-family:inherit;font-size:13.5px;line-height:1.6;resize:vertical;box-sizing:border-box}
      .as-output{min-height:196px;max-height:320px;overflow-y:auto;padding:12px 14px;border-radius:10px;border:1px solid var(--color-border-2,#eaecf0);background:var(--bg-1,#f9fafb);font-size:13px;line-height:1.68;color:var(--color-text-1,#1d2129);word-break:break-word;box-sizing:border-box}
      #as-out-text{white-space:pre-wrap}
      .as-out-head{display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-secondary,var(--color-text-2,#5c6470));margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--color-border-2,#eaecf0)}
      .as-wb-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap}
      .as-wb-foot .as-note{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
      .as-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap}
      .as-ext-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap}
      .as-ext-top-r{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .as-ext-bar{display:flex;align-items:center;gap:10px;margin-bottom:12px}
      .as-ext-bar .as-search{flex:1;min-width:0;display:flex}
      .as-ext-bar .as-search input{width:100%;height:34px;border-radius:8px;box-sizing:border-box}
      .as-ext-bar .as-select{flex:0 0 268px;width:268px;height:34px;border-radius:8px;box-sizing:border-box}
      @media (max-width:720px){.as-ext-bar{flex-direction:column;align-items:stretch}.as-ext-bar .as-select{flex:1 1 auto;width:100%}}
      .as-search{position:relative;display:inline-flex;align-items:center}
      .as-search svg{position:absolute;inset-inline-start:10px;color:var(--color-text-3,#86909c);pointer-events:none}
      .as-search input{width:240px;padding-inline-start:30px;border-radius:8px}
      .as-sw{width:38px;height:21px;border-radius:99px;background:var(--color-border-3,#cbd5e1);border:0;position:relative;cursor:pointer;transition:background .16s ease;flex-shrink:0}
      .as-sw::after{content:"";width:17px;height:17px;border-radius:50%;background:#fff;position:absolute;top:2px;left:2px;transition:transform .16s ease;box-shadow:0 1px 2px rgba(0,0,0,.15)}
      .as-sw.on{background:#3f4a59}
      .as-sw.on::after{transform:translateX(17px)}
      .as-drawer{margin-top:10px;padding:15px 18px;border:1px solid rgba(15,23,42,.06);border-radius:12px;background:var(--color-bg-1,#fff);box-shadow:0 1px 2px rgba(15,23,42,.03);display:none;flex-direction:column;gap:10px}
      body[arco-theme="dark"] .as-drawer{background:var(--color-bg-2,#22242a);border-color:rgba(255,255,255,.08)}
      .as-drawer.open{display:flex}
      .as-pill-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:12px}
      .as-pill{height:26px;padding:0 10px;border-radius:999px;border:1px solid var(--color-border-2,#dfe3e8);background:var(--bg-base,#fff);color:var(--color-text-2,#5c6470);font-size:12px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all .14s}
      body[arco-theme="dark"] .as-pill{background:var(--bg-2,#262626);border-color:rgba(255,255,255,.1)}
      .as-pill.active{background:#3f4a59;border-color:#3f4a59;color:#fff}
      body[arco-theme="dark"] .as-pill.active{background:#e5e7eb;border-color:#e5e7eb;color:#111827}
      .as-chk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
      .as-chk-item{display:flex;align-items:flex-start;gap:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--color-border-2,#e5e7eb);background:var(--bg-1,#f9fafb);cursor:pointer;font-size:12px}
      body[arco-theme="dark"] .as-chk-item{background:rgba(255,255,255,.03);border-color:rgba(255,255,255,.08)}
      .as-chk-item input{margin-top:2px;flex-shrink:0}
      .as-chk-meta{min-width:0;display:flex;flex-direction:column;gap:2px}
      .as-chk-path{font-size:11px;color:var(--text-secondary,#64748b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .as-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--color-border-2,#eaecf0);flex-wrap:wrap}
      .as-pager-btns{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .as-pager-info{font-size:12px;color:var(--text-secondary,#5c6470);font-variant-numeric:tabular-nums}
      .as-form-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .as-form-row input,.as-form-row select{flex:1;min-width:130px}
      .as-empty{padding:28px 16px;text-align:center;color:var(--text-secondary,var(--color-text-2,#5c6470));font-size:13px;background:var(--bg-base,#fff);border-radius:12px;border:1px solid rgba(15,23,42,.04)}
      body[arco-theme="dark"] .as-empty,[data-theme="dark"] .as-empty{background:var(--bg-2,#262626);border-color:rgba(255,255,255,.05)}
      .as-upd-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px}
      .as-upd-pct{font-variant-numeric:tabular-nums;font-weight:600;color:var(--text-primary,var(--color-text-1,#1d2129))}
      .as-upd-track{height:4px;border-radius:99px;background:var(--color-fill-2,#e8ecf0);overflow:hidden;position:relative}
      .as-upd-fill{height:100%;width:0%;border-radius:99px;background:#3f4a59;transition:width .28s cubic-bezier(.22,1,.36,1),background-color .2s ease;position:relative}
      body[arco-theme="dark"] .as-upd-fill{background:#cbd5e1}
      .as-upd-fill.running::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);animation:asShimmer 1.2s ease-in-out infinite}
      .as-upd-fill.done{background:#2f9e6f}
      .as-upd-fill.err{background:#c84b4b}
      @keyframes asShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
      .as-upd-line{font-family:'Cascadia Mono','Consolas',monospace;font-size:11.5px;color:var(--text-secondary,var(--color-text-2,#5c6470));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .as-toast{position:fixed;inset-inline-end:24px;bottom:24px;z-index:99;padding:8px 14px;border-radius:7px;background:var(--color-text-1,#18181b);color:var(--color-bg-1,#fff);font-size:12.5px;box-shadow:0 8px 24px rgba(0,0,0,.18);opacity:0;pointer-events:none;transition:opacity .18s}
      body.as-suite-open .layout-sider [class*="bg-active"]:not(#as-nav-entry):not(:hover),
      body.as-suite-open aside [class*="bg-active"]:not(#as-nav-entry):not(:hover),
      body.as-suite-open .layout-sider [class*="bg-fill-3"]:not(#as-nav-entry):not(:hover),
      body.as-suite-open aside [class*="bg-fill-3"]:not(#as-nav-entry):not(:hover){background:transparent!important;background-color:transparent!important}
      body.as-suite-open #as-nav-entry{background:var(--color-fill-3,#e5e6eb)!important}
      .as-toast.show{opacity:1}
    `;
    document.head.appendChild(st);
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById("as-toast");
    if (!el) { el = document.createElement("div"); el.id = "as-toast"; el.className = "as-toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function findMainContainer() {
    return document.querySelector(".layout-content") || document.querySelector("main") || document.querySelector(".arco-layout-content");
  }

  function rebuildHostShell() {
    if (!hostPage) hostPage = document.createElement("div");
    shellLang = currentLang;
    hostPage.id = "as-host-page";
    hostPage.dir = isRtlLang(currentLang) ? "rtl" : "ltr";
    const subText = currentLang === "zh-TW"
      ? "統一管理本機模型與工具、活躍對話任務、社群外掛整合庫與系統狀態。"
      : currentLang === "zh-CN"
      ? "统一管理本地模型与工具、活跃对话任务、社区插件库与系统状态。"
      : "Manage local models, active conversations & tasks, extensions, and plugin settings in one place.";
    hostPage.innerHTML = `
      <div class="as-head-wrap"><div class="as-wrap">
        <div class="as-hero">
          <div class="as-brand">${esc(t("navTitle"))}</div>
          <div class="as-top-r">
            <span id="as-top-stats" class="as-stats-row">${esc(t("loadingStatus"))}</span>
            <button id="as-close-btn" class="as-close" title="${esc(t("closeTip"))}">${SVG.close}</button>
          </div>
        </div>
        <div class="as-subtitle">${esc(subText)}</div>
        <nav class="as-tabs">
          <button class="as-tab ${activeTab === "control" ? "active" : ""}" data-tab="control">${esc(t("tabControl"))}</button>
          <button class="as-tab ${activeTab === "radar" ? "active" : ""}" data-tab="radar">${esc(t("tabTasks"))}</button>
          <button class="as-tab ${activeTab === "ext" ? "active" : ""}" data-tab="ext">${esc(t("tabExt"))}</button>
          <button class="as-tab ${activeTab === "plugins" ? "active" : ""}" data-tab="plugins">${esc(t("tabMaint"))}</button>
        </nav>
      </div></div>
      <div class="as-scroll"><div class="as-wrap">
        <section id="as-pane-control" class="as-pane ${activeTab === "control" ? "active" : ""}"></section>
        <section id="as-pane-radar" class="as-pane ${activeTab === "radar" ? "active" : ""}"></section>
        <section id="as-pane-ext" class="as-pane ${activeTab === "ext" ? "active" : ""}"></section>
        <section id="as-pane-plugins" class="as-pane ${activeTab === "plugins" ? "active" : ""}"></section>
      </div></div>
    `;
    hostPage.querySelectorAll(".as-tab").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    hostPage.querySelector("#as-close-btn").addEventListener("click", closeSuite);
    updateTopStats();
  }

  function syncHeaderGutter() {
    if (!hostPage || !isOpen) return;
    const head = hostPage.querySelector(".as-head-wrap");
    const sc = hostPage.querySelector(".as-scroll");
    if (!head || !sc) return;
    const sbw = Math.max(0, sc.offsetWidth - sc.clientWidth);
    const basePad = window.innerWidth <= 820 ? 16 : 40;
    // Keep header strictly at basePad (0.0px identical to native Assistants!) and compensate scrollbar inside .as-scroll
    head.style.paddingLeft = basePad + "px";
    head.style.paddingRight = basePad + "px";
    sc.style.paddingLeft = basePad + "px";
    sc.style.paddingRight = Math.max(8, basePad - sbw) + "px";
  }

  function openSuite(tab) {
    currentLang = detectActiveLang();
    const main = findMainContainer();
    if (!main) return;
    if (prevMainPos === null) { prevMainPos = main.style.position; hostMainRef = main; }
    if (getComputedStyle(main).position === "static") main.style.position = "relative";
    if (!hostPage || shellLang !== currentLang) rebuildHostShell();
    if (hostPage.parentElement !== main) main.appendChild(hostPage);
    isOpen = true;
    document.body.classList.add("as-suite-open");
    hostPage.classList.add("as-visible");
    if (navBtn) navBtn.classList.add("!bg-active", "bg-fill-3");
    switchTab(tab || activeTab);
    requestAnimationFrame(syncHeaderGutter);
    refreshSystem();
  }

  function closeSuite() {
    isOpen = false;
    document.body.classList.remove("as-suite-open");
    if (hostPage) {
      try { if (document.activeElement && hostPage.contains(document.activeElement)) document.activeElement.blur(); } catch {}
      hostPage.classList.remove("as-visible");
      if (hostPage.parentElement) hostPage.parentElement.removeChild(hostPage);
    }
    if (hostMainRef && prevMainPos !== null) { hostMainRef.style.position = prevMainPos; prevMainPos = null; hostMainRef = null; }
    if (navBtn) navBtn.classList.remove("!bg-active", "bg-fill-3");
  }

  function switchTab(tab, animate = true) {
    const nextIdx = Math.max(0, TAB_ORDER.indexOf(tab));
    const dir = nextIdx >= lastTabIdx ? "slide-l" : "slide-r";
    const changed = tab !== activeTab;
    activeTab = tab;
    lastTabIdx = nextIdx;
    if (!hostPage) return;
    hostPage.querySelectorAll(".as-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    hostPage.querySelectorAll(".as-pane").forEach(p => {
      const isTarget = p.id === "as-pane-" + tab;
      p.classList.toggle("active", isTarget);
      p.classList.remove("slide-l", "slide-r");
      if (isTarget && animate && changed) {
        void p.offsetWidth;
        p.classList.add(dir);
      }
    });
    if (tab === "control") renderControl();
    else if (tab === "radar") loadAndRenderRadar();
    else if (tab === "ext") loadAndRenderExt();
    else if (tab === "plugins") loadAndRenderPluginsAndUpdates();
    requestAnimationFrame(syncHeaderGutter);
  }

  async function refreshSystem() {
    try {
      const res = await invoke("system-info");
      if (res && res.ok) {
        sysInfo = res;
        suiteCfg = res.config || suiteCfg;
        updateTopStats();
        if (isOpen && activeTab === "control") updateControlModelsInPlace();
      }
    } catch {}
  }

  function updateTopStats() {
    const el = hostPage?.querySelector("#as-top-stats");
    if (!el || !sysInfo) return;
    const ol = sysInfo.ollama || {};
    const vram = (ol.running || []).reduce((s, m) => s + (m.vramGB || 0), 0);
    const freeGB = sysInfo.diskFreeGB != null ? `${sysInfo.diskFreeGB} GB` : "—";
    el.innerHTML = `
      <span class="as-stat"><span class="as-dot ${ol.online ? "" : "off"}"></span>Ollama ${ol.online ? ":11434" : esc(t("ollamaOfflineShort"))}</span>
      <span style="opacity:.35">·</span>
      <span class="as-stat">GPU ${vram.toFixed(1)}G</span>
      <span style="opacity:.35">·</span>
      <span class="as-stat">${esc(t("diskFree"))} ${freeGB}</span>
    `;
  }

  // ---- TAB 1: Local Models + State-Preserving Streaming Workbench ----
  function buildEngineOptionsHtml() {
    const ol = sysInfo?.ollama || { online: false, models: [] };
    const models = ol.models || [];
    const fa = suiteCfg.freeApi || {};
    const aionProvs = sysInfo?.aionProviders || [];
    const olSet = new Set(models.map(m => m.name));
    const aionOpts = [];
    for (const p of aionProvs) {
      const isLoc = /127\.0\.0\.1:11434|localhost:11434/i.test(p.baseUrl || "");
      for (const m of p.models || []) {
        if (isLoc && ol.online && olSet.has(m)) continue;
        const val = `aion::${p.id}::${m}`;
        aionOpts.push(`<option value="${esc(val)}" ${wbSelectedVal === val ? "selected" : ""}>${esc(p.name)} · ${esc(m)}</option>`);
      }
    }
    const olOpts = models.map(m => {
      const val = `ollama::::${m.name}`;
      const sel = wbSelectedVal ? wbSelectedVal === val : suiteCfg.defaultOllamaModel === m.name;
      return `<option value="${esc(val)}" ${sel ? "selected" : ""}>${esc(t("localPrefix"))} · ${esc(m.name)}</option>`;
    });
    const customOpt = fa.apiKey || (!olOpts.length && !aionOpts.length)
      ? [`<option value="free-api::::${esc(fa.model || "gemini-2.5-flash")}">${esc(t("customApiPrefix"))} · ${esc(fa.model || "-")}${fa.apiKey ? "" : " " + esc(t("unsetKeySuffix"))}</option>`]
      : [];
    return [...olOpts, ...aionOpts, ...customOpt].join("");
  }

  function updateControlModelsInPlace() {
    const pane = hostPage?.querySelector("#as-pane-control");
    if (!pane) return;
    const listEl = pane.querySelector("#as-ol-list");
    if (!listEl) { renderControl(); return; }
    const ol = sysInfo?.ollama || { online: false, models: [], running: [] };
    const runMap = new Map((ol.running || []).map(r => [r.name, r]));
    const models = ol.models || [];
    listEl.innerHTML = !ol.online
      ? `<div class="as-empty">${esc(t("ollamaNotRunning"))}<br><button id="as-ol-start" class="as-btn dark sm" style="margin-top:10px">${esc(t("startOllama"))}</button></div>`
      : !models.length
      ? `<div class="as-empty">${esc(t("noLocalModels"))}</div>`
      : models.map(m => {
          const r = runMap.get(m.name);
          const tag = r ? `<span class="as-tag live"><span class="as-dot"></span>${esc(t("loadedTag"))} · ${r.vramGB} GB</span>` : `<span class="as-tag">${esc(t("idleTag"))} · ${m.sizeGB} GB</span>`;
          const act = r ? `<button class="as-btn sm" data-ol-act="unload" data-model="${esc(m.name)}">${esc(t("unloadBtn"))}</button>` : `<button class="as-btn sm" data-ol-act="load" data-model="${esc(m.name)}">${esc(t("loadBtn"))}</button>`;
          return `<div class="as-row"><div class="as-row-main"><div class="as-row-title">${esc(m.name)} ${tag}</div><div class="as-row-sub">${esc([m.params, m.quant].filter(Boolean).join(" · ") || t("localOllamaSub"))}</div></div><div class="as-row-act">${act}</div></div>`;
        }).join("");

    listEl.querySelector("#as-ol-start")?.addEventListener("click", async () => { showToast(t("toastStartingOllama")); await invoke("ollama-action", "start"); await refreshSystem(); });
    listEl.querySelectorAll("[data-ol-act]").forEach(btn => btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = btn.dataset.olAct === "load" ? t("loadingBtn") : t("unloadingBtn");
      const r = await invoke("ollama-action", btn.dataset.olAct, btn.dataset.model);
      showToast(r?.ok ? (btn.dataset.olAct === "load" ? t("toastLoadedModel") : t("toastUnloadedModel")) : `${t("toastActionFailed")}: ${r?.error || ""}`);
      await refreshSystem();
    }));

    const sel = pane.querySelector("#as-engine-sel");
    if (sel) {
      if (sel.value) wbSelectedVal = sel.value;
      sel.innerHTML = buildEngineOptionsHtml();
      if (wbSelectedVal && [...sel.options].some(o => o.value === wbSelectedVal)) sel.value = wbSelectedVal;
    }
  }

  function renderControl() {
    const pane = hostPage?.querySelector("#as-pane-control");
    if (!pane) return;
    if (pane.querySelector("#as-wb-in")) { updateControlModelsInPlace(); return; }
    const fa = suiteCfg.freeApi || {};

    pane.innerHTML = `
      <div class="as-sec-head">
        <span class="as-sec-title">${esc(t("installedLocalModels"))}</span>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="as-note">${esc(t("manualLoadNote"))}</span>
          <button id="as-ol-refresh" class="as-btn sm">${esc(t("refresh"))}</button>
        </div>
      </div>
      <div id="as-ol-list" class="as-list"></div>

      <div class="as-wb">
        <div class="as-sec-head">
          <span class="as-sec-title">${esc(t("wbTitle"))}</span>
          <button id="as-toggle-api" class="as-btn sm ghost">${esc(t("customApiBtn"))}</button>
        </div>
        <div id="as-api-drawer" class="as-drawer">
          <div class="as-note">${esc(t("customApiNote"))}</div>
          <div class="as-form-row">
            <input id="as-api-url" class="as-input" value="${esc(fa.baseUrl || "")}" placeholder="${esc(t("apiUrlPh"))}">
            <input id="as-api-model" class="as-input" value="${esc(fa.model || "")}" placeholder="${esc(t("apiModelPh"))}">
            <input id="as-api-key" class="as-input" type="password" value="${esc(fa.apiKey || "")}" placeholder="${esc(t("apiKeyPh"))}">
            <button id="as-api-save" class="as-btn sm dark">${esc(t("saveBtn"))}</button>
          </div>
        </div>
        <div class="as-wb-bar" style="margin-top:10px">
          <div class="as-seg" id="as-tool-seg">
            <button class="as-seg-btn ${toolMode === "refine_prompt" ? "active" : ""}" data-mode="refine_prompt">${esc(t("modeRefine"))}</button>
            <button class="as-seg-btn ${toolMode === "to_task" ? "active" : ""}" data-mode="to_task">${esc(t("modeToTask"))}</button>
            <button class="as-seg-btn ${toolMode === "summarize_log" ? "active" : ""}" data-mode="summarize_log">${esc(t("modeLog"))}</button>
            <button class="as-seg-btn ${toolMode === "translate_sys" ? "active" : ""}" data-mode="translate_sys">${esc(t("modeTranslate"))}</button>
          </div>
          <select id="as-engine-sel" class="as-select">${buildEngineOptionsHtml()}</select>
        </div>
        <div class="as-wb-grid">
          <div class="as-col">
            <textarea id="as-wb-in" class="as-textarea" placeholder="${esc(t("inputPh"))}">${esc(wbDraft)}</textarea>
            <div class="as-wb-foot">
              <span class="as-note">${esc(t("wbHint"))}</span>
              <div style="display:flex;gap:6px">
                <button id="as-wb-clear" class="as-btn sm ghost">${esc(t("clearBtn"))}</button>
                <button id="as-wb-stop" class="as-btn sm" style="display:${currentReqId ? "inline-flex" : "none"}">${esc(t("stopBtn"))}</button>
                <button id="as-wb-run" class="as-btn sm dark">${esc(t("runBtn"))}</button>
              </div>
            </div>
          </div>
          <div class="as-col">
            <div class="as-output" id="as-wb-out">
              <div class="as-out-head"><span id="as-out-model">${esc(wbModelLabel || t("notRunYet"))}</span><span id="as-out-stat">${esc(wbStatText)}</span></div>
              <div id="as-out-text" style="color:${wbOutput ? "var(--color-text-1,#111827)" : "var(--color-text-3,#8c95a3)"}">${esc(wbOutput || t("outputPh"))}</div>
            </div>
            <div class="as-wb-foot">
              <span></span>
              <div style="display:flex;gap:6px">
                <button id="as-wb-copy" class="as-btn sm">${esc(t("copyBtn"))}</button>
                <button id="as-wb-totask" class="as-btn sm">${esc(t("addToTasksBtn"))}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    updateControlModelsInPlace();
    pane.querySelector("#as-ol-refresh")?.addEventListener("click", refreshSystem);
    pane.querySelector("#as-toggle-api")?.addEventListener("click", () => pane.querySelector("#as-api-drawer")?.classList.toggle("open"));
    pane.querySelector("#as-api-save")?.addEventListener("click", async () => {
      const r = await invoke("config-save", { freeApi: { baseUrl: pane.querySelector("#as-api-url").value.trim(), model: pane.querySelector("#as-api-model").value.trim(), apiKey: pane.querySelector("#as-api-key").value.trim() } });
      if (r?.ok) { suiteCfg = r.config; showToast(t("toastSavedApi")); updateControlModelsInPlace(); }
    });
    pane.querySelector("#as-wb-in")?.addEventListener("input", e => { wbDraft = e.target.value; });
    pane.querySelector("#as-engine-sel")?.addEventListener("change", e => { wbSelectedVal = e.target.value; });
    pane.querySelectorAll("#as-tool-seg .as-seg-btn").forEach(b => b.addEventListener("click", () => {
      toolMode = b.dataset.mode;
      pane.querySelectorAll("#as-tool-seg .as-seg-btn").forEach(x => x.classList.toggle("active", x === b));
    }));
    pane.querySelector("#as-wb-clear")?.addEventListener("click", () => { wbDraft = ""; pane.querySelector("#as-wb-in").value = ""; });
    pane.querySelector("#as-wb-stop")?.addEventListener("click", () => { if (currentReqId) invoke("llm-abort", currentReqId); });
    pane.querySelector("#as-wb-run")?.addEventListener("click", async () => {
      const input = pane.querySelector("#as-wb-in").value.trim();
      if (!input) { showToast(t("toastEnterText")); return; }
      const selEl = pane.querySelector("#as-engine-sel");
      wbSelectedVal = selEl?.value || "";
      const parts = wbSelectedVal.split("::");
      const engine = parts[0] || "ollama", providerId = parts[1] || "", model = parts.slice(2).join("::") || "";
      wbModelLabel = selEl?.selectedOptions?.[0]?.textContent || model;
      wbStatText = t("connecting");
      wbOutput = "";
      const reqId = String(Date.now());
      currentReqId = reqId;
      pane.querySelector("#as-wb-run").disabled = true;
      pane.querySelector("#as-wb-stop").style.display = "inline-flex";
      pane.querySelector("#as-out-model").textContent = wbModelLabel;
      pane.querySelector("#as-out-stat").textContent = wbStatText;
      const outEl = pane.querySelector("#as-out-text");
      outEl.style.color = "var(--color-text-1,#111827)";
      outEl.textContent = t("waitingFirstToken");
      await invoke("llm-run", { reqId, mode: toolMode, lang: currentLang, engine, providerId, model, input });
      if (currentReqId === reqId) {
        currentReqId = null;
        if (pane.querySelector("#as-wb-run")) pane.querySelector("#as-wb-run").disabled = false;
        if (pane.querySelector("#as-wb-stop")) pane.querySelector("#as-wb-stop").style.display = "none";
      }
    });
    pane.querySelector("#as-wb-copy")?.addEventListener("click", async () => {
      if (!wbOutput) { showToast(t("toastNoResult")); return; }
      try { await navigator.clipboard.writeText(wbOutput); showToast(t("toastCopied")); } catch { showToast(t("toastCopyFail")); }
    });
    pane.querySelector("#as-wb-totask")?.addEventListener("click", async () => {
      if (!wbOutput) { showToast(t("toastNoTaskContent")); return; }
      const firstLine = wbOutput.split(/\r?\n/).find(l => l.trim()) || "Note";
      const r = await invoke("hub-add-task", { title: firstLine.replace(/^[#*\-\s]+/, "").trim().slice(0, 60), refined_spec: wbOutput, status: "queued", priority: "P1" });
      showToast(r?.ok ? t("toastAddedTask") : t("toastWriteFail"));
    });
  }

  ipc.on("aion-suite:llm-chunk", (_ev, msg) => {
    if (!msg || msg.reqId !== currentReqId) return;
    if (msg.type === "stage") wbStatText = msg.text || "";
    else if (msg.type === "token") { wbOutput = msg.text || ""; wbStatText = `${t("streamingStat")} · ${(msg.elapsedMs / 1000).toFixed(1)}${t("secUnit")} · ${Array.from(wbOutput).length} ${t("charsUnit")}`; }
    else if (msg.type === "done") { wbOutput = msg.text || ""; wbStatText = `${t("doneStat")} · ${(msg.elapsedMs / 1000).toFixed(1)}${t("secUnit")} · ${Array.from(wbOutput).length} ${t("charsUnit")}`; void refreshSystem(); }
    else if (msg.type === "error") { wbStatText = msg.error || "Error"; if (!wbOutput) wbOutput = msg.error || "Error"; }

    const outText = hostPage?.querySelector("#as-out-text");
    const outStat = hostPage?.querySelector("#as-out-stat");
    if (outText) outText.textContent = wbOutput || t("waitingFirstToken");
    if (outStat) outStat.textContent = wbStatText;
  });

  // ---- TAB 2: Active Sessions Radar + Projects (with Add Project) + Quick Notes ----
  async function loadAndRenderRadar() {
    const pane = hostPage?.querySelector("#as-pane-radar");
    if (!pane) return;
    const [sessRes, hubRes] = await Promise.all([invoke("sessions"), invoke("hub-read")]);
    const sessions = sessRes?.items || [];
    if (hubRes?.ok) hubData = hubRes.data;
    const tasks = hubData?.tasks || [];
    const projects = hubData?.projects || [];
    const closedStatuses = ["done", "archived", "dropped"];
    const filtered = tasks.filter(x => taskFilter === "open" ? !closedStatuses.includes(x.status) : taskFilter === "done" ? x.status === "done" : (x.status === "archived" || x.status === "dropped"));

    const zh = currentLang.startsWith("zh");
    const fmtState = st => st === "running" ? (zh ? "進行中" : "Running") : st === "active" ? (zh ? "近期" : "Recent") : (zh ? "閒置" : "Idle");
    const fmtBackend = b => /antigravity|agy/i.test(b) ? "Antigravity" : /codex/i.test(b) ? "Codex" : /claude/i.test(b) ? "Claude" : b;
    const fmtWs = ws => {
      if (!ws) return "";
      if (/[\\/]conversations[\\/]users[\\/]/i.test(ws)) return zh ? "臨時工作區" : "Temp workspace";
      return ws;
    };
    const fmtTitle = raw => String(raw || "").replace(/\s+/g, " ").trim();

    pane.innerHTML = `
      <div class="as-sec-head">
        <span class="as-sec-title">${esc(zh ? "活躍對話" : "Active Conversations")} (${sessions.length})</span>
        <button id="as-radar-ref" class="as-btn sm">${esc(t("refresh"))}</button>
      </div>
      <div class="as-list">
        ${!sessions.length ? `<div class="as-empty">${esc(zh ? "目前尚無對話紀錄。" : "No conversations found.")}</div>` : sessions.slice(0, 12).map(s => {
          const cleanName = fmtTitle(s.name);
          const cleanWs = fmtWs(s.workspace);
          return `
          <div class="as-row">
            <div class="as-row-main">
              <div class="as-row-title">
                <span class="as-row-title-txt" title="${esc(cleanName)}">${esc(cleanName)}</span>
                <span class="as-tag">${esc(fmtBackend(s.backend))}</span>
                <span class="as-tag ${s.state === "running" ? "live" : s.state === "stale" ? "warn" : ""}">${esc(fmtState(s.state))}</span>
              </div>
              <div class="as-row-en">${cleanWs ? esc(cleanWs) + " · " : ""}${s.modifiedAt ? esc(s.modifiedAt.replace("T", " ").slice(0, 16)) : ""}</div>
            </div>
            <div class="as-row-act">
              ${s.workspace ? `<button class="as-btn sm" data-open-p="${esc(s.workspace)}">${esc(t("openDirBtn"))}</button>` : ""}
              ${s.canArchive ? `<button class="as-btn sm" data-arch-conv="${esc(s.id)}">${esc(t("archiveBtn"))}</button>` : ""}
              <button class="as-btn sm dark" data-jump-conv="${esc(s.id)}">${esc(t("openBtn"))}</button>
            </div>
          </div>`;
        }).join("")}
      </div>

      <div class="as-sec-head" style="margin-top:24px">
        <span class="as-sec-title">${esc(t("projectsTitle"))} (${projects.length})</span>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="as-note">${esc(t("projectDeleteNote"))}</span>
          <button id="as-add-proj-toggle" class="as-btn sm dark">+ ${esc(t("projectsTitle"))}</button>
        </div>
      </div>
      <div id="as-add-proj-box" class="as-drawer" style="margin-bottom:12px">
        <div class="as-form-row">
          <input id="as-np-name" class="as-input" placeholder="Project name">
          <input id="as-np-path" class="as-input" placeholder="Local folder path (optional)">
        </div>
        <div class="as-form-row">
          <input id="as-np-sum" class="as-input" placeholder="Short summary (optional)">
          <button id="as-np-submit" class="as-btn sm dark" style="flex:0 0 auto">${esc(t("createBtn"))}</button>
        </div>
      </div>
      <div id="as-del-proj-box" class="as-drawer" style="margin-top:0;margin-bottom:12px"></div>
      <div class="as-list">
        ${!projects.length ? `<div class="as-empty">No projects pinned yet. Click "+ ${esc(t("projectsTitle"))}" to add one.</div>` : projects.map(p => {
          const canOpen = typeof p.path === "string" && (/^[a-z]:[\\/]/i.test(p.path) || p.path.startsWith("/"));
          return `<div class="as-row">
            <div class="as-row-main">
              <div class="as-row-title">${esc(p.name)} <span class="as-tag ${p.status === "active" ? "live" : ""}">${esc(p.status)}</span></div>
              <div class="as-row-sub">${esc(p.summary || p.path || "")}</div>
            </div>
            <div class="as-row-act">
              ${canOpen ? `<button class="as-btn sm" data-open-p="${esc(p.path)}">${esc(t("openBtn"))}</button>` : ""}
              ${p.status === "active" ? `<button class="as-btn sm" data-p-drop="${esc(p.id)}">${esc(t("dropBtn"))}</button>` : `<button class="as-btn sm" data-p-active="${esc(p.id)}">${esc(t("restoreBtn"))}</button>`}
              <button class="as-btn sm danger" data-p-del="${esc(p.id)}">${esc(t("deleteBtn"))}</button>
            </div>
          </div>`;
        }).join("")}
      </div>

      <div class="as-toolbar" style="margin-top:24px">
        <div class="as-seg" id="as-task-seg">
          <button class="as-seg-btn ${taskFilter === "open" ? "active" : ""}" data-tf="open">${esc(t("taskTabOpen"))} (${tasks.filter(x => !closedStatuses.includes(x.status)).length})</button>
          <button class="as-seg-btn ${taskFilter === "done" ? "active" : ""}" data-tf="done">${esc(t("taskTabDone"))} (${tasks.filter(x => x.status === "done").length})</button>
          <button class="as-seg-btn ${taskFilter === "archived" ? "active" : ""}" data-tf="archived">${esc(t("taskTabClosed"))} (${tasks.filter(x => x.status === "archived" || x.status === "dropped").length})</button>
        </div>
        <button id="as-new-task-toggle" class="as-btn sm">${esc(t("newTaskBtn"))}</button>
      </div>
      <div id="as-new-task-box" class="as-drawer" style="margin-bottom:12px">
        <div class="as-form-row">
          <input id="as-nt-title" class="as-input" placeholder="${esc(t("taskTitlePh"))}">
          <select id="as-nt-prio" class="as-select" style="flex:0 0 80px"><option>P0</option><option selected>P1</option><option>P2</option></select>
          <button id="as-nt-submit" class="as-btn sm dark" style="flex:0 0 auto">${esc(t("createBtn"))}</button>
        </div>
      </div>
      <div class="as-list">
        ${!filtered.length ? `<div class="as-empty">${esc(t("noTasksInCat"))}</div>` : filtered.map(tk => `
          <div class="as-row">
            <div class="as-row-main"><div class="as-row-title">${esc(tk.title)} <span class="as-tag">${esc(tk.priority || "P1")}</span></div><div class="as-row-sub">${esc(tk.refined_spec || "")}</div></div>
            <div class="as-row-act">
              ${!closedStatuses.includes(tk.status) ? `<button class="as-btn sm dark" data-t-done="${esc(tk.id)}">${esc(t("doneBtn"))}</button><button class="as-btn sm" data-t-drop="${esc(tk.id)}">${esc(t("dropBtn"))}</button>` : `<button class="as-btn sm" data-t-reopen="${esc(tk.id)}">${esc(t("reopenBtn"))}</button>`}
              <button class="as-btn sm danger" data-t-del="${esc(tk.id)}">${esc(t("deleteBtn"))}</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    const bind2Click = (sel, fn, resetLabel = t("deleteBtn"), armCls = "arm") => pane.querySelectorAll(sel).forEach(b => b.addEventListener("click", async () => {
      if (!b.classList.contains(armCls)) {
        b.classList.add(armCls); b.textContent = t("confirmDeleteBtn");
        setTimeout(() => { if (b.isConnected && b.classList.contains(armCls)) { b.classList.remove(armCls); b.textContent = resetLabel; } }, 3200);
        return;
      }
      await fn(b);
    }));

    pane.querySelector("#as-radar-ref")?.addEventListener("click", loadAndRenderRadar);
    pane.querySelectorAll("[data-jump-conv]").forEach(b => b.addEventListener("click", () => { closeSuite(); location.hash = `#/conversation/${b.dataset.jumpConv}`; }));
    pane.querySelectorAll("[data-open-p]").forEach(b => b.addEventListener("click", () => invoke("open-path", b.dataset.openP)));
    bind2Click("[data-arch-conv]", async b => {
      const r = await invoke("archive-session", b.dataset.archConv);
      showToast(r?.ok ? t("toastTaskArchived") : (r?.error || t("toastActionFailed")));
      if (r?.ok) loadAndRenderRadar();
    }, t("archiveBtn"), "arm-warn");
    pane.querySelectorAll("[data-compact-id]").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "...";
      const r = await invoke("compact-session", { acpSessionId: b.dataset.compactId });
      showToast(r?.ok ? "Context compacted cleanly (backup kept)" : `Compact failed: ${r?.error || ""}`);
      b.disabled = false; b.textContent = "Compact";
    }));
    pane.querySelectorAll("[data-copy-compact]").forEach(b => b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText("/compact"); showToast("Copied /compact — paste in chat"); } catch {}
    }));
    pane.querySelector("#as-add-proj-toggle")?.addEventListener("click", () => pane.querySelector("#as-add-proj-box")?.classList.toggle("open"));
    pane.querySelector("#as-np-submit")?.addEventListener("click", async () => {
      const name = pane.querySelector("#as-np-name").value.trim();
      if (!name) return;
      await invoke("hub-add-project", { name, path: pane.querySelector("#as-np-path").value.trim(), summary: pane.querySelector("#as-np-sum").value.trim() });
      showToast("Project added");
      loadAndRenderRadar();
    });
    pane.querySelectorAll("[data-p-drop]").forEach(b => b.addEventListener("click", async () => { await invoke("hub-update-project", b.dataset.pDrop, { status: "dropped" }); loadAndRenderRadar(); }));
    pane.querySelectorAll("[data-p-active]").forEach(b => b.addEventListener("click", async () => { await invoke("hub-update-project", b.dataset.pActive, { status: "active" }); loadAndRenderRadar(); }));
    const fmtBytes = b => {
      const n = Number(b || 0);
      if (n < 1024) return `${n} B`;
      if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
      if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
      return `${(n / 1073741824).toFixed(2)} GB`;
    };
    pane.querySelectorAll("[data-p-del]").forEach(b => b.addEventListener("click", async () => {
      const proj = projects.find(p => p.id === b.dataset.pDel);
      const box = pane.querySelector("#as-del-proj-box");
      if (!proj || !box) return;
      box.classList.add("open");
      box.innerHTML = `<div class="as-sec-head" style="margin-bottom:0"><span class="as-sec-title">${esc(t("projDelTitle"))} · ${esc(proj.name)}</span></div><div class="as-note">${esc(t("projInspecting"))}</div>`;
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });

      const info = proj.path ? await invoke("inspect-project-folder", proj.path, proj.id) : { ok: true, hasPath: false, exists: false };
      let detailHtml = "";
      if (!info?.hasPath) {
        detailHtml = `<div class="as-note">${esc(t("projNoPath"))}</div>`;
      } else if (!info.exists) {
        detailHtml = `<div class="as-mono">${esc(info.resolvedPath || proj.path)}</div><div class="as-note">${esc(t("projMissingDir"))}</div>`;
      } else {
        const sizeLabel = `${fmtBytes(info.sizeBytes)}${info.sizeCapped ? "+" : ""}`;
        const countLabel = zh
          ? `${info.fileCount}${info.sizeCapped ? "+" : ""} 個檔案 · ${info.dirCount} 個子資料夾`
          : `${info.fileCount}${info.sizeCapped ? "+" : ""} files · ${info.dirCount} folders`;
        const modLabel = info.lastModified ? info.lastModified.replace("T", " ").slice(0, 16) : "";
        const entriesHtml = (info.topEntries || []).length
          ? `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="as-note">${esc(t("projContentsLabel"))}:</span>${info.topEntries.map(e => `<span class="as-tag">${esc(e.isDir ? e.name + "/" : e.name)}</span>`).join("")}</div>`
          : "";
        detailHtml = `
          <div class="as-mono" style="word-break:break-all">${esc(info.resolvedPath)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <span class="as-tag">${esc(sizeLabel)}</span>
            <span class="as-tag">${esc(countLabel)}</span>
            ${modLabel ? `<span class="as-tag">${esc(modLabel)}</span>` : ""}
            ${info.hasGit ? `<span class="as-tag warn">${esc(t("projGitWarn"))}</span>` : ""}
          </div>
          ${proj.summary ? `<div class="as-row-sub" style="margin-top:0">${esc(proj.summary)}</div>` : ""}
          ${entriesHtml}
          ${!info.safeToTrash && info.unsafeReason ? `<div class="as-banner" style="margin-bottom:0">${esc(info.unsafeReason)}</div>` : ""}
        `;
      }

      box.innerHTML = `
        <div class="as-sec-head" style="margin-bottom:0">
          <span class="as-sec-title">${esc(t("projDelTitle"))} · ${esc(proj.name)}</span>
          <button id="as-dp-close" class="as-btn sm ghost">${esc(t("collapseBtn"))}</button>
        </div>
        ${detailHtml}
        <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
          ${info?.exists ? `<button id="as-dp-open" class="as-btn sm">${esc(t("openDirBtn"))}</button>` : ""}
          <button id="as-dp-list" class="as-btn sm">${esc(t("projRemoveOnly"))}</button>
          ${info?.exists && info?.safeToTrash ? `<button id="as-dp-trash" class="as-btn sm danger">${esc(t("projRemoveTrash"))}</button>` : ""}
        </div>
      `;
      box.querySelector("#as-dp-close")?.addEventListener("click", () => box.classList.remove("open"));
      box.querySelector("#as-dp-open")?.addEventListener("click", () => invoke("open-path", info.resolvedPath));
      box.querySelector("#as-dp-list")?.addEventListener("click", async () => {
        const r = await invoke("hub-delete-project", proj.id, { trashFolder: false });
        showToast(r?.ok ? t("toastProjDeleted") : (r?.error || t("toastActionFailed")));
        if (r?.ok) loadAndRenderRadar();
      });
      const trashBtn = box.querySelector("#as-dp-trash");
      if (trashBtn) {
        trashBtn.addEventListener("click", async () => {
          if (!trashBtn.classList.contains("arm")) {
            trashBtn.classList.add("arm");
            trashBtn.textContent = t("projTrashConfirm");
            setTimeout(() => { if (trashBtn.isConnected && trashBtn.classList.contains("arm")) { trashBtn.classList.remove("arm"); trashBtn.textContent = t("projRemoveTrash"); } }, 3500);
            return;
          }
          trashBtn.disabled = true;
          const r = await invoke("hub-delete-project", proj.id, { trashFolder: true });
          showToast(r?.ok ? (zh ? "已移出清單並將資料夾送至資源回收筒" : "Removed project and moved folder to Recycle Bin") : (r?.error || t("toastActionFailed")));
          if (r?.ok) loadAndRenderRadar();
          else trashBtn.disabled = false;
        });
      }
    }));
    pane.querySelectorAll("#as-task-seg .as-seg-btn").forEach(b => b.addEventListener("click", () => { taskFilter = b.dataset.tf; loadAndRenderRadar(); }));
    pane.querySelector("#as-new-task-toggle")?.addEventListener("click", () => pane.querySelector("#as-new-task-box")?.classList.toggle("open"));
    pane.querySelector("#as-nt-submit")?.addEventListener("click", async () => {
      const title = pane.querySelector("#as-nt-title").value.trim();
      if (!title) return;
      await invoke("hub-add-task", { title, priority: pane.querySelector("#as-nt-prio").value, status: "queued" });
      loadAndRenderRadar();
    });
    pane.querySelectorAll("[data-t-done]").forEach(b => b.addEventListener("click", async () => { await invoke("hub-update-task", b.dataset.tDone, { status: "done" }); loadAndRenderRadar(); }));
    pane.querySelectorAll("[data-t-drop]").forEach(b => b.addEventListener("click", async () => { await invoke("hub-update-task", b.dataset.tDrop, { status: "dropped" }); loadAndRenderRadar(); }));
    pane.querySelectorAll("[data-t-reopen]").forEach(b => b.addEventListener("click", async () => { await invoke("hub-update-task", b.dataset.tReopen, { status: "queued" }); loadAndRenderRadar(); }));
    bind2Click("[data-t-del]", async b => { await invoke("hub-delete-task", b.dataset.tDel); loadAndRenderRadar(); });
    requestAnimationFrame(syncHeaderGutter);
  }

  // ---- TAB 3: Multi-Agent & Global Skill Hub (Official Skills + AionHub + GitHub URL + Multi-Target Sync) ----
  async function ensureScopesLoaded() {
    if (!extScopes.length) {
      const r = await invoke("skill-scopes").catch(() => null);
      if (r?.ok && Array.isArray(r.scopes)) extScopes = r.scopes;
    }
    return extScopes;
  }

  function openSkillTargetDrawer(pane, { title, confirmText, preselectIds = ["aionui-user"], excludeScopeId = "", onConfirm }) {
    const box = pane.querySelector("#as-target-box");
    if (!box) return;
    const writable = extScopes.filter(s => !s.readonly && s.id !== excludeScopeId);
    const ordered = [...writable.filter(s => s.detected), ...writable.filter(s => !s.detected)];
    box.classList.add("open");
    box.innerHTML = `
      <div class="as-sec-head" style="margin-bottom:0">
        <span class="as-sec-title">${esc(title)}</span>
      </div>
      <div class="as-chk-grid">
        ${ordered.map(s => `
          <label class="as-chk-item">
            <input type="checkbox" class="as-tgt-chk" value="${esc(s.id)}" ${preselectIds.includes(s.id) ? "checked" : ""}>
            <span class="as-chk-meta">
              <span style="font-weight:600">${esc(s.label)}${s.exists ? "" : " (auto-create)"}</span>
              <span class="as-chk-path" title="${esc(s.dir)}">${esc(s.dir)}</span>
            </span>
          </label>
        `).join("")}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="as-tgt-cancel" class="as-btn sm ghost">${esc(t("collapseBtn"))}</button>
        <button id="as-tgt-go" class="as-btn sm dark">${esc(confirmText)}</button>
      </div>
    `;
    const closeBox = () => box.classList.remove("open");
    box.querySelector("#as-tgt-close")?.addEventListener("click", closeBox);
    box.querySelector("#as-tgt-cancel")?.addEventListener("click", closeBox);
    box.querySelector("#as-tgt-go")?.addEventListener("click", async e => {
      const ids = Array.from(box.querySelectorAll(".as-tgt-chk:checked")).map(x => x.value);
      if (!ids.length) { showToast("Select at least one target scope"); return; }
      const btn = e.currentTarget;
      btn.disabled = true;
      await onConfirm(ids);
      btn.disabled = false;
      closeBox();
    });
  }

  async function loadAndRenderExt(force = false) {
    const pane = hostPage?.querySelector("#as-pane-ext");
    if (!pane) return;
    const langChanged = extLastLang !== currentLang;
    if (!pane.querySelector("#as-ext-body") || langChanged) {
      extLastLang = currentLang;
      pane.innerHTML = `
        <div class="as-ext-top">
          <div class="as-seg" id="as-ext-mode">
            <button class="as-seg-btn active" data-em="online">${esc(t("extOnline"))}</button>
            <button class="as-seg-btn" data-em="installed">${esc(t("extInstalled"))}</button>
          </div>
          <div class="as-ext-top-r">
            <button id="as-ext-sync-cat" class="as-btn">${esc(t("refreshCatalogBtn"))}</button>
            <button id="as-ext-chk-upd" class="as-btn" style="display:none">${esc(t("checkSkillUpdBtn"))}</button>
            <button id="as-ext-upd-all" class="as-btn dark" style="display:none">${esc(t("updateAllSkillsBtn"))}</button>
            <button id="as-ext-url-toggle" class="as-btn">${esc(t("extUrlImportBtn"))}</button>
            <label style="display:inline-flex;align-items:center;gap:8px;height:32px;font-size:12.5px;color:var(--color-text-2,#5c6470);cursor:pointer;white-space:nowrap"><span>${esc(t("extTranslateLabel"))}</span><button id="as-tr-sw" class="as-sw ${suiteCfg.autoTranslate ? "on" : ""}" type="button"></button></label>
          </div>
        </div>
        <div class="as-ext-bar">
          <div class="as-search">${SVG.search}<input id="as-ext-q" class="as-input" placeholder="${esc(t("extSearchPh"))}"></div>
          <select id="as-ext-src" class="as-select">
            <option value="all">${esc(t("extSourceAll"))}</option>
            <option value="official-skills">${esc(t("extSourceOfficial"))}</option>
            <option value="community-packs">${esc(t("extSourcePacks"))}</option>
            <option value="aionhub">${esc(t("extSourceHub"))}</option>
            <option value="github">${esc(t("extSourceGh"))}</option>
          </select>
        </div>
        <div id="as-url-box" class="as-drawer" style="margin-top:0;margin-bottom:12px">
          <div class="as-form-row">
            <input id="as-url-in" class="as-input" placeholder="${esc(t("extUrlPh"))}">
            <button id="as-url-scan" class="as-btn sm dark" style="flex:0 0 auto">${esc(t("extScanBtn"))}</button>
          </div>
          <div id="as-url-status" class="as-note"></div>
        </div>
        <div id="as-custom-dir-box" class="as-drawer" style="margin-top:0;margin-bottom:12px">
          <div class="as-form-row">
            <input id="as-cdir-path" class="as-input" placeholder="${esc(t("extCustomDirPh"))}">
            <input id="as-cdir-label" class="as-input" style="flex:0 0 160px" placeholder="${esc(t("extCustomLabelPh"))}">
            <button id="as-cdir-add" class="as-btn sm dark" style="flex:0 0 auto">${esc(t("extAddDirBtn"))}</button>
          </div>
          <div id="as-cdir-list" style="display:flex;gap:6px;flex-wrap:wrap"></div>
        </div>
        <div id="as-tr-limit-banner"></div>
        <div id="as-target-box" class="as-drawer" style="margin-top:0;margin-bottom:12px"></div>
        <div id="as-readme-box" class="as-drawer" style="margin-top:0;margin-bottom:12px"></div>
        <div id="as-scope-bar"></div>
        <div id="as-ext-body" class="as-list"></div>
        <div id="as-ext-pager"></div>
      `;
      pane.querySelectorAll("#as-ext-mode .as-seg-btn").forEach(b => b.addEventListener("click", () => {
        extMode = b.dataset.em;
        extPage = 1;
        pane.querySelectorAll("#as-ext-mode .as-seg-btn").forEach(x => x.classList.toggle("active", x === b));
        pane.querySelector("#as-target-box")?.classList.remove("open");
        loadAndRenderExt(false);
      }));
      pane.querySelector("#as-ext-q").addEventListener("keydown", e => { if (e.key === "Enter") { extPage = 1; loadAndRenderExt(true); } });
      pane.querySelector("#as-ext-src").addEventListener("change", e => { extSource = e.target.value; extPage = 1; loadAndRenderExt(true); });
      pane.querySelector("#as-ext-url-toggle").addEventListener("click", () => {
        pane.querySelector("#as-url-box")?.classList.toggle("open");
      });
      pane.querySelector("#as-ext-sync-cat").addEventListener("click", async e => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const r = await invoke("refresh-skill-catalog");
        btn.disabled = false;
        if (r?.ok) {
          showToast(currentLang.startsWith("zh") ? `目錄已更新（共 ${r.total} 個 Skill）` : `Catalog synced (${r.total} skills)`);
          loadAndRenderExt(true);
        } else {
          showToast(r?.error || t("toastActionFailed"));
        }
      });
      pane.querySelector("#as-ext-chk-upd").addEventListener("click", async e => {
        const btn = e.currentTarget;
        const orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = currentLang.startsWith("zh") ? "檢查中…" : "Checking...";
        const r = await invoke("check-skill-updates");
        btn.disabled = false;
        btn.textContent = orig;
        if (r?.ok) {
          extSkillUpdates = r.results || {};
          showToast(currentLang.startsWith("zh")
            ? `已檢查 ${r.checkedCount} 個 Skill，${r.updatableCount} 個可更新`
            : `Checked ${r.checkedCount} skills: ${r.updatableCount} update(s) available`);
          renderExtList(pane);
        } else {
          showToast(r?.error || t("toastActionFailed"));
        }
      });
      pane.querySelector("#as-ext-upd-all").addEventListener("click", async e => {
        const btn = e.currentTarget;
        const targets = extInstalledItems.filter(it => extSkillUpdates[it.id]?.status === "update-available");
        if (!targets.length) return;
        btn.disabled = true;
        let okCnt = 0;
        for (const it of targets) {
          const u = extSkillUpdates[it.id];
          const r = await invoke("update-skill", { skillDirPath: it.path, scopeId: it.scopeId, repoFullName: u.repoFullName, branch: u.branch, skillPath: u.skillPath });
          if (r?.ok) { okCnt++; extSkillUpdates[it.id] = { ...u, status: "up-to-date" }; }
        }
        btn.disabled = false;
        showToast(currentLang.startsWith("zh") ? `已更新 ${okCnt}/${targets.length} 個 Skill` : `Updated ${okCnt}/${targets.length} skills`);
        loadAndRenderExt(true);
      });
      pane.querySelector("#as-url-scan").addEventListener("click", async () => {
        const raw = pane.querySelector("#as-url-in").value.trim();
        const stEl = pane.querySelector("#as-url-status");
        if (!raw) return;
        stEl.textContent = t("extScanning");
        const r = await invoke("inspect-github-skills", raw);
        if (!r?.ok) { stEl.textContent = r?.error || "Scan failed"; return; }
        stEl.textContent = `Found ${r.items.length} SKILL.md in ${r.repoFullName} (${r.branch})`;
        extMode = "online";
        pane.querySelectorAll("#as-ext-mode .as-seg-btn").forEach(x => x.classList.toggle("active", x.dataset.em === "online"));
        extOnlineItems = r.items;
        renderExtList(pane);
      });
      pane.querySelector("#as-cdir-add").addEventListener("click", async () => {
        const pVal = pane.querySelector("#as-cdir-path").value.trim();
        const lVal = pane.querySelector("#as-cdir-label").value.trim();
        if (!pVal) return;
        const cur = Array.isArray(suiteCfg.customSkillDirs) ? [...suiteCfg.customSkillDirs] : [];
        cur.push(lVal ? { label: lVal, path: pVal } : pVal);
        const r = await invoke("config-save", { customSkillDirs: cur });
        if (r?.ok) {
          suiteCfg = r.config;
          pane.querySelector("#as-cdir-path").value = "";
          pane.querySelector("#as-cdir-label").value = "";
          showToast(t("toastUpdatedCfg"));
          loadAndRenderExt(true);
        }
      });
      pane.querySelector("#as-tr-sw").addEventListener("click", async e => {
        const next = !suiteCfg.autoTranslate;
        e.currentTarget.classList.toggle("on", next);
        const r = await invoke("config-save", { autoTranslate: next });
        if (r?.ok) suiteCfg = r.config;
        renderExtList(pane);
        if (next) void translateCurrentPage(pane);
      });
    }
    pane.querySelector("#as-ext-body").innerHTML = `<div class="as-empty">${esc(t("extSearching"))}</div>`;
    if (extMode === "installed") {
      const res = await invoke("ext-installed");
      extInstalledItems = res?.items || [];
      if (Array.isArray(res?.scopes)) extScopes = res.scopes;
      renderExtList(pane);
      if (suiteCfg.autoTranslate && extInstalledItems.length) void translateCurrentPage(pane);
      return;
    }
    await ensureScopesLoaded();
    if (force || !extOnlineItems.length || langChanged) {
      if (langChanged) {
        extOnlineItems.forEach(it => { delete it.descriptionTr; });
        extInstalledItems.forEach(it => { delete it.descriptionTr; });
      }
      extLastLang = currentLang;
      if (force || !extOnlineItems.length) {
        const res = await invoke("ext-online", { query: pane.querySelector("#as-ext-q")?.value || "", category: extCat, source: extSource });
        extOnlineItems = res?.items || [];
        extGhRateLimited = Boolean(res?.githubRateLimited);
        extPage = 1;
      }
    }
    renderExtList(pane);
    if (suiteCfg.autoTranslate && extOnlineItems.length) void translateCurrentPage(pane);
  }

  async function translateCurrentPage(pane) {
    if (!suiteCfg.autoTranslate) return;
    let slice = [];
    if (extMode === "installed") {
      const qLow = (pane.querySelector("#as-ext-q")?.value || "").trim().toLowerCase();
      const filtered = extInstalledItems.filter(it => {
        if (extScopeFilter !== "all" && it.scopeId !== extScopeFilter) return false;
        if (qLow && !`${it.name} ${it.slug} ${it.source} ${it.description}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / EXT_PAGE_SIZE));
      const safePage = Math.min(Math.max(1, extPage), totalPages);
      slice = filtered.slice((safePage - 1) * EXT_PAGE_SIZE, safePage * EXT_PAGE_SIZE);
    } else {
      const visible = extFuncFilter === "all"
        ? extOnlineItems
        : extOnlineItems.filter(x => (x.funcCat || "dev") === extFuncFilter);
      const totalPages = Math.max(1, Math.ceil(visible.length / EXT_PAGE_SIZE));
      const safePage = Math.min(Math.max(1, extPage), totalPages);
      slice = visible.slice((safePage - 1) * EXT_PAGE_SIZE, safePage * EXT_PAGE_SIZE);
    }
    const need = slice.filter(it => it.description && !it.descriptionTr && !it.isCatalogTemplate);
    if (!need.length) return;
    const tr = await invoke("translate", need.map(i => i.description), currentLang);
    extRateLimited = Boolean(tr?.rateLimited);
    if (tr?.ok) {
      need.forEach((it, idx) => { it.descriptionTr = tr.translations[idx] && tr.translations[idx] !== it.description ? tr.translations[idx] : ""; });
      renderExtList(pane);
    }
  }

  function renderPagerBar(pane, totalCount, page, onPageChange) {
    const pager = pane.querySelector("#as-ext-pager");
    if (!pager) return;
    const totalPages = Math.max(1, Math.ceil(totalCount / EXT_PAGE_SIZE));
    if (totalCount <= EXT_PAGE_SIZE) { pager.innerHTML = ""; return; }
    const start = (page - 1) * EXT_PAGE_SIZE + 1;
    const end = Math.min(totalCount, page * EXT_PAGE_SIZE);
    const nums = [];
    const add = n => { if (n >= 1 && n <= totalPages && !nums.includes(n)) nums.push(n); };
    add(1); add(page - 1); add(page); add(page + 1); add(totalPages);
    nums.sort((a, b) => a - b);
    let btnHtml = `<button class="as-btn sm" data-pg="${page - 1}" ${page <= 1 ? "disabled" : ""}>${esc(t("pagePrev"))}</button>`;
    let prevN = 0;
    for (const n of nums) {
      if (prevN && n - prevN > 1) btnHtml += `<span class="as-note" style="padding:0 2px">…</span>`;
      btnHtml += `<button class="as-btn sm ${n === page ? "dark" : ""}" data-pg="${n}">${n}</button>`;
      prevN = n;
    }
    btnHtml += `<button class="as-btn sm" data-pg="${page + 1}" ${page >= totalPages ? "disabled" : ""}>${esc(t("pageNext"))}</button>`;
    pager.innerHTML = `
      <div class="as-pager">
        <span class="as-pager-info">${start}–${end} / ${totalCount} · ${page} / ${totalPages}</span>
        <div class="as-pager-btns">${btnHtml}</div>
      </div>
    `;
    pager.querySelectorAll("[data-pg]").forEach(b => b.addEventListener("click", () => {
      const next = Number(b.dataset.pg);
      if (next >= 1 && next <= totalPages && next !== page) onPageChange(next);
    }));
  }

  function renderExtList(pane) {
    const banner = pane.querySelector("#as-tr-limit-banner");
    if (banner) {
      const msgs = [];
      if (extGhRateLimited) msgs.push("GitHub unauthenticated API rate limit reached (60 req/hr). Wait a few minutes or click Refresh later.");
      if (extRateLimited) msgs.push(t("transRateLimitedMsg"));
      banner.innerHTML = msgs.map(m => `<div class="as-banner">${esc(m)}</div>`).join("");
    }
    const scopeBar = pane.querySelector("#as-scope-bar");
    const srcSel = pane.querySelector("#as-ext-src");
    const syncCatBtn = pane.querySelector("#as-ext-sync-cat");
    const chkUpdBtn = pane.querySelector("#as-ext-chk-upd");
    const updAllBtn = pane.querySelector("#as-ext-upd-all");
    const urlBtn = pane.querySelector("#as-ext-url-toggle");
    const updCount = extInstalledItems.filter(it => extSkillUpdates[it.id]?.status === "update-available").length;
    if (srcSel) srcSel.style.display = extMode === "installed" ? "none" : "";
    if (syncCatBtn) syncCatBtn.style.display = extMode === "installed" ? "none" : "";
    if (urlBtn) urlBtn.style.display = extMode === "installed" ? "none" : "";
    if (chkUpdBtn) chkUpdBtn.style.display = extMode === "installed" ? "" : "none";
    if (updAllBtn) {
      updAllBtn.style.display = extMode === "installed" && updCount > 0 ? "" : "none";
      updAllBtn.textContent = `${t("updateAllSkillsBtn")} (${updCount})`;
    }
    const body = pane.querySelector("#as-ext-body");
    if (!body) return;
    if (extMode === "installed") {
      const qLow = (pane.querySelector("#as-ext-q")?.value || "").trim().toLowerCase();
      const visibleScopes = extScopes.filter(s => s.count > 0 || s.exists || s.isCustom);
      if (scopeBar) {
        scopeBar.innerHTML = `
          <div class="as-pill-row">
            <button class="as-pill ${extScopeFilter === "all" ? "active" : ""}" data-sf="all">${esc(t("extScopeAll"))} (${extInstalledItems.length})</button>
            ${visibleScopes.map(s => `<button class="as-pill ${extScopeFilter === s.id ? "active" : ""}" data-sf="${esc(s.id)}">${esc(s.label)} (${s.count || 0})</button>`).join("")}
            <button id="as-cdir-toggle" class="as-pill" style="margin-inline-start:auto">${esc(t("extCustomDirBtn"))}</button>
          </div>
        `;
        scopeBar.querySelectorAll("[data-sf]").forEach(b => b.addEventListener("click", () => {
          extScopeFilter = b.dataset.sf;
          extPage = 1;
          renderExtList(pane);
          if (suiteCfg.autoTranslate) void translateCurrentPage(pane);
        }));
        scopeBar.querySelector("#as-cdir-toggle")?.addEventListener("click", () => {
          const box = pane.querySelector("#as-custom-dir-box");
          box?.classList.toggle("open");
          const cList = box?.querySelector("#as-cdir-list");
          if (cList) {
            const dirs = Array.isArray(suiteCfg.customSkillDirs) ? suiteCfg.customSkillDirs : [];
            cList.innerHTML = dirs.map((d, idx) => {
              const txt = typeof d === "string" ? d : `${d.label ? d.label + ": " : ""}${d.path}`;
              return `<span class="as-tag">${esc(txt)} <button type="button" data-rm-cdir="${idx}" style="border:0;background:transparent;cursor:pointer;color:inherit;padding:0 2px">×</button></span>`;
            }).join("");
            cList.querySelectorAll("[data-rm-cdir]").forEach(rmBtn => rmBtn.addEventListener("click", async () => {
              const next = (suiteCfg.customSkillDirs || []).filter((_, i) => i !== Number(rmBtn.dataset.rmCdir));
              const r = await invoke("config-save", { customSkillDirs: next });
              if (r?.ok) { suiteCfg = r.config; loadAndRenderExt(true); }
            }));
          }
        });
      }
      const filtered = extInstalledItems.filter(it => {
        if (extScopeFilter !== "all" && it.scopeId !== extScopeFilter) return false;
        if (qLow && !`${it.name} ${it.slug} ${it.source} ${it.description}`.toLowerCase().includes(qLow)) return false;
        return true;
      });
      const totalInstPages = Math.max(1, Math.ceil(filtered.length / EXT_PAGE_SIZE));
      if (extPage > totalInstPages) extPage = totalInstPages;
      const instSlice = filtered.slice((extPage - 1) * EXT_PAGE_SIZE, extPage * EXT_PAGE_SIZE);
      body.innerHTML = !instSlice.length ? `<div class="as-empty">${esc(t("extNoInstalled"))}</div>` : instSlice.map(it => {
        const hasDiff = it.descriptionTr && it.descriptionTr !== it.description;
        const desc = (suiteCfg.autoTranslate && !extShowOrig.has(it.id) && hasDiff ? it.descriptionTr : it.description) || t("noDesc");
        const upd = !it.readonly ? extSkillUpdates[it.id] || null : null;
        const updTag = upd?.status === "update-available"
          ? ` <span class="as-tag warn">${esc(t("updateAvailTag"))}</span>`
          : upd?.status === "up-to-date"
          ? ` <span class="as-tag live">${esc(t("upToDateTag"))}</span>`
          : "";
        return `
        <div class="as-row">
          <div class="as-row-main">
            <div class="as-row-title"><span class="as-row-title-txt">${esc(it.name)}</span> <span class="as-tag ${it.scopeGroup === "global" ? "live" : ""}">${esc(it.source)}</span>${updTag}</div>
            <div class="as-row-sub">${esc(desc)}</div>
            <div class="as-row-en">${esc(it.path)}</div>
          </div>
          <div class="as-row-act">
            ${upd?.status === "update-available"
              ? `<button class="as-btn sm dark slot-w" data-upd-skill="${esc(it.id)}">${esc(t("updateSkillBtn"))}</button>`
              : it.skillFile
              ? `<button class="as-btn sm slot-w" data-sync-skill="${esc(it.skillFile)}" data-sync-scope="${esc(it.scopeId || "")}" data-sync-name="${esc(it.name)}">${esc(t("extSyncBtn"))}</button>`
              : ""}
            <button class="as-btn sm" data-open-path="${esc(it.path)}">${esc(t("openDirBtn"))}</button>
            ${!it.readonly && it.scopeId && it.scopeId !== "aionhub" ? `<button class="as-btn sm danger" data-rm-skill="${esc(it.path)}" data-rm-scope="${esc(it.scopeId)}">${esc(t("deleteBtn"))}</button>` : ""}
          </div>
        </div>
      `;
      }).join("");
      body.querySelectorAll("[data-upd-skill]").forEach(b => b.addEventListener("click", async () => {
        const it = extInstalledItems.find(x => x.id === b.dataset.updSkill);
        const u = it ? extSkillUpdates[it.id] : null;
        if (!it || !u) return;
        b.disabled = true;
        const r = await invoke("update-skill", { skillDirPath: it.path, scopeId: it.scopeId, repoFullName: u.repoFullName, branch: u.branch, skillPath: u.skillPath });
        b.disabled = false;
        if (r?.ok) {
          extSkillUpdates[it.id] = { ...u, status: "up-to-date" };
          showToast(currentLang.startsWith("zh") ? `已更新 ${it.name}` : `Updated ${it.name}`);
          loadAndRenderExt(true);
        } else {
          showToast(r?.error || t("toastActionFailed"));
        }
      }));
      body.querySelectorAll("[data-open-path]").forEach(b => b.addEventListener("click", () => invoke("open-path", b.dataset.openPath)));
      body.querySelectorAll("[data-sync-skill]").forEach(b => b.addEventListener("click", () => {
        openSkillTargetDrawer(pane, {
          title: `${t("extSyncTitle")} · ${b.dataset.syncName}`,
          confirmText: t("extSyncConfirm"),
          preselectIds: b.dataset.syncScope === "aionui-user" ? ["global-agents"] : ["aionui-user"],
          excludeScopeId: b.dataset.syncScope,
          onConfirm: async ids => {
            const r = await invoke("sync-skill", b.dataset.syncSkill, ids);
            showToast(r?.ok ? `Synced "${r.skillName}" to ${r.synced.map(x => x.label).join(", ")}` : (r?.error || "Sync failed"));
            if (r?.ok) loadAndRenderExt(true);
          },
        });
      }));
      body.querySelectorAll("[data-rm-skill]").forEach(b => b.addEventListener("click", async () => {
        if (!b.classList.contains("arm")) {
          b.classList.add("arm");
          b.textContent = t("confirmDeleteBtn");
          setTimeout(() => { if (b.isConnected) { b.classList.remove("arm"); b.textContent = t("deleteBtn"); } }, 3500);
          return;
        }
        const r = await invoke("remove-skill", b.dataset.rmSkill, b.dataset.rmScope);
        showToast(r?.ok ? (r.viaTrash ? "Moved skill to Recycle Bin" : "Skill removed") : (r?.error || "Remove failed"));
        if (r?.ok) loadAndRenderExt(true);
      }));
      renderPagerBar(pane, filtered.length, extPage, nextPg => {
        extPage = nextPg;
        renderExtList(pane);
        hostPage?.querySelector(".as-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
        if (suiteCfg.autoTranslate) void translateCurrentPage(pane);
      });
      requestAnimationFrame(syncHeaderGutter);
      return;
    }
    pane.querySelector("#as-custom-dir-box")?.classList.remove("open");
    const FUNC_CATS = [
      ["all", t("catAll")],
      ["dev", t("funcDev")],
      ["design", t("funcDesign")],
      ["cloud", t("funcCloud")],
      ["automation", t("funcAuto")],
      ["docs", t("funcDocs")],
    ];
    if (scopeBar) {
      scopeBar.innerHTML = `
        <div class="as-pill-row">
          ${FUNC_CATS.map(([cid, label]) => {
            const cnt = cid === "all" ? extOnlineItems.length : extOnlineItems.filter(x => (x.funcCat || "dev") === cid).length;
            return `<button class="as-pill ${extFuncFilter === cid ? "active" : ""}" data-fc="${cid}">${esc(label)} (${cnt})</button>`;
          }).join("")}
        </div>
      `;
      scopeBar.querySelectorAll("[data-fc]").forEach(b => b.addEventListener("click", () => {
        extFuncFilter = b.dataset.fc;
        extPage = 1;
        renderExtList(pane);
        if (suiteCfg.autoTranslate) void translateCurrentPage(pane);
      }));
    }
    const visibleOnline = extFuncFilter === "all"
      ? extOnlineItems
      : extOnlineItems.filter(x => (x.funcCat || "dev") === extFuncFilter);
    const totalOnPages = Math.max(1, Math.ceil(visibleOnline.length / EXT_PAGE_SIZE));
    if (extPage > totalOnPages) extPage = totalOnPages;
    const onlineSlice = visibleOnline.slice((extPage - 1) * EXT_PAGE_SIZE, extPage * EXT_PAGE_SIZE);
    const funcLabelMap = { dev: t("funcDev"), design: t("funcDesign"), cloud: t("funcCloud"), automation: t("funcAuto"), docs: t("funcDocs") };
    body.innerHTML = !onlineSlice.length ? `<div class="as-empty">${esc(t("extNoResults"))}</div>` : onlineSlice.map(it => {
      const idx = extOnlineItems.indexOf(it);
      const nativeCatDesc = it.isCatalogTemplate
        ? t("catalogSkillDesc").replace("{source}", it.source || "").replace("{slug}", it.skillName || it.name || "")
        : "";
      const effectiveTr = nativeCatDesc || it.descriptionTr || "";
      const hasDiff = effectiveTr && effectiveTr !== it.description;
      const desc = (suiteCfg.autoTranslate && !extShowOrig.has(it.id) && hasDiff ? effectiveTr : it.description) || t("noDesc");
      const fLabel = funcLabelMap[it.funcCat || "dev"] || "";
      return `<div class="as-row">
        <div class="as-row-main">
          <div class="as-row-title"><span class="as-row-title-txt">${esc(it.name)}</span> <span class="as-tag">${esc(it.source)}</span>${fLabel ? ` <span class="as-tag">${esc(fLabel)}</span>` : ""}${it.verified ? ` <span class="as-tag live">${esc(t("verifiedTag"))}</span>` : ""}</div>
          <div class="as-row-sub">${esc(desc)}</div>
          <div class="as-row-en">${esc(it.slug)}${it.stars != null ? ` · ${it.stars.toLocaleString()} stars` : ""}</div>
        </div>
        <div class="as-row-act">
          ${hasDiff ? `<button class="as-btn sm ghost" data-toggle-orig="${esc(it.id)}">${extShowOrig.has(it.id) ? esc(t("showTransBtn")) : esc(t("showOrigBtn"))}</button>` : ""}
          ${it.repoFullName ? `<button class="as-btn sm" data-readme-idx="${idx}">${esc(t("viewReadmeBtn"))}</button><button class="as-btn sm dark" data-imp-idx="${idx}">${esc(t("extInstallSkillBtn"))}</button>` : ""}
          <button class="as-btn sm" data-ext-url="${esc(it.url)}">${esc(t("openPageBtn"))}</button>
        </div>
      </div>`;
    }).join("");
    body.querySelectorAll("[data-toggle-orig]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.toggleOrig; extShowOrig.has(id) ? extShowOrig.delete(id) : extShowOrig.add(id); renderExtList(pane); }));
    body.querySelectorAll("[data-ext-url]").forEach(b => b.addEventListener("click", () => invoke("open-external", b.dataset.extUrl)));
    body.querySelectorAll("[data-imp-idx]").forEach(b => b.addEventListener("click", async () => {
      const item = extOnlineItems[Number(b.dataset.impIdx)];
      if (!item) return;
      await ensureScopesLoaded();
      openSkillTargetDrawer(pane, {
        title: `${t("extTargetTitle")} · ${item.name}`,
        confirmText: t("extInstallConfirm"),
        preselectIds: ["aionui-user"],
        onConfirm: async ids => {
          const r = await invoke("import-skill", {
            repoFullName: item.repoFullName,
            branch: item.branch,
            skillPath: item.skillPath || "",
            skillName: item.skillName || item.name,
            targetScopes: ids,
          });
          showToast(r?.ok ? `Installed "${r.skillName}" -> ${r.installed.map(x => x.label).join(", ")}` : (r?.error || "Import failed"));
        },
      });
    }));
    body.querySelectorAll("[data-readme-idx]").forEach(b => b.addEventListener("click", async () => {
      const item = extOnlineItems[Number(b.dataset.readmeIdx)];
      if (!item) return;
      const box = pane.querySelector("#as-readme-box");
      box.classList.add("open");
      box.innerHTML = `<div class="as-note">${esc(t("loadingReadme"))}</div>`;
      const r = await invoke("readme", item.repoFullName, suiteCfg.autoTranslate, currentLang, { branch: item.branch, skillPath: item.skillPath });
      box.innerHTML = r?.ok
        ? `<div class="as-sec-head" style="margin-bottom:4px"><span class="as-sec-title">${esc(item.slug)} · ${esc(r.file || t("readmePreview"))}</span><button id="as-rm-close" class="as-btn sm ghost">${esc(t("collapseBtn"))}</button></div><div style="font-size:12.5px;line-height:1.65;max-height:240px;overflow-y:auto;white-space:pre-wrap">${esc(r.translated)}</div>`
        : `<div class="as-note">${esc(t("readFail"))}: ${esc(r?.error || "")}</div>`;
      box.querySelector("#as-rm-close")?.addEventListener("click", () => box.classList.remove("open"));
    }));
    renderPagerBar(pane, visibleOnline.length, extPage, nextPg => {
      extPage = nextPg;
      renderExtList(pane);
      hostPage?.querySelector(".as-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
      if (suiteCfg.autoTranslate) void translateCurrentPage(pane);
    });
    requestAnimationFrame(syncHeaderGutter);
  }

  // ---- TAB 4: Unified Plugin Settings + All-Provider Update Center + Safe Delete Cards ----
  async function loadAndRenderPluginsAndUpdates(forceUpdates = false) {
    const pane = hostPage?.querySelector("#as-pane-plugins");
    if (!pane) return;
    const [loaderRes, delRes] = await Promise.all([
      host?.listPlugins ? host.listPlugins().catch(() => null) : Promise.resolve(null),
      ipc.invoke("aion-safe-delete:list").catch(() => null),
    ]);
    if (forceUpdates || !updatesCache) updatesCache = await invoke("check-updates").catch(() => null);

    const plugins = loaderRes?.plugins || [];
    const updates = updatesCache?.items || [];
    const delItems = [...(delRes?.ledger || []), ...(delRes?.backups || [])].slice(0, 15);
    const isZh = currentLang.startsWith("zh");
    const fmtPlugStatus = st => st === "loaded" ? t("modActiveTag") : st === "disabled" ? (isZh ? "已停用" : "Disabled") : st === "error" ? (isZh ? "錯誤" : "Error") : st;
    const fmtSdMode = m => m === "trash" ? t("safeModeTrash") : m === "quarantine" ? t("safeModeQuarantine") : m;
    const fmtSdAction = a => a === "trashed_os" ? t("sdActionTrashed") : a === "clean_verified" ? t("sdActionVerified") : a === "quarantined" ? t("sdActionQuarantined") : a === "restored" ? t("sdActionRestored") : (a || "");

    pane.innerHTML = `
      <div class="as-sec-head">
        <span class="as-sec-title">${esc(t("installedPluginsTitle"))} (${plugins.length})</span>
        <div style="display:flex;gap:8px">
          ${host?.openPluginsDir ? `<button id="as-open-pdir" class="as-btn sm">${esc(t("openDirBtn"))}</button>` : ""}
        </div>
      </div>
      <div class="as-list">
        ${!plugins.length ? `<div class="as-empty">Plugin Loader active. Drop community plugin folders into aionui-plugins/ to hot-load.</div>` : plugins.map(p => `
          <div class="as-row">
            <div class="as-row-main">
              <div class="as-row-title">${esc(p.name)} <span class="as-tag">v${esc(p.version)}</span> <span class="as-tag ${p.status === "loaded" ? "live" : p.status === "error" ? "err" : ""}">${esc(fmtPlugStatus(p.status))}</span></div>
              <div class="as-row-sub">${esc(p.error ? `Error: ${p.error}` : p.description)}</div>
              ${(p.settings || []).length ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin-top:8px">${(p.settings || []).map(s => {
                const curVal = p.values?.[s.key] !== undefined ? p.values[s.key] : s.default;
                if (s.type === "boolean") {
                  return `<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
                    <input type="checkbox" data-plg-id="${esc(p.id)}" data-plg-key="${esc(s.key)}" data-plg-type="boolean" ${curVal !== false ? "checked" : ""}>${esc(s.label)}
                  </label>`;
                }
                if (s.type === "select" && Array.isArray(s.options)) {
                  return `<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px">
                    <span>${esc(s.label)}</span>
                    <select class="as-select" style="height:26px;padding:0 8px;font-size:12px" data-plg-id="${esc(p.id)}" data-plg-key="${esc(s.key)}" data-plg-type="select">
                      ${s.options.map(opt => `<option value="${esc(opt)}" ${String(curVal) === String(opt) ? "selected" : ""}>${esc(opt)}</option>`).join("")}
                    </select>
                  </label>`;
                }
                if (s.type === "number") {
                  return `<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px">
                    <span>${esc(s.label)}</span>
                    <input class="as-input" type="number" min="0" max="365" style="width:72px;height:26px;padding:0 8px;font-size:12px" data-plg-id="${esc(p.id)}" data-plg-key="${esc(s.key)}" data-plg-type="number" value="${esc(curVal ?? 0)}">
                  </label>`;
                }
                return "";
              }).join("")}</div>` : ""}
            </div>
            <div class="as-row-act"><button class="as-sw ${p.enabled ? "on" : ""}" data-plg-toggle="${esc(p.id)}"></button></div>
          </div>
        `).join("")}
      </div>

      <div class="as-sec-head" style="margin-top:24px">
        <span class="as-sec-title">${esc(t("updateCenterTitle"))} (${updatesCache?.totalKnownAgents || 0} ${esc(t("agentsIndexedSuffix"))})</span>
        <button id="as-chk-upd" class="as-btn sm">${esc(t("refresh"))}</button>
      </div>
      <div id="as-upd-log" class="as-drawer" style="margin-top:0;margin-bottom:10px"></div>
      <div class="as-list">
        ${updates.map(u => `
          <div class="as-row">
            <div class="as-row-main">
              <div class="as-row-title">${esc(u.name)} <span class="as-mono">${esc(u.current)}</span>${u.latest ? ` → <span class="as-mono">${esc(u.latest)}</span>` : ""} ${u.hasUpdate ? `<span class="as-tag warn">${esc(t("updateAvailTag"))}</span>` : `<span class="as-tag live">${esc(t("upToDateTag"))}</span>`}</div>
              <div class="as-row-en">${esc(u.updateHint || "")}${u.slashCommandsCount ? ` · ${u.slashCommandsCount} ${isZh ? "個原生 /指令" : "native /commands"}` : ""}</div>
            </div>
            <div class="as-row-act">
              ${u.canAutoUpdate ? `<button class="as-btn sm ${u.hasUpdate ? "dark" : ""}" data-run-upd="${esc(u.id)}" data-upd-name="${esc(u.name)}">${isZh ? "一鍵更新" : esc(t("updateSkillBtn"))}</button>` : ""}
              ${u.updateHint && /^(npm |agy |winget )/.test(u.updateHint) ? `<button class="as-btn sm ghost" data-copy-cmd="${esc(u.updateHint)}">${isZh ? "複製指令" : "Copy Cmd"}</button>` : ""}
              ${u.url ? `<button class="as-btn sm" data-ext-url="${esc(u.url)}">${u.id === "aionui-app" && u.hasUpdate ? (isZh ? "下載更新" : "Download") : esc(t("openPageBtn"))}</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>

      ${delRes?.ok ? `
        <div class="as-sec-head" style="margin-top:24px">
          <span class="as-sec-title">${esc(t("safeDeleteTitle"))} (${esc(fmtSdMode(delRes.mode))})</span>
          <div style="display:flex;gap:8px">
            ${delItems.length ? `<button id="as-sd-clear" class="as-btn sm">${esc(t("clearRecordsBtn"))}</button>` : ""}
            <button id="as-open-stage" class="as-btn sm">${esc(t("openDirBtn"))}</button>
          </div>
        </div>
        <div class="as-list">
          ${!delItems.length ? `<div class="as-empty">${esc(isZh ? "目前沒有隔離檔或清理歷史紀錄。" : "No quarantined files or cleanup records.")}</div>` : delItems.map(it => `
            <div class="as-row">
              <div class="as-row-main">
                <div class="as-row-title" style="flex-wrap:wrap">${esc(it.convName || it.convId)} <span class="as-tag">${esc(it.agent)}</span> <span class="as-tag ${it.action === "restored" || it.action === "clean_verified" || it.action === "trashed_os" ? "live" : "warn"}">${esc(fmtSdAction(it.action))}</span></div>
                <div class="as-row-sub">${esc(it.reason)} · ${(Number(it.sizeBytes || 0) / 1024).toFixed(1)} KB</div>
                <div class="as-row-en">${esc(it.originalPath)}</div>
              </div>
              <div class="as-row-act">
                ${it.existsInStage ? `<button class="as-btn sm" data-sd-open="${esc(it.stagedPath)}">${esc(t("openDirBtn"))}</button>` : ""}
                ${it.restorable && it.existsInStage ? `<button class="as-btn sm" data-sd-restore="${esc(it.stagedPath)}" data-sd-orig="${esc(it.originalPath)}">${esc(t("restoreBtn"))}</button>` : ""}
                ${it.existsInStage ? `<button class="as-btn sm danger" data-sd-trash="${esc(it.stagedPath)}">${esc(t("deleteBtn"))}</button>` : ""}
              </div>
            </div>
          `).join("")}
        </div>
      ` : ""}
    `;

    pane.querySelector("#as-open-pdir")?.addEventListener("click", () => host.openPluginsDir());
    pane.querySelector("#as-chk-upd")?.addEventListener("click", () => loadAndRenderPluginsAndUpdates(true));
    pane.querySelectorAll("[data-plg-toggle]").forEach(b => b.addEventListener("click", async () => {
      const next = !b.classList.contains("on");
      b.classList.toggle("on", next);
      await host.togglePlugin(b.dataset.plgToggle, next);
      showToast("Saved (restart AionUI to apply plugin enable/disable)");
    }));
    pane.querySelectorAll("[data-plg-key]").forEach(el => el.addEventListener("change", async () => {
      const tp = el.dataset.plgType || "boolean";
      let val = el.checked;
      if (tp === "select") val = el.value;
      else if (tp === "number") {
        const n = Number(el.value);
        val = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
        el.value = String(val);
      }
      await host.saveSetting(el.dataset.plgId, el.dataset.plgKey, val);
      showToast(t("toastUpdatedCfg"));
      if (el.dataset.plgId === "core-safe-delete-guard") loadAndRenderPluginsAndUpdates();
    }));
    const onUpdProg = (_ev, p) => {
      if (!p || !hostPage) return;
      const box = hostPage.querySelector("#as-upd-log");
      if (!box || box.dataset.updId !== p.id) return;
      const fill = box.querySelector(".as-upd-fill");
      const pctEl = box.querySelector(".as-upd-pct");
      const lineEl = box.querySelector(".as-upd-line");
      if (fill && typeof p.pct === "number") {
        fill.style.width = `${Math.max(4, Math.min(100, p.pct))}%`;
        fill.classList.toggle("running", p.stage === "running" || p.stage === "verifying");
        fill.classList.toggle("err", p.stage === "error");
      }
      if (pctEl && typeof p.pct === "number") pctEl.textContent = `${Math.round(p.pct)}%`;
      if (lineEl && p.line) lineEl.textContent = p.line;
    };
    if (!window.__aionSuiteUpdListener) {
      window.__aionSuiteUpdListener = true;
      ipc.on("aion-suite:update-progress", onUpdProg);
    }

    pane.querySelectorAll("[data-run-upd]").forEach(b => b.addEventListener("click", async () => {
      const id = b.dataset.runUpd;
      const name = b.dataset.updName || id;
      const isZh = currentLang.startsWith("zh");
      const origTxt = b.textContent;
      b.disabled = true;
      b.textContent = isZh ? "更新中..." : "Updating...";
      const logBox = pane.querySelector("#as-upd-log");
      if (logBox) {
        logBox.dataset.updId = id;
        logBox.classList.add("open");
        logBox.innerHTML = `
          <div class="as-upd-hd">
            <span class="as-sec-title">${esc(isZh ? `正在更新 ${name}` : `Updating ${name}`)}</span>
            <span class="as-upd-pct">12%</span>
          </div>
          <div class="as-upd-track"><div class="as-upd-fill running" style="width:12%"></div></div>
          <div class="as-upd-line">${esc(isZh ? "正在啟動更新程序..." : "Starting updater...")}</div>
        `;
      }
      const r = await invoke("run-update", id).catch(err => ({ ok: false, error: err?.message || "Update failed" }));
      b.disabled = false;
      b.textContent = origTxt;
      if (r?.ok) {
        showToast(isZh ? `${name} 更新完成` : `${name} updated`);
        await loadAndRenderPluginsAndUpdates(true);
        const refreshedBox = hostPage?.querySelector("#as-upd-log");
        if (refreshedBox) {
          refreshedBox.dataset.updId = id;
          refreshedBox.classList.add("open");
          refreshedBox.innerHTML = `
            <div class="as-upd-hd">
              <span class="as-sec-title">${esc(name)} · ${esc(isZh ? "更新完成" : "Updated")}</span>
              <div style="display:flex;align-items:center;gap:8px">
                <span class="as-upd-pct" style="color:#2f9e6f">100%</span>
                <button id="as-upd-log-close" class="as-btn sm ghost">${esc(t("collapseBtn"))}</button>
              </div>
            </div>
            <div class="as-upd-track"><div class="as-upd-fill done" style="width:100%"></div></div>
            <pre class="as-mono" style="margin:0;white-space:pre-wrap;max-height:150px;overflow-y:auto">${esc(r.output || "OK")}</pre>
          `;
          refreshedBox.querySelector("#as-upd-log-close")?.addEventListener("click", () => refreshedBox.classList.remove("open"));
        }
      } else {
        showToast(r?.error || (isZh ? "更新失敗" : "Update failed"));
        if (logBox) {
          logBox.classList.add("open");
          logBox.innerHTML = `
            <div class="as-upd-hd">
              <span class="as-sec-title" style="color:#c84b4b">${esc(name)} · ${esc(isZh ? "更新失敗" : "Update Failed")}</span>
              <button id="as-upd-log-close" class="as-btn sm ghost">${esc(t("collapseBtn"))}</button>
            </div>
            <div class="as-upd-track"><div class="as-upd-fill err" style="width:100%"></div></div>
            <pre class="as-mono" style="margin:0;white-space:pre-wrap;max-height:150px;overflow-y:auto">${esc(r?.error || "")}</pre>
          `;
          logBox.querySelector("#as-upd-log-close")?.addEventListener("click", () => logBox.classList.remove("open"));
        }
      }
    }));
    pane.querySelectorAll("[data-copy-cmd]").forEach(b => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(b.dataset.copyCmd); showToast("Copied command"); } catch {} }));
    pane.querySelectorAll("[data-ext-url]").forEach(b => b.addEventListener("click", () => invoke("open-external", b.dataset.extUrl)));
    pane.querySelector("#as-open-stage")?.addEventListener("click", () => ipc.invoke("aion-safe-delete:open-folder"));
    pane.querySelector("#as-sd-clear")?.addEventListener("click", async () => {
      const r = await ipc.invoke("aion-safe-delete:clear-ledger").catch(() => null);
      if (r?.ok) {
        showToast(isZh ? `已清除 ${r.cleared} 筆歷史紀錄` : `Cleared ${r.cleared} completed record(s)`);
        loadAndRenderPluginsAndUpdates();
      } else {
        showToast(r?.error || t("toastActionFailed"));
      }
    });
    pane.querySelectorAll("[data-sd-open]").forEach(b => b.addEventListener("click", () => ipc.invoke("aion-safe-delete:open-folder", b.dataset.sdOpen)));
    pane.querySelectorAll("[data-sd-restore]").forEach(b => b.addEventListener("click", async () => { const r = await ipc.invoke("aion-safe-delete:restore", b.dataset.sdRestore, b.dataset.sdOrig); showToast(r?.ok ? "Restored" : r?.error); loadAndRenderPluginsAndUpdates(); }));
    pane.querySelectorAll("[data-sd-trash]").forEach(b => b.addEventListener("click", async () => { const r = await ipc.invoke("aion-safe-delete:trash-item", b.dataset.sdTrash); showToast(r?.ok ? "Moved to Recycle Bin" : r?.error); loadAndRenderPluginsAndUpdates(); }));
  }

  // Language-agnostic sidebar mounting (hides on /settings)
  function findSidebarDivider(sider) {
    for (const div of sider.querySelectorAll("div")) {
      if (div.closest(".sider-footer")) continue;
      const cls = String(div.className || "");
      if (cls.includes("h-1px") && cls.includes("shrink-0") && div.previousElementSibling) {
        const prev = div.previousElementSibling;
        if (prev.id === "as-nav-entry" || String(prev.className || "").includes("h-34px") || prev.querySelector?.(".h-34px")) return div;
      }
    }
    return null;
  }

  function mountSidebarEntry() {
    injectStyles();
    const nextLang = detectActiveLang();
    if (nextLang !== currentLang) {
      currentLang = nextLang;
      if (navBtn?.querySelector(".as-nav-label")) navBtn.querySelector(".as-nav-label").textContent = t("navTitle");
      if (hostPage && shellLang !== currentLang) {
        rebuildHostShell();
        if (isOpen) switchTab(activeTab);
      }
    }
    const onSettings = /(^|#|\/)settings(\/|$)/i.test((location.pathname || "") + (location.hash || ""));
    const sider = document.querySelector(".layout-sider, aside");
    if (onSettings || !sider) {
      if (isOpen && onSettings) closeSuite();
      if (navBtn && navBtn.isConnected) navBtn.remove();
      return;
    }
    const divider = findSidebarDivider(sider);
    if (!divider || !divider.parentElement) { if (navBtn && navBtn.isConnected) navBtn.remove(); return; }
    if (!navBtn) {
      navBtn = document.createElement("div");
      navBtn.id = "as-nav-entry";
      navBtn.setAttribute("role", "button");
      navBtn.setAttribute("tabindex", "0");
      navBtn.className = "box-border group h-34px w-full flex items-center justify-start gap-8px ps-10px pe-8px rd-0.5rem cursor-pointer shrink-0 transition-all text-t-primary hover:bg-fill-3 active:bg-fill-4";
      navBtn.innerHTML = `<span class="size-22px flex items-center justify-center shrink-0 text-t-primary">${SVG.grid}</span><span class="as-nav-label collapsed-hidden text-t-primary text-14px font-[500] leading-24px">${esc(t("navTitle"))}</span>`;
      navBtn.addEventListener("click", e => { e.stopPropagation(); isOpen ? closeSuite() : openSuite(); });
    }
    if (navBtn.parentElement !== divider.parentElement || navBtn.nextSibling !== divider) {
      divider.parentElement.insertBefore(navBtn, divider);
    }
  }

  document.addEventListener("click", e => {
    if (!isOpen) return;
    const tEl = e.target;
    if (!(tEl instanceof Element)) return;
    if (navBtn?.contains(tEl) || hostPage?.contains(tEl)) return;
    if (tEl.closest(".layout-sider, aside") && !tEl.closest("#aion-quota-root, #aion-quota-panel, #aqo-root, #aqo-panel")) closeSuite();
  }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen) closeSuite(); });

  function boot() {
    let raf = 0;
    const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; mountSidebarEntry(); }); };
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("popstate", schedule);
    window.addEventListener("storage", schedule);
    window.addEventListener("resize", syncHeaderGutter);
    mountSidebarEntry();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}

module.exports = function init(host) {
  initMissionControlPreload(host);
};
