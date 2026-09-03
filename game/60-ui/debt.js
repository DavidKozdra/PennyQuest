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
  const goal = weeklyRent();
  const debtFirst = Math.max(0, Number(G.debt) || 0);
  const quotaCash = Math.max(0, (Number(G.cash) || 0) - debtFirst);
  const quotaRemaining = Math.max(0, goal - quotaCash);
  const quotaProgress = goal > 0 ? Math.min(1, quotaCash / goal) : 1;
  const quotaMet = quotaRemaining === 0;
  const weekDayText = escapeHtml(
    t("debt.weekDay", { week: G.week, day: G.day, days: DAYS_PER_WEEK }),
  );

  const payWithCashLabel = fmt$(Math.min(G.cash, G.debt));
  const payWithCashBtn =
    G.debt > 0
      ? `<button class="debt-pay-btn" id="btn-pay-debt" ${G.cash <= 0 ? "disabled" : ""}>${escapeHtml(t("debt.payWithCash", { amount: payWithCashLabel }))}</button>`
      : "";
  const bailoutBtn =
    G.debt > 0
      ? `<button class="debt-bailout-btn" id="btn-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""}>${escapeHtml(t("debt.tradeToClear"))} ${icon("redpenny2")} ${bailOutCost()}</button>`
      : "";
  const debtAlert =
    G.debt > 0
      ? `<section class="debt-alert" aria-label="${escapeHtml(t("debt.owed"))}">
          <div class="debt-alert-copy">
            <span class="debt-stat-label">${escapeHtml(t("debt.owed"))}</span>
            <strong>${fmt$(G.debt)}</strong>
            <small>${escapeHtml(t("debt.streak", { streak: G.debtWeeks, limit: difficultyDef().debtWeeksToLose }))}</small>
          </div>
          <div class="debt-pay-actions">${payWithCashBtn}${bailoutBtn}</div>
        </section>`
      : "";

  scr.container.el.querySelector("#debt-body").innerHTML = `
    <header class="debt-header">
      <div>
        <span class="debt-kicker">${icon("goal")}</span>
        <h2 class="debt-title">${escapeHtml(t("debt.ledger"))}</h2>
      </div>
      <span class="debt-date">${weekDayText}</span>
    </header>
    <section class="debt-quota" aria-labelledby="debt-quota-label">
      <div class="debt-quota-head">
        <span class="debt-stat-label" id="debt-quota-label">${escapeHtml(t("debt.goal"))}</span>
        <strong>${fmt$(goal)}</strong>
      </div>
      <div class="debt-progress${quotaMet ? " met" : ""}" role="progressbar" aria-labelledby="debt-quota-label" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(quotaProgress * 100)}">
        <span style="width:${quotaProgress * 100}%;"></span>
      </div>
      <div class="debt-quota-foot">
        <span>${debtFirst > 0 ? escapeHtml(t("debt.availableAfterDebt", { amount: fmt$(quotaCash) })) : escapeHtml(t("debt.cash", { amount: fmt$(G.cash) }))}</span>
        <strong class="${quotaMet ? "met" : "short"}">${escapeHtml(quotaMet ? t("debt.quotaMet") : t("debt.quotaRemaining", { amount: fmt$(quotaRemaining) }))}</strong>
      </div>
    </section>
    <div class="debt-stats">
      <article class="debt-stat">
        <span class="debt-stat-icon" aria-hidden="true">${icon("cash")}</span>
        <div><span class="debt-stat-label">${escapeHtml(t("debt.cash"))}</span><strong>${fmt$(G.cash)}</strong></div>
      </article>
      <article class="debt-stat">
        <span class="debt-stat-icon" aria-hidden="true">${icon("goal")}</span>
        <div><span class="debt-stat-label">${escapeHtml(t("debt.earned"))}</span><strong>${fmt$(G.weekStats.earned)}</strong><small>${escapeHtml(t("debt.activity", { pennies: G.weekStats.opened, rolls: G.weekStats.rolls }))}</small></div>
      </article>
      <article class="debt-stat">
        <span class="debt-stat-icon" aria-hidden="true">${icon("energy")}</span>
        <div><span class="debt-stat-label">${escapeHtml(t("debt.energyLeft"))}</span><strong>${G.energy}/${currentEnergyMax()}</strong></div>
      </article>
      <article class="debt-stat debt-stat-red">
        <span class="debt-stat-icon" aria-hidden="true">${icon("redpenny2")}</span>
        <div><span class="debt-stat-label">${escapeHtml(t("settings.redPennies"))}</span><strong>${G.redPennies}</strong><small>${escapeHtml(t("debt.redBoost", { mult: redPennyValueMult().toFixed(2) }))}</small></div>
      </article>
    </div>
    ${debtAlert}
    <div class="debt-actions">
      <button class="debt-end-day-btn" id="btn-end-day-2">${escapeHtml(t("counter.endDay"))} ${icon("moon")}</button>
      <button class="debt-back-btn" id="btn-debt-back">${escapeHtml(t("debt.backToTable"))}</button>
    </div>
    <footer class="debt-footer">
      <div class="debt-note">${escapeHtml(t("debt.raymondQuote"))}</div>
      <button class="debt-reset-btn" id="btn-reset-run" ${G.debt > 0 ? "disabled" : ""}>${escapeHtml(t("settings.resetRun"))} ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
    </footer>`;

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
