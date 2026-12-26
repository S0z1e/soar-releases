const I18N = {
  en: {
    nav_download: "Download",
    hero_subtitle: "Only whitelisted apps use the proxy. Everything else stays direct.",
    cta_download: "Download for macOS",
    launch_caption: "One-click toggle with live exit-route globe and instant node switching.",

    wl_kicker: "App Whitelist",
    wl_title: "Proxy only what matters.",
    wl_desc: "Select the exact macOS apps and CLI tools you want routed. Everything else stays direct, fast, and untouched.",
    wl_p1: "Scan installed apps and CLIs in one click",
    wl_p2: "Per-app mode: Smart, Proxy, specific node, or Direct",
    wl_p3: "Shared system daemons isolated behind a safety guard",

    ov_kicker: "Dashboard",
    ov_title: "Live telemetry at a glance.",
    ov_desc: "Monitor latency, throughput, and per-app traffic in real time without digging through logs or terminal output.",
    ov_p1: "Server, direct, and DNS latency breakdown",
    ov_p2: "Real-time upload/download curves & 24-hour bars",
    ov_p3: "Quick switches to toggle any app right from the overview",

    px_kicker: "Servers & Chains",
    px_title: "Always pick the fastest exit.",
    px_desc: "Manage subscriptions, benchmark every node with real HTTPS tests, and chain hops whenever you need extra privacy.",
    px_p1: "Test all nodes at once and auto-sort by speed",
    px_p2: "VLESS, Trojan, Hysteria2, and Shadowsocks support",
    px_p3: "Visual Chained Proxies for double-hop or residential exits",

    mcp_kicker: "Built-in MCP",
    mcp_title: "Let AI manage rules safely.",
    mcp_desc: "Connect Cursor, Antigravity, Claude, or Codex over local HTTP MCP. Soar validates every rule with mihomo before applying it.",
    mcp_p1: "Bound strictly to <code>127.0.0.1</code> with bearer token auth",
    mcp_p2: "Optional read-only mode to inspect without changes",
    mcp_p3: "One-click config snippets for popular AI clients",

    closing_title: "Ready to fly?"
  },
  zh: {
    nav_download: "下载",
    hero_subtitle: "只代理白名单应用，其余流量安静直连。",
    cta_download: "下载 macOS 版",
    launch_caption: "一键启停代理，实时地球仪航线视图与快捷节点切换。",

    wl_kicker: "应用白名单",
    wl_title: "只代理真正需要的应用。",
    wl_desc: "精确勾选需要走代理的 macOS 应用和命令行工具，其余流量保持直连、互不干扰。",
    wl_p1: "一键扫描本机已安装应用与 CLI 工具",
    wl_p2: "支持单独配置 Smart、全局代理、指定节点或直连",
    wl_p3: "共享系统守护进程默认隔离，避免误改影响全局",

    ov_kicker: "实时概览",
    ov_title: "关键状态，一眼尽览。",
    ov_desc: "实时掌握延迟、上下行速率与各应用流量走向，无需翻日志或切终端。",
    ov_p1: "同时监测代理节点、直连与 DNS 延迟",
    ov_p2: "实时速率曲线与 24 小时流量柱图",
    ov_p3: "在总览页直接快捷开关每个应用",

    px_kicker: "节点与链式代理",
    px_title: "随时切到最快的出口。",
    px_desc: "统一管理订阅、批量执行真实 HTTPS 测速，并支持链式代理应对多跳与住宅 IP 场景。",
    px_p1: "一键测速并按延迟自动排序",
    px_p2: "原生支持 VLESS、Trojan、Hysteria2 与 Shadowsocks",
    px_p3: "可视化链式代理，轻松构建双跳转发",

    mcp_kicker: "内置 MCP",
    mcp_title: "让 AI 安全地帮你写规则。",
    mcp_desc: "通过本地 HTTP MCP 接入 Cursor、Antigravity、Claude 或 Codex，每条规则在应用前都会经过 mihomo 校验。",
    mcp_p1: "严格监听 <code>127.0.0.1</code> 并启用 Token 鉴权",
    mcp_p2: "支持只读模式，仅允许查看、禁止修改",
    mcp_p3: "一键复制主流 AI 工具的 MCP 配置",

    closing_title: "准备起飞了吗？"
  }
};

let currentLang = "en";

// Theme follows system preference by default; user toggle overrides
const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)");
const initialTheme = localStorage.getItem("soar-theme") || (systemDark?.matches ? "dark" : "light");
document.documentElement.setAttribute("data-theme", initialTheme);
systemDark?.addEventListener?.("change", e => {
  if (!localStorage.getItem("soar-theme")) {
    document.documentElement.setAttribute("data-theme", e.matches ? "dark" : "light");
  }
});
document.getElementById("themeToggle")?.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("soar-theme", next);
});

// Language dropdown (default EN)
const langMenu = document.getElementById("langMenu");
const langToggle = document.getElementById("langToggle");
const langLabel = document.getElementById("langLabel");
const langOptions = document.querySelectorAll(".lang-option");

function setLanguage(lang) {
  if (!I18N[lang]) return;
  currentLang = lang;
  if (langLabel) langLabel.textContent = lang === "en" ? "English" : "中文";
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (I18N[lang]?.[key]) el.innerHTML = I18N[lang][key];
  });
  langOptions.forEach(opt => {
    const active = opt.dataset.lang === lang;
    opt.classList.toggle("active", active);
    opt.setAttribute("aria-selected", active ? "true" : "false");
  });
}

function closeLangMenu() {
  langMenu?.classList.remove("open");
  langToggle?.setAttribute("aria-expanded", "false");
}

langToggle?.addEventListener("click", e => {
  e.stopPropagation();
  const isOpen = langMenu?.classList.toggle("open");
  langToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
});

langOptions.forEach(opt => {
  opt.addEventListener("click", () => {
    setLanguage(opt.dataset.lang || "en");
    closeLangMenu();
  });
});

document.addEventListener("click", e => {
  if (langMenu && !langMenu.contains(e.target)) closeLangMenu();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeLangMenu();
});

// Lightbox zoom for screenshots
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
document.querySelectorAll(".js-zoomable").forEach(img => {
  img.addEventListener("click", () => {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
  });
});
function closeLightbox() {
  if (!lightbox) return;
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
}
lightbox?.addEventListener("click", closeLightbox);
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeLightbox();
});
