// =================================================================
// GHOST HUNTER GO - VISUAL HUNTER ITEM SHOP (shop.js)
// Painted Item Art | Live Hunter Outfit & Cape Previews | Pure In-Game ECTO
// =================================================================

const SHOP_COATS = [
    { id: 'basic',   storeId: null,                name: 'Rookie Hunter',       rarity: 'FREE',      gbp: 0,    color: '#94a3b8', desc: 'Your customizable starter Hunter' },
    { id: 'shadow',  storeId: 'ghg_coat_shadow',   name: 'Shadow Shinobi',      rarity: 'HERO SKIN', gbp: 2.49, color: '#ef4444', desc: 'Masked ninja with glowing red eyes & flowing crimson scarf' },
    { id: 'crimson', storeId: 'ghg_coat_crimson',  name: 'Vampire Lord',        rarity: 'HERO SKIN', gbp: 2.49, color: '#fbbf24', desc: 'Silver-haired gothic lord with tall royal collar & crimson eyes' },
    { id: 'glacial', storeId: 'ghg_coat_glacial',  name: 'Cyber Exorcist',      rarity: 'EPIC HERO', gbp: 2.99, color: '#38bdf8', desc: 'Neon-cyan helmeted cyber hunter with visor, core & thruster fins' },
    { id: 'gold',    storeId: 'ghg_coat_gold',     name: 'Golden Sun Paladin',  rarity: 'EPIC HERO', gbp: 2.99, color: '#fde047', desc: 'Winged golden greathelm knight with radiant floating halo' },
    { id: 'void',    storeId: 'ghg_coat_void',     name: 'Void Demon King',     rarity: 'LEGENDARY', gbp: 3.99, color: '#c084fc', desc: 'Horned eldritch overlord with pulsing violet demon wings' },
];

const SHOP_CAPES = [
    { id: 'none',    storeId: null,                name: 'No Cape',              rarity: 'FREE',     gbp: 0,    color: '#64748b', desc: 'Clean back with no cloak' },
    { id: '#b91c1c', storeId: 'ghg_cape_crimson',  name: 'Crimson Hunter Cape',  rarity: 'COSMETIC', gbp: 1.49, color: '#ef4444', desc: 'Flowing crimson battle cloak' },
    { id: '#181825', storeId: 'ghg_cape_shadow',   name: 'Shadow Black Cape',    rarity: 'COSMETIC', gbp: 1.49, color: '#94a3b8', desc: 'Stealth midnight hunter cloak' },
    { id: '#6d28d9', storeId: 'ghg_cape_violet',   name: 'Midnight Violet Cape', rarity: 'COSMETIC', gbp: 1.49, color: '#a855f7', desc: 'Spectral purple flowing cloak' },
    { id: '#0284c7', storeId: 'ghg_cape_frost',    name: 'Frost Cyan Cape',      rarity: 'COSMETIC', gbp: 1.49, color: '#38bdf8', desc: 'Glacial blue flowing cloak' },
];

let activeShopTab = 'all';

function ensureShopPlayerDefaults() {
    if (typeof playerData === 'undefined' || !playerData) return;
    if (typeof playerData.rotBalance === 'undefined') {
        playerData.rotBalance = typeof playerData.currency === 'number' ? playerData.currency : 500;
    }
    if (!playerData.traps) playerData.traps = { iron: 5, silver: 1, void: 0 };
    if (!Array.isArray(playerData.ownedCoats)) playerData.ownedCoats = ['basic'];
    if (!playerData.ownedCoats.includes('basic')) playerData.ownedCoats.push('basic');
    if (!Array.isArray(playerData.ownedCapes)) playerData.ownedCapes = ['none'];
    if (!playerData.ownedCapes.includes('none')) playerData.ownedCapes.push('none');
    if (!playerData.appearance) {
        let local = {};
        try { local = JSON.parse(localStorage.getItem('ghg_appearance_v1') || '{}'); } catch (e) {}
        playerData.appearance = { coatTheme: 'basic', capeColor: 'none', ...local };
    }
}

