/**
 * MindDrop — Direct-Purchase Cosmetics Store Catalog (Powered by Polar.sh)
 * No coin packs, no virtual currency — direct real-money items unlocked permanently via verified Polar.sh webhooks.
 */

const crypto = require('crypto');

const STORE_ITEMS = [
    // ANIMATED NAME EFFECTS (Header, Leaderboard, Friends List)
    {
        id: 'name_cyber',
        slot: 'nameStyle',
        name: 'Electric Cyan',
        priceDisplay: '$1.99',
        priceCents: 199,
        cssClass: 'name-fx-cyber',
        previewColor: '#38bdf8',
        desc: 'Animated glowing electric cyan name across the leaderboard & header.',
    },
    {
        id: 'name_gold',
        slot: 'nameStyle',
        name: 'Royal Gold',
        priceDisplay: '$2.99',
        priceCents: 299,
        cssClass: 'name-fx-gold',
        previewColor: '#fde047',
        desc: 'Shimmering solid gold glow on your username everywhere.',
    },
    {
        id: 'name_violet',
        slot: 'nameStyle',
        name: 'Phantom Violet',
        priceDisplay: '$2.99',
        priceCents: 299,
        cssClass: 'name-fx-violet',
        previewColor: '#c084fc',
        desc: 'Pulsing amethyst outlaw aura around your username.',
    },
    {
        id: 'name_mythic',
        slot: 'nameStyle',
        name: 'Prismatic Legend',
        priceDisplay: '$4.99',
        priceCents: 499,
        cssClass: 'name-fx-mythic',
        previewColor: '#f472b6',
        desc: 'Animated prismatic rainbow-gold shimmer on your name.',
    },

    // CUSTOM PLAYER TITLES (Header & Leaderboard Badge)
    {
        id: 'title_bounty_king',
        slot: 'title',
        name: 'BOUNTY KING',
        priceDisplay: '$1.99',
        priceCents: 199,
        titleText: 'BOUNTY KING',
        previewColor: '#fbbf24',
        desc: 'Display the exclusive BOUNTY KING title in the header & Top 100.',
    },
    {
        id: 'title_canyon_warlord',
        slot: 'title',
        name: 'CANYON WARLORD',
        priceDisplay: '$1.99',
        priceCents: 199,
        titleText: 'CANYON WARLORD',
        previewColor: '#fb7185',
        desc: 'Display the exclusive CANYON WARLORD title in the header & Top 100.',
    },
    {
        id: 'title_gold_tycoon',
        slot: 'title',
        name: 'GOLD RUSH TYCOON',
        priceDisplay: '$2.99',
        priceCents: 299,
        titleText: 'GOLD RUSH TYCOON',
        previewColor: '#fde047',
        desc: 'Display the exclusive GOLD RUSH TYCOON title in the header & Top 100.',
    },
    {
        id: 'title_high_noon',
        slot: 'title',
        name: 'HIGH-NOON LEGEND',
        priceDisplay: '$2.99',
        priceCents: 299,
        titleText: 'HIGH-NOON LEGEND',
        previewColor: '#38bdf8',
        desc: 'Display the exclusive HIGH-NOON LEGEND title in the header & Top 100.',
    },

    // GOLD RUSH 100 COIN SKINS
    {
        id: 'coin_gold',
        slot: 'coinSkin',
        name: 'Solid Gold Coins',
        priceDisplay: '$2.99',
        priceCents: 299,
        coinColors: ['#fef9c3', '#f59e0b', '#78350f', '#fde047'],
        previewColor: '#f59e0b',
        desc: 'Drop gleaming solid gold coins in Gold Rush 100.',
    },
    {
        id: 'coin_emerald',
        slot: 'coinSkin',
        name: 'Emerald Jade Coins',
        priceDisplay: '$2.99',
        priceCents: 299,
        coinColors: ['#a7f3d0', '#10b981', '#064e3b', '#6ee7b7'],
        previewColor: '#10b981',
        desc: 'Drop glowing emerald jade coins in Gold Rush 100.',
    },
    {
        id: 'coin_obsidian',
        slot: 'coinSkin',
        name: 'Obsidian Plasma',
        priceDisplay: '$3.99',
        priceCents: 399,
        coinColors: ['#e9d5ff', '#7e22ce', '#1e1b4b', '#c084fc'],
        previewColor: '#9333ea',
        desc: 'Drop dark obsidian coins with a neon plasma core in Gold Rush 100.',
    },

    // CANYON WARS FORT THEMES
    {
        id: 'fort_gold',
        slot: 'fortTheme',
        name: 'Golden Marshal Fort',
        priceDisplay: '$2.99',
        priceCents: 299,
        fortColors: { body: '#b45309', trim: '#fde047', flag: '#facc15' },
        previewColor: '#facc15',
        desc: 'Gold-trimmed fortress towers and gleaming gold flags in Canyon Wars.',
    },
    {
        id: 'fort_emerald',
        slot: 'fortTheme',
        name: 'Emerald Outlaw Fort',
        priceDisplay: '$2.99',
        priceCents: 299,
        fortColors: { body: '#047857', trim: '#6ee7b7', flag: '#34d399' },
        previewColor: '#34d399',
        desc: 'Jade-armored fortress towers and emerald pennants in Canyon Wars.',
    },
    {
        id: 'fort_obsidian',
        slot: 'fortTheme',
        name: 'Shadow Obsidian Fort',
        priceDisplay: '$3.99',
        priceCents: 399,
        fortColors: { body: '#3b0764', trim: '#e9d5ff', flag: '#c084fc' },
        previewColor: '#a855f7',
        desc: 'Obsidian fortress towers with glowing amethyst flags in Canyon Wars.',
    },

    // PREMIUM ANIMATED MATCH EMOTES & TAUNTS
    {
        id: 'emote_69',
        slot: 'emote',
        name: '69 Taunt',
        priceDisplay: '$1.99',
        priceCents: 199,
        emoteText: '69',
        fxClass: 'emote-fx-gold',
        previewColor: '#fde047',
        desc: 'Drop the iconic glowing golden 69 taunt bubble in any match.',
    },
    {
        id: 'emote_griddy',
        slot: 'emote',
        name: 'Hit The Griddy',
        priceDisplay: '$2.99',
        priceCents: 299,
        emoteText: 'HIT THE GRIDDY!',
        fxClass: 'emote-fx-neon',
        previewColor: '#f472b6',
        desc: 'Flex on your rival with an animated neon HIT THE GRIDDY! taunt bubble.',
    },
    {
        id: 'emote_skill_issue',
        slot: 'emote',
        name: 'Skill Issue',
        priceDisplay: '$1.99',
        priceCents: 199,
        emoteText: 'SKILL ISSUE',
        fxClass: 'emote-fx-crimson',
        previewColor: '#fb7185',
        desc: 'Hit your opponent with a blazing crimson SKILL ISSUE taunt.',
    },
    {
        id: 'emote_cooked',
        slot: 'emote',
        name: "You're Cooked",
        priceDisplay: '$2.99',
        priceCents: 299,
        emoteText: "YOU'RE COOKED!",
        fxClass: 'emote-fx-fire',
        previewColor: '#fb923c',
        desc: 'Blazing flame-border taunt bubble to roast your rival mid-match.',
    },
    {
        id: 'emote_ez',
        slot: 'emote',
        name: 'EZ Clap',
        priceDisplay: '$1.99',
        priceCents: 199,
        emoteText: 'EZ CLAP',
        fxClass: 'emote-fx-cyber',
        previewColor: '#38bdf8',
        desc: 'Electric cyan EZ CLAP victory taunt across all matches.',
    },
    {
        id: 'emote_touch_grass',
        slot: 'emote',
        name: 'Touch Grass',
        priceDisplay: '$2.99',
        priceCents: 299,
        emoteText: 'TOUCH GRASS',
        fxClass: 'emote-fx-emerald',
        previewColor: '#34d399',
        desc: 'Glowing emerald TOUCH GRASS taunt for sweaty opponents.',
    },
];

