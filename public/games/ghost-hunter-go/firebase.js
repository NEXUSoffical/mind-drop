// firebase.js — Drop-In BloxCloud Adapter for Ghost Hunter Go
// Replaces Google Firebase Auth + Firestore with BloxCloud Cloud DataStore (/api/auth/* & /api/db/*)
// Zero external Firebase dependencies; 100% compatible with account.js, dex.js, gyms.js, leaderboard.js, matchmaking.js, battlePvP.js, and trade.js.

(function (global) {
    'use strict';

    let currentUser = null;
    try {
        const saved = JSON.parse(localStorage.getItem('ghg_bc_user') || 'null');
        if (saved && saved.uid) currentUser = saved;
    } catch {}

    function saveSessionUser(u) {
        currentUser = u;
        try {
            if (u) localStorage.setItem('ghg_bc_user', JSON.stringify(u));
            else localStorage.removeItem('ghg_bc_user');
        } catch {}
    }

    async function apiJson(method, url, body) {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
    }

    function makeDocSnap(id, data, exists) {
        return {
            id,
            exists: Boolean(exists && data !== null && data !== undefined),
            data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
            ref: null,
        };
    }

    function makeDocRef(colName, docId) {
        const safeId = encodeURIComponent(String(docId || ''));
        const url = `/api/ghg/db/${encodeURIComponent(colName)}/${safeId}`;
        const ref = {
            id: String(docId || ''),
            collectionName: colName,
            async get() {
                const res = await apiJson('GET', url);
                const snap = makeDocSnap(ref.id, res.data, res.exists);
                snap.ref = ref;
                return snap;
            },
            async set(data, opts) {
                await apiJson('PUT', url, { data: data || {}, merge: Boolean(opts && opts.merge) });
            },
            async update(data) {
                await apiJson('PUT', url, { data: data || {}, merge: true });
            },
            async delete() {
                await apiJson('DELETE', url);
            },
            onSnapshot(cb, errCb) {
                let active = true;
                let lastSig = null;
                const poll = async () => {
                    if (!active) return;
                    try {
                        const snap = await ref.get();
                        const sig = JSON.stringify({ e: snap.exists, d: snap.data() });
                        if (sig !== lastSig) {
                            lastSig = sig;
                            cb(snap);
                        }
                    } catch (e) {
                        if (errCb) errCb(e);
                    }
                };
                poll();
                const timer = setInterval(poll, 1400);
                return () => { active = false; clearInterval(timer); };
            },
        };
        return ref;
    }

    function makeQuery(colName, filters, orderCfg, limitNum) {
        const url = `/api/ghg/db/${encodeURIComponent(colName)}`;
        const query = {
            doc(docId) {
                return makeDocRef(colName, docId);
            },
            where(field, op, val) {
                return makeQuery(colName, filters.concat([{ field, op, val }]), orderCfg, limitNum);
            },
            orderBy(field, dir = 'asc') {
                return makeQuery(colName, filters, { field, dir: String(dir).toLowerCase() }, limitNum);
            },
            limit(n) {
                return makeQuery(colName, filters, orderCfg, Number(n) || null);
            },
            async add(data) {
                const res = await apiJson('POST', url, { data: data || {} });
                return makeDocRef(colName, res.id);
            },
            async get() {
                const res = await apiJson('GET', url);
                let items = Array.isArray(res.docs) ? res.docs : [];
                for (const f of filters) {
                    items = items.filter(it => {
                        const v = it.data ? it.data[f.field] : undefined;
                        if (f.op === '==') return v === f.val;
                        if (f.op === '!=') return v !== f.val;
                        if (f.op === '>') return v > f.val;
                        if (f.op === '>=') return v >= f.val;
                        if (f.op === '<') return v < f.val;
                        if (f.op === '<=') return v <= f.val;
                        if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(v);
                        return true;
                    });
                }
                if (orderCfg) {
                    const mult = orderCfg.dir === 'desc' ? -1 : 1;
                    items.sort((a, b) => {
                        const av = a.data ? a.data[orderCfg.field] : 0;
                        const bv = b.data ? b.data[orderCfg.field] : 0;
                        if (av === bv) return 0;
                        return (av > bv ? 1 : -1) * mult;
                    });
                }
                if (limitNum && limitNum > 0) items = items.slice(0, limitNum);

                const docs = items.map(it => {
                    const ref = makeDocRef(colName, it.id);
                    const snap = makeDocSnap(it.id, it.data, true);
                    snap.ref = ref;
                    return snap;
                });
                return {
                    docs,
                    size: docs.length,
                    empty: docs.length === 0,
                    forEach(fn) { docs.forEach(fn); },
                };
            },
            onSnapshot(cb, errCb) {
                let active = true;
                let lastSig = null;
                const poll = async () => {
                    if (!active) return;
                    try {
                        const snap = await query.get();
                        const sig = JSON.stringify(snap.docs.map(d => [d.id, d.data()]));
                        if (sig !== lastSig) {
                            lastSig = sig;
                            cb(snap);
                        }
                    } catch (e) {
                        if (errCb) errCb(e);
                    }
                };
                poll();
                const timer = setInterval(poll, 1600);
                return () => { active = false; clearInterval(timer); };
            },
        };
        return query;
    }

    const dbInstance = {
        collection(colName) {
            return makeQuery(colName, [], null, null);
        },
        batch() {
            const ops = [];
            return {
                set(ref, data, opts) { ops.push(() => ref.set(data, opts)); },
                update(ref, data) { ops.push(() => ref.update(data)); },
                delete(ref) { ops.push(() => ref.delete()); },
                async commit() {
                    for (const fn of ops) await fn();
                },
            };
        },
    };

    const authInstance = {
        get currentUser() { return currentUser; },
        async createUserWithEmailAndPassword(email, password) {
            const res = await apiJson('POST', '/api/auth/register', { email, password });
            saveSessionUser(res.user);
            return { user: res.user };
        },
        async signInWithEmailAndPassword(email, password) {
            const res = await apiJson('POST', '/api/auth/login', { email, password });
            saveSessionUser(res.user);
            return { user: res.user };
        },
        async signInWithPopup() {
            throw new Error('Use your Hunter Username & Password to sign in with BloxCloud.');
        },
        async signOut() {
            saveSessionUser(null);
        },
        onAuthStateChanged(cb) {
            setTimeout(() => cb(currentUser), 0);
            return () => {};
        },
    };

    function firestoreFn() { return dbInstance; }
    firestoreFn.FieldValue = {
        serverTimestamp: () => ({ __bcOp: 'serverTimestamp' }),
        increment: (amount) => ({ __bcOp: 'increment', amount }),
        arrayUnion: (...values) => ({ __bcOp: 'arrayUnion', values }),
    };

    function authFn() { return authInstance; }
    authFn.GoogleAuthProvider = function GoogleAuthProvider() {};

    // Expose drop-in globals for all existing game scripts
    global.firebase = {
        apps: [{ name: 'bloxcloud' }],
        initializeApp: () => ({ name: 'bloxcloud' }),
        auth: authFn,
        firestore: firestoreFn,
    };
    global.auth = authInstance;
    global.db = dbInstance;

    // Preserved UI helper functions expected by index.html
    let isSignUpMode = false;
    global.toggleAuthMode = function () {
        isSignUpMode = !isSignUpMode;
        const titleEl = document.querySelector('#loginModal h2');
        const toggleText = document.getElementById('loginToggleText');
        const starterSec = document.getElementById('starterSection');
        if (isSignUpMode) {
            if (titleEl) titleEl.innerText = 'CREATE HUNTER ACCOUNT';
            if (toggleText) toggleText.innerText = 'Already have an account? Click here to Log In';
            if (starterSec) starterSec.style.display = 'block';
            if (typeof renderStarterSelection === 'function') renderStarterSelection();
        } else {
            if (titleEl) titleEl.innerText = 'HUNTER VAULT LOGIN';
            if (toggleText) toggleText.innerText = 'New player? Click here to Sign Up';
            if (starterSec) starterSec.style.display = 'none';
        }
    };

    global.signInWithGoogle = function () {
        alert('Ghost Hunter Go is now powered by BloxCloud! Sign in or create an account with your Hunter Username & Password above.');
    };

    console.log('[GhostHunterGo] BloxCloud Cloud DataStore adapter initialized.');
})(window);
