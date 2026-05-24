import { describe, expect, it } from "vitest";
import { CANVAS_HEIGHT, CANVAS_WIDTH, GAME_HEIGHT, GAME_WIDTH, HUD_HEIGHT } from "@/config/phaser";

describe("phaser config constants", () => {
  it("uses 832x880 canvas with 832 game area and 48 HUD", () => {
    expect(GAME_WIDTH).toBe(832);
    expect(GAME_HEIGHT).toBe(832);
    expect(HUD_HEIGHT).toBe(48);
    expect(CANVAS_WIDTH).toBe(832);
    expect(CANVAS_HEIGHT).toBe(GAME_HEIGHT + HUD_HEIGHT);
  });
});
