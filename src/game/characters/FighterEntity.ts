import * as Phaser from "phaser";
import type {
  CombatAction,
  Fighter,
  FighterUpgradeLevels,
} from "@/types";
import {
  computeUpgradeMultipliers,
  DEFAULT_FIGHTER_UPGRADES,
  normalizeUpgradeLevels,
} from "@/lib/upgrades";
import { getSkinById, type FighterSkin } from "@/lib/skins";
import {
  computeFighterArtifactBonuses,
  getArtifactById,
  type ComputedArtifactBonuses,
} from "@/constants/artifacts";
import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from "@/game/config";

const FIGHTER_SCALE = 1.6;

/**
 * Personaje articulado estilo cyber-ninja en escala 1.6x para Phaser 3:
 * - Sombra dinámica en el piso
 * - Piernas articuladas (muslo, rodilla, bota)
 * - Torso blindado con núcleo brillante en el pecho
 * - Brazos articulados con guantes energéticos
 * - Cabeza con visor luminoso y cinta trasera animada al viento
 * - Accesorios equipados (katanas, shurikens, auras) con contorno brillante
 */
export class FighterEntity {
  public readonly fighter: Fighter;
  public readonly isPlayerOne: boolean;
  public readonly container: Phaser.GameObjects.Container;

  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly auraRing: Phaser.GameObjects.Arc;
  private readonly bodyGroup: Phaser.GameObjects.Container;

  // Piernas articuladas: cadera -> muslo + rodilla + contenedor espinilla/bota
  private readonly leftHip: Phaser.GameObjects.Container;
  private readonly leftKneePivot: Phaser.GameObjects.Container;
  private readonly rightHip: Phaser.GameObjects.Container;
  private readonly rightKneePivot: Phaser.GameObjects.Container;

  // Torso blindado y núcleo brillante
  private readonly torso: Phaser.GameObjects.Rectangle;
  private readonly armorPlate: Phaser.GameObjects.Polygon;
  private readonly chestCoreGlow: Phaser.GameObjects.Arc;
  private readonly chestCore: Phaser.GameObjects.Polygon;

  // Brazos articulados: hombro -> brazo superior + codo + antebrazo + guante energético
  private readonly backShoulder: Phaser.GameObjects.Container;
  private readonly backElbow: Phaser.GameObjects.Container;
  private readonly frontShoulder: Phaser.GameObjects.Container;
  private readonly frontElbow: Phaser.GameObjects.Container;

  // Cabeza, visor y cinta trasera animada
  private readonly headGroup: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Rectangle;
  private readonly visor: Phaser.GameObjects.Rectangle;
  private readonly scarfSegments: Phaser.GameObjects.Rectangle[] = [];

  // Escudo de bloqueo
  private readonly shieldBubble: Phaser.GameObjects.Arc;

  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1;

  public hp: number;
  public maxHp: number;
  public energy = 25;
  public action: CombatAction = "idle";
  public actionElapsed = 0;
  public actionSeq = 0;
  public hitSeq = 0;
  public stunRemaining = 0;
  public invulnRemaining = 0;
  public hasDealtHitThisAction = false;
  public comboHits = 0;
  public comboResetTimer = 0;
  public lastActionUsed: CombatAction = "idle";

  private accentHex: number;
  private primaryHex = 0x111726;
  private flashTimer = 0;
  public skinId: string;
  private skinAccessoryGroup: Phaser.GameObjects.Container | null = null;
  public equippedArtifactIds: string[] = [];
  private artifactBonuses: ComputedArtifactBonuses;
  public upgradeLevels: FighterUpgradeLevels = { ...DEFAULT_FIGHTER_UPGRADES };
  private upgradeMults = computeUpgradeMultipliers(DEFAULT_FIGHTER_UPGRADES);
  private accessoryGlowRings: Phaser.GameObjects.Arc[] = [];
  private shurikenOrbiters: Phaser.GameObjects.Container[] = [];

