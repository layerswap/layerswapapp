import { useEffect } from "react";

// ============================================================================
// Styles (injected once into <head>)
// ============================================================================

const STYLE_ID = "family-drawer-styles";
const CSS = `
.fd {
  /* Map the drawer's palette onto Layerswap's themeable design tokens so it
     inherits the active theme even though it is portaled to <body>. The raw
     hex/rgb values are only fallbacks for when the tokens aren't present. */
  --fd-bg: var(--color-secondary-900, rgb(7, 12, 23));
  --fd-fg: var(--color-primary-text, rgb(225, 227, 230));
  --fd-border: var(--color-secondary-500, rgb(23, 31, 49));
  --fd-radius-panel: var(--radius-3xl, 24px);
  --fd-morph: cubic-bezier(0.25, 1, 0.5, 1);
  --fd-slide: cubic-bezier(0.32, 0.72, 0, 1);
  --fd-fade: cubic-bezier(0.26, 0.08, 0.25, 1);
  /* Inherit the widget font (set on <body>) instead of forcing Apple's stack. */
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

.fd-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.5);
  opacity: 0;
  transition: opacity 350ms var(--fd-slide);
}
@supports ((-webkit-backdrop-filter: blur(2px)) or (backdrop-filter: blur(2px))) {
  .fd-overlay {
    -webkit-backdrop-filter: blur(2px);
    backdrop-filter: blur(2px);
  }
}
.fd-overlay[data-visible="true"] { opacity: 1; }
.fd-layer {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 62;
}

.fd-panel {
  position: fixed;
  inset-inline: 16px;
  bottom: 16px;
  z-index: 61;
  margin-inline: auto;
  width: auto;
  max-width: 420px;
  overflow: hidden;
  border-radius: var(--fd-radius-panel);
  background: var(--fd-bg);
  color: var(--fd-fg);
  outline: none;
  box-shadow: 0 1px 1px rgba(0, 0, 0, 0.06),
    0 8px 24px rgba(0, 0, 0, 0.32), 0 24px 48px rgba(0, 0, 0, 0.4),
    inset 0 0 0 1px var(--fd-border);
  will-change: height, transform;
  touch-action: none;
}
/* In bare mode the hosted content may contain its own scroll areas, so let the
   browser handle touch scrolling; drag-to-dismiss is gated to gestures that
   don't start inside a scrollable region (see onPointerDown). */
.fd-panel--bare { touch-action: auto; }

/* drag affordance */
.fd-handle {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: 36px;
  height: 4px;
  border-radius: 9999px;
  background: var(--fd-border);
  z-index: 4;
}

.fd-measure { padding: 28px 20px 22px; }

/* "bare" mode: the hosted content supplies its own surface (background,
   padding, rounding), so the panel only contributes the morph/drag/shadow
   shell. Used when embedding a fully styled subtree (e.g. the deposit Widget). */
.fd-panel--bare {
  background: transparent;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32), 0 24px 48px rgba(0, 0, 0, 0.4);
}
.fd-measure--bare { padding: 0; }

.fd-viewport { position: relative; }
.fd-view { width: 100%; }
.fd-view--exit {
  position: absolute;
  top: 0; left: 0; right: 0;
  pointer-events: none;
}

@keyframes fd-enter {
  from { opacity: 0; transform: scale(0.96); }
  to   { opacity: 1; transform: scale(1); }
}
@keyframes fd-exit {
  from { opacity: 1; transform: scale(1); }
  to   { opacity: 0; transform: scale(0.96); }
}

@media (prefers-reduced-motion: reduce) {
  .fd-panel, .fd-overlay, .fd-view, .fd-view--exit {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
`;

/** Inject the drawer's stylesheet into <head> exactly once per document. */
export function useInjectStyles() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}
