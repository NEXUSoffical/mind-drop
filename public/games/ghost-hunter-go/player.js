// ==========================================
// GHOST HUNTER GO — AQW-STYLE 60FPS SKELETAL PUPPET HUNTER
// Real 2-Bone Leg & Arm Kinematics + Flowing Cape + Full Character Customizer + Live gear/ Weapons
// ==========================================

let playerLat;
let playerLng;
let playerMarker = null;
let isWalking = false;
let moveInterval = null;
let activeKeys = {};
let isRealWorldMode = false;
let realWorldWatchId = null;
let facingDir = 1; // 1 = right, -1 = left

const DEFAULT_APPEARANCE = {
    skin: '#f1c29b',
    hairStyle: 'spiky',     // spiky | slick | long
    hairColor: '#1a1820',
    coatTheme: 'basic',     // basic (starter tee & jeans) — armor/coats unlocked from shop
    capeColor: 'none',      // none by default — capes unlocked from shop
    eyeColor: '#38bdf8',
};

const COAT_THEMES = {
    basic:   { main: '#3b4252', dark: '#2e3440', trim: null,      pants: '#1e293b', boot: '#111827', isArmor: false },
    shadow:  { main: '#272736', dark: '#161621', trim: '#ef4444', pants: '#181822', boot: '#111118', isArmor: true },
    crimson: { main: '#5c1220', dark: '#380912', trim: '#fbbf24', pants: '#1f161b', boot: '#140c10', isArmor: true },
    glacial: { main: '#164e63', dark: '#0c2f3d', trim: '#67e8f9', pants: '#142330', boot: '#0b1520', isArmor: true },
    gold:    { main: '#78350f', dark: '#451a03', trim: '#fde047', pants: '#24180d', boot: '#170e07', isArmor: true },
    void:    { main: '#2e1065', dark: '#170738', trim: '#c084fc', pants: '#140b24', boot: '#0b0614', isArmor: true },
};

const weaponImgCache = {};
function getCachedWeaponImg(src) {
    if (!src) return null;
    if (!weaponImgCache[src]) {
        const im = new Image();
        im.src = src;
        weaponImgCache[src] = im;
    }
    return weaponImgCache[src];
}

function getAppearance() {
    const saved = (window.playerData && window.playerData.appearance) ? window.playerData.appearance : {};
    let local = {};
    try { local = JSON.parse(localStorage.getItem('ghg_appearance_v1') || '{}'); } catch {}
    return { ...DEFAULT_APPEARANCE, ...local, ...saved };
}

function saveAppearance(patch) {
    const next = { ...getAppearance(), ...patch };
    try { localStorage.setItem('ghg_appearance_v1', JSON.stringify(next)); } catch {}
    if (window.playerData) {
        window.playerData.appearance = next;
        if (typeof window.saveGameData === 'function') window.saveGameData();
    }
    return next;
}

function resolveEquippedWeapon() {
    const eq = (window.playerData && window.playerData.equipped) ? window.playerData.equipped : {};
    const wId = eq.weapon || 'w_01';
    let wpn = null;
    if (typeof weaponDatabase !== 'undefined' && Array.isArray(weaponDatabase)) {
        wpn = weaponDatabase.find(w => w.id === wId);
    }
    if (!wpn && Array.isArray(window.gameWeapons)) {
        wpn = window.gameWeapons.find(w => w.id === wId);
    }
    const rarity = String((wpn && wpn.rarity) || 'common').toLowerCase();
    const glow = {
        common: '#94a3b8', uncommon: '#34d399', rare: '#38bdf8',
        epic: '#c084fc', legendary: '#fde047', mythic: '#ff0055', secret: '#ff0055',
    }[rarity] || '#38bdf8';

    // Also allow equipped chest armor from armory.js to override coat theme if set
    let armorCoat = null;
    const chestId = eq.chest || '';
    if (chestId.includes('070')) armorCoat = 'crimson';
    else if (chestId.includes('030')) armorCoat = 'glacial';
    else if (chestId.includes('010')) armorCoat = 'shadow';
    else if (chestId.includes('001')) armorCoat = 'gold';

    return {
        id: (wpn && wpn.id) ? wpn.id : wId,
        name: (wpn && wpn.name) ? wpn.name : 'Kitchen Knife',
        rarity: (wpn && wpn.rarity) ? wpn.rarity : 'Common',
        atk: Number((wpn && (wpn.atk || wpn.damage)) || 3),
        imgSrc: (wpn && wpn.image) ? wpn.image : 'gear/knife.png',
        cssFilter: (wpn && wpn.cssFilter && wpn.cssFilter !== 'none') ? wpn.cssFilter : 'none',
        glow,
        armorCoat,
    };
}
window.resolveEquippedWeapon = resolveEquippedWeapon;