  constructor(
    scene: Phaser.Scene,
    fighter: Fighter,
    x: number,
    isPlayerOne: boolean,
    equippedArtifactIds: string[] = [],
    upgradeLevels?: FighterUpgradeLevels,
    skinId?: string
  ) {
    this.fighter = fighter;
    this.isPlayerOne = isPlayerOne;
    this.x = x;
    this.y = GROUND_Y;
    this.facing = isPlayerOne ? 1 : -1;
    this.equippedArtifactIds = [...equippedArtifactIds];
    this.artifactBonuses = computeFighterArtifactBonuses(
      fighter.id,
      this.equippedArtifactIds
    );
    this.upgradeLevels = normalizeUpgradeLevels(upgradeLevels);
    this.upgradeMults = computeUpgradeMultipliers(this.upgradeLevels);

    const activeSkin: FighterSkin = getSkinById(fighter.id, skinId);
    this.skinId = activeSkin.id;

    this.maxHp = Math.round(fighter.stats.hp * 2 * this.upgradeMults.hpMult);
    this.hp = this.maxHp;
    this.accentHex = Phaser.Display.Color.HexStringToColor(
      activeSkin.accentColor
    ).color;
    this.primaryHex =
      activeSkin.rarity === "base"
        ? 0x111726
        : Phaser.Display.Color.HexStringToColor(activeSkin.primaryColor).color;
    const auraHex = Phaser.Display.Color.HexStringToColor(
      activeSkin.auraColor
    ).color;
    const isCustomSkin = activeSkin.rarity !== "base";
    const limbFill = isCustomSkin ? this.primaryHex : 0x131828;
    const armorFill = isCustomSkin ? this.primaryHex : 0x1d263b;
    const headFill = isCustomSkin ? this.primaryHex : 0x161d2f;

    this.container = scene.add.container(this.x, this.y);
    this.container.setDepth(10);

    // 1. Sombra dinámica en el piso
    this.shadow = scene.add.ellipse(0, 4, 96, 20, 0x000000, 0.58);
    this.container.add(this.shadow);

    // Aura de energía para K.O. / Skins / Accesorios
    this.auraRing = scene.add.circle(0, -82, 68, auraHex, isCustomSkin ? 0.14 : 0.08);
    this.auraRing.setStrokeStyle(2.5, auraHex, isCustomSkin ? 0.65 : 0.48);
    this.auraRing.setVisible(isCustomSkin);
    this.container.add(this.auraRing);

    // Grupo del cuerpo en escala 1.6x
    this.bodyGroup = scene.add.container(0, 0);
    this.container.add(this.bodyGroup);

    const isHeavyBody = fighter.id === "rex";
    const torsoW = isHeavyBody ? 28 : 22;
    const torsoH = isHeavyBody ? 32 : 29;

    // 2. Pierna trasera (Izquierda) articulada: muslo -> rodilla -> bota
    this.leftHip = scene.add.container(-6, -34);
    const leftThigh = scene.add
      .rectangle(0, 8, 9, 17, limbFill)
      .setStrokeStyle(1.5, this.accentHex, 0.75);
    this.leftKneePivot = scene.add.container(0, 16);
    const leftKneePad = scene.add
      .circle(1, 0, 4.5, armorFill)
      .setStrokeStyle(1.5, this.accentHex, 0.9);
    const leftShin = scene.add
      .rectangle(0, 8, 8, 15, limbFill)
      .setStrokeStyle(1.2, this.accentHex, 0.65);
    const leftBoot = scene.add
      .rectangle(3, 15, 13, 6, 0x0a0e17)
      .setStrokeStyle(1.5, this.accentHex, 0.95);
    this.leftKneePivot.add([leftShin, leftBoot, leftKneePad]);
    this.leftHip.add([leftThigh, this.leftKneePivot]);

    // Pierna delantera (Derecha) articulada: muslo -> rodilla -> bota
    this.rightHip = scene.add.container(6, -34);
    const rightThigh = scene.add
      .rectangle(0, 8, 9, 17, limbFill)
      .setStrokeStyle(1.5, this.accentHex, 0.85);
    this.rightKneePivot = scene.add.container(0, 16);
    const rightKneePad = scene.add
      .circle(1, 0, 4.5, armorFill)
      .setStrokeStyle(1.5, this.accentHex, 0.95);
    const rightShin = scene.add
      .rectangle(0, 8, 8, 15, limbFill)
      .setStrokeStyle(1.2, this.accentHex, 0.8);
    const rightBoot = scene.add
      .rectangle(3, 15, 13, 6, 0x0a0e17)
      .setStrokeStyle(1.5, this.accentHex, 1);
    this.rightKneePivot.add([rightShin, rightBoot, rightKneePad]);
    this.rightHip.add([rightThigh, this.rightKneePivot]);

    // 3. Brazo trasero articulado con guante energético
    this.backShoulder = scene.add.container(-9, -56);
    const backUpperArm = scene.add
      .rectangle(0, 6, 7.5, 13, limbFill)
      .setStrokeStyle(1.4, this.accentHex, 0.75);
    this.backElbow = scene.add.container(0, 12);
    const backElbowPad = scene.add
      .circle(0, 0, 3.5, armorFill)
      .setStrokeStyle(1.2, this.accentHex, 0.85);
    const backForearm = scene.add
      .rectangle(4, 3, 11, 7, limbFill)
      .setStrokeStyle(1.4, this.accentHex, 0.85);
    const backGauntlet = scene.add
      .rectangle(10, 3, 8, 8, this.accentHex, 0.95)
      .setStrokeStyle(1.5, 0xffffff, 0.8);
    this.backElbow.add([backForearm, backGauntlet, backElbowPad]);
    this.backShoulder.add([backUpperArm, this.backElbow]);

    // 4. Torso blindado con núcleo brillante en el pecho
    this.torso = scene.add
      .rectangle(0, -47, torsoW, torsoH, this.primaryHex)
      .setStrokeStyle(1.8, this.accentHex, 0.95);

    this.armorPlate = scene.add
      .polygon(
        0,
        -48,
        [
          -torsoW * 0.48, -torsoH * 0.42,
          torsoW * 0.48, -torsoH * 0.42,
          torsoW * 0.34, torsoH * 0.36,
          -torsoW * 0.34, torsoH * 0.36,
        ],
        armorFill,
        0.95
      )
      .setStrokeStyle(1.4, isCustomSkin ? this.accentHex : 0xffffff, isCustomSkin ? 0.65 : 0.28);

    const shoulderLeft = scene.add
      .polygon(-torsoW * 0.5, -59, [-6, -3, 6, -5, 4, 5, -5, 4], armorFill)
      .setStrokeStyle(1.4, this.accentHex, 0.95);
    const shoulderRight = scene.add
      .polygon(torsoW * 0.5, -59, [-4, -5, 6, -3, 5, 4, -4, 5], armorFill)
      .setStrokeStyle(1.4, this.accentHex, 0.95);

    const belt = scene.add
      .rectangle(0, -34, torsoW + 2, 4.5, 0x0a0e17)
      .setStrokeStyle(1.2, this.accentHex, 0.8);

    this.chestCoreGlow = scene.add.circle(0, -50, 8, this.accentHex, 0.35);
    this.chestCore = scene.add
      .polygon(0, -50, [0, -5, 5, 0, 0, 5, -5, 0], 0xffffff, 0.95)
      .setStrokeStyle(1.5, this.accentHex, 1);

    // 5. Cabeza con visor luminoso y cinta trasera animada al viento
    this.headGroup = scene.add.container(0, -72);

    // Cinta trasera (3 segmentos que ondean al viento)
    const scarfColors = [this.accentHex, this.accentHex, 0xffffff];
    for (let i = 0; i < 3; i++) {
      const seg = scene.add
        .rectangle(-12 - i * 8, -1, 10 - i * 1.5, 4.5 - i * 0.8, scarfColors[i], 0.9 - i * 0.15)
        .setStrokeStyle(1, 0xffffff, 0.4);
      this.scarfSegments.push(seg);
      this.headGroup.add(seg);
    }

    this.head = scene.add
      .rectangle(0, 0, 19, 19, headFill)
      .setStrokeStyle(1.6, isCustomSkin ? this.accentHex : 0xffffff, 0.65);
    const maskLower = scene.add
      .rectangle(1, 4.5, 17, 8, 0x0b0f19)
      .setStrokeStyle(1, this.accentHex, 0.55);
    this.visor = scene.add
      .rectangle(4, -2, 12, 4.5, this.accentHex, 1)
      .setStrokeStyle(1, 0xffffff, 0.75);

    const crest = this.buildHeadCrest(scene);
    this.headGroup.add([this.head, maskLower, this.visor, ...crest]);

    // 6. Brazo delantero articulado con guante energético
    this.frontShoulder = scene.add.container(8, -55);
    const frontUpperArm = scene.add
      .rectangle(0, 6, 8, 13, limbFill)
      .setStrokeStyle(1.5, this.accentHex, 0.95);
    this.frontElbow = scene.add.container(0, 12);
    const frontElbowPad = scene.add
      .circle(0, 0, 3.8, armorFill)
      .setStrokeStyle(1.3, this.accentHex, 0.95);
    const frontForearm = scene.add
      .rectangle(5, 2, 12, 7.5, limbFill)
      .setStrokeStyle(1.5, this.accentHex, 1);
    const frontGauntlet = scene.add
      .rectangle(12, 2, 9, 9, this.accentHex, 1)
      .setStrokeStyle(1.8, 0xffffff, 0.9);
    this.frontElbow.add([frontForearm, frontGauntlet, frontElbowPad]);
    this.frontShoulder.add([frontUpperArm, this.frontElbow]);

    // Escudo de bloqueo
    this.shieldBubble = scene.add.circle(18, -48, 28, this.accentHex, 0.22);
    this.shieldBubble.setStrokeStyle(2.5, this.accentHex, 0.9);
    this.shieldBubble.setVisible(false);

    this.bodyGroup.add([
      this.backShoulder,
      this.leftHip,
      this.rightHip,
      this.torso,
      this.armorPlate,
      shoulderLeft,
      shoulderRight,
      belt,
      this.chestCoreGlow,
      this.chestCore,
      this.headGroup,
      this.frontShoulder,
      this.shieldBubble,
    ]);

    // 7. Accesorios equipados (katanas, shurikens, auras) con glow encima
    this.buildEquippedArtifactsVisuals(scene);

    // 8. Accesorios reales de Skin (gorro de Navidad, corona glacial, halo, bufanda)
    this.buildSkinAccessoryVisuals(scene, activeSkin);

    this.applyFacing();
  }

