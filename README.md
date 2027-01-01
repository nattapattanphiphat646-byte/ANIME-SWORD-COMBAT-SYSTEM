# ANIME SWORD COMBAT SYSTEM

Anime-action sword combat prototype for **Minecraft Bedrock Edition**.

## Project status

**Prototype v0.1.0**. This repository contains the first behavior-pack and resource-pack structure. It is an implementation in progress, not a finished or fully tested release. Test on a copy of a world before using it in a main survival world or multiplayer session.

## Included in this prototype

- Six custom katana items: wooden, stone, iron, golden, diamond and netherite.
- Custom sword attack damage is set to approximately 50% of the corresponding vanilla sword's base attack damage.
- Four-hit combo tracking on normal sword hits. Hits 1–3 apply a short stun; hit 4 applies a stronger stun and knockback. The combo resets after a 1-second gap.
- Skill Menu item opens a mobile-friendly form with four abilities and live cooldown text.
- FLASH SLASH: dash and 80% base weapon damage, 4.8-second cooldown.
- RAPID SLASH: ten strikes over 2 seconds, each 6% base damage, 8.4-second cooldown.
- AERIAL EXECUTION: target rush, upward launch impulse plus levitation, temporary slow falling for the player, and three 31% strikes, 12-second cooldown.
- INFERNO BLADE: dash, 2-second charge and a 142% fire wave, 23-second cooldown.
- FLAME SOUL: a sword kill refreshes a 10-second buff that adds 3% base weapon damage and a flame particle effect.
- Basic shaped crafting recipes for all six swords.
- Skill damage scaling values are aligned with the `minecraft:damage` values in all six sword item definitions.

## Important prototype limitations

Some requested effects are not fully implemented yet:

- The exact 4-block lift height still needs in-game tuning. Reliable movement/attack lock during RAPID SLASH, camera shake, screen dimming, bespoke attack animations and material-specific sound/visual sets are not implemented.
- INFERNO BLADE currently uses high Resistance during its charge rather than guaranteed invulnerability.
- Skill durability cost of 2 and the broken-but-repairable sword state are not implemented yet.
- The script uses Bedrock Script API events. Damage, crowd-control, particle and UI behavior must be verified in the target 26.70 build and in multiplayer. The engine may vary in how custom item attack damage and effects behave.

These limitations are documented intentionally so the repository does not present untested features as complete.

## Installation / test setup

1. Import or enable both `behavior_pack` and `resource_pack` in a test world.
2. Enable the Script API / Beta APIs experiment if the target Bedrock build requires it.
3. Craft one of the six custom katanas, or use commands:
   - `/give @s ascs:wooden_katana`
   - `/give @s ascs:stone_katana`
   - `/give @s ascs:iron_katana`
   - `/give @s ascs:golden_katana`
   - `/give @s ascs:diamond_katana`
   - `/give @s ascs:netherite_katana`
4. Give the skill selector with `/give @s ascs:skill_menu`.
5. Hold an ASCS katana, use the Skill Menu item, then select a skill.

## Repository layout

- `behavior_pack/manifest.json`: behavior pack manifest and Script API dependencies.
- `behavior_pack/items/`: custom swords and skill menu item.
- `behavior_pack/recipes/`: shaped sword recipes.
- `behavior_pack/scripts/main.js`: combo, skills, cooldowns, FLAME SOUL and menu logic.
- `resource_pack/manifest.json`: resource pack manifest.
- `resource_pack/textures/item_texture.json`: item icon atlas mapping.

## Recent engineering updates

- Skill-menu responses now re-check that the player is still valid and still holding an ASCS katana before starting a selected skill.
- Combo timeout cleanup now checks the exact hit tick captured by the timeout, reducing the chance of clearing a newer combo.
- AERIAL EXECUTION stops its repeating strike task if either the player or target becomes invalid.
- GitHub Actions now validates pack JSON and JavaScript syntax, then packages the Behavior Pack and Resource Pack into a downloadable `.mcaddon` artifact.

The automated workflow validates file structure and JavaScript syntax only. It does not replace in-game testing on Bedrock 26.70.

## Next development targets

1. Validate manifests and item definitions in Bedrock 26.70.
2. Add proper attack animation and per-material audio/VFX.
3. Implement exact stun/launch behavior, rapid-skill movement lock and the requested camera feedback.
4. Implement skill durability cost and broken-sword repair.
5. Build and test a distributable `.mcaddon` and run multiplayer tests.
