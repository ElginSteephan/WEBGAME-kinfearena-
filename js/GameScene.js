class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        // Load the new game sheet
        this.load.image('atlas', 'assets/game_sheet.png');
        this.load.spritesheet('player', 'assets/game_sheet.png', { frameWidth: 128, frameHeight: 128 });
        this.load.image('grass', 'assets/grass.png');
    }

    create() {
        const tex = this.textures.get('atlas');
        
        // --- 1. Slicing Characters & Animations ---
        // (Removed manual slicing for characters per user request - using spritesheet)
        
        if (!tex.has('blade_common')) {

            // --- 2. Slicing Blades ---
            // 5 rarities, bottom left. ~y=580
            const bladeStartX = 20;
            const bladeStartY = 590;
            const bladeW = 140;
            const bladeH = 140;
            const bladeNames = ['blade_common', 'blade_rare', 'blade_epic', 'blade_legendary', 'blade_mythic'];
            bladeNames.forEach((name, i) => {
                tex.add(name, 0, bladeStartX + i * bladeW, bladeStartY, bladeW, bladeH);
            });

            // --- 3. Slicing Effects ---
            // Blade trail, Hit spark, Collect effect, Death burst
            const fxStartX = 900;
            const fxStartY = 590;
            const fxW = 180;
            const fxH = 180;
            tex.add('fx_trail', 0, fxStartX, fxStartY, fxW, fxH);
            tex.add('fx_spark', 0, fxStartX + fxW, fxStartY, fxW, fxH);
            tex.add('fx_collect', 0, fxStartX + fxW*2, fxStartY, fxW, fxH);
            tex.add('fx_burst', 0, fxStartX + fxW*3, fxStartY, fxW, fxH);

            // Using the same crate/bush for now as placeholders or grab some random patch
            tex.add('crate', 0, 100, 100, 80, 80);
            tex.add('bush', 0, 200, 100, 80, 80);
        }

        // --- Create Phaser Animations from Spritesheet ---
        this.anims.create({
            key: 'water_idle',
            frames: this.anims.generateFrameNumbers('player', { start: 0, end: 5 }),
            frameRate: 8,
            repeat: -1
        });
        
        this.anims.create({
            key: 'water_run',
            frames: this.anims.generateFrameNumbers('player', { start: 6, end: 11 }),
            frameRate: 12,
            repeat: -1
        });
        
        this.anims.create({
            key: 'water_chase',
            frames: this.anims.generateFrameNumbers('player', { start: 12, end: 17 }),
            frameRate: 15,
            repeat: -1
        });
        
        this.anims.create({
            key: 'water_escape',
            frames: this.anims.generateFrameNumbers('player', { start: 18, end: 23 }),
            frameRate: 15,
            repeat: -1
        });

        this.physics.world.setBounds(0, 0, window.Config.WORLD_SIZE, window.Config.WORLD_SIZE);
        
        window.AudioSys.init(this);

        // Grass Background
        let bg = this.add.tileSprite(0, 0, window.Config.WORLD_SIZE, window.Config.WORLD_SIZE, 'grass');
        bg.setOrigin(0, 0);
        bg.setDepth(-1);
        bg.setTint(0x88aa88); // Dim it slightly to make characters pop

        this.sparkEmitter = this.add.particles(0, 0, 'atlas', {
            frame: 'fx_spark',
            speed: { min: 200, max: 600 },
            angle: { min: 0, max: 360 },
            scale: { start: 0.5, end: 0 },
            blendMode: 'ADD',
            tint: [0xffffff, 0xffdd44, 0xffaa00],
            lifespan: 300,
            emitting: false
        });
        this.sparkEmitter.setDepth(9999);

        this.burstEmitter = this.add.particles(0, 0, 'atlas', {
            frame: 'fx_burst',
            speed: { min: 100, max: 400 },
            angle: { min: 0, max: 360 },
            scale: { start: 1.0, end: 0 },
            blendMode: 'ADD',
            lifespan: 600,
            emitting: false
        });
        this.burstEmitter.setDepth(9999);

        this.collectEmitter = this.add.particles(0, 0, 'atlas', {
            frame: 'fx_collect',
            speed: { min: 50, max: 150 },
            angle: { min: 0, max: 360 },
            scale: { start: 0.8, end: 0 },
            blendMode: 'ADD',
            lifespan: 400,
            emitting: false
        });
        this.collectEmitter.setDepth(9998);

        this.players = [];
        this.knives = [];
        this.crates = this.add.group();
        this.bushes = this.add.group();

        for(let i=0; i<window.Config.INITIAL_BUSHES; i++) {
            let x = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            let y = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            this.bushes.add(new window.Bush(this, x, y));
        }

        for(let i=0; i<window.Config.INITIAL_CRATES; i++) {
            let x = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            let y = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            this.crates.add(new window.Crate(this, x, y));
        }

        for(let i=0; i<window.Config.INITIAL_KNIVES; i++) {
            let x = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            let y = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            this.spawnKnife(x, y, window.Config.getRandomRarity().power);
        }

        this.gameState = 'MENU';
        this.setupUI();
    }

    spawnKnife(x, y, power) {
        let k = new window.Knife(this, x, y, power);
        this.knives.push(k);
        return k;
    }

    spawnSafeKnife() {
        let maxAttempts = 10;
        let safeDist = 400;
        let x, y;
        
        let alivePlayers = this.players.filter(p => p.alive);

        for (let i = 0; i < maxAttempts; i++) {
            x = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            y = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            
            let isSafe = true;
            for (let p of alivePlayers) {
                if (Phaser.Math.Distance.Between(x, y, p.x, p.y) < safeDist) {
                    isSafe = false;
                    break;
                }
            }
            
            if (isSafe) break;
        }

        this.spawnKnife(x, y, window.Config.getRandomRarity().power);
    }

    setupUI() {
        document.getElementById('play-btn').onclick = () => {
            let name = document.getElementById('player-name').value || 'Ninja';
            this.startGame(name);
        };
        document.getElementById('restart-btn').onclick = () => {
            // Need to reload window to reset properly simply
            window.location.reload();
        };
    }

    startGame(playerName) {
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        
        this.startTime = this.time.now;
        this.gameTimeScale = 1.0;
        this.gameTime = 0;
        this.physics.world.timeScale = 1;

        this.player = new window.Player(this, window.Config.WORLD_SIZE/2, window.Config.WORLD_SIZE/2, playerName, 'water', true);
        this.players.push(this.player);

        const botNames = ['ShadowBot', 'SwiftBot', 'NinjaBot', 'BladeMstr', 'SteelBot', 'Ghost', 'Viper', 'Ronin', 'Samurai', 'Tengu'];
        for(let i=0; i<window.Config.MAX_BOTS; i++) {
            let x = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            let y = Phaser.Math.Between(0, window.Config.WORLD_SIZE);
            let name = Phaser.Utils.Array.GetRandom(botNames);
            let b = new window.Bot(this, x, y, name, 'water');
            // Tint bots slightly darker/different to distinguish from player
            b.sprite.setTint(0xffaaaa); 
            this.players.push(b);
            
            let startKnives = Phaser.Math.Between(1, 4);
            for(let j=0; j<startKnives; j++) {
               b.addKnife(this.spawnKnife(x, y, window.Config.getRandomRarity().power));
            }
        }

        this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
        this.cameras.main.setZoom(1.2);
        this._combatIntensity = 0; // for camera shake dampening

        this.gameState = 'PLAYING';
    }

    update(time, delta) {
        if(this.gameState !== 'PLAYING') return;

        let dt = delta * this.gameTimeScale;
        this.gameTime += dt;
        let gTime = this.gameTime;

        if(this.player.alive) {
            let pointer = this.input.activePointer;
            let worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
            
            let dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, worldPoint.x, worldPoint.y);
            if (dist > 10) {
                let dir = new Phaser.Math.Vector2(worldPoint.x - this.player.x, worldPoint.y - this.player.y).normalize();
                this.player.moveTowards(dir.x, dir.y);
            } else {
                this.player.moveTowards(0, 0);
            }
            
            this.player.updateOrbit(gTime, dt);
        }

        this.players.forEach(p => {
            if(!p.isPlayer && p.alive) {
                p.updateAI(gTime, this.players, this.knives);
                p.updateOrbit(gTime, dt);
            }
        });

        this.handlePhysics();
        this.updateHUD(time);
        this.updateCamera();
        
        // Blade Economy System
        let uncollectedKnives = 0;
        for (let i = 0; i < this.knives.length; i++) {
            if (!this.knives[i].collected) {
                uncollectedKnives++;
            }
        }
        
        if (uncollectedKnives < window.Config.MIN_BLADES_ON_MAP) {
            this.spawnSafeKnife();
        }
        
        let aliveBots = this.players.filter(p => !p.isPlayer && p.alive).length;
        if(!this.player.alive) {
            this.gameOver(false);
        } else if(aliveBots === 0) {
            this.gameOver(true); 
        }
    }

    handlePhysics() {
        this.players.forEach(p => {
            if(!p.alive) return;
            this.knives.forEach(k => {
                if(!k.collected && k.body.checkCollision.none === false) {
                    if(Phaser.Math.Distance.Between(p.x, p.y, k.x, k.y) < 40) {
                        p.addKnife(k);
                    }
                }
            });
        });

        this.players.forEach(p => {
            if(!p.alive) return;
            this.bushes.getChildren().forEach(b => {
                if(Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) < 80) {
                    p.inBush = true;
                }
            });
        });

        let allOrbitingKnives = this.knives.filter(k => k.collected);
        this.crates.getChildren().forEach(c => {
            allOrbitingKnives.forEach(k => {
                if(!k.owner || !c.active) return;
                if(Phaser.Math.Distance.Between(k.x, k.y, c.x, c.y) < 50) {
                    c.takeDamage();
                    let owner = k.owner;
                    owner.removeKnife(k);
                    k.drop(k.x + Phaser.Math.Between(-20, 20), k.y + Phaser.Math.Between(-20, 20));
                    window.AudioSys.playHit();
                }
            });
        });

        // Player Knives vs Player Knives Combat
        for(let i=0; i<this.players.length; i++) {
            for(let j=i+1; j<this.players.length; j++) {
                let p1 = this.players[i];
                let p2 = this.players[j];
                if(!p1.alive || !p2.alive) continue;

                let hitOccurred = false;
                // Need to copy array because drop() modifies it during loop
                let p1k = [...p1.knives];
                let p2k = [...p2.knives];

                for(let ki of p1k) {
                    for(let kj of p2k) {
                        if(ki.collected && kj.collected && ki.activeOrbit && kj.activeOrbit && Phaser.Math.Distance.Between(ki.x, ki.y, kj.x, kj.y) < 35) {
                            if(window.CombatSys.resolveHit(ki, kj)) {
                                let loss = p2.stats ? p2.stats.lossMultiplier : 1;
                                for(let l=0; l<loss; l++) {
                                    if(p2.knives.length > 0) {
                                        let dropK = p2.knives[p2.knives.length-1];
                                        p2.removeKnife(dropK);
                                        dropK.drop(kj.x + (ki.x-kj.x)*0.5 + Phaser.Math.Between(-10,10), kj.y + (ki.y-kj.y)*0.5 + Phaser.Math.Between(-10,10));
                                    }
                                }
                            } else {
                                let loss = p1.stats ? p1.stats.lossMultiplier : 1;
                                for(let l=0; l<loss; l++) {
                                    if(p1.knives.length > 0) {
                                        let dropK = p1.knives[p1.knives.length-1];
                                        p1.removeKnife(dropK);
                                        dropK.drop(ki.x + (kj.x-ki.x)*0.5 + Phaser.Math.Between(-10,10), ki.y + (kj.y-ki.y)*0.5 + Phaser.Math.Between(-10,10));
                                    }
                                }
                            }
                            hitOccurred = true;
                            this.sparkEmitter.emitParticleAt(ki.x, ki.y, 10);
                            this.addPointEffect(ki.x, ki.y);
                        }
                    }
                }
                
                if (hitOccurred) {
                    window.AudioSys.playHit();
                }

                // Player Body Hits (Knockout rule: zero knives + contact)
                let dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
                if(dist < 40) { // Touching body
                    if(p1.knives.length === 0) {
                        p2.kills++;
                        p1.die();
                    } else if(p2.knives.length === 0) {
                        p1.kills++;
                        p2.die();
                    }
                }
            }
        }
    }

    addPointEffect(x, y) {
        // Shockwave ring
        let ring = this.add.circle(x, y, 5, 0xffaa00);
        ring.setStrokeStyle(4, 0xffdd44);
        ring.setFillStyle(); // make hollow
        ring.setBlendMode('ADD');
        ring.setDepth(9999);
        this.tweens.add({
            targets: ring,
            scaleX: 6, scaleY: 6, alpha: 0, duration: 300, ease: 'Cubic.easeOut',
            onComplete: () => ring.destroy()
        });

        // Bright flash core
        let core = this.add.circle(x, y, 15, 0xffffff);
        core.setBlendMode('ADD');
        core.setDepth(9999);
        this.tweens.add({
            targets: core,
            scaleX: 2, scaleY: 2, alpha: 0, duration: 150,
            onComplete: () => core.destroy()
        });
        
        // Slash arcs
        for(let i=0; i<3; i++) {
            let slash = this.add.sprite(x, y, 'flare');
            slash.setTint(0xffaa00);
            slash.setBlendMode('ADD');
            slash.setDepth(9999);
            slash.rotation = Math.random() * Math.PI * 2;
            slash.setScale(1, 0.2); // stretch it thin
            
            this.tweens.add({
                targets: slash,
                scaleX: 8,
                alpha: 0,
                duration: 250,
                ease: 'Quad.easeOut',
                onComplete: () => slash.destroy()
            });
        }
    }

    updateCamera() {
        // Zoom out as player grows; zoom in a touch during intense combat
        this._combatIntensity = Math.max(0, (this._combatIntensity || 0) - 0.01);
        let targetZoom = 1.2 - (this.player.knives.length * 0.005);
        targetZoom = Phaser.Math.Clamp(targetZoom, 0.5, 1.25);
        this.cameras.main.setZoom(Phaser.Math.Linear(this.cameras.main.zoom, targetZoom, 0.025));
    }

    updateHUD(time) {
        let ms = time - this.startTime;
        let s = Math.floor(ms/1000);
        let m = Math.floor(s/60);
        s = s % 60;
        document.getElementById('time-val').innerText = `${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
        
        document.getElementById('kills-val').innerText = this.player.kills;

        let sorted = [...this.players].sort((a,b) => b.knives.length - a.knives.length);
        let lbHtml = '';
        sorted.slice(0, 5).forEach((p, idx) => {
            if(!p.alive && p.knives.length===0) return;
            let meClass = p.isPlayer ? 'me' : '';
            let name = p.isPlayer ? 'You' : p.name;
            lbHtml += `<div class="lb-entry ${meClass}"><span>${idx+1}. ${name}</span><span>${p.knives.length}</span></div>`;
        });
        document.getElementById('leaderboard').innerHTML = lbHtml;
    }

    gameOver(won=false) {
        this.gameState = 'GAMEOVER';
        document.getElementById('hud').classList.add('hidden');
        document.getElementById('game-over').classList.remove('hidden');
        
        let sorted = [...this.players].filter(p=>p.alive).sort((a,b) => b.knives.length - a.knives.length);
        let rank = sorted.indexOf(this.player) + 1;
        if(!this.player.alive) rank = sorted.length + 1; 

        if(won) document.querySelector('#game-over h2').innerHTML = 'VICTORY!';
        else document.querySelector('#game-over h2').innerHTML = 'GAME OVER';
        if(won) document.querySelector('#game-over h2').className = 'glow-text';

        document.getElementById('final-rank').innerText = `#${rank}`;
        document.getElementById('final-knives').innerText = this.player.knives.length;
        document.getElementById('final-kills').innerText = this.player.kills;
        document.getElementById('final-time').innerText = document.getElementById('time-val').innerText;
    }


}

window.GameScene = GameScene;