  private buildSkinAccessoryVisuals(
    scene: Phaser.Scene,
    skin: FighterSkin
  ): void {
    if (skin.accessory === "none") return;

    this.skinAccessoryGroup = scene.add.container(0, 0);
    const isGreenFestive = this.fighter.id === "echo";
    const hatColor = isGreenFestive ? 0x059669 : 0xdc2626;
    const hatStroke = isGreenFestive ? 0x064e3b : 0x991b1b;

    if (skin.accessory === "santaHat") {
      // Cono rojo o verde del gorro navideño
      const hatCone = scene.add
        .polygon(0, -14, [-10, 4, -2, -12, 11, -7, 8, 4], hatColor, 1)
        .setStrokeStyle(1.5, hatStroke, 1);
      // Borde blanco peludo
      const hatBrim = scene.add
        .rectangle(0, -10, 22, 5.5, 0xffffff, 1)
        .setStrokeStyle(1, 0xe2e8f0, 1);
      // Punta / borla blanca
      const pomPom = scene.add
        .circle(-11, -21, 4.2, 0xffffff, 1)
        .setStrokeStyle(1, 0xe2e8f0, 1);
      // Bufanda invernal en el cuello
      const neckScarf = scene.add
        .rectangle(0, -61, 20, 5, hatColor, 0.95)
        .setStrokeStyle(1, 0xffffff, 0.85);
      const scarfTail = scene.add
        .polygon(-10, -56, [0, -3, -8, 9, -2, 11, 4, -1], hatColor, 0.95)
        .setStrokeStyle(1, 0xffffff, 0.85);
      this.skinAccessoryGroup.add([hatCone, hatBrim, pomPom]);
      this.bodyGroup.add([neckScarf, scarfTail]);
    } else if (skin.accessory === "frostCrown") {
      const crown = scene.add
        .polygon(
          0,
          -12,
          [-10, 4, -8, -7, -3, 0, 0, -9, 3, 0, 8, -7, 10, 4],
          0xa5f3fc,
          0.95
        )
        .setStrokeStyle(1.5, 0x0284c7, 1);
      const gem = scene.add.circle(0, -13, 2.2, 0xffffff, 1);
      const frostScarf = scene.add
        .rectangle(0, -61, 20, 4.5, 0x0ea5e9, 0.9)
        .setStrokeStyle(1, 0xe0f2fe, 0.9);
      this.skinAccessoryGroup.add([crown, gem]);
      this.bodyGroup.add(frostScarf);
    } else if (skin.accessory === "goldHalo") {
      const halo = scene.add
        .ellipse(0, -17, 22, 6.5, this.accentHex, 0.15)
        .setStrokeStyle(2.5, this.accentHex, 1);
      const innerHalo = scene.add
        .ellipse(0, -17, 16, 4.2, 0xffffff, 0)
        .setStrokeStyle(1, 0xffffff, 0.85);
      this.skinAccessoryGroup.add([halo, innerHalo]);
    }

    this.headGroup.add(this.skinAccessoryGroup);
  }