function injectShopStyles() {
    if (document.getElementById('hunterShopStyles')) return;
    const style = document.createElement('style');
    style.id = 'hunterShopStyles';
    style.innerHTML = `
        .hs-tab-btn {
            background: rgba(20, 14, 38, 0.9);
            border: 1.5px solid #334155;
            color: #cbd5e1;
            padding: 7px 14px;
            border-radius: 999px;
            font-family: monospace;
            font-size: 0.76rem;
            font-weight: 900;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: all 0.14s ease;
        }
        .hs-tab-btn.active, .hs-tab-btn:hover {
            border-color: #38bdf8;
            background: rgba(56, 189, 248, 0.18);
            color: #ffffff;
            box-shadow: 0 0 12px rgba(56, 189, 248, 0.35);
        }
        .hs-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(205px, 1fr));
            gap: 14px;
        }
        .hs-card {
            background: linear-gradient(160deg, #130c24 0%, #0b0716 100%);
            border: 2px solid var(--item-col, #334155);
            border-radius: 16px;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65);
            transition: transform 0.14s ease, box-shadow 0.16s ease;
        }
        .hs-card:hover {
            transform: translateY(-3px);
            box-shadow: 0 16px 34px rgba(0, 0, 0, 0.8), 0 0 22px var(--item-col, rgba(56,189,248,0.4));
        }
        .hs-art-box {
            position: relative;
            width: 100%;
            height: 152px;
            background: radial-gradient(circle at 50% 45%, rgba(168,85,247,0.22) 0%, #080412 85%);
            border-bottom: 1.5px solid rgba(255,255,255,0.08);
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
        }
        .hs-art-quad {
            width: 100%;
            height: 100%;
            background-size: 200% 200%;
            background-repeat: no-repeat;
        }
        .hs-badge-tl {
            position: absolute;
            top: 8px;
            left: 8px;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 0.62rem;
            font-weight: 900;
            letter-spacing: 0.8px;
            background: rgba(6, 4, 14, 0.86);
            border: 1px solid var(--item-col, #94a3b8);
            color: var(--item-col, #94a3b8);
        }
        .hs-badge-tr {
            position: absolute;
            top: 8px;
            right: 8px;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 0.65rem;
            font-weight: 900;
            background: rgba(6, 4, 14, 0.88);
            border: 1px solid rgba(255,255,255,0.2);
            color: #f8fafc;
        }
        .hs-body {
            padding: 12px;
            display: flex;
            flex-direction: column;
            flex: 1;
            justify-content: space-between;
            gap: 10px;
        }
        .hs-buy-btn {
            width: 100%;
            padding: 10px 12px;
            border-radius: 10px;
            border: none;
            font-family: monospace;
            font-size: 0.84rem;
            font-weight: 900;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: filter 0.14s ease, transform 0.1s ease;
        }
        .hs-buy-btn:hover { filter: brightness(1.12); }
        .hs-buy-btn:active { transform: scale(0.98); }
    `;
    document.head.appendChild(style);
}
injectShopStyles();

window.setShopTab = function (tab) {
    activeShopTab = tab;
    openShopModal();
};

