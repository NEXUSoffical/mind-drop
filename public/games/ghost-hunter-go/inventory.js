// inventory.js - Rot Management, Items, and the Weapon Vault Engine

window.injectAnimationStyles = window.injectAnimationStyles || function() {};

const getGlobalWeapons = () => {
    return (typeof weaponDatabase !== 'undefined') ? weaponDatabase : (window.gameWeapons || []);
};

if (typeof window.currentInventoryTab === 'undefined') window.currentInventoryTab = 'rots';
if (typeof window.currentInventorySort === 'undefined') window.currentInventorySort = 'newest';

window.getHunterDollHtml = function(scale = 1) {
    if (typeof window.renderAQWHunterDollHtml === 'function') {
        return window.renderAQWHunterDollHtml(scale);
    }
    const weapons = getGlobalWeapons();
    let eqWpn = null;
    let filterStr = "";
    if (weapons && weapons.length > 0) {
        eqWpn = weapons.find(w => w.id === window.playerData?.equipped?.weapon) || weapons[0];
        if (eqWpn.cssFilter && eqWpn.cssFilter !== 'none') filterStr = eqWpn.cssFilter;
    }

    return `
    <div style="position: relative; width: ${140 * scale}px; height: ${180 * scale}px; display: flex; justify-content: center; align-items: flex-end;">
        <img src="gear/base_body_sprite.png" style="position: absolute; bottom: 0; left: 0; width: 100%; height: 100%; object-fit: cover; object-position: left center; z-index: 1;" onerror="this.src='https://placehold.co/140x180/111/444.png?text=HUNTER'">
        ${eqWpn ? `<img id="playerWeaponSprite" src="${eqWpn.image}" style="position: absolute; left: ${70 * scale}px; bottom: ${40 * scale}px; height: ${90 * scale}px; width: ${45 * scale}px; object-fit: contain; transform-origin: bottom center; transform: rotate(20deg) scale(1.6); filter: drop-shadow(0 0 10px #ff0055) ${filterStr}; z-index: 5;" onerror="if(!this.dataset.retried){this.dataset.retried=true; this.src='gear/rusty_sword.png';}else{this.style.display='none';}">` : ''}
    </div>
    `;
};

window.updateTopRightAvatar = function() {
    const widget = document.getElementById('playerProfileWidget');
    if (!widget) return;
    
    let circle = widget.firstElementChild;
    if (circle) {
        circle.style.overflow = 'hidden';
        circle.style.display = 'flex';
        circle.style.justifyContent = 'center';
        circle.style.alignItems = 'flex-start'; 
        circle.innerHTML = `<div style="transform: translateY(5px);">${window.getHunterDollHtml(0.3)}</div>`;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('inventoryModal');
    if (modal) modal.style.display = 'none';

    setTimeout(() => {
        const widget = document.getElementById('playerProfileWidget');
        if (widget) {
            widget.style.pointerEvents = 'auto';
            widget.style.cursor = 'pointer';
            widget.onclick = () => {
                if (typeof closeGameMenu === 'function') closeGameMenu();
                window.openWardrobeModal();
            };
            
            if (typeof window.updateTopRightAvatar === 'function') window.updateTopRightAvatar();
        }
    }, 1000);
});

window.equipWeapon = function(weaponId) {
    if (!window.playerData.equipped) window.playerData.equipped = {};
    window.playerData.equipped.weapon = weaponId;
    if (typeof window.saveGameData === 'function') window.saveGameData();
    
    if (typeof window.updateTopRightAvatar === 'function') window.updateTopRightAvatar();
    
    window.openWardrobeModal(); 
};

function getGearRarityColor(rarity) {
    switch ((rarity || '').toLowerCase()) {
        case 'mythic': return '#ff00ea';
        case 'secret': return '#ff00ea'; 
        case 'legendary': return '#ffcc00';
        case 'epic': return '#ff007f';      
        case 'rare': return '#9900ff'; 
        case 'uncommon': return '#00ccff';  
        default: return '#aaaaaa';         
    }
}

