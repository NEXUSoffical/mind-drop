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
        priceDisplay: '£1.49',
        priceCents: 199,
        cssClass: 'name-fx-cyber',
        previewColor: '#38bdf8',
        desc: 'Animated glowing electric cyan name across the leaderboard & header.',
    },
    {
        id: 'name_gold',
        slot: 'nameStyle',
        name: 'Royal Gold',
        priceDisplay: '£2.49',
        priceCents: 299,
        cssClass: 'name-fx-gold',
        previewColor: '#fde047',
        desc: 'Shimmering solid gold glow on your username everywhere.',
    },
    {
        id: 'name_violet',
        slot: 'nameStyle',
        name: 'Phantom Violet',
        priceDisplay: '£2.49',
        priceCents: 299,
        cssClass: 'name-fx-violet',
        previewColor: '#c084fc',
        desc: 'Pulsing amethyst outlaw aura around your username.',
    },
    {
        id: 'name_mythic',
        slot: 'nameStyle',
        name: 'Prismatic Legend',
        priceDisplay: '£3.99',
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
        priceDisplay: '£1.49',
        priceCents: 199,
        titleText: 'BOUNTY KING',
        previewColor: '#fbbf24',
        desc: 'Display the exclusive BOUNTY KING title in the header & Top 100.',
    },
    {
        id: 'title_canyon_warlord',
        slot: 'title',
        name: 'CANYON WARLORD',
        priceDisplay: '£1.49',
        priceCents: 199,
        titleText: 'CANYON WARLORD',
        previewColor: '#fb7185',
        desc: 'Display the exclusive CANYON WARLORD title in the header & Top 100.',
    },
    {
        id: 'title_gold_tycoon',
        slot: 'title',
        name: 'GOLD RUSH TYCOON',
        priceDisplay: '£2.49',
        priceCents: 299,
        titleText: 'GOLD RUSH TYCOON',
        previewColor: '#fde047',
        desc: 'Display the exclusive GOLD RUSH TYCOON title in the header & Top 100.',
    },
    {
        id: 'title_high_noon',
        slot: 'title',
        name: 'HIGH-NOON LEGEND',
        priceDisplay: '£2.49',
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
        priceDisplay: '£2.49',
        priceCents: 299,
        coinColors: ['#fef9c3', '#f59e0b', '#78350f', '#fde047'],
        previewColor: '#f59e0b',
        desc: 'Drop gleaming solid gold coins in Gold Rush 100.',
    },
    {
        id: 'coin_emerald',
        slot: 'coinSkin',
        name: 'Emerald Jade Coins',
        priceDisplay: '£2.49',
        priceCents: 299,
        coinColors: ['#a7f3d0', '#10b981', '#064e3b', '#6ee7b7'],
        previewColor: '#10b981',
        desc: 'Drop glowing emerald jade coins in Gold Rush 100.',
    },
    {
        id: 'coin_obsidian',
        slot: 'coinSkin',
        name: 'Obsidian Plasma',
        priceDisplay: '£2.99',
        priceCents: 399,
        coinColors: ['#e9d5ff', '#7e22ce', '#1e1b4b', '#c084fc'],
        previewColor: '#9333ea',
        desc: 'Drop dark obsidian coins with a neon plasma core in Gold Rush 100.',
    },

    // CANYON WARS FORT THEMES (4 Illustrated 3D Wild West Fortresses)
    {
        id: 'fort_gold',
        slot: 'fortTheme',
        name: 'Golden Marshal Fort',
        rarity: 'LEGENDARY',
        priceDisplay: '£2.49',
        priceCents: 299,
        fortColors: { body: '#b45309', trim: '#fde047', flag: '#facc15', glow: 'rgba(250, 204, 21, 0.55)' },
        artUrl: '/store-forts.jpg?v=1',
        artPos: '0% 0%',
        artQuad: [0, 0],
        previewColor: '#facc15',
        desc: 'Polished gold-plated marshal fortress with glowing gold sheriff star & banners.',
    },
    {
        id: 'fort_emerald',
        slot: 'fortTheme',
        name: 'Emerald Outlaw Fort',
        rarity: 'LEGENDARY',
        priceDisplay: '£2.49',
        priceCents: 299,
        fortColors: { body: '#047857', trim: '#6ee7b7', flag: '#34d399', glow: 'rgba(52, 211, 153, 0.55)' },
        artUrl: '/store-forts.jpg?v=1',
        artPos: '100% 0%',
        artQuad: [1, 0],
        previewColor: '#34d399',
        desc: 'Jade-armored frontier fortress encrusted with glowing emerald crystals.',
    },
    {
        id: 'fort_obsidian',
        slot: 'fortTheme',
        name: 'Shadow Obsidian Fort',
        rarity: 'MYTHIC',
        priceDisplay: '£2.99',
        priceCents: 399,
        fortColors: { body: '#3b0764', trim: '#e9d5ff', flag: '#c084fc', glow: 'rgba(192, 132, 252, 0.65)' },
        artUrl: '/store-forts.jpg?v=1',
        artPos: '0% 100%',
        artQuad: [0, 1],
        previewColor: '#a855f7',
        desc: 'Dark volcanic obsidian citadel etched with glowing amethyst runes & spires.',
    },
    {
        id: 'fort_inferno',
        slot: 'fortTheme',
        name: 'Inferno Volcano Fort',
        rarity: 'MYTHIC',
        priceDisplay: '£3.99',
        priceCents: 499,
        fortColors: { body: '#7f1d1d', trim: '#fb923c', flag: '#ef4444', glow: 'rgba(249, 115, 22, 0.72)' },
        artUrl: '/store-forts.jpg?v=1',
        artPos: '100% 100%',
        artQuad: [1, 1],
        previewColor: '#f97316',
        desc: 'Molten magma-forged iron fortress with blazing fire braziers & lava cracks.',
    },

    // PREMIUM ANIMATED MATCH EMOTES & TAUNTS (Illustrated 3D Wild West Emotes)
    {
        id: 'emote_griddy',
        slot: 'emote',
        name: 'Hit The Griddy',
        rarity: 'MYTHIC',
        priceDisplay: '£2.49',
        priceCents: 299,
        emoteText: 'HIT THE GRIDDY!',
        fxClass: 'emote-fx-neon',
        artUrl: '/store-emotes-1.jpg?v=1',
        artPos: '0% 0%',
        animClass: 'emote-anim-griddy',
        previewColor: '#f472b6',
        desc: 'Bust out the Wild West Cowboy hitting the Griddy right over your rival!',
    },
    {
        id: 'emote_69',
        slot: 'emote',
        name: '69 Flex',
        rarity: 'LEGENDARY',
        priceDisplay: '£1.49',
        priceCents: 199,
        emoteText: '69',
        fxClass: 'emote-fx-gold',
        artUrl: '/store-emotes-1.jpg?v=1',
        artPos: '100% 0%',
        animClass: 'emote-anim-bounce',
        previewColor: '#fde047',
        desc: 'Flash golden shades and double finger guns with the iconic 69 taunt.',
    },
    {
        id: 'emote_skill_issue',
        slot: 'emote',
        name: 'Skill Issue',
        rarity: 'EPIC',
        priceDisplay: '£1.49',
        priceCents: 199,
        emoteText: 'SKILL ISSUE',
        fxClass: 'emote-fx-crimson',
        artUrl: '/store-emotes-1.jpg?v=1',
        artPos: '0% 100%',
        animClass: 'emote-anim-shake',
        previewColor: '#fb7185',
        desc: 'Laughing outlaw pointing straight at your rival with crimson lightning.',
    },
    {
        id: 'emote_cooked',
        slot: 'emote',
        name: "You're Cooked",
        rarity: 'LEGENDARY',
        priceDisplay: '£2.49',
        priceCents: 299,
        emoteText: "YOU'RE COOKED!",
        fxClass: 'emote-fx-fire',
        artUrl: '/store-emotes-1.jpg?v=1',
        artPos: '100% 100%',
        animClass: 'emote-anim-bounce',
        previewColor: '#fb923c',
        desc: 'Sizzling cast-iron skillet bursting with flames to roast your rival.',
    },
    {
        id: 'emote_ez',
        slot: 'emote',
        name: 'EZ Clap',
        rarity: 'EPIC',
        priceDisplay: '£1.49',
        priceCents: 199,
        emoteText: 'EZ CLAP',
        fxClass: 'emote-fx-cyber',
        artUrl: '/store-emotes-2.jpg?v=1',
        artPos: '0% 0%',
        animClass: 'emote-anim-clap',
        previewColor: '#38bdf8',
        desc: 'Electric cyan lightning clap when you dominate a round.',
    },
    {
        id: 'emote_touch_grass',
        slot: 'emote',
        name: 'Touch Grass',
        rarity: 'LEGENDARY',
        priceDisplay: '£2.49',
        priceCents: 299,
        emoteText: 'TOUCH GRASS',
        fxClass: 'emote-fx-emerald',
        artUrl: '/store-emotes-2.jpg?v=1',
        artPos: '100% 0%',
        animClass: 'emote-anim-bounce',
        previewColor: '#34d399',
        desc: 'Cowboy happily patting glowing emerald grass for sweaty opponents.',
    },
    {
        id: 'emote_no_cap',
        slot: 'emote',
        name: 'Tip The Hat',
        rarity: 'EPIC',
        priceDisplay: '£1.49',
        priceCents: 199,
        emoteText: 'NO CAP',
        fxClass: 'emote-fx-neon',
        artUrl: '/store-emotes-2.jpg?v=1',
        artPos: '0% 100%',
        animClass: 'emote-anim-bounce',
        previewColor: '#c084fc',
        desc: 'Stylish outlaw hat-tip with a glowing violet-gold aura.',
    },
    {
        id: 'emote_sheesh',
        slot: 'emote',
        name: 'Ice In My Veins',
        rarity: 'MYTHIC',
        priceDisplay: '£2.49',
        priceCents: 299,
        emoteText: 'SHEESH!',
        fxClass: 'emote-fx-cyber',
        artUrl: '/store-emotes-2.jpg?v=1',
        artPos: '100% 100%',
        animClass: 'emote-anim-shake',
        previewColor: '#67e8f9',
        desc: 'Frosty-blue ice-in-my-veins cowboy celebration after a clutch play.',
    },

    // GHOST HUNTER GO — PLAYABLE HERO SKINS & CAPES (Direct GBP Polar.sh)
    {
        id: 'ghg_cape_crimson',
        slot: 'ghgCosmetic',
        name: 'Crimson Hunter Cape (Ghost Hunter Go)',
        rarity: 'RARE',
        priceDisplay: '£1.49',
        priceCents: 199,
        previewColor: '#ef4444',
        desc: 'Flowing crimson battle cloak for your Hunter in Ghost Hunter Go.',
    },
    {
        id: 'ghg_cape_shadow',
        slot: 'ghgCosmetic',
        name: 'Shadow Black Cape (Ghost Hunter Go)',
        rarity: 'RARE',
        priceDisplay: '£1.49',
        priceCents: 199,
        previewColor: '#94a3b8',
        desc: 'Stealth midnight hunter cloak for your Hunter in Ghost Hunter Go.',
    },
    {
        id: 'ghg_cape_violet',
        slot: 'ghgCosmetic',
        name: 'Midnight Violet Cape (Ghost Hunter Go)',
        rarity: 'EPIC',
        priceDisplay: '£1.49',
        priceCents: 199,
        previewColor: '#a855f7',
        desc: 'Spectral purple flowing cloak for your Hunter in Ghost Hunter Go.',
    },
    {
        id: 'ghg_cape_frost',
        slot: 'ghgCosmetic',
        name: 'Frost Cyan Cape (Ghost Hunter Go)',
        rarity: 'EPIC',
        priceDisplay: '£1.49',
        priceCents: 199,
        previewColor: '#38bdf8',
        desc: 'Glacial blue flowing cloak for your Hunter in Ghost Hunter Go.',
    },
    {
        id: 'ghg_coat_shadow',
        slot: 'ghgCosmetic',
        name: 'Shadow Shinobi Hero (Ghost Hunter Go)',
        rarity: 'EPIC',
        priceDisplay: '£2.49',
        priceCents: 299,
        previewColor: '#ef4444',
        desc: 'Playable masked ninja hero with glowing red eyes & crimson scarf in Ghost Hunter Go.',
    },
    {
        id: 'ghg_coat_crimson',
        slot: 'ghgCosmetic',
        name: 'Vampire Lord Hero (Ghost Hunter Go)',
        rarity: 'EPIC',
        priceDisplay: '£2.49',
        priceCents: 299,
        previewColor: '#fbbf24',
        desc: 'Playable silver-haired gothic lord with royal collar & crimson eyes in Ghost Hunter Go.',
    },
    {
        id: 'ghg_coat_glacial',
        slot: 'ghgCosmetic',
        name: 'Cyber Exorcist Hero (Ghost Hunter Go)',
        rarity: 'LEGENDARY',
        priceDisplay: '£2.99',
        priceCents: 399,
        previewColor: '#38bdf8',
        desc: 'Playable neon-cyan cyber hunter with LED visor, reactor core & thruster fins.',
    },
    {
        id: 'ghg_coat_gold',
        slot: 'ghgCosmetic',
        name: 'Golden Sun Paladin Hero (Ghost Hunter Go)',
        rarity: 'LEGENDARY',
        priceDisplay: '£2.99',
        priceCents: 399,
        previewColor: '#fde047',
        desc: 'Playable winged golden greathelm knight with radiant floating halo.',
    },
    {
        id: 'ghg_coat_void',
        slot: 'ghgCosmetic',
        name: 'Void Demon King Hero (Ghost Hunter Go)',
        rarity: 'MYTHIC',
        priceDisplay: '£3.99',
        priceCents: 499,
        previewColor: '#c084fc',
        desc: 'Playable horned eldritch overlord with pulsing violet demon wings.',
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
    const item = getItemById(itemId);
    if (!item) return null;
    // Priority 1: per-item link POLAR_CHECKOUT_<ITEM_ID_UPPER> (e.g. POLAR_CHECKOUT_EMOTE_GRIDDY)
    // Priority 2: price-tier link POLAR_CHECKOUT_<PRICE_CENTS> (e.g. POLAR_CHECKOUT_199, POLAR_CHECKOUT_299, POLAR_CHECKOUT_399, POLAR_CHECKOUT_499)
    const perItemKey = `POLAR_CHECKOUT_${String(item.id).toUpperCase()}`;
    const tierKey = `POLAR_CHECKOUT_${item.priceCents}`;
    const base = (process.env[perItemKey] || process.env[tierKey] || '').trim();
    if (!base) return null;
    try {
        const u = new URL(base);
        if (user && user.id) u.searchParams.set('metadata[userId]', user.id);
        if (user && user.username) u.searchParams.set('metadata[username]', user.username);
        u.searchParams.set('metadata[itemId]', item.id);
        return u.toString();
    } catch {
        return base;
    }
}

