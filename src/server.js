/**
 * MindDrop 1v1 Rarity Combat Server (Powered by BloxCloud)
 */

const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { WebSocketServer } = require('ws');
const engine = require('./gameEngine');
const passEngine = require('./passEngine');
const quickDrawEngine = require('./quickDrawEngine');
const bountyHuntEngine = require('./bountyHuntEngine');
const clashEngine = require('./clashEngine');
const rush100Engine = require('./rush100Engine');
const eloStore = require('./eloStore');
const authStore = require('./authStore');
const socialStore = require('./socialStore');
const storeCatalog = require('./storeCatalog');
const bloxCloud = require('./bloxCloudClient');

engine.setExtraPlayerCountFn(() => passEngine.getHumanCount() + quickDrawEngine.getStats().players + bountyHuntEngine.getStats().players + clashEngine.getStats().players + rush100Engine.getStats().players);

const app = express();
const port = process.env.PORT || 3005;

app.use(cors());
app.use(express.json({
    verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
    },
}));

// Allow X (Twitter) Player Card iframe embedding on /embed
app.get('/embed', (req, res) => {
    res.removeHeader('X-Frame-Options');
    res.setHeader(
        'Content-Security-Policy',
        "frame-ancestors 'self' https://x.com https://twitter.com https://mobile.twitter.com https://*.twitter.com https://*.x.com https://tweetdeck.twitter.com"
    );
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        game: 'MindDrop 1v1 Combat',
        poweredBy: 'BloxCloud',
        bloxCloudConnected: bloxCloud.isEnabled(),
        uptime: Math.floor(process.uptime()),
    });
});

app.get('/api/live-counts', (req, res) => {
    const games = {
        clash: clashEngine.getStats().players,
        rush100: rush100Engine.getStats().players,
        bounty: bountyHuntEngine.getStats().players,
        duel: engine.getHumanCount(),
        pass: passEngine.getHumanCount(),
        quickdraw: quickDrawEngine.getStats().players,
    };
    const totalPlaying = Object.values(games).reduce((s, n) => s + n, 0);
    res.json({ totalPlaying, games });
});

app.get('/api/clash/cards', (req, res) => {
    res.json({ cards: clashEngine.getCards() });
});

app.get('/api/rush100/powerups', (req, res) => {
    res.json({ powerups: rush100Engine.getPowerups() });
});

app.post('/api/auth/register', (req, res) => {
    const { username, password, guestPid } = req.body || {};
    const out = authStore.register(username, password);
    if (out.error) return res.status(400).json({ error: out.error });
    const profile = eloStore.migrateGuestToAccount(guestPid || '', out.user.id, out.user.username);
    res.json({ token: out.token, user: out.user, profile });
});

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body || {};
    const out = authStore.login(username, password);
    if (out.error) return res.status(401).json({ error: out.error });
    const profile = eloStore.getProfile(out.user.id, out.user.username, true);
    res.json({ token: out.token, user: out.user, profile });
});

app.get('/api/auth/me', (req, res) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = authStore.verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    const profile = eloStore.getProfile(user.id, user.username, true);
    res.json({ user, profile });
});

app.get('/api/profile/:pid', (req, res) => {
    const profile = eloStore.getProfile(req.params.pid, req.query.name || '', false);
    res.json(profile);
});

app.get('/api/leaderboard', (req, res) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = authStore.verifyToken(token);
    const myKey = user ? user.id : String(req.query.key || '');
    res.json(eloStore.getLeaderboard(100, myKey));
});

function requireAccount(req, res, next) {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = authStore.verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
    req.account = user;
    next();
}

app.get('/api/friends', requireAccount, (req, res) => {
    res.json(socialStore.getSocialState(req.account.id));
});