function injectPlayerStyles() {
    let style = document.getElementById('playerDynamicStyles');
    if (!style) {
        style = document.createElement('style');
        style.id = 'playerDynamicStyles';
        document.head.appendChild(style);
    }
    style.innerHTML = `
        .player-div-icon { background: transparent !important; border: none !important; pointer-events: none; overflow: visible !important; }
        .aqw-hunter-wrap {
            width: 140px !important; height: 140px !important;
            position: relative; pointer-events: none; overflow: visible !important; filter: none !important;
        }
        .aqw-hunter-canvas {
            width: 140px !important; height: 140px !important; display: block !important;
            pointer-events: none;
        }
        #hunterCustomizeBtn {
            position: fixed; bottom: 162px; left: 18px; z-index: 1002;
            background: linear-gradient(135deg, #1e1b4b, #4c1d95);
            border: 2px solid #c084fc; color: #f5f3ff; border-radius: 999px;
            padding: 7px 14px; font-family: monospace; font-size: 11px; font-weight: 900;
            letter-spacing: 0.6px; cursor: pointer;
            box-shadow: 0 6px 18px rgba(0,0,0,0.65), 0 0 14px rgba(192,132,252,0.45);
        }
        #hunterCustomizeBtn:hover { border-color: #fde047; transform: translateY(-1px); }
        #hunterCustomModal {
            display: none; position: fixed; inset: 0; z-index: 99999;
            background: rgba(5, 3, 12, 0.86); backdrop-filter: blur(6px);
            align-items: center; justify-content: center; padding: 16px;
        }
        #hunterCustomModal.open { display: flex; }
        .hc-card {
            width: 100%; max-width: 430px; background: #120b22;
            border: 2px solid #c084fc; border-radius: 18px; padding: 18px;
            color: #fff; font-family: monospace;
            box-shadow: 0 20px 50px rgba(0,0,0,0.85), 0 0 26px rgba(192,132,252,0.35);
            max-height: 88vh; overflow-y: auto;
        }
        .hc-row { margin-top: 11px; }
        .hc-lbl { font-size: 10px; font-weight: 900; letter-spacing: 1px; color: #fde047; margin-bottom: 6px; }
        .hc-opts { display: flex; flex-wrap: wrap; gap: 6px; }
        .hc-pill {
            padding: 6px 10px; border-radius: 10px; border: 1.5px solid #475569;
            background: #1e1633; color: #e2e8f0; font-family: monospace; font-size: 11px; font-weight: 800; cursor: pointer;
        }
        .hc-pill.active { border-color: #fde047; background: #4c1d95; color: #fff; box-shadow: 0 0 10px rgba(253,224,71,0.4); }
        .hc-swatch {
            width: 28px; height: 28px; border-radius: 50%; border: 2px solid #64748b; cursor: pointer;
        }
        .hc-swatch.active { border-color: #fde047; transform: scale(1.14); box-shadow: 0 0 10px #fde047; }
    `;
}
injectPlayerStyles();