function openShopModal() {
    let existing = document.getElementById('shopModal');
    if (existing) existing.remove();

    ensureShopPlayerDefaults();

    const currentCoins = (playerData && typeof playerData.rotBalance === 'number') ? playerData.rotBalance : 500;
    const currentMaxSlots = (playerData && playerData.maxInventorySlots) ? playerData.maxInventorySlots : 20;
    const traps = (playerData && playerData.traps) ? playerData.traps : { iron: 5, silver: 1, void: 0 };
    const potions = (playerData && playerData.revivePotions) || 0;
    const ownedCoats = (playerData && playerData.ownedCoats) || ['basic'];
    const ownedCapes = (playerData && playerData.ownedCapes) || ['none'];
    const curCoat = (playerData && playerData.appearance && playerData.appearance.coatTheme) || 'basic';
    const curCape = (playerData && playerData.appearance && playerData.appearance.capeColor) || 'none';

    const modal = document.createElement('div');
    modal.id = 'shopModal';
    modal.style.cssText = `
        position: fixed; inset: 0; width: 100vw; height: 100%; max-height: -webkit-fill-available;
        background: radial-gradient(circle at top, #170a2e 0%, #06020d 100%);
        backdrop-filter: blur(16px);
        z-index: 999999; display: flex; flex-direction: column; align-items: center;
        color: #fff; font-family: monospace; padding: 16px;
        box-sizing: border-box; overflow: hidden;
    `;

    const artCard = ({ title, rarity, desc, priceLabel, color, sheet, bgPos, ownedText, ownedId, onclick }) => `
        <div class="hs-card" style="--item-col:${color};">
            <div class="hs-art-box">
                <div class="hs-art-quad" style="background-image:url('${sheet}'); background-position:${bgPos};"></div>
                <span class="hs-badge-tl">${rarity}</span>
                ${ownedText ? `<span class="hs-badge-tr" ${ownedId ? `id="${ownedId}"` : ''}>${ownedText}</span>` : ''}
            </div>
            <div class="hs-body">
                <div>
                    <div style="font-weight:900; font-size:0.94rem; color:#ffffff;">${title}</div>
                    <div style="font-size:0.7rem; color:#94a3b8; margin-top:3px; line-height:1.35;">${desc}</div>
                </div>
                <button class="hs-buy-btn" onclick="${onclick}" style="background:${color}; color:#05020a;">
                    ${priceLabel}
                </button>
            </div>
        </div>
    `;

    const puppetCard = ({ id, title, rarity, desc, gbp, color, owned, equipped, kind }) => `
        <div class="hs-card" style="--item-col:${equipped ? '#34d399' : color};">
            <div class="hs-art-box">
                <canvas class="hs-hunter-preview" data-kind="${kind}" data-val="${id}" width="140" height="140" style="width:136px; height:136px; display:block;"></canvas>
                <span class="hs-badge-tl">${rarity}</span>
                ${equipped ? `<span class="hs-badge-tr" style="color:#34d399; border-color:#34d399;">EQUIPPED</span>` : (owned ? `<span class="hs-badge-tr">OWNED</span>` : `<span class="hs-badge-tr" style="color:#fde047; border-color:#fde047;">MINDDROP STORE</span>`)}
            </div>
            <div class="hs-body">
                <div>
                    <div style="font-weight:900; font-size:0.94rem; color:#ffffff;">${title}</div>
                    <div style="font-size:0.7rem; color:#94a3b8; margin-top:3px; line-height:1.35;">${desc}</div>
                </div>
                <button class="hs-buy-btn" onclick="${kind === 'coat' ? `buyOrEquipCoat('${id}')` : `buyOrEquipCape('${id}')`}"
                    style="background:${equipped ? '#064e3b' : (owned ? '#1e293b' : color)}; color:${equipped ? '#34d399' : (owned ? '#f8fafc' : '#05020a')}; border:${equipped ? '1.5px solid #34d399' : 'none'};">
                    ${equipped ? 'EQUIPPED' : (owned ? 'EQUIP NOW' : `BUY £${gbp.toFixed(2)}`)}
                </button>
            </div>
        </div>
    `;

    const show = (sec) => activeShopTab === 'all' || activeShopTab === sec;

    const trapsSection = show('traps') ? `
        <div>
            <div style="font-size:0.86rem; color:#34d399; font-weight:900; letter-spacing:1.4px; margin-bottom:10px;">SOUL TRAPS (CAPTURE ITEMS)</div>
            <div class="hs-grid">
                ${artCard({
                    title: 'Iron Soul Trap (x3)', rarity: 'STANDARD', color: '#94a3b8',
                    desc: 'Reliable capture orb for Common & Uncommon beasts.',
                    priceLabel: '120 ECTO', sheet: 'gear/shop_traps_crates.jpg', bgPos: '0% 0%',
                    ownedText: `OWNED: ${traps.iron || 0}`, ownedId: 'shopTrapIron',
                    onclick: "buyItem('trap_iron_3', 120)"
                })}
                ${artCard({
                    title: 'Silver Ghost Lantern (x2)', rarity: 'RARE', color: '#38bdf8',
                    desc: '2.2x catch power — built for Rare & Epic monsters.',
                    priceLabel: '300 ECTO', sheet: 'gear/shop_traps_crates.jpg', bgPos: '100% 0%',
                    ownedText: `OWNED: ${traps.silver || 0}`, ownedId: 'shopTrapSilver',
                    onclick: "buyItem('trap_silver_2', 300)"
                })}
                ${artCard({
                    title: 'Master Void Seal (x1)', rarity: 'MYTHIC', color: '#c084fc',
                    desc: '100% Guaranteed Catch — save for ultra-rare Secret bosses.',
                    priceLabel: '650 ECTO', sheet: 'gear/shop_traps_crates.jpg', bgPos: '0% 100%',
                    ownedText: `OWNED: ${traps.void || 0}`, ownedId: 'shopTrapVoid',
                    onclick: "buyItem('trap_void_1', 650)"
                })}
            </div>
        </div>
    ` : '';

    const cratesSection = show('weapons') ? `
        <div>
            <div style="font-size:0.86rem; color:#f97316; font-weight:900; letter-spacing:1.4px; margin-bottom:10px;">ARSENAL WEAPON CRATES</div>
            <div class="hs-grid">
                ${artCard({
                    title: 'Standard Arsenal Crate', rarity: 'WEAPON CRATE', color: '#f97316',
                    desc: 'Spins the Armory reel for Common to Legendary weapons.',
                    priceLabel: '400 ECTO', sheet: 'gear/shop_traps_crates.jpg', bgPos: '100% 100%',
                    onclick: "openWeaponCrate('standard', 400)"
                })}
                ${artCard({
                    title: 'Premium Arsenal Crate', rarity: 'GUARANTEED RARE+', color: '#fde047',
                    desc: 'Guaranteed Rare, Epic, or Legendary high-ATK weapon!',
                    priceLabel: '1,200 ECTO', sheet: 'gear/shop_consumables.jpg', bgPos: '0% 0%',
                    onclick: "openWeaponCrate('premium', 1200)"
                })}
            </div>
        </div>
    ` : '';

    const coatsSection = show('outfits') ? `
        <div>
            <div style="font-size:0.86rem; color:#fde047; font-weight:900; letter-spacing:1.4px; margin-bottom:10px;">PLAYABLE HERO CHARACTERS (DIRECT PURCHASE — GBP)</div>
            <div class="hs-grid">
                ${SHOP_COATS.map(c => puppetCard({
                    id: c.id, title: c.name, rarity: c.rarity, desc: c.desc, gbp: c.gbp, color: c.color,
                    owned: ownedCoats.includes(c.id), equipped: curCoat === c.id, kind: 'coat'
                })).join('')}
            </div>
        </div>
    ` : '';

    const capesSection = show('capes') ? `
        <div>
            <div style="font-size:0.86rem; color:#c084fc; font-weight:900; letter-spacing:1.4px; margin-bottom:10px;">FLOWING HUNTER CAPES (DIRECT COSMETIC PURCHASE — GBP)</div>
            <div class="hs-grid">
                ${SHOP_CAPES.map(c => puppetCard({
                    id: c.id, title: c.name, rarity: c.rarity, desc: c.desc, gbp: c.gbp, color: c.color,
                    owned: ownedCapes.includes(c.id), equipped: curCape === c.id, kind: 'cape'
                })).join('')}
            </div>
        </div>
    ` : '';

    const potionsSection = show('potions') ? `
        <div>
            <div style="font-size:0.86rem; color:#38bdf8; font-weight:900; letter-spacing:1.4px; margin-bottom:10px;">POTIONS &amp; UPGRADES</div>
            <div class="hs-grid">
                ${artCard({
                    title: 'Heal Potion (x1)', rarity: 'CONSUMABLE', color: '#38bdf8',
                    desc: 'Restores 100% of your Hunter HP mid-battle.',
                    priceLabel: '75 ECTO', sheet: 'gear/shop_consumables.jpg', bgPos: '100% 0%',
                    ownedText: `OWNED: ${potions}`, ownedId: 'shopPotionCount',
                    onclick: "buyItem('revive', 75)"
                })}
                ${artCard({
                    title: 'Heal Potion Pack (x5)', rarity: 'VALUE PACK', color: '#34d399',
                    desc: 'Bundle of 5 Heal Potions (save 75 ECTO).',
                    priceLabel: '300 ECTO', sheet: 'gear/shop_consumables.jpg', bgPos: '100% 0%',
                    onclick: "buyItem('revive_5x', 300)"
                })}
                ${artCard({
                    title: 'Vault Expansion (+5)', rarity: 'UPGRADE', color: '#818cf8',
                    desc: 'Permanently adds +5 monster slots to your Vault.',
                    priceLabel: '500 ECTO', sheet: 'gear/shop_consumables.jpg', bgPos: '0% 100%',
                    ownedText: `SLOTS: ${currentMaxSlots}`, ownedId: 'shopVaultSlots',
                    onclick: "buyBackpackUpgrade()"
                })}
                ${artCard({
                    title: 'Spectral Radar (30m)', rarity: 'BOOSTER', color: '#f472b6',
                    desc: 'Boosts nearby paranormal spawn activity for 30 min.',
                    priceLabel: '400 ECTO', sheet: 'gear/shop_consumables.jpg', bgPos: '100% 100%',
                    onclick: "buyItem('radar', 400)"
                })}
            </div>
        </div>
    ` : '';

    const tabs = [
        ['all', 'ALL ITEMS'],
        ['traps', 'SOUL TRAPS'],
        ['weapons', 'WEAPONS'],
        ['outfits', 'HERO SKINS'],
        ['capes', 'CAPES'],
        ['potions', 'POTIONS'],
    ];

    modal.innerHTML = `
        <!-- Top Header -->
        <div style="width:100%; max-width:1040px; display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid rgba(56,189,248,0.45); padding-bottom:12px; flex-shrink:0; gap:12px; flex-wrap:wrap;">
            <div>
                <h2 style="color:#38bdf8; font-size:1.55rem; text-shadow:0 0 14px rgba(56,189,248,0.5); margin:0 0 6px 0;">HUNTER ITEM SHOP</h2>
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div style="display:inline-flex; align-items:center; background:rgba(52,211,153,0.14); border:1.5px solid #34d399; padding:5px 14px; border-radius:999px; font-size:0.92rem; font-weight:900; color:#34d399;">
                        BALANCE: <span id="shopCoinBalance" style="margin:0 5px;">${currentCoins.toLocaleString()}</span> ECTO
                    </div>
                </div>
            </div>
            <button onclick="document.getElementById('shopModal').remove()" style="background:#ff0055; color:#fff; border:2px solid #fff; border-radius:50%; width:38px; height:38px; font-weight:900; font-size:1rem; cursor:pointer; flex-shrink:0;">X</button>
        </div>

        <!-- Category Tabs -->
        <div style="width:100%; max-width:1040px; display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; flex-shrink:0;">
            ${tabs.map(([k, lbl]) => `<button class="hs-tab-btn ${activeShopTab === k ? 'active' : ''}" onclick="setShopTab('${k}')">${lbl}</button>`).join('')}
        </div>

        <!-- Scrollable Showcase Grid -->
        <div style="width:100%; max-width:1040px; flex:1; overflow-y:auto; margin-top:14px; padding-right:4px; padding-bottom:32px; display:flex; flex-direction:column; gap:24px; text-align:left;">
            ${trapsSection}
            ${cratesSection}
            ${coatsSection}
            ${capesSection}
            ${potionsSection}
        </div>
    `;
    document.body.appendChild(modal);

    // Render live Hunter mannequin previews on every Outfit & Cape card!
    if (typeof window.drawHunterPreview === 'function') {
        modal.querySelectorAll('canvas.hs-hunter-preview').forEach((cv) => {
            const kind = cv.dataset.kind;
            const val = cv.dataset.val;
            if (kind === 'coat') {
                window.drawHunterPreview(cv, { coatTheme: val, capeColor: curCape });
            } else {
                window.drawHunterPreview(cv, { coatTheme: curCoat, capeColor: val });
            }
        });
    }
}

