import { describe, expect, it } from 'vitest';
import {
  planRenderLoopFrame,
  resumeClockAfterHidden,
  sceneNeedsAnimation,
  TITLE_FRAME_MS,
} from '../../src/logic/render-loop-policy.js';

describe('render-loop-policy', () => {
  it('sceneNeedsAnimation keeps title and play active', () => {
    expect(sceneNeedsAnimation({ gameState: 'title', paused: false, tilesAnimating: false })).toBe(true);
    expect(sceneNeedsAnimation({ gameState: 'play', paused: false, tilesAnimating: false })).toBe(true);
    expect(sceneNeedsAnimation({ gameState: 'play', paused: true, tilesAnimating: false })).toBe(false);
    // A slide frozen by pause doesn't move (update() is skipped), so it must not keep the loop awake.
    expect(sceneNeedsAnimation({ gameState: 'play', paused: true, tilesAnimating: true })).toBe(false);
    expect(sceneNeedsAnimation({ gameState: 'warp', paused: true, tilesAnimating: false })).toBe(false);
    expect(sceneNeedsAnimation({ gameState: 'dying', paused: true, tilesAnimating: false })).toBe(false);
    expect(sceneNeedsAnimation({ gameState: 'warp', paused: false, tilesAnimating: false })).toBe(true);
  });

  it('sleeps after one frame when paused mid-slide or mid-warp', () => {
    for (const gameState of ['play', 'warp', 'dying']) {
      const first = planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: true,
        tilesAnimating: true,
        renderedStill: false,
      });
      expect(first).toMatchObject({ render: true, simulate: false, advanceClock: false });
      const next = planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: true,
        tilesAnimating: true,
        renderedStill: true,
      });
      expect(next).toEqual({ advanceClock: false, simulate: false, render: false, continueLoop: false, still: true });
    }
  });

  it('stops loop when document is hidden', () => {
    const p = planRenderLoopFrame({
      documentHidden: true,
      gameState: 'title',
      paused: false,
      tilesAnimating: false,
      renderedStill: false,
    });
    expect(p).toEqual({
      advanceClock: false,
      simulate: false,
      render: false,
      continueLoop: false,
      still: false,
    });
  });

  it('keeps title orbit running when visible', () => {
    const p = planRenderLoopFrame({
      documentHidden: false,
      gameState: 'title',
      paused: false,
      tilesAnimating: false,
      renderedStill: false,
    });
    expect(p.continueLoop && p.render && p.simulate).toBe(true);
  });

  it('stops after a static pause frame', () => {
    const p = planRenderLoopFrame({
      documentHidden: false,
      gameState: 'play',
      paused: true,
      tilesAnimating: false,
      renderedStill: true,
    });
    expect(p.continueLoop).toBe(false);
    expect(p.render).toBe(false);
  });

  it('allows one render when pause overlay opens', () => {
    const p = planRenderLoopFrame({
      documentHidden: false,
      gameState: 'play',
      paused: true,
      tilesAnimating: false,
      renderedStill: false,
    });
    expect(p.render).toBe(true);
    expect(p.continueLoop).toBe(true);
    expect(p.simulate).toBe(false);
  });

  it('holds a reduced-motion title or game-over still after one frame', () => {
    for (const gameState of ['title', 'over']) {
      expect(sceneNeedsAnimation({ gameState, paused: false, tilesAnimating: false, reducedMotion: true })).toBe(false);
      const first = planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: false,
        tilesAnimating: false,
        renderedStill: false,
        reducedMotion: true,
      });
      expect(first).toEqual({ advanceClock: false, simulate: false, render: true, continueLoop: true, still: true });
      const next = planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: false,
        tilesAnimating: false,
        renderedStill: true,
        reducedMotion: true,
      });
      expect(next).toMatchObject({ render: false, continueLoop: false, still: true });
    }
  });

  it('reduced motion never stills play, warp or the win screen', () => {
    for (const gameState of ['play', 'warp', 'dying', 'clear', 'win']) {
      const p = planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: false,
        tilesAnimating: false,
        renderedStill: true,
        reducedMotion: true,
      });
      expect(p).toMatchObject({ advanceClock: true, simulate: true, render: true, continueLoop: true, still: false });
    }
  });

  it('draws the title and game-over orbit at 30 fps', () => {
    const at = (gameState, sinceRenderMs, extra = {}) =>
      planRenderLoopFrame({
        documentHidden: false,
        gameState,
        paused: false,
        tilesAnimating: false,
        renderedStill: false,
        sinceRenderMs,
        ...extra,
      });
    for (const gameState of ['title', 'over']) {
      // 60 Hz: the frame 16.7 ms after a render is skipped, the next one (33.3 ms) draws.
      expect(at(gameState, 16.7)).toEqual({ advanceClock: false, simulate: false, render: false, continueLoop: true, still: false });
      expect(at(gameState, 33.3)).toMatchObject({ advanceClock: true, render: true, continueLoop: true });
      // 120 Hz: three skipped, the fourth draws; rAF jitter at 60 Hz still lands every other frame.
      expect(at(gameState, 25).render).toBe(false);
      expect(at(gameState, 31.5).render).toBe(true);
      expect(at(gameState, Infinity).render).toBe(true);
    }
    expect(TITLE_FRAME_MS).toBeCloseTo(33.33, 2);
    // Play, warp and the win screen keep full rate; a slide on the title is not throttled either.
    for (const gameState of ['play', 'warp', 'win']) expect(at(gameState, 8).render).toBe(true);
    expect(at('title', 8, { tilesAnimating: true }).render).toBe(true);
  });

  it('resumeClockAfterHidden returns the visible timestamp', () => {
    expect(resumeClockAfterHidden(12.5)).toBe(12.5);
  });
});