const ITEM_MAP = new Map(STORE_ITEMS.map(i => [i.id, i]));

function getItemById(id) {
    return ITEM_MAP.get(String(id || '').trim()) || null;
}

function findItemByName(name) {
    const clean = String(name || '').trim().toLowerCase();
    if (!clean) return null;
    return STORE_ITEMS.find(i => i.name.toLowerCase() === clean || clean.includes(i.name.toLowerCase())) || null;
}

function getCheckoutUrlForItem(itemId, user) {
    // Supports per-item env var POLAR_CHECKOUT_<ITEM_ID_UPPER> (e.g. POLAR_CHECKOUT_NAME_GOLD)
    const envKey = `POLAR_CHECKOUT_${String(itemId || '').toUpperCase()}`;
    const base = (process.env[envKey] || '').trim();
    if (!base) return null;
    try {
        const u = new URL(base);
        if (user && user.id) u.searchParams.set('metadata[userId]', user.id);
        if (user && user.username) u.searchParams.set('metadata[username]', user.username);
        u.searchParams.set('metadata[itemId]', itemId);
        return u.toString();
    } catch {
        return base;
    }
}

function resolveStoreVisuals(equippedStore, ownedStoreItems) {
    const eq = equippedStore && typeof equippedStore === 'object' ? equippedStore : {};
    const owned = Array.isArray(ownedStoreItems) ? ownedStoreItems : [];
    const nameItem = eq.nameStyle ? getItemById(eq.nameStyle) : null;
    const titleItem = eq.title ? getItemById(eq.title) : null;
    const coinItem = eq.coinSkin ? getItemById(eq.coinSkin) : null;
    const fortItem = eq.fortTheme ? getItemById(eq.fortTheme) : null;
    const ownedEmotes = owned
        .map(id => getItemById(id))
        .filter(item => item && item.slot === 'emote')
        .map(item => ({ id: item.id, text: item.emoteText, fxClass: item.fxClass || '', color: item.previewColor || '#fde047' }));
    return {
        nameStyle: nameItem ? nameItem.id : null,
        nameCssClass: nameItem ? nameItem.cssClass : null,
        title: titleItem ? titleItem.id : null,
        customTitle: titleItem ? titleItem.titleText : null,
        coinSkin: coinItem ? coinItem.id : null,
        coinColors: coinItem ? coinItem.coinColors : null,
        fortTheme: fortItem ? fortItem.id : null,
        fortColors: fortItem ? fortItem.fortColors : null,
        ownedEmotes,
    };
}

