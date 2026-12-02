// =================================================================
// GHOST HUNTER GO - CHARACTER DATABASE & 5-ELEMENT MATRIX
// =================================================================

// 🌀 THE 5-ELEMENT MATRIX
// Spectral > Demonic > Void > Celestial > Beast > Spectral
const ELEMENT_INFO = {
    spectral: { name: "Spectral", icon: "🔮", color: "#a855f7", beats: "demonic", resists: "beast" },
    demonic:  { name: "Demonic",  icon: "🔥", color: "#ef4444", beats: "void",     resists: "spectral" },
    void:     { name: "Void",     icon: "🌌", color: "#06b6d4", beats: "celestial",resists: "demonic" },
    celestial:{ name: "Celestial",icon: "✨", color: "#facc15", beats: "beast",    resists: "void" },
    beast:    { name: "Beast",    icon: "🌿", color: "#22c55e", beats: "spectral", resists: "celestial" }
};

function getElementInfo(elem) {
    if (!elem) return ELEMENT_INFO.spectral;
    return ELEMENT_INFO[elem.toLowerCase()] || ELEMENT_INFO.spectral;
}

function calculateTypeAdvantage(attackerElem, defenderElem) {
    if (!attackerElem || !defenderElem) return { mult: 1.0, label: "" };
    const a = attackerElem.toLowerCase();
    const d = defenderElem.toLowerCase();
    const info = ELEMENT_INFO[a];
    if (info && info.beats === d) return { mult: 1.75, label: "SUPER EFFECTIVE!" };
    if (info && info.resists === d) return { mult: 0.65, label: "RESISTED" };
    return { mult: 1.0, label: "" };
}

// ⚔️ 4-MOVE TACTICAL KIT ARCHETYPES
const ELEMENT_MOVES = {
    spectral: [
        { id: "sp_1", name: "Soul Strike", type: "physical", spCost: -25, power: 1.0, desc: "Swift phantom strike (+25 SP)" },
        { id: "sp_2", name: "Banshee Wail", type: "spectral", spCost: 35, power: 1.65, desc: "Piercing cry chilling the soul" },
        { id: "sp_3", name: "Ghostly Cloak", type: "buff", spCost: 30, power: 0, effect: "shield", desc: "Phase out: +50% Defense" },
        { id: "sp_4", name: "Phantasm Rupture", type: "ultimate", spCost: 100, power: 3.2, desc: "Rips open the spirit realm" }
    ],
    demonic: [
        { id: "dm_1", name: "Blood Slash", type: "physical", spCost: -25, power: 1.0, desc: "Vicious claw strike (+25 SP)" },
        { id: "dm_2", name: "Hellfire Surge", type: "demonic", spCost: 35, power: 1.7, desc: "Flames scorching dark matter" },
        { id: "dm_3", name: "Vampiric Drain", type: "buff", spCost: 30, power: 0.9, effect: "heal", desc: "Drains 35% damage dealt as HP" },
        { id: "dm_4", name: "Crimson Eclipse", type: "ultimate", spCost: 100, power: 3.3, desc: "Cursed apocalyptic blood storm" }
    ],
    void: [
        { id: "vd_1", name: "Abyssal Lash", type: "physical", spCost: -25, power: 1.0, desc: "Void tendril strike (+25 SP)" },
        { id: "vd_2", name: "Cosmic Rift", type: "void", spCost: 35, power: 1.8, desc: "Black hole tear penetrating armor" },
        { id: "vd_3", name: "Event Horizon", type: "buff", spCost: 30, power: 0, effect: "shield", desc: "Absorbs and nullifies damage" },
        { id: "vd_4", name: "Singularity Collapse", type: "ultimate", spCost: 100, power: 3.5, desc: "Total space-time implosion" }
    ],
    celestial: [
        { id: "cl_1", name: "Solar Jab", type: "physical", spCost: -25, power: 1.0, desc: "Blinding light strike (+25 SP)" },
        { id: "cl_2", name: "Sunlight Beam", type: "celestial", spCost: 35, power: 1.65, desc: "Piercing ray of purified starfire" },
        { id: "cl_3", name: "Divine Aura", type: "buff", spCost: 30, power: 0, effect: "heal", desc: "Holy grace restores 35% HP" },
        { id: "cl_4", name: "Wrath of Heavens", type: "ultimate", spCost: 100, power: 3.2, desc: "Orbital golden thunderbolts" }
    ],
    beast: [
        { id: "bs_1", name: "Primal Maul", type: "physical", spCost: -25, power: 1.0, desc: "Fierce predator bite (+25 SP)" },
        { id: "bs_2", name: "Venom Fangs", type: "beast", spCost: 35, power: 1.7, desc: "Toxic fang strike poisoning target" },
        { id: "bs_3", name: "Apex Roar", type: "buff", spCost: 30, power: 0, effect: "buff_atk", desc: "Empowers next strike for +50% ATK" },
        { id: "bs_4", name: "Cataclysm Stampede", type: "ultimate", spCost: 100, power: 3.3, desc: "Unstoppable titan stampede" }
    ]
};

