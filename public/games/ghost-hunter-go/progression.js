// =================================================================
// GHOST HUNTER GO - PROGRESSION, FREE CRATES, CHALLENGES & COMPANION
// =================================================================

const DAILY_CHALLENGE_TEMPLATES = [
    {
        id: 'capture_3',
        title: 'Monster Hunter',
        desc: 'Capture 3 wild monsters',
        goal: 3,
        rewardText: '+1 Standard Weapon Crate & +20 ECTO',
        rewards: { standardCrate: 1, ecto: 20, xp: 80 }
    },
    {
        id: 'obelisk_2',
        title: 'Shrine Runner',
        desc: 'Extract loot from 2 Soul Obelisks',
        goal: 2,
        rewardText: '+4 Iron Soul Traps & +15 ECTO',
        rewards: { ironTrap: 4, ecto: 15, xp: 60 }
    },
    {
        id: 'strike_10',
        title: 'Blade Master',
        desc: 'Land 10 weapon strikes in battle',
        goal: 10,
        rewardText: '+1 Silver Ghost Lantern & +15 ECTO',
        rewards: { silverTrap: 1, ecto: 15, xp: 70 }
    },
    {
        id: 'rare_catch_1',
        title: 'Elite Tracker',
        desc: 'Capture 1 Uncommon or rarer monster',
        goal: 1,
        rewardText: '+1 Premium Weapon Crate & +40 ECTO',
        rewards: { premiumCrate: 1, ecto: 40, xp: 140 }
    }
];

