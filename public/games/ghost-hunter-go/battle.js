// =================================================================
// GHOST HUNTER GO - CINEMATIC HUNTER VS BEAST COMBAT ENGINE (battle.js)
// Painted Gothic Arena | 60fps Slash & Particle FX | Weapon-Scaled Strike | Proton Trap
// =================================================================

// Core Battle State
window.currentWildCreature = null;
window.wildHp = 100;
window.maxWildHp = 100;
window.playerHp = 100;
window.maxPlayerHp = 100;
window.battleBusy = false;
window.battleTurnCount = 0;
window.perfectParryCount = 0;
window.isParryWindowActive = false;
window.parryStartTime = 0;
window.parryResolved = false;

// ==========================================
// WEB AUDIO COMBAT SFX ENGINE (Zero-Latency)
// ==========================================
const BattleSFX = (() => {
    let ctx = null;
    let noiseBuf = null;
    let enabled = localStorage.getItem('ghg_battle_sfx') !== 'off';

    function getCtx() {
        if (!enabled) return null;
        try {
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') ctx.resume();
            return ctx;
        } catch (e) {
            return null;
        }
    }

    function getNoiseBuffer(ac) {
        if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
        const len = Math.floor(ac.sampleRate * 1.2);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        noiseBuf = buf;
        return buf;
    }

    function tone(ac, type, freqStart, freqEnd, dur, vol, delay = 0) {
        const t0 = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
    }

    function noise(ac, filterType, freqStart, freqEnd, q, dur, vol, delay = 0) {
        const t0 = ac.currentTime + delay;
        const src = ac.createBufferSource();
        src.buffer = getNoiseBuffer(ac);
        const flt = ac.createBiquadFilter();
        flt.type = filterType;
        flt.Q.setValueAtTime(q, t0);
        flt.frequency.setValueAtTime(Math.max(40, freqStart), t0);
        if (freqEnd !== freqStart) {
            flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
        }
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
    }

    return {
        isEnabled: () => enabled,
        toggle() {
            enabled = !enabled;
            try { localStorage.setItem('ghg_battle_sfx', enabled ? 'on' : 'off'); } catch (e) {}
            const btn = document.getElementById('battleSfxBtn');
            if (btn) btn.innerText = enabled ? 'SFX: ON' : 'SFX: OFF';
            if (enabled) this.playParry();
            return enabled;
        },
        playEncounter() {
            const ac = getCtx(); if (!ac) return;
            tone(ac, 'sawtooth', 95, 52, 0.55, 0.16, 0);
            tone(ac, 'triangle', 190, 380, 0.32, 0.12, 0.05);
            noise(ac, 'bandpass', 400, 1400, 2.5, 0.35, 0.10, 0);
        },
        playSwordSlash(isCrit) {
            const ac = getCtx(); if (!ac) return;
            // Fast blade air whoosh
            noise(ac, 'bandpass', 2600, 520, 2.2, 0.16, 0.28, 0);
            // Sharp steel cleave impact
            tone(ac, 'sawtooth', isCrit ? 980 : 620, 140, 0.14, 0.18, 0.04);
            tone(ac, 'sine', isCrit ? 150 : 120, 42, 0.18, 0.26, 0.05);
            if (isCrit) {
                // Shimmering critical hit harmonic ring
                tone(ac, 'triangle', 1046, 1568, 0.24, 0.16, 0.06);
                tone(ac, 'sine', 1568, 2093, 0.28, 0.14, 0.12);
                noise(ac, 'highpass', 3000, 5500, 1.5, 0.18, 0.18, 0.05);
            }
        },
        playMonsterAttack(vfxType) {
            const ac = getCtx(); if (!ac) return;
            switch (vfxType) {
                case 'claw_rend':
                    noise(ac, 'bandpass', 2800, 700, 3, 0.09, 0.24, 0);
                    noise(ac, 'bandpass', 3200, 650, 3, 0.09, 0.24, 0.07);
                    noise(ac, 'bandpass', 2500, 500, 2.5, 0.11, 0.26, 0.14);
                    break;
                case 'sonic_scream':
                    tone(ac, 'sawtooth', 780, 1380, 0.22, 0.15, 0);
                    tone(ac, 'sine', 1420, 520, 0.34, 0.16, 0.12);
                    noise(ac, 'bandpass', 1800, 900, 4, 0.36, 0.14, 0.05);
                    break;
                case 'water_surge':
                    noise(ac, 'lowpass', 350, 1900, 1.8, 0.24, 0.26, 0);
                    noise(ac, 'bandpass', 1400, 380, 2.0, 0.30, 0.22, 0.16);
                    tone(ac, 'sine', 180, 85, 0.30, 0.16, 0.08);
                    break;
                case 'hellfire_breath':
                    noise(ac, 'lowpass', 1200, 280, 1.2, 0.44, 0.32, 0);
                    tone(ac, 'sawtooth', 140, 62, 0.40, 0.16, 0.02);
                    break;
                case 'lightning_bolt':
                    noise(ac, 'highpass', 3800, 1200, 1.2, 0.12, 0.32, 0);
                    tone(ac, 'square', 1400, 180, 0.12, 0.16, 0);
                    noise(ac, 'lowpass', 360, 90, 1.0, 0.42, 0.28, 0.08);
                    break;
                case 'phantom_blink':
                    tone(ac, 'sine', 240, 880, 0.16, 0.14, 0);
                    noise(ac, 'bandpass', 900, 3200, 3.5, 0.20, 0.22, 0.06);
                    tone(ac, 'sawtooth', 640, 120, 0.16, 0.16, 0.18);
                    break;
                case 'earth_quake':
                    tone(ac, 'sine', 110, 32, 0.42, 0.34, 0);
                    noise(ac, 'lowpass', 420, 110, 1.4, 0.44, 0.30, 0.02);
                    break;
                case 'frost_barrage':
                    tone(ac, 'triangle', 1760, 1320, 0.12, 0.14, 0);
                    tone(ac, 'triangle', 2200, 1560, 0.12, 0.14, 0.07);
                    tone(ac, 'sine', 2640, 1800, 0.16, 0.14, 0.14);
                    noise(ac, 'highpass', 4200, 2400, 2, 0.22, 0.16, 0.04);
                    break;
                case 'venom_spit':
                    noise(ac, 'highpass', 2200, 4800, 2.2, 0.28, 0.22, 0);
                    tone(ac, 'sawtooth', 420, 190, 0.22, 0.12, 0.05);
                    break;
                case 'sky_dive':
                    noise(ac, 'bandpass', 2400, 420, 2.4, 0.32, 0.28, 0);
                    tone(ac, 'triangle', 680, 180, 0.26, 0.14, 0.02);
                    break;
                case 'void_beam':
                    tone(ac, 'sawtooth', 120, 520, 0.18, 0.14, 0);
                    tone(ac, 'sawtooth', 520, 160, 0.36, 0.20, 0.14);
                    noise(ac, 'bandpass', 1600, 600, 3.0, 0.34, 0.20, 0.14);
                    break;
                default: // horned_charge
                    tone(ac, 'sine', 130, 48, 0.26, 0.28, 0);
                    noise(ac, 'lowpass', 900, 240, 1.5, 0.24, 0.24, 0.03);
                    break;
            }
        },
        playParry() {
            const ac = getCtx(); if (!ac) return;
            // Bright metallic steel deflection SHING!
            tone(ac, 'triangle', 1240, 1980, 0.22, 0.20, 0);
            tone(ac, 'sine', 1980, 2640, 0.28, 0.16, 0.04);
            noise(ac, 'highpass', 4000, 6500, 2, 0.12, 0.16, 0);
        },
        playBlock() {
            const ac = getCtx(); if (!ac) return;
            tone(ac, 'triangle', 260, 120, 0.14, 0.20, 0);
            noise(ac, 'bandpass', 800, 400, 2, 0.10, 0.16, 0);
        },
        playHunterHit() {
            const ac = getCtx(); if (!ac) return;
            tone(ac, 'sine', 135, 42, 0.22, 0.30, 0);
            noise(ac, 'lowpass', 750, 180, 1.2, 0.18, 0.22, 0);
        },
        playHeal() {
            const ac = getCtx(); if (!ac) return;
            [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                tone(ac, 'sine', f, f * 1.02, 0.22, 0.14, idx * 0.07);
            });
        },
        playTrapThrow() {
            const ac = getCtx(); if (!ac) return;
            noise(ac, 'bandpass', 600, 2200, 2.5, 0.22, 0.18, 0);
            tone(ac, 'sine', 320, 740, 0.22, 0.12, 0);
        },
        playTrapAbsorb() {
            const ac = getCtx(); if (!ac) return;
            tone(ac, 'sine', 280, 1180, 0.30, 0.18, 0);
            noise(ac, 'bandpass', 800, 3200, 3.0, 0.28, 0.16, 0.04);
        },
        playTrapShake(num) {
            const ac = getCtx(); if (!ac) return;
            const base = 240 + num * 55;
            tone(ac, 'triangle', base, base * 1.35, 0.12, 0.18, 0);
            tone(ac, 'triangle', base * 1.2, base * 0.85, 0.12, 0.14, 0.12);
        },
        playTrapCaptured() {
            const ac = getCtx(); if (!ac) return;
            // Satisfying lock click + triumphant 4-note RPG fanfare
            tone(ac, 'square', 980, 1320, 0.07, 0.14, 0);
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((f, idx) => {
                tone(ac, 'triangle', f, f, idx === 3 ? 0.45 : 0.16, 0.18, 0.10 + idx * 0.11);
            });
        },
        playTrapBreakFree() {
            const ac = getCtx(); if (!ac) return;
            noise(ac, 'highpass', 2200, 700, 1.5, 0.26, 0.26, 0);
            tone(ac, 'sawtooth', 420, 110, 0.28, 0.20, 0);
        }
    };
})();
window.BattleSFX = BattleSFX;