// =========================================================
// COSMETIC CHECKOUT (MINDDROP POLAR.SH GBP) & EQUIP
// =========================================================
async function launchMindDropCosmeticCheckout(storeId, itemName, gbp) {
    if (!storeId) return;
    const username = (playerData && playerData.username) ? playerData.username : '';

    // If running embedded inside MindDrop, ask parent portal to open Polar.sh checkout cleanly
    if (window.parent && window.parent !== window) {
        try {
            window.parent.postMessage({ type: 'MINDDROP_BUY_COSMETIC', itemId: storeId, username }, '*');
            if (typeof showGameToast === 'function') {
                showGameToast(`Opening MindDrop checkout for ${itemName} (£${gbp.toFixed(2)})...`, '#38bdf8');
            }
            return;
        } catch (e) {}
    }

    // Standalone preview fallback: request checkout link from MindDrop API
    try {
        if (typeof showGameToast === 'function') {
            showGameToast(`Connecting to MindDrop Store for ${itemName} (£${gbp.toFixed(2)})...`, '#38bdf8');
        }
        const res = await fetch('https://minddrop-combat.onrender.com/api/store/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ itemId: storeId })
        });
        const data = await res.json();
        if (res.ok && data && data.url) {
            window.open(data.url, '_blank', 'noopener');
        } else {
            if (typeof showGameToast === 'function') {
                showGameToast(data.error || 'Sign in on MindDrop to purchase premium cosmetics (£ GBP).', '#fde047');
            }
        }
    } catch (e) {
        if (typeof showGameToast === 'function') {
            showGameToast('Premium cosmetics unlock via MindDrop Store once published.', '#fde047');
        }
    }
}

