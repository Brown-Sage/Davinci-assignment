/**
 * Fixes upsell timing by auto-clicking "Continue" right after plan selection to trigger the site's native popup.
 */
(function () {
  'use strict';

  // Plan labels that trigger the immediate auto-continue behavior.
  const TRIGGER_LABELS = ['Medication Only', 'Monthly Auto-Refill'];

  // Tracks simulated clicks and timestamps to prevent recursive loops and double-triggering.
  let programmaticClickInFlight = false;
  let lastInterceptTimestamp = 0;

  // Utility functions to safely locate plan options, check their statuses, and find the "Continue" button.

  function getAllPlanOptions() {
    return Array.from(document.querySelectorAll('label[data-slot="radio-group-item"]'));
  }

  function getPlanOptionByLabel(labelText) {
    return getAllPlanOptions().find((opt) => opt.textContent.includes(labelText)) || null;
  }

  function getRadioButton(labelEl) {
    return labelEl ? labelEl.querySelector('button[role="radio"]') : null;
  }

  function isChecked(labelEl) {
    const radio = getRadioButton(labelEl);
    return !!radio && radio.getAttribute('aria-checked') === 'true';
  }

  function getContinueButton() {
    const actionButtons = Array.from(document.querySelectorAll('button[data-slot="action"]'));
    return (
      actionButtons.find((btn) => btn.textContent.trim().toLowerCase() === 'continue') || null
    );
  }

  // Programmatically clicks "Continue" while temporarily flagging the action to ignore our own simulated click.
  function clickContinue() {
    const btn = getContinueButton();
    if (!btn) {
      console.warn('[Upsell Retime] Continue button not found — update getContinueButton().');
      return;
    }
    programmaticClickInFlight = true;
    btn.click(); 
    setTimeout(() => { programmaticClickInFlight = false; }, 0);
  }

  // Polls to ensure React's batched state updates register the selection before we auto-continue.
  function waitForSelectionThenContinue(labelText, attemptsLeft) {
    if (attemptsLeft === undefined) attemptsLeft = 20; 

    const labelEl = getPlanOptionByLabel(labelText);
    if (isChecked(labelEl)) {
      clickContinue();
      return;
    }
    if (attemptsLeft <= 0) {
      console.warn('[Upsell Retime] Timed out waiting for selection to update:', labelText);
      clickContinue(); 
      return;
    }
    setTimeout(() => waitForSelectionThenContinue(labelText, attemptsLeft - 1), 30);
  }

  // Intercepts valid plan clicks, debounces them, and initiates the auto-continue sequence natively.
  function handleInteraction(e) {
    if (programmaticClickInFlight) return; 

    const radio = e.target.closest('button[role="radio"]');
    if (!radio) return;

    const labelEl = radio.closest('label[data-slot="radio-group-item"]');
    if (!labelEl) return;

    if (isChecked(labelEl)) return; 

    const matchedLabel = TRIGGER_LABELS.find((label) => labelEl.textContent.includes(label));
    if (!matchedLabel) return; 

    const now = Date.now();
    if (now - lastInterceptTimestamp < 500) return;
    lastInterceptTimestamp = now;

    waitForSelectionThenContinue(matchedLabel);
  }

  // Capture-phase listeners on document catch UI interactions across SPA routes without blocking native behavior.
  document.addEventListener('pointerdown', handleInteraction, true);
  document.addEventListener('click', handleInteraction, true);

  console.log('[Upsell Retime] Listening — will auto-continue right after a trigger plan is selected, reusing the site\'s own existing popup.');
})();
