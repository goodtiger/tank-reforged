/**
 * KeyboardInput — wraps Phaser's keyboard API.
 * Maps key codes to game actions. Pure wrapper with no game logic.
 */

import Phaser from "phaser";

export type Action = "up" | "down" | "left" | "right" | "fire" | "pause";

/**
 * Wraps Phaser's keyboard plugin to track which actions are currently pressed.
 */
export class KeyboardInput {
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private wKey: Phaser.Input.Keyboard.Key;
  private aKey: Phaser.Input.Keyboard.Key;
  private sKey: Phaser.Input.Keyboard.Key;
  private dKey: Phaser.Input.Keyboard.Key;
  private jKey: Phaser.Input.Keyboard.Key;
  private spaceKey: Phaser.Input.Keyboard.Key;
  private pKey: Phaser.Input.Keyboard.Key;
  private escKey: Phaser.Input.Keyboard.Key;

  constructor(scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard as Phaser.Input.Keyboard.KeyboardPlugin;

    this.cursors = keyboard.createCursorKeys();
    this.wKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.aKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.sKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.dKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.jKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J);
    this.spaceKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.pKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    this.escKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
  }

  /** Check if a specific action key is currently pressed. */
  isDown(action: Action): boolean {
    switch (action) {
      case "up":
        return this.cursors.up.isDown || this.wKey.isDown;
      case "down":
        return this.cursors.down.isDown || this.sKey.isDown;
      case "left":
        return this.cursors.left.isDown || this.aKey.isDown;
      case "right":
        return this.cursors.right.isDown || this.dKey.isDown;
      case "fire":
        return this.jKey.isDown || this.spaceKey.isDown;
      case "pause":
        return this.pKey.isDown || this.escKey.isDown;
    }
  }

  /** Check if a specific action key was just pressed (single event, not held). */
  isJustDown(action: Action): boolean {
    switch (action) {
      case "up":
        return (
          Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
          Phaser.Input.Keyboard.JustDown(this.wKey)
        );
      case "down":
        return (
          Phaser.Input.Keyboard.JustDown(this.cursors.down) ||
          Phaser.Input.Keyboard.JustDown(this.sKey)
        );
      case "left":
        return (
          Phaser.Input.Keyboard.JustDown(this.cursors.left) ||
          Phaser.Input.Keyboard.JustDown(this.aKey)
        );
      case "right":
        return (
          Phaser.Input.Keyboard.JustDown(this.cursors.right) ||
          Phaser.Input.Keyboard.JustDown(this.dKey)
        );
      case "fire":
        return (
          Phaser.Input.Keyboard.JustDown(this.jKey) || Phaser.Input.Keyboard.JustDown(this.spaceKey)
        );
      case "pause":
        return (
          Phaser.Input.Keyboard.JustDown(this.pKey) || Phaser.Input.Keyboard.JustDown(this.escKey)
        );
    }
  }

  /** Clear any just-down state (call after processing each frame). */
  clearJustDown(): void {
    Phaser.Input.Keyboard.JustUp(this.cursors.up);
    Phaser.Input.Keyboard.JustUp(this.cursors.down);
    Phaser.Input.Keyboard.JustUp(this.cursors.left);
    Phaser.Input.Keyboard.JustUp(this.cursors.right);
    Phaser.Input.Keyboard.JustUp(this.wKey);
    Phaser.Input.Keyboard.JustUp(this.aKey);
    Phaser.Input.Keyboard.JustUp(this.sKey);
    Phaser.Input.Keyboard.JustUp(this.dKey);
    Phaser.Input.Keyboard.JustUp(this.jKey);
    Phaser.Input.Keyboard.JustUp(this.spaceKey);
    Phaser.Input.Keyboard.JustUp(this.pKey);
    Phaser.Input.Keyboard.JustUp(this.escKey);
  }
}