// Sync owned MindDrop Polar.sh cosmetics automatically from parent MindDrop portal
window.addEventListener('message', (ev) => {
    const msg = ev && ev.data;
    if (!msg || msg.type !== 'MINDDROP_SYNC_PROFILE') return;
    const owned = Array.isArray(msg.ownedCosmetics) ? msg.ownedCosmetics : [];
    ensureShopPlayerDefaults();
    if (typeof playerData !== 'undefined' && playerData) {
        SHOP_COATS.forEach(c => {
            if (c.storeId && owned.includes(c.storeId) && !playerData.ownedCoats.includes(c.id)) {
                playerData.ownedCoats.push(c.id);
            }
        });
        SHOP_CAPES.forEach(c => {
            if (c.storeId && owned.includes(c.storeId) && !playerData.ownedCapes.includes(c.id)) {
                playerData.ownedCapes.push(c.id);
            }
        });
        if (typeof saveGameData === 'function') saveGameData();
        if (document.getElementById('shopModal')) openShopModal();
    }
});

window.buyOrEquipCoat = function (coatId) {
    ensureShopPlayerDefaults();
    const coat = SHOP_COATS.find(c => c.id === coatId);
    if (!coat || !playerData) return;

    if (!playerData.ownedCoats.includes(coatId)) {
        launchMindDropCosmeticCheckout(coat.storeId, coat.name, coat.gbp);
        return;
    }

    if (typeof showGameToast === 'function') showGameToast(`Equipped ${coat.name}!`);
    if (typeof window.setHunterAttr === 'function') {
        window.setHunterAttr('coatTheme', coatId);
    } else {
        playerData.appearance.coatTheme = coatId;
        try { localStorage.setItem('ghg_appearance_v1', JSON.stringify(playerData.appearance)); } catch (e) {}
    }
    updateShopBalances();
    openShopModal();
};