// ==========================================
// CHARACTER DATABASE (ALL 50 CRYPTIDS)
// ==========================================
const paranormalSpawns = [
    // 🟢 TIER 1 - Common (Rarity: Common)
    { name: "Goblin", element: "beast", rarity: "common", image: "brainrots/Goblin.png", baseHp: 40, baseAtk: 12, baseDef: 6, reward: 1 }, 
    { name: "Kappa", element: "beast", rarity: "common", image: "brainrots/Kappa.png", baseHp: 45, baseAtk: 10, baseDef: 12, reward: 1, type: "water" }, 
    { name: "Chupacabra", element: "beast", rarity: "common", image: "brainrots/Chupacabra.png", baseHp: 35, baseAtk: 15, baseDef: 5, reward: 1 }, 
    { name: "Kelpie", element: "spectral", rarity: "common", image: "brainrots/Kelpie.png", baseHp: 50, baseAtk: 11, baseDef: 8, reward: 1, type: "water" }, 
    { name: "Gremlin", element: "spectral", rarity: "common", image: "brainrots/Gremlin.png", baseHp: 30, baseAtk: 14, baseDef: 4, reward: 1 }, 
    { name: "Imp", element: "demonic", rarity: "common", image: "brainrots/Imp.png", baseHp: 35, baseAtk: 13, baseDef: 7, reward: 1 }, 
    { name: "Boggart", element: "spectral", rarity: "common", image: "brainrots/Boggart.png", baseHp: 40, baseAtk: 9, baseDef: 10, reward: 1 }, 
    { name: "Púca", element: "spectral", rarity: "common", image: "brainrots/Puca.png", baseHp: 38, baseAtk: 11, baseDef: 9, reward: 1 }, 
    { name: "Satyr", element: "beast", rarity: "common", image: "brainrots/Satyr.png", baseHp: 42, baseAtk: 8, baseDef: 8, reward: 1 }, 
    { name: "Jackalope", element: "beast", rarity: "common", image: "brainrots/Jackalope.png", baseHp: 32, baseAtk: 14, baseDef: 6, reward: 1 },

    // 🔵 TIER 2 - Uncommon (Rarity: Uncommon)
    { name: "Vampire", element: "demonic", rarity: "uncommon", image: "brainrots/Vampire.png", baseHp: 60, baseAtk: 22, baseDef: 12, reward: 3 }, 
    { name: "Werewolf", element: "beast", rarity: "uncommon", image: "brainrots/Werewolf.png", baseHp: 75, baseAtk: 25, baseDef: 15, reward: 3 }, 
    { name: "Wendigo", element: "spectral", rarity: "uncommon", image: "brainrots/Wendigo.png", baseHp: 50, baseAtk: 28, baseDef: 8, reward: 3 }, 
    { name: "Minotaur", element: "beast", rarity: "uncommon", image: "brainrots/Minotaur.png", baseHp: 85, baseAtk: 20, baseDef: 20, reward: 3 }, 
    { name: "Siren", element: "spectral", rarity: "uncommon", image: "brainrots/Siren.png", baseHp: 55, baseAtk: 18, baseDef: 10, reward: 3, type: "water" }, 
    { name: "Harpy", element: "demonic", rarity: "uncommon", image: "brainrots/Harpy.png", baseHp: 45, baseAtk: 24, baseDef: 9, reward: 3 }, 
    { name: "Banshee", element: "spectral", rarity: "uncommon", image: "brainrots/Banshee.png", baseHp: 50, baseAtk: 26, baseDef: 10, reward: 3 }, 
    { name: "Chimaera", element: "beast", rarity: "uncommon", image: "brainrots/Chimaera.png", baseHp: 70, baseAtk: 22, baseDef: 18, reward: 3 }, 
    { name: "Skinwalker", element: "spectral", rarity: "uncommon", image: "brainrots/Skinwalker.png", baseHp: 65, baseAtk: 19, baseDef: 14, reward: 3 }, 
    { name: "Tengu", element: "celestial", rarity: "uncommon", image: "brainrots/Tengu.png", baseHp: 60, baseAtk: 24, baseDef: 12, reward: 3 }, 

    // 🟣 TIER 3 - Rare (Rarity: Rare)
    { name: "Griffin", element: "celestial", rarity: "rare", image: "brainrots/Griffin.png", baseHp: 105, baseAtk: 35, baseDef: 22, reward: 10 }, 
    { name: "Manticore", element: "demonic", rarity: "rare", image: "brainrots/Manticore.png", baseHp: 95, baseAtk: 42, baseDef: 18, reward: 10 }, 
    { name: "Basilisk", element: "beast", rarity: "rare", image: "brainrots/Basilisk.png", baseHp: 85, baseAtk: 45, baseDef: 25, reward: 10 }, 
    { name: "Cyclops", element: "beast", rarity: "rare", image: "brainrots/Cyclops.png", baseHp: 130, baseAtk: 38, baseDef: 15, reward: 10 }, 
    { name: "Rakshasa", element: "demonic", rarity: "rare", image: "brainrots/Rakshasa.png", baseHp: 100, baseAtk: 32, baseDef: 24, reward: 10 }, 
    { name: "Oni", element: "demonic", rarity: "rare", image: "brainrots/Oni.png", baseHp: 120, baseAtk: 40, baseDef: 20, reward: 10 }, 
    { name: "Thunderbird", element: "celestial", rarity: "rare", image: "brainrots/Thunderbird.png", baseHp: 90, baseAtk: 44, baseDef: 16, reward: 10 }, 
    { name: "Sphinx", element: "celestial", rarity: "rare", image: "brainrots/Sphinx.png", baseHp: 115, baseAtk: 28, baseDef: 35, reward: 10 }, 
    { name: "Yeti", element: "beast", rarity: "rare", image: "brainrots/Yeti.png", baseHp: 125, baseAtk: 34, baseDef: 22, reward: 10 }, 
    { name: "Nuckelavee", element: "demonic", rarity: "rare", image: "brainrots/Nuckelavee.png", baseHp: 110, baseAtk: 36, baseDef: 12, reward: 10 }, 

    // 🔴 TIER 4 - Epic (Rarity: Epic)
    { name: "Kraken", element: "void", rarity: "epic", image: "brainrots/Kraken.png", baseHp: 320, baseAtk: 80, baseDef: 45, reward: 25, type: "water" }, 
    { name: "Hydra", element: "void", rarity: "epic", image: "brainrots/Hydra.png", baseHp: 280, baseAtk: 75, baseDef: 60, reward: 25 }, 
    { name: "Cerberus", element: "demonic", rarity: "epic", image: "brainrots/Cerberus.png", baseHp: 260, baseAtk: 85, baseDef: 50, reward: 25 }, 
    { name: "Roc", element: "celestial", rarity: "epic", image: "brainrots/Roc.png", baseHp: 210, baseAtk: 90, baseDef: 40, reward: 25 }, 
    { name: "Tarasque", element: "beast", rarity: "epic", image: "brainrots/Tarasque.png", baseHp: 300, baseAtk: 65, baseDef: 95, reward: 25 }, 
    { name: "Scylla", element: "void", rarity: "epic", image: "brainrots/Scylla.png", baseHp: 250, baseAtk: 88, baseDef: 48, reward: 25, type: "water" }, 
    { name: "Charybdis", element: "void", rarity: "epic", image: "brainrots/Charybdis.png", baseHp: 350, baseAtk: 60, baseDef: 40, reward: 25, type: "water" }, 
    { name: "Qilin", element: "celestial", rarity: "epic", image: "brainrots/Qilin.png", baseHp: 240, baseAtk: 70, baseDef: 75, reward: 25 }, 
    { name: "Gashadokuro", element: "spectral", rarity: "epic", image: "brainrots/Gashadokuro.png", baseHp: 270, baseAtk: 95, baseDef: 30, reward: 25 }, 
    { name: "Grootslang", element: "beast", rarity: "epic", image: "brainrots/Grootslang.png", baseHp: 310, baseAtk: 82, baseDef: 65, reward: 25 }, 

    // 🌟 TIER 5 - Secret / Eldritch (Rarity: Secret)
    { name: "Typhon", element: "demonic", rarity: "secret", image: "brainrots/Typhon.png", baseHp: 1200, baseAtk: 350, baseDef: 220, reward: 200 }, 
    { name: "Behemoth", element: "beast", rarity: "secret", image: "brainrots/Behemoth.png", baseHp: 1150, baseAtk: 250, baseDef: 280, reward: 150 }, 
    { name: "Jörmungandr", element: "void", rarity: "secret", image: "brainrots/Jörmungandr.png", baseHp: 1100, baseAtk: 280, baseDef: 260, reward: 160, type: "water" }, 
    { name: "Cipactli", element: "void", rarity: "secret", image: "brainrots/Cipactli.png", baseHp: 1080, baseAtk: 260, baseDef: 270, reward: 140, type: "water" }, 
    { name: "Tiamat", element: "void", rarity: "secret", image: "brainrots/Tiamat.png", baseHp: 1050, baseAtk: 300, baseDef: 240, reward: 160 }, 
    { name: "Leviathan", element: "void", rarity: "secret", image: "brainrots/Leviathan.png", baseHp: 1000, baseAtk: 260, baseDef: 300, reward: 150, type: "water" }, 
    { name: "Bakunawa", element: "celestial", rarity: "secret", image: "brainrots/Bakunawa.png", baseHp: 980, baseAtk: 285, baseDef: 200, reward: 140 }, 
    { name: "Vritra", element: "demonic", rarity: "secret", image: "brainrots/Vritra.png", baseHp: 950, baseAtk: 290, baseDef: 210, reward: 140 }, 
    { name: "Apophis", element: "void", rarity: "secret", image: "brainrots/Apophis.png", baseHp: 950, baseAtk: 340, baseDef: 150, reward: 150 }, 
    { name: "Fenrir", element: "celestial", rarity: "secret", image: "brainrots/Fenrir.png", baseHp: 900, baseAtk: 330, baseDef: 170, reward: 150 } 
];