// Polar.sh Standard Webhooks HMAC-SHA256 verification (matches BloxCloud billing)
function verifyPolarWebhookSignature(rawBody, headers, secret) {
    try {
        const webhookId = headers['webhook-id'];
        const timestamp = headers['webhook-timestamp'];
        const sigHeader = headers['webhook-signature'];
        if (!webhookId || !timestamp || !sigHeader || !secret) return false;

        const tsNum = Number(timestamp);
        if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
            return false;
        }

        const keyBytes = secret.startsWith('whsec_')
            ? Buffer.from(secret.slice(6), 'base64')
            : Buffer.from(secret, 'utf8');
        const signedContent = `${webhookId}.${timestamp}.${rawBody}`;
        const expected = crypto.createHmac('sha256', keyBytes).update(signedContent).digest('base64');

        const sigs = String(sigHeader).split(' ').map(s => s.replace(/^v1,/, '').trim()).filter(Boolean);
        return sigs.some(s => {
            const a = Buffer.from(s, 'utf8');
            const b = Buffer.from(expected, 'utf8');
            return a.length === b.length && crypto.timingSafeEqual(a, b);
        });
    } catch {
        return false;
    }
}

module.exports = {
    STORE_ITEMS,
    getItemById,
    findItemByName,
    getCheckoutUrlForItem,
    resolveStoreVisuals,
    verifyPolarWebhookSignature,
};