window.buyOrEquipCape = function (capeId) {
    ensureShopPlayerDefaults();
    const cape = SHOP_CAPES.find(c => c.id === capeId);
    if (!cape || !playerData) return;

    if (!playerData.ownedCapes.includes(capeId)) {
        launchMindDropCosmeticCheckout(cape.storeId, cape.name, cape.gbp);
        return;
    }

    if (typeof showGameToast === 'function') showGameToast(`Equipped ${cape.name}!`);
    if (typeof window.setHunterAttr === 'function') {
        window.setHunterAttr('capeColor', capeId);
    } else {
        playerData.appearance.capeColor = capeId;
        try { localStorage.setItem('ghg_appearance_v1', JSON.stringify(playerData.appearance)); } catch (e) {}
    }
    updateShopBalances();
    openShopModal();
};

// =========================================================
// PURE IN-GAME ECTO ITEM PURCHASES
// =========================================================
window.buyItem = function (itemType, cost) {
    ensureShopPlayerDefaults();
    if (!playerData) return;
    const currentBalance = playerData.rotBalance || 0;
    if (currentBalance < cost) {
        if (typeof showGameToast === 'function') {
            showGameToast(`Not enough ECTO! Need ${cost} ECTO (you have ${currentBalance}).`);
        }
        return;
    }

    playerData.rotBalance -= cost;

    if (itemType === 'revive') {
        playerData.revivePotions = (playerData.revivePotions || 0) + 1;
        if (typeof showGameToast === 'function') showGameToast("+1 Heal Potion added!");
    } else if (itemType === 'revive_5x') {
        playerData.revivePotions = (playerData.revivePotions || 0) + 5;
        if (typeof showGameToast === 'function') showGameToast("+5 Heal Potions added!");
    } else if (itemType === 'radar') {
        playerData.radarActiveUntil = Date.now() + (30 * 60 * 1000);
        if (typeof showGameToast === 'function') showGameToast("Spectral Radar activated for 30 minutes!");
    } else if (itemType === 'trap_iron_3') {
        playerData.traps.iron = (playerData.traps.iron || 0) + 3;
        if (typeof showGameToast === 'function') showGameToast("+3 Iron Soul Traps added!");
    } else if (itemType === 'trap_silver_2') {
        playerData.traps.silver = (playerData.traps.silver || 0) + 2;
        if (typeof showGameToast === 'function') showGameToast("+2 Silver Ghost Lanterns added!");
    } else if (itemType === 'trap_void_1') {
        playerData.traps.void = (playerData.traps.void || 0) + 1;
        if (typeof showGameToast === 'function') showGameToast("+1 Master Void Seal added!");
    }

    updateShopBalances();
};

