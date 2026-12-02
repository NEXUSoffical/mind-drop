// gear.js - The Official Ghost Hunter Arsenal (34 Weapons Across 6 Tiers!)

const weaponDatabase = [
    // --- COMMONS (5) ---
    { id: "w_01", name: "Kitchen Knife", rarity: "Common", atk: 3, image: "gear/knife.png", cssFilter: "none" },
    { id: "w_02", name: "Rusty Sword", rarity: "Common", atk: 4, image: "gear/rusty_sword.png", cssFilter: "none" },
    { id: "w_03", name: "Wooden Club", rarity: "Common", atk: 2, image: "gear/club.png", cssFilter: "none" },
    { id: "w_04", name: "Basic Axe", rarity: "Common", atk: 5, image: "gear/axe.png", cssFilter: "none" },
    { id: "w_05", name: "Iron Dagger", rarity: "Common", atk: 4, image: "gear/dagger.png", cssFilter: "none" },

    // --- UNCOMMONS (5) ---
    { id: "w_06", name: "Steel Katana", rarity: "Uncommon", atk: 12, image: "gear/katana.png", cssFilter: "none" },
    { id: "w_12", name: "Venom Dagger", rarity: "Uncommon", atk: 14, image: "gear/dagger.png", cssFilter: "hue-rotate(90deg) brightness(1.2)" },
    { id: "w_19", name: "Iron Halberd", rarity: "Uncommon", atk: 15, image: "gear/trident.png", cssFilter: "grayscale(0.75)" },
    { id: "w_20", name: "Brawler's Hammer", rarity: "Uncommon", atk: 16, image: "gear/warhammer.png", cssFilter: "grayscale(0.8) brightness(0.95)" },
    { id: "w_21", name: "Silver Broadsword", rarity: "Uncommon", atk: 17, image: "gear/greatsword.png", cssFilter: "saturate(0.3) brightness(1.05)" },

    // --- RARES (7) ---
    { id: "w_07", name: "Blood Axe", rarity: "Rare", atk: 20, image: "gear/bloodaxe.png", cssFilter: "none" },
    { id: "w_08", name: "Fire Sword", rarity: "Rare", atk: 22, image: "gear/fire_sword.png", cssFilter: "none" },
    { id: "w_09", name: "Ecto-Saber", rarity: "Rare", atk: 24, image: "gear/ecto_saber.png", cssFilter: "none" },
    { id: "w_13", name: "Amethyst Katana", rarity: "Rare", atk: 26, image: "gear/katana.png", cssFilter: "hue-rotate(250deg) saturate(2)" },
    { id: "w_22", name: "Tidebreaker Trident", rarity: "Rare", atk: 27, image: "gear/trident.png", cssFilter: "none" },
    { id: "w_23", name: "Magma Doomhammer", rarity: "Rare", atk: 28, image: "gear/warhammer.png", cssFilter: "none" },
    { id: "w_24", name: "Nightfall Scythe", rarity: "Rare", atk: 30, image: "gear/reaper_scythe.png", cssFilter: "hue-rotate(40deg)" },

    // --- EPICS (7) ---
    { id: "w_10", name: "Aqueous Katana", rarity: "Epic", atk: 35, image: "gear/aqueous_katana.png", cssFilter: "none" },
    { id: "w_14", name: "Shadow Saber", rarity: "Epic", atk: 38, image: "gear/ecto_saber.png", cssFilter: "grayscale(1) brightness(1.5)" },
    { id: "w_15", name: "Glacial Axe", rarity: "Epic", atk: 40, image: "gear/bloodaxe.png", cssFilter: "hue-rotate(180deg) brightness(1.3)" },
    { id: "w_25", name: "Spectral Reaper Scythe", rarity: "Epic", atk: 42, image: "gear/reaper_scythe.png", cssFilter: "none" },
    { id: "w_26", name: "Stormcaller Trident", rarity: "Epic", atk: 44, image: "gear/trident.png", cssFilter: "hue-rotate(45deg) brightness(1.25)" },
    { id: "w_27", name: "Infernal Warmaul", rarity: "Epic", atk: 46, image: "gear/warhammer.png", cssFilter: "hue-rotate(-25deg) saturate(1.6) brightness(1.15)" },
    { id: "w_28", name: "Paladin Greatsword", rarity: "Epic", atk: 48, image: "gear/greatsword.png", cssFilter: "hue-rotate(15deg)" },

    // --- LEGENDARIES (5) ---
    { id: "w_11", name: "The Soul Render", rarity: "Legendary", atk: 60, image: "gear/soul_render.png", cssFilter: "none" },
    { id: "w_16", name: "The Void Render", rarity: "Legendary", atk: 65, image: "gear/soul_render.png", cssFilter: "hue-rotate(180deg) brightness(1.5) saturate(1.2)" },
    { id: "w_29", name: "Celestial Excalibur", rarity: "Legendary", atk: 68, image: "gear/greatsword.png", cssFilter: "none" },
    { id: "w_30", name: "Leviathan's Wrath", rarity: "Legendary", atk: 72, image: "gear/trident.png", cssFilter: "hue-rotate(190deg) saturate(1.8) brightness(1.3)" },
    { id: "w_31", name: "Crimson Deathscythe", rarity: "Legendary", atk: 76, image: "gear/reaper_scythe.png", cssFilter: "hue-rotate(-40deg) saturate(1.8) brightness(1.25)" },

    // --- MYTHICS (5 — ULTRA-RARE CHASE TIER) ---
    { id: "w_17", name: "The Toxic Render", rarity: "Mythic", atk: 90, image: "gear/soul_render.png", cssFilter: "hue-rotate(90deg) brightness(1.8) contrast(1.2)" },
    { id: "w_18", name: "Corrupted Katana", rarity: "Mythic", atk: 100, image: "gear/aqueous_katana.png", cssFilter: "invert(1) hue-rotate(180deg) brightness(1.5)" },
    { id: "w_32", name: "Eclipse Soulscythe", rarity: "Mythic", atk: 105, image: "gear/reaper_scythe.png", cssFilter: "hue-rotate(260deg) saturate(2.0) brightness(1.4)" },
    { id: "w_33", name: "Ragnarok Worldbreaker", rarity: "Mythic", atk: 115, image: "gear/warhammer.png", cssFilter: "hue-rotate(210deg) saturate(2.2) brightness(1.45)" },
    { id: "w_34", name: "Godslayer Excalibur", rarity: "Mythic", atk: 125, image: "gear/greatsword.png", cssFilter: "hue-rotate(290deg) saturate(2.2) brightness(1.35)" }
];
