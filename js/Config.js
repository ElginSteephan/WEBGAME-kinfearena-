window.Config = {
    WORLD_SIZE: 5000,
    INITIAL_KNIVES: 600,
    MIN_BLADES_ON_MAP: 50,
    INITIAL_CRATES: 120,
    INITIAL_BUSHES: 80,
    MAX_BOTS: 24,
    
    // Movement
    MAX_SPEED: 350,
    LERP_FACTOR: 0.2, // "Instant direction change with slight smoothing" as requested
    
    // Rarity Definitions
    RARITY: {
        COMMON: { frame: 'blade_common', power: 1, prob: 0.60, glowColor: 0xffffff },
        RARE: { frame: 'blade_rare', power: 2, prob: 0.25, glowColor: 0x3b82f6 },
        EPIC: { frame: 'blade_epic', power: 5, prob: 0.10, glowColor: 0xa855f7 },
        LEGENDARY: { frame: 'blade_legendary', power: 10, prob: 0.05, glowColor: 0xeab308 }
    },
    
    getSetupByPower: function(pwr) {
        if(pwr >= 10) return this.RARITY.LEGENDARY;
        if(pwr >= 5) return this.RARITY.EPIC;
        if(pwr >= 2) return this.RARITY.RARE;
        return this.RARITY.COMMON;
    },

    getRandomRarity: function() {
        let r = Math.random();
        if (r < this.RARITY.LEGENDARY.prob) return this.RARITY.LEGENDARY;
        r -= this.RARITY.LEGENDARY.prob;
        if (r < this.RARITY.EPIC.prob) return this.RARITY.EPIC;
        r -= this.RARITY.EPIC.prob;
        if (r < this.RARITY.RARE.prob) return this.RARITY.RARE;
        return this.RARITY.COMMON;
    }
};
