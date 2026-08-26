// ---- DEBT screen ----
screensCtl.registerScreen("debt", {
  validStates: ["debt"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg debt-screen-wrap"><div id="debt-body" class="pixel-border debt-body"></div></div>`;
    return s;
  },
  show() {
    renderDebt();
  },
});

function renderDebt() {
  const scr = screensCtl.screens.debt;
  if (!scr || !scr.container) return;
  const goalProgress = Math.min(1, Math.max(0, G.day / DAYS_PER_WEEK));
  const dayLabel = G.day >= DAYS_PER_WEEK ? "#ff4444" : "var(--mint)";
  const weekDayText = escapeHtml(
    t("debt.weekDay", { week: G.week, day: G.day, days: DAYS_PER_WEEK }),
  ).replace(/&lt;b&gt;(.*?)&lt;\/b&gt;/g, "<strong>$1</strong>");

  const payWithCashLabel = fmt$(Math.min(G.cash, G.debt));
  const payWithCashBtn =
    G.debt > 0
      ? `<button id="btn-pay-debt" ${G.cash <= 0 ? "disabled" : ""}>${escapeHtml(t("debt.payWithCash", { amount: payWithCashLabel }))}</button>`
      : "";
  const bailoutBtn =
    G.debt > 0
      ? `<button id="btn-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""}>${escapeHtml(t("debt.tradeToClear"))} ${icon("redpenny2")} ${bailOutCost()}</button>`
      : "";
  const owedLine =
    G.debt > 0
      ? `<div class="debt-grid-row"><div class="debt-warning debt-grid-label">${escapeHtml(t("debt.owed", { amount: fmt$(G.debt), streak: G.debtWeeks }))}</div></div>`
      : "";

  scr.container.el.querySelector("#debt-body").innerHTML = `
    <h2 class="debt-title">${escapeHtml(t("debt.ledger"))}</h2>
    <div class="debt-progress"><span style="width:${goalProgress * 100}%;background:${dayLabel};"></span></div>
    <div class="debt-grid">
      <div class="debt-grid-row">
        <div class="debt-grid-label">${weekDayText}</div>
        <div class="debt-value">${escapeHtml(t("debt.energyLeft"))} ${G.energy}/${currentEnergyMax()}${icon("energy")}</div>
      </div>
      <div class="debt-grid-row">
        <div class="debt-grid-label">${escapeHtml(t("debt.earned", { amount: fmt$(G.weekStats.earned), pennies: G.weekStats.opened, rolls: G.weekStats.rolls }))}</div>
        <div class="debt-value">${escapeHtml(t("debt.goal", { amount: fmt$(weeklyRent()) }))}</div>
      </div>
      <div class="debt-grid-row">
        <div class="debt-grid-label">${escapeHtml(t("debt.cash", { amount: fmt$(G.cash) }))}</div>
        <div class="debt-value">${escapeHtml(t("settings.redPennies"))} ${icon("redpenny2")} ${G.redPennies} ${escapeHtml(t("debt.redBoost", { mult: redPennyValueMult().toFixed(2) }))}</div>
      </div>
      ${owedLine}
    </div>
    <div class="debt-actions">
      <button id="btn-end-day-2">${escapeHtml(t("counter.endDay"))} ${icon("moon")}</button>
      ${payWithCashBtn}
      ${bailoutBtn}
      <button id="btn-reset-run" ${G.debt > 0 ? "disabled" : ""}>${escapeHtml(t("settings.resetRun"))} ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
      <button id="btn-debt-back">${escapeHtml(t("debt.backToTable"))}</button>
    </div>
    <div class="debt-note">${escapeHtml(t("debt.raymondQuote"))}</div>`;

  scr.container.el
    .querySelector("#btn-end-day-2")
    .addEventListener("click", requestEndDay);
  scr.container.el
    .querySelector("#btn-reset-run")
    .addEventListener("click", resetRun);
  scr.container.el
    .querySelector("#btn-debt-back")
    .addEventListener("click", () => gsm.setState("counter"));
  const pd = scr.container.el.querySelector("#btn-pay-debt");
  if (pd) pd.addEventListener("click", payDebtWithCash);
  const bo = scr.container.el.querySelector("#btn-bailout");
  if (bo) bo.addEventListener("click", bailOut);
}