window.buyBackpackUpgrade = function () {
    ensureShopPlayerDefaults();
    if (!playerData) return;
    const upgradeCost = 500;
    if ((playerData.rotBalance || 0) < upgradeCost) {
        if (typeof showGameToast === 'function') showGameToast(`Need ${upgradeCost} ECTO to expand your Vault!`);
        return;
    }
    playerData.rotBalance -= upgradeCost;
    playerData.maxInventorySlots = (playerData.maxInventorySlots || 20) + 5;
    if (typeof showGameToast === 'function') showGameToast(`Vault expanded to ${playerData.maxInventorySlots} slots!`);
    updateShopBalances();
};

function updateShopBalances() {
    if (typeof saveGameData === 'function') saveGameData();

    const bal = (playerData && playerData.rotBalance) || 0;
    const balanceEl = document.getElementById('shopCoinBalance');
    if (balanceEl) balanceEl.innerText = bal.toLocaleString();

    const mainBalanceEl = document.getElementById('rotBalance');
    if (mainBalanceEl) mainBalanceEl.innerText = bal.toLocaleString();

    if (playerData && playerData.traps) {
        const ti = document.getElementById('shopTrapIron');
        const ts = document.getElementById('shopTrapSilver');
        const tv = document.getElementById('shopTrapVoid');
        if (ti) ti.innerText = `OWNED: ${playerData.traps.iron || 0}`;
        if (ts) ts.innerText = `OWNED: ${playerData.traps.silver || 0}`;
        if (tv) tv.innerText = `OWNED: ${playerData.traps.void || 0}`;
    }

    const potEl = document.getElementById('shopPotionCount');
    if (potEl && playerData) potEl.innerText = `OWNED: ${playerData.revivePotions || 0}`;

    const slotEl = document.getElementById('shopVaultSlots');
    if (slotEl && playerData) slotEl.innerText = `SLOTS: ${playerData.maxInventorySlots || 20}`;

    if (typeof window.updateHudEconomy === 'function') window.updateHudEconomy();
    if (typeof updateHUD === 'function') updateHUD();
}

