class Crate extends Phaser.GameObjects.Container {
    constructor(scene, x, y) {
        super(scene, x, y);
        scene.add.existing(this);
        scene.physics.add.existing(this, true);
        
        // Visual
        let shadow = scene.add.ellipse(0, 25, 45, 15, 0x000000, 0.4);
        let sprite = scene.add.sprite(0, 0, 'atlas', 'crate');
        
        this.add([shadow, sprite]);
        this.body.setSize(40, 40);
        
        this.health = 3;
    }

    takeDamage() {
        this.health--;
        this.scene.tweens.add({
            targets: this,
            scaleX: 0.8,
            scaleY: 0.8,
            yoyo: true,
            duration: 50
        });
        
        if(this.health <= 0) {
            window.AudioSys.playCrateBreak();
            // Drop 3-5 knives
            let dropCount = Phaser.Math.Between(3, 5);
            for(let i=0; i<dropCount; i++) {
                let pwr = window.Config.getRandomRarity().power;
                this.scene.spawnKnife(this.x + Phaser.Math.Between(-30, 30), this.y + Phaser.Math.Between(-30, 30), pwr);
            }
            this.destroy();
        }
    }
}

class Bush extends Phaser.GameObjects.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, 'atlas', 'bush');
        scene.add.existing(this);
        this.setAlpha(0.8);
        this.setScale(1.5); // Making bushes a bit larger to match the 80 radius
    }
}

window.Crate = Crate;
window.Bush = Bush;
