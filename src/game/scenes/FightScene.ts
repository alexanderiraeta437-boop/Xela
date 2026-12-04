import * as Phaser from "phaser";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ATTACK_DATA,
  GRAVITY,
  GROUND_Y,
  ROUND_DURATION_SECONDS,
  SPECIAL_ENERGY_COST,
  isAttackAction,
  type MatchRuntimeConfig,
} from "@/game/config";
import { getCharacterById } from "@/constants/characters";
import { FighterEntity } from "@/game/characters/FighterEntity";
import { CombatSystem } from "@/game/systems/CombatSystem";
import { AISystem } from "@/game/systems/AISystem";
import { MultiplayerSyncSystem } from "@/game/systems/MultiplayerSyncSystem";
import { finishRoom, subscribeRoom, syncRoomRoundResult } from "@/lib/rtdb";
import { soundManager } from "@/game/SoundManager";

/**
 * Escena principal de combate 2D side-view 1 vs 1 al mejor de 3 rondas:
 * gana el primero en llegar a 2 victorias (2-0 termina directo; Ronda 3 solo si empatan 1-1).
 */
export class FightScene extends Phaser.Scene {
  private runtimeConfig!: MatchRuntimeConfig;
  private localFighter!: FighterEntity;
  private opponentFighter!: FighterEntity;
  private combatSystem!: CombatSystem;
  private aiSystem: AISystem | null = null;
  private mpSync: MultiplayerSyncSystem | null = null;
  private unsubscribeRoomSync: (() => void) | null = null;

  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    l: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    x: Phaser.Input.Keyboard.Key;
    c: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
  };

  private lastVirtualLightSeq = 0;
  private lastVirtualHeavySeq = 0;
  private lastVirtualSpecialSeq = 0;

  private localStartX = 250;
  private oppStartX = 710;
  private isGuest = false;

  private currentRound = 1;
  private localRoundsWon = 0;
  private opponentRoundsWon = 0;
  private lastSyncedRoundResult = 0;
  private roundTransitioning = false;

  private roundTimer = ROUND_DURATION_SECONDS;
  private secondAccumulator = 0;
  private matchElapsedSeconds = 0;
  private hudSyncAccumulator = 0;
  private matchEnded = false;

  private announcementText: Phaser.GameObjects.Text | null = null;
  private announcementSubText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super({ key: "FightScene" });
  }

  public init(data: { config: MatchRuntimeConfig }): void {
    this.runtimeConfig = data.config;
    this.roundTimer = ROUND_DURATION_SECONDS;
    this.secondAccumulator = 0;
    this.matchElapsedSeconds = 0;
    this.hudSyncAccumulator = 0;
    this.currentRound = 1;
    this.localRoundsWon = 0;
    this.opponentRoundsWon = 0;
    this.lastSyncedRoundResult = 0;
    this.roundTransitioning = false;
    this.matchEnded = false;

    const initialControls = this.runtimeConfig.getVirtualControls();
    this.lastVirtualLightSeq = initialControls.lightSeq;
    this.lastVirtualHeavySeq = initialControls.heavySeq;
    this.lastVirtualSpecialSeq = initialControls.specialSeq;
  }

  public create(): void {
    this.drawArenaBackground();
    this.setupInputs();

    this.isGuest =
      this.runtimeConfig.mode === "multiplayer" &&
      this.runtimeConfig.role === "guest";

    const playerChar = getCharacterById(this.runtimeConfig.playerFighterId);
    const opponentChar = getCharacterById(this.runtimeConfig.opponentFighterId);

    this.localStartX = this.isGuest ? 710 : 250;
    this.oppStartX = this.isGuest ? 250 : 710;

    this.localFighter = new FighterEntity(
      this,
      playerChar,
      this.localStartX,
      !this.isGuest,
      this.runtimeConfig.playerEquippedArtifacts ?? [],
      this.runtimeConfig.playerFighterUpgrades,
      this.runtimeConfig.playerSkinId
    );
    this.opponentFighter = new FighterEntity(
      this,
      opponentChar,
      this.oppStartX,
      this.isGuest
    );

    this.combatSystem = new CombatSystem(this);

    if (this.runtimeConfig.mode === "ai" && !this.runtimeConfig.isPractice) {
      this.aiSystem = new AISystem(this.runtimeConfig.difficulty);
    } else if (this.runtimeConfig.roomCode && this.runtimeConfig.role) {
      this.mpSync = new MultiplayerSyncSystem(
        this.runtimeConfig.roomCode,
        this.runtimeConfig.role
      );

      this.mpSync.start((remoteState) => {
        if (this.roundTransitioning || this.matchEnded) return;
        if (
          typeof remoteState.round === "number" &&
          remoteState.round !== this.currentRound
        ) {
          return;
        }
        if (remoteState.hp < this.opponentFighter.hp) {
          this.opponentFighter.hp = remoteState.hp;
        }
        if (remoteState.hp <= 0) {
          this.resolveRound(true, "K.O.");
        }
      });

      this.unsubscribeRoomSync = subscribeRoom(
        this.runtimeConfig.roomCode,
        (roomData) => {
          if (this.matchEnded) return;

          if (!roomData) {
            this.concludeMatch(true, "RIVAL DESCONECTADO");
            return;
          }

          if (this.runtimeConfig.role === "host" && !roomData.guest) {
            this.concludeMatch(true, "RIVAL ABANDONÓ");
            return;
          }

          if (
            roomData.combat?.roundResult &&
            roomData.combat.roundResult.round > this.lastSyncedRoundResult &&
            roomData.combat.roundResult.round === this.currentRound
          ) {
            const rr = roomData.combat.roundResult;
            this.lastSyncedRoundResult = rr.round;
            if (this.isGuest) {
              this.localRoundsWon = rr.guestWins;
              this.opponentRoundsWon = rr.hostWins;
              this.applyRoundOutcome(rr.winnerRole === "guest", rr.reason, true);
              return;
            }
          }

          if (roomData.status === "finished" && roomData.winnerUid) {
            const rr = roomData.combat?.roundResult;
            const maxWins = rr
              ? Math.max(rr.hostWins, rr.guestWins)
              : Math.max(this.localRoundsWon, this.opponentRoundsWon);
            // No finalizar la partida si van 1-1 (debe jugarse hasta que alguien alcance wins >= 2)
            if (maxWins < 2) return;

            if (rr) {
              this.localRoundsWon = this.isGuest ? rr.guestWins : rr.hostWins;
              this.opponentRoundsWon = this.isGuest ? rr.hostWins : rr.guestWins;
            }
            const iWon = roomData.winnerUid === this.runtimeConfig.playerUid;
            if (!iWon) {
              this.localFighter.hp = 0;
              this.opponentRoundsWon = Math.max(2, this.opponentRoundsWon);
            } else {
              this.opponentFighter.hp = 0;
              this.localRoundsWon = Math.max(2, this.localRoundsWon);
            }
            this.concludeMatch(iWon, "K.O.");
          }
        }
      );
    }

    const handleUnlock = () => soundManager.unlock();
    this.input.on("pointerdown", handleUnlock);
    this.input.keyboard?.on("keydown", handleUnlock);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      soundManager.stopBattleBgm();
      this.mpSync?.destroy();
      if (this.unsubscribeRoomSync) {
        this.unsubscribeRoomSync();
        this.unsubscribeRoomSync = null;
      }
    });

    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      soundManager.stopBattleBgm();
    });

    // Audio real .mp3 al iniciar la pelea y Ronda 1
    soundManager.stopLobbyBgm();
    soundManager.unlock();
    soundManager.playBell();
    soundManager.startBattleBgm();

    this.showCanvasAnnouncement("ROUND 1", "¡PELEA!", "#00F0FF", 850);
    this.syncHud();
  }

  private showCanvasAnnouncement(
    title: string,
    subtitle: string | null,
    color = "#FFFFFF",
    durationMs = 950
  ): void {
    this.announcementText?.destroy();
    this.announcementSubText?.destroy();

    this.announcementText = this.add
      .text(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 42, title, {
        fontFamily: "sans-serif",
        fontSize: "48px",
        fontStyle: "bold",
        color,
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(35)
      .setScale(0.85);

    this.tweens.add({
      targets: this.announcementText,
      scale: 1,
      duration: 200,
      ease: "Back.easeOut",
    });

    if (subtitle) {
      this.announcementSubText = this.add
        .text(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 10, subtitle, {
          fontFamily: "sans-serif",
          fontSize: "22px",
          fontStyle: "bold",
          color: "#FACC15",
          stroke: "#000000",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(35);
    }

    if (durationMs > 0) {
      this.time.delayedCall(durationMs, () => {
        this.announcementText?.destroy();
        this.announcementSubText?.destroy();
        this.announcementText = null;
        this.announcementSubText = null;
      });
    }
  }

  private drawArenaBackground(): void {
    this.cameras.main.setBackgroundColor("#060912");

    // Cielo nocturno y resplandores cian/carmesí
    this.add.rectangle(ARENA_WIDTH / 2, 160, ARENA_WIDTH, 320, 0x070b14);
    this.add.rectangle(ARENA_WIDTH / 2, 380, ARENA_WIDTH, 160, 0x0b101d);
    this.add.circle(150, 240, 210, 0x00f0ff, 0.05);
    this.add.circle(ARENA_WIDTH - 150, 240, 210, 0xff1e42, 0.05);

    const buildings = [
      { x: 75, w: 80, h: 210, c: 0x00f0ff },
      { x: 185, w: 96, h: 265, c: 0x00f0ff },
      { x: 315, w: 70, h: 185, c: 0x38bdf8 },
      { x: 465, w: 110, h: 240, c: 0x64748b },
      { x: 645, w: 88, h: 205, c: 0xfb7185 },
      { x: 775, w: 105, h: 270, c: 0xff1e42 },
      { x: 895, w: 76, h: 215, c: 0xff1e42 },
    ];
    for (const b of buildings) {
      this.add
        .rectangle(b.x, GROUND_Y - b.h / 2, b.w, b.h, 0x090d18)
        .setStrokeStyle(1, b.c, 0.28);
    }

    if (this.textures.exists("xela-logo")) {
      this.add
        .image(ARENA_WIDTH / 2, GROUND_Y - 145, "xela-logo")
        .setScale(0.95)
        .setAlpha(0.14);
    }

    this.add.rectangle(
      ARENA_WIDTH / 2,
      GROUND_Y + (ARENA_HEIGHT - GROUND_Y) / 2,
      ARENA_WIDTH,
      ARENA_HEIGHT - GROUND_Y,
      0x060810
    );
    this.add
      .line(0, 0, 0, GROUND_Y, ARENA_WIDTH / 2, GROUND_Y, 0x00f0ff, 0.55)
      .setOrigin(0, 0);
    this.add
      .line(0, 0, ARENA_WIDTH / 2, GROUND_Y, ARENA_WIDTH, GROUND_Y, 0xff1e42, 0.55)
      .setOrigin(0, 0);

    for (let i = 1; i < 8; i++) {
      const topX = i * 120;
      const botX = 480 + (topX - 480) * 1.45;
      this.add
        .line(0, 0, topX, GROUND_Y, botX, ARENA_HEIGHT, 0x1e293b, 0.45)
        .setOrigin(0, 0);
    }
  }

  private setupInputs(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      j: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      k: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      l: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      z: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
      x: kb.addKey(Phaser.Input.Keyboard.KeyCodes.X),
      c: kb.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
    };
  }

  public update(time: number, delta: number): void {
    if (this.matchEnded || this.roundTransitioning) {
      this.localFighter.updateVisuals(delta, time);
      this.opponentFighter.updateVisuals(delta, time);
      if (this.roundTransitioning && !this.matchEnded) {
        this.mpSync?.pushLocal(delta, this.localFighter, this.currentRound);
      }
      return;
    }

    const dtSec = Math.min(delta, 40) / 1000;

    this.secondAccumulator += delta;
    if (this.secondAccumulator >= 1000) {
      this.secondAccumulator -= 1000;
      if (!this.runtimeConfig.isPractice) {
        this.roundTimer = Math.max(0, this.roundTimer - 1);
      }
      this.matchElapsedSeconds += 1;
      if (!this.runtimeConfig.isPractice && this.roundTimer <= 0) {
        this.resolveTimeOver();
        return;
      }
    }

    const practiceEnergyMult = this.runtimeConfig.isPractice ? 4 : 1;
    this.localFighter.energy = Math.min(
      100,
      this.localFighter.energy +
        dtSec * 3.5 * practiceEnergyMult * this.localFighter.getEnergyGainMultiplier()
    );
    this.opponentFighter.energy = Math.min(
      100,
      this.opponentFighter.energy +
        dtSec * 3.5 * this.opponentFighter.getEnergyGainMultiplier()
    );

    this.updateLocalPlayer(delta);

    if (this.runtimeConfig.mode === "ai" && this.aiSystem) {
      this.updateAIPlayer(delta);
    } else if (this.mpSync) {
      const { triggeredSpecial } = this.mpSync.applyRemoteToOpponent(
        this.opponentFighter,
        this.currentRound
      );
      if (triggeredSpecial) {
        soundManager.playKoVoice();
        this.combatSystem.spawnSpecialVisual(this.opponentFighter);
      }
      this.opponentFighter.actionElapsed += delta;
      if (isAttackAction(this.opponentFighter.action)) {
        const hit = this.combatSystem.resolveAttack(
          this.opponentFighter,
          this.localFighter
        );
        if (hit?.knockout) {
          this.resolveRound(false, "K.O.");
          return;
        }
      }
    }

    this.stepPhysics(this.localFighter, dtSec, delta);
    if (this.runtimeConfig.mode === "ai") {
      this.stepPhysics(this.opponentFighter, dtSec, delta);
    }

    this.resolveBodyOverlap();

    if (isAttackAction(this.localFighter.action)) {
      const hit = this.combatSystem.resolveAttack(
        this.localFighter,
        this.opponentFighter
      );
      if (hit?.knockout) {
        if (this.runtimeConfig.isPractice) {
          this.opponentFighter.hp = this.opponentFighter.maxHp;
        } else {
          this.resolveRound(true, "K.O.");
          return;
        }
      }
    }

    if (
      this.runtimeConfig.mode === "ai" &&
      isAttackAction(this.opponentFighter.action)
    ) {
      const hit = this.combatSystem.resolveAttack(
        this.opponentFighter,
        this.localFighter
      );
      if (hit?.knockout) {
        this.resolveRound(false, "K.O.");
        return;
      }
    }

    this.mpSync?.pushLocal(delta, this.localFighter, this.currentRound);

    this.localFighter.updateVisuals(delta, time);
    this.opponentFighter.updateVisuals(delta, time);

    this.hudSyncAccumulator += delta;
    if (this.hudSyncAccumulator >= 65) {
      this.hudSyncAccumulator = 0;
      this.syncHud();
    }
  }

  private updateLocalPlayer(deltaMs: number): void {
    const f = this.localFighter;
    if (f.action === "ko") return;

    if (f.stunRemaining > 0) {
      f.stunRemaining -= deltaMs;
      return;
    }

    if (!isAttackAction(f.action)) {
      f.facing = this.opponentFighter.x >= f.x ? 1 : -1;
    }

    const vc = this.runtimeConfig.getVirtualControls();
    const moveLeft = this.keys?.left.isDown || this.keys?.a.isDown || vc.left;
    const moveRight = this.keys?.right.isDown || this.keys?.d.isDown || vc.right;
    const jumpPressed =
      (this.keys &&
        (Phaser.Input.Keyboard.JustDown(this.keys.up) ||
          Phaser.Input.Keyboard.JustDown(this.keys.w))) ||
      vc.jump;
    const blockHeld =
      this.keys?.down.isDown ||
      this.keys?.s.isDown ||
      this.keys?.shift.isDown ||
      vc.block;

    const lightJust =
      (this.keys &&
        (Phaser.Input.Keyboard.JustDown(this.keys.j) ||
          Phaser.Input.Keyboard.JustDown(this.keys.z))) ||
      vc.lightSeq !== this.lastVirtualLightSeq;
    const heavyJust =
      (this.keys &&
        (Phaser.Input.Keyboard.JustDown(this.keys.k) ||
          Phaser.Input.Keyboard.JustDown(this.keys.x))) ||
      vc.heavySeq !== this.lastVirtualHeavySeq;
    const specialJust =
      (this.keys &&
        (Phaser.Input.Keyboard.JustDown(this.keys.l) ||
          Phaser.Input.Keyboard.JustDown(this.keys.c))) ||
      vc.specialSeq !== this.lastVirtualSpecialSeq;

    this.lastVirtualLightSeq = vc.lightSeq;
    this.lastVirtualHeavySeq = vc.heavySeq;
    this.lastVirtualSpecialSeq = vc.specialSeq;

    if (isAttackAction(f.action)) {
      return;
    }

    if (specialJust && f.energy >= SPECIAL_ENERGY_COST) {
      f.energy -= SPECIAL_ENERGY_COST;
      f.setAction("special");
      soundManager.playKoVoice();
      this.combatSystem.spawnSpecialVisual(f);
      return;
    }

    if (heavyJust) {
      f.setAction("heavy");
      f.vx = f.facing * 90;
      this.combatSystem.spawnStrikeTrail(f, "heavy");
      return;
    }

    if (lightJust) {
      f.setAction("light");
      f.vx = f.facing * 50;
      this.combatSystem.spawnStrikeTrail(f, "light");
      return;
    }

    if (blockHeld && f.isGrounded) {
      f.vx = 0;
      f.setAction("block");
      return;
    }

    const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    f.vx = dir * f.getMoveSpeed();

    if (jumpPressed && f.isGrounded) {
      f.vy = -730;
      f.setAction("jump");
      return;
    }

    if (!f.isGrounded) {
      f.setAction("jump");
    } else if (dir !== 0) {
      f.setAction("walk");
    } else {
      f.setAction("idle");
    }
  }

  private updateAIPlayer(deltaMs: number): void {
    const ai = this.opponentFighter;
    if (ai.action === "ko") return;

    if (ai.stunRemaining > 0) {
      ai.stunRemaining -= deltaMs;
      return;
    }

    if (!isAttackAction(ai.action)) {
      ai.facing = this.localFighter.x >= ai.x ? 1 : -1;
    }

    const decision = this.aiSystem!.update(deltaMs, ai, this.localFighter);

    if (isAttackAction(ai.action)) return;

    if (decision.attack === "special" && ai.energy >= SPECIAL_ENERGY_COST) {
      ai.energy -= SPECIAL_ENERGY_COST;
      ai.setAction("special");
      soundManager.playKoVoice();
      this.combatSystem.spawnSpecialVisual(ai);
      return;
    }

    if (decision.attack === "heavy") {
      ai.setAction("heavy");
      ai.vx = ai.facing * 80;
      this.combatSystem.spawnStrikeTrail(ai, "heavy");
      return;
    }

    if (decision.attack === "light") {
      ai.setAction("light");
      ai.vx = ai.facing * 45;
      this.combatSystem.spawnStrikeTrail(ai, "light");
      return;
    }

    if (decision.block && ai.isGrounded) {
      ai.vx = 0;
      ai.setAction("block");
      return;
    }

    ai.vx = decision.moveDir * ai.getMoveSpeed();

    if (decision.jump && ai.isGrounded) {
      ai.vy = -710;
      ai.setAction("jump");
      return;
    }

    if (!ai.isGrounded) {
      ai.setAction("jump");
    } else if (decision.moveDir !== 0) {
      ai.setAction("walk");
    } else {
      ai.setAction("idle");
    }
  }

  private stepPhysics(
    f: FighterEntity,
    dtSec: number,
    deltaMs: number
  ): void {
    f.actionElapsed += deltaMs;

    if (isAttackAction(f.action)) {
      const frame = ATTACK_DATA[f.action];
      if (f.actionElapsed >= frame.duration) {
        f.setAction(f.isGrounded ? "idle" : "jump");
      }
    } else if (f.action === "hit" && f.stunRemaining <= 0) {
      f.setAction(f.isGrounded ? "idle" : "jump");
    }

    if (!f.isGrounded || f.vy < 0) {
      f.vy += GRAVITY * dtSec;
    }

    f.x += f.vx * dtSec;
    f.y += f.vy * dtSec;

    if (f.isGrounded && (f.stunRemaining > 0 || isAttackAction(f.action))) {
      f.vx *= 0.84;
    }

    f.clampToArena();
  }

  private resolveBodyOverlap(): void {
    const minDist = 48;
    const dx = this.opponentFighter.x - this.localFighter.x;
    const dy = Math.abs(this.opponentFighter.y - this.localFighter.y);
    if (Math.abs(dx) < minDist && dy < 90) {
      const push = (minDist - Math.abs(dx)) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      this.localFighter.x -= sign * push;
      if (this.runtimeConfig.mode === "ai") {
        this.opponentFighter.x += sign * push;
      }
      this.localFighter.clampToArena();
      this.opponentFighter.clampToArena();
    }
  }

  private resolveTimeOver(): void {
    const localPct = this.localFighter.hp / this.localFighter.maxHp;
    const oppPct = this.opponentFighter.hp / this.opponentFighter.maxHp;
    const wonRound = localPct >= oppPct;
    this.resolveRound(wonRound, "TIEMPO AGOTADO");
  }

  /**
   * Resuelve el fin de una ronda al mejor de 3:
   * - Si alguien llega a 2 victorias (2-0 o 2-1) concluye el combate directo.
   * - Solo se juega Ronda 3 si empatan 1-1.
   */
  private resolveRound(localWonRound: boolean, reason: string): void {
    if (this.roundTransitioning || this.matchEnded) return;

    // En salas online, el host es autoridad de la ronda para evitar desincronizaciones (ej. 1-1 terminando en ronda 2)
    if (this.runtimeConfig.mode === "multiplayer" && this.isGuest) {
      return;
    }

    if (localWonRound) {
      this.localRoundsWon += 1;
    } else {
      this.opponentRoundsWon += 1;
    }

    if (
      this.runtimeConfig.mode === "multiplayer" &&
      this.runtimeConfig.roomCode
    ) {
      this.lastSyncedRoundResult = this.currentRound;
      const winnerRole: "host" | "guest" = localWonRound ? "host" : "guest";
      void syncRoomRoundResult(
        this.runtimeConfig.roomCode,
        this.currentRound,
        winnerRole,
        reason,
        this.localRoundsWon,
        this.opponentRoundsWon
      );
    }

    this.applyRoundOutcome(localWonRound, reason, false);
  }

  private applyRoundOutcome(
    localWonRound: boolean,
    reason: string,
    _fromRemoteSync: boolean
  ): void {
    if (this.roundTransitioning || this.matchEnded) return;
    this.roundTransitioning = true;

    // ko_voice.mp3 suena al derrotar al oponente en una ronda
    soundManager.playKoVoice();
    this.cameras.main.shake(220, 0.01);

    if (localWonRound) {
      this.opponentFighter.setAction("ko");
    } else {
      this.localFighter.setAction("ko");
    }

    const roundWinnerLabel = localWonRound
      ? "¡ROUND GANADO!"
      : "ROUND PERDIDO";
    this.showCanvasAnnouncement(
      reason,
      roundWinnerLabel,
      localWonRound ? "#00F0FF" : "#FF1E42",
      1150
    );
    this.syncHud(`${reason} • ${roundWinnerLabel}`);

    if (this.localRoundsWon >= 2 || this.opponentRoundsWon >= 2) {
      this.concludeMatch(this.localRoundsWon >= 2, reason);
      return;
    }

    const nextRound = this.currentRound + 1;
    const isTiebreaker =
      this.localRoundsWon === 1 && this.opponentRoundsWon === 1;

    this.time.delayedCall(1350, () => {
      if (this.matchEnded) return;

      this.currentRound = nextRound;
      this.roundTimer = ROUND_DURATION_SECONDS;
      this.secondAccumulator = 0;

      this.localFighter.resetForRound(this.localStartX, this.isGuest ? -1 : 1);
      this.opponentFighter.resetForRound(this.oppStartX, this.isGuest ? 1 : -1);

      const bannerTitle = `ROUND ${nextRound}`;
      const bannerSub = isTiebreaker ? "¡DESEMPATE 1-1!" : "PREPARADOS";
      const bannerColor = isTiebreaker ? "#FACC15" : "#FFFFFF";

      this.showCanvasAnnouncement(bannerTitle, bannerSub, bannerColor, 850);
      this.syncHud(
        isTiebreaker ? "ROUND 3 • DESEMPATE" : `ROUND ${nextRound}`
      );

      this.time.delayedCall(900, () => {
        if (this.matchEnded) return;
        soundManager.playBell();
        this.showCanvasAnnouncement(
          "¡PELEA!",
          isTiebreaker ? "ROUND FINAL" : null,
          "#00F0FF",
          600
        );
        this.syncHud(null);
        this.roundTransitioning = false;
      });
    });
  }

  private concludeMatch(won: boolean, banner: string): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    soundManager.stopBattleBgm();

    if (!won) {
      this.localFighter.setAction("ko");
    } else {
      this.opponentFighter.setAction("ko");
    }

    this.syncHud(banner);

    if (
      this.runtimeConfig.mode === "multiplayer" &&
      this.runtimeConfig.roomCode &&
      won
    ) {
      void finishRoom(
        this.runtimeConfig.roomCode,
        this.runtimeConfig.playerUid
      );
    }

    this.time.delayedCall(1300, () => {
      this.scene.start("ResultScene", {
        won,
        banner: `${banner} (${this.localRoundsWon}-${this.opponentRoundsWon})`,
      });
      this.runtimeConfig.onMatchEnd({
        won,
        remainingHp: Math.round(this.localFighter.hp),
        durationSeconds: this.matchElapsedSeconds,
        playerRoundsWon: this.localRoundsWon,
        opponentRoundsWon: this.opponentRoundsWon,
      });
    });
  }

  private syncHud(bannerText: string | null = null): void {
    const p1 = this.isGuest ? this.opponentFighter : this.localFighter;
    const p2 = this.isGuest ? this.localFighter : this.opponentFighter;
    const p1Rounds = this.isGuest ? this.opponentRoundsWon : this.localRoundsWon;
    const p2Rounds = this.isGuest ? this.localRoundsWon : this.opponentRoundsWon;

    this.runtimeConfig.onHudUpdate({
      p1Hp: Math.round(p1.hp),
      p1MaxHp: p1.maxHp,
      p1Energy: Math.round(p1.energy),
      p2Hp: Math.round(p2.hp),
      p2MaxHp: p2.maxHp,
      p2Energy: Math.round(p2.energy),
      timer: this.roundTimer,
      comboP1: p1.comboHits,
      comboP2: p2.comboHits,
      currentRound: this.currentRound,
      p1RoundsWon: p1Rounds,
      p2RoundsWon: p2Rounds,
      bannerText,
    });
  }
}
