/**
 * MindDrop Creator Portal Store (Powered by BloxCloud)
 * Supports top-level HTML5 / WebGL (Three.js, Godot 4, Unity WebGL, Phaser, Vite) .zip bundle uploads
 * + Admin Quality Review Queue so only polished games go live on the main MindDrop catalog.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const bloxCloud = require('./bloxCloudClient');

const DATA_DIR = path.join(__dirname, '../data');
const CATALOG_FILE = path.join(DATA_DIR, 'community_games.json');
const BUNDLES_DIR = path.join(DATA_DIR, 'community_bundles');

const ALLOWED_EXTS = new Set([
    '.html', '.htm', '.js', '.mjs', '.cjs', '.css', '.json', '.txt', '.xml', '.csv',
    '.wasm', '.pck', '.data', '.br', '.gz',
    '.glb', '.gltf', '.bin', '.obj', '.mtl', '.fbx',
    '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.avif',
    '.mp3', '.ogg', '.wav', '.m4a', '.webm', '.mp4',
    '.woff', '.woff2', '.ttf', '.otf',
]);

const ALLOWED_CATEGORIES = new Set(['strategy', 'party', 'trivia', '3d', 'action', 'arcade']);
const ALLOWED_ENGINES = new Set(['Three.js / WebGL', 'Godot 4 HTML5', 'Unity WebGL', 'Phaser / PixiJS', 'HTML5 / Canvas', 'Other Web Engine']);

const MAX_FILES = 400;
const MAX_UNCOMPRESSED_BYTES = 60 * 1024 * 1024; // 60 MB

function isAdminUser(user) {
    if (!user || !user.username) return false;
    const uname = String(user.username).trim().toLowerCase();
    const extra = String(process.env.MINDDROP_ADMIN_USERS || '')
        .split(',')
        .map(s => s.trim().toLowerCase())
        .filter(Boolean);
    return uname === 'kierannb' || extra.includes(uname);
}

class CreatorStore {
    constructor() {
        this.games = {}; // gameId -> game record
        this._load();
    }

    _load() {
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            if (!fs.existsSync(BUNDLES_DIR)) fs.mkdirSync(BUNDLES_DIR, { recursive: true });
            if (fs.existsSync(CATALOG_FILE)) {
                const parsed = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
                if (parsed && typeof parsed === 'object') this.games = parsed;
            }
        } catch {
            this.games = {};
        }
    }

    async initCloud() {
        if (!bloxCloud.isEnabled()) return;
        const remote = await bloxCloud.getJson('minddrop', 'community_games');
        if (remote && typeof remote === 'object') {
            this.games = { ...this.games, ...remote };
            console.log(`[MindDrop Creator] Hydrated ${Object.keys(remote).length} community games from BloxCloud.`);
        }
    }

    _save() {
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(CATALOG_FILE, JSON.stringify(this.games, null, 2), 'utf8');
        } catch {}
        if (bloxCloud.isEnabled()) {
            bloxCloud.setJson('minddrop', 'community_games', this.games);
        }
    }

    getBundleDir(gameId) {
        const clean = String(gameId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        return path.join(BUNDLES_DIR, clean);
    }

    _extractZipSafely(zipBuffer, gameId) {
        const zip = new AdmZip(zipBuffer);
        const entries = zip.getEntries();
        if (!entries || entries.length === 0) {
            return { error: 'ZIP file is empty.' };
        }
        if (entries.length > MAX_FILES) {
            return { error: `ZIP contains too many files (max ${MAX_FILES}).` };
        }

        const destRoot = this.getBundleDir(gameId);
        if (fs.existsSync(destRoot)) fs.rmSync(destRoot, { recursive: true, force: true });
        fs.mkdirSync(destRoot, { recursive: true });

        let totalBytes = 0;
        const extractedFiles = [];

        for (const entry of entries) {
            if (entry.isDirectory) continue;
            const rawName = String(entry.entryName || '').replace(/\\/g, '/');
            if (!rawName || rawName.startsWith('/') || rawName.includes('..') || rawName.startsWith('__MACOSX/')) {
                continue;
            }
            const ext = path.extname(rawName).toLowerCase();
            if (!ALLOWED_EXTS.has(ext)) continue;

            const buf = entry.getData();
            totalBytes += buf.length;
            if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
                fs.rmSync(destRoot, { recursive: true, force: true });
                return { error: 'Uncompressed game bundle exceeds 60 MB limit.' };
            }

            const targetPath = path.resolve(destRoot, rawName);
            if (!targetPath.startsWith(path.resolve(destRoot) + path.sep)) {
                fs.rmSync(destRoot, { recursive: true, force: true });
                return { error: 'Invalid file path detected in ZIP.' };
            }

            fs.mkdirSync(path.dirname(targetPath), { recursive: true });
            fs.writeFileSync(targetPath, buf);
            extractedFiles.push(rawName);
        }

        // Locate index.html (root first, else 1 level deep e.g. dist/index.html)
        let entryRel = extractedFiles.find(f => f.toLowerCase() === 'index.html');
        if (!entryRel) {
            entryRel = extractedFiles.find(f => f.toLowerCase().endsWith('/index.html') && f.split('/').length === 2);
        }
        if (!entryRel) {
            entryRel = extractedFiles.find(f => f.toLowerCase().endsWith('.html'));
        }
        if (!entryRel) {
            fs.rmSync(destRoot, { recursive: true, force: true });
            return { error: 'ZIP bundle must include an index.html entry file.' };
        }

        return { ok: true, entryRel, fileCount: extractedFiles.length, totalBytes };
    }

    submitGame({ user, title, description, category, engine, externalUrl, zipBuffer, coverBuffer, coverExt }) {
        if (!user || !user.id) return { error: 'Sign in to publish a game.' };
        const cleanTitle = String(title || '').trim().slice(0, 48);
        const cleanDesc = String(description || '').trim().slice(0, 260);
        if (cleanTitle.length < 3) return { error: 'Game title must be at least 3 characters.' };
        if (cleanDesc.length < 10) return { error: 'Please add a short game description (at least 10 characters).' };

        const cleanCat = ALLOWED_CATEGORIES.has(category) ? category : 'action';
        const cleanEngine = ALLOWED_ENGINES.has(engine) ? engine : 'Three.js / WebGL';
        const cleanExtUrl = String(externalUrl || '').trim();

        if (!zipBuffer && !cleanExtUrl) {
            return { error: 'Upload an HTML5/WebGL .zip bundle OR provide an HTTPS game URL.' };
        }
        if (cleanExtUrl) {
            try {
                const u = new URL(cleanExtUrl);
                if (u.protocol !== 'https:') return { error: 'External game URL must start with https://' };
            } catch {
                return { error: 'Invalid external game URL.' };
            }
        }

        const gameId = 'cg_' + crypto.randomBytes(5).toString('hex');
        let playUrl = cleanExtUrl;
        let hostingType = 'external';

        if (zipBuffer) {
            const ex = this._extractZipSafely(zipBuffer, gameId);
            if (ex.error) return { error: ex.error };
            playUrl = `/community-games/${gameId}/${ex.entryRel}`;
            hostingType = 'zip';
        }

        let coverUrl = '/canyon-wars-poster.jpg?v=1';
        if (coverBuffer && coverBuffer.length > 0 && coverBuffer.length <= 4 * 1024 * 1024) {
            const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(String(coverExt || '').toLowerCase()) ? coverExt.toLowerCase() : '.jpg';
            const bundleDir = this.getBundleDir(gameId);
            fs.mkdirSync(bundleDir, { recursive: true });
            const coverName = `__cover${safeExt}`;
            fs.writeFileSync(path.join(bundleDir, coverName), coverBuffer);
            coverUrl = `/community-games/${gameId}/${coverName}`;
        }

        const autoApprove = isAdminUser(user);
        const rec = {
            id: gameId,
            title: cleanTitle,
            description: cleanDesc,
            category: cleanCat,
            engine: cleanEngine,
            hostingType,
            playUrl,
            coverUrl,
            creatorId: user.id,
            creatorName: user.username,
            status: autoApprove ? 'approved' : 'pending',
            plays: 0,
            likes: 0,
            likedBy: [],
            scores: {}, // userId -> { username, score, updatedAt }
            saves: {},  // userId -> { [key]: value }
            createdAt: Date.now(),
        };

        this.games[gameId] = rec;
        this._save();
        return { ok: true, game: this._publicSummary(rec, user) };
    }

    _publicSummary(g, viewer) {
        const viewerId = viewer && viewer.id ? viewer.id : '';
        return {
            id: g.id,
            title: g.title,
            description: g.description,
            category: g.category,
            engine: g.engine,
            hostingType: g.hostingType,
            playUrl: g.playUrl,
            coverUrl: g.coverUrl,
            creatorId: g.creatorId,
            creatorName: g.creatorName,
            status: g.status,
            plays: g.plays || 0,
            likes: g.likes || 0,
            likedByMe: Boolean(viewerId && Array.isArray(g.likedBy) && g.likedBy.includes(viewerId)),
            createdAt: g.createdAt,
        };
    }

    listGames(viewer) {
        const admin = isAdminUser(viewer);
        const viewerId = viewer && viewer.id ? viewer.id : '';
        const all = Object.values(this.games).sort((a, b) => (b.plays || 0) - (a.plays || 0) || (b.createdAt || 0) - (a.createdAt || 0));
        return {
            isAdmin: admin,
            approved: all.filter(g => g.status === 'approved').map(g => this._publicSummary(g, viewer)),
            pending: admin ? all.filter(g => g.status === 'pending').map(g => this._publicSummary(g, viewer)) : [],
            mySubmissions: viewerId ? all.filter(g => g.creatorId === viewerId).map(g => this._publicSummary(g, viewer)) : [],
        };
    }

    reviewGame(adminUser, gameId, decision) {
        if (!isAdminUser(adminUser)) return { error: 'Admin access required.' };
        const g = this.games[gameId];
        if (!g) return { error: 'Game not found.' };
        if (decision === 'delete') {
            delete this.games[gameId];
            try { fs.rmSync(this.getBundleDir(gameId), { recursive: true, force: true }); } catch {}
            this._save();
            return { ok: true, deleted: gameId };
        }
        g.status = decision === 'approve' ? 'approved' : 'rejected';
        this._save();
        return { ok: true, game: this._publicSummary(g, adminUser) };
    }

    recordPlay(gameId) {
        const g = this.games[gameId];
        if (!g) return null;
        g.plays = (g.plays || 0) + 1;
        this._save();
        return g.plays;
    }

    toggleLike(user, gameId) {
        if (!user || !user.id) return { error: 'Sign in to like games.' };
        const g = this.games[gameId];
        if (!g) return { error: 'Game not found.' };
        if (!Array.isArray(g.likedBy)) g.likedBy = [];
        const idx = g.likedBy.indexOf(user.id);
        if (idx === -1) g.likedBy.push(user.id);
        else g.likedBy.splice(idx, 1);
        g.likes = g.likedBy.length;
        this._save();
        return { ok: true, likes: g.likes, likedByMe: idx === -1 };
    }

    submitScore(user, gameId, rawScore) {
        if (!user || !user.id) return { error: 'Sign in to save high scores.' };
        const g = this.games[gameId];
        if (!g) return { error: 'Game not found.' };
        const score = Math.round(Number(rawScore));
        if (!Number.isFinite(score)) return { error: 'Invalid score.' };
        if (!g.scores || typeof g.scores !== 'object') g.scores = {};
        const prev = g.scores[user.id];
        if (!prev || score > prev.score) {
            g.scores[user.id] = { username: user.username, score, updatedAt: Date.now() };
            this._save();
        }
        return { ok: true, leaderboard: this.getLeaderboard(gameId) };
    }

    getLeaderboard(gameId) {
        const g = this.games[gameId];
        if (!g || !g.scores) return [];
        return Object.values(g.scores)
            .sort((a, b) => b.score - a.score)
            .slice(0, 20);
    }

    savePlayerData(user, gameId, key, value) {
        if (!user || !user.id) return { error: 'Sign in to use cloud saves.' };
        const g = this.games[gameId];
        if (!g) return { error: 'Game not found.' };
        const cleanKey = String(key || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        if (!cleanKey) return { error: 'Invalid key.' };
        const serialized = JSON.stringify(value);
        if (serialized && serialized.length > 8192) return { error: 'Save data too large (max 8 KB per key).' };
        if (!g.saves || typeof g.saves !== 'object') g.saves = {};
        if (!g.saves[user.id]) g.saves[user.id] = {};
        g.saves[user.id][cleanKey] = value;
        this._save();
        return { ok: true };
    }

    loadPlayerData(user, gameId, key) {
        if (!user || !user.id) return { value: null };
        const g = this.games[gameId];
        const cleanKey = String(key || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
        const val = g && g.saves && g.saves[user.id] ? g.saves[user.id][cleanKey] : null;
        return { value: val === undefined ? null : val };
    }
}

module.exports = new CreatorStore();
module.exports.isAdminUser = isAdminUser;
