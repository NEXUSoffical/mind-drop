
// ==========================================
// 📍 ADDRESS SEARCH & CUSTOM LOCATION SYSTEM
// ==========================================

window.searchAndSetLocation = async function(query) {
    if (!query || query.trim() === '') return false;
    try {
        if (typeof showGameToast === 'function') showGameToast(`🔍 Locating "${query}"...`, "#00ffcc");
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`, {
            headers: { 'Accept': 'application/json' }
        });
        const data = await res.json();
        if (data && data.length > 0) {
            const newLat = parseFloat(data[0].lat);
            const newLng = parseFloat(data[0].lon);
            localStorage.setItem('ghost_custom_lat', newLat);
            localStorage.setItem('ghost_custom_lng', newLng);
            window.setPlayerLocation(newLat, newLng);
            if (typeof showGameToast === 'function') showGameToast(`📍 Teleported to ${data[0].display_name.split(',')[0]}!`, "#00ff55");
            return true;
        } else {
            alert(`Could not find location "${query}". Try a postcode (e.g. L20, WA10, M1), street, or town.`);
            return false;
        }
    } catch(err) {
        console.error("Geocoding error:", err);
        alert("Failed to search address: " + err.message);
        return false;
    }
};

window.openLocationModal = function() {
    let existing = document.getElementById('locationPickerModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'locationPickerModal';
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(10, 5, 20, 0.95); backdrop-filter: blur(12px);
        z-index: 9999999; display: flex; flex-direction: column; align-items: center;
        justify-content: center; font-family: monospace; color: #fff; padding: 20px; box-sizing: border-box;
    `;

    modal.innerHTML = `
        <div style="background: #161224; border: 2px solid #00ffcc; border-radius: 14px; padding: 24px; max-width: 440px; width: 92%; text-align: center; box-shadow: 0 0 30px rgba(0,255,204,0.4);">
            <h2 style="color: #00ffcc; margin-bottom: 8px; font-size: 1.4rem;">📍 SET YOUR LOCATION</h2>
            <p style="font-size: 0.72rem; color: #aaa; margin-bottom: 16px; line-height: 1.4;">
                Desktop & Chromebook browsers estimate location using Wi-Fi / IP, which often defaults to your ISP's nearest hub (e.g. Bootle/Liverpool).<br><br>
                Type your <b>real postcode or town</b> below to spawn exactly where you are:
            </p>

            <div style="margin-bottom: 14px; text-align: left;">
                <label style="font-size: 0.75rem; color: #ff00ff; font-weight: bold;">POSTCODE OR TOWN:</label>
                <div style="display: flex; gap: 6px; margin-top: 5px;">
                    <input id="locSearchInput" type="text" placeholder="e.g. L20, WA10 1AA, Manchester..." style="flex: 1; padding: 10px; background: #0a0814; border: 1.5px solid #ff00ff; border-radius: 8px; color: #fff; font-family: monospace; font-size: 0.85rem;" onkeydown="if(event.key==='Enter') window.handleLocSearch()">
                    <button onclick="window.handleLocSearch()" style="background: #ff00ff; color: #fff; border: none; padding: 10px 14px; font-weight: bold; border-radius: 8px; cursor: pointer;">GO</button>
                </div>
            </div>

            <div style="display: flex; align-items: center; gap: 8px; margin: 15px 0;">
                <div style="flex: 1; height: 1px; background: #333;"></div>
                <span style="color: #666; font-size: 0.7rem;">OR</span>
                <div style="flex: 1; height: 1px; background: #333;"></div>
            </div>

            <button onclick="document.getElementById('locationPickerModal').remove(); if(window.recenterGPS) window.recenterGPS();" style="width: 100%; background: #00ff80; color: #000; border: none; padding: 11px; font-weight: bold; border-radius: 8px; cursor: pointer; font-size: 0.85rem; margin-bottom: 12px;">
                🛰️ Force Device GPS Satellite Lock
            </button>

            <p style="font-size: 0.65rem; color: #888; margin-bottom: 15px;">
                💡 <b>Pro-Tip:</b> You can also right-click anywhere on the map to instantly jump your hunter there!
            </p>

            <button onclick="document.getElementById('locationPickerModal').remove();" style="background: #333; color: #fff; border: none; padding: 8px 24px; border-radius: 6px; cursor: pointer; font-size: 0.8rem;">
                Close
            </button>
        </div>
    `;

    document.body.appendChild(modal);
    setTimeout(() => {
        const input = document.getElementById('locSearchInput');
        if (input) input.focus();
    }, 100);

    window.handleLocSearch = async function() {
        const input = document.getElementById('locSearchInput');
        if (input && input.value) {
            const success = await window.searchAndSetLocation(input.value);
            if (success) {
                const modal = document.getElementById('locationPickerModal');
                if (modal) modal.remove();
            }
        }
    };
};

// ==========================================
// STRICT LOCATION SYSTEM
// ==========================================
let map;

// 🦇 UNIQUE ID TO PREVENT CONFLICTS WITH SWORD ANIMATIONS 🦇
function applySpookyMapTheme() {
    if (document.getElementById('spookyMapTheme')) return;
    const style = document.createElement('style');
    style.id = 'spookyMapTheme';
    style.innerHTML = `
        /* Sleek dark gothic radar map theme */
        .leaflet-tile-pane {
            filter: invert(100%) hue-rotate(180deg) brightness(85%) contrast(130%) grayscale(25%) !important;
            -webkit-filter: invert(100%) hue-rotate(180deg) brightness(85%) contrast(130%) grayscale(25%) !important;
        }
        #map, .leaflet-container {
            background: #05020a !important;
        }
        
        @keyframes fadeInOut {
            0% { opacity: 0; transform: translate(-50%, -10px); }
            15% { opacity: 1; transform: translate(-50%, 0); }
            85% { opacity: 1; transform: translate(-50%, 0); }
            100% { opacity: 0; transform: translate(-50%, -10px); }
        }
    `;
    document.head.appendChild(style);
}
applySpookyMapTheme();

// NON-BLOCKING TOAST NOTIFICATION SYSTEM (Replaces annoying alerts!)
window.showGameToast = function(message) {
    const existing = document.getElementById('gameToast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'gameToast';
    toast.style.cssText = `
        position: fixed !important; top: 20px !important; left: 50% !important;
        transform: translateX(-50%) !important; background: rgba(10, 10, 10, 0.95) !important;
        border: 2px solid #ff0055 !important; color: #fff !important; padding: 10px 20px !important;
        border-radius: 25px !important; z-index: 999999999 !important; font-family: monospace !important;
        font-size: 0.85rem !important; box-shadow: 0 0 20px rgba(255,0,85,0.5) !important;
        text-align: center !important; pointer-events: none !important;
        animation: fadeInOut 2.5s forwards !important;
    `;
    toast.innerText = message;
    document.body.appendChild(toast);

    setTimeout(() => { toast.remove(); }, 2500);
};

let hasAcquiredInitialFix = false;

window.setPlayerLocation = function(newLat, newLng, saveAsReal = false) {
    window.playerLat = newLat;
    window.playerLng = newLng;
    if (typeof playerLat !== 'undefined') playerLat = newLat;
    if (typeof playerLng !== 'undefined') playerLng = newLng;

    if (saveAsReal) {
        try {
            localStorage.setItem('ghost_last_lat', String(newLat));
            localStorage.setItem('ghost_last_lng', String(newLng));
        } catch (e) {}
    }

    const latEl = document.getElementById('latVal');
    const lngEl = document.getElementById('lngVal');
    if (latEl) latEl.innerText = newLat.toFixed(5);
    if (lngEl) lngEl.innerText = newLng.toFixed(5);

    if (typeof playerMarker !== 'undefined' && playerMarker) {
        playerMarker.setLatLng([newLat, newLng]);
    }
    if (typeof map !== 'undefined' && map) {
        map.setView([newLat, newLng], 19, { animate: false });
        setTimeout(() => map.invalidateSize(), 120);
    }
    if (typeof performSpawnCycle === 'function') {
        performSpawnCycle();
    }
    if (typeof window.spawnAltars === 'function') {
        window.spawnAltars(newLat, newLng);
    }
};

function requestBrowserGeo(highAccuracy, timeoutMs, maxAgeMs) {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('No geolocation API'));
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = parseFloat(pos.coords.latitude);
                const lng = parseFloat(pos.coords.longitude);
                if (isNaN(lat) || isNaN(lng)) return reject(new Error('Invalid GPS coordinates'));
                resolve({ lat, lng, accuracy: pos.coords.accuracy || 0, source: highAccuracy ? 'GPS' : 'Wi-Fi Location' });
            },
            (err) => reject(err),
            { enableHighAccuracy: highAccuracy, timeout: timeoutMs, maximumAge: maxAgeMs }
        );
    });
}

