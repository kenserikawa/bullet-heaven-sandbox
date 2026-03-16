// === EVENT BUS ===
const GameEvents = new Phaser.Events.EventEmitter();

// === GAME STATE ===
const state = {
  hp: 100,
  maxHp: 100,
  xp: 0,
  level: 1,
  speed: 200,
  pickupRange: 100,
  weapons: [],
  wave: 1,
  killCount: 0,
  elapsed: 0,
  lastDirection: new Phaser.Math.Vector2(1, 0),
  invincible: false
};

// === WEAPON DEFINITIONS ===
const WEAPONS = {
  carrot: {
    name: 'Carrot Launcher',
    key: 'carrot',
    fireRate: 500,
    damage: 10,
    speed: 400,
    type: 'projectile'
  },
  broccoli: {
    name: 'Broccoli Burst',
    key: 'broccoli',
    fireRate: 3000,
    damage: 15,
    radius: 100,
    expandTime: 300,
    type: 'aoe'
  },
  tomato: {
    name: 'Tomato Bomb',
    key: 'tomato',
    fireRate: 2000,
    damage: 25,
    speed: 200,
    explosionRadius: 80,
    type: 'projectile-explosive'
  }
};

// === ENEMY DEFINITIONS ===
const ENEMIES = {
  bacon: {
    name: 'Bacon Strip',
    key: 'bacon',
    baseHp: 20,
    baseSpeed: 80,
    contactDamage: 8,
    packSize: [3, 5],
    minWave: 1
  },
  burger: {
    name: 'Burger Bro',
    key: 'burger',
    baseHp: 60,
    baseSpeed: 40,
    contactDamage: 20,
    packSize: [1, 1],
    minWave: 3
  },
  pitmaster: {
    name: 'BBQ Pitmaster',
    key: 'pitmaster',
    baseHp: 35,
    baseSpeed: 50,
    contactDamage: 10,
    packSize: [1, 2],
    minWave: 5,
    ranged: true,
    rangedRate: 2000,
    keepDistance: 200
  }
};

// === UPGRADE DEFINITIONS ===
function getAvailableUpgrades() {
  const upgrades = [];
  if (!state.weapons.find(w => w.key === 'broccoli')) {
    upgrades.push({ id: 'new-broccoli', name: 'Broccoli Burst', desc: 'AOE damage around you', type: 'new-weapon', weaponKey: 'broccoli' });
  }
  if (!state.weapons.find(w => w.key === 'tomato')) {
    upgrades.push({ id: 'new-tomato', name: 'Tomato Bomb', desc: 'Explosive splash damage', type: 'new-weapon', weaponKey: 'tomato' });
  }
  state.weapons.forEach(w => {
    upgrades.push({ id: `fire-${w.key}`, name: `${w.name} Fire Rate+`, desc: '15% faster firing', type: 'fire-rate', weaponKey: w.key });
    upgrades.push({ id: `dmg-${w.key}`, name: `${w.name} Damage+`, desc: '20% more damage', type: 'damage', weaponKey: w.key });
  });
  upgrades.push({ id: 'speed', name: 'Speed+', desc: '10% faster movement', type: 'speed' });
  upgrades.push({ id: 'maxhp', name: 'Max HP+', desc: '+25 HP, full heal', type: 'maxhp' });
  upgrades.push({ id: 'pickup', name: 'Pickup Range+', desc: '+30px orb magnet', type: 'pickup' });
  return upgrades;
}

