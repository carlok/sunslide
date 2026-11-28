/** FPS + renderer.info overlay, plus the recent-hitch log with a Copy button (?debug only — loaded from main.js). */

const PANEL_CSS =
  'margin:0;padding:8px 10px;font:11px/1.45 ui-monospace,monospace;color:#dff;white-space:pre;border-radius:8px;border:1px solid rgba(63,214,234,.35);background:rgba(4,5,13,.78);text-shadow:0 1px 6px #000';

export function initDebugOverlay() {
  const wrap = document.createElement('div');
  wrap.id = 'debugOverlay';
  wrap.style.cssText =
    'position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(52px + env(safe-area-inset-top));z-index:11;display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:calc(100vw - 16px);pointer-events:none';

  const stats = document.createElement('pre');
  stats.setAttribute('aria-live', 'off');
  stats.style.cssText = PANEL_CSS + ';user-select:none';

  // Hitches: the last few events and a Copy button, so a flash on a phone can be pasted into a report.
  const hitches = document.createElement('div');
  hitches.style.cssText = PANEL_CSS + ';white-space:normal;pointer-events:auto;max-width:min(520px,calc(100vw - 16px))';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy log';
  copy.style.cssText =
    'min-height:44px;padding:4px 12px;border-radius:8px;border:1px solid rgba(63,214,234,.6);background:#0c1130;color:#dff;font:inherit;cursor:pointer;touch-action:manipulation';
  const recent = document.createElement('pre');
  recent.style.cssText = 'margin:6px 0 0;white-space:pre-wrap;word-break:break-all;user-select:text';
  const fallback = document.createElement('textarea');
  fallback.readOnly = true;
  fallback.rows = 8;
  fallback.style.cssText = 'display:none;width:min(480px,calc(100vw - 40px));margin-top:6px;font:inherit;color:#dff;background:#050817';
  fallback.setAttribute('aria-label', 'Hitch log');
  hitches.append(copy, recent, fallback);

  copy.addEventListener('click', async () => {
    const text = window.__sunslide?.getHitchLog?.() ?? '';
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied ✓';
    } catch {
      // No clipboard permission (or not a secure context): show the text selected for a manual copy.
      fallback.value = text;
      fallback.style.display = 'block';
      fallback.focus();
      fallback.select();
      copy.textContent = 'Select all + copy';
    }
    setTimeout(() => (copy.textContent = 'Copy log'), 2000);
  });

  wrap.append(stats, hitches);
  document.body.appendChild(wrap);

  let last = performance.now();
  let fpsEma = 60;

  function tick(now) {
    const dt = Math.max(0.001, now - last);
    last = now;
    fpsEma = fpsEma * 0.88 + (1000 / dt) * 0.12;

    const S = window.__sunslide;
    if (!S) {
      stats.textContent = 'debug: waiting for game…';
      requestAnimationFrame(tick);
      return;
    }
    const m = S.getRenderMetrics();
    const info = m.info || {};
    const rend = info.render || {};
    const mem = info.memory || {};
    stats.textContent =
      `FPS ${fpsEma.toFixed(1)}\n` +
      `draws ${rend.calls ?? '—'}  tris ${rend.triangles ?? '—'}  pts ${rend.points ?? '—'}\n` +
      `geom ${mem.geometries ?? '—'}  tex ${mem.textures ?? '—'}  programs ${m.programs ?? '—'}\n` +
      `pixelRatio ${m.pixelRatio?.toFixed(3) ?? '—'}  adaptive ${m.adaptiveDpr?.toFixed(3) ?? '—'}\n` +
      `quality ${m.qLevel}${m.qMode === 'auto' ? ' auto' : ''}  cadence ${m.cadenceMs?.toFixed(1) ?? '—'} ms` +
      (m.autoQuality
        ? `  last ${m.autoQuality.meanMs.toFixed(1)} ms ${m.autoQuality.verdict}\n`
        : '\n') +
      `buf ${m.canvasBuffer?.join('×') ?? '—'}  bloom ${m.useBloom ? 'on' : 'off'}`;
    const log = S.getHitchLog?.() ?? '';
    const lines = log.split('\n').slice(1);
    recent.textContent = lines.length ? lines.slice(-5).join('\n') : 'no hitches yet';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
