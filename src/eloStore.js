/**
 * MindDrop Persistent ELO Rating Store
 * Standard chess-style ELO (K=32) for both Online 1v1 and ELO-scaled AI duels.
 */

const fs = require('fs');
const path = require('path');
const bloxCloud = require('./bloxCloudClient');
const storeCatalog = require('./storeCatalog');

const DATA_DIR = path.join(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'ratings.json');
const BASE_ELO = 0;
const MIN_ELO = 0;
const K_FACTOR = 32;

// Owner / founder complimentary cosmetic grants (lowercase username -> item IDs)
const FOUNDER_GRANTS = {
    kierannb: ['name_mythic'],
};

class EloStore {
    constructor() {
        this.ratings = {};
        this._load();
    }

    _load() {
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            if (fs.existsSync(DATA_FILE)) {
                const raw = fs.readFileSync(DATA_FILE, 'utf8');
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') this.ratings = parsed;
            }
        } catch {
            this.ratings = {};
        }
    }

    async initCloud() {
        if (!bloxCloud.isEnabled()) return;
        const remote = await bloxCloud.getJson('minddrop', 'ratings');
        if (remote && typeof remote === 'object') {
            this.ratings = { ...this.ratings, ...remote };
            let repaired = false;
            for (const rec of Object.values(this.ratings)) {
                if (!rec) continue;
                if (typeof rec.elo !== 'number' || !Number.isFinite(rec.elo)) {
                    this._ensureXp(rec);
                    repaired = true;
                }
                if (this._applyFounderGrants(rec)) {
                    repaired = true;
                }
            }
            if (repaired) this._save();
            console.log(`[MindDrop ELO] Hydrated ${Object.keys(remote).length} ranked accounts from BloxCloud Cloud DataStore.`);
        }
    }

    _save() {
        const persisted = {};
        for (const [k, v] of Object.entries(this.ratings)) {
            if (v && v.isAccount) persisted[k] = v;
        }
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(DATA_FILE, JSON.stringify(persisted, null, 2), 'utf8');
        } catch {}
        if (bloxCloud.isEnabled()) {
            bloxCloud.setJson('minddrop', 'ratings', persisted);
        }
    }

    _cleanKey(key) {
        return String(key || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'guest';
    }

    getRankForElo(elo) {
        if (elo >= 900) return { name: 'GRANDMASTER', color: '#fde047' };
        if (elo >= 600) return { name: 'PLATINUM', color: '#c084fc' };
        if (elo >= 350) return { name: 'GOLD', color: '#fbbf24' };
        if (elo >= 150) return { name: 'SILVER', color: '#38bdf8' };
        return { name: 'BRONZE', color: '#fb923c' };
    }

    getAiTierForElo(playerElo) {
        const safeElo = Number.isFinite(Number(playerElo)) ? Number(playerElo) : 0;
        if (safeElo >= 600) {
            return { label: 'GRANDMASTER', skill: 'grandmaster', botElo: 700, botName: 'Marshal Vance [AI]', minDelayMs: 1800, maxDelayMs: 4000 };
        }
        if (safeElo >= 350) {
            return { label: 'HARD', skill: 'hard', botElo: 450, botName: 'Sheriff Colt [AI]', minDelayMs: 2200, maxDelayMs: 4800 };
        }
        if (safeElo >= 150) {
            return { label: 'MEDIUM', skill: 'medium', botElo: 220, botName: 'Deputy Boone [AI]', minDelayMs: 2600, maxDelayMs: 5800 };
        }
        return { label: 'EASY', skill: 'easy', botElo: 60, botName: 'Dusty Kid [AI]', minDelayMs: 3200, maxDelayMs: 6800 };
    }

    getLevelInfo(totalXp = 0) {
        let xp = Math.max(0, Math.floor(Number(totalXp) || 0));
        let level = 1;
        let needed = 100;
        while (xp >= needed) {
            xp -= needed;
            level++;
            needed = 100 + (level - 1) * 50;
        }
        let title = 'GREENHORN';
        if (level >= 25) title = 'FRONTIER LEGEND';
        else if (level >= 15) title = 'MARSHAL';
        else if (level >= 10) title = 'DEPUTY';
        else if (level >= 6) title = 'SHARPSHOOTER';
        else if (level >= 3) title = 'OUTLAW';

        return {
            level,
            title,
            totalXp: Math.max(0, Math.floor(Number(totalXp) || 0)),
            currentLevelXp: xp,
            nextLevelXp: needed,
            progressPct: Math.min(100, Math.round((xp / needed) * 100)),
        };
    }

    _ensureXp(rec) {
        if (typeof rec.elo !== 'number' || !Number.isFinite(rec.elo)) {
            // Auto-repair any account whose ELO was previously saved as null/NaN
            rec.elo = Math.max(MIN_ELO, (rec.wins || 0) * 18 - (rec.losses || 0) * 10);
        }
        if (typeof rec.xp !== 'number' || Number.isNaN(rec.xp)) {
            rec.xp = (rec.wins || 0) * 100 + (rec.losses || 0) * 35 + (rec.draws || 0) * 60;
        }
        if (typeof rec.winStreak !== 'number' || Number.isNaN(rec.winStreak)) rec.winStreak = 0;
        if (typeof rec.bestStreak !== 'number' || Number.isNaN(rec.bestStreak)) rec.bestStreak = rec.winStreak;
        if (!Array.isArray(rec.ownedStoreItems)) rec.ownedStoreItems = [];
        if (!rec.equippedStore || typeof rec.equippedStore !== 'object') rec.equippedStore = {};
        return rec.xp;
    }

    _applyFounderGrants(rec) {
        if (!rec || !rec.isAccount || !rec.name) return false;
        const grants = FOUNDER_GRANTS[String(rec.name).trim().toLowerCase()];
        if (!grants || !grants.length) return false;
        this._ensureXp(rec);
        let changed = false;
        for (const itemId of grants) {
            const item = storeCatalog.getItemById(itemId);
            if (!item) continue;
            if (!rec.ownedStoreItems.includes(item.id)) {
                rec.ownedStoreItems.push(item.id);
                if (!rec.equippedStore[item.slot]) {
                    rec.equippedStore[item.slot] = item.id;
                }
                changed = true;
            }
        }
        return changed;
    }

    getProfile(rawKey, displayName, isAccount = false) {
        const key = this._cleanKey(rawKey);
        if (!this.ratings[key]) {
            this.ratings[key] = {
                key,
                name: displayName || 'Fighter',
                isAccount: Boolean(isAccount),
                elo: BASE_ELO,
                xp: 0,
                wins: 0,
                losses: 0,
                draws: 0,
                winStreak: 0,
                bestStreak: 0,
                ownedStoreItems: [],
                equippedStore: {},
            };
        } else {
            if (displayName) this.ratings[key].name = displayName;
            if (isAccount) this.ratings[key].isAccount = true;
            this._ensureXp(this.ratings[key]);
        }
        const rec = this.ratings[key];
        if (this._applyFounderGrants(rec)) {
            this._save();
        }
        return {
            ...rec,
            winStreak: rec.winStreak || 0,
            onFire: (rec.winStreak || 0) > 3,
            storeVisuals: storeCatalog.resolveStoreVisuals(rec.equippedStore, rec.ownedStoreItems),
            rank: this.getRankForElo(rec.elo),
            levelInfo: this.getLevelInfo(rec.xp),
            nextAiTier: this.getAiTierForElo(rec.elo).label,
        };
    }

    unlockStoreItem(rawKey, itemId) {
        const item = storeCatalog.getItemById(itemId);
        if (!item) return { error: 'Unknown store item.' };
        const key = this._cleanKey(rawKey);
        this.getProfile(key, '', true);
        const rec = this.ratings[key];
        if (!rec.ownedStoreItems.includes(item.id)) {
            rec.ownedStoreItems.push(item.id);
        }
        // Auto-equip newly purchased item
        rec.equippedStore[item.slot] = item.id;
        rec.isAccount = true;
        this._save();
        return {
            ok: true,
            item,
            ownedStoreItems: rec.ownedStoreItems,
            equippedStore: rec.equippedStore,
            storeVisuals: storeCatalog.resolveStoreVisuals(rec.equippedStore, rec.ownedStoreItems),
        };
    }

    equipStoreItem(rawKey, slot, itemId) {
        const key = this._cleanKey(rawKey);
        this.getProfile(key, '', true);
        const rec = this.ratings[key];
        if (!itemId) {
            delete rec.equippedStore[slot];
            this._save();
            return {
                ok: true,
                ownedStoreItems: rec.ownedStoreItems,
                equippedStore: rec.equippedStore,
                storeVisuals: storeCatalog.resolveStoreVisuals(rec.equippedStore, rec.ownedStoreItems),
            };
        }
        const item = storeCatalog.getItemById(itemId);
        if (!item) return { error: 'Item not found.' };
        if (!rec.ownedStoreItems.includes(item.id)) {
            return { error: 'Purchase this item first before equipping.' };
        }
        rec.equippedStore[item.slot] = item.id;
        this._save();
        return {
            ok: true,
            item,
            ownedStoreItems: rec.ownedStoreItems,
            equippedStore: rec.equippedStore,
            storeVisuals: storeCatalog.resolveStoreVisuals(rec.equippedStore, rec.ownedStoreItems),
        };
    }

    calculateEloDelta(myElo, oppElo, score) {
        const safeMy = Number.isFinite(Number(myElo)) ? Number(myElo) : BASE_ELO;
        const safeOpp = Number.isFinite(Number(oppElo)) ? Number(oppElo) : safeMy;
        const expected = 1 / (1 + Math.pow(10, (safeOpp - safeMy) / 400));
        let delta = Math.round(K_FACTOR * (score - expected));
        if (score === 1 && delta < 5) delta = 5;
        if (score === 0 && delta > -5) delta = -5;
        return delta;
    }

    recordPracticeMatch(rawKey, displayName, isAccount = false) {
        const profile = this.getProfile(rawKey, displayName, isAccount);
        return {
            isPractice: true,
            oldElo: profile.elo,
            newElo: profile.elo,
            delta: 0,
            xpGained: 0,
            leveledUp: false,
            levelInfo: profile.levelInfo,
            rank: profile.rank,
        };
    }

    recordMatch(rawKey, displayName, oppElo, result, isAccount = false) {
        const key = this._cleanKey(rawKey);
        const profile = this.getProfile(key, displayName, isAccount);
        const oldElo = profile.elo;
        const oldLevel = profile.levelInfo.level;
        const score = result === 'WIN' ? 1 : (result === 'LOSS' ? 0 : 0.5);
        const delta = this.calculateEloDelta(oldElo, oppElo, score);
        const newElo = Math.max(MIN_ELO, oldElo + delta);
        const actualDelta = newElo - oldElo;
        const xpGained = result === 'WIN' ? 100 : (result === 'DRAW' ? 60 : 35);

        this.ratings[key].elo = newElo;
        this.ratings[key].xp = this._ensureXp(this.ratings[key]) + xpGained;
        this.ratings[key].isAccount = Boolean(isAccount || this.ratings[key].isAccount);
        if (result === 'WIN') {
            this.ratings[key].wins++;
            this.ratings[key].winStreak = (this.ratings[key].winStreak || 0) + 1;
            this.ratings[key].bestStreak = Math.max(this.ratings[key].bestStreak || 0, this.ratings[key].winStreak);
        } else if (result === 'LOSS') {
            this.ratings[key].losses++;
            this.ratings[key].winStreak = 0;
        } else {
            this.ratings[key].draws++;
        }

        const levelInfo = this.getLevelInfo(this.ratings[key].xp);

        // Only permanently persist signed-in accounts to disk & BloxCloud
        if (this.ratings[key].isAccount) this._save();

        return {
            oldElo,
            newElo,
            delta: actualDelta,
            xpGained,
            leveledUp: levelInfo.level > oldLevel,
            levelInfo,
            winStreak: this.ratings[key].winStreak || 0,
            onFire: (this.ratings[key].winStreak || 0) > 3,
            isAccount: this.ratings[key].isAccount,
            rank: this.getRankForElo(newElo),
            nextAiTier: this.getAiTierForElo(newElo).label,
            wins: this.ratings[key].wins,
            losses: this.ratings[key].losses,
            draws: this.ratings[key].draws,
        };
    }

    migrateGuestToAccount(rawGuestKey, rawAccountKey, username) {
        const guestKey = this._cleanKey(rawGuestKey);
        const accKey = this._cleanKey(rawAccountKey);
        const guest = this.ratings[guestKey];
        const existing = this.ratings[accKey];

        if (guest && !guest.isAccount && (!existing || (existing.wins + existing.losses + existing.draws) === 0)) {
            this.ratings[accKey] = {
                key: accKey,
                name: username,
                isAccount: true,
                elo: guest.elo,
                xp: this._ensureXp(guest),
                wins: guest.wins,
                losses: guest.losses,
                draws: guest.draws,
            };
            delete this.ratings[guestKey];
            this._save();
        } else {
            this.getProfile(accKey, username, true);
            this._save();
        }
        return this.getProfile(accKey, username, true);
    }

    getLeaderboard(limit = 100, myKey = null) {
        const ranked = Object.values(this.ratings)
            .filter(r => r.isAccount && (r.wins + r.losses + r.draws) > 0)
            .sort((a, b) => (b.elo - a.elo) || (b.wins - a.wins))
            .map((r, idx) => {
                this._ensureXp(r);
                const sv = storeCatalog.resolveStoreVisuals(r.equippedStore);
                return {
                    position: idx + 1,
                    key: r.key,
                    name: r.name || 'Fighter',
                    nameCssClass: sv.nameCssClass,
                    customTitle: sv.customTitle,
                    elo: r.elo,
                    level: this.getLevelInfo(r.xp).level,
                    winStreak: r.winStreak || 0,
                    onFire: (r.winStreak || 0) > 3,
                    wins: r.wins,
                    losses: r.losses,
                    draws: r.draws,
                    rank: this.getRankForElo(r.elo),
                };
            });

        const cleanMyKey = myKey ? this._cleanKey(myKey) : null;
        const me = cleanMyKey ? (ranked.find(r => r.key === cleanMyKey) || null) : null;

        return {
            players: ranked.slice(0, limit),
            totalRanked: ranked.length,
            me,
        };
    }
}

module.exports = new EloStore();