// ==========================================
// CINEMATIC BATTLE CSS & ARENA STAGE
// ==========================================
function injectBattleStyles() {
    let style = document.getElementById('battleCinemaCSS');
    if (!style) {
        style = document.createElement('style');
        style.id = 'battleCinemaCSS';
        document.head.appendChild(style);
    }
    style.innerHTML = `
        @keyframes battleFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-7px); }
        }
        @keyframes floatUpDmg {
            0% { opacity: 0; transform: translate(-50%, 8px) scale(0.65); }
            18% { opacity: 1; transform: translate(-50%, -18px) scale(1.22); }
            75% { opacity: 1; transform: translate(-50%, -44px) scale(1.0); }
            100% { opacity: 0; transform: translate(-50%, -72px) scale(0.85); }
        }
        @keyframes parryRingPulse {
            0% { transform: translate(-50%, -50%) scale(2.35); opacity: 0.95; }
            100% { transform: translate(-50%, -50%) scale(0.95); opacity: 0.45; }
        }
        @keyframes vortexSpin {
            0% { transform: translate(-50%, -50%) scale(0.92) rotate(0deg); opacity: 0.7; }
            50% { transform: translate(-50%, -50%) scale(1.12) rotate(180deg); opacity: 1; }
            100% { transform: translate(-50%, -50%) scale(0.92) rotate(360deg); opacity: 0.7; }
        }
        @keyframes screenShake {
            0%, 100% { transform: translate(0, 0); }
            15% { transform: translate(-9px, 4px); }
            30% { transform: translate(9px, -5px); }
            45% { transform: translate(-6px, 3px); }
            65% { transform: translate(5px, -3px); }
            85% { transform: translate(-2px, 1px); }
        }
        @keyframes hunterDashStrike {
            0%   { transform: translate(0px, 0px) scale(1); }
            22%  { transform: translate(-14px, 4px) scale(0.96); }
            48%  { transform: translate(var(--dash-x, 165px), -12px) scale(1.14); }
            66%  { transform: translate(var(--dash-x, 165px), -6px) scale(1.10); }
            100% { transform: translate(0px, 0px) scale(1); }
        }
        @keyframes beastLungeStrike {
            0%   { transform: translate(0px, 0px) scale(1); }
            25%  { transform: translate(18px, -6px) scale(1.06); }
            52%  { transform: translate(var(--lunge-x, -160px), 10px) scale(1.15); }
            70%  { transform: translate(var(--lunge-x, -160px), 6px) scale(1.1); }
            100% { transform: translate(0px, 0px) scale(1); }
        }
        @keyframes beastSonicCast {
            0%   { transform: translate(0, 0) scale(1); filter: brightness(1); }
            20%  { transform: translate(0, -18px) scale(1.12); filter: brightness(1.6) drop-shadow(0 0 18px #38bdf8); }
            35%  { transform: translate(-6px, -22px) scale(1.18); }
            45%  { transform: translate(6px, -20px) scale(1.16); }
            55%  { transform: translate(-5px, -22px) scale(1.18); }
            75%  { transform: translate(0, -10px) scale(1.06); }
            100% { transform: translate(0, 0) scale(1); filter: brightness(1); }
        }
        @keyframes beastPhantomBlink {
            0%   { transform: translate(0, 0) scale(1); opacity: 1; }
            22%  { transform: translate(20px, -10px) scale(0.75); opacity: 0; filter: blur(4px); }
            42%  { transform: translate(var(--lunge-x, -170px), -6px) scale(1.22); opacity: 0; filter: blur(2px); }
            55%  { transform: translate(var(--lunge-x, -170px), 0px) scale(1.16); opacity: 1; filter: brightness(1.8) drop-shadow(0 0 20px #a855f7); }
            76%  { transform: translate(var(--lunge-x, -170px), 0px) scale(0.85); opacity: 0; }
            100% { transform: translate(0, 0) scale(1); opacity: 1; filter: none; }
        }
        @keyframes beastEarthSlam {
            0%   { transform: translate(0, 0) scale(1); }
            32%  { transform: translate(-18px, -62px) scale(1.16); }
            52%  { transform: translate(-32px, 12px) scale(1.22, 0.84); filter: brightness(1.6); }
            68%  { transform: translate(-24px, 0px) scale(0.96, 1.06); }
            100% { transform: translate(0, 0) scale(1); filter: none; }
        }
        @keyframes beastSkyDive {
            0%   { transform: translate(0, 0) scale(1); }
            28%  { transform: translate(30px, -85px) scale(0.92) rotate(-14deg); }
            54%  { transform: translate(var(--lunge-x, -175px), 12px) scale(1.2) rotate(-22deg); filter: brightness(1.5); }
            72%  { transform: translate(calc(var(--lunge-x, -175px) * 0.5), -35px) scale(1.05) rotate(8deg); }
            100% { transform: translate(0, 0) scale(1) rotate(0deg); filter: none; }
        }
        @keyframes beastBeamCharge {
            0%   { transform: translate(0, 0) scale(1); }
            30%  { transform: translate(16px, -8px) scale(1.14); filter: brightness(1.7) drop-shadow(0 0 22px #c084fc); }
            60%  { transform: translate(22px, -4px) scale(1.18); filter: brightness(2.0) drop-shadow(0 0 28px #ff0055); }
            100% { transform: translate(0, 0) scale(1); filter: none; }
        }
        @keyframes beastHornCharge {
            0%   { transform: translate(0, 0) scale(1); }
            22%  { transform: translate(26px, 6px) scale(1.06, 0.9); }
            50%  { transform: translate(var(--lunge-x, -185px), 4px) scale(1.18, 0.94); }
            72%  { transform: translate(var(--lunge-x, -185px), 0px) scale(1.05); }
            100% { transform: translate(0, 0) scale(1); }
        }
        @keyframes beastCoilStrike {
            0%   { transform: translate(0, 0) scale(1); }
            26%  { transform: translate(22px, 8px) scale(0.9, 1.12) rotate(10deg); }
            50%  { transform: translate(-45px, -12px) scale(1.18, 0.92) rotate(-12deg); filter: brightness(1.5); }
            100% { transform: translate(0, 0) scale(1) rotate(0deg); filter: none; }
        }

        /* Distinct Monster Idle Animations */
        @keyframes idleProwl {
            0%, 100% { transform: translateY(0px) scaleY(1); }
            50%      { transform: translateY(3px) scaleY(0.95) scaleX(1.03); }
        }
        @keyframes idleHover {
            0%, 100% { transform: translateY(-4px) rotate(-1.5deg); }
            50%      { transform: translateY(-16px) rotate(2deg); }
        }
        @keyframes idleHaunt {
            0%, 100% { transform: translateY(0px); opacity: 0.95; }
            45%      { transform: translateY(-11px) translateX(-4px); opacity: 0.72; }
            75%      { transform: translateY(-5px) translateX(4px); opacity: 1; }
        }
        @keyframes idleCoil {
            0%, 100% { transform: translateY(0px) rotate(-2.5deg) scaleX(1); }
            50%      { transform: translateY(-6px) rotate(2.5deg) scaleX(1.04); }
        }
        @keyframes idleTitan {
            0%, 100% { transform: translateY(0px) scale(1); }
            50%      { transform: translateY(-4px) scale(1.04, 0.97); }
        }

        .idle-prowl { animation: idleProwl 1.9s ease-in-out infinite !important; }
        .idle-hover { animation: idleHover 2.3s ease-in-out infinite !important; }
        .idle-haunt { animation: idleHaunt 2.8s ease-in-out infinite !important; }
        .idle-coil  { animation: idleCoil  2.4s ease-in-out infinite !important; }
        .idle-titan { animation: idleTitan 2.9s ease-in-out infinite !important; }

        .beast-anim-lunge   { animation: beastLungeStrike 0.56s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .beast-anim-sonic   { animation: beastSonicCast 0.62s ease-in-out !important; }
        .beast-anim-blink   { animation: beastPhantomBlink 0.66s ease-in-out !important; }
        .beast-anim-slam    { animation: beastEarthSlam 0.62s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .beast-anim-skydive { animation: beastSkyDive 0.62s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .beast-anim-beam    { animation: beastBeamCharge 0.64s ease-in-out !important; }
        .beast-anim-charge  { animation: beastHornCharge 0.54s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .beast-anim-coil    { animation: beastCoilStrike 0.58s ease-out !important; }
        @keyframes monsterFlinch {
            0%   { transform: translateX(0) rotate(0deg); filter: brightness(1); }
            20%  { transform: translateX(22px) rotate(6deg); filter: brightness(3.2) contrast(1.4) drop-shadow(0 0 18px #fff); }
            50%  { transform: translateX(-10px) rotate(-3deg); filter: brightness(1.8) saturate(1.4); }
            75%  { transform: translateX(8px) rotate(2deg); filter: brightness(1.3); }
            100% { transform: translateX(0) rotate(0deg); filter: brightness(1); }
        }
        @keyframes hunterHit {
            0%   { transform: translateX(0); filter: brightness(1); }
            22%  { transform: translateX(-20px); filter: brightness(2.6) drop-shadow(0 0 14px #ff0055); }
            65%  { transform: translateX(8px); filter: brightness(1.4); }
            100% { transform: translateX(0); filter: brightness(1); }
        }
        @keyframes battleEntranceLeft {
            0% { opacity: 0; transform: translateX(-70px) scale(0.85); }
            75% { opacity: 1; transform: translateX(6px) scale(1.03); }
            100% { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes battleEntranceRight {
            0% { opacity: 0; transform: translateX(70px) scale(0.85); }
            75% { opacity: 1; transform: translateX(-6px) scale(1.03); }
            100% { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes captureReadyPulse {
            0%, 100% { box-shadow: 0 0 12px rgba(0, 255, 136, 0.45); }
            50% { box-shadow: 0 0 26px rgba(0, 255, 136, 0.9); }
        }

        .battle-float { animation: battleFloat 2.6s ease-in-out infinite !important; }
        .screen-shake { animation: screenShake 0.42s ease-out !important; }
        .hunter-dash { animation: hunterDashStrike 0.56s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .beast-lunge { animation: beastLungeStrike 0.56s cubic-bezier(0.22, 1, 0.36, 1) !important; }
        .monster-flinch { animation: monsterFlinch 0.42s ease-out !important; }
        .hunter-hit { animation: hunterHit 0.42s ease-out !important; }
        .entrance-player { animation: battleEntranceLeft 0.55s ease-out forwards !important; }
        .entrance-monster { animation: battleEntranceRight 0.55s ease-out forwards !important; }

        .floating-combat-text {
            position: fixed;
            z-index: 9999999;
            font-family: monospace;
            font-weight: 900;
            letter-spacing: 0.5px;
            text-shadow: 0 3px 10px rgba(0,0,0,0.95), 0 0 12px currentColor;
            pointer-events: none;
            white-space: nowrap;
            animation: floatUpDmg 1.05s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* ===== FULLSCREEN MODAL + GOTHIC STAGE ===== */
        #battleModal {
            background: radial-gradient(ellipse at 50% 25%, #160a26 0%, #07030e 72%, #020106 100%) !important;
            padding: 12px 14px 16px !important;
            gap: 10px;
        }
        #battleModal .battle-header {
            max-width: 680px;
            width: 100%;
            margin: 0 auto !important;
            padding: 6px 8px;
        }
        #battleModal .battle-header h2 {
            font-size: clamp(1.1rem, 3vw, 1.55rem) !important;
            letter-spacing: 1px;
            margin: 0 0 3px;
        }

        #arenaField.battle-arena-field {
            position: relative !important;
            flex: 1 1 auto !important;
            width: 100% !important;
            max-width: 680px !important;
            min-height: 290px !important;
            max-height: 440px !important;
            margin: 0 auto !important;
            border-radius: 18px !important;
            border: 2px solid rgba(168, 85, 247, 0.45) !important;
            overflow: hidden !important;
            background:
                linear-gradient(180deg, rgba(10, 5, 22, 0.25) 0%, rgba(10, 5, 22, 0.1) 55%, rgba(5, 2, 12, 0.78) 100%),
                url('gear/battle_arena_bg.jpg') center center / cover no-repeat !important;
            box-shadow:
                0 22px 60px rgba(0, 0, 0, 0.9),
                inset 0 0 60px rgba(8, 2, 20, 0.75) !important;
            perspective: none !important;
            display: block !important;
            padding: 0 !important;
        }

        #battleFxCanvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 6;
        }

        /* Ground rune shadow discs under each fighter */
        .platform {
            position: absolute !important;
            width: 148px !important;
            height: 36px !important;
            border-radius: 50% !important;
            transform: none !important;
            pointer-events: none;
            z-index: 2;
        }
        .platform-player {
            bottom: 66px !important;
            left: 9% !important;
            top: auto !important;
            background: radial-gradient(ellipse at center, rgba(56, 189, 248, 0.38) 0%, rgba(56, 189, 248, 0) 72%) !important;
            border: 1.5px solid rgba(56, 189, 248, 0.5) !important;
            box-shadow: 0 0 22px rgba(56, 189, 248, 0.35) !important;
        }
        .platform-wild {
            bottom: 72px !important;
            right: 9% !important;
            top: auto !important;
            background: radial-gradient(ellipse at center, rgba(255, 0, 85, 0.42) 0%, rgba(255, 0, 85, 0) 72%) !important;
            border: 1.5px solid rgba(255, 0, 85, 0.55) !important;
            box-shadow: 0 0 26px rgba(255, 0, 85, 0.4) !important;
        }

        /* Combatants stand face-to-face on the cobblestone clearing */
        .combatant {
            position: absolute !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            z-index: 4;
            transition: none !important;
        }
        .combatant-player {
            bottom: 14px !important;
            left: 8% !important;
            top: auto !important;
            right: auto !important;
        }
        .combatant-wild {
            bottom: 14px !important;
            right: 8% !important;
            top: auto !important;
            left: auto !important;
        }

        #playerFighterInner {
            width: 150px !important;
            height: 150px !important;
            display: flex;
            align-items: flex-end;
            justify-content: center;
            position: relative;
        }
        #wildFighterInner {
            width: 150px;
            height: 150px;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }

        .hp-badge {
            background: rgba(7, 4, 15, 0.92) !important;
            border: 1.5px solid rgba(148, 163, 184, 0.35) !important;
            border-radius: 10px !important;
            padding: 7px 11px !important;
            min-width: 162px !important;
            margin-top: 6px !important;
            box-shadow: 0 8px 22px rgba(0, 0, 0, 0.78) !important;
            backdrop-filter: blur(6px);
            font-family: monospace;
        }
        .hp-bar-outer {
            width: 100%;
            height: 9px;
            background: #140c22;
            border-radius: 5px;
            overflow: hidden;
            margin: 5px 0 3px;
            border: 1px solid rgba(255, 255, 255, 0.14);
        }
        .hp-bar-inner {
            height: 100%;
            width: 100%;
            background: linear-gradient(90deg, #10b981, #34d399);
            border-radius: 4px;
            transition: width 0.28s ease-out;
        }

        #battleLog {
            max-width: 680px;
            width: 100%;
            margin: 0 auto !important;
            padding: 8px 14px;
            background: rgba(10, 6, 22, 0.88);
            border: 1px solid rgba(168, 85, 247, 0.35);
            border-radius: 10px;
            font-size: 0.84rem !important;
            font-weight: 700;
            color: #e2e8f0 !important;
            letter-spacing: 0.3px;
        }

        /* ===== CLEAN, SIMPLE STRIKE CONTROLS ===== */
        #battleActionsContainer.battle-controls {
            display: flex !important;
            flex-direction: column !important;
            gap: 9px !important;
            max-width: 680px !important;
            width: 100% !important;
            margin: 0 auto !important;
        }
        .strike-primary-btn {
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            padding: 13px 18px;
            border-radius: 14px;
            border: 2px solid var(--wpn-glow, #38bdf8);
            background: linear-gradient(135deg, #1a1033 0%, #2a124d 55%, #180c2c 100%);
            color: #ffffff;
            font-family: monospace;
            cursor: pointer;
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65), 0 0 22px rgba(56, 189, 248, 0.28);
            transition: transform 0.12s ease, box-shadow 0.15s ease, filter 0.15s ease;
        }
        .strike-primary-btn:hover:not(:disabled) {
            transform: translateY(-2px);
            filter: brightness(1.12);
            box-shadow: 0 14px 32px rgba(0, 0, 0, 0.75), 0 0 30px var(--wpn-glow, #38bdf8);
        }
        .strike-primary-btn:active:not(:disabled) {
            transform: scale(0.98);
        }
        .strike-primary-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            filter: grayscale(0.5);
        }
        .strike-wpn-thumb {
            width: 56px;
            height: 44px;
            border-radius: 10px;
            background: rgba(6, 4, 14, 0.85);
            border: 1.5px solid var(--wpn-glow, #38bdf8);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 4px;
            flex-shrink: 0;
        }
        .strike-wpn-thumb img {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
        }
        .battle-sub-row {
            display: grid;
            grid-template-columns: 1fr 1.6fr;
            gap: 9px;
            width: 100%;
        }
        .battle-util-btn {
            padding: 11px 14px;
            border-radius: 11px;
            font-family: monospace;
            font-size: 0.82rem;
            font-weight: 900;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: transform 0.12s ease, filter 0.15s ease;
        }
        .battle-util-btn:hover:not(:disabled) {
            transform: translateY(-1px);
            filter: brightness(1.12);
        }
        .battle-util-btn:disabled {
            opacity: 0.48;
            cursor: not-allowed;
        }
        .capture-ready-btn {
            animation: captureReadyPulse 1.5s ease-in-out infinite;
        }

        /* ===== PARRY RING ===== */
        .parry-target-center {
            position: absolute;
            width: 30px;
            height: 30px;
            border: 3px solid #ff0055;
            border-radius: 50%;
            transform: translate(-50%, -50%);
            box-shadow: 0 0 15px #ff0055;
        }
        .parry-shrinking-ring {
            position: absolute;
            width: 96px;
            height: 96px;
            border: 3px solid rgba(255, 0, 85, 0.95);
            border-radius: 50%;
            animation: parryRingPulse 0.85s ease-in forwards;
            box-shadow: 0 0 22px #ff0055;
        }

        /* ===== SOUL TRAP THROW & 3-SHAKE SUSPENSE ===== */
        @keyframes trapThrowArc {
            0%   { left: 20%; bottom: 110px; transform: translate(-50%, 0) scale(0.75) rotate(0deg); opacity: 1; }
            45%  { left: 52%; bottom: 240px; transform: translate(-50%, 0) scale(1.15) rotate(360deg); opacity: 1; }
            85%  { left: 77%; bottom: 125px; transform: translate(-50%, 0) scale(1.05) rotate(680deg); opacity: 1; }
            100% { left: 77%; bottom: 88px;  transform: translate(-50%, 0) scale(1.0) rotate(720deg); opacity: 1; }
        }
        @keyframes trapWobble {
            0%, 100% { transform: translate(-50%, 0) rotate(0deg) scale(1); }
            20%      { transform: translate(-50%, -6px) rotate(-24deg) scale(1.08); }
            45%      { transform: translate(-50%, -2px) rotate(22deg) scale(1.06); }
            70%      { transform: translate(-50%, -4px) rotate(-14deg) scale(1.03); }
        }
        @keyframes beastAbsorb {
            0%   { transform: scale(1) rotate(0deg); opacity: 1; filter: brightness(1); }
            45%  { transform: scale(0.75) rotate(12deg); opacity: 0.9; filter: brightness(2.8) drop-shadow(0 0 24px #38bdf8); }
            100% { transform: scale(0.05) rotate(180deg); opacity: 0; filter: brightness(4); }
        }
        .soul-trap-orb {
            position: absolute;
            width: 52px;
            height: 52px;
            border-radius: 50%;
            z-index: 12;
            display: flex;
            align-items: center;
            justify-content: center;
            pointer-events: none;
            border: 3px solid var(--trap-col, #94a3b8);
            background: radial-gradient(circle at 35% 30%, #ffffff 0%, var(--trap-col, #94a3b8) 38%, #0c0818 100%);
            box-shadow: 0 0 22px var(--trap-col, #94a3b8), inset 0 0 12px rgba(255,255,255,0.45);
        }
        .soul-trap-orb::after {
            content: '';
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: #ffffff;
            border: 2.5px solid #090612;
            box-shadow: 0 0 12px var(--trap-col, #fff);
        }
        .trap-throwing { animation: trapThrowArc 0.58s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .trap-shaking  { left: 77%; bottom: 88px; animation: trapWobble 0.52s ease-in-out; }
        .trap-sealed   { left: 77%; bottom: 88px; transform: translate(-50%, 0) scale(1.12); border-color: #34d399 !important; box-shadow: 0 0 34px #34d399, 0 0 60px rgba(52,211,153,0.6) !important; }
        .beast-absorbed { animation: beastAbsorb 0.42s ease-in forwards !important; }
        .trap-picker-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            width: 100%;
        }
        .trap-pick-btn {
            background: linear-gradient(135deg, #120c22, #1b1133);
            border: 1.5px solid var(--trap-col, #94a3b8);
            border-radius: 11px;
            padding: 9px 8px;
            color: #f8fafc;
            font-family: monospace;
            cursor: pointer;
            text-align: center;
            transition: transform 0.12s ease, filter 0.15s ease;
            box-shadow: 0 4px 14px rgba(0,0,0,0.55);
        }
        .trap-pick-btn:hover:not(:disabled) {
            transform: translateY(-2px);
            filter: brightness(1.15);
            box-shadow: 0 6px 20px var(--trap-col, #94a3b8);
        }
        .trap-pick-btn:disabled {
            opacity: 0.42;
            cursor: not-allowed;
            filter: grayscale(0.7);
        }

        /* ===== PROTON VORTEX ===== */
        .proton-vortex {
            position: absolute;
            width: 120px;
            height: 120px;
            border: 2px dashed #00ffcc;
            border-radius: 50%;
            animation: vortexSpin 2s linear infinite;
            pointer-events: none;
        }

        @media (max-width: 560px) {
            .combatant-player { left: 3% !important; }
            .combatant-wild { right: 3% !important; }
            .platform-player { left: 3% !important; }
            .platform-wild { right: 3% !important; }
            .hp-badge { min-width: 136px !important; padding: 6px 8px !important; }
            #playerFighterInner, #wildFighterInner { width: 126px !important; height: 126px !important; }
        }
    `;
}
injectBattleStyles();

