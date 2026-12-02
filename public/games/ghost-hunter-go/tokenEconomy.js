// =================================================================
// GHOST HUNTER GO - IN-GAME ECTO ECONOMY (tokenEconomy.js)
// Pure In-Game RPG Currency (ECTO) — Zero Crypto / Zero Web3
// =================================================================

class InGameEconomy {
    constructor() {
        this.symbol = "ECTO";
    }

    getVaultBalance() {
        if (typeof playerData !== 'undefined' && playerData) {
            if (typeof playerData.rotBalance === 'undefined') {
                playerData.rotBalance = typeof playerData.currency === 'number' ? playerData.currency : 500;
            }
            return Number(playerData.rotBalance) || 0;
        }
        return 0;
    }

    setVaultBalance(amount) {
        const clean = Math.max(0, Math.floor(Number(amount) || 0));
        if (typeof playerData !== 'undefined' && playerData) {
            playerData.rotBalance = clean;
            playerData.currency = clean;
            if (typeof saveGameData === 'function') saveGameData();
        }
        if (typeof window.updateHudEconomy === 'function') window.updateHudEconomy();
        return clean;
    }

    getState() {
        return {
            isConnected: false,
            shortAddress: "",
            onChainBalance: "0",
            vaultBalance: this.getVaultBalance(),
            symbol: this.symbol
        };
    }
}

window.tokenEconomy = new InGameEconomy();

window.updateHudEconomy = function () {
    const balance = window.tokenEconomy ? window.tokenEconomy.getVaultBalance() : 0;
    const hudBalanceEl = document.getElementById('rotBalance');
    if (hudBalanceEl) hudBalanceEl.innerText = balance.toLocaleString();
    const shopBalanceEl = document.getElementById('shopCoinBalance');
    if (shopBalanceEl) shopBalanceEl.innerText = balance.toLocaleString();
    const marketBalanceEl = document.getElementById('marketVaultBalance');
    if (marketBalanceEl) marketBalanceEl.innerText = `${balance.toLocaleString()} ECTO`;
};
