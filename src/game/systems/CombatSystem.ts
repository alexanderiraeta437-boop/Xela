import * as Phaser from "phaser";
import { ATTACK_DATA, isAttackAction } from "@/game/config";
import type { FighterEntity } from "@/game/characters/FighterEntity";
import { soundManager } from "@/game/SoundManager";

export interface HitResolution {
  hitLanded: boolean;
  damage: number;
  blocked: boolean;
  knockout: boolean;
}

/**
 * Sistema de combate: evalúa impactos, estelas de golpe, destellos, números de daño,
 * vibración de cámara y dispara los 4 SFX reales en .mp3 mediante SoundManager.
 */
export class CombatSystem {
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Genera una estela de golpe luminosa al lanzar ataques ligeros, fuertes o especiales.
   */
  public spawnStrikeTrail(
    attacker: FighterEntity,
    type: "light" | "heavy" | "special"
  ): void {
    const color = Phaser.Display.Color.HexStringToColor(
      attacker.fighter.themeColor
    ).color;
    const x = attacker.x + attacker.facing * (type === "special" ? 70 : 48);
    const y = attacker.y - 84;

    const w = type === "special" ? 130 : type === "heavy" ? 86 : 58;
    const h = type === "special" ? 42 : type === "heavy" ? 28 : 16;

    const slash = this.scene.add.ellipse(x, y, w, h, color, 0.32);
    slash.setStrokeStyle(type === "light" ? 2 : 3.5, 0xffffff, 0.9);
    slash.setAngle(attacker.facing * (type === "heavy" ? -18 : 6));
    slash.setDepth(16);

    this.scene.tweens.add({
      targets: slash,
      x: x + attacker.facing * (type === "special" ? 55 : 28),
      scaleX: type === "special" ? 1.55 : 1.25,
      scaleY: 0.45,
      alpha: 0,
      duration: type === "special" ? 300 : type === "heavy" ? 220 : 150,
      ease: "Cubic.easeOut",
      onComplete: () => slash.destroy(),
    });
  }

  /**
   * Evalúa si el atacante golpea al defensor en el frame actual.
   */
  public resolveAttack(
    attacker: FighterEntity,
    defender: FighterEntity
  ): HitResolution | null {
    if (!isAttackAction(attacker.action)) return null;
    if (attacker.hasDealtHitThisAction) return null;
    if (defender.action === "ko" || defender.invulnRemaining > 0) return null;

    const frame = ATTACK_DATA[attacker.action];
    if (
      attacker.actionElapsed < frame.activeStart ||
      attacker.actionElapsed > frame.activeEnd
    ) {
      return null;
    }

    const dx = defender.x - attacker.x;
    const dy = Math.abs(defender.y - attacker.y);
    const inFront = dx * attacker.facing >= -22;
    const distance = Math.abs(dx);

    if (!inFront || distance > frame.range || dy > 115) {
      return null;
    }

    attacker.hasDealtHitThisAction = true;

    const isBlocking =
      defender.action === "block" && defender.facing !== attacker.facing;

    const rawDamage =
      attacker.getBasePower() *
      frame.damageMultiplier *
      defender.getDefenseFactor();

    const finalDamage = Math.max(
      1,
      Math.round(isBlocking ? rawDamage * 0.25 : rawDamage)
    );

    defender.hp = Math.max(0, defender.hp - finalDamage);
    attacker.energy = Math.min(
      100,
      attacker.energy + frame.energyGain * attacker.getEnergyGainMultiplier()
    );
    defender.energy = Math.min(100, defender.energy + (isBlocking ? 10 : 7));

    const kbDir = attacker.facing;
    defender.vx = kbDir * (isBlocking ? frame.knockbackX * 0.4 : frame.knockbackX);

    if (!isBlocking) {
      defender.vy = frame.knockbackY;
      defender.stunRemaining = frame.hitstun;
      defender.setAction(defender.hp <= 0 ? "ko" : "hit");
      defender.triggerHitFlash();
      attacker.comboHits += 1;
      attacker.comboResetTimer = 1750;
    } else {
      defender.stunRemaining = 90;
    }

    const isKnockout = defender.hp <= 0;
    if (isKnockout) {
      defender.setAction("ko");
    }

    const attackType = attacker.action;
    if (isBlocking || attackType === "light") {
      soundManager.playHitLight();
    } else {
      soundManager.playHitHeavy();
    }

    this.spawnHitEffects(
      (attacker.x + defender.x) / 2,
      defender.y - 84,
      attacker.fighter.themeColor,
      finalDamage,
      isBlocking,
      attackType === "heavy",
      attackType === "special" || isKnockout
    );

    return {
      hitLanded: true,
      damage: finalDamage,
      blocked: isBlocking,
      knockout: isKnockout,
    };
  }