  private buildEquippedArtifactsVisuals(scene: Phaser.Scene): void {
    for (const artId of this.equippedArtifactIds) {
      const artifact = getArtifactById(artId);
      if (!artifact || artifact.fighterId !== this.fighter.id) continue;

      const artColor = Phaser.Display.Color.HexStringToColor(
        artifact.accentColor
      ).color;

      if (artifact.slot === "weapon") {
        const lowerName = artifact.name.toLowerCase();
        if (lowerName.includes("espada") || lowerName.includes("hoja")) {
          // Katana / Espada cyber-ninja brillante en mano delantera
          const glowBlade = scene.add
            .polygon(24, -4, [-12, -2, 18, -3, 24, 0, 18, 3, -12, 2], artColor, 0.38)
            .setStrokeStyle(2, 0xffffff, 0.9);
          const katanaBlade = scene.add.polygon(
            24,
            -4,
            [-10, -1.2, 17, -2, 22, 0, 17, 1.8, -10, 1.2],
            0xffffff,
            0.96
          );
          const hilt = scene.add
            .rectangle(13, -4, 3, 8, 0xfacc15)
            .setStrokeStyle(1, artColor, 1);
          this.frontElbow.add([glowBlade, katanaBlade, hilt]);
        } else if (lowerName.includes("dagas") || lowerName.includes("arco")) {
          // Dagas gemelas + shurikens luminosos orbitales
          const daggerGlow = scene.add
            .polygon(18, 2, [0, -3, 14, 0, 0, 3], artColor, 0.5)
            .setStrokeStyle(1.6, 0xffffff, 0.95);
          const daggerCore = scene.add.polygon(
            18,
            2,
            [2, -1.2, 13, 0, 2, 1.2],
            0xffffff,
            0.95
          );
          this.frontElbow.add([daggerGlow, daggerCore]);

          const shuriken = scene.add.container(-16, -68);
          const starA = scene.add
            .polygon(0, 0, [0, -8, 2, -2, 8, 0, 2, 2, 0, 8, -2, 2, -8, 0, -2, -2], artColor, 0.95)
            .setStrokeStyle(1.5, 0xffffff, 0.95);
          const starGlow = scene.add.circle(0, 0, 10, artColor, 0.22);
          shuriken.add([starGlow, starA]);
          this.bodyGroup.add(shuriken);
          this.shurikenOrbiters.push(shuriken);
        } else {
          // Guanteletes energéticos potenciados con contorno glow
          const fistAura = scene.add
            .circle(12, 2, 7.5, artColor, 0.38)
            .setStrokeStyle(2, 0xffffff, 0.9);
          const backFistAura = scene.add
            .circle(10, 3, 6.5, artColor, 0.35)
            .setStrokeStyle(1.8, 0xffffff, 0.85);
          this.frontElbow.add(fistAura);
          this.backElbow.add(backFistAura);
        }
      } else {
        // Accesorio: aura brillante, capa o bufanda energética con glow
        const accAura = scene.add
          .circle(0, -48, 36, artColor, 0.1)
          .setStrokeStyle(1.8, artColor, 0.72);
        this.bodyGroup.addAt(accAura, 0);
        this.accessoryGlowRings.push(accAura);

        if (artifact.name.toLowerCase().includes("capa")) {
          const cape = scene.add
            .polygon(-12, -44, [4, -14, -14, 16, -2, 18, 8, -6], artColor, 0.52)
            .setStrokeStyle(1.5, 0xffffff, 0.7);
          this.bodyGroup.addAt(cape, 1);
        } else if (artifact.name.toLowerCase().includes("bufanda")) {
          const glowingScarf = scene.add
            .rectangle(-16, -66, 22, 5, artColor, 0.85)
            .setStrokeStyle(1.2, 0xffffff, 0.85);
          this.headGroup.addAt(glowingScarf, 0);
        }
      }
    }
  }