window.openWardrobeModal = function() {
    let modal = document.getElementById('wardrobeModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'wardrobeModal';
        document.body.appendChild(modal);
    }

    const weapons = getGlobalWeapons();

    if (!weapons || weapons.length === 0) {
        modal.innerHTML = `<div style="color:red; text-align:center; padding:40px; background:#111; height:100vh;">CRITICAL ERROR: gear.js database is empty or missing!</div>`;
        modal.style.display = 'block';
        return;
    }

    const starterId = weapons[0].id;

    if (!window.playerData) window.playerData = {};
    if (!window.playerData.gear) window.playerData.gear = [];
    if (!window.playerData.equipped || !window.playerData.equipped.weapon) {
        window.playerData.equipped = { weapon: starterId };
    }

    if (window.playerData.armory && window.playerData.armory.length > 0) {
        window.playerData.armory.forEach(w => {
            if (w && w.id && !window.playerData.gear.includes(w.id)) {
                window.playerData.gear.push(w.id);
            }
        });
    }

    let saveText = JSON.stringify(window.playerData.gear);
    let validGear = [];
    weapons.forEach(wpn => {
        if (saveText.includes(wpn.id) || wpn.id === starterId || window.playerData.equipped.weapon === wpn.id) {
            validGear.push(wpn.id);
        }
    });
    window.playerData.gear = [...new Set(validGear)];
    if (typeof window.saveGameData === 'function') window.saveGameData();

    let pLevel = Number(window.playerData.accountLevel) || 1;
    let pXp = Number(window.playerData.accountXp) || 0;
    let xpGoal = (typeof window.getHunterXpForNextLevel === 'function') ? window.getHunterXpForNextLevel(pLevel) : (pLevel * 200);
    let xpPct = Math.min(100, Math.round((pXp / Math.max(1, xpGoal)) * 100));
    const compBonus = (typeof window.getCompanionBonus === 'function') ? window.getCompanionBonus() : { atkBonus: 0, hpBonus: 0, name: null, level: 0, image: '' };

    let safeWpn = weapons.find(w => w.id === window.playerData.equipped.weapon) || weapons[0];
    const wpnAtk = Number((safeWpn && (safeWpn.atk || safeWpn.attack || safeWpn.damage)) || 5);
    const maxHp = 100 + (pLevel * 25) + (compBonus.hpBonus || 0);
    const totalAtk = wpnAtk + (compBonus.atkBonus || 0);
    const def = pLevel * 2;
    const username = (window.playerData.username || 'HUNTER').toUpperCase();
    const ownedCount = window.playerData.gear.length;

    const dollHtml = window.getHunterDollHtml(1.55);

    modal.style.cssText = `
        position: fixed; inset: 0; width: 100vw; height: 100vh;
        background: radial-gradient(circle at top, #170a2e 0%, #05020b 100%);
        backdrop-filter: blur(14px); z-index: 9999999; display: flex; flex-direction: column;
        padding: 18px; box-sizing: border-box; font-family: monospace; color: #fff; overflow-y: auto;
    `;

    modal.innerHTML = `
        <!-- Header -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin:0 auto 16px; width:100%; max-width:1080px; border-bottom:2px solid rgba(52,211,153,0.45); padding-bottom:12px;">
            <div>
                <h2 style="margin:0; color:#34d399; font-size:1.55rem; letter-spacing:1.4px; text-shadow:0 0 14px rgba(52,211,153,0.45);">HUNTER PROFILE &amp; ARMORY</h2>
                <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">Equip stronger weapons to increase combat damage and unlock brighter slash FX</div>
            </div>
            <button onclick="document.getElementById('wardrobeModal').style.display='none'" style="background:#ff0055; border:2px solid #fff; color:#fff; width:38px; height:38px; border-radius:50%; font-weight:900; font-size:1rem; cursor:pointer;">X</button>
        </div>

        <!-- Hero Character Sheet -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:16px; margin:0 auto 22px; width:100%; max-width:1080px;">

            <!-- Left: Gothic Spotlight Stage -->
            <div style="position:relative; min-height:245px; border-radius:18px; border:2px solid rgba(168,85,247,0.55); overflow:hidden; display:flex; flex-direction:column; align-items:center; justify-content:center; background:linear-gradient(180deg, rgba(10,5,22,0.35), rgba(5,2,12,0.85)), url('gear/battle_arena_bg.jpg') center/cover no-repeat; box-shadow:0 16px 40px rgba(0,0,0,0.75);">
                <div style="position:absolute; top:10px; left:12px; padding:3px 10px; border-radius:999px; background:rgba(6,4,14,0.85); border:1px solid #34d399; color:#34d399; font-size:0.68rem; font-weight:900;">${username} • LVL ${pLevel}</div>
                <div style="position:relative; z-index:2; margin-top:8px;">${dollHtml}</div>
                <div style="width:130px; height:22px; border-radius:50%; background:radial-gradient(ellipse at center, rgba(56,189,248,0.45) 0%, transparent 72%); margin-top:-24px; pointer-events:none;"></div>
                <div style="position:absolute; bottom:10px; right:10px; display:flex; gap:8px;">
                    <button onclick="document.getElementById('wardrobeModal').style.display='none'; if(typeof openShopModal==='function') openShopModal();" style="background:rgba(56,189,248,0.2); border:1.5px solid #38bdf8; color:#38bdf8; padding:6px 12px; border-radius:999px; font-family:monospace; font-size:0.7rem; font-weight:900; cursor:pointer;">OUTFITS &amp; CAPES</button>
                </div>
            </div>

            <!-- Right: Stats, XP & Companion Card -->
            <div style="background:linear-gradient(160deg, #140c26 0%, #0a0614 100%); border:1.5px solid rgba(148,163,184,0.28); border-radius:18px; padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:14px; box-shadow:0 16px 40px rgba(0,0,0,0.65);">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                        <span style="font-size:0.74rem; font-weight:900; color:#cbd5e1; letter-spacing:0.8px;">HUNTER LEVEL ${pLevel}</span>
                        <span style="font-size:0.72rem; color:#38bdf8; font-weight:900;">${pXp} / ${xpGoal} XP</span>
                    </div>
                    <div style="width:100%; height:9px; background:#090512; border-radius:999px; overflow:hidden; border:1px solid #334155;">
                        <div style="width:${xpPct}%; height:100%; background:linear-gradient(90deg, #38bdf8, #34d399);"></div>
                    </div>
                </div>

                <!-- 3 Stat Tiles -->
                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px;">
                    <div style="background:rgba(16,185,129,0.1); border:1.5px solid rgba(52,211,153,0.45); border-radius:12px; padding:10px; text-align:center;">
                        <div style="font-size:0.62rem; color:#94a3b8; font-weight:900;">MAX HP</div>
                        <div style="font-size:1.35rem; font-weight:900; color:#34d399; margin-top:2px;">${maxHp}</div>
                    </div>
                    <div style="background:rgba(244,63,94,0.1); border:1.5px solid rgba(251,113,133,0.5); border-radius:12px; padding:10px; text-align:center;">
                        <div style="font-size:0.62rem; color:#94a3b8; font-weight:900;">TOTAL ATK</div>
                        <div style="font-size:1.35rem; font-weight:900; color:#fb7185; margin-top:2px;">+${totalAtk}</div>
                    </div>
                    <div style="background:rgba(56,189,248,0.1); border:1.5px solid rgba(56,189,248,0.45); border-radius:12px; padding:10px; text-align:center;">
                        <div style="font-size:0.62rem; color:#94a3b8; font-weight:900;">DEFENSE</div>
                        <div style="font-size:1.35rem; font-weight:900; color:#38bdf8; margin-top:2px;">${def}</div>
                    </div>
                </div>

                <!-- Equipped Weapon + Active Companion Strip -->
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.09); border-radius:12px; padding:10px 12px;">
                    <div style="display:flex; align-items:center; gap:10px; overflow:hidden;">
                        ${compBonus.image ? `<img src="${compBonus.image}" style="width:42px; height:42px; object-fit:contain; filter:drop-shadow(0 0 8px #34d399);">` : ''}
                        <div style="overflow:hidden;">
                            <div style="font-size:0.62rem; color:#34d399; font-weight:900; letter-spacing:0.8px;">ACTIVE COMPANION</div>
                            <div style="font-size:0.86rem; font-weight:900; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${compBonus.name ? `${compBonus.name} (Lvl ${compBonus.level}) • +${compBonus.atkBonus} ATK` : 'None Set'}</div>
                        </div>
                    </div>
                    <button onclick="document.getElementById('wardrobeModal').style.display='none'; if(typeof openInventory==='function') openInventory();" style="background:#1e293b; color:#e2e8f0; border:1px solid #475569; padding:6px 10px; border-radius:8px; font-family:monospace; font-size:0.7rem; font-weight:900; cursor:pointer; flex-shrink:0;">SWAP</button>
                </div>

                <div style="display:flex; gap:8px;">
                    <button onclick="document.getElementById('wardrobeModal').style.display='none'; if(typeof window.openChallengesModal==='function') window.openChallengesModal();" style="flex:1; background:linear-gradient(135deg,#f59e0b,#fde047); color:#05020a; border:none; padding:9px; border-radius:10px; font-family:monospace; font-size:0.76rem; font-weight:900; cursor:pointer;">FREE CRATES &amp; QUESTS</button>
                    <button onclick="document.getElementById('wardrobeModal').style.display='none'; if(typeof openShopModal==='function') openShopModal();" style="flex:1; background:linear-gradient(135deg,#0284c7,#38bdf8); color:#05020a; border:none; padding:9px; border-radius:10px; font-family:monospace; font-size:0.76rem; font-weight:900; cursor:pointer;">HUNTER SHOP</button>
                </div>
            </div>
        </div>

        <!-- Armory Collection Showcase -->
        <div style="width:100%; max-width:1080px; margin:0 auto;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid rgba(255,0,85,0.35); padding-bottom:8px; margin-bottom:14px;">
                <h3 style="margin:0; color:#fb7185; font-size:1rem; letter-spacing:1.2px;">ARMORY COLLECTION</h3>
                <span style="font-size:0.76rem; color:#94a3b8; font-weight:900;">UNLOCKED: <b style="color:#fde047;">${ownedCount} / ${weapons.length}</b> WEAPONS</span>
            </div>
            <div id="armoryListContainer" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(195px, 1fr)); gap:14px; width:100%; padding-bottom:34px;"></div>
        </div>
    `;
    modal.style.display = 'flex';

    const listContainer = document.getElementById('armoryListContainer');
    const ownedWeapons = weapons
        .filter(wpn => window.playerData.gear.includes(wpn.id))
        .sort((a, b) => (Number(b.atk || 0) - Number(a.atk || 0)));

    ownedWeapons.forEach(wpn => {
        const isEquipped = window.playerData.equipped.weapon === wpn.id;
        const rarityColor = getGearRarityColor(wpn.rarity);
        const displayAtk = wpn.atk || wpn.attack || wpn.damage || 5;
        const filterStr = (wpn.cssFilter && wpn.cssFilter !== 'none') ? wpn.cssFilter : '';

        const card = document.createElement('div');
        card.style.cssText = `
            background: linear-gradient(165deg, #160e2a 0%, #0a0614 100%);
            border: 2px solid ${isEquipped ? '#34d399' : rarityColor};
            border-radius: 16px; overflow: hidden; display: flex; flex-direction: column;
            box-shadow: 0 12px 28px rgba(0,0,0,0.65), 0 0 18px ${isEquipped ? 'rgba(52,211,153,0.35)' : rarityColor + '33'};
            transition: transform 0.14s ease;
        `;
        card.onmouseover = () => { card.style.transform = 'translateY(-3px)'; };
        card.onmouseout = () => { card.style.transform = 'translateY(0)'; };

        card.innerHTML = `
            <div style="position:relative; height:128px; background:radial-gradient(circle at 50% 48%, ${rarityColor}33 0%, #070410 85%); display:flex; align-items:center; justify-content:center; padding:10px; border-bottom:1px solid rgba(255,255,255,0.08);">
                <span style="position:absolute; top:8px; left:8px; font-size:0.6rem; font-weight:900; padding:2px 7px; border-radius:999px; background:rgba(6,4,14,0.88); border:1px solid ${rarityColor}; color:${rarityColor};">${(wpn.rarity || 'COMMON').toUpperCase()}</span>
                <span style="position:absolute; top:8px; right:8px; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:999px; background:rgba(244,63,94,0.18); border:1px solid #fb7185; color:#fb7185;">+${displayAtk} ATK</span>
                <img src="${wpn.image}" style="max-height:108px; max-width:90%; object-fit:contain; filter:drop-shadow(0 6px 12px ${rarityColor}aa) ${filterStr};" onerror="if(!this.dataset.retried){this.dataset.retried=true; this.src='gear/rusty_sword.png';}">
            </div>
            <div style="padding:12px; display:flex; flex-direction:column; gap:10px; flex:1; justify-content:space-between;">
                <div style="font-weight:900; font-size:0.94rem; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${wpn.name}</div>
                <button id="equipBtn_${wpn.id}" style="width:100%; background:${isEquipped ? '#064e3b' : rarityColor}; color:${isEquipped ? '#34d399' : '#05020a'}; border:${isEquipped ? '1.5px solid #34d399' : 'none'}; padding:9px 12px; border-radius:10px; font-weight:900; cursor:pointer; font-family:monospace; font-size:0.8rem; letter-spacing:0.6px;">
                    ${isEquipped ? 'EQUIPPED' : 'EQUIP WEAPON'}
                </button>
            </div>
        `;
        listContainer.appendChild(card);

        document.getElementById(`equipBtn_${wpn.id}`).addEventListener('click', () => {
            equipWeapon(wpn.id);
        });
    });
};

