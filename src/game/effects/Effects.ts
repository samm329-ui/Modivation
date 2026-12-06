import Phaser from "phaser";
import { SeededRandom } from "../systems/SeededRandom";

/** Generate small procedural textures used by burst effects (no external assets). */
export function ensureEffectTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists("fx-shard")) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xf97316, 1);
    g.fillTriangle(2, 14, 14, 2, 16, 16);
    g.generateTexture("fx-shard", 18, 18);
    g.clear();
    g.lineStyle(4, 0xffffff, 1);
    g.strokeCircle(16, 16, 13);
    g.generateTexture("fx-ring", 32, 32);
    g.clear();
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(60, 14, 118, 26);
    g.generateTexture("fx-shadow", 120, 28);
    g.destroy();
  }
}

/**
 * Lightweight visual effects: balloon burst (compress → expand → shards +
 * ring) and floating score popups.
 * Correction pass: falling promise cards were removed entirely — reveals are
 * now a compact text ticker in the DOM layer only, never a card in gameplay.
 */
export class Effects {
  private readonly rng = new SeededRandom(1234567);

  constructor(
    private scene: Phaser.Scene,
    private reducedMotion: boolean,
  ) {}

  burst(
    balloonImage: Phaser.GameObjects.Image,
    x: number,
    y: number,
    onDone: () => void,
  ): void {
    const scene = this.scene;
    const baseScaleX = balloonImage.scaleX;
    const baseScaleY = balloonImage.scaleY;
    balloonImage.clearTint();
    balloonImage.setDepth(26);

    const ring = scene.add.image(x, y, "fx-ring").setDepth(27).setAlpha(0.95);
    const ringScale = balloonImage.displayWidth / 32;
    ring.setScale(ringScale * 0.5);
    scene.tweens.add({
      targets: ring,
      scaleX: ringScale * 1.5,
      scaleY: ringScale * 1.5,
      alpha: 0,
      duration: 300,
      ease: "Quad.easeOut",
      onComplete: () => ring.destroy(),
    });

    if (!this.reducedMotion) {
      const count = 11;
      for (let i = 0; i < count; i++) {
        const shard = scene.add
          .image(x, y, "fx-shard")
          .setDepth(27)
          .setTint(i % 3 === 0 ? 0xffd23f : 0xf97316)
          .setScale(this.rng.range(0.7, 1.5));
        const ang = this.rng.range(0, Math.PI * 2);
        const dist = this.rng.range(46, 105);
        scene.tweens.add({
          targets: shard,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist + 26,
          rotation: this.rng.range(-4, 4),
          alpha: 0,
          duration: this.rng.range(260, 440),
          ease: "Quad.easeOut",
          onComplete: () => shard.destroy(),
        });
      }
    }

    scene.tweens.add({
      targets: balloonImage,
      scaleX: baseScaleX * 0.84,
      scaleY: baseScaleY * 1.13,
      duration: 60,
      ease: "Quad.easeOut",
      onComplete: () => {
        scene.tweens.add({
          targets: balloonImage,
          scaleX: baseScaleX * 1.22,
          scaleY: baseScaleY * 0.82,
          alpha: 0,
          duration: 90,
          ease: "Quad.easeIn",
          onComplete: () => onDone(),
        });
      },
    });
  }

  scorePopup(x: number, y: number, award: number, multiplier: number): void {
    const scene = this.scene;
    const big = multiplier >= 3;
    const text = scene.add
      .text(x, y, `+${award}`, {
        fontFamily: "Arial, sans-serif",
        fontSize: big ? "40px" : "30px",
        fontStyle: "900",
        color: multiplier > 1 ? "#ffd23f" : "#ffffff",
        stroke: "#7c2d12",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(30);
    scene.tweens.add({
      targets: text,
      y: y - 64,
      alpha: 0,
      scaleX: 1.12,
      scaleY: 1.12,
      duration: 780,
      ease: "Quad.easeOut",
      onComplete: () => text.destroy(),
    });
    if (multiplier > 1) {
      const sub = scene.add
        .text(x, y + 30, `COMBO ×${multiplier}`, {
          fontFamily: "Arial, sans-serif",
          fontSize: "17px",
          fontStyle: "900",
          color: "#ffd23f",
          stroke: "#7c2d12",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(30);
      scene.tweens.add({
        targets: sub,
        y: y + 2,
        alpha: 0,
        duration: 780,
        ease: "Quad.easeOut",
        onComplete: () => sub.destroy(),
      });
    }
  }

  update(_deltaMs: number): void {
    // Tween-driven effects need no per-frame updates.
  }

  clearAll(): void {
    // Tween-driven effects clean themselves up; balloon images belong to BalloonManager.
  }

  destroy(): void {}
}