  private buildHeadCrest(scene: Phaser.Scene): Phaser.GameObjects.GameObject[] {
    switch (this.fighter.id) {
      case "kai":
        return [
          scene.add.triangle(-1, -12, -8, 5, 0, -6, 8, 5, this.accentHex, 0.95),
        ];
      case "nova":
        return [scene.add.rectangle(0, -11, 22, 4, this.accentHex, 0.95)];
      case "rex":
        return [scene.add.rectangle(0, -12, 7, 8, this.accentHex, 1)];
      case "lyra":
        return [
          scene.add.triangle(-10, -2, 0, -4, -12, 5, 0, 4, this.accentHex, 0.95),
        ];
      case "blaze":
        return [
          scene.add.triangle(0, -13, -7, 6, 0, -9, 7, 6, 0xff5500, 1),
        ];
      case "echo":
        return [
          scene.add
            .circle(0, 0, 13, this.accentHex, 0.12)
            .setStrokeStyle(1.5, this.accentHex, 0.85),
        ];
      case "vex":
        return [
          scene.add.rectangle(-5, -11, 5, 5, this.accentHex, 1),
          scene.add.rectangle(5, -11, 5, 5, 0x38bdf8, 1),
        ];
      case "aether":
        return [
          scene.add
            .ellipse(0, -16, 18, 4.5, 0xffffff, 0)
            .setStrokeStyle(1.8, 0xe0e7ff, 0.95),
        ];
      default:
        return [];
    }
  }

