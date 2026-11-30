"use client";

import { Howl, Howler } from "howler";

export type SoundKey =
  | "intro"
  | "lobby_bgm"
  | "bell"
  | "battle_bgm"
  | "hit_light"
  | "hit_heavy"
  | "ko_voice";

export interface SoundSettingsState {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  activeBgm: "none" | "intro" | "lobby" | "battle";
}

const AUDIO_STORAGE_KEY = "duelo_extremo_audio_settings";

const AUDIO_SOURCES: Record<
  SoundKey,
  { src: string; loop: boolean; kind: "music" | "sfx" }
> = {
  intro: { src: "/assets/audio/intro.mp3", loop: false, kind: "music" },
  lobby_bgm: { src: "/assets/audio/lobby_bgm.mp3", loop: true, kind: "music" },
  bell: { src: "/assets/audio/bell.mp3", loop: false, kind: "sfx" },
  battle_bgm: { src: "/assets/audio/battle_bgm.mp3", loop: true, kind: "music" },
  hit_light: { src: "/assets/audio/hit_light.mp3", loop: false, kind: "sfx" },
  hit_heavy: { src: "/assets/audio/hit_heavy.mp3", loop: false, kind: "sfx" },
  ko_voice: { src: "/assets/audio/ko_voice.mp3", loop: false, kind: "sfx" },
};

export const AUDIO_ASSET_URLS: readonly string[] = Object.values(AUDIO_SOURCES).map(
  (item) => item.src
);

/**
 * Gestor 100% real de audio en .mp3 usando Howler.js (sin sintetizadores).
 */
class DueloExtremoSoundManager {
  private howls: Partial<Record<SoundKey, Howl>> = {};
  private muted = false;
  private musicVolume = 0.55;
  private sfxVolume = 0.85;
  private activeBgm: "none" | "intro" | "lobby" | "battle" = "none";
  private desiredBgm: "none" | "intro" | "lobby" | "battle" = "none";
  private introPlayed = false;
  private listeners = new Set<(state: SoundSettingsState) => void>();
  private initializedSettings = false;

  private loadPersistedSettings(): void {
    if (this.initializedSettings || typeof window === "undefined") return;
    this.initializedSettings = true;
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        muted: boolean;
        musicVolume: number;
        sfxVolume: number;
      }>;
      if (typeof parsed.muted === "boolean") {
        this.muted = parsed.muted;
      }
      if (typeof parsed.musicVolume === "number" && Number.isFinite(parsed.musicVolume)) {
        this.musicVolume = Math.min(1, Math.max(0, parsed.musicVolume));
      }
      if (typeof parsed.sfxVolume === "number" && Number.isFinite(parsed.sfxVolume)) {
        this.sfxVolume = Math.min(1, Math.max(0, parsed.sfxVolume));
      }
      Howler.mute(this.muted);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  private savePersistedSettings(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(
        AUDIO_STORAGE_KEY,
        JSON.stringify({
          muted: this.muted,
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume,
        })
      );
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  private notify(): void {
    const state = this.getState();
    for (const cb of this.listeners) {
      cb(state);
    }
  }

  private ensureHowl(key: SoundKey): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();

    const existing = this.howls[key];
    if (existing) return existing;

    const meta = AUDIO_SOURCES[key];
    const baseVolume = meta.kind === "music" ? this.musicVolume : this.sfxVolume;

    const howl = new Howl({
      src: [meta.src],
      loop: meta.loop,
      volume: this.muted ? 0 : baseVolume,
      preload: true,
      html5: false,
    });

    this.howls[key] = howl;
    return howl;
  }

  public getState(): SoundSettingsState {
    this.loadPersistedSettings();
    return {
      muted: this.muted,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      activeBgm: this.activeBgm,
    };
  }

