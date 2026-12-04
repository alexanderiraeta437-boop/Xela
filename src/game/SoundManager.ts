"use client";

import { Howl, Howler } from "howler";
import { isWinterEventActive } from "@/lib/winterEvent";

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

const WINTER_RUNNER_BGM_SRC = "/assets/audio/batenavidad.mp3";
const GIFT_CLAIM_BGM_SRC = "/assets/audio/gift_claim_bgm.mp3";
const GIFT_TAP_SFX_SRC = "/assets/audio/gift_tap.mp3";
const GIFT_BURST_SFX_SRC = "/assets/audio/gift_burst.mp3";

export const AUDIO_ASSET_URLS: readonly string[] = Object.values(AUDIO_SOURCES).map(
  (item) => item.src
);

/**
 * Gestor de audio en .mp3 usando Howler.js.
 */
class DueloExtremoSoundManager {
  private howls: Partial<Record<SoundKey, Howl>> = {};
  private howlSrcs: Partial<Record<SoundKey, string>> = {};
  private winterRunnerHowl: Howl | null = null;
  private giftClaimBgmHowl: Howl | null = null;
  private giftTapHowl: Howl | null = null;
  private giftBurstHowl: Howl | null = null;
  private winterRunnerExclusive = false;
  private giftClaimModeActive = false;
  private preWinterDesiredBgm: "none" | "intro" | "lobby" | "battle" = "none";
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

  private resolveAudioSrc(key: SoundKey): string {
    if (key === "lobby_bgm" && isWinterEventActive()) {
      return "/assets/audio/navidad.mp3";
    }
    if (key === "battle_bgm" && isWinterEventActive()) {
      return "/assets/audio/batenavidad.mp3";
    }
    return AUDIO_SOURCES[key].src;
  }

  private ensureHowl(key: SoundKey): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();

    const targetSrc = this.resolveAudioSrc(key);
    const existing = this.howls[key];
    if (existing && this.howlSrcs[key] === targetSrc) return existing;

    if (existing) {
      existing.stop();
      existing.unload();
    }

    const meta = AUDIO_SOURCES[key];
    const baseVolume = meta.kind === "music" ? this.musicVolume : this.sfxVolume;

    const howl = new Howl({
      src: [targetSrc],
      loop: meta.loop,
      volume: this.muted ? 0 : baseVolume,
      preload: true,
      html5: false,
    });

