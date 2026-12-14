/**
 * Match the host context card in the composer.
 * @module dsh-ccgui/client/context-styles
 */

export const CONTEXT_SEAT_STYLES = `
.dsh-ccgui-stat {
  display: inline-flex;
  min-width: 0;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  anchor-name: var(--ccgui-stat-anchor);
}
.dsh-ccgui-stat-button {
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
button.dsh-ccgui-stat-button { cursor: pointer; }
.dsh-ccgui-stat-button > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dsh-ccgui-stat-button svg, .dsh-ccgui-stat-title svg { flex: none; width: 14px; height: 14px; }
button.dsh-ccgui-stat-button[aria-expanded="true"] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
@media (hover: hover) {
  button.dsh-ccgui-stat-button:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-secondary);
  }
}
.dsh-ccgui-stat-panel {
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
  .dsh-ccgui-stat-panel {
    position-anchor: var(--ccgui-stat-anchor);
    position-area: none;
    top: max(12px, var(--dsh-frame-overlay-top, 12px));
    bottom: max(12px, calc(anchor(top) + 8px));
    left: max(12px, anchor(left));
    right: 12px;
    height: fit-content;
    place-self: end start;
    position-try-fallbacks: --ccgui-stat-wide, --ccgui-stat-below, --ccgui-stat-viewport;
  }
  @position-try --ccgui-stat-wide { left: 12px; justify-self: end; }
  @position-try --ccgui-stat-below { top: max(12px, calc(anchor(bottom) + 8px)); bottom: 12px; align-self: start; }
  @position-try --ccgui-stat-viewport { inset: 12px; place-self: center; }
}
.dsh-ccgui-stat-title {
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
.dsh-ccgui-stat-title > :first-child { display: inline-flex; align-items: center; gap: 6px; }
.dsh-ccgui-stat--context { flex: none; font-size: var(--dsh-content-font-size-secondary, 13px); }
.dsh-ccgui-stat-panel--context { width: min(264px, 100vw - 24px); min-width: 0; padding: 12px; line-height: 20px; }
.dsh-ccgui-context-heading { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); }
.dsh-ccgui-context-heading strong { color: var(--dsw-alias-label-primary); font-weight: 500; font-variant-numeric: tabular-nums; }
.dsh-ccgui-context-heading strong:last-child { margin-left: auto; }
.dsh-ccgui-context-track { stroke: var(--dsw-alias-border-l3); }
.dsh-ccgui-context-fill { stroke: var(--dsw-alias-label-tertiary); }
.dsh-ccgui-context-bar { overflow: hidden; border-radius: 999px; height: 4px; margin: 10px 0 12px; background: var(--dsw-alias-interactive-bg-hover); }
.dsh-ccgui-context-bar > div { height: 100%; border-radius: 1px; background: var(--dsw-alias-label-tertiary); }
`
