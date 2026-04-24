// ─── AUDIO SYSTEM (Web Audio API — no external libs) ─────────────────────────
const AudioSys = {
    ctx: null,
    _laughCD: 0,
    _cryCD: 0,

    init: function(scene) {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch(e) { console.warn('AudioContext unavailable'); }
        this.scene = scene;
    },

    _resume: function() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    _osc: function(type, freq, vol, dur, freqEnd, when) {
        if (!this.ctx) return;
        const t = when ?? this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.start(t); osc.stop(t + dur + 0.01);
    },

    _noise: function(vol, dur, filterFreq, filterType) {
        if (!this.ctx) return;
        const len = this.ctx.sampleRate * dur;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3)) * vol;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = filterType || 'bandpass';
        filt.frequency.value = filterFreq || 1500;
        filt.Q.value = 3;
        src.connect(filt); filt.connect(this.ctx.destination);
        src.start();
    },

    playPickup: function() {
        this._resume();
        // Bright ascending chime
        this._osc('sine', 500, 0.25, 0.08, 1100);
        this._osc('sine', 800, 0.15, 0.12, 1600, (this.ctx?.currentTime ?? 0) + 0.06);
    },

    playHit: function() {
        this._resume();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        // Sharp click transient (very short noise burst — the "impact")
        const sRate = this.ctx.sampleRate;
        const clickLen = Math.floor(sRate * 0.012);
        const clickBuf = this.ctx.createBuffer(1, clickLen, sRate);
        const cd = clickBuf.getChannelData(0);
        for (let i = 0; i < clickLen; i++) {
            cd[i] = (Math.random() * 2 - 1) * (1 - i / clickLen);
        }
        const clickSrc = this.ctx.createBufferSource();
        clickSrc.buffer = clickBuf;
        const clickGain = this.ctx.createGain();
        clickGain.gain.setValueAtTime(0.55, now);
        clickSrc.connect(clickGain);
        clickGain.connect(this.ctx.destination);
        clickSrc.start(now);

        // Metallic ring — three harmonics, fast exponential decay
        [1600, 2350, 3100].forEach((freq, i) => {
            const osc  = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.18 / (i + 1), now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 - i * 0.04);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        });
    },

    playCrateBreak: function() {
        this._resume();
        // Woody thud + crack
        this._noise(0.8, 0.2, 600, 'lowpass');
        this._osc('square', 120, 0.2, 0.15, 60);
    },

    playKill: function() {
        this._resume();
        // Victory fanfare — ascending triad
        const base = this.ctx?.currentTime ?? 0;
        [[440, 0], [554, 0.07], [659, 0.14], [880, 0.21]].forEach(([f, dt]) => {
            this._osc('triangle', f, 0.22, 0.35, f * 1.02, base + dt);
        });
    },

    playLaugh: function() {
        const now = Date.now();
        if (now - this._laughCD < 2000) return;
        this._laughCD = now;
        this._resume();
        if (!this.ctx) return;
        // Cartoon "HA HA HA" — three staccato bursts with vibrato
        const base = this.ctx.currentTime;
        [0, 0.14, 0.28].forEach((tOffset, burst) => {
            const osc  = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            // Vibrato LFO
            const lfo     = this.ctx.createOscillator();
            const lfoGain = this.ctx.createGain();
            lfo.frequency.value  = 9;
            lfoGain.gain.value   = 18;
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);

            osc.type = 'sawtooth';
            const baseFreq = 340 + burst * 55;
            osc.frequency.setValueAtTime(baseFreq, base + tOffset);
            osc.frequency.linearRampToValueAtTime(baseFreq * 1.15, base + tOffset + 0.09);

            gain.gain.setValueAtTime(0.001, base + tOffset);
            gain.gain.linearRampToValueAtTime(0.22, base + tOffset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, base + tOffset + 0.11);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            lfo.start(base + tOffset);  lfo.stop(base + tOffset + 0.13);
            osc.start(base + tOffset);  osc.stop(base + tOffset + 0.13);
        });
    },

    playCry: function() {
        const now = Date.now();
        if (now - this._cryCD < 2000) return;
        this._cryCD = now;
        this._resume();
        if (!this.ctx) return;
        // "WAAAH" — pitch peak then fast fall, tremolo panic shake
        const base = this.ctx.currentTime;
        const osc  = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        // Tremolo LFO
        const lfo     = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value  = 11;
        lfoGain.gain.value   = 0.12;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, base);
        osc.frequency.linearRampToValueAtTime(820, base + 0.06);  // WAAAH peak
        osc.frequency.exponentialRampToValueAtTime(180, base + 0.65); // fall

        gain.gain.setValueAtTime(0.001, base);
        gain.gain.linearRampToValueAtTime(0.28, base + 0.06);
        gain.gain.setValueAtTime(0.28, base + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, base + 0.7);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        lfo.start(base);  lfo.stop(base + 0.72);
        osc.start(base);  osc.stop(base + 0.72);
    }
};

window.AudioSys = AudioSys;

// ─── COMBAT SYSTEM ───────────────────────────────────────────────────────────
window.CombatSys = {
    resolveHit: function(ka, kb) {
        let pwrA = ka.power * (ka.owner?.stats ? ka.owner.stats.powerMultiplier : 1);
        let pwrB = kb.power * (kb.owner?.stats ? kb.owner.stats.powerMultiplier : 1);
        return pwrA >= pwrB;
    }
};

// ─── UPGRADES ────────────────────────────────────────────────────────────────
window.UPGRADES = [
    {
        id: 'speed_build', name: 'Swift Blades',
        pos: '+20% Speed & Turn rate', neg: '-15% Blade Power',
        apply: (p) => { p.stats.speedMultiplier *= 1.2; p.stats.controlFactor *= 1.5; p.stats.powerMultiplier *= 0.85; }
    },
    {
        id: 'power_build', name: 'Heavy Blades',
        pos: '+50% Blade Power', neg: '-15% Speed',
        apply: (p) => { p.stats.powerMultiplier *= 1.5; p.stats.speedMultiplier *= 0.85; }
    },
    {
        id: 'density_build', name: 'Dense Orbit',
        pos: '+8 Max Orbit Blades', neg: 'Slightly slower turns',
        apply: (p) => { p.stats.maxOrbitBlades += 8; p.stats.controlFactor *= 0.8; }
    },
    {
        id: 'risk_build', name: 'Glass Edge',
        pos: 'Double Blade Power', neg: 'Lose 2 extra blades on hit',
        apply: (p) => { p.stats.powerMultiplier *= 2.0; p.stats.lossMultiplier += 2; }
    },
    {
        id: 'stealth_build', name: 'Shadow Drift',
        pos: 'Faster stealth activation', neg: '-10% speed when visible',
        apply: (p) => { p.stats.stealthActivationTime *= 0.5; p.stats.visibleSpeedMultiplier *= 0.9; }
    }
];