async function fetchIpFallbackLocation() {
    const endpoints = [
        async () => {
            const r = await fetch('https://get.geojs.io/v1/ip/geo.json');
            const d = await r.json();
            return { lat: parseFloat(d.latitude), lng: parseFloat(d.longitude), city: d.city || '' };
        },
        async () => {
            const r = await fetch('https://ipapi.co/json/');
            const d = await r.json();
            return { lat: parseFloat(d.latitude), lng: parseFloat(d.longitude), city: d.city || '' };
        }
    ];
    for (const fn of endpoints) {
        try {
            const loc = await fn();
            if (!isNaN(loc.lat) && !isNaN(loc.lng)) return loc;
        } catch (e) {}
    }
    return null;
}

window.recenterGPS = async function() {
    if (typeof showGameToast === 'function') showGameToast("Acquiring live GPS location...");
    try {
        let fix = null;
        try {
            fix = await requestBrowserGeo(true, 8000, 0);
        } catch (e) {
            fix = await requestBrowserGeo(false, 10000, 15000);
        }
        try {
            localStorage.removeItem('ghost_custom_lat');
            localStorage.removeItem('ghost_custom_lng');
        } catch (e) {}
        window.setPlayerLocation(fix.lat, fix.lng, true);
        if (typeof showGameToast === 'function') showGameToast(`Locked to your GPS location (${fix.source})`);
    } catch (err) {
        if (typeof showGameToast === 'function') {
            showGameToast("Browser GPS unavailable — click SET LOCATION to enter your postcode or street.");
        }
    }
};