// === SPRITE GENERATION ===
function createSprites(scene) {
const SIZE = 48; // larger canvas for more detail
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R = 18;

  const pg = scene.add.graphics();

  // --- Outer glow halo (soft, low alpha rings) ---
  pg.fillStyle(0x4ade80, 0.08); pg.fillCircle(CX, CY, R + 10);
  pg.fillStyle(0x4ade80, 0.12); pg.fillCircle(CX, CY, R + 6);
  pg.fillStyle(0x4ade80, 0.18); pg.fillCircle(CX, CY, R + 3);

  // --- Base body: dark green core ---
  pg.fillStyle(0x15803d); pg.fillCircle(CX, CY, R);

  // --- Mid layer: main green ---
  pg.fillStyle(0x22c55e); pg.fillCircle(CX, CY, R - 2);

  // --- Inner highlight (top-left light source) ---
  pg.fillStyle(0x86efac, 0.5); pg.fillEllipse(CX - 5, CY - 5, 12, 10);

  // --- Specular dot (sharp bright reflection) ---
  pg.fillStyle(0xffffff, 0.7); pg.fillCircle(CX - 6, CY - 6, 3);

  // --- Rim stroke (dark outline for contrast) ---
  pg.lineStyle(1.5, 0x052e16, 0.9);
  pg.strokeCircle(CX, CY, R);

  // --- Leaf ornament (top, two-tone) ---
  // Leaf shadow
  pg.fillStyle(0x052e16, 0.4); pg.fillEllipse(CX + 1, CY - R + 3, 7, 11);
  // Leaf base
  pg.fillStyle(0x16a34a);      pg.fillEllipse(CX,     CY - R + 2, 7, 11);
  // Leaf highlight vein
  pg.fillStyle(0x86efac, 0.6); pg.fillEllipse(CX - 1, CY - R + 4, 2, 6);

  pg.generateTexture('player', SIZE, SIZE);
  pg.destroy();

  // Carrot projectile — orange elongated
  const cg = scene.add.graphics();
  cg.fillStyle(0xf97316); cg.fillRect(0, 3, 16, 6);
  cg.fillStyle(0x22c55e); cg.fillTriangle(14, 0, 14, 12, 20, 6);
  cg.generateTexture('carrot', 20, 12); cg.destroy();

  // Broccoli burst — green circle (AOE indicator)
  const bg = scene.add.graphics();
  bg.fillStyle(0x22c55e, 0.3); bg.fillCircle(50, 50, 50);
  bg.lineStyle(2, 0x22c55e, 0.6); bg.strokeCircle(50, 50, 50);
  bg.generateTexture('broccoli-aoe', 100, 100); bg.destroy();

  // Tomato projectile — red circle
  const tg = scene.add.graphics();
  tg.fillStyle(0xef4444); tg.fillCircle(8, 8, 8);
  tg.fillStyle(0x22c55e); tg.fillRect(6, 0, 4, 4);
  tg.generateTexture('tomato', 16, 16); tg.destroy();

  // Tomato explosion — red circle (larger)
  const te = scene.add.graphics();
  te.fillStyle(0xef4444, 0.3); te.fillCircle(40, 40, 40);
  te.lineStyle(2, 0xef4444, 0.5); te.strokeCircle(40, 40, 40);
  te.generateTexture('tomato-explosion', 80, 80); te.destroy();

  // Bacon Strip — pink/red wavy rectangle
  const bs = scene.add.graphics();
  bs.fillStyle(0xe8454a); bs.fillRect(0, 4, 24, 8);
  bs.fillStyle(0xf5a0a3); bs.fillRect(2, 6, 6, 4);
  bs.fillRect(12, 6, 6, 4);
  bs.generateTexture('bacon', 24, 16); bs.destroy();

  // Burger Bro — layered circle
  const bb = scene.add.graphics();
  bb.fillStyle(0xc4842d); bb.fillCircle(16, 16, 16);
  bb.fillStyle(0x6b3410); bb.fillRect(2, 12, 28, 8);
  bb.fillStyle(0x22c55e); bb.fillRect(2, 10, 28, 3);
  bb.fillStyle(0xc4842d); bb.fillEllipse(16, 4, 28, 10);
  bb.generateTexture('burger', 32, 32); bb.destroy();

  // BBQ Pitmaster — square body with hat
  const pm = scene.add.graphics();
  pm.fillStyle(0x8b4513); pm.fillRect(4, 12, 24, 20);
  pm.fillStyle(0xffffff); pm.fillRect(6, 2, 20, 10);
  pm.fillStyle(0xffffff); pm.fillRect(2, 10, 28, 4);
  pm.generateTexture('pitmaster', 32, 32); pm.destroy();

  // Steak projectile — brown rectangle
  const sp = scene.add.graphics();
  sp.fillStyle(0x8b4513); sp.fillRect(0, 2, 12, 8);
  sp.fillStyle(0xfca5a5); sp.fillRect(2, 4, 8, 4);
  sp.generateTexture('steak', 12, 12); sp.destroy();

  // Leaf orb — small green glowing circle
  const lo = scene.add.graphics();
  lo.fillStyle(0x22c55e, 0.5); lo.fillCircle(6, 6, 6);
  lo.fillStyle(0x4ade80); lo.fillCircle(6, 6, 4);
  lo.generateTexture('leaf-orb', 12, 12); lo.destroy();
}