  public get isGrounded(): boolean {
    return this.y >= GROUND_Y - 0.5;
    // Aplicar accesorio y aura visual de skin equipada
    this.applySkin(this.skinId);
  }

  public applySkin(skinId?: string): void {
    const skin = getSkinById(this.fighter.id, skinId);
    this.skinId = skin.id;
    const accent = Phaser.Display.Color.HexStringToColor(skin.accentColor).color;
    const aura = Phaser.Display.Color.HexStringToColor(skin.auraColor).color;
    const primary =
      skin.rarity === "base"
        ? 0x111726
        : Phaser.Display.Color.HexStringToColor(skin.primaryColor).color;

    this.accentHex = accent;
    this.primaryHex = primary;
    this.torso.setFillStyle(primary, 1).setStrokeStyle(1.8, accent, 0.95);
    this.chestCoreGlow.setFillStyle(accent, 0.35);
    this.chestCore.setStrokeStyle(1.5, accent, 1);
    this.visor.setFillStyle(accent, 1);
    this.scarfSegments.forEach((seg, idx) => {
      if (idx < 2) seg.setFillStyle(accent, 0.9 - idx * 0.15);
    });

    if (skin.rarity !== "base") {
      this.auraRing.setStrokeStyle(2.5, aura, 0.55);
      this.auraRing.setFillStyle(aura, 0.09);
      this.auraRing.setVisible(true);
    }

    if (this.skinAccessoryGroup) {
      this.skinAccessoryGroup.destroy(true);
      this.skinAccessoryGroup = null;
    }

    const scene = this.headGroup.scene;
    if (!scene || skin.accessory === "none") return;

    const accGroup = scene.add.container(0, -11);
    if (skin.accessory === "santaHat") {
      const brim = scene.add.rectangle(0, 0, 20, 4.5, 0xf8fafc);
      const cone = scene.add.polygon(0, -6, [-8, 4, 8, 4, -2, -10], 0xdc2626);
      const pom = scene.add.circle(-2, -14, 3.2, 0xffffff);
      accGroup.add([cone, brim, pom]);
    } else if (skin.accessory === "frostCrown") {
      const crown = scene.add
        .polygon(0, -3, [-9, 4, -6, -5, -2, 0, 0, -7, 2, 0, 6, -5, 9, 4], 0x38bdf8)
        .setStrokeStyle(1.2, 0xe0f2fe, 0.95);
      accGroup.add(crown);
    } else if (skin.accessory === "goldHalo") {
      const halo = scene.add
        .ellipse(0, -6, 18, 5, aura, 0.15)
        .setStrokeStyle(1.8, aura, 0.95);
      accGroup.add(halo);
    }

    this.skinAccessoryGroup = accGroup;
    this.headGroup.add(accGroup);
  }

  public applyEquippedArtifacts(ids: string[]): void {
    this.equippedArtifactIds = [...ids];
    this.artifactBonuses = computeFighterArtifactBonuses(
      this.fighter.id,
      this.equippedArtifactIds
    );
  }

  public applyUpgradeLevels(levels?: Partial<FighterUpgradeLevels> | null): void {
    const prevMaxHp = this.maxHp;
    this.upgradeLevels = normalizeUpgradeLevels(levels);
    this.upgradeMults = computeUpgradeMultipliers(this.upgradeLevels);
    const nextMaxHp = Math.round(
      this.fighter.stats.hp * 2 * this.upgradeMults.hpMult
    );
    if (nextMaxHp !== prevMaxHp) {
      const ratio = prevMaxHp > 0 ? this.hp / prevMaxHp : 1;
      this.maxHp = nextMaxHp;
      this.hp = Math.round(nextMaxHp * ratio);
    }
  }

  public getMoveSpeed(): number {
    return (
      (155 + this.fighter.stats.speed * 2.35) *
      this.artifactBonuses.speedMult *
      this.upgradeMults.speedMult
    );
  }

