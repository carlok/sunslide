/** Pure policy for when to simulate, render, and keep the rAF loop alive. */

/**
 * Scenes that should keep animating while visible (title orbit, warp, etc.).
 * Paused scenes never do: slides, warps and deaths only advance in update(), which doesn't run
 * while paused, so re-rendering them just burns a full frame (and a shadow pass) at 60 fps.
 * With reduced motion the title / game-over orbit stops, so those screens are still too.
 */
export function sceneNeedsAnimation({ gameState, paused, tilesAnimating, reducedMotion = false }) {
  if (paused) return false;
  if (tilesAnimating) return true;
  if (gameState === 'title' || gameState === 'over') return !reducedMotion;
  if (gameState === 'warp' || gameState === 'dying' || gameState === 'clear') return true;
  if (gameState === 'play' && !paused) return true;
  return false;
}

/**
 * A still scene (paused, or a title held still by reduced motion) draws one frame and then lets the
 * loop sleep until something wakes it. `renderedStill` says that frame is already on screen; the
 * caller sets it from the returned `still` after rendering and clears it whenever the picture changes.
 *
 * @returns {{
 *   advanceClock: boolean,
 *   simulate: boolean,
 *   render: boolean,
 *   continueLoop: boolean,
 *   still: boolean,
 * }}
 */
export function planRenderLoopFrame(ctx) {
  const {
    documentHidden,
    gameState,
    paused,
    tilesAnimating,
    renderedStill,
    reducedMotion = false,
  } = ctx;

  if (documentHidden) {
    return {
      advanceClock: false,
      simulate: false,
      render: false,
      continueLoop: false,
      still: false,
    };
  }

  // Only states known to be motionless count as still; any other state (win screen camera ease, …)
  // keeps the loop running as before.
  const still =
    paused ||
    (reducedMotion && (gameState === 'title' || gameState === 'over') && !tilesAnimating);

  if (still && renderedStill) {
    return {
      advanceClock: false,
      simulate: false,
      render: false,
      continueLoop: false,
      still,
    };
  }

  if (still) {
    return {
      advanceClock: false,
      simulate: false,
      render: true,
      continueLoop: true,
      still,
    };
  }

  return {
    advanceClock: true,
    simulate: true,
    render: true,
    continueLoop: true,
    still,
  };
}

/** After tab becomes visible again: align sim clock so the next frame has no dt spike. */
export function resumeClockAfterHidden(performanceNowSec) {
  return performanceNowSec;
}
