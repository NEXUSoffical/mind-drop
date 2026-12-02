// trade.js - Entity Trade-In & Shiny Reroll Engine

function getRerollCost(rarity) {
    switch ((rarity || 'common').toLowerCase()) {
        case 'common': return 10;
        case 'uncommon': return 7;
        case 'rare': return 5;
        case 'epic': return 3;
        case 'legendary': return 2;
        case 'secret': return 2;
        default: return 10;
    }
}

window.openTradeInMenu = function() {
    let existing = document.getElementById('tradeInModal');
    if (existing) existing.remove();

    if (!window.playerData || !window.playerData.inventory) {
        alert("Your vault is empty!");
        return;
    }

    // Group inventory by species (ignoring fainted or gym defenders)
    let counts = {};
    window.playerData.inventory.forEach(rot => {
        if (rot.fainted || rot.inGym) return;
        if (!counts[rot.name]) {
            counts[rot.name] = { count: 0, rarity: rot.rarity, image: rot.image };
        }
        counts[rot.name].count++;
    });

    const modal = document.createElement('div');
    modal.id = 'tradeInModal';
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100%; max-height: -webkit-fill-available;
        background: rgba(10, 5, 15, 0.98); backdrop-filter: blur(12px);
        z-index: 999999; display: flex; flex-direction: column; align-items: center;
        color: #fff; font-family: monospace; padding: 20px; box-sizing: border-box; overflow: hidden;
    `;

    let html = `
        <div style="width: 100%; max-width: 600px; display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #9900ff; padding-bottom: 15px;">
            <div>
                <h2 style="color: #9900ff; font-size: 1.8rem; text-shadow: 0 0 15px rgba(153,0,255,0.6); margin: 0 0 5px 0;">♻️ CONTAINMENT REROLL</h2>
                <p style="font-size: 0.75rem; color: #aaa; margin: 0;">Trade in duplicates for a chance at Perfect Stats or a Shiny!</p>
            </div>
            <button onclick="document.getElementById('tradeInModal').remove()" style="background: #ff0055; color: #fff; border: 2px solid #fff; border-radius: 50%; width: 40px; height: 40px; font-weight: bold; font-size: 1.2rem; cursor: pointer; box-shadow: 0 0 10px rgba(255,0,85,0.5);">X</button>
        </div>
        <div style="width: 100%; max-width: 600px; flex: 1; overflow-y: auto; margin-top: 20px; display: flex; flex-direction: column; gap: 12px; padding-bottom: 20px;">
    `;

    let hasOptions = false;

    Object.keys(counts).forEach(name => {
        let data = counts[name];
        let cost = getRerollCost(data.rarity);
        let canTrade = data.count >= cost;
        hasOptions = true;

        html += `
            <div style="background: #110a1c; border: 2px solid ${canTrade ? '#00ff80' : '#333'}; border-radius: 12px; padding: 15px; display: flex; align-items: center; justify-content: space-between; box-shadow: ${canTrade ? '0 0 15px rgba(0,255,128,0.2)' : 'none'};">
                <div style="display: flex; align-items: center; gap: 15px;">
                    <img src="${data.image}" style="width: 50px; height: 50px; object-fit: contain; filter: drop-shadow(0 0 5px rgba(255,255,255,0.2));">
                    <div>
                        <div style="font-weight: bold; font-size: 1.1rem; color: #fff;">${name}</div>
                        <div style="font-size: 0.75rem; color: #aaa;">Owned: <span style="color: ${canTrade ? '#00ff80' : '#ff0055'}; font-weight: bold;">${data.count}</span> / ${cost} Required</div>
                    </div>
                </div>
                <button onclick="executeTradeIn('${name}', ${cost}, '${data.rarity}', '${data.image}')" ${canTrade ? '' : 'disabled'} style="background: ${canTrade ? '#9900ff' : '#222'}; color: ${canTrade ? '#fff' : '#555'}; border: 2px solid ${canTrade ? '#9900ff' : '#444'}; padding: 10px 15px; font-weight: bold; border-radius: 8px; cursor: ${canTrade ? 'pointer' : 'not-allowed'}; box-shadow: ${canTrade ? '0 0 10px rgba(153,0,255,0.5)' : 'none'};">
                    TRADE IN
                </button>
            </div>
        `;
    });

    if (!hasOptions) {
        html += `<div style="text-align: center; color: #777; padding: 40px;">No entities available for trade-in. Go hunt!</div>`;
    }

    html += `</div>`;
    modal.innerHTML = html;
    document.body.appendChild(modal);
};

window.executeTradeIn = function(name, cost, rarity, image) {
    if (!confirm(`Are you sure you want to permanently delete ${cost} ${name}s to roll for a new one?`)) return;

    let removed = 0;
    let newInventory = [];
    
    // Remove the exact cost amount of that specific entity
    for (let i = 0; i < window.playerData.inventory.length; i++) {
        let rot = window.playerData.inventory[i];
        if (removed < cost && rot.name === name && !rot.fainted && !rot.inGym) {
            removed++;
        } else {
            newInventory.push(rot);
        }
    }

    if (removed < cost) {
        alert("Error: Not enough conscious entities.");
        return;
    }

    window.playerData.inventory = newInventory;

    // THE SLOT MACHINE ROLL
    let isShiny = Math.random() < 0.05; // 5% Chance for Shiny
    let qualityRoll = Math.floor(Math.random() * 101); // 0% to 100% Quality

    let pLevel = window.playerData.accountLevel || 1;
    let newLevel = Math.max(1, pLevel - Math.floor(Math.random() * 3)); // Close to player level

    // Scale stats strictly based on the Quality Roll
    let baseHp = 40 + (newLevel * 10);
    let baseAtk = 10 + (newLevel * 2);
    let finalHp = Math.floor(baseHp + (baseHp * (qualityRoll / 100)));
    let finalAtk = Math.floor(baseAtk + (baseAtk * (qualityRoll / 100)));

    const newEntity = {
        name: name, rarity: rarity, image: image, level: newLevel,
        quality: qualityRoll, maxHp: finalHp, hp: finalHp, currentHp: finalHp,
        atk: finalAtk, def: Math.floor(finalAtk * 0.6), fainted: false, shiny: isShiny
    };

    window.playerData.inventory.push(newEntity);
    if (typeof window.saveGameData === 'function') window.saveGameData();

    document.getElementById('tradeInModal').remove();
    showTradeInResult(newEntity);
};

function showTradeInResult(entity) {
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0,0,0,0.95); z-index: 9999999; display: flex; flex-direction: column;
        align-items: center; justify-content: center; font-family: monospace; color: #fff; text-align: center;
    `;

    let qualityColor = entity.quality >= 90 ? '#ffcc00' : (entity.quality >= 70 ? '#00ff80' : '#aaa');
    let title = entity.shiny ? '✨ SHINY ENTITY FORGED! ✨' : 'RITUAL COMPLETE';
    let titleColor = entity.shiny ? '#00ffff' : '#9900ff';

    modal.innerHTML = `
        <h2 style="color: ${titleColor}; font-size: 2rem; text-shadow: 0 0 20px ${titleColor}; margin-bottom: 20px;">${title}</h2>
        <div style="background: #110a1c; border: 3px solid ${titleColor}; border-radius: 15px; padding: 30px; box-shadow: 0 0 40px ${titleColor}44;">
            <img src="${entity.image}" style="width: 120px; height: 120px; object-fit: contain; filter: drop-shadow(0 0 15px ${titleColor}) ${entity.shiny ? 'brightness(1.3) contrast(1.5)' : ''}; margin-bottom: 15px;">
            <h3 style="font-size: 1.5rem; margin-bottom: 5px;">${entity.name.toUpperCase()}</h3>
            <div style="font-size: 0.9rem; color: #aaa; margin-bottom: 15px;">LEVEL ${entity.level}</div>
            
            <div style="background: rgba(0,0,0,0.5); padding: 15px; border-radius: 10px; border: 1px solid #333;">
                <div style="font-size: 1.2rem; font-weight: bold; color: ${qualityColor}; margin-bottom: 10px;">${entity.quality}% GENETICS</div>
                <div style="display: flex; justify-content: space-around; gap: 20px;">
                    <div><div style="font-size: 0.7rem; color: #aaa;">HP</div><div style="color: #00ff80; font-weight: bold;">${entity.maxHp}</div></div>
                    <div><div style="font-size: 0.7rem; color: #aaa;">ATK</div><div style="color: #ff0055; font-weight: bold;">${entity.atk}</div></div>
                </div>
            </div>
        </div>
        <button onclick="this.parentElement.remove(); window.openTradeInMenu();" style="margin-top: 30px; background: #222; color: #fff; border: 2px solid #555; padding: 12px 30px; font-weight: bold; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 1.1rem;">CONTINUE</button>
    `;
    document.body.appendChild(modal);
}