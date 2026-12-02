/**
 * MindDrop + BloxCloud Official Web Game SDK (v1.0)
 * Drop into any Three.js, Godot 4, Unity WebGL, Phaser, or HTML5 game:
 *   <script src="https://minddrop-combat.onrender.com/sdk/minddrop-sdk.js"></script>
 */
(function (global) {
    'use strict';

    let reqSeq = 1;
    const pending = new Map();
    let cachedInit = null;

    function callParent(action, payload) {
        return new Promise((resolve, reject) => {
            if (!global.parent || global.parent === global) {
                // Standalone local dev fallback
                if (action === 'INIT') {
                    return resolve({
                        player: { id: 'local_dev', username: 'DevTester', level: 1, elo: 0, title: 'CREATOR', isAccount: false },
                        gameId: 'local_dev',
                    });
                }
                return resolve({ ok: true, local: true });
            }
            const id = `md_sdk_${reqSeq++}_${Date.now()}`;
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error('MindDropSDK timeout'));
            }, 8000);
            pending.set(id, { resolve, reject, timer });
            global.parent.postMessage({ __minddropSdk: true, id, action, payload: payload || {} }, '*');
        });
    }

    global.addEventListener('message', (ev) => {
        const msg = ev && ev.data;
        if (!msg || !msg.__minddropSdkReply || !msg.id) return;
        const entry = pending.get(msg.id);
        if (!entry) return;
        clearTimeout(entry.timer);
        pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(msg.error));
        else entry.resolve(msg.result);
    });

    const MindDropSDK = {
        version: '1.0.0',

        async ready() {
            if (cachedInit) return cachedInit;
            cachedInit = await callParent('INIT', {});
            return cachedInit;
        },

        async getPlayer() {
            const info = await this.ready();
            return info && info.player ? info.player : null;
        },

        async submitScore(score) {
            const num = Number(score);
            if (!Number.isFinite(num)) throw new Error('Score must be a finite number.');
            return callParent('SUBMIT_SCORE', { score: Math.round(num) });
        },

        async getLeaderboard() {
            return callParent('GET_LEADERBOARD', {});
        },

        async saveData(key, value) {
            return callParent('SAVE_DATA', { key: String(key || '').slice(0, 48), value });
        },

        async loadData(key) {
            const res = await callParent('LOAD_DATA', { key: String(key || '').slice(0, 48) });
            return res ? res.value : null;
        },
    };

    global.MindDropSDK = MindDropSDK;
})(window);
