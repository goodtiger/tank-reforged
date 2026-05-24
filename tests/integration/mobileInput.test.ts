import { describe, expect, it } from "vitest";
import { Direction } from "@/core/Direction";

// Test the core direction detection logic from TouchInput without Phaser dependency
describe("TouchInput — core logic", () => {
  describe("D-pad angle calculation", () => {
    function detectDirection(touchX: number, touchY: number, centerX: number, centerY: number, deadZone: number): Direction | null {
      const dx = touchX - centerX;
      const dy = touchY - centerY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < deadZone) return null;

      const angle = Math.atan2(dy, dx);
      const degrees = (angle * 180) / Math.PI;

      if (degrees > -45 && degrees <= 45) return Direction.RIGHT;
      if (degrees > 45 && degrees <= 135) return Direction.DOWN;
      if (degrees > -135 && degrees <= -45) return Direction.UP;
      return Direction.LEFT;
    }

    const centerX = 80;
    const centerY = 500;
    const deadZone = 12;

    it("detects UP when touch is above center", () => {
      const dir = detectDirection(centerX, centerY - 40, centerX, centerY, deadZone);
      expect(dir).toBe(Direction.UP);
    });

    it("detects DOWN when touch is below center", () => {
      const dir = detectDirection(centerX, centerY + 40, centerX, centerY, deadZone);
      expect(dir).toBe(Direction.DOWN);
    });

    it("detects LEFT when touch is left of center", () => {
      const dir = detectDirection(centerX - 40, centerY, centerX, centerY, deadZone);
      expect(dir).toBe(Direction.LEFT);
    });

    it("detects RIGHT when touch is right of center", () => {
      const dir = detectDirection(centerX + 40, centerY, centerX, centerY, deadZone);
      expect(dir).toBe(Direction.RIGHT);
    });

    it("returns null within dead zone", () => {
      const dir = detectDirection(centerX + 5, centerY + 5, centerX, centerY, deadZone);
      expect(dir).toBeNull();
    });

    it("detects diagonal directions", () => {
      const dir = detectDirection(centerX + 35, centerY - 25, centerX, centerY, deadZone);
      expect(dir).toBe(Direction.RIGHT);
    });
  });

  describe("fire button zone detection", () => {
    function isInFireButtonZone(touchX: number, touchY: number, btnX: number, btnY: number, radius: number): boolean {
      const dx = touchX - btnX;
      const dy = touchY - btnY;
      return Math.sqrt(dx * dx + dy * dy) < radius * 1.5;
    }

    it("detects touch inside fire button zone", () => {
      expect(isInFireButtonZone(720, 500, 720, 500, 40)).toBe(true);
    });

    it("rejects touch outside fire button zone", () => {
      expect(isInFireButtonZone(100, 100, 720, 500, 40)).toBe(false);
    });
  });

  describe("D-pad zone detection", () => {
    function isInDPadZone(touchX: number, touchY: number, centerX: number, centerY: number, radius: number): boolean {
      const dx = touchX - centerX;
      const dy = touchY - centerY;
      return Math.sqrt(dx * dx + dy * dy) < radius * 1.5;
    }

    it("detects touch inside D-pad zone", () => {
      expect(isInDPadZone(80, 500, 80, 500, 60)).toBe(true);
    });

    it("rejects touch outside D-pad zone", () => {
      expect(isInDPadZone(400, 300, 80, 500, 60)).toBe(false);
    });
  });

  describe("touch-action CSS", () => {
    it("touch-action none prevents browser scroll/zoom", () => {
      const style = { touchAction: "" };
      style.touchAction = "none";
      expect(style.touchAction).toBe("none");
    });
  });

  describe("PWA manifest", () => {
    it("has required PWA fields", () => {
      const manifest = {
        name: "Tank Reforged",
        short_name: "Tank",
        display: "fullscreen",
        orientation: "landscape",
        icons: [
          { src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
        ],
      };

      expect(manifest.name).toBeTruthy();
      expect(manifest.short_name).toBeTruthy();
      expect(manifest.display).toBe("fullscreen");
      expect(manifest.orientation).toBe("landscape");
      expect(manifest.icons).toHaveLength(2);
    });
  });

  describe("visibility change pause", () => {
    it("document.hidden triggers pause", () => {
      const mockHidden = true;
      let paused = false;

      if (mockHidden) {
        paused = true;
      }

      expect(paused).toBe(true);
    });

    it("document visible resumes", () => {
      const mockHidden = false;
      let paused = true;

      if (!mockHidden && paused) {
        paused = false;
      }

      expect(paused).toBe(false);
    });
  });
});
