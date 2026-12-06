import Phaser from "phaser";
import type { RahulRig } from "./RahulRig";
import {
  DRAW_HAND_PULLED,
  DRAW_HAND_READY,
  DRAW_HAND_RELEASED,
} from "./CharacterLayout";

export type AnimatorState = "READY" | "DRAW" | "RELEASE" | "RECOVER";

export interface ShotRequest {
  /** Current target position (world). Called at draw start and at release. */
  getTarget: () => { x: number; y: number };
  /** Invoked at the release instant with origin + aim angle. */
  onRelease: (origin: Phaser.Math.Vector2, angle: number) => void;
}

interface PoseState {
  aim: number;
  wx: number;
  wy: number;
  release: number;
}

/**
 * Character animation state machine (READY → DRAW → RELEASE → RECOVER) over
 * the IK rig. Every frame is a pure function of the pose object below —
 * rotations never accumulate, so after any number of shots the character
 * returns to exactly the reference pose.
 *
 *   READY    hand at anchor, arrow nocked, string drawn (base pose)
 *   DRAW     hand pulls back 16px, string tautens, bow aims (150 ms)
 *   RELEASE  arrow detaches, string snaps to rest, hand follows through (70 ms)
 *   RECOVER  hand/string return to anchor, next arrow nocked (180 ms)
 */
export class RahulAnimator {
  state: AnimatorState = "READY";
  private queue: ShotRequest[] = [];
  private current: ShotRequest | null = null;
  private pose: PoseState = { aim: 0, wx: DRAW_HAND_READY.x, wy: DRAW_HAND_READY.y, release: 0 };
  onShootSound: (() => void) | null = null;

  constructor(
    private scene: Phaser.Scene,
    private rig: RahulRig,
  ) {
    this.applyNow();
  }

  get busy(): boolean {
    return this.state !== "READY" || this.queue.length > 0;
  }
  get queuedCount(): number {
    return this.queue.length + (this.current ? 1 : 0);
  }

  private applyNow(): void {
    this.rig.applyPose({
      aimDelta: this.pose.aim,
      hand: { x: this.pose.wx, y: this.pose.wy },
      releaseFactor: this.pose.release,
    });
  }

  requestShot(request: ShotRequest): boolean {
    if (this.queue.length + (this.current ? 1 : 0) >= 4) return false;
    this.queue.push(request);
    this.pump();
    return true;
  }

  private pump(): void {
    if (this.state !== "READY" || this.current || this.queue.length === 0) return;
    const item = this.queue.shift() as ShotRequest;
    this.current = item;
    this.state = "DRAW";
    const target = item.getTarget();
    const aim = this.rig.aimDeltaFor(target.x, target.y);
    this.scene.tweens.add({
      targets: this.pose,
      aim,
      wx: DRAW_HAND_PULLED.x,
      wy: DRAW_HAND_PULLED.y,
      release: 0,
      duration: 150,
      ease: "Sine.easeOut",
      onUpdate: () => this.applyNow(),
      onComplete: () => this.release(),
    });
  }

  private release(): void {
    if (!this.current) return;
    this.state = "RELEASE";
    const item = this.current;
    // Final aim correction against the (possibly moved) target.
    const target = item.getTarget();
    const aim = this.rig.aimDeltaFor(target.x, target.y);
    this.pose.aim = aim;
    this.rig.setNockedVisible(false);
    const origin = this.rig.getReleasePoint(aim);
    this.onShootSound?.();
    item.onRelease(origin, aim);
    this.rig.recoil(this.scene);

    this.scene.tweens.add({
      targets: this.pose,
      aim: aim + 0.045, // visible follow-through kick as the string snaps
      wx: DRAW_HAND_RELEASED.x,
      wy: DRAW_HAND_RELEASED.y,
      release: 1,
      duration: 70,
      ease: "Quad.easeOut",
      onUpdate: () => this.applyNow(),
      onComplete: () => this.recover(),
    });
  }

  private recover(): void {
    this.state = "RECOVER";
    this.scene.tweens.add({
      targets: this.pose,
      aim: 0,
      wx: DRAW_HAND_READY.x,
      wy: DRAW_HAND_READY.y,
      release: 0,
      duration: 180,
      ease: "Sine.easeInOut",
      onUpdate: () => this.applyNow(),
      onComplete: () => {
        this.rig.setNockedVisible(true);
        this.state = "READY";
        this.current = null;
        this.applyNow();
        this.pump();
      },
    });
  }

  /** Hard reset (game restart): exact reference pose, no residual transforms. */
  reset(): void {
    this.scene.tweens.killTweensOf(this.pose);
    this.queue = [];
    this.current = null;
    this.state = "READY";
    this.pose = { aim: 0, wx: DRAW_HAND_READY.x, wy: DRAW_HAND_READY.y, release: 0 };
    this.rig.setNockedVisible(true);
    this.applyNow();
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.pose);
    this.queue = [];
    this.current = null;
  }
}
