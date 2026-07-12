  // -------------------------------------------------------------------------
  // State machine + screens
  // -------------------------------------------------------------------------
  const gsm = new GameStateManager();
  const screensCtl = new UIScreenController(console);
  const screensRoot = document.getElementById("screens");
  const overlayRoot = document.getElementById("overlay-root");

  // id drives conditional rendering, state is the gsm target, key is the i18n
  // lookup. Order here is the on-screen order.
  const TABS = [
    { id: "openPacks", state: "counter", key: "tab.openPacks" },
    { id: "tree", state: "run", key: "tab.tree" },
    { id: "collection", state: "collection", key: "tab.collection" },
    { id: "items", state: "items", key: "tab.items" },
    { id: "shop", state: "shop", key: "tab.shop" },
    { id: "crew", state: "crew", key: "tab.crew" },
    { id: "debt", state: "debt", key: "tab.debt" },
    { id: "leaderboard", state: "leaderboard", key: "tab.leaderboard" },
    { id: "settings", state: "settings", key: "tab.settings" },
  ];
  const tabIsActive = (state) => gsm.is(state) || (state === "counter" && gsm.is("open"));
  function makeScreen(parent) {
    const el = document.createElement("div");
    el.className = "screen";
    el.setAttribute("role", "region");
    el.setAttribute("tabindex", "-1");
    el.setAttribute("aria-hidden", "true");
    parent.appendChild(el);
    return {
      el,
      show() {
        el.classList.add("on");
        el.setAttribute("aria-hidden", "false");
      },
      hide() {
        el.classList.remove("on");
        el.setAttribute("aria-hidden", "true");
      },
    };
  }

  // ---- Topbar / tabs ----
  const topbar = document.getElementById("topbar");
  const tabrow = document.getElementById("tabrow");