async function startStrictLocation() {
    // Wipe any stale IP-hub coordinates from earlier builds
    try {
        localStorage.removeItem('ghost_last_lat');
        localStorage.removeItem('ghost_last_lng');
    } catch (e) {}

    // If user explicitly set a custom location via SET LOCATION, respect it
    const customLat = parseFloat(localStorage.getItem('ghost_custom_lat'));
    const customLng = parseFloat(localStorage.getItem('ghost_custom_lng'));
    if (!isNaN(customLat) && !isNaN(customLng)) {
        hasAcquiredInitialFix = true;
        return;
    }

    const applyFix = (fix) => {
        const errorModal = document.getElementById('locationErrorModal');
        if (errorModal) errorModal.style.display = 'none';
        hasAcquiredInitialFix = true;
        window.setPlayerLocation(fix.lat, fix.lng, false);
        const accText = fix.accuracy ? ` (~${Math.round(fix.accuracy)}m)` : '';
        if (typeof showGameToast === 'function') {
            showGameToast(`Live GPS locked${accText}`);
        }
    };

    try {
        const fix = await requestBrowserGeo(true, 10000, 0);
        applyFix(fix);
    } catch (e1) {
        try {
            const fix = await requestBrowserGeo(false, 10000, 0);
            applyFix(fix);
        } catch (e2) {
            if (typeof showGameToast === 'function') {
                if (e2 && e2.code === 1) {
                    showGameToast("Location blocked by browser — click the tune/lock icon left of localhost:3006 and Allow Location.");
                } else {
                    showGameToast("Device GPS unavailable on this browser — check ChromeOS Location Settings or click SET LOCATION.");
                }
            }
        }
    }
}

// ==========================================
// INSTANT MAP INIT
// ==========================================
function initMapImmediately() {
    if (map) return;

    const customLat = parseFloat(localStorage.getItem('ghost_custom_lat'));
    const customLng = parseFloat(localStorage.getItem('ghost_custom_lng'));

    let lat = !isNaN(customLat) ? customLat : 53.4808;
    let lng = !isNaN(customLng) ? customLng : -2.2426;

    window.playerLat = lat;
    window.playerLng = lng;
    const latEl = document.getElementById('latVal');
    const lngEl = document.getElementById('lngVal');
    if (latEl) latEl.innerText = lat.toFixed(5);
    if (lngEl) lngEl.innerText = lng.toFixed(5);

    map = L.map('map', {
        zoomControl: false,
        keyboard: false
    }).setView([lat, lng], 19);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    map.on('contextmenu', (e) => {
        if (confirm(`Move Hunter to [${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}]?`)) {
            window.setPlayerLocation(e.latlng.lat, e.latlng.lng, true);
        }
    });

    setTimeout(() => { map.invalidateSize(); }, 400);

    if (typeof initPlayer === 'function') initPlayer();
    if (typeof initSpawner === 'function') initSpawner();
    else if (typeof performSpawnCycle === 'function') performSpawnCycle();

    applySpookyMapTheme();

    if (typeof showGameToast === 'function') {
        showGameToast('Locking onto your current location...');
    }
}