window.paranormalSpawns = paranormalSpawns;
window.ELEMENT_INFO = ELEMENT_INFO;
window.ELEMENT_MOVES = ELEMENT_MOVES;
window.getElementInfo = getElementInfo;
window.calculateTypeAdvantage = calculateTypeAdvantage;

window.calculateEntityStats = function (creature) {
    if (!creature) return { maxHp: 50, atk: 12, def: 8 };
    const tpl = paranormalSpawns.find(
        c => c.name.toLowerCase() === String(creature.name || '').toLowerCase()
    );
    const rarityFallback = {
        common:   { hp: 40,   atk: 12,  def: 7 },
        uncommon: { hp: 65,   atk: 22,  def: 13 },
        rare:     { hp: 110,  atk: 38,  def: 20 },
        epic:     { hp: 275,  atk: 80,  def: 50 },
        secret:   { hp: 1050, atk: 290, def: 230 },
    }[String((creature.rarity || (tpl && tpl.rarity) || 'common')).toLowerCase()] || { hp: 45, atk: 12, def: 8 };

    const baseHp  = Number(creature.baseHp  || (tpl && tpl.baseHp)  || rarityFallback.hp);
    const baseAtk = Number(creature.baseAtk || (tpl && tpl.baseAtk) || rarityFallback.atk);
    const baseDef = Number(creature.baseDef || (tpl && tpl.baseDef) || rarityFallback.def);
    const lvl = Math.max(1, Number(creature.level) || 1);

    return {
        maxHp: Math.round(baseHp  * (1 + (lvl - 1) * 0.14)),
        atk:   Math.round(baseAtk * (1 + (lvl - 1) * 0.10)),
        def:   Math.round(baseDef * (1 + (lvl - 1) * 0.10)),
    };
};