window.setInventorySort = function(sortType) { window.currentInventorySort = sortType; renderInventoryGrid(); };
window.switchInventoryTab = function(tabName) { window.currentInventoryTab = tabName; renderInventoryGrid(); };

window.openInventory = window.openInventoryModal = function() {
    let modal = document.getElementById('inventoryModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'inventoryModal';
        document.body.appendChild(modal);
    }
    modal.setAttribute('data-is-open', 'true');
    if(window.currentInventoryTab === 'gear') window.currentInventoryTab = 'rots'; 
    renderInventoryGrid();
};

window.closeInventory = function() {
    const modal = document.getElementById('inventoryModal');
    if (modal) {
        modal.style.display = 'none';
        modal.removeAttribute('data-is-open');
    }
};

function renderInventoryGrid() {
    let modal = document.getElementById('inventoryModal');
    if (!modal) return;

    const isModalOpen = modal.getAttribute('data-is-open') === 'true';
    if (!isModalOpen) {
        modal.style.display = 'none';
        return;
    }

    modal.style.cssText = `
        position: fixed !important; inset: 0 !important; transform: none !important;
        width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important;
        border-radius: 0 !important;
        background: radial-gradient(circle at top, #170a2e 0%, #06020d 100%) !important;
        backdrop-filter: blur(14px) !important; z-index: 9999999 !important;
        display: flex !important; flex-direction: column !important; align-items: center !important;
        padding: 18px !important; box-sizing: border-box !important; font-family: monospace !important; color: #fff !important;
    `;

    const currentSlots = (window.playerData.inventory || []).length;
    const maxSlots = window.playerData.maxInventorySlots || 100;
    const activeIdx = Number(window.playerData.activeFighterIndex) || 0;

    modal.innerHTML = `
        <div style="width:100%; max-width:1020px; display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid rgba(253,224,71,0.45); padding-bottom:12px; margin-bottom:12px;">
            <div>
                <h2 style="margin:0; color:#fde047; font-size:1.55rem; letter-spacing:1.2px; text-shadow:0 0 14px rgba(253,224,71,0.45);">HUNTER VAULT</h2>
                <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">Captured Beasts: <b style="color:#34d399;">${currentSlots} / ${maxSlots}</b> • Tap any beast to Level Up or set as Battle Companion</div>
            </div>
            <button onclick="closeInventory()" style="background:#ff0055; color:#fff; border:2px solid #fff; border-radius:50%; width:38px; height:38px; font-weight:900; font-size:1rem; cursor:pointer;">X</button>
        </div>

        <div style="width:100%; max-width:1020px; display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
            <button onclick="switchInventoryTab('rots')" style="flex:1; min-width:120px; background:${window.currentInventoryTab === 'rots' ? 'linear-gradient(135deg,#f59e0b,#fde047)' : 'rgba(18,12,34,0.9)'}; color:${window.currentInventoryTab === 'rots' ? '#05020a' : '#fde047'}; border:1.5px solid #fde047; padding:10px; font-weight:900; border-radius:10px; cursor:pointer; font-family:monospace;">BEASTS (${currentSlots})</button>
            <button onclick="closeInventory(); if(typeof openWardrobe==='function') openWardrobe();" style="flex:1; min-width:120px; background:rgba(18,12,34,0.9); color:#c084fc; border:1.5px solid #c084fc; padding:10px; font-weight:900; border-radius:10px; cursor:pointer; font-family:monospace;">ARMORY &amp; WEAPONS</button>
            <button onclick="switchInventoryTab('items')" style="flex:1; min-width:120px; background:${window.currentInventoryTab === 'items' ? 'linear-gradient(135deg,#0284c7,#38bdf8)' : 'rgba(18,12,34,0.9)'}; color:${window.currentInventoryTab === 'items' ? '#05020a' : '#38bdf8'}; border:1.5px solid #38bdf8; padding:10px; font-weight:900; border-radius:10px; cursor:pointer; font-family:monospace;">SUPPLIES</button>
        </div>

        ${window.currentInventoryTab === 'rots' ? `
        <div style="width:100%; max-width:1020px; display:flex; gap:8px; margin-bottom:14px;">
            <button onclick="setInventorySort('power')" style="flex:1; padding:7px; background:${window.currentInventorySort === 'power' ? '#34d399' : '#120c22'}; color:${window.currentInventorySort === 'power' ? '#05020a' : '#94a3b8'}; border:1.5px solid ${window.currentInventorySort === 'power' ? '#34d399' : '#334155'}; border-radius:999px; font-weight:900; cursor:pointer; font-family:monospace; font-size:0.74rem;">SORT: POWER</button>
            <button onclick="setInventorySort('rarity')" style="flex:1; padding:7px; background:${window.currentInventorySort === 'rarity' ? '#38bdf8' : '#120c22'}; color:${window.currentInventorySort === 'rarity' ? '#05020a' : '#94a3b8'}; border:1.5px solid ${window.currentInventorySort === 'rarity' ? '#38bdf8' : '#334155'}; border-radius:999px; font-weight:900; cursor:pointer; font-family:monospace; font-size:0.74rem;">SORT: RARITY</button>
            <button onclick="setInventorySort('newest')" style="flex:1; padding:7px; background:${window.currentInventorySort === 'newest' ? '#f43f5e' : '#120c22'}; color:${window.currentInventorySort === 'newest' ? '#fff' : '#94a3b8'}; border:1.5px solid ${window.currentInventorySort === 'newest' ? '#f43f5e' : '#334155'}; border-radius:999px; font-weight:900; cursor:pointer; font-family:monospace; font-size:0.74rem;">SORT: NEWEST</button>
        </div>` : ''}

        <div id="inventoryGrid" style="width:100%; max-width:1020px; flex:1; overflow-y:auto; padding:4px 4px 28px;"></div>
    `;

    const inventoryGrid = document.getElementById('inventoryGrid');

    if (window.currentInventoryTab === 'rots') {
        inventoryGrid.style.display = 'grid';
        inventoryGrid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(158px, 1fr))';
        inventoryGrid.style.gap = '14px';

        let inventory = window.playerData.inventory || [];
        if (inventory.length === 0) {
            inventoryGrid.innerHTML = `<p style="grid-column: 1 / -1; color: #94a3b8; text-align: center; padding: 48px;">Your Vault is empty! Battle wild monsters on the map and throw a Soul Trap to capture them.</p>`;
            return;
        }

        let indexedInventory = inventory.map((rot, index) => ({ rot, originalIndex: index }));
        const rarityRank = { 'og': 6, 'secret': 5, 'epic': 3, 'rare': 2, 'uncommon': 1, 'common': 0 };

        if (window.currentInventorySort === 'power') {
            indexedInventory.sort((a, b) => {
                const statsA = typeof calculateRotStats === 'function' ? calculateRotStats(a.rot) : {maxHp:50, atk:10, def:10};
                const statsB = typeof calculateRotStats === 'function' ? calculateRotStats(b.rot) : {maxHp:50, atk:10, def:10};
                return (statsB.maxHp + statsB.atk + statsB.def) - (statsA.maxHp + statsA.atk + statsA.def);
            });
        } else if (window.currentInventorySort === 'rarity') {
            indexedInventory.sort((a, b) => (rarityRank[(b.rot.rarity || 'common').toLowerCase()] || 0) - (rarityRank[(a.rot.rarity || 'common').toLowerCase()] || 0));
        } else if (window.currentInventorySort === 'newest') {
            indexedInventory.reverse();
        }

        indexedInventory.forEach(item => {
            const rot = item.rot;
            const index = item.originalIndex;
            const isFainted = rot.fainted === true;
            const isInGym = rot.inGym === true;
            const isShiny = rot.shiny === true;
            const isCompanion = index === activeIdx;
            const rarityColor = typeof window.getRarityColor === 'function' ? window.getRarityColor(rot.rarity) : '#34d399';
            const stats = typeof calculateRotStats === 'function' ? calculateRotStats(rot) : { maxHp: (rot.maxHp || 50), atk: (rot.atk || 10) };

            const card = document.createElement('div');
            card.style.cssText = `
                background: linear-gradient(165deg, #160e2a 0%, #0a0614 100%);
                border: 2px solid ${isCompanion ? '#34d399' : (isShiny ? '#22d3ee' : rarityColor)};
                border-radius: 15px; overflow: hidden; text-align: center;
                box-shadow: 0 10px 26px rgba(0,0,0,0.65), 0 0 16px ${isCompanion ? 'rgba(52,211,153,0.35)' : rarityColor + '33'};
                cursor: pointer; position: relative; opacity: ${isFainted ? '0.62' : '1'};
                transition: transform 0.14s ease, box-shadow 0.16s ease;
            `;
            card.onmouseover = () => { card.style.transform = 'translateY(-4px)'; };
            card.onmouseout = () => { card.style.transform = 'translateY(0)'; };
            card.setAttribute('onclick', `openCardDetails(${index})`);
            card.innerHTML = `
                <div style="position:relative; height:118px; background:radial-gradient(circle at 50% 48%, ${rarityColor}33 0%, #080412 85%); display:flex; align-items:center; justify-content:center; padding:8px; border-bottom:1px solid rgba(255,255,255,0.08);">
                    <span style="position:absolute; top:7px; left:7px; font-size:0.58rem; font-weight:900; padding:2px 6px; border-radius:999px; background:rgba(6,4,14,0.88); border:1px solid ${rarityColor}; color:${rarityColor};">${(rot.rarity || 'common').toUpperCase()}</span>
                    ${isCompanion ? `<span style="position:absolute; top:7px; right:7px; font-size:0.56rem; font-weight:900; padding:2px 6px; border-radius:999px; background:#064e3b; border:1px solid #34d399; color:#34d399;">COMPANION</span>` : (isShiny ? `<span style="position:absolute; top:7px; right:7px; font-size:0.56rem; font-weight:900; padding:2px 6px; border-radius:999px; background:#083344; border:1px solid #22d3ee; color:#22d3ee;">SHINY</span>` : '')}
                    <img src="${rot.image || ''}" style="max-width:92%; max-height:92%; object-fit:contain; filter:drop-shadow(0 8px 10px rgba(0,0,0,0.9)) ${isFainted || isInGym ? 'grayscale(100%) ' : ''}${isShiny ? 'brightness(1.2) contrast(1.4)' : ''};" onerror="this.style.display='none';">
                </div>
                <div style="padding:9px 10px;">
                    <div style="font-size:0.86rem; font-weight:900; color:#f8fafc; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${rot.name}</div>
                    <div style="font-size:0.68rem; color:#94a3b8; margin:2px 0 6px;">LVL ${rot.level || 1}</div>
                    <div style="display:flex; justify-content:space-between; font-size:0.66rem; font-weight:900; background:rgba(255,255,255,0.04); border-radius:7px; padding:4px 7px;">
                        <span style="color:#34d399;">HP ${stats.maxHp}</span>
                        <span style="color:#fb7185;">ATK ${stats.atk}</span>
                    </div>
                </div>
            `;
            inventoryGrid.appendChild(card);
        });
    } else {
        inventoryGrid.style.display = 'grid';
        inventoryGrid.style.gridTemplateColumns = '1fr';
        
        const revives = window.playerData.revivePotions || 0;
        const luckyEggs = window.playerData.luckyEggs || 0;

        let itemsHtml = '';

        if (revives > 0) {
            itemsHtml += `
            <div style="background: #222; border: 2px solid #00ffcc; border-radius: 10px; padding: 15px; display: flex; align-items: center; justify-content: space-between;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="text-align: left;"><div style="font-weight: bold; font-size: 1rem; color: #fff;">Revive Potion (x${revives})</div><div style="font-size: 0.75rem; color: #00ffcc;">Wakes up a fainted entity!</div></div>
                </div>
                <button onclick="useRevivePotionMenu()" style="background: #00ffcc; color: #000; border: none; padding: 10px 16px; font-weight: bold; border-radius: 6px; cursor: pointer;">USE</button>
            </div>`;
        }

        if (luckyEggs > 0) {
            itemsHtml += `
            <div style="background: #222; border: 2px solid #ff00ff; border-radius: 10px; padding: 15px; display: flex; align-items: center; justify-content: space-between;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="text-align: left;"><div style="font-weight: bold; font-size: 1rem; color: #fff;">Lucky Egg (x${luckyEggs})</div><div style="font-size: 0.75rem; color: #ff00ff;">Double Account XP for 1hr!</div></div>
                </div>
                <button onclick="useLuckyEgg()" style="background: #ff00ff; color: #000; border: none; padding: 10px 16px; font-weight: bold; border-radius: 6px; cursor: pointer;">USE</button>
            </div>`;
        }

        if (itemsHtml === '') {
            itemsHtml = `<p style="color: #777; text-align: center; padding: 40px; font-size: 1rem;">Your item bag is completely empty.</p>`;
        }

        inventoryGrid.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 500px; margin: 0 auto;">
                ${itemsHtml}
            </div>
        `;
    }
}

if (typeof window.openCardDetails === 'undefined') window.openCardDetails = function(index) { console.log("Card details missing."); };