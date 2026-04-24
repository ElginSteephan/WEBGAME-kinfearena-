class Player extends Phaser.GameObjects.Container {
    constructor(scene, x, y, name, charType, isPlayer = false) {
        super(scene, x, y);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.isPlayer = isPlayer;
        this.name     = name;
        this.charType = charType;
        this.knives   = [];
        this.alive    = true;
        this.kills    = 0;

        this.stats = {
            speedMultiplier:       1.0,
            powerMultiplier:       1.0,
            maxOrbitBlades:        12,
            controlFactor:         1.0,
            lossMultiplier:        1,
            stealthActivationTime: 1000,
            visibleSpeedMultiplier:1.0
        };

        // Animation states
        this._animState = 'IDLE';
        this._animPhase = Math.random() * Math.PI * 2;
        this._shakeX    = 0;
        this._shakeY    = 0;

        // Shadow
        this.shadow = scene.add.ellipse(0, 45, 40, 15, 0x000000, 0.4);

        // Character Sprite
        this.sprite = scene.add.sprite(0, 0, 'player');
        this.sprite.setScale(0.85);
        this.sprite.play(`${charType}_idle`);

        // Name + score labels
        this.nameText  = scene.add.text(0, -60, name, {
            fontSize: '14px', fill: isPlayer ? '#22ff88' : '#ffffff',
            fontFamily: 'Outfit', stroke: '#000000', strokeThickness: 4, fontStyle: 'bold'
        }).setOrigin(0.5);
        this.scoreText = scene.add.text(0, -45, '0', {
            fontSize: '18px', fill: '#ffffff',
            fontFamily: 'Outfit', stroke: '#000000', strokeThickness: 5, fontStyle: '900'
        }).setOrigin(0.5);
        
        // Emote bubble
        this.emoteBubble = scene.add.container(30, -50);
        let bubbleBg = scene.add.graphics();
        bubbleBg.fillStyle(0xffffff, 1);
        bubbleBg.fillRoundedRect(-15, -15, 30, 30, 8);
        let pointer = scene.add.triangle(-5, 12, 0, 0, 10, 0, -10, 10, 0xffffff);
        this.emoteText = scene.add.text(0, 0, '', { fontSize: '16px' }).setOrigin(0.5);
        this.emoteBubble.add([bubbleBg, pointer, this.emoteText]);
        this.emoteBubble.setVisible(false);

        this.nameGroup = scene.add.container(0, 0, [this.nameText, this.scoreText, this.emoteBubble]);

        // Player indicator
        if (isPlayer) {
            this.indicator = scene.add.triangle(0, -80, 0, -5, 5, 0, -5, 0, 0x22ff66);
            this.indicator.setAlpha(0.9);
            this.nameGroup.add(this.indicator);
        }

        this.add([this.shadow, this.sprite, this.nameGroup]);
        this.body.setCircle(20, -20, -20);

        // Stealth
        this.inBush      = false;
        this.stealthTimer = null;
        this.isStealthed  = false;
    }

    setAnimState(state) {
        if (this._animState !== state) {
            this._animState = state;
            this.sprite.play(`${this.charType}_${state.toLowerCase()}`, true);
            
            // Trigger emotions based on state
            if (state === 'CHASE') {
                this.showEmote('😈');
            } else if (state === 'ESCAPE') {
                this.showEmote('😰');
            }
        }
    }

    showEmote(emoji) {
        this.emoteText.setText(emoji);
        this.emoteBubble.setVisible(true);
        this.emoteBubble.setScale(0);
        this.scene.tweens.add({
            targets: this.emoteBubble,
            scale: 1,
            duration: 200,
            ease: 'Back.easeOut',
            onComplete: () => {
                this.scene.time.delayedCall(1500, () => {
                    this.scene.tweens.add({
                        targets: this.emoteBubble,
                        scale: 0,
                        duration: 150,
                        onComplete: () => this.emoteBubble.setVisible(false)
                    });
                });
            }
        });
    }

    updateAnimation(dt) {
        // Frame-by-frame animation is handled by Phaser automatically.
        // We only add optional visual polish.
    }

    addKnife(knife) {
        this.knives.push(knife);
        knife.collect(this);
        this.scoreText.setText(this.knives.length.toString());
        if (this.isPlayer) window.AudioSys.playPickup();

        this.scene.collectEmitter.emitParticleAt(this.x, this.y, 1);

        this.scene.tweens.add({
            targets: this.sprite, scaleX: 0.9, scaleY: 0.9, yoyo: true, duration: 90
        });
    }

    removeKnife(knife) {
        let idx = this.knives.indexOf(knife);
        if (idx > -1) this.knives.splice(idx, 1);
        this.scoreText.setText(this.knives.length.toString());
    }

    die() {
        this.alive = false;
        this.setVisible(false);
        this.body.checkCollision.none = true;
        let drop = [...this.knives];
        drop.forEach(k => {
            this.removeKnife(k);
            k.drop(
                this.x + Phaser.Math.Between(-30, 30),
                this.y + Phaser.Math.Between(-30, 30)
            );
        });
        
        this.scene.burstEmitter.emitParticleAt(this.x, this.y, 5);
        window.AudioSys.playKill();
    }

    updateOrbit(time, delta) {
        const speed = 0.003;
        const r     = 65; // Fixed radius as requested
        const max   = this.stats.maxOrbitBlades;

        let visible = this.knives.slice(0, max);
        let hidden  = this.knives.slice(max);

        visible.forEach((k, i) => {
            // Perfect circle evenly spaced
            let angle = (Math.PI * 2 / visible.length) * i + (time * speed);
            k.x = this.x + Math.cos(angle) * r;
            k.y = this.y + Math.sin(angle) * r;
            k.rotation  = angle + Math.PI / 2;
            k.alpha      = this.isStealthed ? 0.3 : 1;
            k.setVisible(true);
            k.activeOrbit = true;
        });

        hidden.forEach(k => {
            k.setVisible(false);
            k.x = this.x; k.y = this.y;
            k.activeOrbit = false;
        });

        this.updateAnimation(delta);
    }

    moveTowards(dirX, dirY) {
        if (!this.alive) return;

        let speedMult = this.stats.speedMultiplier;
        if (!this.isStealthed && !this.inBush) {
            speedMult *= this.stats.visibleSpeedMultiplier;
        }

        const maxSpd = window.Config.MAX_SPEED * speedMult;
        const targetVx = dirX * maxSpd;
        const targetVy = dirY * maxSpd;

        const lerp = window.Config.LERP_FACTOR * this.stats.controlFactor;
        const nx = Phaser.Math.Linear(this.body.velocity.x, targetVx, lerp);
        const ny = Phaser.Math.Linear(this.body.velocity.y, targetVy, lerp);
        this.body.setVelocity(nx, ny);

        // No body rotation to face movement, top-down perspective keeps character upright
        // We only flip the sprite left/right based on X velocity
        if (nx < -5) {
            this.sprite.flipX = true;
        } else if (nx > 5) {
            this.sprite.flipX = false;
        }

        if (this.isPlayer) {
            const spd = Math.sqrt(nx * nx + ny * ny);
            if (spd < 10) {
                this.setAnimState('IDLE');
            } else if (spd < maxSpd * 0.5) {
                this.setAnimState('WALK');
            } else {
                this.setAnimState('RUN');
            }
        }

        if (this.inBush && nx * nx + ny * ny < 10) {
            if (!this.isStealthed && !this.stealthTimer) {
                this.stealthTimer = this.scene.time.delayedCall(
                    this.stats.stealthActivationTime, () => {
                        this.isStealthed = true;
                        this.alpha = 0.4;
                    }
                );
            }
        } else {
            this.isStealthed = false;
            this.alpha = 1;
            if (this.stealthTimer) { this.stealthTimer.remove(); this.stealthTimer = null; }
        }

        this.x = Phaser.Math.Clamp(this.x, 0, window.Config.WORLD_SIZE);
        this.y = Phaser.Math.Clamp(this.y, 0, window.Config.WORLD_SIZE);
        this.inBush = false;
        this.setDepth(this.y);
    }
}

window.Player = Player;
