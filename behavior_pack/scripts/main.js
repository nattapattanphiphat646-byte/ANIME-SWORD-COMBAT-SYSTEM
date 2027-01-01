import { world, system, EntityDamageCause, EquipmentSlot } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

/*
 * ANIME SWORD COMBAT SYSTEM - prototype v0.1.0
 * Skill activator: hold/use the Skill Menu item, then choose an ability.
 * All durations are expressed in 20 ticks per second.
 */

const SWORDS = {
  // Keep these values aligned with minecraft:damage in each item definition.
  "ascs:wooden_katana": { base: 2, label: "Wooden Katana" },
  "ascs:stone_katana": { base: 3, label: "Stone Katana" },
  "ascs:iron_katana": { base: 3, label: "Iron Katana" },
  "ascs:golden_katana": { base: 2, label: "Golden Katana" },
  "ascs:diamond_katana": { base: 4, label: "Diamond Katana" },
  "ascs:netherite_katana": { base: 4, label: "Netherite Katana" }
};

const SKILLS = [
  { id: "flash", name: "FLASH SLASH", cooldown: 96, description: "Dash forward and slash for 80% weapon base damage." },
  { id: "rapid", name: "RAPID SLASH", cooldown: 168, description: "A 2-second flurry: 10 hits, each dealing 6% base damage." },
  { id: "aerial", name: "AERIAL EXECUTION", cooldown: 240, description: "Rush a target, lift it, then strike 3 times for 31% each." },
  { id: "inferno", name: "INFERNO BLADE", cooldown: 460, description: "Dash slash, charge for 2 seconds, then release a 142% fire wave." }
];

const comboState = new Map();
const cooldowns = new Map();
const flameSoulUntil = new Map();
const channeling = new Set();

function getMainhand(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    return eq ? eq.getEquipment(EquipmentSlot.Mainhand) : undefined;
  } catch { return undefined; }
}

function getSword(player) {
  const item = getMainhand(player);
  return item ? SWORDS[item.typeId] : undefined;
}

function key(player, skillId) {
  return player.id + ":" + skillId;
}

function remaining(player, skillId) {
  const until = cooldowns.get(key(player, skillId)) ?? 0;
  return Math.max(0, until - system.currentTick);
}

function startCooldown(player, skill) {
  cooldowns.set(key(player, skill.id), system.currentTick + skill.cooldown);
}

function tell(player, message) {
  try { player.sendMessage("§6[ASCS]§r " + message); } catch {}
}

function actionbar(player, message) {
  try { player.onScreenDisplay.setActionBar(message); } catch {}
}

function forward(player) {
  const d = player.getViewDirection();
  const len = Math.sqrt(d.x * d.x + d.z * d.z) || 1;
  return { x: d.x / len, y: d.y, z: d.z / len };
}

function getTargets(player, range, cone = -0.15) {
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let entities = [];
  try {
    entities = player.dimension.getEntities({ location: origin, maxDistance: range });
  } catch { return []; }
  return entities.filter(entity => {
    if (entity.id === player.id || !entity.isValid) return false;
    try {
      const p = entity.location;
      const dx = p.x - origin.x, dy = p.y - origin.y, dz = p.z - origin.z;
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / length;
      return dot >= cone;
    } catch { return false; }
  });
}

function damage(player, target, amount) {
  try {
    target.applyDamage(Math.max(0.1, amount), {
      cause: EntityDamageCause.magic,
      damagingEntity: player
    });
  } catch {}
}

function stun(target, ticks) {
  try {
    target.addEffect("slowness", ticks, { amplifier: 10, showParticles: false });
    target.addEffect("weakness", ticks, { amplifier: 4, showParticles: false });
  } catch {}
}

function dash(player, strength = 1.45) {
  const d = player.getViewDirection();
  try {
    player.applyImpulse({ x: d.x * strength, y: Math.max(0.12, d.y * 0.25), z: d.z * strength });
  } catch {}
}

function particle(player, id, offset = 1) {
  try {
    const p = player.getHeadLocation();
    player.dimension.spawnParticle(id, { x: p.x + offset * 0.2, y: p.y - 0.4, z: p.z });
  } catch {}
}

function useFlash(player, base, bonus) {
  dash(player, 1.8);
  const targets = getTargets(player, 3.8, 0.25);
  if (targets.length) {
    damage(player, targets[0], base * 0.8 + bonus);
    try { targets[0].addEffect("slowness", 30, { amplifier: 1, showParticles: false }); } catch {}
  }
  tell(player, "FLASH SLASH!");
}

function useRapid(player, base, bonus) {
  if (channeling.has(player.id)) return false;
  channeling.add(player.id);
  tell(player, "RAPID SLASH!");
  let hit = 0;
  const run = system.runInterval(() => {
    if (!player.isValid || !getSword(player) || hit >= 10) {
      system.clearRun(run);
      channeling.delete(player.id);
      return;
    }
    hit++;
    for (const target of getTargets(player, 3.5, 0.05)) {
      damage(player, target, base * 0.06 + bonus);
      stun(target, 4);
    }
    particle(player, "minecraft:critical_hit_emitter", 0.8);
  }, 4);
  return true;
}

function useAerial(player, base, bonus) {
  const targets = getTargets(player, 5, 0.1);
  const target = targets[0];
  if (!target) {
    tell(player, "No target in front.");
    return false;
  }
  dash(player, 1.65);
  stun(target, 32);
  // Combine an upward impulse with levitation to make the launch more visible.
  try {
    target.applyImpulse({ x: 0, y: 0.55, z: 0 });
    target.addEffect("levitation", 20, { amplifier: 1, showParticles: true });
    player.addEffect("slow_falling", 40, { amplifier: 0, showParticles: false });
  } catch {}
  let hit = 0;
  const run = system.runInterval(() => {
    if (!player.isValid || !target.isValid || hit >= 3) {
      system.clearRun(run);
      return;
    }
    hit++;
    damage(player, target, base * 0.31 + bonus);
  }, 4);
  tell(player, "AERIAL EXECUTION!");
}