app.post('/api/friends/request', requireAccount, (req, res) => {
    const out = socialStore.sendRequest(req.account, req.body && req.body.username);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.post('/api/friends/respond', requireAccount, (req, res) => {
    const { fromId, accept } = req.body || {};
    const out = socialStore.respondRequest(req.account, fromId, Boolean(accept));
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.delete('/api/friends/:friendId', requireAccount, (req, res) => {
    res.json(socialStore.removeFriend(req.account.id, req.params.friendId));
});

app.post('/api/friends/invite', requireAccount, (req, res) => {
    const { toUserId, game, roomCode } = req.body || {};
    const out = socialStore.sendInvite(req.account, toUserId, game, roomCode);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

// Direct-Purchase Cosmetics Store (Powered by Polar.sh)
const processedPolarWebhookIds = new Set();

app.get('/api/store', (req, res) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = authStore.verifyToken(token);
    const profile = user ? eloStore.getProfile(user.id, user.username, true) : null;
    const polarApiReady = Boolean((process.env.POLAR_ACCESS_TOKEN || '').trim());
    const items = storeCatalog.STORE_ITEMS.map(item => ({
        ...item,
        checkoutUrl: user ? storeCatalog.getCheckoutUrlForItem(item.id, user) : null,
    }));
    res.json({
        items,
        isAccount: Boolean(user),
        polarApiReady,
        ownedStoreItems: profile ? (profile.ownedStoreItems || []) : [],
        equippedStore: profile ? (profile.equippedStore || {}) : {},
        storeVisuals: profile ? profile.storeVisuals : storeCatalog.resolveStoreVisuals({}, []),
    });
});

app.post('/api/store/checkout', requireAccount, async (req, res) => {
    const { itemId } = req.body || {};
    const origin = process.env.RENDER_EXTERNAL_URL || `${req.protocol}://${req.get('host')}`;
    const out = await storeCatalog.createPolarCheckoutSession(itemId, req.account, origin);
    if (out.error) return res.status(503).json({ error: out.error });
    res.json({ url: out.url });
});

app.post('/api/store/equip', requireAccount, (req, res) => {
    const { slot, itemId } = req.body || {};
    const out = eloStore.equipStoreItem(req.account.id, slot, itemId || null);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.post('/api/store/polar/webhook', (req, res) => {
    const secret = (process.env.POLAR_WEBHOOK_SECRET || '').trim();
    if (!secret) {
        return res.status(503).json({ error: 'POLAR_WEBHOOK_SECRET is not configured on this server.' });
    }
    const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
    if (!storeCatalog.verifyPolarWebhookSignature(rawBody, req.headers, secret)) {
        return res.status(401).json({ error: 'Invalid Polar.sh webhook signature.' });
    }

    const webhookId = String(req.headers['webhook-id'] || '').trim();
    if (webhookId && processedPolarWebhookIds.has(webhookId)) {
        return res.json({ ok: true, duplicate: true });
    }

    const event = req.body || {};
    const type = String(event.type || '');
    const data = event.data || {};
    const isPaidOrder = type === 'order.paid' || (type === 'order.created' && data.status === 'paid');

    if (webhookId) {
        processedPolarWebhookIds.add(webhookId);
        if (processedPolarWebhookIds.size > 1000) {
            const first = processedPolarWebhookIds.values().next().value;
            processedPolarWebhookIds.delete(first);
        }
    }

    if (!isPaidOrder) {
        return res.json({ ok: true, ignored: type });
    }

    const meta = (data.metadata && typeof data.metadata === 'object') ? data.metadata : {};
    let userId = String(meta.userId || '').trim();
    if (!userId && meta.username) {
        const found = authStore.findByUsername(meta.username);
        if (found) userId = found.id;
    }

    let itemId = String(meta.itemId || '').trim();
    if (!itemId && data.product && data.product.name) {
        const matched = storeCatalog.findItemByName(data.product.name);
        if (matched) itemId = matched.id;
    }

    if (!userId || !itemId) {
        console.warn('[MindDrop Store] Polar webhook paid order missing userId or itemId:', { userId, itemId, productName: data.product && data.product.name });
        return res.status(200).json({ ok: false, reason: 'missing_metadata' });
    }

    const out = eloStore.unlockStoreItem(userId, itemId);
    if (out.error) {
        console.warn('[MindDrop Store] Failed to unlock store item:', out.error, { userId, itemId });
        return res.status(200).json({ ok: false, reason: out.error });
    }

    console.log(`[MindDrop Store] Unlocked ${itemId} for account ${userId} via verified Polar.sh webhook.`);
    return res.json({ ok: true, unlocked: itemId, userId });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Keep-alive ping so cloud reverse proxies (Render) never drop waiting 1v1 sockets
const pingInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
        if (ws.isAlive === false) return ws.terminate();
        ws.isAlive = false;
        try { ws.ping(); } catch {}
    });
}, 25000);
wss.on('close', () => clearInterval(pingInterval));

wss.on('connection', (ws, req) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    try {
        const url = new URL(req.url, 'http://localhost');
        const token = url.searchParams.get('token') || '';
        const authedUser = authStore.verifyToken(token);

        const seenRaw = url.searchParams.get('seen') || '';
        const seenIds = seenRaw ? seenRaw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 60) : [];

        if (url.pathname === '/ws/social') {
            if (!authedUser) { ws.close(); return; }
            socialStore.registerSocket(authedUser, ws);
            return;
        }

        const payload = {
            mode: url.searchParams.get('mode') || 'quick',
            code: url.searchParams.get('code') || '',
            name: authedUser ? authedUser.username : (url.searchParams.get('name') || ''),
            profileId: authedUser ? authedUser.id : (url.searchParams.get('pid') || ''),
            isAccount: Boolean(authedUser),
            seenIds,
            ws,
        };

        if (url.pathname === '/ws/pass') {
            passEngine.joinOrCreateRoom(payload);
        } else if (url.pathname === '/ws/quickdraw') {
            quickDrawEngine.joinQuickDraw(ws, {
                mode: payload.mode,
                roomCode: payload.code,
                name: payload.name,
                profileId: payload.profileId,
                authUser: authedUser,
                seenIds,
            });
        } else if (url.pathname === '/ws/bounty') {
            bountyHuntEngine.joinBountyHunt(ws, {
                mode: payload.mode,
                roomCode: payload.code,
                name: payload.name,
                profileId: payload.profileId,
                authUser: authedUser,
            });
        } else if (url.pathname === '/ws/clash') {
            const deckRaw = url.searchParams.get('deck') || '';
            const deck = deckRaw ? deckRaw.split(',').map(s => s.trim()).filter(Boolean) : null;
            clashEngine.joinClash(ws, {
                mode: payload.mode,
                roomCode: payload.code,
                name: payload.name,
                profileId: payload.profileId,
                authUser: authedUser,
                deck,
            });
        } else if (url.pathname === '/ws/rush100') {
            const loadRaw = url.searchParams.get('loadout') || '';
            const loadout = loadRaw ? loadRaw.split(',').map(s => s.trim()).filter(Boolean) : null;
            rush100Engine.joinRush100(ws, {
                mode: payload.mode,
                roomCode: payload.code,
                name: payload.name,
                profileId: payload.profileId,
                authUser: authedUser,
                loadout,
            });
        } else {
            engine.joinOrCreateDuel(payload);
        }
    } catch {
        ws.close();
    }
});

Promise.all([authStore.initCloud(), eloStore.initCloud(), socialStore.initCloud()])
    .catch(() => {})
    .finally(() => {
        server.listen(port, '0.0.0.0', () => {
            const mode = bloxCloud.isEnabled() ? 'BloxCloud Cloud DataStore + Telemetry' : 'Local Mode (set BLOXCLOUD_API_KEY to connect)';
            console.log(`[MindDrop] 1v1 Rarity Combat Arena running on http://0.0.0.0:${port} (${mode})`);

            // Built-in 24/7 keep-alive pulse on Render so MindDrop never spins down after 15m idle
            if (process.env.RENDER) {
                const selfUrl = process.env.RENDER_EXTERNAL_URL
                    ? `${process.env.RENDER_EXTERNAL_URL}/api/health`
                    : 'https://minddrop-combat.onrender.com/api/health';
                setInterval(() => {
                    fetch(selfUrl).catch(() => {});
                }, 5 * 60 * 1000).unref();
            }
        });
    });
