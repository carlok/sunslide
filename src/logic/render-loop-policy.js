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
 * The title / game-over orbit is slow (0.12 rad/s) and runs behind a menu card: 30 fps looks the same
 * and halves the GPU work (bloom included) while a phone sits on the title. A few ms of slack so 60 Hz
 * rAF jitter still lands every other frame.
 */
export const TITLE_FRAME_MS = 1000 / 30;
const TITLE_FRAME_SLACK_MS = 4;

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
    sinceRenderMs = Infinity,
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

  if (
    (gameState === 'title' || gameState === 'over') &&
    !tilesAnimating &&
    sinceRenderMs < TITLE_FRAME_MS - TITLE_FRAME_SLACK_MS
  ) {
    // Skip this rAF entirely; the next rendered frame's dt covers the skipped time.
    return {
      advanceClock: false,
      simulate: false,
      render: false,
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
