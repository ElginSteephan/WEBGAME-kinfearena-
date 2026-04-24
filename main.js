const WORLD=3000;

class Game extends Phaser.Scene{
create(){
this.cameras.main.setBounds(0,0,WORLD,WORLD);

this.player=this.createPlayer(WORLD/2,WORLD/2,true);
this.bots=[];
for(let i=0;i<12;i++)this.bots.push(this.createPlayer(Math.random()*WORLD,Math.random()*WORLD));

this.knives=[];

this.input.on("pointermove",p=>{
this.dir=new Phaser.Math.Vector2(p.worldX-this.player.x,p.worldY-this.player.y).normalize();
});
this.dir=new Phaser.Math.Vector2();

this.cameras.main.startFollow(this.player);

this.time.addEvent({delay:300,loop:true,callback:()=>this.spawnKnife()});
}

createPlayer(x,y,isPlayer=false){
let c=this.add.circle(x,y,15,isPlayer?0x00ffcc:0xff4444);
c.knives=[];c.vx=0;c.vy=0;c.alive=true;
return c;
}

spawnKnife(){
let rarity=Math.random();
let color=0xffffff;
if(rarity>0.95) color=0xffd700;
else if(rarity>0.85) color=0xaa00ff;
else if(rarity>0.6) color=0x3399ff;

let k=this.add.rectangle(Math.random()*WORLD,Math.random()*WORLD,12,4,color);
k.collected=false;k.power=rarity;
this.knives.push(k);
}

update(t,d){
if(!this.player.alive)return;

this.move(this.player,this.dir,d);
this.bots.forEach(b=>this.move(b,this.botAI(b),d));

this.updateOrbit(t);
this.pickup();
this.combat();

document.getElementById("score").innerText="Knives: "+this.player.knives.length;
}

move(p,dir,d){
let speed=260/(1+0.15*Math.sqrt(p.knives.length));
p.vx=Phaser.Math.Linear(p.vx,dir.x*speed,0.2);
p.vy=Phaser.Math.Linear(p.vy,dir.y*speed,0.2);
p.x+=p.vx*d/1000;
p.y+=p.vy*d/1000;
}

updateOrbit(t){
const speed=0.004;
const run=p=>{
let r=30+p.knives.length*6;
p.knives.forEach((k,i)=>{
let a=t*speed+i*(Math.PI*2/p.knives.length);
k.x=p.x+Math.cos(a)*r;
k.y=p.y+Math.sin(a)*r;
});
};
run(this.player);
this.bots.forEach(run);
}

pickup(){
this.knives.forEach(k=>{
if(k.collected)return;
let check=p=>{
if(Phaser.Math.Distance.Between(p.x,p.y,k.x,k.y)<20){
k.collected=true;
p.knives.push(k);
}
};
check(this.player);
this.bots.forEach(check);
});
}

combat(){
let all=[this.player,...this.bots];
all.forEach(a=>{
all.forEach(b=>{
if(a===b)return;

a.knives.forEach((ka,i)=>{
b.knives.forEach((kb,j)=>{
if(Phaser.Math.Distance.Between(ka.x,ka.y,kb.x,kb.y)<10){
if(ka.power>=kb.power){
b.knives.splice(j,1);kb.collected=false;
}else{
a.knives.splice(i,1);ka.collected=false;
}
}
});
});

if(b.knives.length===0 && b.alive){
if(Phaser.Math.Distance.Between(a.x,a.y,b.x,b.y)<20){
if(b===this.player){
this.player.alive=false;
document.getElementById("gameover").style.display="block";
document.getElementById("final").innerText="Final knives: "+this.player.knives.length;
}else{
b.x=Math.random()*WORLD;b.y=Math.random()*WORLD;
}
}
}
});
});
}

botAI(b){
let target=this.player;
let d=Phaser.Math.Distance.Between(b.x,b.y,target.x,target.y);
if(d>300){
target=this.knives.find(k=>!k.collected)||target;
}
return new Phaser.Math.Vector2(target.x-b.x,target.y-b.y).normalize();
}
}

new Phaser.Game({
type:Phaser.AUTO,
width:window.innerWidth,
height:window.innerHeight,
scene:Game,
backgroundColor:"#0f172a"
});