function useInferno(player, base, bonus) {
  dash(player, 1.25);
  const openingTargets = getTargets(player, 3.5, 0.2);
  for (const target of openingTargets) damage(player, target, base + bonus);
  try { player.addEffect("resistance", 40, { amplifier: 4, showParticles: false }); } catch {}
  tell(player, "INFERNO BLADE: charging...");
  const run = system.runInterval(() => {
    if (!player.isValid) {
      system.clearRun(run);
      return;
    }
    particle(player, "minecraft:basic_flame_particle", 0.5);
  }, 4);
  system.runTimeout(() => {
    system.clearRun(run);
    if (!player.isValid) return;
    const targets = getTargets(player, 5, 0.05);
    for (const target of targets) {
      damage(player, target, base * 1.42 + bonus);
      try { target.setOnFire(3, true); } catch {}
    }
    tell(player, "INFERNO WAVE RELEASED!");
  }, 40);
}

function showSkillMenu(player) {
  const sword = getSword(player);
  if (!sword) {
    tell(player, "Hold an ASCS katana before opening the skill menu.");
    return;
  }
  const form = new ActionFormData()
    .title("§l§6ANIME SWORD COMBAT")
    .body("Weapon: " + sword.label + "\nChoose a skill. Cooldowns are shown below.");
  for (const skill of SKILLS) {
    const ticks = remaining(player, skill.id);
    const status = ticks > 0 ? " | Cooldown: " + (ticks / 20).toFixed(1) + "s" : " | READY";
    form.button(skill.name + status + "\n" + skill.description);
  }
  form.show(player).then(response => {
    if (response.canceled || response.selection === undefined) return;
    if (!player.isValid) return;
    const currentSword = getSword(player);
    if (!currentSword) {
      tell(player, "Skill cancelled: hold an ASCS katana.");
      return;
    }
    const skill = SKILLS[response.selection];
    const ticks = remaining(player, skill.id);
    if (ticks > 0) {
      tell(player, skill.name + " ready in " + (ticks / 20).toFixed(1) + "s.");
      return;
    }
    const bonus = flameSoulUntil.get(player.id) > system.currentTick ? sword.base * 0.03 : 0;
    let used = true;
    if (skill.id === "flash") useFlash(player, sword.base, bonus);
    if (skill.id === "rapid") used = useRapid(player, sword.base, bonus) !== false;
    if (skill.id === "aerial") used = useAerial(player, sword.base, bonus) !== false;
    if (skill.id === "inferno") useInferno(player, sword.base, bonus);
    if (used) startCooldown(player, skill);
  }).catch(() => tell(player, "Could not open the skill menu."));
}

world.afterEvents.itemUse.subscribe(event => {
  if (event.itemStack.typeId === "ascs:skill_menu") showSkillMenu(event.source);
});

world.afterEvents.entityHurt.subscribe(event => {
  const attacker = event.damageSource.damagingEntity;
  if (!attacker || attacker.typeId !== "minecraft:player") return;
  if (event.damageSource.cause !== EntityDamageCause.entityAttack) return;
  const sword = getSword(attacker);
  if (!sword) return;

  const old = comboState.get(attacker.id);
  const step = old && system.currentTick - old.tick <= 20 ? (old.step % 4) + 1 : 1;
  comboState.set(attacker.id, { step, tick: system.currentTick });
  const duration = step === 4 ? 14 : 10;
  stun(event.hurtEntity, duration);
  if (step === 4) {
    const d = attacker.getViewDirection();
    try { event.hurtEntity.applyImpulse({ x: d.x * 0.75, y: 0.28, z: d.z * 0.75 }); } catch {}
  }
  const bonus = flameSoulUntil.get(attacker.id) > system.currentTick ? sword.base * 0.03 : 0;
  if (bonus > 0) damage(attacker, event.hurtEntity, bonus);
  actionbar(attacker, "§6COMBO " + step + "/4" + (step === 4 ? "  §cFINISH!" : ""));
  const comboTick = system.currentTick;
  system.runTimeout(() => {
    const current = comboState.get(attacker.id);
    if (current && current.tick === comboTick && system.currentTick - current.tick >= 20) {
      comboState.delete(attacker.id);
    }
  }, 20);
});

world.afterEvents.entityDie.subscribe(event => {
  const attacker = event.damageSource.damagingEntity;
  if (!attacker || attacker.typeId !== "minecraft:player" || !getSword(attacker)) return;
  flameSoulUntil.set(attacker.id, system.currentTick + 200);
  tell(attacker, "FLAME SOUL awakened! +3% sword damage for 10s.");
});

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    const until = flameSoulUntil.get(player.id) ?? 0;
    if (until > system.currentTick) {
      if (system.currentTick % 10 === 0) particle(player, "minecraft:basic_flame_particle", 0.2);
    }
  }
}, 1);

world.afterEvents.playerSpawn.subscribe(event => {
  if (event.initialSpawn) {
    tell(event.player, "Welcome! Use /give @s ascs:skill_menu, then hold an ASCS katana and use the menu item.");
  }
});

world.afterEvents.playerLeave.subscribe(event => {
  comboState.delete(event.playerId);
  flameSoulUntil.delete(event.playerId);
  channeling.delete(event.playerId);
  for (const skill of SKILLS) cooldowns.delete(event.playerId + ":" + skill.id);
});