// =========================================================
// WEAPON CRATE UNBOXING REEL
// =========================================================
window.openWeaponCrate = function (tier, cost) {
    ensureShopPlayerDefaults();
    if (!playerData) return;

    if ((playerData.rotBalance || 0) < cost) {
        if (typeof showGameToast === 'function') showGameToast(`Need ${cost} ECTO to open this Weapon Crate!`);
        return;
    }

    playerData.rotBalance -= cost;
    updateShopBalances();

    const shopEl = document.getElementById('shopModal');
    if (shopEl) shopEl.remove();

    const weapons = (typeof weaponDatabase !== 'undefined' && Array.isArray(weaponDatabase))
        ? weaponDatabase
        : (window.gameWeapons || []);
    if (!weapons.length) return;

    const roll = Math.random() * 100;
    let targetRarity = "Common";
    if (tier === 'standard') {
        if (roll > 54 && roll <= 80) targetRarity = "Uncommon";
        else if (roll > 80 && roll <= 93) targetRarity = "Rare";
        else if (roll > 93 && roll <= 97.5) targetRarity = "Epic";
        else if (roll > 97.5 && roll <= 99.5) targetRarity = "Legendary";
        else if (roll > 99.5) targetRarity = "Mythic"; // 0.5% ultra-rare chase pull!
    } else if (tier === 'premium') {
        targetRarity = "Rare";
        if (roll > 56 && roll <= 85) targetRarity = "Epic";
        else if (roll > 85 && roll <= 97.5) targetRarity = "Legendary";
        else if (roll > 97.5) targetRarity = "Mythic"; // 2.5% Mythic chase pull!
    }

    let possibleWinners = weapons.filter(w => w.rarity === targetRarity);
    if (!possibleWinners.length) possibleWinners = weapons;
    const winner = possibleWinners[Math.floor(Math.random() * possibleWinners.length)];

    const getRarityColor = (rarity) => ({
        Common: '#94a3b8', Uncommon: '#34d399', Rare: '#38bdf8',
        Epic: '#c084fc', Legendary: '#fde047', Mythic: '#ff0055'
    }[rarity] || '#ffffff');

    const modal = document.createElement('div');
    modal.id = 'unboxingModal';
    modal.style.cssText = `
        position: fixed; inset: 0; width: 100vw; height: 100vh;
        background: rgba(5, 2, 10, 0.98); z-index: 9999999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
    `;
    modal.innerHTML = `
        <h2 style="color:#fff; font-family:monospace; font-size:1.8rem; margin-bottom:26px; text-shadow:0 0 12px #38bdf8;">OPENING WEAPON CRATE...</h2>
        <div id="spinnerContainer" style="width:100%; max-width:800px; height:160px; background:#0a0a0a; border-top:3px solid #334155; border-bottom:3px solid #334155; position:relative; overflow:hidden; box-shadow:inset 0 0 50px rgba(0,0,0,1);">
            <div style="position:absolute; left:50%; top:0; bottom:0; width:4px; background:#fde047; z-index:10; transform:translateX(-50%); box-shadow:0 0 15px #fde047;"></div>
            <div id="spinnerTrack" style="display:flex; height:100%; width:max-content; transition:transform 5.2s cubic-bezier(0.15, 0.9, 0.2, 1);"></div>
        </div>
        <div id="unboxWinLabel" style="display:none; margin-top:20px; font-family:monospace; font-size:1.25rem; font-weight:900; color:${getRarityColor(winner.rarity)};">
            ${winner.name.toUpperCase()} [${winner.rarity.toUpperCase()} • +${winner.atk} ATK]
        </div>
        <div style="display:flex; gap:12px; margin-top:22px;">
            <button id="equipWeaponNowBtn" style="display:none; background:#34d399; color:#05020a; border:none; padding:13px 26px; font-weight:900; font-size:1rem; font-family:monospace; border-radius:10px; cursor:pointer; box-shadow:0 0 20px rgba(52,211,153,0.5);">
                CLAIM &amp; EQUIP NOW
            </button>
            <button id="claimWeaponBtn" style="display:none; background:#1e293b; color:#f8fafc; border:1.5px solid #64748b; padding:13px 22px; font-weight:900; font-size:1rem; font-family:monospace; border-radius:10px; cursor:pointer;">
                STORE IN ARMORY
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    const track = document.getElementById('spinnerTrack');
    const cardWidth = 140;
    for (let i = 0; i < 60; i++) {
        const item = (i === 45) ? winner : weapons[Math.floor(Math.random() * weapons.length)];
        const color = getRarityColor(item.rarity);
        const filterStyle = (item.cssFilter && item.cssFilter !== 'none') ? `filter: drop-shadow(0 0 5px ${color}88) ${item.cssFilter};` : `filter: drop-shadow(0 0 5px ${color}88);`;
        const card = document.createElement('div');
        card.style.cssText = `width:${cardWidth}px; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#16161a; border-bottom:8px solid ${color}; border-right:2px solid #0a0a0a; flex-shrink:0;`;
        card.innerHTML = `
            <img src="${item.image}" style="width:72px; height:72px; object-fit:contain; margin-bottom:8px; ${filterStyle}" onerror="this.style.display='none'">
            <div style="color:#fff; font-family:monospace; font-size:0.72rem; font-weight:bold; text-align:center; padding:0 5px;">${item.name}</div>
        `;
        track.appendChild(card);
    }

    setTimeout(() => {
        const containerWidth = document.getElementById('spinnerContainer').offsetWidth;
        const randomNudge = Math.floor(Math.random() * 70) - 35;
        const finalOffset = -((45 * cardWidth) - (containerWidth / 2) + (cardWidth / 2) + randomNudge);
        track.style.transform = `translateX(${finalOffset}px)`;
    }, 80);

    setTimeout(() => {
        const winLabel = document.getElementById('unboxWinLabel');
        const equipBtn = document.getElementById('equipWeaponNowBtn');
        const claimBtn = document.getElementById('claimWeaponBtn');
        if (winLabel) winLabel.style.display = 'block';

        const finalize = (equipNow) => {
            if (!playerData.gear) playerData.gear = [];
            if (!playerData.gear.includes(winner.id)) playerData.gear.push(winner.id);
            if (equipNow) {
                if (!playerData.equipped) playerData.equipped = {};
                playerData.equipped.weapon = winner.id;
            }
            if (typeof saveGameData === 'function') saveGameData();
            const m = document.getElementById('unboxingModal');
            if (m) m.remove();
            if (typeof showGameToast === 'function') {
                showGameToast(equipNow ? `Equipped ${winner.name} (+${winner.atk} ATK)!` : `Stored ${winner.name} in Armory!`);
            }
        };

        if (equipBtn) { equipBtn.style.display = 'block'; equipBtn.onclick = () => finalize(true); }
        if (claimBtn) { claimBtn.style.display = 'block'; claimBtn.onclick = () => finalize(false); }
    }, 5400);
};
window.startWeaponUnboxingAnimation = window.openWeaponCrate;
