/**
 * MindDrop 1v1 Rarity Combat Server (Powered by BloxCloud)
 */

const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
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
const creatorStore = require('./creatorStore');
const bloxCloud = require('./bloxCloudClient');

const creatorUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 2 },
});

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
app.use('/community-games', (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    next();
}, express.static(path.join(__dirname, '../data/community_bundles')));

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

// =========================================================
// GHOST HUNTER GO — BLOXCLOUD CLOUD DATASTORE API
// =========================================================
const GHG_ALLOWED_COLS = new Set(['accounts', 'gyms', 'active_matches', 'tradeFeed']);
const ghgMemStore = new Map();

function ghgMemCol(col) {
    if (!ghgMemStore.has(col)) ghgMemStore.set(col, new Map());
    return ghgMemStore.get(col);
}

app.get('/api/ghg/db/:col/:id', async (req, res) => {
    const col = String(req.params.col || '');
    const id = String(req.params.id || '').slice(0, 120);
    if (!GHG_ALLOWED_COLS.has(col) || !id) return res.status(400).json({ error: 'Invalid collection/id' });
    const storeName = `ghg_${col}`;
    let data = await bloxCloud.getJson(storeName, id);
    if (!data) data = ghgMemCol(col).get(id) || null;
    if (!data) return res.json({ exists: false, data: null });
    ghgMemCol(col).set(id, data);
    res.json({ exists: true, data });
});

app.put('/api/ghg/db/:col/:id', async (req, res) => {
    const col = String(req.params.col || '');
    const id = String(req.params.id || '').slice(0, 120);
    if (!GHG_ALLOWED_COLS.has(col) || !id) return res.status(400).json({ error: 'Invalid collection/id' });
    const body = req.body || {};
    const merge = Boolean(body.merge);
    const incoming = (body.data && typeof body.data === 'object') ? body.data : {};
    const storeName = `ghg_${col}`;
    let existing = merge ? ((await bloxCloud.getJson(storeName, id)) || ghgMemCol(col).get(id) || {}) : {};
    const next = { ...existing, ...incoming, _id: id, updatedAt: Date.now() };
    ghgMemCol(col).set(id, next);
    await bloxCloud.setJson(storeName, id, next);
    res.json({ ok: true, id, data: next });
});

app.get('/api/ghg/db/:col', async (req, res) => {
    const col = String(req.params.col || '');
    if (!GHG_ALLOWED_COLS.has(col)) return res.status(400).json({ error: 'Invalid collection' });
    const docs = Array.from(ghgMemCol(col).entries()).map(([id, data]) => ({ id, data }));
    res.json({ docs });
});

app.post('/api/ghg/db/:col', async (req, res) => {
    const col = String(req.params.col || '');
    if (!GHG_ALLOWED_COLS.has(col)) return res.status(400).json({ error: 'Invalid collection' });
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const incoming = (req.body && typeof req.body === 'object') ? req.body : {};
    const next = { ...incoming, _id: id, createdAt: Date.now() };
    ghgMemCol(col).set(id, next);
    await bloxCloud.setJson(`ghg_${col}`, id, next);
    res.json({ ok: true, id, data: next });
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

// MindDrop Creator Portal — Top-Level HTML5 / WebGL Game Publishing + SDK API
app.get('/api/creator/games', (req, res) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = authStore.verifyToken(token);
    res.json(creatorStore.listGames(user));
});

app.post('/api/creator/games', requireAccount, (req, res) => {
    creatorUpload.fields([{ name: 'bundle', maxCount: 1 }, { name: 'cover', maxCount: 1 }])(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || 'Upload failed (max 25 MB .zip).' });
        }
        const files = req.files || {};
        const zipFile = files.bundle && files.bundle[0] ? files.bundle[0] : null;
        const coverFile = files.cover && files.cover[0] ? files.cover[0] : null;
        const out = creatorStore.submitGame({
            user: req.account,
            title: req.body && req.body.title,
            description: req.body && req.body.description,
            category: req.body && req.body.category,
            engine: req.body && req.body.engine,
            externalUrl: req.body && req.body.externalUrl,
            zipBuffer: zipFile ? zipFile.buffer : null,
            coverBuffer: coverFile ? coverFile.buffer : null,
            coverExt: coverFile ? path.extname(coverFile.originalname || '.jpg') : '.jpg',
        });
        if (out.error) return res.status(400).json({ error: out.error });
        res.json(out);
    });
});

app.post('/api/creator/games/:id/review', requireAccount, (req, res) => {
    const decision = String((req.body && req.body.decision) || '').trim().toLowerCase();
    const out = creatorStore.reviewGame(req.account, req.params.id, decision);
    if (out.error) return res.status(403).json({ error: out.error });
    res.json(out);
});

app.post('/api/creator/games/:id/play', (req, res) => {
    const plays = creatorStore.recordPlay(req.params.id);
    res.json({ ok: plays !== null, plays: plays || 0 });
});

app.post('/api/creator/games/:id/like', requireAccount, (req, res) => {
    const out = creatorStore.toggleLike(req.account, req.params.id);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.post('/api/creator/games/:id/score', requireAccount, (req, res) => {
    const out = creatorStore.submitScore(req.account, req.params.id, req.body && req.body.score);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.get('/api/creator/games/:id/leaderboard', (req, res) => {
    res.json({ leaderboard: creatorStore.getLeaderboard(req.params.id) });
});

app.post('/api/creator/games/:id/save', requireAccount, (req, res) => {
    const out = creatorStore.savePlayerData(req.account, req.params.id, req.body && req.body.key, req.body && req.body.value);
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
});

app.get('/api/creator/games/:id/save/:key', requireAccount, (req, res) => {
    res.json(creatorStore.loadPlayerData(req.account, req.params.id, req.params.key));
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

Promise.all([authStore.initCloud(), eloStore.initCloud(), socialStore.initCloud(), creatorStore.initCloud()])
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