let cachedPolarProducts = null;
let cachedPolarProductsAt = 0;

async function listPolarProducts(token) {
    const now = Date.now();
    if (cachedPolarProducts && now - cachedPolarProductsAt < 5 * 60 * 1000) {
        return cachedPolarProducts;
    }
    const baseApi = (process.env.POLAR_API_BASE || 'https://api.polar.sh').replace(/\/$/, '');
    const res = await fetch(`${baseApi}/v1/products?is_archived=false&limit=100`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data.items) ? data.items : [];
    cachedPolarProducts = list;
    cachedPolarProductsAt = now;
    return list;
}

async function createPolarCheckoutSession(itemId, user, originUrl) {
    const item = getItemById(itemId);
    if (!item) return { error: 'Unknown store item.' };

    const directUrl = getCheckoutUrlForItem(item.id, user);
    if (directUrl) return { url: directUrl };

    const token = (process.env.POLAR_ACCESS_TOKEN || '').trim();
    if (!token) {
        return { error: `Polar.sh checkout is not wired yet. Add POLAR_ACCESS_TOKEN or POLAR_CHECKOUT_${item.priceCents} in Render.` };
    }

    const baseApi = (process.env.POLAR_API_BASE || 'https://api.polar.sh').replace(/\/$/, '');
    // Optional direct Polar product ID override: POLAR_PRODUCT_<ITEM_ID> or POLAR_PRODUCT_<PRICE_CENTS>
    let productId = (process.env[`POLAR_PRODUCT_${item.id.toUpperCase()}`] || process.env[`POLAR_PRODUCT_${item.priceCents}`] || '').trim();

    if (!productId) {
        const products = await listPolarProducts(token);
        const byMeta = products.find(p => p.metadata && String(p.metadata.itemId || '').toLowerCase() === item.id);
        const byName = products.find(p => String(p.name || '').toLowerCase().includes(item.name.toLowerCase()));
        const byPrice = products.find(p => Array.isArray(p.prices) && p.prices.some(pr => pr.price_amount === item.priceCents && !pr.is_archived));
        const match = byMeta || byName || byPrice;
        if (match && match.id) productId = match.id;
    }

    if (!productId) {
        return { error: `No ${item.priceDisplay} product found in your Polar.sh organization. Create a ${item.priceDisplay} product in Polar.sh (or set POLAR_CHECKOUT_${item.priceCents}).` };
    }

    const successBase = (originUrl || 'https://minddrop-combat.onrender.com').replace(/\/$/, '');
    const res = await fetch(`${baseApi}/v1/checkouts/`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify({
            products: [productId],
            success_url: `${successBase}/?store_paid=${encodeURIComponent(item.id)}`,
            metadata: {
                userId: user.id,
                username: user.username,
                itemId: item.id,
            },
        }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.url) {
        return { error: out.detail || out.error || 'Polar.sh could not create checkout session.' };
    }
    return { url: out.url };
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
        .map(item => ({
            id: item.id,
            text: item.emoteText,
            fxClass: item.fxClass || '',
            color: item.previewColor || '#fde047',
            artUrl: item.artUrl || '',
            artPos: item.artPos || '0% 0%',
            animClass: item.animClass || '',
        }));
    return {
        nameStyle: nameItem ? nameItem.id : null,
        nameCssClass: nameItem ? nameItem.cssClass : null,
        title: titleItem ? titleItem.id : null,
        customTitle: titleItem ? titleItem.titleText : null,
        coinSkin: coinItem ? coinItem.id : null,
        coinColors: coinItem ? coinItem.coinColors : null,
        fortTheme: fortItem ? fortItem.id : null,
        fortColors: fortItem ? fortItem.fortColors : null,
        fortArtQuad: fortItem ? (fortItem.artQuad || null) : null,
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
    createPolarCheckoutSession,
    resolveStoreVisuals,
    verifyPolarWebhookSignature,
};
