class Bot extends window.Player {
    constructor(scene, x, y, name, charType) {
        super(scene, x, y, name, charType, false);
        this.state          = 'LOOT';
        this.lastStateChange = 0;
        this.wanderDir      = new Phaser.Math.Vector2(Math.random() - 0.5, Math.random() - 0.5).normalize();
    }

    updateAI(time, players, freeKnives) {
        if (!this.alive) return;

        // ── Find nearest visible opponent ─────────────────────────────────────
        let nearestPlayer = null;
        let nearestDist   = Infinity;

        players.forEach(p => {
            if (p !== this && p.alive && !p.isStealthed) {
                const d = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
                if (d < 650 && d < nearestDist) {
                    nearestDist   = d;
                    nearestPlayer = p;
                }
            }
        });

        let targetDir = new Phaser.Math.Vector2();

        // ── AI state machine ──────────────────────────────────────────────────
        if (nearestPlayer) {
            const myPower   = this.knives.length;
            const theirPower = nearestPlayer.knives.length;

            if (myPower > theirPower + 2) {
                // Dominating — CHASE
                if (this.state !== 'CHASE') {
                    this.state = 'CHASE';
                    window.AudioSys.playLaugh();
                }
                targetDir.set(
                    nearestPlayer.x - this.x,
                    nearestPlayer.y - this.y
                ).normalize();

            } else if (myPower < theirPower) {
                // Outmatched — ESCAPE
                if (this.state !== 'ESCAPE') {
                    this.state = 'ESCAPE';
                    window.AudioSys.playCry();
                }
                targetDir.set(
                    this.x - nearestPlayer.x,
                    this.y - nearestPlayer.y
                ).normalize();

            } else {
                this.state = 'LOOT';
            }
        } else {
            this.state = 'LOOT';
        }

        // ── LOOT: move toward nearest free knife ──────────────────────────────
        if (this.state === 'LOOT') {
            let bestKnife = null;
            let kDist     = Infinity;

            freeKnives.forEach(k => {
                if (!k.collected) {
                    const d = Phaser.Math.Distance.Between(this.x, this.y, k.x, k.y);
                    if (d < kDist) { kDist = d; bestKnife = k; }
                }
            });

            if (bestKnife) {
                targetDir.set(bestKnife.x - this.x, bestKnife.y - this.y).normalize();
            } else {
                // Wander
                if (time > this.lastStateChange + 2000) {
                    this.wanderDir.set(Math.random() - 0.5, Math.random() - 0.5).normalize();
                    this.lastStateChange = time;
                }
                targetDir.copy(this.wanderDir);
            }
        }

        // ── Sync animation state to AI state ──────────────────────────────────
        const speedMap = { CHASE: 'CHASE', ESCAPE: 'ESCAPE', LOOT: 'RUN' };
        this.setAnimState(speedMap[this.state] ?? 'WALK');

        this.moveTowards(targetDir.x, targetDir.y);
    }
}

window.Bot = Bot;