// === GAME SCENE ===
class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    createSprites(this);

    this.cameras.main.setBackgroundColor('#1a1a2e');
    this.physics.world.setBounds(0, 0, 3000, 3000);

    // World grid
    const gridGraphics = this.add.graphics();
    gridGraphics.lineStyle(1, 0x334155, 0.3);
    for (let x = 0; x <= 3000; x += 200) {
      gridGraphics.moveTo(x, 0); gridGraphics.lineTo(x, 3000);
    }
    for (let y = 0; y <= 3000; y += 200) {
      gridGraphics.moveTo(0, y); gridGraphics.lineTo(3000, y);
    }
    gridGraphics.strokePath();

    // Player
    this.player = this.physics.add.sprite(1500, 1500, 'player');
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(10);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(100, 100);

    // Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D
    });

    // Projectile pools
    this.playerBullets = this.physics.add.group({
      defaultKey: 'carrot',
      maxSize: 100,
      allowGravity: false
    });

    // Enemy group
    this.enemies = this.physics.add.group({ maxSize: 150 });

    // Enemy projectiles
    this.enemyBullets = this.physics.add.group({ maxSize: 50, allowGravity: false });

    // Orb group
    this.orbs = this.physics.add.group({ maxSize: 200, allowGravity: false });

    // Collisions
    this.physics.add.overlap(this.playerBullets, this.enemies, this.onBulletHitEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemies, this.onEnemyHitPlayer, null, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onEnemyBulletHitPlayer, null, this);
    this.physics.add.overlap(this.player, this.orbs, this.onPickupOrb, null, this);

    // Weapon timers
    this.weaponTimers = {};
    this.addWeapon('carrot');

    // Spawn timer
    this.spawnTimer = this.time.addEvent({
      delay: 2000,
      callback: () => this.spawnEnemies(),
      loop: true
    });

    // Wave timer
    this.waveTimer = this.time.addEvent({
      delay: 60000,
      callback: () => {
        state.wave++;
        GameEvents.emit('wave-change', state.wave);
        const newDelay = Math.max(500, 2000 - (state.wave - 1) * 100);
        this.spawnTimer.delay = newDelay;
      },
      loop: true
    });

    // Launch UI
    this.scene.launch('UIScene');
  }

  update(time, delta) {
    if (state.hp <= 0) return;

    // Player movement
    const speed = state.speed;
    let vx = 0, vy = 0;

    if (this.cursors.left.isDown || this.wasd.left.isDown) vx = -1;
    else if (this.cursors.right.isDown || this.wasd.right.isDown) vx = 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) vy = -1;
    else if (this.cursors.down.isDown || this.wasd.down.isDown) vy = 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.sqrt(vx * vx + vy * vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
      state.lastDirection.set(vx, vy).normalize();
    }

    this.player.setVelocity(vx, vy);

    // Enemy AI
    const now = time;
    this.enemies.getChildren().forEach(enemy => {
      if (!enemy.active) return;

      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);

      // Despawn if too far
      if (dist > 2000) {
        enemy.setActive(false).setVisible(false);
        enemy.body.stop();
        return;
      }

      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
      const def = enemy.enemyDef;

      if (def && def.ranged) {
        if (dist < def.keepDistance) {
          enemy.setVelocity(-Math.cos(angle) * enemy.speed, -Math.sin(angle) * enemy.speed);
        } else if (dist > def.keepDistance + 50) {
          enemy.setVelocity(Math.cos(angle) * enemy.speed, Math.sin(angle) * enemy.speed);
        } else {
          enemy.setVelocity(0, 0);
        }
        if (now - (enemy.lastShot || 0) > def.rangedRate) {
          enemy.lastShot = now;
          this.fireEnemyProjectile(enemy);
        }
      } else {
        enemy.setVelocity(Math.cos(angle) * enemy.speed, Math.sin(angle) * enemy.speed);
      }
    });

    // Recycle bullets that leave world bounds
    this.playerBullets.getChildren().forEach(b => {
      if (!b.active) return;
      if (b.x < 0 || b.x > 3000 || b.y < 0 || b.y > 3000) {
        b.setActive(false).setVisible(false);
        b.body.stop();
      }
    });

    // Orb pickup magnet
    this.orbs.getChildren().forEach(orb => {
      if (!orb.active) return;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, orb.x, orb.y);
      if (dist < state.pickupRange) {
        const angle = Phaser.Math.Angle.Between(orb.x, orb.y, this.player.x, this.player.y);
        if (!orb.attracted) {
          orb.attracted = true;
          orb.attractTime = 0;
        }
        orb.attractTime = Math.min(orb.attractTime + delta / 1000, 0.3);
        const spd = (orb.attractTime / 0.3) * 300;
        orb.setVelocity(Math.cos(angle) * spd, Math.sin(angle) * spd);
      }
    });
  }

  // === WEAPONS ===

  addWeapon(key) {
    const wpn = { ...WEAPONS[key] };
    state.weapons.push(wpn);
    this.weaponTimers[key] = this.time.addEvent({
      delay: wpn.fireRate,
      callback: () => this.fireWeapon(wpn),
      loop: true
    });
    GameEvents.emit('weapon-added', key);
  }

  fireWeapon(wpn) {
    if (wpn.type === 'projectile') {
      this.fireProjectile(wpn);
    } else if (wpn.type === 'aoe') {
      this.fireBroccoliBurst(wpn);
    } else if (wpn.type === 'projectile-explosive') {
      this.fireTomatoBomb(wpn);
    }
  }

  findNearestEnemy() {
    if (!this.enemies || this.enemies.countActive() === 0) return null;
    let nearest = null, minDist = Infinity;
    this.enemies.getChildren().forEach(e => {
      if (!e.active) return;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
      if (d < minDist) { minDist = d; nearest = e; }
    });
    return nearest;
  }

  fireProjectile(wpn) {
    const bullet = this.playerBullets.get(this.player.x, this.player.y, wpn.key);
    if (!bullet) return;
    bullet.setActive(true).setVisible(true);
    bullet.damage = wpn.damage;
    bullet.isExplosive = false;
    bullet.body.setSize(bullet.width, bullet.height);

    const enemy = this.findNearestEnemy();
    let dir;
    if (enemy) {
      dir = new Phaser.Math.Vector2(enemy.x - this.player.x, enemy.y - this.player.y).normalize();
    } else {
      dir = state.lastDirection.clone();
    }

    bullet.setVelocity(dir.x * wpn.speed, dir.y * wpn.speed);
    bullet.setRotation(Math.atan2(dir.y, dir.x));
  }

  fireBroccoliBurst(wpn) {
    const aoe = this.add.sprite(this.player.x, this.player.y, 'broccoli-aoe');
    aoe.setScale(0.1);
    aoe.setDepth(5);
    aoe.setAlpha(0.7);

    const damaged = new Set();

    this.tweens.add({
      targets: aoe,
      scaleX: 2,
      scaleY: 2,
      alpha: 0,
      duration: wpn.expandTime || 300,
      onUpdate: () => {
        aoe.setPosition(this.player.x, this.player.y);
        const radius = (aoe.scaleX * 50);
        this.enemies.getChildren().forEach(enemy => {
          if (!enemy.active || damaged.has(enemy)) return;
          const dist = Phaser.Math.Distance.Between(aoe.x, aoe.y, enemy.x, enemy.y);
          if (dist < radius) {
            damaged.add(enemy);
            enemy.hp -= wpn.damage;
            enemy.setTint(0x22c55e);
            this.time.delayedCall(100, () => { if (enemy.active) enemy.clearTint(); });
            if (enemy.hp <= 0) this.killEnemy(enemy);
          }
        });
      },
      onComplete: () => aoe.destroy()
    });
  }

  fireTomatoBomb(wpn) {
    const bomb = this.playerBullets.get(this.player.x, this.player.y, 'tomato');
    if (!bomb) return;
    bomb.setActive(true).setVisible(true);
    bomb.body.setSize(16, 16);
    bomb.damage = wpn.damage;
    bomb.isExplosive = true;
    bomb.explosionRadius = wpn.explosionRadius || 80;

    const enemy = this.findNearestEnemy();
    let dir;
    if (enemy) {
      dir = new Phaser.Math.Vector2(enemy.x - this.player.x, enemy.y - this.player.y).normalize();
    } else {
      dir = state.lastDirection.clone();
    }

    bomb.setVelocity(dir.x * wpn.speed, dir.y * wpn.speed);
  }

  // === ENEMIES ===

  spawnEnemies() {
    const available = Object.values(ENEMIES).filter(e => e.minWave <= state.wave);
    const def = Phaser.Utils.Array.GetRandom(available);

    const packCount = Phaser.Math.Between(def.packSize[0], def.packSize[1]);
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const cam = this.cameras.main;
    const spawnDist = Math.max(cam.width, cam.height) / 2 + 100;
    const cx = this.player.x + Math.cos(angle) * spawnDist;
    const cy = this.player.y + Math.sin(angle) * spawnDist;

    for (let i = 0; i < packCount; i++) {
      const enemy = this.enemies.get(
        cx + Phaser.Math.Between(-30, 30),
        cy + Phaser.Math.Between(-30, 30),
        def.key
      );
      if (!enemy) return;

      enemy.setActive(true).setVisible(true);
      enemy.body.setSize(enemy.width, enemy.height);
      const hpScale = 1 + (state.wave - 1) * 0.15;
      const spdScale = 1 + (state.wave - 1) * 0.05;
      enemy.hp = Math.floor(def.baseHp * hpScale);
      enemy.maxHp = enemy.hp;
      enemy.speed = def.baseSpeed * spdScale;
      enemy.contactDamage = def.contactDamage;
      enemy.enemyDef = def;

      if (def.ranged) {
        enemy.rangedTimer = true;
        enemy.lastShot = 0;
      }
    }
  }

  fireEnemyProjectile(enemy) {
    const bullet = this.enemyBullets.get(enemy.x, enemy.y, 'steak');
    if (!bullet) return;
    bullet.setActive(true).setVisible(true);
    bullet.body.setSize(12, 12);
    bullet.damage = 12;

    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
    bullet.setVelocity(Math.cos(angle) * 250, Math.sin(angle) * 250);

    this.time.delayedCall(3000, () => {
      if (bullet.active) {
        bullet.setActive(false).setVisible(false);
        bullet.body.stop();
      }
    });
  }

  // === COLLISIONS ===

  onBulletHitEnemy(bullet, enemy) {
    if (!bullet.active || !enemy.active) return;

    bullet.setActive(false).setVisible(false);
    bullet.body.stop();

    if (bullet.isExplosive) {
      this.createExplosion(bullet.x, bullet.y, bullet.damage, bullet.explosionRadius);
    } else {
      enemy.hp -= bullet.damage;
      enemy.setTint(0xffffff);
      this.time.delayedCall(60, () => { if (enemy.active) enemy.clearTint(); });
      if (enemy.hp <= 0) this.killEnemy(enemy);
    }
  }

  createExplosion(x, y, damage, radius) {
    const explosion = this.add.sprite(x, y, 'tomato-explosion');
    explosion.setDepth(5);
    this.tweens.add({
      targets: explosion,
      alpha: 0,
      scaleX: 1.5,
      scaleY: 1.5,
      duration: 300,
      onComplete: () => explosion.destroy()
    });

    this.enemies.getChildren().forEach(enemy => {
      if (!enemy.active) return;
      const dist = Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y);
      if (dist < radius) {
        enemy.hp -= damage;
        enemy.setTint(0xef4444);
        this.time.delayedCall(100, () => { if (enemy.active) enemy.clearTint(); });
        if (enemy.hp <= 0) this.killEnemy(enemy);
      }
    });
  }

  onEnemyHitPlayer(player, enemy) {
    if (!enemy.active || state.invincible) return;

    state.hp -= enemy.contactDamage;
    state.invincible = true;
    GameEvents.emit('hp-change', state.hp, state.maxHp);

    player.setTint(0xff0000);
    this.time.delayedCall(500, () => {
      state.invincible = false;
      player.clearTint();
    });

    if (state.hp <= 0) {
      this.gameOver();
    }
  }

  onEnemyBulletHitPlayer(player, bullet) {
    if (!bullet.active || state.invincible) return;
    bullet.setActive(false).setVisible(false);
    bullet.body.stop();

    state.hp -= bullet.damage;
    state.invincible = true;
    GameEvents.emit('hp-change', state.hp, state.maxHp);

    player.setTint(0xff0000);
    this.time.delayedCall(500, () => {
      state.invincible = false;
      player.clearTint();
    });

    if (state.hp <= 0) {
      this.gameOver();
    }
  }

  // === XP & ORBS ===

  killEnemy(enemy) {
    state.killCount++;
    this.spawnOrbs(enemy.x, enemy.y);
    enemy.setActive(false).setVisible(false);
    enemy.body.stop();
  }

  spawnOrbs(x, y) {
    const count = Phaser.Math.Between(1, 3);
    for (let i = 0; i < count; i++) {
      const orb = this.orbs.get(
        x + Phaser.Math.Between(-20, 20),
        y + Phaser.Math.Between(-20, 20),
        'leaf-orb'
      );
      if (!orb) return;
      orb.setActive(true).setVisible(true);
      orb.body.setSize(12, 12);
      orb.attracted = false;
    }
  }

  onPickupOrb(player, orb) {
    if (!orb.active) return;
    orb.setActive(false).setVisible(false);
    orb.body.stop();

    state.xp += 10;
    GameEvents.emit('xp-gain', state.xp);
    this.checkLevelUp();
  }

  checkLevelUp() {
    const threshold = state.level * 100;
    if (state.xp >= threshold) {
      state.level++;
      GameEvents.emit('level-up', state.level);
      this.showUpgradeCards();
    }
  }

  // === UPGRADES ===

  showUpgradeCards() {
    this.scene.pause();

    const uiScene = this.scene.get('UIScene');
    const available = getAvailableUpgrades();
    Phaser.Utils.Array.Shuffle(available);
    const cards = available.slice(0, 3);

    const overlay = uiScene.add.rectangle(640, 360, 1280, 720, 0x000000, 0.7).setDepth(100);
    const title = uiScene.add.text(640, 120, 'LEVEL UP!', {
      fontSize: '48px', color: '#fbbf24', fontFamily: 'monospace', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(101);

    const cardObjects = [overlay, title];
    cards.forEach((card, i) => {
      const x = 640 + (i - 1) * 250;
      const y = 360;

      const bg = uiScene.add.rectangle(x, y, 200, 260, 0x1e293b)
        .setStrokeStyle(2, 0x475569).setDepth(101).setInteractive({ useHandCursor: true });
      const name = uiScene.add.text(x, y - 80, card.name, {
        fontSize: '16px', color: '#ffffff', fontFamily: 'monospace', fontStyle: 'bold',
        wordWrap: { width: 180 }, align: 'center'
      }).setOrigin(0.5).setDepth(102);
      const desc = uiScene.add.text(x, y + 20, card.desc, {
        fontSize: '13px', color: '#94a3b8', fontFamily: 'monospace',
        wordWrap: { width: 180 }, align: 'center'
      }).setOrigin(0.5).setDepth(102);

      cardObjects.push(bg, name, desc);

      bg.on('pointerover', () => bg.setStrokeStyle(2, 0x22c55e));
      bg.on('pointerout', () => bg.setStrokeStyle(2, 0x475569));
      bg.on('pointerdown', () => {
        this.applyUpgrade(card);
        cardObjects.forEach(o => o.destroy());
        this.scene.resume();
      });
    });
  }

  applyUpgrade(card) {
    switch (card.type) {
      case 'new-weapon':
        this.addWeapon(card.weaponKey);
        break;
      case 'fire-rate': {
        const wpn = state.weapons.find(w => w.key === card.weaponKey);
        wpn.fireRate = Math.floor(wpn.fireRate * 0.85);
        this.weaponTimers[card.weaponKey].delay = wpn.fireRate;
        break;
      }
      case 'damage': {
        const wpn = state.weapons.find(w => w.key === card.weaponKey);
        wpn.damage = Math.floor(wpn.damage * 1.2);
        break;
      }
      case 'speed':
        state.speed = Math.floor(state.speed * 1.1);
        break;
      case 'maxhp':
        state.maxHp += 25;
        state.hp = state.maxHp;
        GameEvents.emit('hp-change', state.hp, state.maxHp);
        break;
      case 'pickup':
        state.pickupRange += 30;
        break;
    }
  }

  // === GAME OVER ===

  gameOver() {
    this.scene.pause();
    Object.values(this.weaponTimers).forEach(t => t.remove());

    const uiScene = this.scene.get('UIScene');
    const overlay = uiScene.add.rectangle(640, 360, 1280, 720, 0x000000, 0.8).setDepth(200);

    const mins = Math.floor(state.elapsed / 60).toString().padStart(2, '0');
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');

    uiScene.add.text(640, 200, 'GAME OVER', {
      fontSize: '64px', color: '#ef4444', fontFamily: 'monospace', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(201);

    uiScene.add.text(640, 300, `Survived: ${mins}:${secs}`, {
      fontSize: '24px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(201);

    uiScene.add.text(640, 340, `Enemies Defeated: ${state.killCount}`, {
      fontSize: '24px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(201);

    uiScene.add.text(640, 380, `Level Reached: ${state.level}`, {
      fontSize: '24px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(201);

    const restart = uiScene.add.text(640, 480, '[ Click to Restart ]', {
      fontSize: '28px', color: '#fbbf24', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(201).setInteractive({ useHandCursor: true });

    restart.on('pointerdown', () => {
      GameEvents.removeAllListeners();
      state.hp = 100; state.maxHp = 100; state.xp = 0; state.level = 1;
      state.speed = 200; state.pickupRange = 100; state.weapons = [];
      state.wave = 1; state.killCount = 0; state.elapsed = 0;
      state.invincible = false;
      state.lastDirection.set(1, 0);
      this.scene.stop('UIScene');
      this.scene.restart();
    });
  }
}

// === UI SCENE ===
class UIScene extends Phaser.Scene {
  constructor() { super('UIScene'); }

  create() {
    // HP bar
    this.hpBarBg = this.add.rectangle(120, 30, 200, 20, 0x333333).setOrigin(0, 0.5);
    this.hpBar = this.add.rectangle(120, 30, 200, 20, 0x22c55e).setOrigin(0, 0.5);
    this.hpText = this.add.text(120, 30, '100/100', {
      fontSize: '14px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0, 0.5);
    this.add.text(20, 30, 'HP', {
      fontSize: '16px', color: '#ef4444', fontFamily: 'monospace', fontStyle: 'bold'
    }).setOrigin(0, 0.5);

    // XP bar (bottom)
    this.xpBarBg = this.add.rectangle(0, 700, 1280, 20, 0x333333).setOrigin(0, 0);
    this.xpBar = this.add.rectangle(0, 700, 0, 20, 0x8b5cf6).setOrigin(0, 0);
    this.levelText = this.add.text(640, 700, 'Level 1', {
      fontSize: '14px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0.5, 0);

    // Timer (top center)
    this.timerText = this.add.text(640, 20, '00:00', {
      fontSize: '24px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(0.5, 0);

    // Wave indicator
    this.waveText = this.add.text(640, 48, 'Wave 1', {
      fontSize: '14px', color: '#94a3b8', fontFamily: 'monospace'
    }).setOrigin(0.5, 0);

    // Kill counter (top right)
    this.killText = this.add.text(1260, 20, 'Kills: 0', {
      fontSize: '14px', color: '#ffffff', fontFamily: 'monospace'
    }).setOrigin(1, 0);

    // Weapon icons
    this.weaponIcons = [];

    // Listen to events
    GameEvents.on('hp-change', this.updateHp, this);
    GameEvents.on('xp-gain', this.updateXp, this);
    GameEvents.on('level-up', this.updateLevel, this);
    GameEvents.on('wave-change', this.updateWave, this);
    GameEvents.on('weapon-added', this.updateWeaponIcons, this);
  }

  update(time, delta) {
    state.elapsed += delta / 1000;
    const mins = Math.floor(state.elapsed / 60).toString().padStart(2, '0');
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    this.timerText.setText(`${mins}:${secs}`);
    this.killText.setText(`Kills: ${state.killCount}`);
  }

  updateHp(hp, maxHp) {
    const pct = Math.max(0, hp / maxHp);
    this.hpBar.width = 200 * pct;
    this.hpBar.fillColor = pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xeab308 : 0xef4444;
    this.hpText.setText(`${Math.max(0, hp)}/${maxHp}`);
  }

  updateXp(xp) {
    const threshold = state.level * 100;
    const prevThreshold = (state.level - 1) * 100;
    const pct = (xp - prevThreshold) / (threshold - prevThreshold);
    this.xpBar.width = 1280 * Math.min(1, pct);
  }

  updateLevel(level) {
    this.levelText.setText(`Level ${level}`);
    this.xpBar.width = 0;
  }

  updateWave(wave) {
    this.waveText.setText(`Wave ${wave}`);
  }

  updateWeaponIcons() {
    this.weaponIcons.forEach(i => i.destroy());
    this.weaponIcons = [];
    state.weapons.forEach((wpn, i) => {
      const x = 1260 - i * 40;
      const icon = this.add.image(x, 55, wpn.key === 'broccoli' ? 'broccoli-aoe' : wpn.key === 'tomato' ? 'tomato' : 'carrot');
      icon.setScale(wpn.key === 'broccoli' ? 0.3 : 1.5);
      this.weaponIcons.push(icon);
    });
  }
}

// === PHASER CONFIG ===
const config = {
  type: Phaser.AUTO,
  width: 1280,
  height: 720,
  parent: 'game-container',
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1280,
    height: 720
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false }
  },
  scene: [GameScene, UIScene]
};

new Phaser.Game(config);