// ==========================================
// 60FPS ARENA PARTICLE & SLASH VFX ENGINE
// ==========================================
let fxRaf = null;
let fxEmbers = [];
let fxSlashes = [];
let fxSparks = [];
let fxMonsterEffects = [];

// ==========================================
// ALL 50 MONSTERS — UNIQUE FIGHTING PROFILES
// ==========================================
const MONSTER_ATTACK_PROFILES = {
    // TIER 1 - Common
    "Goblin":      { move: "Rusty Shiv Flurry",    idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "claw_rend",       color: "#84cc16", color2: "#fde047" },
    "Kappa":       { move: "River Undertow",       idle: "idle-prowl", anim: "beast-anim-coil",    vfx: "water_surge",     color: "#06b6d4", color2: "#34d399" },
    "Chupacabra":  { move: "Feral Blood Fang",     idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "claw_rend",       color: "#ef4444", color2: "#f97316" },
    "Kelpie":      { move: "Abyssal Drown",        idle: "idle-haunt", anim: "beast-anim-charge",  vfx: "water_surge",     color: "#0ea5e9", color2: "#38bdf8" },
    "Gremlin":     { move: "Static Haywire",       idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "lightning_bolt",  color: "#a3e635", color2: "#facc15" },
    "Imp":         { move: "Brimstone Spit",       idle: "idle-hover", anim: "beast-anim-beam",    vfx: "hellfire_breath", color: "#f97316", color2: "#ef4444" },
    "Boggart":     { move: "Shadow Ambush",        idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#a855f7", color2: "#6366f1" },
    "Púca":        { move: "Trickster Blink",      idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#c084fc", color2: "#38bdf8" },
    "Puca":        { move: "Trickster Blink",      idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#c084fc", color2: "#38bdf8" },
    "Satyr":       { move: "Horned Stampede",      idle: "idle-prowl", anim: "beast-anim-charge",  vfx: "horned_charge",   color: "#f59e0b", color2: "#fde047" },
    "Jackalope":   { move: "Antler Blitz",         idle: "idle-prowl", anim: "beast-anim-charge",  vfx: "horned_charge",   color: "#fbbf24", color2: "#fef08a" },

    // TIER 2 - Uncommon
    "Vampire":     { move: "Crimson Nightblink",   idle: "idle-hover", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#e11d48", color2: "#ff0055" },
    "Werewolf":    { move: "Bloodmoon Claws",      idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "claw_rend",       color: "#dc2626", color2: "#fca5a5" },
    "Wendigo":     { move: "Frostbite Mauling",    idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "frost_barrage",   color: "#67e8f9", color2: "#cbd5e1" },
    "Minotaur":    { move: "Labyrinth Quake",      idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#d97706", color2: "#fbbf24" },
    "Siren":       { move: "Drowning Aria",        idle: "idle-hover", anim: "beast-anim-sonic",   vfx: "sonic_scream",    color: "#22d3ee", color2: "#818cf8" },
    "Harpy":       { move: "Razor Gale Shriek",    idle: "idle-hover", anim: "beast-anim-skydive", vfx: "sky_dive",        color: "#f43f5e", color2: "#fda4af" },
    "Banshee":     { move: "Death Wail",           idle: "idle-haunt", anim: "beast-anim-sonic",   vfx: "sonic_scream",    color: "#38bdf8", color2: "#c084fc" },
    "Chimaera":    { move: "Tri-Flame Torrent",    idle: "idle-prowl", anim: "beast-anim-beam",    vfx: "hellfire_breath", color: "#ea580c", color2: "#facc15" },
    "Skinwalker":  { move: "Shapeshift Rip",       idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "claw_rend",       color: "#a855f7", color2: "#f43f5e" },
    "Tengu":       { move: "Tempest Bolt",         idle: "idle-hover", anim: "beast-anim-skydive", vfx: "lightning_bolt",  color: "#38bdf8", color2: "#fde047" },

    // TIER 3 - Rare
    "Griffin":     { move: "Solar Divebomb",       idle: "idle-hover", anim: "beast-anim-skydive", vfx: "sky_dive",        color: "#fbbf24", color2: "#fef08a" },
    "Manticore":   { move: "Venom Tail Barrage",   idle: "idle-prowl", anim: "beast-anim-coil",    vfx: "venom_spit",      color: "#a855f7", color2: "#ef4444" },
    "Basilisk":    { move: "Petrifying Venom",     idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "venom_spit",      color: "#22c55e", color2: "#a3e635" },
    "Cyclops":     { move: "Titan Boulder Slam",   idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#f97316", color2: "#fde047" },
    "Rakshasa":    { move: "Cursed Mirage Rend",   idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#f43f5e", color2: "#c084fc" },
    "Oni":         { move: "Kanabo Earthbreaker",  idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#ef4444", color2: "#f97316" },
    "Thunderbird": { move: "Skybreaker Bolt",      idle: "idle-hover", anim: "beast-anim-sonic",   vfx: "lightning_bolt",  color: "#38bdf8", color2: "#fde047" },
    "Sphinx":      { move: "Riddle Sunbeam",       idle: "idle-titan", anim: "beast-anim-beam",    vfx: "void_beam",       color: "#f59e0b", color2: "#fef08a" },
    "Yeti":        { move: "Blizzard Lance",       idle: "idle-titan", anim: "beast-anim-slam",    vfx: "frost_barrage",   color: "#38bdf8", color2: "#e0f2fe" },
    "Nuckelavee":  { move: "Plague Gallop",        idle: "idle-haunt", anim: "beast-anim-charge",  vfx: "venom_spit",      color: "#84cc16", color2: "#dc2626" },

    // TIER 4 - Epic
    "Kraken":      { move: "Abyssal Maelstrom",    idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "water_surge",     color: "#0284c7", color2: "#818cf8" },
    "Hydra":       { move: "Nine-Head Acid Surge", idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "venom_spit",      color: "#10b981", color2: "#a3e635" },
    "Cerberus":    { move: "Underworld Hellfire",  idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "hellfire_breath", color: "#ef4444", color2: "#fb923c" },
    "Roc":         { move: "Hurricane Talon Dive", idle: "idle-hover", anim: "beast-anim-skydive", vfx: "sky_dive",        color: "#60a5fa", color2: "#fde047" },
    "Tarasque":    { move: "Shell Cataclysm",      idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#eab308", color2: "#ef4444" },
    "Scylla":      { move: "Riptide Tentacles",    idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "water_surge",     color: "#6366f1", color2: "#22d3ee" },
    "Charybdis":   { move: "Void Whirlpool Beam",  idle: "idle-coil",  anim: "beast-anim-beam",    vfx: "void_beam",       color: "#06b6d4", color2: "#a855f7" },
    "Qilin":       { move: "Celestial Judgement",  idle: "idle-hover", anim: "beast-anim-sonic",   vfx: "lightning_bolt",  color: "#fde047", color2: "#34d399" },
    "Gashadokuro": { move: "Bone Phantom Cleave",  idle: "idle-haunt", anim: "beast-anim-blink",   vfx: "phantom_blink",   color: "#e2e8f0", color2: "#a855f7" },
    "Grootslang":  { move: "Cavern Tremor",        idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#a16207", color2: "#22c55e" },

    // TIER 5 - Secret / Eldritch
    "Typhon":      { move: "Cataclysm Inferno",    idle: "idle-titan", anim: "beast-anim-beam",    vfx: "hellfire_breath", color: "#ff0055", color2: "#f97316" },
    "Behemoth":    { move: "Worldshaker Stomp",    idle: "idle-titan", anim: "beast-anim-slam",    vfx: "earth_quake",     color: "#f59e0b", color2: "#ef4444" },
    "Jörmungandr": { move: "Fimbulwinter Surge",   idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "frost_barrage",   color: "#38bdf8", color2: "#818cf8" },
    "Cipactli":    { move: "Primordial Tidal Jaw", idle: "idle-coil",  anim: "beast-anim-lunge",   vfx: "water_surge",     color: "#14b8a6", color2: "#a855f7" },
    "Tiamat":      { move: "Chaos Void Breath",    idle: "idle-titan", anim: "beast-anim-beam",    vfx: "void_beam",       color: "#c084fc", color2: "#ff0055" },
    "Leviathan":   { move: "Oceanic Oblivion",     idle: "idle-coil",  anim: "beast-anim-coil",    vfx: "water_surge",     color: "#0ea5e9", color2: "#c084fc" },
    "Bakunawa":    { move: "Moon-Eater Storm",     idle: "idle-hover", anim: "beast-anim-sonic",   vfx: "lightning_bolt",  color: "#e879f9", color2: "#fde047" },
    "Vritra":      { move: "Drought Inferno",      idle: "idle-coil",  anim: "beast-anim-beam",    vfx: "hellfire_breath", color: "#dc2626", color2: "#fde047" },
    "Apophis":     { move: "Eclipse Annihilation", idle: "idle-coil",  anim: "beast-anim-beam",    vfx: "void_beam",       color: "#a855f7", color2: "#ff0055" },
    "Fenrir":      { move: "Ragnarok Fang Rend",   idle: "idle-prowl", anim: "beast-anim-lunge",   vfx: "claw_rend",       color: "#38bdf8", color2: "#fde047" },
};

function getMonsterCombatProfile(creature) {
    if (!creature) return { move: "Shadow Strike", idle: "idle-prowl", anim: "beast-anim-lunge", vfx: "claw_rend", color: "#ff0055", color2: "#c084fc" };
    if (MONSTER_ATTACK_PROFILES[creature.name]) return MONSTER_ATTACK_PROFILES[creature.name];
    const elem = String(creature.element || 'spectral').toLowerCase();
    if (elem === 'void')      return { move: "Void Beam",     idle: "idle-coil",  anim: "beast-anim-beam",  vfx: "void_beam",       color: "#a855f7", color2: "#ff0055" };
    if (elem === 'demonic')   return { move: "Hellfire Wave", idle: "idle-prowl", anim: "beast-anim-beam",  vfx: "hellfire_breath", color: "#f97316", color2: "#ef4444" };
    if (elem === 'celestial') return { move: "Sky Bolt",      idle: "idle-hover", anim: "beast-anim-sonic", vfx: "lightning_bolt",  color: "#fde047", color2: "#38bdf8" };
    if (elem === 'spectral')  return { move: "Phantom Wail",  idle: "idle-haunt", anim: "beast-anim-sonic", vfx: "sonic_scream",    color: "#38bdf8", color2: "#c084fc" };
    return { move: "Feral Rend", idle: "idle-prowl", anim: "beast-anim-lunge", vfx: "claw_rend", color: "#ef4444", color2: "#fbbf24" };
}

function spawnMonsterSignatureVfx(profile) {
    const cv = ensureBattleFxCanvas();
    if (!cv) return;
    const W = cv.width;
    const H = cv.height;
    const sx = W * 0.76, sy = H * 0.52; // Monster origin
    const tx = W * 0.24, ty = H * 0.56; // Hunter target

    fxMonsterEffects.push({
        type: profile.vfx,
        sx, sy, tx, ty,
        color: profile.color || '#ff0055',
        color2: profile.color2 || '#ffffff',
        age: 0,
        dur: 0.55,
        seed: Math.random() * 100,
    });

    // Matching directional spark shower on Hunter
    for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 160;
        fxSparks.push({
            x: tx, y: ty,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            r: 2 + Math.random() * 2.5,
            color: i % 2 === 0 ? profile.color : profile.color2,
            life: 1,
        });
    }
}

function ensureBattleFxCanvas() {
    const field = document.getElementById('arenaField');
    if (!field) return null;
    let cv = document.getElementById('battleFxCanvas');
    if (!cv) {
        cv = document.createElement('canvas');
        cv.id = 'battleFxCanvas';
        field.appendChild(cv);
    }
    const w = field.clientWidth || 640;
    const h = field.clientHeight || 360;
    if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
    }
    return cv;
}

function seedArenaEmbers(w, h) {
    fxEmbers = [];
    for (let i = 0; i < 28; i++) {
        fxEmbers.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 14,
            vy: -10 - Math.random() * 18,
            r: 1.2 + Math.random() * 2.2,
            alpha: 0.2 + Math.random() * 0.55,
            hue: Math.random() > 0.45 ? '#a855f7' : '#38bdf8',
        });
    }
}

function spawnBattleSlashVfx(side, color, isCrit) {
    const cv = ensureBattleFxCanvas();
    if (!cv) return;
    const cx = side === 'wild' ? cv.width * 0.76 : cv.width * 0.24;
    const cy = cv.height * 0.54;
    fxSlashes.push({
        x: cx,
        y: cy,
        color: color || '#38bdf8',
        isCrit: !!isCrit,
        side,
        age: 0,
        dur: isCrit ? 0.42 : 0.32,
    });
    const count = isCrit ? 26 : 16;
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (isCrit ? 120 : 80) + Math.random() * 170;
        fxSparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            r: (isCrit ? 2.5 : 1.8) + Math.random() * 2.5,
            color: i % 3 === 0 ? '#ffffff' : (color || '#38bdf8'),
            life: 1,
        });
    }
}

function startBattleFxLoop() {
    if (fxRaf) return;
    let last = performance.now();
    const tick = (now) => {
        const modal = document.getElementById('battleModal');
        if (!modal || modal.style.display === 'none') {
            fxRaf = null;
            return;
        }
        fxRaf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;

        const cv = ensureBattleFxCanvas();
        if (!cv) return;
        const ctx = cv.getContext('2d');
        if (!ctx) return;
        const W = cv.width;
        const H = cv.height;
        if (!fxEmbers.length) seedArenaEmbers(W, H);

        ctx.clearRect(0, 0, W, H);

        // 1. Drifting haunted arena embers
        for (const e of fxEmbers) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (e.y < -10) { e.y = H + 8; e.x = Math.random() * W; }
            if (e.x < -10) e.x = W + 8;
            if (e.x > W + 10) e.x = -8;
            ctx.save();
            ctx.globalAlpha = e.alpha;
            ctx.fillStyle = e.hue;
            ctx.shadowColor = e.hue;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 2. Crisp impact slash arcs
        for (let i = fxSlashes.length - 1; i >= 0; i--) {
            const s = fxSlashes[i];
            s.age += dt;
            const p = s.age / s.dur;
            if (p >= 1) { fxSlashes.splice(i, 1); continue; }
            const alpha = Math.sin(p * Math.PI);
            const len = (s.isCrit ? 115 : 85) * (0.65 + p * 0.45);

            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.side === 'wild' ? -0.68 : 0.68);
            ctx.globalAlpha = alpha;
            ctx.shadowColor = s.color;
            ctx.shadowBlur = s.isCrit ? 26 : 16;

            // Main crescent slash wave
            ctx.strokeStyle = s.color;
            ctx.lineWidth = (s.isCrit ? 12 : 8) * (1 - p * 0.4);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-len * 0.65, -len * 0.35);
            ctx.quadraticCurveTo(0, -len * 0.08, len * 0.65, len * 0.35);
            ctx.stroke();

            // Hot white core
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = (s.isCrit ? 4.5 : 3) * (1 - p * 0.4);
            ctx.beginPath();
            ctx.moveTo(-len * 0.55, -len * 0.28);
            ctx.quadraticCurveTo(0, -len * 0.05, len * 0.55, len * 0.28);
            ctx.stroke();

            // Cross-slash on Critical Hits!
            if (s.isCrit) {
                ctx.rotate(1.35);
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 7 * (1 - p * 0.4);
                ctx.beginPath();
                ctx.moveTo(-len * 0.5, -len * 0.22);
                ctx.quadraticCurveTo(0, 0, len * 0.5, len * 0.22);
                ctx.stroke();
            }

            // Impact shockwave ring
            ctx.strokeStyle = s.color;
            ctx.globalAlpha = alpha * 0.65;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, 18 + p * (s.isCrit ? 78 : 54), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 3. Monster Signature Fighting VFX (12 Unique Archetypes)
        for (let i = fxMonsterEffects.length - 1; i >= 0; i--) {
            const fx = fxMonsterEffects[i];
            fx.age += dt;
            const p = fx.age / fx.dur;
            if (p >= 1) { fxMonsterEffects.splice(i, 1); continue; }
            const alpha = Math.sin(p * Math.PI);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.lineCap = 'round';
            ctx.shadowColor = fx.color;
            ctx.shadowBlur = 18;

            if (fx.type === 'claw_rend') {
                // 3 parallel diagonal razor claw marks across Hunter
                ctx.translate(fx.tx, fx.ty);
                ctx.rotate(0.55);
                for (let c = -1; c <= 1; c++) {
                    const yOff = c * 22;
                    const len = 76 * Math.min(1, p * 2.2);
                    ctx.strokeStyle = fx.color;
                    ctx.lineWidth = 7 * (1 - p * 0.45);
                    ctx.beginPath();
                    ctx.moveTo(-len * 0.5, yOff - 8);
                    ctx.quadraticCurveTo(0, yOff + 6, len * 0.5, yOff - 4);
                    ctx.stroke();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2.4 * (1 - p * 0.45);
                    ctx.stroke();
                }
            } else if (fx.type === 'sonic_scream') {
                // Concentric sonic shockwaves traveling from monster to Hunter
                for (let r = 0; r < 4; r++) {
                    const rp = Math.max(0, Math.min(1, p * 1.35 - r * 0.14));
                    if (rp <= 0) continue;
                    const x = fx.sx + (fx.tx - fx.sx) * rp;
                    const y = fx.sy + (fx.ty - fx.sy) * rp;
                    ctx.strokeStyle = r % 2 === 0 ? fx.color : fx.color2;
                    ctx.lineWidth = 4.5 * (1 - rp * 0.5);
                    ctx.beginPath();
                    ctx.ellipse(x, y, 14 + rp * 34, 24 + rp * 54, 0, Math.PI * 0.55, Math.PI * 1.45);
                    ctx.stroke();
                }
            } else if (fx.type === 'water_surge') {
                // Crashing tidal wave & spiraling abyssal jets
                const waveX = fx.sx + (fx.tx - fx.sx) * Math.min(1, p * 1.3);
                for (let w = 0; w < 3; w++) {
                    ctx.strokeStyle = w === 1 ? '#ffffff' : (w === 0 ? fx.color : fx.color2);
                    ctx.lineWidth = w === 1 ? 3 : 8;
                    ctx.beginPath();
                    for (let step = 0; step <= 14; step++) {
                        const t = step / 14;
                        const px = fx.sx + (waveX - fx.sx) * t;
                        const py = fx.sy + (fx.ty - fx.sy) * t + Math.sin(t * 10 - p * 14 + w * 2) * (16 + w * 7);
                        if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.stroke();
                }
                ctx.fillStyle = fx.color;
                ctx.globalAlpha = alpha * 0.55;
                ctx.beginPath();
                ctx.arc(waveX, fx.ty, 24 + p * 36, 0, Math.PI * 2);
                ctx.fill();
            } else if (fx.type === 'hellfire_breath') {
                // Roaring molten fireball stream & flame cone
                for (let f = 0; f < 9; f++) {
                    const fp = Math.max(0, Math.min(1, p * 1.45 - f * 0.06));
                    const x = fx.sx + (fx.tx - fx.sx) * fp;
                    const y = fx.sy + (fx.ty - fx.sy) * fp + Math.sin(f * 3.1 + p * 16) * (10 + fp * 22);
                    const rad = (10 + fp * 24) * (1 - fp * 0.25);
                    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
                    grad.addColorStop(0, '#ffffff');
                    grad.addColorStop(0.4, fx.color2);
                    grad.addColorStop(1, 'rgba(239,68,68,0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(x, y, rad, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (fx.type === 'lightning_bolt') {
                // Jagged sky-to-ground branching lightning bolt on Hunter
                ctx.strokeStyle = fx.color;
                ctx.lineWidth = 8 * (1 - p * 0.4);
                ctx.beginPath();
                let lx = fx.tx + Math.sin(fx.seed) * 18;
                let ly = 0;
                ctx.moveTo(lx, ly);
                for (let seg = 1; seg <= 7; seg++) {
                    lx = fx.tx + Math.sin(seg * 4.7 + fx.seed + Math.floor(p * 12)) * 28;
                    ly = (fx.ty + 22) * (seg / 7);
                    ctx.lineTo(lx, ly);
                }
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.stroke();
                // Ground electric burst ring
                ctx.strokeStyle = fx.color2;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(fx.tx, fx.ty + 24, 18 + p * 58, 8 + p * 20, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (fx.type === 'phantom_blink') {
                // Shadow smoke vortex + dual spectral cross-slashes
                ctx.fillStyle = fx.color;
                ctx.globalAlpha = alpha * 0.35;
                ctx.beginPath();
                ctx.arc(fx.tx, fx.ty, 30 + p * 44, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = alpha;
                ctx.translate(fx.tx, fx.ty);
                for (const ang of [-0.75, 0.75]) {
                    ctx.save();
                    ctx.rotate(ang);
                    ctx.strokeStyle = fx.color;
                    ctx.lineWidth = 9 * (1 - p * 0.4);
                    ctx.beginPath();
                    ctx.moveTo(-62, -10); ctx.quadraticCurveTo(0, 12, 62, -10);
                    ctx.stroke();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 3;
                    ctx.stroke();
                    ctx.restore();
                }
            } else if (fx.type === 'earth_quake') {
                // Jagged glowing ground fissure racing across the cobblestones
                const groundY = H * 0.78;
                const reachX = fx.sx + (fx.tx - fx.sx) * Math.min(1, p * 1.45);
                ctx.strokeStyle = fx.color;
                ctx.lineWidth = 7;
                ctx.beginPath();
                ctx.moveTo(fx.sx, groundY);
                for (let k = 1; k <= 8; k++) {
                    const t = k / 8;
                    ctx.lineTo(fx.sx + (reachX - fx.sx) * t, groundY + (k % 2 === 0 ? -12 : 10));
                }
                ctx.stroke();
                // Upward rock eruption pillar at Hunter
                if (p > 0.3) {
                    const ep = (p - 0.3) / 0.7;
                    ctx.fillStyle = fx.color2;
                    ctx.beginPath();
                    ctx.moveTo(fx.tx - 28, groundY);
                    ctx.lineTo(fx.tx, groundY - 88 * Math.sin(ep * Math.PI));
                    ctx.lineTo(fx.tx + 28, groundY);
                    ctx.closePath();
                    ctx.fill();
                }
            } else if (fx.type === 'frost_barrage') {
                // Razor crystalline ice lances hurtling across the arena
                for (let s = -1; s <= 1; s++) {
                    const sp = Math.max(0, Math.min(1, p * 1.4 - (s + 1) * 0.08));
                    const x = fx.sx + (fx.tx - fx.sx) * sp;
                    const y = fx.sy + (fx.ty - fx.sy) * sp + s * 24;
                    ctx.fillStyle = fx.color;
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(x - 30, y);
                    ctx.lineTo(x + 12, y - 9);
                    ctx.lineTo(x + 26, y);
                    ctx.lineTo(x + 12, y + 9);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }
            } else if (fx.type === 'venom_spit') {
                // Toxic acid orbs arcing into a splashing venom burst
                for (let v = 0; v < 5; v++) {
                    const vp = Math.max(0, Math.min(1, p * 1.45 - v * 0.08));
                    const x = fx.sx + (fx.tx - fx.sx) * vp;
                    const arc = Math.sin(vp * Math.PI) * -48;
                    const y = fx.sy + (fx.ty - fx.sy) * vp + arc + (v - 2) * 8;
                    ctx.fillStyle = v % 2 === 0 ? fx.color : fx.color2;
                    ctx.beginPath();
                    ctx.arc(x, y, 8 + (1 - vp) * 4, 0, Math.PI * 2);
                    ctx.fill();
                }
                if (p > 0.45) {
                    ctx.strokeStyle = fx.color;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(fx.tx, fx.ty, 16 + (p - 0.45) * 90, 0, Math.PI * 2);
                    ctx.stroke();
                }
            } else if (fx.type === 'sky_dive') {
                // Sweeping golden/crimson wind-gust dive streaks from top-right to Hunter
                for (let g = -1; g <= 1; g++) {
                    ctx.strokeStyle = g === 0 ? '#ffffff' : fx.color;
                    ctx.lineWidth = g === 0 ? 5 : 8;
                    ctx.beginPath();
                    ctx.moveTo(fx.sx + 40 + g * 18, 12 + g * 14);
                    ctx.quadraticCurveTo(W * 0.52, H * 0.25 + g * 18, fx.tx - 15 + g * 14, fx.ty + 18);
                    ctx.stroke();
                }
            } else if (fx.type === 'void_beam') {
                // Massive pulsing cosmic laser beam across the arena
                const beamW = (24 + Math.sin(p * 24) * 6) * Math.sin(p * Math.PI);
                ctx.strokeStyle = fx.color;
                ctx.lineWidth = Math.max(2, beamW);
                ctx.beginPath();
                ctx.moveTo(fx.sx, fx.sy);
                ctx.lineTo(fx.tx - 40, fx.ty);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = Math.max(1, beamW * 0.42);
                ctx.stroke();
                // Origin charge orb + impact flare
                ctx.fillStyle = fx.color2;
                ctx.beginPath(); ctx.arc(fx.sx, fx.sy, beamW * 0.7, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(fx.tx, fx.ty, beamW * 0.9, 0, Math.PI * 2); ctx.fill();
            } else {
                // horned_charge: kinetic impact rings & speed streaks
                for (let k = -1; k <= 1; k++) {
                    ctx.strokeStyle = k === 0 ? '#ffffff' : fx.color;
                    ctx.lineWidth = 5;
                    ctx.beginPath();
                    ctx.moveTo(fx.sx, fx.ty + k * 18);
                    ctx.lineTo(fx.tx, fx.ty + k * 18);
                    ctx.stroke();
                }
                ctx.strokeStyle = fx.color2;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(fx.tx, fx.ty, 16 + p * 56, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 4. Flying impact sparks
        for (let i = fxSparks.length - 1; i >= 0; i--) {
            const sp = fxSparks[i];
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 320 * dt;
            sp.life -= dt * 2.4;
            if (sp.life <= 0) { fxSparks.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = Math.max(0, sp.life);
            ctx.fillStyle = sp.color;
            ctx.shadowColor = sp.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    };
    fxRaf = requestAnimationFrame(tick);
}

// ==========================================
// HELPERS: WEAPON LOOKUP & FLOATING TEXT
// ==========================================
function getEquippedWeaponStats() {
    if (typeof window.resolveEquippedWeapon === 'function') {
        return window.resolveEquippedWeapon();
    }
    const eq = (window.playerData && window.playerData.equipped) ? window.playerData.equipped : {};
    const wId = eq.weapon || 'w_01';
    let wpn = null;
    if (typeof weaponDatabase !== 'undefined' && Array.isArray(weaponDatabase)) {
        wpn = weaponDatabase.find(w => w.id === wId);
    }
    if (!wpn && Array.isArray(window.gameWeapons)) {
        wpn = window.gameWeapons.find(w => w.id === wId);
    }
    const rarity = String((wpn && wpn.rarity) || 'Common');
    const glowMap = {
        common: '#94a3b8', uncommon: '#34d399', rare: '#38bdf8',
        epic: '#c084fc', legendary: '#fde047', mythic: '#ff0055', secret: '#ff0055',
    };
    return {
        id: wId,
        name: (wpn && wpn.name) || 'Kitchen Knife',
        rarity,
        atk: Number((wpn && (wpn.atk || wpn.damage)) || 3),
        imgSrc: (wpn && wpn.image) || 'gear/knife.png',
        cssFilter: (wpn && wpn.cssFilter && wpn.cssFilter !== 'none') ? wpn.cssFilter : 'none',
        glow: glowMap[rarity.toLowerCase()] || '#38bdf8',
    };
}

function getWeaponCritChance(rarity) {
    return {
        common: 0.10,
        uncommon: 0.15,
        rare: 0.20,
        epic: 0.26,
        legendary: 0.34,
        mythic: 0.42,
        secret: 0.42,
    }[String(rarity || 'common').toLowerCase()] || 0.12;
}

function spawnFloatingText(targetEl, text, color = "#ffffff", fontSize = "1.35rem") {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const floatEl = document.createElement('div');
    floatEl.className = 'floating-combat-text';
    floatEl.innerText = text;
    floatEl.style.color = color;
    floatEl.style.fontSize = fontSize;
    floatEl.style.left = `${rect.left + rect.width / 2}px`;
    floatEl.style.top = `${rect.top + 18}px`;
    document.body.appendChild(floatEl);
    setTimeout(() => { floatEl.remove(); }, 1100);
}

function shakeBattleArena() {
    const arena = document.getElementById('arenaField') || document.getElementById('battleModal');
    if (!arena) return;
    arena.classList.remove('screen-shake');
    void arena.offsetWidth;
    arena.classList.add('screen-shake');
    setTimeout(() => arena.classList.remove('screen-shake'), 440);
}

// ==========================================
// BATTLE INITIALIZATION
// ==========================================
window.initBattle = function (creature) {
    window.currentWildCreature = creature;
    window.battleBusy = false;
    window.battleTurnCount = 0;
    window.perfectParryCount = 0;

    const wildLvl = creature.level || 1;
    let wildStats = (typeof window.calculateEntityStats === 'function')
        ? window.calculateEntityStats(creature)
        : { maxHp: 60 + (wildLvl - 1) * 20, atk: 14, def: 10 };

    if (creature && creature.shiny) {
        wildStats.atk *= 1.3;
        wildStats.def *= 1.3;
        wildStats.maxHp = Math.floor(wildStats.maxHp * 1.3);
    }

    window.maxWildHp = wildStats.maxHp;
    window.wildHp = window.maxWildHp;

    const hunterLvl = (playerData && (playerData.accountLevel || playerData.accLvl))
        ? (playerData.accountLevel || playerData.accLvl)
        : 1;
    const compBonus = (typeof window.getCompanionBonus === 'function') ? window.getCompanionBonus() : { atkBonus: 0, hpBonus: 0, name: null };
    window.maxPlayerHp = 100 + (hunterLvl * 25) + (compBonus.hpBonus || 0);
    window.playerHp = window.maxPlayerHp;

    const wElem = creature.element || 'spectral';
    const wInfo = window.getElementInfo ? window.getElementInfo(wElem) : { name: wElem, color: "#38bdf8" };

    // Clean Header (zero emojis)
    const wildNameEl = document.getElementById('wildName');
    if (wildNameEl) {
        wildNameEl.innerHTML = `${creature.shiny ? 'SHINY ' : ''}${creature.name.toUpperCase()} <span style="font-size:0.85rem;color:#cbd5e1;">LVL ${wildLvl}</span> <span style="color:${wInfo.color}; background: rgba(0,0,0,0.65); border: 1px solid ${wInfo.color}; padding: 2px 9px; border-radius: 999px; font-size: 0.72rem; vertical-align: middle;">${String(wInfo.name || wElem).toUpperCase()}</span>`;
    }

    const wildRarityEl = document.getElementById('wildRarity');
    if (wildRarityEl) {
        wildRarityEl.innerText = `RARITY: ${(creature.rarity || 'common').toUpperCase()}${creature.shiny ? ' [SHINY]' : ''}`;
    }

    const wildBadgeName = document.getElementById('wildBadgeName');
    if (wildBadgeName) {
        wildBadgeName.innerText = creature.name.toUpperCase();
        wildBadgeName.style.color = '#fda4af';
    }

    // Wild Beast Visuals (with monster-specific idle stance!)
    const monsterProfile = getMonsterCombatProfile(creature);
    const wildCardContainer = document.getElementById('wildCardContainer');
    if (wildCardContainer) {
        wildCardContainer.style.background = 'transparent';
        wildCardContainer.style.border = 'none';
        wildCardContainer.innerHTML = `
            <div id="wildFighterInner" class="${monsterProfile.idle}">
                <img src="${creature.image || ''}" style="max-width: 100%; max-height: 100%; object-fit: contain; filter: drop-shadow(0px 10px 18px rgba(0,0,0,0.92));" onerror="this.style.display='none';">
            </div>
        `;
    }

    // Remove legacy SP bar if present from an earlier session
    const oldSp = document.getElementById('playerSpContainer');
    if (oldSp) oldSp.remove();

    updateHunterFighterDisplay();
    updateHpBars();
    renderSimpleBattleControls();

    const wpn = getEquippedWeaponStats();
    const battleLog = document.getElementById('battleLog');
    if (battleLog) {
        battleLog.innerText = `A wild ${creature.name} (Lvl ${wildLvl}) appeared! Strike with your ${wpn.name}.`;
    }

    // Staggered entrance animations
    const wildEl = document.getElementById('wildCombatant');
    const playerEl = document.getElementById('playerCombatant');
    if (wildEl) {
        wildEl.style.opacity = '0';
        setTimeout(() => {
            wildEl.style.opacity = '1';
            wildEl.classList.add('entrance-monster');
            setTimeout(() => wildEl.classList.remove('entrance-monster'), 600);
        }, 80);
    }
    if (playerEl) {
        playerEl.style.opacity = '0';
        setTimeout(() => {
            playerEl.style.opacity = '1';
            playerEl.classList.add('entrance-player');
            setTimeout(() => playerEl.classList.remove('entrance-player'), 600);
        }, 200);
    }

    // Start 60fps arena particle & slash canvas
    fxSlashes = [];
    fxSparks = [];
    fxMonsterEffects = [];
    fxEmbers = [];
    setTimeout(() => {
        ensureBattleFxCanvas();
        startBattleFxLoop();
    }, 40);
    BattleSFX.playEncounter();
    const sfxBtn = document.getElementById('battleSfxBtn');
    if (sfxBtn) sfxBtn.innerText = BattleSFX.isEnabled() ? 'SFX: ON' : 'SFX: OFF';
};

// Renders the exact AQW skeletal puppet Hunter in the Battle Scene
function updateHunterFighterDisplay() {
    const playerCardContainer = document.getElementById('playerCardContainer');
    if (playerCardContainer) {
        playerCardContainer.style.background = 'transparent';
        playerCardContainer.style.border = 'none';
        let hunterHtml = typeof window.getHunterDollHtml === 'function' ? window.getHunterDollHtml(1.02) : '';
        playerCardContainer.innerHTML = `
            <div class="battle-float" style="display: flex; justify-content: center; align-items: flex-end; position: relative;">
                ${hunterHtml}
            </div>
        `;
    }

    const fighterNameEl = document.getElementById('myFighterName');
    if (fighterNameEl) {
        const username = (playerData && playerData.username) ? playerData.username.toUpperCase() : 'HUNTER';
        const lvl = (playerData && (playerData.accountLevel || playerData.accLvl)) ? (playerData.accountLevel || playerData.accLvl) : 1;
        fighterNameEl.innerHTML = `<span style="color: #38bdf8; font-weight: 900;">${username}</span> <span style="color:#94a3b8;">LVL ${lvl}</span>`;
    }
}

// Update Clean HP Bars
function updateHpBars() {
    const wildPercent = Math.max(0, (window.wildHp / window.maxWildHp) * 100);
    const playerPercent = Math.max(0, (window.playerHp / window.maxPlayerHp) * 100);

    const wildHpBar = document.getElementById('wildHpBar');
    if (wildHpBar) {
        wildHpBar.style.width = wildPercent + '%';
        wildHpBar.style.background = wildPercent <= 50
            ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
            : 'linear-gradient(90deg, #e11d48, #ff0055)';
    }
    const wildHpText = document.getElementById('wildHpText');
    if (wildHpText) wildHpText.innerText = `${Math.ceil(window.wildHp)} / ${window.maxWildHp} HP`;

    const myHpBar = document.getElementById('myHpBar');
    if (myHpBar) {
        myHpBar.style.width = playerPercent + '%';
        myHpBar.style.background = playerPercent <= 30
            ? 'linear-gradient(90deg, #ef4444, #f97316)'
            : 'linear-gradient(90deg, #10b981, #34d399)';
    }
    const myHpText = document.getElementById('myHpText');
    if (myHpText) myHpText.innerText = `${Math.ceil(window.playerHp)} / ${window.maxPlayerHp} HP`;
}

// ==========================================
// SIMPLE, CLEAN BATTLE CONTROLS
// ==========================================
const SOUL_TRAPS = {
    iron:   { key: 'iron',   name: 'Iron Soul Trap',       short: 'IRON TRAP',      mult: 1.0,  guaranteed: false, color: '#94a3b8' },
    silver: { key: 'silver', name: 'Silver Ghost Lantern', short: 'SILVER LANTERN', mult: 2.2,  guaranteed: false, color: '#38bdf8' },
    void:   { key: 'void',   name: 'Master Void Seal',     short: 'VOID SEAL',      mult: 99.0, guaranteed: true,  color: '#c084fc' },
};

function getPlayerTraps() {
    if (window.playerData) {
        if (!window.playerData.traps) window.playerData.traps = { iron: 5, silver: 1, void: 0 };
        return window.playerData.traps;
    }
    return { iron: 5, silver: 1, void: 0 };
}

function getTrapCatchChance(trapKey) {
    const trap = SOUL_TRAPS[trapKey] || SOUL_TRAPS.iron;
    if (trap.guaranteed) return 1.0;
    const rarity = String((window.currentWildCreature && window.currentWildCreature.rarity) || 'common').toLowerCase();
    const baseByRarity = { common: 0.52, uncommon: 0.36, rare: 0.22, epic: 0.12, secret: 0.06 }[rarity] || 0.40;
    const hpRatio = Math.max(0, Math.min(1, (window.wildHp || 0) / Math.max(1, window.maxWildHp || 1)));
    // Lower HP dramatically boosts catch chance (up to 1.85x at 0 HP!)
    const hpBonus = 1 + (1 - hpRatio) * 0.85;
    return Math.max(0.08, Math.min(0.96, baseByRarity * trap.mult * hpBonus));
}

function renderSimpleBattleControls() {
    const actionContainer = document.getElementById('battleActionsContainer') || document.querySelector('.battle-actions');
    if (!actionContainer) return;

    const wpn = getEquippedWeaponStats();
    const compBonus = (typeof window.getCompanionBonus === 'function') ? window.getCompanionBonus() : { atkBonus: 0, hpBonus: 0, name: null };
    const potions = (playerData && playerData.revivePotions) || 0;
    const traps = getPlayerTraps();
    const totalTraps = (traps.iron || 0) + (traps.silver || 0) + (traps.void || 0);
    const canContain = (window.wildHp <= window.maxWildHp * 0.50) || (window.wildHp <= 0);
    const strikeDisabled = window.battleBusy || window.wildHp <= 0 || window.playerHp <= 0;

    // Auto-open the Trap Selector when beast hits 0 HP so capturing is 1 click!
    if (window.wildHp <= 0 && !window.battleBusy) window.trapPickerOpen = true;
    if (!canContain) window.trapPickerOpen = false;

    const trapPickerHtml = (window.trapPickerOpen && canContain) ? `
        <div class="trap-picker-grid">
            ${['iron', 'silver', 'void'].map(k => {
                const t = SOUL_TRAPS[k];
                const qty = traps[k] || 0;
                const pct = Math.round(getTrapCatchChance(k) * 100);
                return `
                    <button class="trap-pick-btn" style="--trap-col:${t.color};" onclick="throwSoulTrap('${k}')" ${qty <= 0 || window.battleBusy ? 'disabled' : ''}>
                        <div style="font-size:0.72rem; font-weight:900; color:${t.color}; letter-spacing:0.5px;">${t.short}</div>
                        <div style="font-size:0.9rem; font-weight:900; color:#fff; margin:3px 0;">x${qty}</div>
                        <div style="font-size:0.65rem; color:#cbd5e1;">${t.guaranteed ? '100% LOCK' : `${pct}% CATCH`}</div>
                    </button>
                `;
            }).join('')}
        </div>
    ` : '';

    actionContainer.innerHTML = `
        ${trapPickerHtml}
        <button id="strikeBeastBtn" class="strike-primary-btn" onclick="executeWeaponStrike()"
            style="--wpn-glow: ${wpn.glow};" ${strikeDisabled ? 'disabled' : ''}>
            <div style="display:flex; align-items:center; gap:12px; text-align:left;">
                <div class="strike-wpn-thumb">
                    <img src="${wpn.imgSrc}" style="filter:${wpn.cssFilter};" alt="${wpn.name}">
                </div>
                <div>
                    <div style="font-size:1.05rem; font-weight:900; letter-spacing:1.2px; color:#ffffff;">
                        ${window.wildHp <= 0 ? 'BEAST WEAKENED — PICK A SOUL TRAP ABOVE' : 'STRIKE BEAST'}
                    </div>
                    <div style="font-size:0.74rem; color:#cbd5e1; margin-top:2px;">
                        ${wpn.name.toUpperCase()} <span style="color:${wpn.glow}; font-weight:900;">[${wpn.rarity.toUpperCase()}]</span>
                    </div>
                </div>
            </div>
            <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:0.65rem; color:#94a3b8; letter-spacing:1px;">TOTAL ATK</div>
                <div style="font-size:1.25rem; font-weight:900; color:${wpn.glow};">+${wpn.atk + (compBonus.atkBonus || 0)}</div>
                ${compBonus.name ? `<div style="font-size:0.6rem; color:#34d399;">+${compBonus.atkBonus} ${compBonus.name.toUpperCase()}</div>` : ''}
            </div>
        </button>

        <div class="battle-sub-row">
            <button class="battle-util-btn" onclick="usePotionInBattle()" style="
                background: linear-gradient(135deg, #0f1f26, #132a33);
                color: #38bdf8;
                border: 1.5px solid #38bdf8;" ${potions <= 0 || window.battleBusy ? 'disabled' : ''}>
                HEAL POTION (${potions})
            </button>
            <button class="battle-util-btn ${canContain ? 'capture-ready-btn' : ''}" onclick="toggleSoulTrapPicker()" style="
                background: ${canContain ? 'linear-gradient(135deg, #064e3b, #059669)' : 'linear-gradient(135deg, #11131a, #171923)'};
                color: ${canContain ? '#ecfdf5' : '#64748b'};
                border: 1.5px solid ${canContain ? '#34d399' : '#334155'};" ${!canContain || window.battleBusy ? 'disabled' : ''}>
                ${canContain ? (window.trapPickerOpen ? 'HIDE SOUL TRAPS' : `THROW SOUL TRAP (${totalTraps})`) : 'CAPTURE (WEAKEN BELOW 50% HP)'}
            </button>
        </div>
    `;
}
window.renderTacticalBattleMenu = renderSimpleBattleControls;

window.toggleSoulTrapPicker = function () {
    if (window.battleBusy) return;
    const canContain = (window.wildHp <= window.maxWildHp * 0.50) || (window.wildHp <= 0);
    if (!canContain) return;
    window.trapPickerOpen = !window.trapPickerOpen;
    renderSimpleBattleControls();
};

// In-Battle Heal Potion
window.usePotionInBattle = function () {
    if (window.battleBusy) return;
    if (!playerData || (playerData.revivePotions || 0) <= 0) {
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `No potions left! Buy more in the Shop.`;
        return;
    }
    playerData.revivePotions--;
    window.playerHp = window.maxPlayerHp;
    BattleSFX.playHeal();
    updateHpBars();
    renderSimpleBattleControls();
    spawnFloatingText(document.getElementById('playerCombatant'), "FULL HP RESTORED", "#34d399", "1.15rem");
    const battleLog = document.getElementById('battleLog');
    if (battleLog) battleLog.innerText = `Used a Heal Potion and restored full HP!`;
    if (typeof window.saveGameData === 'function') window.saveGameData();
};

// ==========================================
// DIRECT WEAPON STRIKE (BETTER WEAPON = MORE DAMAGE)
// ==========================================
window.executeWeaponStrike = function () {
    if (window.battleBusy) return;
    if (window.playerHp <= 0) {
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `You collapsed! Use a Heal Potion or Flee.`;
        return;
    }
    if (window.wildHp <= 0) {
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `Beast weakened! Click CAPTURE BEAST to trap it.`;
        return;
    }

    window.battleBusy = true;
    window.battleTurnCount++;
    renderSimpleBattleControls();

    const wpn = getEquippedWeaponStats();
    const hunterLvl = (playerData && (playerData.accountLevel || playerData.accLvl))
        ? (playerData.accountLevel || playerData.accLvl)
        : 1;
    const wStats = (typeof window.calculateEntityStats === 'function')
        ? window.calculateEntityStats(window.currentWildCreature)
        : { atk: 12, def: 8 };

    // Weapon ATK + Active Companion ATK Bonus scale damage directly!
    const compBonus = (typeof window.getCompanionBonus === 'function') ? window.getCompanionBonus() : { atkBonus: 0 };
    const rawPower = 8 + (hunterLvl * 3) + (wpn.atk * 1.85) + (compBonus.atkBonus || 0);
    if (typeof window.recordChallengeProgress === 'function') window.recordChallengeProgress('strike');
    const variance = 0.90 + Math.random() * 0.22;
    const isCrit = Math.random() < getWeaponCritChance(wpn.rarity);
    const critMult = isCrit ? 1.65 : 1.0;
    const finalDmg = Math.max(4, Math.floor((rawPower * variance * critMult) - (wStats.def * 0.18)));

    const field = document.getElementById('arenaField');
    const playerCombatant = document.getElementById('playerCombatant');
    const wildCombatant = document.getElementById('wildCombatant');
    const wildInner = document.getElementById('wildFighterInner');

    // Compute exact horizontal dash distance right up to the beast
    if (field && playerCombatant && wildCombatant) {
        const pRect = playerCombatant.getBoundingClientRect();
        const wRect = wildCombatant.getBoundingClientRect();
        const dashDist = Math.max(90, Math.min(340, (wRect.left - pRect.left) - 70));
        playerCombatant.style.setProperty('--dash-x', `${dashDist}px`);
    }

    // 1. Hunter dashes across the arena & swings his equipped weapon
    if (playerCombatant) {
        playerCombatant.classList.remove('hunter-dash');
        void playerCombatant.offsetWidth;
        playerCombatant.classList.add('hunter-dash');
        setTimeout(() => playerCombatant.classList.remove('hunter-dash'), 580);
    }
    setTimeout(() => {
        if (typeof window.triggerBattleSlash === 'function') window.triggerBattleSlash();
    }, 110);

    // 2. Impact moment on the beast (slash arc, sparks, knockback, shake, HP drop)
    setTimeout(() => {
        window.wildHp = Math.max(0, window.wildHp - finalDmg);
        updateHpBars();

        BattleSFX.playSwordSlash(isCrit);
        spawnBattleSlashVfx('wild', isCrit ? '#fde047' : wpn.glow, isCrit);
        shakeBattleArena();

        if (wildInner) {
            wildInner.classList.remove('monster-flinch');
            void wildInner.offsetWidth;
            wildInner.classList.add('monster-flinch');
            setTimeout(() => wildInner.classList.remove('monster-flinch'), 440);
        }

        spawnFloatingText(
            wildInner || wildCombatant,
            isCrit ? `CRIT! -${finalDmg}` : `-${finalDmg}`,
            isCrit ? '#fde047' : wpn.glow,
            isCrit ? '1.8rem' : '1.4rem'
        );

        const battleLog = document.getElementById('battleLog');
        if (window.wildHp <= 0) {
            if (battleLog) battleLog.innerText = `${wpn.name} dealt ${finalDmg} damage! The beast is weakened — CAPTURE IT NOW!`;
            window.battleBusy = false;
            renderSimpleBattleControls();
            return;
        }

        if (battleLog) {
            battleLog.innerText = isCrit
                ? `CRITICAL HIT! ${wpn.name} slashed for ${finalDmg} damage!`
                : `Struck with ${wpn.name} for ${finalDmg} damage!`;
        }

        setTimeout(triggerEnemyTurnWithParry, 520);
    }, 235);
};
window.executeTacticalMove = window.executeWeaponStrike;

// ==========================================
// BEAST COUNTER-ATTACK & OPTIONAL PARRY
// ==========================================
function triggerEnemyTurnWithParry() {
    if (window.wildHp <= 0 || window.playerHp <= 0) {
        window.battleBusy = false;
        renderSimpleBattleControls();
        return;
    }

    const battleLog = document.getElementById('battleLog');
    if (battleLog) battleLog.innerText = `INCOMING ATTACK! TAP OR PRESS SPACE TO PARRY!`;

    const playerCombatant = document.getElementById('playerCombatant');
    if (!playerCombatant) {
        window.battleBusy = false;
        renderSimpleBattleControls();
        return;
    }

    const existing = document.getElementById('parryRingContainer');
    if (existing) existing.remove();

    window.isParryWindowActive = true;
    window.parryStartTime = Date.now();
    window.parryResolved = false;
    const ringContainer = document.createElement('div');
    ringContainer.id = 'parryRingContainer';
    ringContainer.style.cssText = `position: absolute; top: 42%; left: 50%; width: 0; height: 0; z-index: 999;`;
    ringContainer.innerHTML = `
        <div class="parry-target-center"></div>
        <div class="parry-shrinking-ring"></div>
        <div style="position: absolute; top: 44px; left: -75px; width: 150px; text-align: center; font-size: 0.78rem; font-weight: 900; color: #38bdf8; text-shadow: 0 2px 6px #000; pointer-events: none; font-family: monospace;">
            PARRY (TAP / SPACE)
        </div>
    `;

    const tapParryOverlay = document.createElement('div');
    tapParryOverlay.id = 'tapParryOverlay';
    tapParryOverlay.style.cssText = `position: fixed; inset: 0; z-index: 99998; cursor: pointer; background: transparent;`;
    tapParryOverlay.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (typeof window.onParryAction === 'function') window.onParryAction();
    }, { passive: false });
    tapParryOverlay.addEventListener('click', () => {
        if (typeof window.onParryAction === 'function') window.onParryAction();
    });
    document.body.appendChild(tapParryOverlay);
    playerCombatant.appendChild(ringContainer);

    const resolveParryAttempt = () => {
        if (!window.isParryWindowActive || window.parryResolved) return;
        window.parryResolved = true;
        const delta = Date.now() - window.parryStartTime;
        if (delta >= 620 && delta <= 880) handleParrySuccess('perfect');
        else if (delta >= 440 && delta <= 940) handleParrySuccess('good');
        else handleParrySuccess('miss');
    };

    window.onParryAction = resolveParryAttempt;

    setTimeout(() => {
        if (window.isParryWindowActive && !window.parryResolved) {
            window.parryResolved = true;
            handleParrySuccess('miss');
        }
        const overlay = document.getElementById('tapParryOverlay');
        if (overlay) overlay.remove();
    }, 880);
}

window.addEventListener('keydown', (e) => {
    const modal = document.getElementById('battleModal');
    if (!modal || modal.style.display === 'none') return;
    if (e.code === 'Space' && window.isParryWindowActive) {
        e.preventDefault();
        if (typeof window.onParryAction === 'function') window.onParryAction();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !window.battleBusy && window.wildHp > 0 && window.playerHp > 0) {
        e.preventDefault();
        window.executeWeaponStrike();
    }
});

function handleParrySuccess(result) {
    window.isParryWindowActive = false;
    const ring = document.getElementById('parryRingContainer');
    if (ring) ring.remove();
    const overlay = document.getElementById('tapParryOverlay');
    if (overlay) overlay.remove();

    const playerCombatant = document.getElementById('playerCombatant');
    const wildCombatant = document.getElementById('wildCombatant');
    const wildInner = document.getElementById('wildFighterInner');
    const pInner = document.getElementById('playerFighterInner');

    // Play this monster's unique choreographed fighting animation + signature VFX!
    const monsterProfile = getMonsterCombatProfile(window.currentWildCreature);
    if (playerCombatant && wildCombatant) {
        const pRect = playerCombatant.getBoundingClientRect();
        const wRect = wildCombatant.getBoundingClientRect();
        const lungeDist = Math.max(90, Math.min(340, (wRect.left - pRect.left) - 70));
        wildCombatant.style.setProperty('--lunge-x', `-${lungeDist}px`);
        const allAnimClasses = [
            'beast-lunge', 'beast-anim-lunge', 'beast-anim-sonic', 'beast-anim-blink',
            'beast-anim-slam', 'beast-anim-skydive', 'beast-anim-beam', 'beast-anim-charge', 'beast-anim-coil'
        ];
        wildCombatant.classList.remove(...allAnimClasses);
        void wildCombatant.offsetWidth;
        wildCombatant.classList.add(monsterProfile.anim);
        setTimeout(() => wildCombatant.classList.remove(monsterProfile.anim), 680);
    }

    const wStats = (typeof window.calculateEntityStats === 'function')
        ? window.calculateEntityStats(window.currentWildCreature)
        : { atk: 14, def: 10 };
    const enemyDmg = Math.max(4, Math.floor(wStats.atk * (0.8 + Math.random() * 0.35)));
    const wpn = getEquippedWeaponStats();

    setTimeout(() => {
        if (result === 'perfect') {
            window.perfectParryCount++;
            BattleSFX.playParry();
            if (typeof window.triggerBattleSlash === 'function') window.triggerBattleSlash();
            spawnBattleSlashVfx('wild', '#fde047', true);
            const counterDmg = Math.max(12, Math.floor(wpn.atk * 1.35 + 10));
            window.wildHp = Math.max(0, window.wildHp - counterDmg);
            spawnFloatingText(playerCombatant, "PERFECT PARRY!", "#34d399", "1.25rem");
            spawnFloatingText(wildInner || wildCombatant, `COUNTER -${counterDmg}`, "#fde047", "1.35rem");
            if (wildInner) {
                wildInner.classList.remove('monster-flinch');
                void wildInner.offsetWidth;
                wildInner.classList.add('monster-flinch');
                setTimeout(() => wildInner.classList.remove('monster-flinch'), 420);
            }
            const battleLog = document.getElementById('battleLog');
            if (battleLog) {
                battleLog.innerText = window.wildHp <= 0
                    ? `PERFECT PARRY deflected ${monsterProfile.move} for ${counterDmg}! Beast weakened — CAPTURE IT NOW!`
                    : `PERFECT PARRY! Deflected ${monsterProfile.move} and counter-slashed for ${counterDmg} damage!`;
            }
        } else if (result === 'good') {
            const reducedDmg = Math.floor(enemyDmg * 0.45);
            applyDamageToHunter(reducedDmg);
            BattleSFX.playBlock();
            spawnMonsterSignatureVfx(monsterProfile);
            spawnFloatingText(playerCombatant, `BLOCKED -${reducedDmg}`, "#e2e8f0", "1.15rem");
            const battleLog = document.getElementById('battleLog');
            if (battleLog) battleLog.innerText = `Blocked ${window.currentWildCreature.name}'s ${monsterProfile.move}! (-${reducedDmg} HP)`;
        } else {
            applyDamageToHunter(enemyDmg);
            BattleSFX.playMonsterAttack(monsterProfile.vfx);
            BattleSFX.playHunterHit();
            spawnMonsterSignatureVfx(monsterProfile);
            shakeBattleArena();
            if (pInner) {
                pInner.classList.remove('hunter-hit');
                void pInner.offsetWidth;
                pInner.classList.add('hunter-hit');
                setTimeout(() => pInner.classList.remove('hunter-hit'), 440);
            }
            spawnFloatingText(playerCombatant, `-${enemyDmg}`, monsterProfile.color || "#ff0055", "1.4rem");
            const battleLog = document.getElementById('battleLog');
            if (battleLog && window.playerHp > 0) {
                battleLog.innerText = `${window.currentWildCreature.name} unleashed ${monsterProfile.move} for ${enemyDmg} damage!`;
            }
        }

        updateHpBars();
        window.battleBusy = false;
        renderSimpleBattleControls();
    }, 220);
}

function applyDamageToHunter(dmg) {
    window.playerHp -= dmg;
    if (window.playerHp <= 0) {
        window.playerHp = 0;
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `COLLAPSED! Use a Heal Potion or Flee the encounter.`;
    }
}

// ==========================================
// TIERED SOUL TRAP THROW & 3-SHAKE CAPTURE
// ==========================================
window.throwSoulTrap = function (trapKey = 'iron') {
    if (window.battleBusy || !window.currentWildCreature) return;
    const canContain = (window.wildHp <= window.maxWildHp * 0.50) || (window.wildHp <= 0);
    if (!canContain) {
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `Beast is too strong! Weaken it below 50% HP first.`;
        return;
    }

    const trap = SOUL_TRAPS[trapKey] || SOUL_TRAPS.iron;
    const traps = getPlayerTraps();
    if ((traps[trap.key] || 0) <= 0) {
        const battleLog = document.getElementById('battleLog');
        if (battleLog) battleLog.innerText = `Out of ${trap.name}s! Buy more in the Shop.`;
        return;
    }

    // Consume 1 Trap and lock controls during throw sequence
    traps[trap.key]--;
    if (typeof window.saveGameData === 'function') window.saveGameData();
    window.battleBusy = true;
    window.trapPickerOpen = false;
    renderSimpleBattleControls();

    const field = document.getElementById('arenaField');
    const wildInner = document.getElementById('wildFighterInner');
    const wildCombatant = document.getElementById('wildCombatant');
    const battleLog = document.getElementById('battleLog');
    if (battleLog) battleLog.innerText = `Threw ${trap.name} at ${window.currentWildCreature.name}!`;

    // Clear any leftover trap orb
    const oldOrb = document.getElementById('activeSoulTrapOrb');
    if (oldOrb) oldOrb.remove();

    const orb = document.createElement('div');
    orb.id = 'activeSoulTrapOrb';
    orb.className = 'soul-trap-orb trap-throwing';
    orb.style.setProperty('--trap-col', trap.color);
    if (field) field.appendChild(orb);

    if (typeof window.triggerBattleSlash === 'function') window.triggerBattleSlash();
    BattleSFX.playTrapThrow();

    const catchChance = getTrapCatchChance(trap.key);
    const didCatch = Math.random() < catchChance;
    // If failed, fail dramatically on shake 1, 2, or 3
    const failShake = didCatch ? 4 : (1 + Math.floor(Math.random() * 3));

    // Step 1: Trap hits Beast & pulls it inside
    setTimeout(() => {
        BattleSFX.playTrapAbsorb();
        spawnBattleSlashVfx('wild', trap.color, true);
        if (wildInner) wildInner.classList.add('beast-absorbed');
        if (battleLog) battleLog.innerText = `${window.currentWildCreature.name} pulled into the ${trap.name}...`;
    }, 480);

    const runShake = (shakeNum) => {
        if (!orb.isConnected) return;
        orb.className = 'soul-trap-orb';
        void orb.offsetWidth;
        orb.className = 'soul-trap-orb trap-shaking';
        BattleSFX.playTrapShake(shakeNum);
        if (battleLog) {
            const lines = [
                '',
                `Sealing spirit... (Shake 1/3)`,
                `Trap straining... (Shake 2/3)`,
                `Almost locked... (Shake 3/3)`
            ];
            battleLog.innerText = lines[shakeNum] || 'Sealing...';
        }
        spawnFloatingText(wildCombatant, `SHAKE ${shakeNum}...`, trap.color, '1.1rem');

        if (!didCatch && shakeNum >= failShake) {
            // BROKE FREE!
            setTimeout(() => {
                orb.remove();
                BattleSFX.playTrapBreakFree();
                spawnBattleSlashVfx('wild', '#ff0055', false);
                shakeBattleArena();
                if (wildInner) wildInner.classList.remove('beast-absorbed');
                spawnFloatingText(wildCombatant, 'BROKE FREE!', '#ff0055', '1.45rem');
                if (battleLog) battleLog.innerText = `${window.currentWildCreature.name} broke free from the ${trap.name}!`;

                if (window.wildHp > 0) {
                    setTimeout(triggerEnemyTurnWithParry, 650);
                } else {
                    window.battleBusy = false;
                    window.trapPickerOpen = true;
                    renderSimpleBattleControls();
                }
            }, 640);
            return;
        }

        if (shakeNum < 3) {
            setTimeout(() => runShake(shakeNum + 1), 760);
        } else {
            // CAPTURED!
            setTimeout(() => {
                orb.className = 'soul-trap-orb trap-sealed';
                BattleSFX.playTrapCaptured();
                spawnBattleSlashVfx('wild', '#34d399', true);
                spawnFloatingText(wildCombatant, 'CAPTURED!', '#34d399', '1.7rem');
                if (battleLog) battleLog.innerText = `SEALED! Captured ${window.currentWildCreature.name}!`;
                setTimeout(() => {
                    orb.remove();
                    if (wildInner) wildInner.classList.remove('beast-absorbed');
                    completeSoulTrapCapture();
                }, 950);
            }, 680);
        }
    };

    // Start 3-shake suspense sequence after absorption
    setTimeout(() => runShake(1), 980);
};
window.startContainmentMinigame = window.toggleSoulTrapPicker;

function completeSoulTrapCapture() {
    let rank = "B";
    let bonusXp = 50;
    if (window.battleTurnCount <= 5 && window.perfectParryCount >= 1) {
        rank = "S";
        bonusXp = 200;
    } else if (window.battleTurnCount <= 8) {
        rank = "A";
        bonusXp = 100;
    }

    const creature = window.currentWildCreature;
    const rarityKey = String((creature && creature.rarity) || 'common').toLowerCase();
    const ectoByRarity = { common: 1, uncommon: 3, rare: 10, epic: 25, secret: 100 };
    const ectoReward = ectoByRarity[rarityKey] || 1;

    if (playerData && creature) {
        const speciesKey = (creature.name || '').toUpperCase().trim();
        if (!playerData.candies) playerData.candies = {};
        playerData.candies[speciesKey] = (playerData.candies[speciesKey] || 0) + (rank === 'S' ? 5 : 3);
        playerData.accountXp = (playerData.accountXp || 0) + bonusXp;
        playerData.rotBalance = (playerData.rotBalance || 0) + ectoReward;

        const caught = {
            id: creature.id || Date.now(),
            name: creature.name,
            element: creature.element || 'spectral',
            rarity: creature.rarity || 'common',
            image: creature.image,
            level: creature.level || 1,
            quality: Math.floor(Math.random() * 100) + 1,
            hp: window.maxWildHp,
            maxHp: window.maxWildHp,
            fainted: false
        };
        if (!playerData.inventory) playerData.inventory = [];
        playerData.inventory.push(caught);

        if (typeof window.addToDex === 'function') window.addToDex(creature);
        if (typeof window.awardHunterXp === 'function') {
            playerData.accountXp = Math.max(0, (playerData.accountXp || 0) - bonusXp);
            window.awardHunterXp(bonusXp);
        }
        if (typeof window.recordChallengeProgress === 'function') {
            window.recordChallengeProgress('capture', { rarity: creature.rarity });
        }
        if (typeof window.saveGameData === 'function') window.saveGameData();
        if (typeof updateHUD === 'function') updateHUD();
    }

    window.battleBusy = false;
    window.trapPickerOpen = false;
    const battleModal = document.getElementById('battleModal');
    if (battleModal) battleModal.style.display = 'none';

    if (typeof showGameToast === 'function' && creature) {
        showGameToast(`RANK ${rank}! Captured ${creature.name}! +${bonusXp} XP, Candies & +${ectoReward} ECTO`, "#00ff80");
    }
}
