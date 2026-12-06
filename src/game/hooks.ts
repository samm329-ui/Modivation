import type { SceneHooks } from "./GameBridge";

/**
 * Module-level hand-off set by main.ts BEFORE the Phaser.Game is created,
 * so Boot/Game scenes can read the DOM controller's hooks deterministically
 * (Phaser auto-starts the first scene before any callback could pass data).
 */
export const sceneHandoff: {
  hooks: SceneHooks | null;
  rigTest: boolean;
  reducedMotion: boolean;
} = {
  hooks: null,
  rigTest: false,
  reducedMotion: false,
};