function getTodayKey() {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

window.ensureProgressionState = function () {
    if (typeof playerData === 'undefined' || !playerData) return null;
    if (!playerData.crates) playerData.crates = { standard: 1, premium: 0 };
    if (!playerData.traps) playerData.traps = { iron: 5, silver: 1, void: 0 };
    if (typeof playerData.accountLevel !== 'number' || playerData.accountLevel < 1) playerData.accountLevel = 1;
    if (typeof playerData.accountXp !== 'number') playerData.accountXp = 0;

    const today = getTodayKey();
    if (!playerData.dailyChallenges || playerData.dailyChallenges.date !== today) {
        playerData.dailyChallenges = {
            date: today,
            items: DAILY_CHALLENGE_TEMPLATES.map(t => ({ id: t.id, progress: 0, claimed: false }))
        };
    }
    return playerData;
};

// ==========================================
// ACTIVE COMPANION BONUS (Captured & Leveled Monsters Buff Your Hunter!)
// ==========================================
window.getActiveCompanion = function () {
    if (typeof playerData === 'undefined' || !playerData || !Array.isArray(playerData.inventory) || !playerData.inventory.length) {
        return null;
    }
    const idx = Math.max(0, Math.min(playerData.inventory.length - 1, Number(playerData.activeFighterIndex) || 0));
    return playerData.inventory[idx] || null;
};

window.getCompanionBonus = function () {
    const comp = window.getActiveCompanion();
    if (!comp) return { atkBonus: 0, hpBonus: 0, name: null, level: 0, rarity: 'common' };
    const rarity = String(comp.rarity || 'common').toLowerCase();
    const mult = { common: 1.0, uncommon: 1.6, rare: 2.5, epic: 3.8, secret: 6.0 }[rarity] || 1.0;
    const lvl = Math.max(1, Number(comp.level) || 1);
    return {
        atkBonus: Math.max(2, Math.round(lvl * mult * 1.5)),
        hpBonus: Math.round(lvl * mult * 6),
        name: comp.name || 'Companion',
        level: lvl,
        rarity,
        image: comp.image || ''
    };
};

window.setActiveCompanion = function (inventoryIndex) {
    if (typeof playerData === 'undefined' || !playerData || !Array.isArray(playerData.inventory)) return;
    if (inventoryIndex < 0 || inventoryIndex >= playerData.inventory.length) return;
    playerData.activeFighterIndex = inventoryIndex;
    const comp = playerData.inventory[inventoryIndex];
    const bonus = window.getCompanionBonus();
    if (typeof window.saveGameData === 'function') window.saveGameData();
    if (typeof showGameToast === 'function') {
        showGameToast(`${comp.name} (Lvl ${comp.level || 1}) set as Active Companion! (+${bonus.atkBonus} ATK)`, "#34d399");
    }
};

// ==========================================
// HUNTER LEVEL-UP SYSTEM (Awards Free Crates & Soul Traps!)
// ==========================================
window.getHunterXpForNextLevel = function (lvl) {
    return 200 * Math.max(1, Number(lvl) || 1);
};

window.awardHunterXp = function (amount) {
    const pd = window.ensureProgressionState();
    if (!pd) return;
    pd.accountXp = (pd.accountXp || 0) + Math.max(0, Math.floor(Number(amount) || 0));

    let leveledUp = false;
    while (pd.accountXp >= window.getHunterXpForNextLevel(pd.accountLevel)) {
        pd.accountXp -= window.getHunterXpForNextLevel(pd.accountLevel);
        pd.accountLevel++;
        leveledUp = true;

        // Level-Up Supply Drop: Free Weapon Crate + Soul Traps!
        pd.traps.iron = (pd.traps.iron || 0) + 4;
        pd.traps.silver = (pd.traps.silver || 0) + 1;
        if (pd.accountLevel % 5 === 0) {
            pd.crates.premium = (pd.crates.premium || 0) + 1;
            pd.traps.void = (pd.traps.void || 0) + 1;
        } else {
            pd.crates.standard = (pd.crates.standard || 0) + 1;
        }
    }

    if (typeof window.saveGameData === 'function') window.saveGameData();
    if (typeof updateHUD === 'function') updateHUD();
    if (typeof updateTopRightAvatar === 'function') updateTopRightAvatar();
    window.updateChallengesBadge();

    if (leveledUp && typeof showGameToast === 'function') {
        const milestone = pd.accountLevel % 5 === 0
            ? '+1 FREE PREMIUM CRATE, +1 VOID SEAL & +5 TRAPS!'
            : '+1 FREE WEAPON CRATE & +5 SOUL TRAPS!';
        setTimeout(() => {
            showGameToast(`HUNTER LEVEL ${pd.accountLevel}! ${milestone}`, "#fde047");
        }, 1200);
    }
};

// ==========================================
// DAILY CHALLENGE PROGRESS TRACKER
// ==========================================
window.recordChallengeProgress = function (eventType, meta = {}) {
    const pd = window.ensureProgressionState();
    if (!pd || !pd.dailyChallenges || !Array.isArray(pd.dailyChallenges.items)) return;

    const add = (id, amt = 1) => {
        const entry = pd.dailyChallenges.items.find(x => x.id === id);
        const tpl = DAILY_CHALLENGE_TEMPLATES.find(x => x.id === id);
        if (!entry || !tpl || entry.claimed) return;
        entry.progress = Math.min(tpl.goal, (entry.progress || 0) + amt);
    };

    if (eventType === 'capture') {
        add('capture_3', 1);
        const r = String(meta.rarity || 'common').toLowerCase();
        if (r !== 'common') add('rare_catch_1', 1);
    } else if (eventType === 'obelisk') {
        add('obelisk_2', 1);
    } else if (eventType === 'strike') {
        add('strike_10', 1);
    }

    if (typeof window.saveGameData === 'function') window.saveGameData();
    window.updateChallengesBadge();
};

window.claimDailyChallenge = function (id) {
    const pd = window.ensureProgressionState();
    if (!pd) return;
    const entry = pd.dailyChallenges.items.find(x => x.id === id);
    const tpl = DAILY_CHALLENGE_TEMPLATES.find(x => x.id === id);
    if (!entry || !tpl || entry.claimed || entry.progress < tpl.goal) return;

    entry.claimed = true;
    const rw = tpl.rewards || {};
    if (rw.standardCrate) pd.crates.standard = (pd.crates.standard || 0) + rw.standardCrate;
    if (rw.premiumCrate) pd.crates.premium = (pd.crates.premium || 0) + rw.premiumCrate;
    if (rw.ironTrap) pd.traps.iron = (pd.traps.iron || 0) + rw.ironTrap;
    if (rw.silverTrap) pd.traps.silver = (pd.traps.silver || 0) + rw.silverTrap;
    if (rw.ecto) pd.rotBalance = (pd.rotBalance || 0) + rw.ecto;
    if (rw.xp) window.awardHunterXp(rw.xp);

    if (typeof window.saveGameData === 'function') window.saveGameData();
    if (typeof window.updateHudEconomy === 'function') window.updateHudEconomy();
    if (typeof updateHUD === 'function') updateHUD();
    window.updateChallengesBadge();

    if (typeof showGameToast === 'function') {
        showGameToast(`CLAIMED: ${tpl.rewardText}`, "#34d399");
    }
    window.openChallengesModal();
};

window.openOwnedCrate = function (tier) {
    const pd = window.ensureProgressionState();
    if (!pd) return;
    const count = (pd.crates && pd.crates[tier]) || 0;
    if (count <= 0) {
        if (typeof showGameToast === 'function') showGameToast(`No ${tier} crates in inventory! Level up or finish Daily Challenges.`);
        return;
    }
    pd.crates[tier]--;
    if (typeof window.saveGameData === 'function') window.saveGameData();
    window.updateChallengesBadge();

    const chModal = document.getElementById('challengesModal');
    if (chModal) chModal.remove();

    if (typeof window.openWeaponCrate === 'function') {
        window.openWeaponCrate(tier, 0);
    }
};

window.updateChallengesBadge = function () {
    const btn = document.getElementById('challengesHudBtn');
    if (!btn) return;
    const pd = window.ensureProgressionState();
    if (!pd) return;
    const claimable = pd.dailyChallenges.items.filter(x => {
        const tpl = DAILY_CHALLENGE_TEMPLATES.find(t => t.id === x.id);
        return tpl && !x.claimed && x.progress >= tpl.goal;
    }).length;
    const crates = (pd.crates.standard || 0) + (pd.crates.premium || 0);
    const total = claimable + crates;
    btn.innerText = total > 0 ? `QUESTS & CRATES (${total})` : 'QUESTS & CRATES';
};

// ==========================================
// QUESTS & FREE CRATES MODAL
// ==========================================
window.openChallengesModal = function () {
    let existing = document.getElementById('challengesModal');
    if (existing) existing.remove();

    const pd = window.ensureProgressionState();
    if (!pd) return;
    const stdCrates = (pd.crates && pd.crates.standard) || 0;
    const premCrates = (pd.crates && pd.crates.premium) || 0;
    const comp = window.getCompanionBonus();
    const xpGoal = window.getHunterXpForNextLevel(pd.accountLevel);
    const xpPct = Math.min(100, Math.round(((pd.accountXp || 0) / xpGoal) * 100));

    const modal = document.createElement('div');
    modal.id = 'challengesModal';
    modal.style.cssText = `
        position: fixed; inset: 0; width: 100vw; height: 100vh;
        background: radial-gradient(circle at top, #170a2e 0%, #05020c 100%);
        backdrop-filter: blur(14px); z-index: 999999;
        display: flex; flex-direction: column; align-items: center;
        color: #fff; font-family: monospace; padding: 18px; box-sizing: border-box; overflow: hidden;
    `;

    const challengesHtml = DAILY_CHALLENGE_TEMPLATES.map(tpl => {
        const st = pd.dailyChallenges.items.find(x => x.id === tpl.id) || { progress: 0, claimed: false };
        const pct = Math.min(100, Math.round((st.progress / tpl.goal) * 100));
        const ready = !st.claimed && st.progress >= tpl.goal;
        return `
            <div style="background:#120c22; border:1.5px solid ${ready ? '#34d399' : '#334155'}; border-radius:12px; padding:13px 15px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
                <div style="flex:1; min-width:210px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-weight:900; font-size:0.92rem; color:#fff;">${tpl.title}</span>
                        <span style="font-size:0.75rem; color:${ready ? '#34d399' : '#94a3b8'}; font-weight:900;">${st.progress} / ${tpl.goal}</span>
                    </div>
                    <div style="font-size:0.72rem; color:#94a3b8; margin:3px 0 6px;">${tpl.desc} — <span style="color:#fde047;">${tpl.rewardText}</span></div>
                    <div style="width:100%; height:7px; background:#090612; border-radius:4px; overflow:hidden; border:1px solid #1e293b;">
                        <div style="width:${pct}%; height:100%; background:${ready ? '#34d399' : '#38bdf8'};"></div>
                    </div>
                </div>
                <button onclick="claimDailyChallenge('${tpl.id}')" ${ready ? '' : 'disabled'} style="padding:9px 15px; border-radius:8px; border:none; font-family:monospace; font-weight:900; font-size:0.78rem; cursor:${ready ? 'pointer' : 'not-allowed'}; background:${st.claimed ? '#1e293b' : (ready ? '#34d399' : '#1e293b')}; color:${st.claimed ? '#64748b' : (ready ? '#05020a' : '#64748b')};">
                    ${st.claimed ? 'CLAIMED' : (ready ? 'CLAIM REWARD' : 'IN PROGRESS')}
                </button>
            </div>
        `;
    }).join('');

    modal.innerHTML = `
        <div style="width:100%; max-width:860px; display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #fde047; padding-bottom:12px; flex-shrink:0;">
            <div>
                <h2 style="color:#fde047; font-size:1.5rem; margin:0 0 4px 0;">QUESTS, FREE CRATES &amp; COMPANION</h2>
                <div style="font-size:0.76rem; color:#cbd5e1;">
                    Hunter Level <b style="color:#38bdf8;">${pd.accountLevel}</b> (${pd.accountXp || 0}/${xpGoal} XP • ${xpPct}%) — Every level-up drops a FREE Weapon Crate &amp; Soul Traps!
                </div>
            </div>
            <button onclick="document.getElementById('challengesModal').remove()" style="background:#ff0055; color:#fff; border:2px solid #fff; border-radius:50%; width:38px; height:38px; font-weight:900; font-size:1rem; cursor:pointer;">X</button>
        </div>

        <div style="width:100%; max-width:860px; flex:1; overflow-y:auto; margin-top:14px; display:flex; flex-direction:column; gap:20px; padding-bottom:28px;">

            <!-- Active Companion Summary -->
            <div style="background:linear-gradient(135deg, #130c26, #0d1b2a); border:1.5px solid #34d399; border-radius:14px; padding:14px 16px; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;">
                <div style="display:flex; align-items:center; gap:12px;">
                    ${comp.image ? `<img src="${comp.image}" style="width:54px; height:54px; object-fit:contain; filter:drop-shadow(0 0 8px #34d399);">` : ''}
                    <div>
                        <div style="font-size:0.68rem; color:#34d399; font-weight:900; letter-spacing:1px;">ACTIVE BATTLE COMPANION</div>
                        <div style="font-size:1.05rem; font-weight:900; color:#fff;">${comp.name ? `${comp.name.toUpperCase()} (Lvl ${comp.level})` : 'NONE SET'}</div>
                        <div style="font-size:0.74rem; color:#cbd5e1;">Adds <b style="color:#34d399;">+${comp.atkBonus} Bonus ATK</b> &amp; <b style="color:#38bdf8;">+${comp.hpBonus} Max HP</b> to your Hunter in battle! Level up monsters in Inventory to grow this boost.</div>
                    </div>
                </div>
                <button onclick="document.getElementById('challengesModal').remove(); if(typeof openInventory==='function') openInventory();" style="background:#34d399; color:#05020a; border:none; padding:9px 14px; border-radius:8px; font-family:monospace; font-weight:900; font-size:0.78rem; cursor:pointer;">
                    CHANGE IN INVENTORY
                </button>
            </div>

            <!-- Unopened Free Weapon Crates in Inventory -->
            <div>
                <div style="font-size:0.84rem; color:#f97316; font-weight:900; letter-spacing:1.3px; margin-bottom:9px;">UNOPENED WEAPON CRATES IN INVENTORY</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                    <div style="background:#120c22; border:1.5px solid #f97316; border-radius:12px; padding:14px; display:flex; align-items:center; justify-content:space-between; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:62px; height:62px; border-radius:10px; background-image:url('gear/shop_traps_crates.jpg'); background-size:200% 200%; background-position:100% 100%; border:1.5px solid #f97316; flex-shrink:0;"></div>
                            <div>
                                <div style="font-weight:900; font-size:0.94rem;">Standard Weapon Crate</div>
                                <div style="font-size:0.74rem; color:#f97316; font-weight:900;">OWNED: ${stdCrates}</div>
                            </div>
                        </div>
                        <button onclick="openOwnedCrate('standard')" ${stdCrates <= 0 ? 'disabled' : ''} style="background:${stdCrates > 0 ? '#f97316' : '#1e293b'}; color:${stdCrates > 0 ? '#05020a' : '#64748b'}; border:none; padding:9px 14px; border-radius:8px; font-family:monospace; font-weight:900; cursor:${stdCrates > 0 ? 'pointer' : 'not-allowed'};">
                            OPEN FREE
                        </button>
                    </div>

                    <div style="background:#120c22; border:1.5px solid #fde047; border-radius:12px; padding:14px; display:flex; align-items:center; justify-content:space-between; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:62px; height:62px; border-radius:10px; background-image:url('gear/shop_consumables.jpg'); background-size:200% 200%; background-position:0% 0%; border:1.5px solid #fde047; flex-shrink:0;"></div>
                            <div>
                                <div style="font-weight:900; font-size:0.94rem;">Premium Weapon Crate</div>
                                <div style="font-size:0.74rem; color:#fde047; font-weight:900;">OWNED: ${premCrates}</div>
                            </div>
                        </div>
                        <button onclick="openOwnedCrate('premium')" ${premCrates <= 0 ? 'disabled' : ''} style="background:${premCrates > 0 ? '#fde047' : '#1e293b'}; color:${premCrates > 0 ? '#05020a' : '#64748b'}; border:none; padding:9px 14px; border-radius:8px; font-family:monospace; font-weight:900; cursor:${premCrates > 0 ? 'pointer' : 'not-allowed'};">
                            OPEN FREE
                        </button>
                    </div>
                </div>
            </div>

            <!-- Daily Hunt Challenges -->
            <div>
                <div style="font-size:0.84rem; color:#38bdf8; font-weight:900; letter-spacing:1.3px; margin-bottom:9px;">DAILY HUNT CHALLENGES</div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${challengesHtml}
                </div>
            </div>

        </div>
    `;
    document.body.appendChild(modal);
};

window.addEventListener('load', () => {
    setTimeout(() => { window.updateChallengesBadge(); }, 900);
});
