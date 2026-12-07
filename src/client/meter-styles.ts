/**
 * Match the composer and reply action metrics of the host's native cards.
 * @module dsh-ccgui/client/meter-styles
 */

export const METER_STYLES = `
[data-composer-dock]:has(.dsh-ccgui-meter--activity) [data-composer-stat="activity"]:not(.dsh-ccgui-meter--activity) {
  display: none;
}
.dsh-ccgui-meter {
  display: inline-flex;
  min-width: 0;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  anchor-name: var(--ccgui-meter-anchor);
}
.dsh-ccgui-meter-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  padding: 1px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
button.dsh-ccgui-meter-button { cursor: pointer; }
.dsh-ccgui-meter-button > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dsh-ccgui-meter-button svg, .dsh-ccgui-meter-title svg { flex: none; width: 14px; height: 14px; }
button.dsh-ccgui-meter-button[aria-expanded="true"] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
@media (hover: hover) {
  button.dsh-ccgui-meter-button:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-secondary);
  }
}
.dsh-ccgui-meter--turn .dsh-ccgui-meter-button {
  height: calc(28px + var(--dsh-content-font-delta, 0px));
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
  gap: 4px;
  padding: 6px 8px;
}
.dsh-ccgui-meter--turn .dsh-ccgui-meter-button svg {
  width: calc(15px + var(--dsh-content-font-delta, 0px));
  height: calc(15px + var(--dsh-content-font-delta, 0px));
}
/* The assistant slot uses display: contents. Keep the usage next to the native clock. */
[data-clock="end"] .dsh-ccgui-meter--turn { order: 1; margin-inline-start: 8px; }
[data-clock="end"]:has(.dsh-ccgui-meter--turn) > span:last-child { order: 2; margin-left: 0; }
@media (width <= 480px) {
  .dsh-ccgui-meter--turn .dsh-ccgui-meter-button { width: calc(28px + var(--dsh-content-font-delta, 0px)); justify-content: center; padding: 6px; }
  .dsh-ccgui-meter--turn .dsh-ccgui-meter-button > span { display: none; }
}
.dsh-ccgui-meter-panel {
  position: fixed;
  z-index: 1100;
  left: 12px;
  bottom: 64px;
  min-width: min(300px, 100vw - 24px);
  width: max-content;
  max-width: min(440px, 100vw - 24px);
  max-height: calc(100dvh - 24px);
  overflow: hidden auto;
  box-sizing: border-box;
  padding: 16px;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-menu);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
@supports (anchor-name: --ccgui-stat) {
  .dsh-ccgui-meter-panel {
    position-anchor: var(--ccgui-meter-anchor);
    position-area: none;
    top: max(12px, var(--dsh-frame-overlay-top, 12px));
    bottom: max(12px, calc(anchor(top) + 8px));
    left: max(12px, anchor(left));
    right: 12px;
    height: fit-content;
    place-self: end start;
    position-try-fallbacks: --ccgui-meter-wide, --ccgui-meter-below, --ccgui-meter-viewport;
  }
  @position-try --ccgui-meter-wide { left: 12px; justify-self: end; }
  @position-try --ccgui-meter-below { top: max(12px, calc(anchor(bottom) + 8px)); bottom: 12px; align-self: start; }
  @position-try --ccgui-meter-viewport { inset: 12px; place-self: center; }
}
.dsh-ccgui-meter-title {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: .5px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.dsh-ccgui-meter-title > :first-child { display: inline-flex; align-items: center; gap: 6px; }
.dsh-ccgui-meter-panel dl { display: grid; grid-template-columns: minmax(76px, auto) minmax(0, 1fr); gap: 6px 16px; margin: 0; }
.dsh-ccgui-meter-panel dt, .dsh-ccgui-meter-reasoning { color: var(--dsw-alias-label-tertiary); }
.dsh-ccgui-meter-panel dd { margin: 0; min-width: 0; overflow-wrap: anywhere; text-align: right; font-variant-numeric: tabular-nums; }
`
