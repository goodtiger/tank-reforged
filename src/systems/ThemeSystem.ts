import { GameEvent, off, on } from "@/systems/EventBus";

export type ThemeName = "neon" | "classic";

type ThemePalette = Readonly<Record<string, string>>;

const NEON_PALETTE: ThemePalette = {
  "--tr-color-background": "#0a0a0f",
  "--tr-color-panel": "#111827",
  "--tr-color-panel-deep": "#05070c",
  "--tr-color-text": "#e5e7eb",
  "--tr-color-muted": "#7b8497",
  "--tr-color-gold": "#ffcc00",
  "--tr-color-orange": "#ff6b00",
  "--tr-color-blue": "#00f2ff",
  "--tr-color-green": "#33ff66",
  "--tr-color-red": "#ff4444",
  "--tr-shadow-glow-gold": "0 0 18px rgba(255, 204, 0, 0.55)",
  "--tr-shadow-glow-orange": "0 0 22px rgba(255, 107, 0, 0.5)",
  "--tr-shadow-glow-blue": "0 0 24px rgba(0, 242, 255, 0.48)",
};

const CLASSIC_PALETTE: ThemePalette = {
  "--tr-color-background": "#000000",
  "--tr-color-panel": "#1f1f1f",
  "--tr-color-panel-deep": "#0b0b0b",
  "--tr-color-text": "#f8f8f8",
  "--tr-color-muted": "#a0a0a0",
  "--tr-color-gold": "#f8d830",
  "--tr-color-orange": "#e06018",
  "--tr-color-blue": "#5878f8",
  "--tr-color-green": "#58d854",
  "--tr-color-red": "#d82800",
  "--tr-shadow-glow-gold": "none",
  "--tr-shadow-glow-orange": "none",
  "--tr-shadow-glow-blue": "none",
};

interface SettingChangedPayload {
  key?: string;
  name?: string;
  value?: unknown;
}

export class ThemeSystem {
  private currentTheme: ThemeName = "neon";
  private readonly settingChangedHandler = (payload?: unknown): void => {
    this.handleSettingChanged(payload);
  };

  init(): void {
    this.setTheme(this.currentTheme);
    on(GameEvent.SETTING_CHANGED, this.settingChangedHandler);
  }

  setTheme(theme: ThemeName): void {
    this.currentTheme = theme;

    if (theme === "neon") {
      this.applyNeonTheme();
      return;
    }

    this.applyClassicTheme();
  }

  getCurrentTheme(): string {
    return this.currentTheme;
  }

  applyNeonTheme(): void {
    this.applyPalette(NEON_PALETTE);
    document.documentElement.dataset.theme = "neon";
  }

  applyClassicTheme(): void {
    this.applyPalette(CLASSIC_PALETTE);
    document.documentElement.dataset.theme = "classic";
  }

  destroy(): void {
    off(GameEvent.SETTING_CHANGED, this.settingChangedHandler);
  }

  private handleSettingChanged(payload?: unknown): void {
    const setting = payload as SettingChangedPayload | undefined;
    const settingName = setting?.key ?? setting?.name;

    if (!setting || settingName !== "theme") return;
    if (setting.value !== "neon" && setting.value !== "classic") return;

    this.setTheme(setting.value);
  }

  private applyPalette(palette: ThemePalette): void {
    const style = document.documentElement.style;

    for (const [token, value] of Object.entries(palette)) {
      style.setProperty(token, value);
    }
  }
}
