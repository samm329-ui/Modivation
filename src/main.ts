import "./style.css";
import Phaser from "phaser";
import { BootScene } from "./game/scenes/BootScene";
import { GameScene } from "./game/scenes/GameScene";
import { AppController } from "./ui/AppController";
import { installViewportLock } from "./ui/ViewportLock";
import { sceneHandoff } from "./game/hooks";

/**
 * Modi Promise Pop entry point.
 * Creates exactly one Phaser instance (replay reuses it) and one DOM
 * AppController. The rig test is available as ?rigtest=1.
 */
const params = new URLSearchParams(location.search);
const rigTest = params.has("rigtest");
const reducedMotion =
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const getGameScene = (): GameScene | null => {
  const game = (window as unknown as { __mppGame?: Phaser.Game }).__mppGame;
  if (!game) return null;
  return (game.scene.getScene("Game") as GameScene) ?? null;
};

const controller = new AppController(getGameScene);

// Pin #app to the visual viewport before Phaser measures it: OEM browsers can
// apply their own page zoom, leaving the layout viewport larger than what the
// user actually sees (cut-off character legs on Vivo's default browser, …).
const appRoot = document.getElementById("app");
if (appRoot) installViewportLock(appRoot);

// Hand hooks/flags to the scenes BEFORE creating the game (Phaser auto-starts
// the Boot scene immediately; callbacks would race it).
sceneHandoff.hooks = controller.hooks;
sceneHandoff.rigTest = rigTest;
sceneHandoff.reducedMotion = reducedMotion;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game-root",
  backgroundColor: "#0b2a5b",
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: "100%",
    height: "100%",
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  fps: { target: 60 },
  render: { antialias: true, pixelArt: false },
  scene: [BootScene, GameScene],
});

(window as unknown as { __mppGame?: Phaser.Game }).__mppGame = game;
