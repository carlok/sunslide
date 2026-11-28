import { describe, expect, it } from 'vitest';
import {
  planRenderLoopFrame,
  resumeClockAfterHidden,
  sceneNeedsAnimation,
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

  it('resumeClockAfterHidden returns the visible timestamp', () => {
    expect(resumeClockAfterHidden(12.5)).toBe(12.5);
  });
});