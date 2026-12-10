// Keeps the 3D scene in step with the game simulation and turns game events into effects.
import * as THREE from 'three';
import { buildTower, animateTower, buildEnemy, animateEnemy } from './models.js';
import { TOWERS } from '../game/data.js';
import { tileToWorld } from '../game/map.js';

const ENEMY_SCALE = { goblin: 1.25, wolf: 1.3, golem: 1.15, bat: 1.35, ogre: 1.45, king: 1.5 };
const DEATH_COLOR = { goblin: '#7fc95a', wolf: '#8a8cff', golem: '#b5aea4', bat: '#a86bff', ogre: '#ff8a5a', king: '#e06bff' };

export function createView(ctx, island, fx, audio) {
  const { scene, camera, addShake } = ctx;
  const towers = new Map();
  const enemies = new Map();
  let game = null;

  // ---- HP bars ----
  const barGeo = new THREE.PlaneGeometry(1, 0.13);
  const barBg = new THREE.MeshBasicMaterial({ color: '#1d1626', transparent: true, opacity: 0.75, depthWrite: false });
  function makeBar(boss) {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(barGeo, barBg);
    const fg = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: boss ? '#ff4f8b' : '#6cff7a', depthWrite: false, transparent: true }));
    fg.position.z = 0.001;
    bg.scale.x = boss ? 2.4 : 1.1; bg.scale.y = boss ? 1.6 : 1;
    fg.userData.w = bg.scale.x - 0.08;
    fg.scale.y = boss ? 1.1 : 0.6;
    g.add(bg, fg);
    g.renderOrder = 10;
    bg.renderOrder = 10; fg.renderOrder = 11;
    return { g, fg };
  }

  // ---- Placement helpers: tile highlight, range ring, ghost tower ----
  const hl = new THREE.Mesh(new THREE.RingGeometry(0.0, 1, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
  hl.scale.setScalar(1.38);
  hl.visible = false;
  hl.renderOrder = 3;
  scene.add(hl);
  const rangeGroup = new THREE.Group();
  const rangeFill = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false }));
  const rangeEdge = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
  rangeGroup.add(rangeFill, rangeEdge);
  rangeGroup.position.y = 0.09;
  rangeGroup.visible = false;
  rangeFill.renderOrder = 2; rangeEdge.renderOrder = 2;
  scene.add(rangeGroup);
  const ghosts = {};
  let ghost = null;

  function getGhost(type) {
    if (!ghosts[type]) {
      const parts = buildTower(type, 0);
      parts.group.traverse((o) => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = 0.8;
          o.material.depthWrite = false;
          o.castShadow = false;
        }
      });
      ghosts[type] = parts;
      scene.add(parts.group);
    }
    return ghosts[type];
  }

  function showRange(x, z, range, color) {
    rangeGroup.visible = true;
    rangeGroup.position.x = x; rangeGroup.position.z = z;
    rangeGroup.scale.set(range, 1, range);
    rangeFill.material.color.set(color);
    rangeEdge.material.color.set(color);
  }

  function setPlacement(info) {
    // info: null | { c, r, type, valid }
    for (const k in ghosts) ghosts[k].group.visible = false;
    ghost = null;
    if (!info) { hl.visible = false; if (!selected) rangeGroup.visible = false; return; }
    const { x, z } = tileToWorld(info.c, info.r);
    hl.visible = true;
    hl.position.set(x, 0.1, z);
    hl.material.color.set(info.valid ? '#ffffff' : '#ff5a5a');
    if (info.type) {
      const g = getGhost(info.type);
      g.group.visible = info.valid;
      g.group.position.set(x, 0, z);
      ghost = g;
      showRange(x, z, TOWERS[info.type].levels[0].range, info.valid ? '#ffffff' : '#ff5a5a');
    } else if (!selected) {
      rangeGroup.visible = false;
    }
  }

  let selected = null;
  function setSelected(t) {
    selected = t;
    for (const [, o] of towers) o.sel.visible = false;
    if (!t) { rangeGroup.visible = false; return; }
    const o = towers.get(t.id);
    if (o) o.sel.visible = true;
    showRange(t.x, t.z, TOWERS[t.type].levels[t.level].range, '#9fe2ff');
  }

  // ---- Towers ----
  const selGeo = new THREE.RingGeometry(1.05, 1.22, 32).rotateX(-Math.PI / 2);
  function addTower(t) {
    const parts = buildTower(t.type, t.level);
    const holder = new THREE.Group();
    holder.position.set(t.x, 0, t.z);
    holder.add(parts.group);
    const sel = new THREE.Mesh(selGeo, new THREE.MeshBasicMaterial({ color: '#9fe2ff', transparent: true, opacity: 0.9, depthWrite: false }));
    sel.position.y = 0.1;
    sel.visible = false;
    holder.add(sel);
    scene.add(holder);
    const o = { parts, holder, sel, pop: 0 };
    towers.set(t.id, o);
    return o;
  }

  function rebuildTower(t) {
    const o = towers.get(t.id);
    if (!o) return;
    const yaw = o.parts.head ? o.parts.head.rotation.y : 0;
    o.holder.remove(o.parts.group);
    o.parts = buildTower(t.type, t.level);
    if (o.parts.head) o.parts.head.rotation.y = yaw;
    o.holder.add(o.parts.group);
    o.pop = 0;
  }

  function removeTower(t) {
    const o = towers.get(t.id);
    if (!o) return;
    scene.remove(o.holder);
    towers.delete(t.id);
  }

  // ---- Enemies ----
  function addEnemy(e) {
    const m = buildEnemy(e.type);
    const bar = makeBar(e.def.boss);
    scene.add(m.group);
    scene.add(bar.g);
    m.group.position.set(e.pos.x, e.pos.y, e.pos.z);
    m.group.rotation.y = Math.atan2(e.dir.x, e.dir.z);
    const o = { m, bar, spawnT: 0, scale: ENEMY_SCALE[e.type] };
    enemies.set(e.id, o);
    return o;
  }

  function removeEnemy(e) {
    const o = enemies.get(e.id);
    if (!o) return;
    scene.remove(o.m.group);
    scene.remove(o.bar.g);
    o.bar.fg.material.dispose();
    for (const mt of o.m.mats) mt.dispose();
    enemies.delete(e.id);
  }

  // ---- Event handling ----
  function muzzleWorld(t) {
    const o = towers.get(t.id);
    const v = new THREE.Vector3();
    if (o) o.parts.muzzle.getWorldPosition(v); else v.set(t.x, 2, t.z);
    return v;
  }

  function handle(ev) {
    switch (ev.t) {
      case 'build': {
        const o = addTower(ev.tower);
        o.pop = 0;
        fx.burst(fx.softP, { x: ev.tower.x, y: 0.2, z: ev.tower.z }, 18, { color: fx.C('#d8c3a0'), speed: 3, size: 0.6, life: 0.7, up: 0.4, grow: 1.5, alpha: 0.7 });
        fx.ring({ x: ev.tower.x, z: ev.tower.z }, 1.8, '#fff2c4', 0.45);
        audio.play('build');
        break;
      }
      case 'upgrade': {
        rebuildTower(ev.tower);
        const p = { x: ev.tower.x, y: 1, z: ev.tower.z };
        fx.burst(fx.glowP, p, 30, { color: fx.C('#ffd76a', 2), color2: fx.C('#fff6c8', 2), speed: 3, size: 0.3, life: 0.9, up: 1.5, upBias: 0.4, spread: 0.6 });
        fx.ring({ x: ev.tower.x, z: ev.tower.z }, 2.2, '#ffd76a', 0.6);
        if (selected === ev.tower) setSelected(ev.tower);
        audio.play('upgrade');
        break;
      }
      case 'sell': {
        removeTower(ev.tower);
        fx.burst(fx.softP, { x: ev.tower.x, y: 0.6, z: ev.tower.z }, 24, { color: fx.C('#cfc4b4'), speed: 3, size: 0.7, life: 0.8, up: 0.8, grow: 1.4, alpha: 0.7 });
        fx.floatText({ x: ev.tower.x, y: 2, z: ev.tower.z }, `+${ev.value}`, 'gold');
        audio.play('sell');
        break;
      }
      case 'spawn': {
        addEnemy(ev.enemy);
        const p = ev.enemy.pos;
        fx.burst(fx.glowP, { x: p.x, y: 1.2, z: p.z }, 10, { color: fx.C('#c45bff', 2), speed: 2, size: 0.35, life: 0.6, up: 1, spread: 0.5 });
        if (ev.enemy.def.boss) { audio.play('boss'); addShake(0.4); }
        break;
      }
      case 'shoot': {
        fx.addProjectile(ev.projectile);
        const mp = muzzleWorld(ev.tower);
        if (ev.projectile.kind === 'shell') {
          fx.burst(fx.glowP, mp, 10, { color: fx.C('#ffb04a', 2.5), speed: 3, size: 0.4, life: 0.25, up: 1 });
          fx.burst(fx.softP, mp, 6, { color: fx.C('#d6d0c8'), speed: 1.5, size: 0.5, life: 0.6, up: 1, grow: 2, alpha: 0.6 });
          audio.play('cannon');
        } else {
          audio.play('arrow');
        }
        break;
      }
      case 'impact': {
        fx.glowSpark(ev.pos, '#ffe0a0', 5, 3);
        audio.play('hit');
        break;
      }
      case 'explode': {
        const p = { x: ev.pos.x, y: 0.4, z: ev.pos.z };
        fx.burst(fx.glowP, p, 26, { color: fx.C('#ff8a2a', 2.5), color2: fx.C('#ffd25a', 2.5), speed: 6, size: 0.5, life: 0.45, up: 1, gravity: 4 });
        fx.burst(fx.softP, p, 14, { color: fx.C('#8d8378'), speed: 2.5, size: 0.9, life: 1.0, up: 0.8, grow: 2, alpha: 0.7 });
        fx.burst(fx.softP, p, 10, { color: fx.C('#5c4a3a'), speed: 6, size: 0.18, life: 0.8, up: 1.5, gravity: 14, drag: 0.5 });
        fx.ring(p, ev.radius, '#ffb062', 0.4);
        addShake(0.08);
        audio.play('boom');
        break;
      }
      case 'pulse': {
        const t = ev.tower;
        fx.ring({ x: t.x, z: t.z }, ev.range, '#8fe6ff', 0.6, { from: 0.15 });
        const o = towers.get(t.id);
        const mp = muzzleWorld(t);
        fx.burst(fx.glowP, mp, 14, { color: fx.C('#bff4ff', 2), speed: 3, size: 0.25, life: 0.7, up: 0.5 });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          fx.glowP.spawn({ x: t.x + Math.cos(a) * 0.8, y: 0.5, z: t.z + Math.sin(a) * 0.8, vx: Math.cos(a) * ev.range * 1.4, vy: 0.4, vz: Math.sin(a) * ev.range * 1.4, ...fx.C('#dff9ff', 1.6), size: 0.22, life: 0.6, drag: 2.5 });
        }
        if (o) o.pop = Math.min(o.pop, 0.6);
        audio.play('frost');
        break;
      }
      case 'chain': {
        const mp = muzzleWorld(ev.tower);
        fx.lightning([{ x: mp.x, y: mp.y, z: mp.z }, ...ev.points]);
        audio.play('zap');
        break;
      }
      case 'death': {
        const e = ev.enemy;
        const o = enemies.get(e.id);
        const p = { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z };
        const big = e.def.boss ? 3 : 1;
        fx.burst(fx.glowP, p, 14 * big, { color: fx.C(DEATH_COLOR[e.type], 2), speed: 4 * Math.sqrt(big), size: 0.35, life: 0.6, up: 1.2 });
        fx.burst(fx.softP, p, 8 * big, { color: fx.C('#3b2f4a'), speed: 2, size: 0.7, life: 0.8, up: 1, grow: 1.5, alpha: 0.6 });
        fx.burst(fx.glowP, { x: p.x, y: p.y + 0.4, z: p.z }, 5, { color: fx.C('#ffd34a', 2.2), speed: 2, size: 0.28, life: 0.7, up: 2, upBias: 0.5, gravity: 6 });
        fx.floatText({ x: p.x, y: p.y + (o ? o.m.height * o.scale * 0.7 : 1.4), z: p.z }, `+${e.reward}`, 'gold');
        if (e.def.boss) { addShake(0.9); fx.ring(p, 5, DEATH_COLOR[e.type], 0.8); audio.play('bossDie'); }
        else audio.play('die');
        removeEnemy(e);
        break;
      }
      case 'leak': {
        removeEnemy(ev.enemy);
        const c = island.crystalPos;
        fx.burst(fx.glowP, c, 30, { color: fx.C('#ff4a6a', 2.5), speed: 5, size: 0.4, life: 0.6, up: 1.2 });
        fx.floatText({ x: c.x, y: c.y + 2, z: c.z }, `-${ev.enemy.lives}`, 'hurt');
        addShake(0.25);
        audio.play('leak');
        break;
      }
      case 'summon': {
        const p = ev.enemy.pos;
        fx.ring({ x: p.x, z: p.z }, 4, '#c94dff', 0.7);
        fx.burst(fx.glowP, { x: p.x, y: 1.5, z: p.z }, 40, { color: fx.C('#c94dff', 2.5), speed: 5, size: 0.4, life: 0.7, up: 1 });
        audio.play('boss');
        break;
      }
      case 'meteorCast': fx.meteor(ev.meteor); audio.play('meteorCast'); break;
      case 'meteorImpact': {
        const m = ev.meteor;
        const p = { x: m.x, y: 0.5, z: m.z };
        fx.burst(fx.glowP, p, 90, { color: fx.C('#ff7a2a', 3), color2: fx.C('#ffd25a', 3), speed: 11, size: 0.8, life: 0.7, up: 1, gravity: 6 });
        fx.burst(fx.softP, p, 40, { color: fx.C('#5a4c44'), speed: 4, size: 1.6, life: 1.6, up: 0.7, grow: 2.2, alpha: 0.7 });
        fx.burst(fx.softP, p, 30, { color: fx.C('#3a2c22'), speed: 9, size: 0.3, life: 1.2, up: 1.6, gravity: 16, drag: 0.4 });
        fx.ring(p, ev.radius * 1.3, '#ffb062', 0.6);
        fx.ring(p, ev.radius * 0.8, '#ffffff', 0.35);
        addShake(1.0);
        audio.play('meteor');
        break;
      }
      case 'waveStart': audio.play(ev.boss ? 'bossWave' : 'wave'); break;
      case 'waveClear': audio.play('clear'); break;
      default: break;
    }
  }

  const v3 = new THREE.Vector3();
  function update(dt, time) {
    if (!game) return;
    for (const ev of game.events) handle(ev);

    for (const t of game.towers) {
      const o = towers.get(t.id);
      if (!o) continue;
      if (o.pop < 1) {
        o.pop = Math.min(1, o.pop + dt * 3);
        const k = o.pop;
        const s = 1 + Math.sin(k * Math.PI) * 0.18 * (1 - k) * 2;
        o.parts.group.scale.set(s, k < 0.4 ? 0.4 + k * 1.5 : s, s);
      } else o.parts.group.scale.setScalar(1);
      animateTower(o.parts, t, time, dt);
      if (o.sel.visible) o.sel.rotation.y += dt;
    }
    if (ghost) animateTower(ghost, { id: 0, aim: null, fireFlash: 0, x: 0, z: 0 }, time, dt);

    for (const e of game.enemies) {
      const o = enemies.get(e.id);
      if (!o) continue;
      o.spawnT = Math.min(1, o.spawnT + dt * 3);
      const g = o.m.group;
      g.position.set(e.pos.x, e.pos.y, e.pos.z);
      animateEnemy(o.m, e, time, dt, o.scale * (0.3 + 0.7 * o.spawnT));
      const showBar = e.hp < e.maxHp || e.def.boss;
      o.bar.g.visible = showBar;
      if (showBar) {
        o.bar.g.position.set(e.pos.x, e.pos.y + o.m.height * o.scale + 0.35, e.pos.z);
        o.bar.g.quaternion.copy(camera.quaternion);
        const k = Math.max(0, e.hp / e.maxHp);
        o.bar.fg.scale.x = o.bar.fg.userData.w * k;
        o.bar.fg.position.x = -(o.bar.fg.userData.w * (1 - k)) / 2;
        if (!e.def.boss) o.bar.fg.material.color.set(k > 0.5 ? '#6cff7a' : k > 0.25 ? '#ffd34a' : '#ff5a4a');
      }
    }

    fx.syncProjectiles(game.projectiles);

    // Portal and crystal ambience
    if (dt > 0 && Math.random() < 0.5) {
      const pp = island.portalPos;
      fx.glowP.spawn({ x: pp.x + fx.rand(0.3), y: pp.y + fx.rand(1.5), z: pp.z + fx.rand(1.6), vx: 1.2, vy: 0.3, vz: fx.rand(0.3), ...fx.C('#c45bff', 2), size: 0.2, life: 1.0 });
    }
    if (dt > 0 && Math.random() < 0.35) {
      const cp = island.crystalPos;
      v3.set(cp.x + fx.rand(1.2), 1.2, cp.z + fx.rand(1.2));
      fx.glowP.spawn({ x: v3.x, y: v3.y, z: v3.z, vy: 1.2, ...fx.C('#7fe3ff', 1.8), size: 0.16, life: 1.4 });
    }
    island.setCrystalHealth(game.lives / game.maxLives);
  }

  function attach(g) {
    // Clear everything from a previous game.
    for (const [, o] of towers) scene.remove(o.holder);
    towers.clear();
    for (const [id] of enemies) removeEnemy({ id });
    fx.clear();
    setSelected(null);
    setPlacement(null);
    game = g;
  }

  return { update, attach, setPlacement, setSelected, towerObject: (t) => towers.get(t.id) };
}