// ==========================================
// 60FPS AQW SKELETAL PUPPET RENDERER
// ==========================================
function drawRoundedLimb(ctx, len, topW, botW, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(-topW / 2, 0);
    ctx.lineTo(topW / 2, 0);
    ctx.lineTo(botW / 2, len);
    ctx.arc(0, len, botW / 2, 0, Math.PI);
    ctx.lineTo(-topW / 2, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
}

function drawPuppetCharacter(ctx, W, H, phase, walking, dir, slashAmt = 0, appOverride = null) {
    ctx.clearRect(0, 0, W, H);
    const app = appOverride ? { ...getAppearance(), ...appOverride } : getAppearance();
    const wpn = resolveEquippedWeapon();
    const coat = COAT_THEMES[(appOverride && appOverride.coatTheme) || wpn.armorCoat || app.coatTheme] || COAT_THEMES.basic;
    const ink = '#0b0912';

    // Real 2-bone walk cycle kinematics (Contact -> Down -> Passing -> Up)
    const speed = walking ? 1 : 0;
    const stride = Math.sin(phase) * speed;
    const strideCos = Math.cos(phase) * speed;
    const hipBob = walking ? Math.abs(Math.cos(phase)) * 3.8 : Math.sin(phase * 0.45) * 1.1;

    // Thigh & Knee angles (knee always bends backward cleanly on recovery!)
    const lHip = stride * 0.52;
    const lKnee = walking ? Math.max(0, -strideCos * 0.65) + 0.08 : 0.06;
    const rHip = -stride * 0.52;
    const rKnee = walking ? Math.max(0, strideCos * 0.65) + 0.08 : 0.06;

    // Arm swing opposite to legs (+ 3-phase anime/AQW overhead cleave in Battle Mode!)
    let slashShldr = 0;
    let slashElbow = 0;
    let slashTorsoLean = 0;
    let slashArcAlpha = 0;
    if (slashAmt > 0) {
        if (slashAmt < 0.25) {
            // Wind-up: coil back, raise weapon high overhead
            const t = slashAmt / 0.25;
            slashShldr = -2.35 * t;
            slashElbow = -0.65 * t;
            slashTorsoLean = -0.14 * t;
        } else if (slashAmt < 0.62) {
            // Power Cleave: whip weapon downward & forward with glowing crescent arc
            const t = (slashAmt - 0.25) / 0.37;
            const ease = 1 - Math.pow(1 - t, 3);
            slashShldr = -2.35 + 3.45 * ease;
            slashElbow = -0.65 + 0.85 * ease;
            slashTorsoLean = -0.14 + 0.36 * ease;
            slashArcAlpha = Math.sin(t * Math.PI);
        } else {
            // Follow-through recovery
            const t = (slashAmt - 0.62) / 0.38;
            slashShldr = 1.10 * (1 - t);
            slashElbow = 0.20 * (1 - t);
            slashTorsoLean = 0.22 * (1 - t);
        }
    }
    const lShldr = -stride * 0.45 + 0.06 - (slashAmt > 0 ? slashTorsoLean * 1.4 : 0);
    const lElbow = walking ? -0.25 - Math.max(0, stride * 0.35) : -0.18;
    const rShldr = (stride * 0.38 - 0.14) + slashShldr;
    const rElbow = (walking ? -0.38 - Math.max(0, -stride * 0.25) : -0.35) + slashElbow;

    ctx.save();
    // Clean ground drop shadow (only show glowing aura ring when armor is equipped!)
    const cx = W / 2;
    const groundY = H - 16;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 2, 20, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (coat.isArmor) {
        ctx.strokeStyle = wpn.glow;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.72 + Math.sin(phase * 0.5) * 0.18;
        ctx.beginPath();
        ctx.ellipse(cx, groundY + 2, 24, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // Flip horizontally for Left/Right facing
    ctx.translate(cx, groundY - 40 - hipBob);
    ctx.scale(dir, 1);

    // 1A. SKIN-SPECIFIC BACK EFFECTS (Demon Wings, Paladin Halo, Shinobi Scarf)
    const skinId = (appOverride && appOverride.coatTheme) || wpn.armorCoat || app.coatTheme || 'basic';
    if (skinId === 'void') {
        // Twin pulsing Eldritch Demon Wings
        const flap = Math.sin(phase * 0.7) * 4;
        ctx.save();
        ctx.fillStyle = '#2e1065';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.6;
        // Back wing
        ctx.beginPath();
        ctx.moveTo(-4, -22);
        ctx.lineTo(-30, -40 - flap);
        ctx.lineTo(-24, -18 - flap * 0.4);
        ctx.lineTo(-34, -8 - flap * 0.3);
        ctx.lineTo(-14, -6);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Front-upper wing ridge
        ctx.beginPath();
        ctx.moveTo(2, -22);
        ctx.lineTo(24, -44 - flap);
        ctx.lineTo(20, -22 - flap * 0.4);
        ctx.lineTo(10, -14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
    } else if (skinId === 'gold') {
        // Radiant Golden Paladin Halo behind head
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(-2, -46, 15, 5, -0.15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    } else if (skinId === 'shadow') {
        // Streaming Crimson Shinobi Scarf Tail
        const sw = walking ? Math.sin(phase * 1.4) * 6 + 10 : Math.sin(phase * 0.5) * 3 + 5;
        ctx.save();
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-6, -26);
        ctx.quadraticCurveTo(-20 - sw * 0.5, -24, -28 - sw, -10);
        ctx.lineTo(-22 - sw * 0.8, -4);
        ctx.quadraticCurveTo(-14, -18, -4, -20);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
    } else if (skinId === 'glacial') {
        // Twin Neon-Cyan Cyber Thruster Fins
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-8, -24); ctx.lineTo(-24, -34); ctx.lineTo(-18, -14); ctx.lineTo(-8, -12);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(-20, -24, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 1B. FLOWING BACK CAPE (only if unlocked/equipped from shop — none by default!)
    if (app.capeColor && app.capeColor !== 'none') {
        const wave = walking ? Math.sin(phase * 1.1) * 5 + 10 : Math.sin(phase * 0.45) * 2 + 3;
        ctx.beginPath();
        ctx.moveTo(-6, -24);
        ctx.quadraticCurveTo(-18 - wave * 0.5, 0, -20 - wave, 26);
        ctx.lineTo(-4 - wave * 0.3, 29);
        ctx.quadraticCurveTo(-4, 4, 2, -22);
        ctx.closePath();
        ctx.fillStyle = app.capeColor;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
    }

    // 2. FAR ARM (Left Arm behind torso)
    ctx.save();
    ctx.translate(-5, -22);
    ctx.rotate(lShldr);
    drawRoundedLimb(ctx, 16, 8, 7, coat.dark, ink);
    ctx.translate(0, 15);
    ctx.rotate(lElbow);
    drawRoundedLimb(ctx, 14, 7, 5.5, coat.dark, ink);
    ctx.fillStyle = app.skin;
    ctx.beginPath(); ctx.arc(0, 15, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // 3. FAR LEG (Left Leg behind)
    ctx.save();
    ctx.translate(-3, 2);
    ctx.rotate(lHip);
    drawRoundedLimb(ctx, 19, 10, 8, coat.pants, ink);
    ctx.translate(0, 18);
    ctx.rotate(lKnee);
    drawRoundedLimb(ctx, 18, 8.2, 6.8, coat.boot, ink);
    // Boot foot
    ctx.fillStyle = coat.boot;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-3.5, 15, 13, 6.5, 3) : ctx.fillRect(-3.5, 15, 13, 6.5);
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();

    // 4. NEAR LEG (Right Leg in front)
    ctx.save();
    ctx.translate(3, 2);
    ctx.rotate(rHip);
    drawRoundedLimb(ctx, 19, 10.5, 8.2, coat.pants, ink);
    ctx.translate(0, 18);
    ctx.rotate(rKnee);
    drawRoundedLimb(ctx, 18, 8.5, 7, coat.boot, ink);
    // Boot cuff trim (only on shop armor)
    if (coat.trim) {
        ctx.fillStyle = coat.trim;
        ctx.fillRect(-4.5, 1, 9, 2.5);
    }
    // Boot foot
    ctx.fillStyle = coat.boot;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-3.5, 15, 13.5, 6.5, 3) : ctx.fillRect(-3.5, 15, 13.5, 6.5);
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();

    // 5. TORSO (Basic clean tee by default; trenchcoat/armor flares & trim only when shop armor is equipped!)
    ctx.save();
    ctx.rotate((walking ? 0.05 : 0) + slashTorsoLean);
    if (coat.isArmor) {
        ctx.beginPath();
        ctx.moveTo(-10, -2); ctx.lineTo(10, -2); ctx.lineTo(13, 14); ctx.lineTo(-14, 14);
        ctx.closePath();
        ctx.fillStyle = coat.dark;
        ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    }

    // Main chest/shirt
    ctx.beginPath();
    ctx.moveTo(-10, -26);
    ctx.lineTo(10, -26);
    ctx.lineTo(8.5, 2);
    ctx.lineTo(-8.5, 2);
    ctx.closePath();
    ctx.fillStyle = coat.main;
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();

    if (coat.trim) {
        // Armor chestplate details per Hero Skin
        if (skinId === 'glacial') {
            // Glowing Cyber Reactor Core
            ctx.fillStyle = '#38bdf8';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(1, -14, 4.2, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
        } else if (skinId === 'gold') {
            // White-Gold Paladin Tabard Cross
            ctx.fillStyle = '#fef9c3';
            ctx.fillRect(-2.5, -24, 5, 22);
            ctx.fillRect(-8, -18, 16, 4.5);
        } else if (skinId === 'crimson') {
            // Tall Vampire Lord Collar
            ctx.fillStyle = '#380912';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-11, -24); ctx.lineTo(-15, -38); ctx.lineTo(-3, -27);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.strokeStyle = coat.trim;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-4, -25); ctx.lineTo(1, -10); ctx.lineTo(6, -25);
        ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.fillRect(-9, -3, 18, 4.5);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(0, -3.5, 5, 5.5);
    } else {
        // Simple clean belt on basic starter outfit
        ctx.fillStyle = '#111827';
        ctx.fillRect(-8.5, -2.5, 17, 3.5);
    }

    // 6. HEAD, FACE, HAIR & UNIQUE HERO SKIN HELMETS / HORNS / VISORS
    ctx.save();
    ctx.translate(1, -37);
    ctx.rotate(walking ? Math.sin(phase * 2) * 0.03 : 0);

    // Neck
    ctx.fillStyle = (skinId === 'void') ? '#3b0764' : app.skin;
    ctx.fillRect(-3.5, 6, 7, 7);

    if (skinId === 'gold') {
        // WINGED GOLDEN PALADIN GREATHELM
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 12.4, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Helm visor T-slit glowing white-gold
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(1, -4.5, 10, 4);
        ctx.fillRect(5, -4.5, 3, 10);
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 8;
        ctx.fillRect(3, -3.5, 6, 2);
        ctx.shadowBlur = 0;
        // Side golden helm wing
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-4, -5); ctx.lineTo(-18, -16); ctx.lineTo(-14, -4); ctx.lineTo(-17, 1); ctx.lineTo(-5, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (skinId === 'glacial') {
        // CYBER EXORCIST TACTICAL HELMET + NEON VISOR
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 12.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Glowing cyan visor strip
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.fillRect(0, -5, 11.5, 4.5);
        ctx.shadowBlur = 0;
        // Tech antenna fin
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(-12, -20); ctx.stroke();
    } else if (skinId === 'void') {
        // VOID DEMON KING — OBSIDIAN HEAD, CURVED HORNS & FLOATING CROWN
        ctx.fillStyle = '#1e0b36';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 12, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Curved Demon Horns
        ctx.fillStyle = '#090412';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-6, -10); ctx.quadraticCurveTo(-18, -20, -10, -28); ctx.quadraticCurveTo(-10, -17, -1, -11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4, -10); ctx.quadraticCurveTo(16, -20, 10, -27); ctx.quadraticCurveTo(8, -17, 1, -11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Glowing eldritch eyes
        ctx.fillStyle = '#ff00ea';
        ctx.shadowColor = '#ff00ea';
        ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(9, -5.5); ctx.lineTo(7, -1); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
    } else if (skinId === 'shadow') {
        // SHADOW SHINOBI — COWL + FACE MASK + GLOWING RED EYES
        ctx.beginPath();
        ctx.arc(0, -1, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#181822';
        ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
        // Eye slit & crimson eyes
        ctx.fillStyle = app.skin;
        ctx.fillRect(0, -5, 10, 4.5);
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 8;
        ctx.fillRect(3.5, -4, 4.5, 2.5);
        ctx.shadowBlur = 0;
        // Crimson ninja headband
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-11.5, -8, 23, 3.5);
    } else {
        // Standard customizable Hunter head (and Vampire Lord gets pale skin, crimson eyes & silver hair!)
        ctx.beginPath();
        ctx.arc(0, -1, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = (skinId === 'crimson') ? '#e2e8f0' : app.skin;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Expressive eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, -3.5, 4.2, 3.2);
        ctx.fillStyle = (skinId === 'crimson') ? '#ef4444' : (app.eyeColor || '#38bdf8');
        ctx.fillRect(3.6, -3.2, 2.4, 2.6);
        ctx.fillStyle = ink;
        ctx.fillRect(1.5, -5.2, 5.5, 1.4);
        ctx.beginPath(); ctx.moveTo(2.5, 3.8); ctx.lineTo(6.2, 3.3); ctx.stroke();

        // Hair styles
        ctx.fillStyle = (skinId === 'crimson') ? '#f1f5f9' : app.hairColor;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        if (app.hairStyle === 'long' || skinId === 'crimson') {
            ctx.beginPath();
            ctx.arc(-1, -3, 12.2, Math.PI * 0.8, Math.PI * 2.15);
            ctx.lineTo(6, -8); ctx.lineTo(-13, 10); ctx.lineTo(-15, -2);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        } else if (app.hairStyle === 'slick') {
            ctx.beginPath();
            ctx.arc(-1, -4, 12, Math.PI * 0.9, Math.PI * 2.08);
            ctx.quadraticCurveTo(4, -12, -11, -3);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(-11, -2);
            ctx.lineTo(-14, -9); ctx.lineTo(-8, -11);
            ctx.lineTo(-9, -17); ctx.lineTo(-2, -13);
            ctx.lineTo(3, -18);  ctx.lineTo(6, -12);
            ctx.lineTo(13, -13); ctx.lineTo(10, -7);
            ctx.lineTo(4, -9);   ctx.lineTo(-4, -8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
    }
    ctx.restore(); // end head

    // 7. NEAR ARM (Right Arm + Live Equipped Weapon Locked to Hand Bone!)
    ctx.save();
    ctx.translate(4, -21);
    ctx.rotate(rShldr);
    drawRoundedLimb(ctx, 16, 8.5, 7.2, coat.main, ink);
    ctx.translate(0, 15);
    ctx.rotate(rElbow);
    drawRoundedLimb(ctx, 14, 7.2, 5.8, coat.main, ink);

    // Weapon hilt locked DEAD-CENTER into Right Hand bone (0, 15) preserving exact PNG aspect ratio!
    const wImg = getCachedWeaponImg(wpn.imgSrc);
    ctx.save();
    ctx.translate(0, 15);
    ctx.rotate(1.18); // Held naturally forward-upward like an AQW hero
    if (wImg && wImg.complete && wImg.naturalWidth > 0) {
        const aspect = wImg.naturalWidth / wImg.naturalHeight;
        const drawH = 42;
        const drawW = drawH * aspect;
        if (wpn.cssFilter && wpn.cssFilter !== 'none') ctx.filter = wpn.cssFilter;
        ctx.shadowColor = wpn.glow;
        ctx.shadowBlur = 7;
        // Center horizontally (-drawW/2) and place the grip (~82% down the PNG) directly at (0,0) inside the fist!
        ctx.drawImage(wImg, -drawW / 2, -drawH * 0.82, drawW, drawH);
        ctx.shadowBlur = 0;
        ctx.filter = 'none';
    } else {
        ctx.fillStyle = wpn.glow;
        ctx.fillRect(-2, -26, 4, 28);
    }
    ctx.restore();

    // Hand / fingers drawn OVER the hilt so he is actually gripping the handle!
    ctx.fillStyle = app.skin;
    ctx.beginPath(); ctx.arc(0, 15, 3.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore(); // end near arm

    // 8. GLOWING CRESCENT SWORD-SLASH TRAIL during Battle Cleave!
    if (slashArcAlpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = slashArcAlpha * 0.92;
        ctx.strokeStyle = wpn.glow;
        ctx.shadowColor = wpn.glow;
        ctx.shadowBlur = 16;
        ctx.lineCap = 'round';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(10, -14, 44, -Math.PI * 0.58, Math.PI * 0.28);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(10, -14, 44, -Math.PI * 0.50, Math.PI * 0.22);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore(); // end torso
    ctx.restore(); // end root
}

// Animation Loop Controller
let puppetCanvas = null;
let puppetPreviewCanvas = null;
let puppetPhase = 0;
let puppetRaf = null;
let puppetLastTs = performance.now();
let battleSlashProgress = 0; // 0 = idle, 0..1 = active sword slash swing

window.triggerBattleSlash = function () {
    battleSlashProgress = 0.01;
    startPuppetLoop();
};

window.renderAQWHunterDollHtml = function (scale = 1) {
    const px = Math.round(140 * Math.max(0.32, Number(scale) || 1));
    return `<canvas class="aqw-live-puppet" width="140" height="140" style="width:${px}px; height:${px}px; display:block; pointer-events:none;"></canvas>`;
};

window.drawHunterPreview = function (canvas, overrideAppearance) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPuppetCharacter(ctx, canvas.width || 140, canvas.height || 140, 0.7, false, 1, 0, overrideAppearance || {});
};

function startPuppetLoop() {
    if (puppetRaf) return;
    const tick = (now) => {
        puppetRaf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, Math.max(0.001, (now - puppetLastTs) / 1000));
        puppetLastTs = now;
        puppetPhase += dt * (isWalking ? 7.8 : 3.0);
        if (battleSlashProgress > 0) {
            battleSlashProgress += dt * 2.4;
            if (battleSlashProgress >= 1) battleSlashProgress = 0;
        }

        if (puppetCanvas && puppetCanvas.isConnected) {
            const ctx = puppetCanvas.getContext('2d');
            if (ctx) drawPuppetCharacter(ctx, 140, 140, puppetPhase, isWalking, facingDir, 0);
        }
        if (puppetPreviewCanvas && puppetPreviewCanvas.isConnected) {
            const pctx = puppetPreviewCanvas.getContext('2d');
            if (pctx) drawPuppetCharacter(pctx, 140, 140, puppetPhase, true, 1, 0);
        }
        // Keep Battle Arena, Inventory, and Profile Widget puppets synced at 60fps!
        const extras = document.querySelectorAll('canvas.aqw-live-puppet');
        if (extras.length) {
            extras.forEach(cv => {
                const ectx = cv.getContext('2d');
                if (ectx) drawPuppetCharacter(ectx, 140, 140, puppetPhase, false, 1, battleSlashProgress);
            });
        }
    };
    puppetRaf = requestAnimationFrame(tick);
}

// ==========================================
// BUILT-IN 60FPS CHARACTER CUSTOMIZER MODAL
// ==========================================
function ensureCustomizerUi() {
    if (document.getElementById('hunterCustomizeBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'hunterCustomizeBtn';
    btn.textContent = 'CUSTOMIZE HUNTER';
    btn.onclick = openHunterCustomizer;
    document.body.appendChild(btn);

    const modal = document.createElement('div');
    modal.id = 'hunterCustomModal';
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
    modal.innerHTML = `
        <div class="hc-card">
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:16px; font-weight:900; color:#fde047;">CUSTOMIZE YOUR HUNTER</div>
                <button class="hc-pill" onclick="document.getElementById('hunterCustomModal').classList.remove('open')">DONE</button>
            </div>
            <div style="display:flex; justify-content:center; margin:10px 0; background:radial-gradient(circle, rgba(168,85,247,0.22), rgba(5,3,12,0.95)); border:1.5px solid rgba(192,132,252,0.45); border-radius:14px; padding:8px;">
                <canvas id="hunterPreviewCanvas" width="140" height="140" style="width:140px; height:140px;"></canvas>
            </div>
            <div id="hcOptionsBody"></div>
        </div>
    `;
    document.body.appendChild(modal);
}

function renderCustomizerOptions() {
    const body = document.getElementById('hcOptionsBody');
    if (!body) return;
    const app = getAppearance();

    const makePills = (label, key, opts) => `
        <div class="hc-row">
            <div class="hc-lbl">${label}</div>
            <div class="hc-opts">
                ${opts.map(([val, name]) => `<button type="button" class="hc-pill ${app[key] === val ? 'active' : ''}" onclick="setHunterAttr('${key}','${val}')">${name}</button>`).join('')}
            </div>
        </div>
    `;
    const makeSwatches = (label, key, colors) => `
        <div class="hc-row">
            <div class="hc-lbl">${label}</div>
            <div class="hc-opts">
                ${colors.map(c => `<button type="button" class="hc-swatch ${app[key] === c ? 'active' : ''}" style="background:${c === 'none' ? '#1e293b' : c};" title="${c}" onclick="setHunterAttr('${key}','${c}')">${c === 'none' ? 'X' : ''}</button>`).join('')}
            </div>
        </div>
    `;

    body.innerHTML =
        makePills('HAIR STYLE', 'hairStyle', [['spiky', 'Spiky'], ['slick', 'Slicked'], ['long', 'Long']]) +
        makeSwatches('HAIR COLOR', 'hairColor', ['#1a1820', '#e2e8f0', '#b91c1c', '#f59e0b', '#9333ea', '#0284c7']) +
        makeSwatches('SKIN TONE', 'skin', ['#fbe0c8', '#f1c29b', '#d49a6a', '#8d5524', '#5c3317']) +
        `<div style="margin-top:14px; padding:10px; border-radius:10px; background:rgba(30,22,51,0.9); border:1px dashed #64748b; font-size:11px; color:#cbd5e1; line-height:1.4;">
            <strong style="color:#fde047;">SHOP GEAR:</strong> Weapons, Armor, Coats &amp; Capes are unlocked in the Shop and automatically equip onto your Hunter!
        </div>`;
}

window.setHunterAttr = function (key, val) {
    saveAppearance({ [key]: val });
    renderCustomizerOptions();
};

function openHunterCustomizer() {
    ensureCustomizerUi();
    renderCustomizerOptions();
    const modal = document.getElementById('hunterCustomModal');
    modal.classList.add('open');
    puppetPreviewCanvas = document.getElementById('hunterPreviewCanvas');
    startPuppetLoop();
}

window.refresh3DPlayerGear = function () { /* auto-read every frame at 60fps */ };
window.getPlayerAvatarHtml = function () {
    return `<div style="width:100%;height:100%;border-radius:50%;background:radial-gradient(circle,#4c1d95,#0f172a);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:11px;color:#fde047;">HUNTER</div>`;
};

window.toggleMovementMode = function () {
    isRealWorldMode = !isRealWorldMode;
    const btn = document.getElementById('movementModeBtn');
    if (isRealWorldMode) {
        if (btn) btn.innerText = 'MODE: REAL GPS';
        isWalking = false;
        clearInterval(moveInterval);
        moveInterval = null;
        activeKeys = {};
        startRealWorldGPS();
    } else {
        if (btn) btn.innerText = 'MODE: D-PAD';
        if (realWorldWatchId !== null) {
            navigator.geolocation.clearWatch(realWorldWatchId);
            realWorldWatchId = null;
        }
    }
};

function startRealWorldGPS() {
    if (!navigator.geolocation) return;
    if (realWorldWatchId !== null) navigator.geolocation.clearWatch(realWorldWatchId);
    realWorldWatchId = navigator.geolocation.watchPosition(
        (position) => {
            if (!isRealWorldMode) return;
            const lat = parseFloat(position.coords.latitude);
            const lng = parseFloat(position.coords.longitude);
            if (isNaN(lat) || isNaN(lng)) return;
            if (typeof playerLat === 'number' && typeof playerLng === 'number') {
                const dLat = lat - playerLat;
                const dLng = lng - playerLng;
                if (Math.hypot(dLat, dLng) > 0.00001) {
                    if (dLng < -0.000002) facingDir = -1;
                    else if (dLng > 0.000002) facingDir = 1;
                    isWalking = true;
                    clearTimeout(window._gpsStopTimer);
                    window._gpsStopTimer = setTimeout(() => { isWalking = false; }, 1100);
                }
            }
            playerLat = lat;
            playerLng = lng;
            if (playerMarker && typeof playerMarker.setLatLng === 'function') playerMarker.setLatLng([playerLat, playerLng]);
            if (typeof map !== 'undefined' && map && typeof map.panTo === 'function') map.panTo([playerLat, playerLng], { animate: true });
        },
        (error) => console.error('GPS error:', error),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
}

function initPlayer() {
    if (typeof map === 'undefined' || !map || typeof map.getCenter !== 'function') return;
    ensureCustomizerUi();
    if (playerMarker !== null) return;
    const mapCenter = map.getCenter();
    playerLat = mapCenter.lat;
    playerLng = mapCenter.lng;

    const playerHtml = `<div id="playerAvatar" class="player-container aqw-hunter-wrap"><canvas class="aqw-hunter-canvas" width="140" height="140"></canvas></div>`;
    const playerIcon = L.divIcon({
        html: playerHtml,
        className: 'player-div-icon',
        iconSize: [140, 140],
        iconAnchor: [70, 124],
    });
    playerMarker = L.marker([playerLat, playerLng], { icon: playerIcon, zIndexOffset: 900 }).addTo(map);

    let tries = 0;
    const attach = () => {
        const el = playerMarker && playerMarker.getElement ? playerMarker.getElement() : null;
        const cv = el ? el.querySelector('canvas.aqw-hunter-canvas') : null;
        if (cv) {
            puppetCanvas = cv;
            startPuppetLoop();
        } else if (tries++ < 25) {
            setTimeout(attach, 60);
        }
    };
    attach();
}

window.addEventListener('keydown', (e) => {
    if (isRealWorldMode || !e) return;
    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        activeKeys[key] = true;
        if (!isWalking) {
            isWalking = true;
            startMovementLoop();
        }
    }
});

window.addEventListener('keyup', (e) => {
    if (isRealWorldMode || !e) return;
    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    activeKeys[key] = false;
    if (!activeKeys['w'] && !activeKeys['a'] && !activeKeys['s'] && !activeKeys['d'] && !activeKeys['arrowup'] && !activeKeys['arrowdown'] && !activeKeys['arrowleft'] && !activeKeys['arrowright']) {
        isWalking = false;
        clearInterval(moveInterval);
        moveInterval = null;
    }
});

function startMovementLoop() {
    if (moveInterval || isRealWorldMode) return;
    const moveSpeed = 0.0000028;
    moveInterval = setInterval(() => {
        if (isRealWorldMode) { clearInterval(moveInterval); moveInterval = null; return; }
        let stepLat = 0; let stepLng = 0;
        if (activeKeys['w'] || activeKeys['arrowup']) stepLat += 1;
        if (activeKeys['s'] || activeKeys['arrowdown']) stepLat -= 1;
        if (activeKeys['a'] || activeKeys['arrowleft']) { stepLng -= 1; facingDir = -1; }
        if (activeKeys['d'] || activeKeys['arrowright']) { stepLng += 1; facingDir = 1; }

        if (stepLat !== 0 || stepLng !== 0) {
            const diag = (stepLat !== 0 && stepLng !== 0) ? Math.SQRT1_2 : 1;
            const dLat = stepLat * moveSpeed * diag;
            const dLng = stepLng * moveSpeed * 1.45 * diag;
            let nextLat = playerLat + dLat;
            let nextLng = playerLng + dLng;
            if (typeof isCollidingWithBuilding === 'function' && isCollidingWithBuilding(nextLat, nextLng)) return;

            playerLat = nextLat;
            playerLng = nextLng;
            if (playerMarker && typeof playerMarker.setLatLng === 'function') playerMarker.setLatLng([playerLat, playerLng]);
            if (typeof map !== 'undefined' && map && typeof map.panTo === 'function') map.panTo([playerLat, playerLng], { animate: false });

            const latEl = document.getElementById('latVal');
            const lngEl = document.getElementById('lngVal');
            if (latEl) latEl.innerText = playerLat.toFixed(4);
            if (lngEl) lngEl.innerText = playerLng.toFixed(4);

            if (typeof checkSpawnRefresh === 'function') checkSpawnRefresh(playerLat, playerLng);
            if (typeof checkAltarProximity === 'function') checkAltarProximity(playerLat, playerLng);
        }
    }, 30);
}