  public getBasePower(): number {
    return (
      (7 + this.fighter.stats.power * 0.15) *
      this.artifactBonuses.damageMult *
      this.upgradeMults.powerMult
    );
  }

  public getDefenseFactor(): number {
    const baseMitigation = (this.fighter.stats.defense * 0.3) / 100;
    const totalMitigation = Math.min(
      0.55,
      baseMitigation + this.artifactBonuses.defenseBonus
    );
    return 1 - totalMitigation;
  }

  public getEnergyGainMultiplier(): number {
    return this.artifactBonuses.energyGainMult;
  }

  public resetForRound(startX: number, facing: 1 | -1): void {
    this.x = startX;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.energy = 25;
    this.action = "idle";
    this.actionElapsed = 0;
    this.actionSeq += 1;
    this.stunRemaining = 0;
    this.invulnRemaining = 0;
    this.hasDealtHitThisAction = false;
    this.comboHits = 0;
    this.comboResetTimer = 0;
    this.flashTimer = 0;
    this.torso.setFillStyle(0x111726);
    this.head.setFillStyle(0x161d2f);
    this.applyFacing();
  }

  public setAction(next: CombatAction): void {
    if (this.action === "ko") return;
    if (
      this.action !== next ||
      next === "light" ||
      next === "heavy" ||
      next === "special"
    ) {
      this.action = next;
      this.actionElapsed = 0;
      this.hasDealtHitThisAction = false;
      this.actionSeq += 1;
      this.lastActionUsed = next;
    }
  }

  public triggerHitFlash(): void {
    this.flashTimer = 130;
    this.torso.setFillStyle(0xffffff);
    this.head.setFillStyle(0xffffff);
  }

  public applyFacing(): void {
    this.bodyGroup.setScale(this.facing * FIGHTER_SCALE, FIGHTER_SCALE);
  }

  public clampToArena(): void {
    if (this.x < STAGE_LEFT) {
      this.x = STAGE_LEFT;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > STAGE_RIGHT) {
      this.x = STAGE_RIGHT;
      if (this.vx > 0) this.vx = 0;
    }
    if (this.y > GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
    }
  }

  public updateVisuals(deltaMs: number, timeMs: number): void {
    this.container.setPosition(this.x, this.y);
    this.applyFacing();

    // Sombra dinámica según altura del salto
    const heightRatio = Phaser.Math.Clamp(
      1 - (GROUND_Y - this.y) / 220,
      0.35,
      1
    );
    this.shadow.setScale(heightRatio, heightRatio);
    this.shadow.setPosition(0, GROUND_Y - this.y + 4);

    if (this.flashTimer > 0) {
      this.flashTimer -= deltaMs;
      if (this.flashTimer <= 0) {
        this.torso.setFillStyle(0x111726);
        this.head.setFillStyle(0x161d2f);
      }
    }

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= deltaMs;
      if (this.comboResetTimer <= 0) {
        this.comboHits = 0;
      }
    }

    // Pulso de núcleo del pecho, auras de accesorios y shurikens orbitales
    const corePulse = 0.85 + Math.sin(timeMs * 0.009) * 0.2;
    this.chestCoreGlow.setScale(corePulse + (this.energy >= 50 ? 0.3 : 0));

    for (const ring of this.accessoryGlowRings) {
      ring.setScale(1 + Math.sin(timeMs * 0.007) * 0.06);
    }
    for (const shuriken of this.shurikenOrbiters) {
      shuriken.angle += deltaMs * 0.38;
      shuriken.y = -68 + Math.sin(timeMs * 0.006) * 5;
    }

    // Animación de cinta trasera al viento
    const windBoost = Math.min(18, Math.abs(this.vx) * 0.04);
    this.scarfSegments.forEach((seg, idx) => {
      const wave = Math.sin(timeMs * 0.011 - idx * 0.95) * (3 + idx * 1.6);
      seg.y = -1 + idx * 1.5 + wave * 0.55;
      seg.x = -12 - idx * 8 - windBoost * (idx * 0.25);
      seg.setAngle(wave * 2.2 - windBoost * 0.5);
    });

    this.shieldBubble.setVisible(this.action === "block");
    this.auraRing.setVisible(this.energy >= 50 && this.action !== "ko");
    if (this.auraRing.visible) {
      const pulse = 1 + Math.sin(timeMs * 0.008) * 0.09;
      this.auraRing.setScale(pulse);
    }

