/**
 * Adaptador sin sintetizadores que redirige todas las llamadas de audio
 * hacia SoundManager (Howler.js con archivos .mp3 reales en public/assets/audio/).
 */
import { soundManager, type SoundSettingsState } from "@/game/SoundManager";

export type MusicMode = "none" | "dashboard" | "battle";

export interface BattleAudioState {
  muted: boolean;
  volume: number;
  musicActive: boolean;
  musicMode: MusicMode;
}

function mapState(state: SoundSettingsState): BattleAudioState {
  return {
    muted: state.muted,
    volume: state.sfxVolume,
    musicActive: state.activeBgm !== "none",
    musicMode:
      state.activeBgm === "battle"
        ? "battle"
        : state.activeBgm === "lobby" || state.activeBgm === "intro"
          ? "dashboard"
          : "none",
  };
}

export function playRoundBell(): void {
  soundManager.playBell();
}

export function startDashboardMusic(): void {
  soundManager.startLobbyBgm();
}

export function stopDashboardMusic(): void {
  soundManager.stopLobbyBgm();
}

export function startBattleMusic(): void {
  soundManager.startBattleBgm();
}

export function stopBattleMusic(): void {
  soundManager.stopBattleBgm();
}

export function playLightHit(): void {
  soundManager.playHitLight();
}

export function playHeavyHit(): void {
  soundManager.playHitHeavy();
}

export function playSpecialAttack(): void {
  soundManager.playKoVoice();
}

export function playKoVoice(): void {
  soundManager.playKoVoice();
}

export function playBlock(): void {
  soundManager.playHitLight();
}

export function isMuted(): boolean {
  return soundManager.getState().muted;
}

export function setMuted(muted: boolean): void {
  soundManager.setMuted(muted);
}

export function toggleMute(): boolean {
  return soundManager.toggleMute();
}

export function getVolume(): number {
  return soundManager.getState().sfxVolume;
}

export function setVolume(volume: number): void {
  soundManager.setSfxVolume(volume);
}

export function unlockBattleAudio(): void {
  soundManager.unlock();
}

export function subscribeAudioState(
  listener: (state: BattleAudioState) => void
): () => void {
  return soundManager.subscribe((s) => listener(mapState(s)));
}

export function cleanupBattleAudio(): void {
  soundManager.stopBattleBgm();
}

export default soundManager;
