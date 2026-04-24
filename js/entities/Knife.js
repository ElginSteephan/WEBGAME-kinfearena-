class Knife extends Phaser.GameObjects.Container {
    constructor(scene, x, y, power) {
        super(scene, x, y);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        
        this.power = power;
        this.setup = window.Config.getSetupByPower(power);
        
        // Visual
        let shadow = scene.add.ellipse(0, 30, 20, 8, 0x000000, 0.4);
        this.sprite = scene.add.sprite(0, 0, 'atlas', this.setup.frame);
        this.sprite.setScale(0.5); // Crescent blades are 140x140, scale them down
        this.sprite.setBlendMode(Phaser.BlendModes.ADD); // Dark background becomes transparent glow
        
        this.add([shadow, this.sprite]);
        
        // Add glow
        this.glow = scene.add.circle(0, 0, 25, this.setup.glowColor, 0.4);
        this.glow.setBlendMode(Phaser.BlendModes.ADD);
        this.addAt(this.glow, 0);

        this.body.setCircle(15, -15, -15);
        
        this.collected = false;
        this.owner = null;
        
        // Trail
        this.trail = scene.add.particles(0, 0, 'atlas', {
            frame: 'fx_trail',
            speed: 0,
            lifespan: 300,
            scale: { start: 0.3, end: 0 },
            alpha: { start: 0.8, end: 0 },
            blendMode: 'ADD',
            tint: this.setup.glowColor,
            frequency: 50
        });
        this.trail.startFollow(this);
        this.trail.emitting = false;
        this.trail.setDepth(9998);
        
        // Floating animation if on ground
        this.sprite.y = -10;
        this.floatTween = scene.tweens.add({
            targets: this.sprite,
            y: 0,
            yoyo: true,
            repeat: -1,
            duration: 1000 + Math.random()*500,
            ease: 'Sine.easeInOut'
        });
    }

    collect(owner) {
        this.collected = true;
        this.owner = owner;
        if(this.floatTween) {
            this.floatTween.stop();
            this.floatTween = null;
        }
        this.sprite.y = 0;
        this.body.checkCollision.none = false; // Need collision for weapons
        this.trail.emitting = true;
        // When collected, the rotation/position will be fully controlled by the owner in their update loop
    }

    drop(x, y) {
        this.collected = false;
        this.owner = null;
        this.setPosition(x, y);
        this.rotation = 0;
        this.trail.emitting = false;
        
        this.sprite.y = -50;
        this.floatTween = this.scene.tweens.add({
            targets: this.sprite,
            y: 0,
            duration: 400,
            ease: 'Bounce.easeOut',
            onComplete: () => {
                this.floatTween = this.scene.tweens.add({
                    targets: this.sprite,
                    y: -10,
                    yoyo: true,
                    repeat: -1,
                    duration: 1000 + Math.random()*500,
                    ease: 'Sine.easeInOut'
                });
            }
        });

        // Immune to pickup for briefly
        this.body.checkCollision.none = true;
        this.scene.time.delayedCall(500, () => {
            if(this.body) this.body.checkCollision.none = false;
        });
    }
}

window.Knife = Knife;