    // Reset de poses articuladas
    this.bodyGroup.setAngle(0);
    this.bodyGroup.setPosition(0, 0);
    this.headGroup.setPosition(0, -72);
    this.headGroup.setAngle(0);
    this.leftHip.setAngle(0);
    this.leftKneePivot.setAngle(0);
    this.rightHip.setAngle(0);
    this.rightKneePivot.setAngle(0);
    this.frontShoulder.setPosition(8, -55);
    this.frontShoulder.setAngle(0);
    this.frontElbow.setAngle(0);
    this.backShoulder.setPosition(-9, -56);
    this.backShoulder.setAngle(0);
    this.backElbow.setAngle(0);

    switch (this.action) {
      case "idle": {
        const bob = Math.sin(timeMs * 0.006) * 1.8;
        this.bodyGroup.y = bob;
        this.leftHip.setAngle(10);
        this.leftKneePivot.setAngle(-14);
        this.rightHip.setAngle(-12);
        this.rightKneePivot.setAngle(16);
        this.frontShoulder.setAngle(-22 + Math.sin(timeMs * 0.006) * 5);
        this.frontElbow.setAngle(-45);
        this.backShoulder.setAngle(16);
        this.backElbow.setAngle(-30);
        break;
      }
      case "walk": {
        const stride = Math.sin(timeMs * 0.018);
        this.leftHip.setAngle(stride * 28);
        this.leftKneePivot.setAngle(Math.max(0, -stride * 26));
        this.rightHip.setAngle(-stride * 28);
        this.rightKneePivot.setAngle(Math.max(0, stride * 26));
        this.bodyGroup.y = Math.abs(stride) * -3.5;
        this.bodyGroup.setAngle(4);
        this.frontShoulder.setAngle(-stride * 22);
        this.frontElbow.setAngle(-38);
        this.backShoulder.setAngle(stride * 22);
        this.backElbow.setAngle(-35);
        break;
      }
      case "jump": {
        this.leftHip.setAngle(28);
        this.leftKneePivot.setAngle(40);
        this.rightHip.setAngle(-22);
        this.rightKneePivot.setAngle(32);
        this.frontShoulder.setAngle(-45);
        this.frontElbow.setAngle(-40);
        this.backShoulder.setAngle(35);
        this.backElbow.setAngle(-25);
        break;
      }
      case "block": {
        this.bodyGroup.y = 4;
        this.leftHip.setAngle(14);
        this.leftKneePivot.setAngle(18);
        this.rightHip.setAngle(-16);
        this.rightKneePivot.setAngle(22);
        this.frontShoulder.setPosition(11, -57);
        this.frontShoulder.setAngle(-58);
        this.frontElbow.setAngle(-68);
        this.backShoulder.setPosition(2, -55);
        this.backShoulder.setAngle(-46);
        this.backElbow.setAngle(-58);
        break;
      }
      case "light": {
        const t = Math.min(1, this.actionElapsed / 270);
        const extend = Math.sin(t * Math.PI);
        this.bodyGroup.setAngle(extend * 8);
        this.frontShoulder.setPosition(9 + extend * 8, -56);
        this.frontShoulder.setAngle(-85 * extend);
        this.frontElbow.setAngle(0);
        this.backShoulder.setAngle(24);
        break;
      }
      case "heavy": {
        const t = Math.min(1, this.actionElapsed / 460);
        const swing = Math.sin(t * Math.PI);
        this.bodyGroup.setAngle(swing * 16);
        this.rightHip.setAngle(-swing * 88);
        this.rightKneePivot.setAngle(swing * 18);
        this.frontShoulder.setAngle(-swing * 105);
        this.frontElbow.setAngle(-15);
        break;
      }
      case "special": {
        const t = Math.min(1, this.actionElapsed / 620);
        const surge = Math.sin(t * Math.PI);
        this.bodyGroup.setAngle(surge * 20);
        this.frontShoulder.setPosition(11 + surge * 10, -56);
        this.frontShoulder.setAngle(-92 * surge);
        this.frontElbow.setAngle(0);
        this.backShoulder.setPosition(-4 + surge * 8, -56);
        this.backShoulder.setAngle(-82 * surge);
        this.backElbow.setAngle(0);
        this.auraRing.setVisible(true);
        this.auraRing.setScale(1.25 + surge * 0.55);
        break;
      }
      case "hit": {
        this.bodyGroup.setAngle(-18);
        this.bodyGroup.x = -5;
        this.headGroup.setAngle(-14);
        break;
      }
      case "ko": {
        this.bodyGroup.setAngle(-88);
        this.bodyGroup.setPosition(-24, -18);
        break;
      }
    }
  }
}
