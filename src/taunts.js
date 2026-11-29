/**
 * MindDrop — Shared Wild West Quick Emotes / Taunts
 * Zero emojis, 1.5s anti-spam cooldown, live broadcast to room players + optional AI reply.
 */

const storeCatalog = require('./storeCatalog');
const eloStore = require('./eloStore');

const TAUNTS = [
    { id: 'yeehaw', text: 'YEEHAW!' },
    { id: 'nice', text: 'NICE SHOT!' },
    { id: 'gg', text: 'GG' },
    { id: 'slow', text: 'TOO SLOW!' },
    { id: 'oof', text: 'OOF!' },
    { id: 'rematch', text: 'REMATCH!' },
];

const TAUNT_MAP = new Map(TAUNTS.map(t => [t.id, t]));
const AI_REPLIES = {
    yeehaw: ['YEEHAW!', 'TOO SLOW!'],
    nice: ['GG', 'NICE SHOT!'],
    gg: ['GG', 'REMATCH!'],
    slow: ['OOF!', 'YEEHAW!'],
    oof: ['NICE SHOT!', 'YEEHAW!'],
    rematch: ['REMATCH!', 'GG'],
};

function handleRoomEmote(participants, sender, rawEmoteId, sendFn) {
    if (!sender || !Array.isArray(participants)) return false;
    const cleanId = String(rawEmoteId || '').trim().toLowerCase();
    let taunt = TAUNT_MAP.get(cleanId);
    let fxClass = '';
    let artUrl = '';
    let artPos = '';
    let animClass = '';

    // Check premium Store Emotes (requires verified ownership on sender's BloxCloud account)
    if (!taunt) {
        const storeItem = storeCatalog.getItemById(cleanId);
        if (storeItem && storeItem.slot === 'emote') {
            const pKey = sender.profileKey || sender.id;
            const profile = pKey ? eloStore.getProfile(pKey, sender.name || '', Boolean(sender.isAccount)) : null;
            if (!profile || !Array.isArray(profile.ownedStoreItems) || !profile.ownedStoreItems.includes(storeItem.id)) {
                return false;
            }
            taunt = { id: storeItem.id, text: storeItem.emoteText };
            fxClass = storeItem.fxClass || '';
            artUrl = storeItem.artUrl || '';
            artPos = storeItem.artPos || '0% 0%';
            animClass = storeItem.animClass || '';
        }
    }
    if (!taunt) return false;

    const now = Date.now();
    if (sender._lastEmoteAt && now - sender._lastEmoteAt < 1500) return false;
    sender._lastEmoteAt = now;

    const payload = {
        type: 'EMOTE',
        senderId: sender.id,
        senderName: sender.name || 'Outlaw',
        emoteId: taunt.id,
        text: taunt.text,
        fxClass,
        artUrl,
        artPos,
        animClass,
    };

    for (const p of participants) {
        if (p && p.ws && p.ws.readyState === 1) {
            sendFn(p.ws, payload);
        }
    }

    // Playful AI reply in solo AI matches
    const bot = participants.find(p => p && p.isBot);
    if (bot && !sender.isBot && Math.random() < 0.65) {
        const pool = AI_REPLIES[taunt.id] || ['GG', 'YEEHAW!'];
        const replyText = pool[Math.floor(Math.random() * pool.length)];
        setTimeout(() => {
            if (sender.ws && sender.ws.readyState === 1) {
                sendFn(sender.ws, {
                    type: 'EMOTE',
                    senderId: bot.id,
                    senderName: bot.name || 'AI Outlaw',
                    emoteId: taunt.id,
                    text: replyText,
                });
            }
        }, 700 + Math.floor(Math.random() * 600));
    }

    return true;
}

module.exports = { TAUNTS, handleRoomEmote };