    this.howls[key] = howl;
    this.howlSrcs[key] = targetSrc;
    return howl;
  }

  private ensureWinterRunnerHowl(): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();
    if (this.winterRunnerHowl) return this.winterRunnerHowl;

    const howl = new Howl({
      src: [WINTER_RUNNER_BGM_SRC],
      loop: true,
      volume: this.muted ? 0 : this.musicVolume,
      preload: true,
      html5: false,
    });
    this.winterRunnerHowl = howl;
    return howl;
  }

  private ensureGiftClaimBgmHowl(): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();
    if (this.giftClaimBgmHowl) return this.giftClaimBgmHowl;

    const howl = new Howl({
      src: [GIFT_CLAIM_BGM_SRC],
      loop: true,
      volume: this.getGiftClaimBgmVolume(),
      preload: true,
      html5: false,
    });
    this.giftClaimBgmHowl = howl;
    return howl;
  }

  private getGiftClaimBgmVolume(): number {
    if (this.muted) return 0;
    return Math.min(1, Math.max(0.05, this.musicVolume * 0.42));
  }

  private ensureGiftTapHowl(): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();
    if (this.giftTapHowl) return this.giftTapHowl;

    const howl = new Howl({
      src: [GIFT_TAP_SFX_SRC],
      loop: false,
      volume: this.muted ? 0 : this.sfxVolume,
      preload: true,
      html5: false,
    });
    this.giftTapHowl = howl;
    return howl;
  }

  private ensureGiftBurstHowl(): Howl | null {
    if (typeof window === "undefined") return null;
    this.loadPersistedSettings();
    if (this.giftBurstHowl) return this.giftBurstHowl;

    const howl = new Howl({
      src: [GIFT_BURST_SFX_SRC],
      loop: false,
      volume: this.muted ? 0 : Math.min(1, this.sfxVolume * 1.1),
      preload: true,
      html5: false,
    });
    this.giftBurstHowl = howl;
    return howl;
  }

  /**
   * Activa el modo exclusivo de audio de Carrera Invernal:
   * - Detiene música normal y efectos de sonido.
   * - Reproduce en bucle únicamente `/assets/audio/batenavidad.mp3`.
   */
  public enterWinterRunnerAudio(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();

    if (!this.winterRunnerExclusive) {
      this.preWinterDesiredBgm =
        this.desiredBgm !== "none"
          ? this.desiredBgm
          : this.activeBgm !== "none"
            ? this.activeBgm
            : "lobby";
    }
    this.winterRunnerExclusive = true;
    this.giftClaimModeActive = false;
    this.giftClaimBgmHowl?.stop();

    (["intro", "lobby_bgm", "battle_bgm", "bell", "hit_light", "hit_heavy", "ko_voice"] as SoundKey[]).forEach(
      (k) => {
        this.howls[k]?.stop();
      }
    );

    const winterHowl = this.ensureWinterRunnerHowl();
    if (winterHowl) {
      winterHowl.loop(true);
      winterHowl.volume(this.muted ? 0 : this.musicVolume);
      if (!winterHowl.playing()) {
        winterHowl.play();
      }
    }

    this.activeBgm = "battle";
    this.notify();
  }

  /**
   * Sale del modo exclusivo de Carrera Invernal y restaura la música/efectos normales del lobby.
   */
  public exitWinterRunnerAudio(): void {
    if (typeof window === "undefined") return;
    this.exitGiftClaimAudio();
    if (!this.winterRunnerExclusive) return;

    this.winterRunnerExclusive = false;
    this.winterRunnerHowl?.stop();
    this.activeBgm = "none";

    const restore = this.preWinterDesiredBgm;
    this.preWinterDesiredBgm = "none";

    if (restore === "battle") {
      this.startBattleBgm();
    } else if (restore === "lobby" || restore === "intro") {
      this.startLobbyBgm();
    } else {
      this.notify();
    }
  }

  public isWinterRunnerAudioActive(): boolean {
    return this.winterRunnerExclusive;
  }

  /**
   * Entra a la pantalla de reclamo/apertura de regalos: baja/pausa la pista de carrera
   * y reproduce `gift_claim_bgm.mp3` suavemente de fondo.
   */
  public enterGiftClaimAudio(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    this.giftClaimModeActive = true;
    this.winterRunnerHowl?.stop();

    const bgm = this.ensureGiftClaimBgmHowl();
    if (bgm) {
      bgm.loop(true);
      bgm.volume(this.getGiftClaimBgmVolume());
      if (!bgm.playing()) {
        bgm.play();
      }
    }
  }

  /**
   * Sale de la pantalla de regalos y vuelve a `batenavidad.mp3` si sigue en Carrera Invernal.
   */
  public exitGiftClaimAudio(): void {
    if (typeof window === "undefined") return;
    this.giftClaimModeActive = false;
    this.giftClaimBgmHowl?.stop();

    if (this.winterRunnerExclusive) {
      const winterHowl = this.ensureWinterRunnerHowl();
      if (winterHowl) {
        winterHowl.loop(true);
        winterHowl.volume(this.muted ? 0 : this.musicVolume);
        if (!winterHowl.playing()) {
          winterHowl.play();
        }
      }
    }
  }

  /**
   * Sonido de golpecito repetible cada vez que se toca el regalo.
   */
  public playGiftTap(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    if (this.muted || this.sfxVolume <= 0) return;

    const tap = this.ensureGiftTapHowl();
    if (!tap) return;
    tap.stop();
    tap.volume(this.sfxVolume);
    tap.play();
  }

  /**
   * Sonido de ruptura/explosión cuando el regalo se abre.
   */
  public playGiftBurst(): void {
    if (typeof window === "undefined") return;
    this.loadPersistedSettings();
    if (this.muted || this.sfxVolume <= 0) return;

    const burst = this.ensureGiftBurstHowl();
    if (!burst) return;
    burst.stop();
    burst.volume(Math.min(1, this.sfxVolume * 1.1));
    burst.play();
  }

  /**
   * Actualiza la música de fondo si cambió el estado del evento invernal, sin tocar los efectos de sonido.
   */
  public refreshWinterMusic(): void {
    if (typeof window === "undefined") return;
    if (this.winterRunnerExclusive) return;
    if (this.activeBgm === "lobby") {
      const targetSrc = this.resolveAudioSrc("lobby_bgm");
      if (this.howlSrcs.lobby_bgm !== targetSrc) {
        this.startLobbyBgm();
      }
    } else if (this.activeBgm === "battle") {
      const targetSrc = this.resolveAudioSrc("battle_bgm");
      if (this.howlSrcs.battle_bgm !== targetSrc) {
        this.startBattleBgm();
      }
    }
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
      if (this.giftClaimModeActive) {
        const bgm = this.ensureGiftClaimBgmHowl();
        if (bgm) {
          bgm.volume(this.getGiftClaimBgmVolume());
          if (!bgm.playing()) {
            bgm.play();
          }
        }
        return;
      }
      if (this.winterRunnerExclusive) {
        const winterHowl = this.ensureWinterRunnerHowl();
        if (winterHowl) {
          winterHowl.volume(this.musicVolume);
          if (!winterHowl.playing()) {
            winterHowl.play();
          }
        }
        return;
      }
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

  public playIntro(): void {
    if (typeof window === "undefined") return;
    if (this.winterRunnerExclusive) return;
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

  public playIntroThenLobby(): void {
    if (typeof window === "undefined") return;
    if (this.winterRunnerExclusive) return;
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

  public startLobbyBgm(): void {
    if (typeof window === "undefined") return;
    if (this.winterRunnerExclusive) {
      this.preWinterDesiredBgm = "lobby";
      return;
    }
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

  public startBattleBgm(): void {
    if (typeof window === "undefined") return;
    if (this.winterRunnerExclusive) return;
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
    if (this.winterRunnerExclusive) return;
    this.loadPersistedSettings();
    if (this.muted || this.sfxVolume <= 0) return;

    const howl = this.ensureHowl(key);
    if (!howl) return;
    howl.volume(this.sfxVolume);
    howl.play();
  }

  public playBell(): void {
    this.playSfx("bell");
  }

  public playHitLight(): void {
    this.playSfx("hit_light");
  }

  public playHitHeavy(): void {
    this.playSfx("hit_heavy");
  }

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
    this.winterRunnerHowl?.volume(muted ? 0 : this.musicVolume);
    this.giftClaimBgmHowl?.volume(this.getGiftClaimBgmVolume());
    (["bell", "hit_light", "hit_heavy", "ko_voice"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(muted ? 0 : this.sfxVolume);
    });
    this.giftTapHowl?.volume(muted ? 0 : this.sfxVolume);
    this.giftBurstHowl?.volume(muted ? 0 : Math.min(1, this.sfxVolume * 1.1));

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
    this.winterRunnerHowl?.volume(this.muted ? 0 : this.musicVolume);
    this.giftClaimBgmHowl?.volume(this.getGiftClaimBgmVolume());
    this.savePersistedSettings();
    this.notify();
  }

  public setSfxVolume(volume: number): void {
    this.loadPersistedSettings();
    this.sfxVolume = Math.min(1, Math.max(0, volume));
    (["bell", "hit_light", "hit_heavy", "ko_voice"] as SoundKey[]).forEach((k) => {
      this.howls[k]?.volume(this.muted ? 0 : this.sfxVolume);
    });
    this.giftTapHowl?.volume(this.muted ? 0 : this.sfxVolume);
    this.giftBurstHowl?.volume(mutedToVol(this.muted, Math.min(1, this.sfxVolume * 1.1)));
    this.savePersistedSettings();
    this.notify();
  }
}

function mutedToVol(muted: boolean, vol: number): number {
  return muted ? 0 : vol;
}

export const soundManager = new DueloExtremoSoundManager();
export default soundManager;