// Single unified DOM load handler for map, player, and spawns
window.addEventListener('DOMContentLoaded', () => {
    // Load map instantly, GPS will update position when ready
    initMapImmediately();
    startStrictLocation();

    const dexElement = document.querySelector('.rot-dex') || document.getElementById('rot-dex');
    if (dexElement && typeof paranormalSpawns !== 'undefined') {
        dexElement.innerText = `PARANORMAL DEX (0/${paranormalSpawns.length})`;
    }
});

// ==========================================
// PERCENTAGE STAT RATING SYSTEM (IVs) & STARS
// ==========================================

function rollRotQuality() {
    const rand = Math.random() * 100;
    if (rand < 1) {
        return Math.floor(Math.random() * 6) + 95; // 95 to 100 (1% chance)
    } else if (rand < 10) {
        return Math.floor(Math.random() * 15) + 80; // 80 to 94 (9% chance)
    } else if (rand < 50) {
        return Math.floor(Math.random() * 30) + 50; // 50 to 79 (40% chance)
    } else {
        return Math.floor(Math.random() * 49) + 1;  // 1 to 49 (50% chance)
    }
}

// Converts percentage (1-100) into visual 3-star string
function getStarRatingHtml(quality) {
    const q = quality || 50;
    const score = (q / 100) * 3; 
    
    let starsHtml = '';
    for (let i = 1; i <= 3; i++) {
        if (score >= i) {
            starsHtml += '⭐'; // Full star
        } else if (score >= i - 0.5) {
            starsHtml += '🌟'; // Half star / glowing star
        } else {
            starsHtml += '☆'; // Empty star
        }
    }
    return starsHtml;
}

function createNewRot(template, baseLevel = 1) {
    const quality = rollRotQuality(); 
    const qualityMultiplier = 0.7 + (quality / 100) * 0.8;

    const baseHp = template.baseHp || 50;
    const baseAtk = template.baseAtk || 15;
    const baseDef = template.baseDef || 10;

    const finalHp = Math.floor((baseHp + (baseLevel - 1) * 20) * qualityMultiplier);
    const finalAtk = Math.floor((baseAtk + (baseLevel - 1) * 5) * qualityMultiplier);
    const finalDef = Math.floor((baseDef + (baseLevel - 1) * 4) * qualityMultiplier);

    return {
        id: template.id,
        name: template.name,
        rarity: template.rarity,
        image: template.image,
        level: baseLevel,
        quality: quality,
        maxHp: finalHp,
        hp: finalHp,
        atk: finalAtk,
        def: finalDef,
        fainted: false,
        inGym: false
    };
}