  public subscribe(listener: (state: SoundSettingsState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public unlock(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    try {
      if (Howler.ctx && Howler.ctx.state === "suspended") {
        void Howler.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignorar si AudioContext aún no está listo
    }

    if (!this.muted) {
      if (this.desiredBgm === "intro" && !this.introPlayed) {
        this.playIntro();
      } else if (this.desiredBgm === "lobby" && this.activeBgm !== "lobby") {
        this.startLobbyBgm();
      } else if (this.desiredBgm === "battle" && this.activeBgm !== "battle") {
        this.startBattleBgm();
      }
    }
  }

  /**
   * Precarga los 7 archivos .mp3 reales reportando progreso de 0 a 7.
   */
  public preloadAll(
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    if (typeof window === "undefined") return Promise.resolve();
    const keys = Object.keys(AUDIO_SOURCES) as SoundKey[];
    const total = keys.length;
    let completed = 0;

    return new Promise((resolve) => {
      let resolved = false;
      const finish = () => {
        if (resolved) return;
        resolved = true;
        resolve();
      };

      const markOneDone = () => {
        completed = Math.min(total, completed + 1);
        onProgress?.(completed, total);
        if (completed >= total) {
          finish();
        }
      };

      const safetyTimer = setTimeout(() => {
        onProgress?.(total, total);
        finish();
      }, 6500);

      keys.forEach((key) => {
        const howl = this.ensureHowl(key);
        if (!howl) {
          markOneDone();
          return;
        }
        if (howl.state() === "loaded") {
          markOneDone();
          return;
        }

        let settled = false;
        const doneOnce = () => {
          if (settled) return;
          settled = true;
          markOneDone();
          if (completed >= total) {
            clearTimeout(safetyTimer);
          }
        };

        howl.once("load", doneOnce);
        howl.once("loaderror", doneOnce);
        if (howl.state() === "unloaded") {
          howl.load();
        }
      });
    });
  }

  /**
   * Reproduce intro.mp3 una sola vez al iniciar la pantalla de carga.
   * Si el navegador bloquea el autoplay, queda listo para reproducirse al primer toque.
   */
  public playIntro(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();

    if (this.introPlayed) return;
    this.desiredBgm = "intro";

    const intro = this.ensureHowl("intro");
    if (!intro) return;

    this.howls.battle_bgm?.stop();
    this.howls.lobby_bgm?.stop();
    intro.stop();
    intro.volume(this.muted ? 0 : this.musicVolume);
    this.activeBgm = "intro";
    this.introPlayed = true;
    this.notify();

    intro.once("end", () => {
      if (this.desiredBgm === "intro") {
        this.activeBgm = "none";
        this.notify();
      } else if (this.desiredBgm === "lobby") {
        this.startLobbyBgm();
      }
    });

    intro.once("playerror", () => {
      this.activeBgm = "none";
      this.introPlayed = false;
      this.notify();
    });

    intro.play();
  }

  /**
   * Reproduce intro.mp3 (si aún no sonó) y al terminar pasa a lobby_bgm.mp3 en bucle.
   */
  public playIntroThenLobby(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    this.desiredBgm = "lobby";

    const intro = this.ensureHowl("intro");
    if (intro && intro.playing()) {
      intro.once("end", () => {
        if (this.desiredBgm === "lobby") {
          this.startLobbyBgm();
        }
      });
      return;
    }

    this.startLobbyBgm();
  }

  /**
   * Inicia lobby_bgm.mp3 en bucle infinito (loop: true) para dashboard y menús.
   */
  public startLobbyBgm(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    this.desiredBgm = "lobby";
    this.stopBattleBgm();

    const lobby = this.ensureHowl("lobby_bgm");
    if (!lobby) return;

    const intro = this.howls.intro;
    if (intro && intro.playing()) {
      intro.stop();
    }

    lobby.loop(true);
    lobby.volume(this.muted ? 0 : this.musicVolume);

    if (!lobby.playing()) {
      lobby.once("playerror", () => {
        this.activeBgm = "none";
      });
      lobby.play();
    }

    this.activeBgm = "lobby";
    this.notify();
  }

  public stopLobbyBgm(): void {
    if (this.desiredBgm === "lobby" || this.desiredBgm === "intro") {
      this.desiredBgm = "none";
    }
    this.howls.intro?.stop();
    this.howls.lobby_bgm?.stop();
    if (this.activeBgm === "lobby" || this.activeBgm === "intro") {
      this.activeBgm = "none";
      this.notify();
    }
  }

  /**
   * Detiene lobby_bgm.mp3 e inicia battle_bgm.mp3 en bucle infinito (loop: true) en pelea.
   */
  public startBattleBgm(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    this.desiredBgm = "battle";
    this.howls.intro?.stop();
    this.howls.lobby_bgm?.stop();

    const battle = this.ensureHowl("battle_bgm");
    if (!battle) return;

    battle.loop(true);
    battle.volume(this.muted ? 0 : this.musicVolume);

    if (!battle.playing()) {
      battle.once("playerror", () => {
        this.activeBgm = "none";
      });
      battle.play();
    }

    this.activeBgm = "battle";
    this.notify();
  }

  public stopBattleBgm(): void {
    if (this.desiredBgm === "battle") {
      this.desiredBgm = "none";
    }
    this.howls.battle_bgm?.stop();
    if (this.activeBgm === "battle") {
      this.activeBgm = "none";
      this.notify();
    }
  }

  private playSfx(key: "bell" | "hit_light" | "hit_heavy" | "ko_voice"): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    if (this.muted || this.sfxVolume <= 0) return;

    const howl = this.ensureHowl(key);
    if (!howl) return;
    howl.volume(this.sfxVolume);
    howl.play();
  }

  /** Campana al pulsar "Jugar 1 vs 1" y al iniciar cada ronda (bell.mp3). */
  public playBell(): void {
    this.playSfx("bell");
  }

  /** Golpe ligero (hit_light.mp3). */
  public playHitLight(): void {
    this.playSfx("hit_light");
  }

  /** Golpe fuerte (hit_heavy.mp3). */
  public playHitHeavy(): void {
    this.playSfx("hit_heavy");
  }

  /** K.O. / Especial (ko_voice.mp3): al pulsar K.O. y al derrotar al oponente en una ronda. */
  public playKoVoice(): void {
    this.playSfx("ko_voice");
  }

  public setMuted(muted: boolean): void {
    this.loadPersistedSettings();
    this.muted = muted;
    Howler.mute(muted);

    (["intro", "lobby_bgm", "battle_bgm"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(muted ? 0 : this.musicVolume);
    });
    (["bell", "hit_light", "hit_heavy", "ko_voice"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(muted ? 0 : this.sfxVolume);
    });

    this.savePersistedSettings();
    this.notify();

    if (!muted) {
      this.unlock();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicVolume(volume: number): void {
    this.loadPersistedSettings();
    this.musicVolume = Math.min(1, Math.max(0, volume));
    (["intro", "lobby_bgm", "battle_bgm"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(this.muted ? 0 : this.musicVolume);
    });
    this.savePersistedSettings();
    this.notify();
  }

  public setSfxVolume(volume: number): void {
    this.loadPersistedSettings();
    this.sfxVolume = Math.min(1, Math.max(0, volume));
    (["bell", "hit_light", "hit_heavy", "ko_voice"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(this.muted ? 0 : this.sfxVolume);
    });
    this.savePersistedSettings();
    this.notify();
  }
}

export const soundManager = new DueloExtremoSoundManager();
export default soundManager;