  /**
   * Genera efectos visuales propios del ataque K.O. / Especial.
   */
  public spawnSpecialVisual(caster: FighterEntity): void {
    const color = Phaser.Display.Color.HexStringToColor(
      caster.fighter.themeColor
    ).color;
    const x = caster.x + caster.facing * 56;
    const y = caster.y - 84;

    if (
      caster.fighter.id === "kai" ||
      caster.fighter.id === "blaze" ||
      caster.fighter.id === "lyra"
    ) {
      caster.vx = caster.facing * (caster.fighter.id === "lyra" ? 560 : 470);
    }

    this.spawnStrikeTrail(caster, "special");

    const ring = this.scene.add.circle(x, y, 22, color, 0.38);
    ring.setStrokeStyle(3.5, 0xffffff, 0.95);
    ring.setDepth(15);

    this.scene.tweens.add({
      targets: ring,
      scaleX: caster.fighter.id === "echo" || caster.fighter.id === "rex" ? 5.2 : 3.6,
      scaleY: caster.fighter.id === "rex" ? 2.0 : 3.6,
      alpha: 0,
      x: x + caster.facing * 105,
      duration: 380,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });

    const label = this.scene.add
      .text(caster.x, caster.y - 165, caster.fighter.specialName.toUpperCase(), {
        fontFamily: "sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: caster.fighter.themeColor,
        stroke: "#000000",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.scene.tweens.add({
      targets: label,
      y: label.y - 28,
      alpha: 0,
      duration: 650,
      onComplete: () => label.destroy(),
    });
  }

  /**
   * Destellos de impacto, chispas radiales, números de daño y vibración de cámara en golpes fuertes y K.O.
   */
  private spawnHitEffects(
    x: number,
    y: number,
    hexColor: string,
    damage: number,
    blocked: boolean,
    isHeavy: boolean,
    isSpecialOrKo: boolean
  ): void {
    const color = blocked
      ? 0x94a3b8
      : Phaser.Display.Color.HexStringToColor(hexColor).color;

    // Vibración leve de cámara en golpes fuertes y K.O.
    if (!blocked && (isHeavy || isSpecialOrKo)) {
      this.scene.cameras.main.shake(
        isSpecialOrKo ? 240 : 120,
        isSpecialOrKo ? 0.011 : 0.0055
      );
    }

    // Destello de impacto principal
    const spark = this.scene.add.circle(
      x,
      y,
      isSpecialOrKo ? 34 : isHeavy ? 24 : 16,
      color,
      0.85
    );
    spark.setStrokeStyle(2, 0xffffff, 0.9);
    spark.setDepth(18);
    this.scene.tweens.add({
      targets: spark,
      scale: isSpecialOrKo ? 2.5 : isHeavy ? 2.0 : 1.5,
      alpha: 0,
      duration: 210,
      onComplete: () => spark.destroy(),
    });

    // Chispas direccionales
    const sparkCount = isSpecialOrKo ? 8 : isHeavy ? 5 : 3;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = isSpecialOrKo ? 64 : isHeavy ? 42 : 26;
      const p = this.scene.add.circle(x, y, 3.5, 0xffffff, 0.95).setDepth(19);
      this.scene.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.3,
        duration: 240,
        ease: "Quad.easeOut",
        onComplete: () => p.destroy(),
      });
    }

    // Números flotantes de daño
    const txt = this.scene.add
      .text(
        x + Phaser.Math.Between(-14, 14),
        y - 26,
        blocked ? `BLOQ -${damage}` : `-${damage}`,
        {
          fontFamily: "monospace",
          fontSize: isSpecialOrKo ? "24px" : isHeavy ? "20px" : "16px",
          fontStyle: "bold",
          color: blocked ? "#CBD5E1" : isSpecialOrKo ? "#FACC15" : "#FFFFFF",
          stroke: "#000000",
          strokeThickness: 4,
        }
      )
      .setOrigin(0.5)
      .setDepth(22);

    this.scene.tweens.add({
      targets: txt,
      y: txt.y - 44,
      alpha: 0,
      duration: 540,
      ease: "Quad.easeOut",
      onComplete: () => txt.destroy(),
    });
  }
}