window.inspectRot = function(index) {
    if (!playerData || !playerData.inventory || !playerData.inventory[index]) return;
    const rot = playerData.inventory[index];

    let existingModal = document.getElementById('inspectModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'inspectModal';
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(10, 10, 15, 0.95); z-index: 9999999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        color: #fff; font-family: monospace; padding: 20px; box-sizing: border-box;
    `;

    let qualityColor = '#aaa';
    if (rot.quality >= 95) qualityColor = '#ffcc00';
    else if (rot.quality >= 80) qualityColor = '#ff00ff';
    else if (rot.quality >= 50) qualityColor = '#00ccff';

    const starDisplay = getStarRatingHtml(rot.quality || 50);

    modal.innerHTML = `
        <div style="background: #110a1c; border: 2px solid ${qualityColor}; border-radius: 16px; padding: 30px; text-align: center; max-width: 350px; width: 100%; box-shadow: 0 0 30px rgba(0,0,0,0.8);">
            <img src="${rot.image || ''}" style="width: 100px; height: 100px; object-fit: contain; margin-bottom: 15px;" onerror="this.style.display='none';" />
            <h2 style="margin: 0 0 5px 0; color: #fff;">${rot.name}</h2>
            <p style="margin: 0 0 10px 0; font-size: 0.85rem; color: #aaa; text-transform: uppercase;">${rot.rarity || 'common'} • Lvl ${rot.level}</p>
            
            <div style="font-size: 1.3rem; margin-bottom: 12px; letter-spacing: 2px;">${starDisplay}</div>

            <div style="background: rgba(255,255,255,0.05); border-radius: 10px; padding: 12px; margin-bottom: 20px;">
                <div style="font-size: 1.1rem; font-weight: bold; color: ${qualityColor}; margin-bottom: 8px;">
                    Entity Power Rating: ${rot.quality || 50}%
                </div>
                <div style="font-size: 0.8rem; color: #ccc; display: flex; justify-content: space-around;">
                    <div>HP: ${rot.maxHp}</div>
                    <div>ATK: ${rot.atk}</div>
                    <div>DEF: ${rot.def}</div>
                </div>
            </div>

            <button onclick="document.getElementById('inspectModal').remove()" style="background: #333; color: #fff; border: none; padding: 12px 24px; font-weight: bold; border-radius: 8px; cursor: pointer; width: 100%;">BACK</button>
        </div>
    `;

    document.body.appendChild(modal);
};

// ==========================================
// RPG STAT ENGINE & FULL-SCREEN CARD UI
// ==========================================

window.calculateRotStats = function(rot) {
    const level = rot.level || 1;
    const qualityMultiplier = 0.7 + ((rot.quality || 50) / 100) * 0.8;
    
    const rarityGrowth = {
        'common': 1.0,
        'uncommon': 1.5,
        'rare': 2.2,
        'epic': 3.5,
        'secret': 6.0,
        'og': 8.5
    };
    
    const mult = rarityGrowth[(rot.rarity || 'common').toLowerCase()] || 1.0;

    let baseHp = 50;
    let baseAtk = 15;
    let baseDef = 10;

    if (typeof paranormalSpawns !== 'undefined') {
        const dbChar = paranormalSpawns.find(c => c.name.toLowerCase().trim() === rot.name.toLowerCase().trim());
        if (dbChar) {
            baseHp = dbChar.baseHp || 50;
            baseAtk = dbChar.baseAtk || 15;
            baseDef = dbChar.baseDef || 10;
        }
    }

    return {
        maxHp: Math.floor((baseHp + (level * 5 * mult)) * qualityMultiplier),
        atk: Math.floor((baseAtk + (level * 2 * mult)) * qualityMultiplier),
        def: Math.floor((baseDef + (level * 2 * mult)) * qualityMultiplier)
    };
};

window.openCardDetails = function(inventoryIndex) {
    if (typeof playerData === 'undefined' || !playerData.inventory || !playerData.inventory[inventoryIndex]) return;
    
    const rot = playerData.inventory[inventoryIndex];
    const stats = calculateRotStats(rot);
    const rarityColor = typeof window.getRarityColor === 'function' ? window.getRarityColor(rot.rarity) : '#ff0055';

    let rotImage = rot.image || '';

    const candyKey = rot.name.toUpperCase().trim();
    if (!playerData.candies) playerData.candies = {};
    const candyCount = playerData.candies[candyKey] || 0; 
    const levelUpCost = rot.level * 2; 

    const charData = typeof paranormalSpawns !== 'undefined' 
        ? paranormalSpawns.find(c => c.name.toLowerCase().trim() === rot.name.toLowerCase().trim())
        : null;

    let evolveButtonHtml = '';
    if (charData && charData.evolution) {
        const requiredCandies = charData.evolution.candyCost || 50;
        const canEvolve = candyCount >= requiredCandies;

        evolveButtonHtml = `
            <button onclick="window.evolveRot(${inventoryIndex}); openCardDetails(${inventoryIndex});" style="width: 100%; background: ${canEvolve ? '#ff0055' : '#333'}; color: ${canEvolve ? '#fff' : '#aaa'}; font-weight: bold; padding: 8px; border: none; border-radius: 5px; cursor: ${canEvolve ? 'pointer' : 'not-allowed'}; font-family: monospace; font-size: 0.8rem; margin-bottom: 8px;">
                ⚡ EVOLVE (${candyCount}/${requiredCandies})
            </button>
        `;
    }

    let detailModal = document.getElementById('cardDetailModal');
    if (!detailModal) {
        detailModal = document.createElement('div');
        detailModal.id = 'cardDetailModal';
        document.body.appendChild(detailModal);
    }

    detailModal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0, 0, 0, 0.95); z-index: 9999999; display: flex;
        flex-direction: column; align-items: center; justify-content: center;
        font-family: monospace; padding: 20px; color: #fff;
    `;

    const hpPercent = Math.min(100, (stats.maxHp / 2000) * 100);
    const atkPercent = Math.min(100, (stats.atk / 800) * 100);
    const defPercent = Math.min(100, (stats.def / 800) * 100);
    const starDisplay = getStarRatingHtml(rot.quality || 50);

    detailModal.innerHTML = `
        <div style="background: linear-gradient(180deg, #110a1c, ${rarityColor}44); border: 4px solid ${rarityColor}; border-radius: 20px; padding: 20px; width: 100%; max-width: 320px; text-align: center; box-shadow: 0 0 50px ${rarityColor}88; position: relative;">
            
            <button onclick="document.getElementById('cardDetailModal').style.display='none'" style="position: absolute; top: -15px; right: -15px; background: #ff0055; color: white; border: 3px solid #fff; border-radius: 50%; width: 40px; height: 40px; font-weight: bold; font-size: 1.2rem; cursor: pointer; z-index: 10;">X</button>

            <h2 style="color: ${rarityColor}; margin: 0 0 5px 0; text-transform: uppercase; font-size: 1.4rem;">${rot.name}</h2>
            <div style="font-size: 0.9rem; margin-bottom: 5px; color: #aaa; font-weight: bold;">Lvl ${rot.level || 1} | ${(rot.rarity || 'common').toUpperCase()}</div>
            <div style="font-size: 1.1rem; margin-bottom: 10px; letter-spacing: 1px;">${starDisplay}</div>
            <div style="font-size: 0.75rem; color: #ffcc00; margin-bottom: 12px; font-weight: bold; cursor: pointer;" onclick="inspectRot(${inventoryIndex})">Power Rating: ${rot.quality || 50}% (Click to Inspect)</div>
            
            <div style="width: 100%; height: 140px; background: transparent; border-radius: 10px; overflow: hidden; border: 2px solid #444; margin-bottom: 15px; display: flex; align-items: center; justify-content: center; cursor: pointer;" onclick="inspectRot(${inventoryIndex})">
                <img src="${rotImage}" style="max-width: 100%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.8));" onerror="this.style.display='none';">
            </div>

            <!-- Stats Section -->
            <div style="text-align: left; background: rgba(0,0,0,0.6); padding: 15px; border-radius: 10px; border: 1px solid #333; margin-bottom: 15px;">
                <div style="margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 4px; font-weight: bold;">
                        <span style="color: #00ff80;">❤️ HEALTH</span>
                        <span style="color: #fff;">${stats.maxHp}</span>
                    </div>
                    <div style="width: 100%; height: 12px; background: #222; border-radius: 6px; overflow: hidden; border: 1px solid #444;">
                        <div style="width: ${hpPercent}%; height: 100%; background: #00ff80; box-shadow: 0 0 8px #00ff80;"></div>
                    </div>
                </div>

                <div style="margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 4px; font-weight: bold;">
                        <span style="color: #ff0055;">⚔️ ATTACK</span>
                        <span style="color: #fff;">${stats.atk}</span>
                    </div>
                    <div style="width: 100%; height: 12px; background: #222; border-radius: 6px; overflow: hidden; border: 1px solid #444;">
                        <div style="width: ${atkPercent}%; height: 100%; background: #ff0055; box-shadow: 0 0 8px #ff0055;"></div>
                    </div>
                </div>

                <div style="margin-bottom: 5px;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 4px; font-weight: bold;">
                        <span style="color: #00ccff;">🛡️ DEFENSE</span>
                        <span style="color: #fff;">${stats.def}</span>
                    </div>
                    <div style="width: 100%; height: 12px; background: #222; border-radius: 6px; overflow: hidden; border: 1px solid #444;">
                        <div style="width: ${defPercent}%; height: 100%; background: #00ccff; box-shadow: 0 0 8px #00ccff;"></div>
                    </div>
                </div>
            </div>

            <!-- ESSENCE & UPGRADE UI -->
            <div style="background: rgba(0,0,0,0.8); padding: 10px; border-radius: 10px; border: 2px dashed ${rarityColor};">
                <div style="font-size: 1rem; color: #fff; font-weight: bold; margin-bottom: 10px;">
                    🔮 Essence: <span style="color: #00ccff;">${candyCount}</span>
                </div>
                
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    ${evolveButtonHtml}
                    <div style="display: flex; justify-content: space-between; gap: 10px;">
                        <button onclick="levelUpRot(${inventoryIndex})" style="flex: 1; background: #ff0055; color: #fff; font-weight: bold; padding: 8px; border: none; border-radius: 5px; cursor: pointer;">
                            LEVEL UP<br><span style="font-size: 0.7rem;">(Cost: ${levelUpCost})</span>
                        </button>
                        <button onclick="transferRot(${inventoryIndex})" style="flex: 1; background: #333; color: #fff; font-weight: bold; padding: 8px; border: none; border-radius: 5px; cursor: pointer;">
                            RELEASE<br><span style="font-size: 0.7rem;">(+1 Essence)</span>
                        </button>
                    </div>
                    <button onclick="if(typeof window.setActiveCompanion==='function'){ window.setActiveCompanion(${inventoryIndex}); openCardDetail(${inventoryIndex}); }" style="width: 100%; background: ${(playerData && (Number(playerData.activeFighterIndex) || 0) === inventoryIndex) ? '#064e3b' : '#34d399'}; color: ${(playerData && (Number(playerData.activeFighterIndex) || 0) === inventoryIndex) ? '#34d399' : '#05020a'}; border: 1.5px solid #34d399; font-weight: 900; padding: 9px; border-radius: 6px; cursor: pointer; font-family: monospace; font-size: 0.8rem;">
                        ${(playerData && (Number(playerData.activeFighterIndex) || 0) === inventoryIndex) ? 'ACTIVE BATTLE COMPANION' : 'SET AS BATTLE COMPANION (+ATK BOOST)'}
                    </button>
                </div>
            </div>

        </div>
    `;
    detailModal.style.display = 'flex';
};

// ==========================================
// ESSENCE ECONOMY LOGIC
// ==========================================

window.levelUpRot = function(index) {
    if (typeof playerData === 'undefined' || !playerData.inventory || !playerData.inventory[index]) return;
    
    const rot = playerData.inventory[index];
    const cost = rot.level * 2; 
    const candyKey = rot.name.toUpperCase().trim();
    
    if (!playerData.candies) playerData.candies = {};

    if ((playerData.candies[candyKey] || 0) >= cost) {
        playerData.candies[candyKey] -= cost;
        rot.level++;
        
        const newStats = calculateRotStats(rot);
        rot.maxHp = newStats.maxHp;
        rot.hp = newStats.maxHp;
        rot.atk = newStats.atk;
        rot.def = newStats.def;
        
        if (typeof window.saveGameData === 'function') window.saveGameData();
        
        openCardDetails(index);
        showGameToast(`🎉 Successfully leveled up ${rot.name} to Lvl ${rot.level}!`);
    } else {
        showGameToast(`❌ Not enough essence! Need ${cost} essence.`);
    }
};

window.transferRot = function(index) {
    if (typeof playerData === 'undefined' || !playerData.inventory || !playerData.inventory[index]) return;
    
    if (playerData.inventory.length <= 1) {
        showGameToast("🚨 You cannot release your very last entity!");
        return;
    }

    const rot = playerData.inventory[index];
    const candyKey = rot.name.toUpperCase().trim();
    
    if (confirm(`⚠️ Are you sure you want to release this Lvl ${rot.level} ${rot.name} back to the spirit realm? You will receive 1 Essence. This CANNOT be undone.`)) {
        
        if (!playerData.candies) playerData.candies = {};
        playerData.candies[candyKey] = (playerData.candies[candyKey] || 0) + 1;
        playerData.inventory.splice(index, 1);
        
        if (playerData.activeFighterIndex >= playerData.inventory.length) {
            playerData.activeFighterIndex = 0;
        } else if (playerData.activeFighterIndex === index) {
            playerData.activeFighterIndex = 0; 
        } else if (playerData.activeFighterIndex > index) {
            playerData.activeFighterIndex--; 
        }
        
        if (typeof window.saveGameData === 'function') window.saveGameData();
        
        document.getElementById('cardDetailModal').style.display = 'none';
        if (typeof window.renderInventory === 'function') window.renderInventory();
        showGameToast(`🔮 Released ${rot.name} for 1 Essence!`);
    }
};