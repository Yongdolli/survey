// Keeps the 3D scene in step with the game simulation and turns game events into effects.
import * as THREE from 'three';
import { bake } from './bake.js';
import { buildTower, animateTower, buildEnemy, resetEnemy, animateEnemy, buildScaffold, buildHero, animateHero, heroCheer } from './models.js';
import { TOWERS, TILE, CARDS } from '../game/data.js';
import { tileToWorld } from '../game/map.js';

const ENEMY_SCALE = { goblin: 1.25, wolf: 1.3, golem: 1.15, bat: 1.35, ogre: 1.45, king: 1.5, slime: 1.1, slimelet: 1.1, shaman: 1.2, healer: 1.2, saboteur: 1.2, golden: 1.25, titan: 1.3, overlord: 1.35, charger: 1.2, phantom: 1.2, carrier: 1, skyfort: 1 };
const DEATH_COLOR = { goblin: '#7fc95a', wolf: '#8a8cff', golem: '#b5aea4', bat: '#a86bff', ogre: '#ff8a5a', king: '#e06bff', slime: '#8fff6a', slimelet: '#8fff6a', shaman: '#7fe9ff', healer: '#8aff9a', saboteur: '#ff8a4a', golden: '#ffd84a', titan: '#ffb35a', overlord: '#ff4a5a', charger: '#ff7a5a', phantom: '#a68aff', carrier: '#ffb27a', skyfort: '#d28aff' };
const TRAIT_COLOR = { armored: '#c9d3e6', swift: '#7affc8', regen: '#7aff8a', giant: '#ff9a5a' };
const SYN_COLOR = { shatter: '#9fe2ff', iceArrow: '#bff4ff', volley: '#ffd76a', resonance: '#e9a6ff' };

export function createView(ctx, island, fx, audio) {
  const { scene, camera, addShake } = ctx;
  const towers = new Map();
  const enemies = new Map();
  let game = null;
  const opts = { numbers: true };

  // ---- HP bars: every bar on screen is drawn with two instanced meshes ----
  const BARS = 400;
  const barGeo = new THREE.PlaneGeometry(1, 0.13);
  const barMesh = (opacity, order) => {
    const m = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, toneMapped: false }), BARS);
    m.frustumCulled = false; m.renderOrder = order; m.count = 0;
    m.setColorAt(0, new THREE.Color());
    scene.add(m);
    return m;
  };
  const barBg = barMesh(0.75, 10), barFg = barMesh(1, 11);
  const bm = new THREE.Matrix4(), bp = new THREE.Vector3(), bs = new THREE.Vector3(), bRight = new THREE.Vector3(), bc = new THREE.Color();
  let barN = 0;
  function drawBar(e, y) {
    if (barN >= BARS) return;
    const boss = e.def.boss;
    const w = boss ? 2.4 : 1.1, k = Math.max(0, e.hp / e.maxHp);
    bp.set(e.pos.x, y, e.pos.z);
    barBg.setMatrixAt(barN, bm.compose(bp, camera.quaternion, bs.set(w, boss ? 1.6 : 1, 1)));
    barBg.setColorAt(barN, bc.set('#1d1626'));
    bp.addScaledVector(bRight, -((w - 0.08) * (1 - k)) / 2);
    barFg.setMatrixAt(barN, bm.compose(bp, camera.quaternion, bs.set((w - 0.08) * k, boss ? 1.1 : 0.6, 1)));
    barFg.setColorAt(barN, bc.set(boss ? '#ff4f8b' : e.elite ? '#ffcc33' : k > 0.5 ? '#6cff7a' : k > 0.25 ? '#ffd34a' : '#ff5a4a'));
    barN++;
  }
  function flushBars() {
    for (const m of [barBg, barFg]) { m.count = barN; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    barN = 0;
  }

  // ---- Route preview: glowing dots flowing from the portal to the crystal ----
  const DOTS = 140;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 2.2), transparent: true, opacity: 0.85, depthWrite: false }), DOTS);
  dots.frustumCulled = false;
  dots.count = 0;
  scene.add(dots);
  let routePts = [], routeLen = 0, routeVersion = -1;
  function rebuildRoute(board) {
    routePts = [{ x: board.portalWorld.x - 2.2, z: board.portalWorld.z }, ...board.route.map((p) => tileToWorld(p.c, p.r))];
    routeLen = 0;
    for (let i = 1; i < routePts.length; i++) routeLen += Math.hypot(routePts[i].x - routePts[i - 1].x, routePts[i].z - routePts[i - 1].z);
    routeVersion = board.version;
  }
  const dm = new THREE.Matrix4();
  function drawRoute(time) {
    if (!routePts.length) { dots.count = 0; return; }
    const gap = 0.9;
    let n = 0;
    const off = (time * 1.6) % gap;
    for (let d = off; d < routeLen && n < DOTS; d += gap) {
      let rem = d, i = 1;
      while (i < routePts.length) {
        const a = routePts[i - 1], b = routePts[i];
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        if (rem <= l) {
          const k = rem / l;
          const s = 0.7 + 0.3 * Math.sin(d * 1.3 - time * 3);
          dm.makeScale(s, s, s).setPosition(a.x + (b.x - a.x) * k, 0.14, a.z + (b.z - a.z) * k);
          dots.setMatrixAt(n++, dm);
          break;
        }
        rem -= l; i++;
      }
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
  }

  // ---- Placement helpers ----
  const hlMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false });
  const hlGeo = new THREE.PlaneGeometry(TILE * 0.96, TILE * 0.96).rotateX(-Math.PI / 2);
  const hl = new THREE.Mesh(hlGeo, hlMat);
  hl.visible = false;
  hl.renderOrder = 3;
  scene.add(hl);
  const pieceGhost = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE * 0.94, 0.5, TILE * 0.94).translate(0, -0.2, 0), new THREE.MeshBasicMaterial({ color: '#8fff9a', transparent: true, opacity: 0.6, depthWrite: false }), 8);
  pieceGhost.count = 0;
  pieceGhost.frustumCulled = false;
  scene.add(pieceGhost);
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

  let selected = null;
  function clearPlacement() {
    for (const k in ghosts) ghosts[k].group.visible = false;
    ghost = null;
    hl.visible = false;
    pieceGhost.count = 0;
    if (!selected) rangeGroup.visible = false;
  }

  function setPlacement(info) {
    // info: null | { c, r, type, valid } | { piece: true, cells, valid } | { c, r, hero: true, valid }
    clearPlacement();
    if (!info) return;
    if (info.hero) {
      const { x, z } = tileToWorld(info.c, info.r);
      hl.visible = true;
      hl.position.set(x, 0.1, z);
      hlMat.color.set(info.valid ? '#ffe27a' : '#ff5a5a');
      if (game && game.hero) showRange(x, z, game.hero.def.range, info.valid ? '#ffe27a' : '#ff5a5a');
      return;
    }
    if (info.piece) {
      const m = new THREE.Matrix4();
      info.cells.forEach((p, i) => {
        const w = tileToWorld(p.c, p.r);
        pieceGhost.setMatrixAt(i, m.makeTranslation(w.x, 0.05, w.z));
      });
      pieceGhost.count = info.cells.length;
      pieceGhost.instanceMatrix.needsUpdate = true;
      pieceGhost.material.color.set(info.valid ? '#8fff9a' : '#ff6a6a');
      return;
    }
    const { x, z } = tileToWorld(info.c, info.r);
    hl.visible = true;
    hl.position.set(x, 0.1, z);
    hlMat.color.set(info.valid ? '#ffffff' : '#ff5a5a');
    if (info.type) {
      const g = getGhost(info.type);
      g.group.visible = info.valid;
      g.group.position.set(x, 0, z);
      ghost = g;
      const range = game ? game.stats({ def: TOWERS[info.type], level: 0, type: info.type, syn: new Set(), c: info.c, r: info.r }).range : TOWERS[info.type].levels[0].range;
      showRange(x, z, range, info.valid ? '#ffffff' : '#ff5a5a');
    }
  }

  function setSelected(t) {
    selected = t;
    for (const [, o] of towers) o.sel.visible = false;
    if (!t) { rangeGroup.visible = false; return; }
    if (t.isHero) { showRange(t.x, t.z, t.def.range, '#ffe27a'); return; }
    const o = towers.get(t.id);
    if (o) o.sel.visible = true;
    showRange(t.x, t.z, game.stats(t).range, '#9fe2ff');
  }

  // ---- Synergy links between neighbouring towers ----
  const links = new THREE.Group();
  scene.add(links);
  const litGeo = new THREE.RingGeometry(0.98, 1.06, 28).rotateX(-Math.PI / 2);
  const linkGeo = new THREE.BoxGeometry(1, 0.06, 0.16);
  function rebuildLinks() {
    while (links.children.length) { const m = links.children.pop(); m.material.dispose(); }
    if (!game) return;
    // Towers standing in a beacon's light get a soft golden ring.
    for (const t of game.towers) {
      if (t.type === 'beacon' || !game.beacons.length || !game.stats(t).lit) continue;
      const m = new THREE.Mesh(litGeo, new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.55, depthWrite: false }));
      m.position.set(t.x, 0.11, t.z);
      links.add(m);
    }
    const seen = new Set();
    for (const t of game.towers) {
      for (const u of game.towers) {
        if (t === u || Math.max(Math.abs(t.c - u.c), Math.abs(t.r - u.r)) !== 1) continue;
        let kind = null;
        if (t.type === 'cannon' && u.type === 'frost') kind = 'shatter';
        else if (t.type === 'arrow' && u.type === 'frost') kind = 'iceArrow';
        else if (t.type === 'arrow' && u.type === 'arrow') kind = 'volley';
        else if (t.type === 'arcane' && u.type === 'arcane') kind = 'resonance';
        if (!kind) continue;
        const k = [t.id, u.id].sort().join('-');
        if (seen.has(k)) continue;
        seen.add(k);
        const len = Math.hypot(u.x - t.x, u.z - t.z) - 1.6;
        const m = new THREE.Mesh(linkGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(SYN_COLOR[kind]).multiplyScalar(1.8), transparent: true, opacity: 0.8, depthWrite: false }));
        m.position.set((t.x + u.x) / 2, 0.12, (t.z + u.z) / 2);
        m.scale.x = len;
        m.rotation.y = -Math.atan2(u.z - t.z, u.x - t.x);
        links.add(m);
      }
    }
  }

  // ---- Towers ----
  const selGeo = new THREE.RingGeometry(1.0, 1.15, 32).rotateX(-Math.PI / 2);
  const BUILD_TIME = 0.75;
  function startScaffold(o, level) {
    if (o.scaffold) o.holder.remove(o.scaffold);
    o.scaffold = buildScaffold(level + 1);
    o.scaffold.rotation.y = Math.PI / 4;
    o.holder.add(o.scaffold);
    o.build = 0;
  }
  function addTower(t) {
    const parts = buildTower(t.type, t.level, t.branch, t.ultimate);
    const holder = new THREE.Group();
    holder.position.set(t.x, 0, t.z);
    holder.add(parts.group);
    const sel = new THREE.Mesh(selGeo, new THREE.MeshBasicMaterial({ color: '#9fe2ff', transparent: true, opacity: 0.9, depthWrite: false }));
    sel.position.y = 0.1;
    sel.visible = false;
    holder.add(sel);
    scene.add(holder);
    const o = { parts, holder, sel, build: 1, scaffold: null };
    startScaffold(o, 0);
    towers.set(t.id, o);
    return o;
  }

  function rebuildTower(t) {
    const o = towers.get(t.id);
    if (!o) return;
    const yaw = o.parts.head ? o.parts.head.rotation.y : 0;
    o.holder.remove(o.parts.group);
    o.parts = buildTower(t.type, t.level, t.branch, t.ultimate);
    if (o.parts.head) o.parts.head.rotation.y = yaw;
    o.holder.add(o.parts.group);
    startScaffold(o, t.level);
  }

  // Towers rise out of their scaffolding, then the scaffold drops away.
  function animateBuild(o, dt) {
    if (o.build >= 1.6) return;
    o.build += dt / BUILD_TIME;
    const k = Math.min(1, o.build);
    const e = 1 - Math.pow(1 - k, 3);
    o.parts.group.position.y = (e - 1) * 2.2;
    o.parts.group.scale.set(0.85 + 0.15 * e, Math.max(0.01, e), 0.85 + 0.15 * e);
    if (o.scaffold) {
      const out = Math.max(0, o.build - 1) / 0.6;
      o.scaffold.position.y = -out * out * 4;
      o.scaffold.scale.setScalar(1 - out * 0.3);
      if (o.build >= 1.6) { o.holder.remove(o.scaffold); o.scaffold = null; o.parts.group.scale.setScalar(1); o.parts.group.position.y = 0; }
    }
    if (k >= 1 && !o.landed) {
      o.landed = true;
      fx.burst(fx.softP, { x: o.holder.position.x, y: 0.3, z: o.holder.position.z }, 10, { color: fx.C('#e6d3b3'), speed: 2.5, size: 0.6, life: 0.6, up: 0.3, grow: 1.4, alpha: 0.7 });
    }
    if (o.build < 1) o.landed = false;
  }

  function removeTower(t) {
    const o = towers.get(t.id);
    if (!o) return;
    scene.remove(o.holder);
    towers.delete(t.id);
  }

  // ---- Enemies ----
  // Fallen enemies' models are kept and reused, so a big wave doesn't build hundreds of them.
  const spare = {};
  function release(o, type) {
    scene.remove(o.m.group);
    if (o.elite) { o.elite.crown.removeFromParent(); o.elite.ring.removeFromParent(); o.m.wings.pop(); o.elite = null; }
    const list = spare[type] ||= [];
    if (list.length < 40) list.push(o.m); else for (const mt of o.m.mats) mt.dispose();
  }
  const crownGold = new THREE.MeshStandardMaterial({ color: '#ffd34a', emissive: '#ffb000', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3, flatShading: true });
  const eliteRingGeo = new THREE.RingGeometry(0.5, 0.68, 24).rotateX(-Math.PI / 2);
  const eliteRingMat = {};
  function addEnemy(e) {
    let m = spare[e.type] && spare[e.type].pop();
    if (m) resetEnemy(m); else m = buildEnemy(e.type);
    let elite = null;
    scene.add(m.group);
    m.group.position.set(e.pos.x, e.pos.y, e.pos.z);
    m.group.rotation.y = Math.atan2(e.dir.x, e.dir.z);
    let scale = ENEMY_SCALE[e.type];
    if (e.elite) {
      // Elites wear a small gold crown and stand on a ring in their trait's colour.
      scale *= e.size / e.def.size;
      const crown = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), crownGold);
        sp.position.set(Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.16);
        crown.add(sp);
      }
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 4, 12).rotateX(Math.PI / 2), crownGold);
      crown.add(band);
      bake(crown, [], 'crown:elite');
      crown.position.y = m.height + 0.12;
      m.body.add(crown);
      const ring = new THREE.Mesh(eliteRingGeo, eliteRingMat[e.elite] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(TRAIT_COLOR[e.elite]).multiplyScalar(1.8), transparent: true, opacity: 0.7, depthWrite: false }));
      ring.position.y = 0.07;
      m.group.add(ring);
      m.wings.push({ aura: ring });
      elite = { crown, ring };
    }
    const o = { m, elite, type: e.type, spawnT: 0, scale, lastHp: e.hp, acc: 0, accT: 0 };
    enemies.set(e.id, o);
    return o;
  }

  // Shield bubble shared geometry; each enemy gets its own material when shielded.
  const bubbleGeo = new THREE.IcosahedronGeometry(1, 2);
  function bubbleFor(o) {
    if (!o.bubble) {
      o.bubble = new THREE.Mesh(bubbleGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.6, 1.0), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.bubble.renderOrder = 7;
      scene.add(o.bubble);
    }
    return o.bubble;
  }

  function removeEnemy(e) {
    const o = enemies.get(e.id);
    if (!o) return;
    if (o.bubble) { scene.remove(o.bubble); o.bubble.material.dispose(); }
    release(o, o.type);
    enemies.delete(e.id);
  }

  // Characters with a death animation fall over before they vanish.
  const dying = [];
  function startDying(e) {
    const o = enemies.get(e.id);
    if (!o || !o.m.actions || !o.m.actions.die) return false;
    if (o.bubble) { scene.remove(o.bubble); o.bubble.material.dispose(); }
    enemies.delete(e.id);
    const die = o.m.actions.die;
    o.m.actions.walk.fadeOut(0.1);
    die.reset().setLoop(THREE.LoopOnce, 1);
    die.clampWhenFinished = true;
    die.timeScale = 1.6;
    die.fadeIn(0.1).play();
    for (const mt of o.m.mats) mt.emissive.set('#000000');
    dying.push({ o, t: 0 });
    return true;
  }
  function updateDying(dt) {
    for (let i = dying.length - 1; i >= 0; i--) {
      const d = dying[i];
      d.t += dt;
      d.o.m.mixer.update(dt);
      if (d.t > 0.8) d.o.m.group.position.y -= dt * 2.5;
      if (d.t > 1.4) {
        release(d.o, d.o.type);
        dying.splice(i, 1);
      }
    }
  }

  function muzzleWorld(t) {
    const o = towers.get(t.id);
    const v = new THREE.Vector3();
    if (o) o.parts.muzzle.getWorldPosition(v); else v.set(t.x, 2, t.z);
    return v;
  }

  // ---- Hero ----
  let hero = null;
  function heroModel() {
    if (!game || !game.hero) return null;
    if (!hero || hero.id !== game.hero.heroId) {
      if (hero) scene.remove(hero.m.group);
      hero = { id: game.hero.heroId, m: buildHero(game.hero.heroId) };
      scene.add(hero.m.group);
    }
    return hero;
  }
  function dropHero() { if (hero) { scene.remove(hero.m.group); hero = null; } }
  const SKILL_COLOR = { bash: '#ffd76a', rain: '#ffe3a0', whirl: '#9fe2ff', blizzard: '#bff4ff', bigbomb: '#ff8a2a', shadow: '#c58aff', breath: '#ff6a2a', stop: '#ffe27a' };

  function heroSkillFx(ev) {
    const H = ev.hero, p = { x: H.x, y: 0.6, z: H.z }, col = SKILL_COLOR[ev.skill];
    fx.burst(fx.glowP, { x: H.x, y: 1.4, z: H.z }, 30, { color: fx.C(col, 2.5), speed: 3, size: 0.35, life: 0.6, up: 2, upBias: 0.5 });
    if (hero) heroCheer(hero.m);
    switch (ev.skill) {
      case 'bash': case 'whirl': case 'breath': case 'blizzard': {
        fx.ring(p, ev.radius, col, 0.7, { from: 0.1 });
        fx.ring(p, ev.radius * 0.6, '#ffffff', 0.4, { from: 0.1 });
        const n = ev.skill === 'blizzard' ? 120 : 60;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 0.6;
          fx.glowP.spawn({ x: H.x + Math.cos(a) * r, y: 0.6 + Math.random(), z: H.z + Math.sin(a) * r, vx: Math.cos(a) * ev.radius * 2, vy: 0.4, vz: Math.sin(a) * ev.radius * 2, ...fx.C(i % 3 ? col : '#ffffff', 2.2), size: 0.3, life: 0.6, drag: 2.5 });
        }
        addShake(ev.skill === 'blizzard' ? 0.3 : 0.5);
        audio.play(ev.skill === 'blizzard' ? 'freeze' : ev.skill === 'breath' ? 'boom' : 'special');
        break;
      }
      case 'rain': fx.ring({ x: ev.at.x, z: ev.at.z }, ev.radius, col, 3, { from: 1, hold: true }); audio.play('arrow'); break;
      case 'bigbomb': fx.ring({ x: ev.at.x, z: ev.at.z }, ev.radius, '#ff5a3a', 0.8, { from: 1, hold: true }); audio.play('meteorCast'); break;
      case 'shadow': {
        for (const q of ev.points) {
          fx.beam({ x: q.x - 1.4, y: q.y + 0.6, z: q.z - 1.4 }, { x: q.x + 1.4, y: q.y - 0.2, z: q.z + 1.4 }, 1, [2.2, 1.2, 3.2], 0.3);
          fx.burst(fx.glowP, q, 12, { color: fx.C('#c58aff', 2.4), speed: 4, size: 0.3, life: 0.4, up: 0.5 });
        }
        addShake(0.4);
        audio.play('pierce');
        break;
      }
      case 'stop': {
        fx.ring(p, 30, '#ffe27a', 1.2, { from: 0.02 });
        for (const e of game.enemies) fx.burst(fx.glowP, { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z }, 6, { color: fx.C('#ffe27a', 2.4), speed: 1.5, size: 0.3, life: 0.6, up: 1 });
        audio.play('freeze');
        break;
      }
      default: break;
    }
  }

  // Arrow rain and dragon fire keep burning for a few seconds.
  function zoneFx(dt) {
    if (!game || dt <= 0) return;
    for (const z of game.zones) {
      if (z.type === 'rubble') {
        const a = Math.random() * 6.283, r = Math.random() * z.r;
        if (Math.random() < 0.4) fx.softP.spawn({ x: z.x + Math.cos(a) * r, y: 0.2, z: z.z + Math.sin(a) * r, vy: 0.5, ...fx.C('#a89880'), a: 0.6, size: 0.6, life: 0.7, grow: 1.4 });
        continue;
      }
      const n = z.type === 'rain' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * z.r;
        if (z.type === 'rain') fx.glowP.spawn({ x: z.x + Math.cos(a) * r, y: 7, z: z.z + Math.sin(a) * r, vy: -22, ...fx.C('#ffe3a0', 2), size: 0.16, life: 0.32 });
        else fx.glowP.spawn({ x: z.x + Math.cos(a) * r, y: 0.3, z: z.z + Math.sin(a) * r, vy: 2.5, ...fx.C(Math.random() < 0.5 ? '#ff6a2a' : '#ffc14a', 2.4), size: 0.45, life: 0.5 });
      }
    }
  }

  // ---- Event handling ----
  function handle(ev) {
    switch (ev.t) {
      case 'heroPlace': {
        const H = ev.hero;
        fx.burst(fx.glowP, { x: H.x, y: 3, z: H.z }, 40, { color: fx.C('#ffe27a', 2.5), speed: 4, size: 0.35, life: 0.7, up: -1 });
        fx.ring({ x: H.x, z: H.z }, 2.4, '#ffe27a', 0.6);
        fx.burst(fx.softP, { x: H.x, y: 0.2, z: H.z }, 14, { color: fx.C('#e6d3b3'), speed: 3, size: 0.6, life: 0.6, up: 0.3, grow: 1.4, alpha: 0.7 });
        const h = heroModel();
        if (h) heroCheer(h.m);
        audio.play('build');
        break;
      }
      case 'heroMove': fx.ring({ x: ev.hero.goal.x, z: ev.hero.goal.z }, 1.2, '#ffe27a', 0.5); break;
      case 'heroArrive': fx.burst(fx.softP, { x: ev.hero.x, y: 0.2, z: ev.hero.z }, 8, { color: fx.C('#e6d3b3'), speed: 2, size: 0.5, life: 0.5, up: 0.3, grow: 1.4, alpha: 0.6 }); break;
      case 'heroSlash': {
        const q = { x: ev.pos.x, y: 0.9, z: ev.pos.z };
        const col = ev.fire ? '#ff8a3a' : '#fff2c4';
        for (let i = 0; i < 10; i++) {
          const a = ev.hero.facing + (i / 9 - 0.5) * 2.2;
          fx.glowP.spawn({ x: q.x - Math.sin(a) * 0.6, y: q.y + (i / 9) * 0.4, z: q.z - Math.cos(a) * 0.6, vx: Math.cos(a) * 1.5, vy: 0, vz: -Math.sin(a) * 1.5, ...fx.C(col, 2.2), size: 0.28, life: 0.22 });
        }
        if (ev.radius > 1.2) fx.ring(q, ev.radius, col, 0.25);
        audio.play('hit');
        break;
      }
      case 'heroLine': {
        const H = ev.hero;
        fx.beam({ x: H.x, y: 1.0, z: H.z }, { x: ev.to.x, y: 0.9, z: ev.to.z }, 0.5, [2.4, 2.4, 1.8], 0.15);
        audio.play('arrow');
        break;
      }
      case 'heroSkill': heroSkillFx(ev); break;
      case 'heroNoTarget': audio.play('error'); break;
      case 'stomp': {
        const e = ev.enemy;
        fx.ring({ x: e.pos.x, z: e.pos.z }, ev.radius, '#ffb35a', 0.6, { from: 0.1 });
        fx.burst(fx.softP, { x: e.pos.x, y: 0.3, z: e.pos.z }, 30, { color: fx.C('#9a8a78'), speed: 6, size: 0.9, life: 0.9, up: 0.4, grow: 1.8, alpha: 0.75 });
        for (const t of ev.towers) fx.floatText({ x: t.x, y: 3.4, z: t.z }, '흔들!', 'jam');
        addShake(0.7);
        audio.play('boom');
        break;
      }
      case 'dash': {
        const p = ev.enemy.pos;
        fx.burst(fx.softP, { x: p.x, y: 0.3, z: p.z }, 14, { color: fx.C('#d8c3a0'), speed: 3.5, size: 0.6, life: 0.6, up: 0.4, grow: 1.6, alpha: 0.7 });
        fx.ring({ x: p.x, z: p.z }, 1.6, '#ff7a5a', 0.35);
        break;
      }
      case 'phase': fx.burst(fx.softP, { x: ev.enemy.pos.x, y: 0.8, z: ev.enemy.pos.z }, 10, { color: fx.C('#7a62c8'), speed: 1.6, size: 0.7, life: 0.7, up: 0.6, grow: 1.6, alpha: 0.6 }); break;
      case 'drop': {
        const p = ev.enemy.pos;
        fx.beam({ x: p.x, y: p.y, z: p.z }, { x: ev.at.x, y: 0.2, z: ev.at.z }, 1.2, [2.0, 1.3, 0.8], 0.45);
        fx.ring({ x: ev.at.x, z: ev.at.z }, 1.8, '#ffb27a', 0.5);
        break;
      }
      case 'enrage': {
        const p = ev.enemy.pos;
        fx.ring({ x: p.x, z: p.z }, 6, '#ff3a4a', 0.9);
        fx.burst(fx.glowP, { x: p.x, y: 2, z: p.z }, 60, { color: fx.C('#ff3a4a', 3), speed: 6, size: 0.45, life: 0.8, up: 1 });
        fx.floatText({ x: p.x, y: p.y + 5, z: p.z }, '분노!', 'crit');
        addShake(0.8);
        audio.play('bossWave');
        break;
      }
      case 'build': {
        const nt = addTower(ev.tower);
        rebuildLinks();
        if (ev.quiet) {
          // Restored from a save: already standing.
          nt.build = 0.999;
          break;
        }
        fx.burst(fx.softP, { x: ev.tower.x, y: 0.2, z: ev.tower.z }, 18, { color: fx.C('#d8c3a0'), speed: 3, size: 0.6, life: 0.7, up: 0.4, grow: 1.5, alpha: 0.7 });
        fx.ring({ x: ev.tower.x, z: ev.tower.z }, 1.8, '#fff2c4', 0.45);
        rebuildLinks();
        audio.play('build');
        break;
      }
      case 'upgrade': {
        if (ev.reshaped) rebuildTower(ev.tower);
        if (ev.tower.type === 'beacon') rebuildLinks();
        const p = { x: ev.tower.x, y: 1, z: ev.tower.z };
        const ult = ev.tier >= 4;
        fx.burst(fx.glowP, p, ult ? 90 : 30, { color: fx.C('#ffd76a', ult ? 3 : 2), color2: fx.C('#fff6c8', 2), speed: ult ? 6 : 3, size: ult ? 0.4 : 0.3, life: ult ? 1.3 : 0.9, up: 1.5, upBias: 0.4, spread: 0.6 });
        fx.ring({ x: ev.tower.x, z: ev.tower.z }, ult ? 4 : 2.2, '#ffd76a', ult ? 1 : 0.6);
        if (ult) { fx.ring({ x: ev.tower.x, z: ev.tower.z }, 6, '#ffffff', 0.8); addShake(0.4); }
        if (selected === ev.tower) setSelected(ev.tower);
        audio.play(ult ? 'special' : 'upgrade');
        break;
      }
      case 'sell': {
        removeTower(ev.tower);
        fx.burst(fx.softP, { x: ev.tower.x, y: 0.6, z: ev.tower.z }, 24, { color: fx.C('#cfc4b4'), speed: 3, size: 0.7, life: 0.8, up: 0.8, grow: 1.4, alpha: 0.7 });
        fx.floatText({ x: ev.tower.x, y: 2, z: ev.tower.z }, `+${ev.value}`, 'gold');
        rebuildLinks();
        audio.play('sell');
        break;
      }
      case 'land': {
        for (const p of ev.cells) {
          const w = tileToWorld(p.c, p.r);
          fx.burst(fx.glowP, { x: w.x, y: 0.3, z: w.z }, 8, { color: fx.C('#fff2c4', 1.6), speed: 2.5, size: 0.3, life: 0.8, up: 1.2 });
          fx.burst(fx.softP, { x: w.x, y: -0.5, z: w.z }, 6, { color: fx.C('#e8e2d8'), speed: 2, size: 1.0, life: 1.0, up: 0.5, grow: 1.6, alpha: 0.7 });
        }
        audio.play('land');
        break;
      }
      case 'chosen': {
        if (ev.option && ev.option.kind === 'card') audio.play('card');
        if (selected) setSelected(selected);
        rebuildLinks();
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
        if (ev.bomblet) break;
        const mp = muzzleWorld(ev.tower);
        if (ev.projectile.kind === 'shell') {
          fx.burst(fx.glowP, mp, 10, { color: fx.C('#ffb04a', 2.5), speed: 3, size: 0.4, life: 0.25, up: 1 });
          fx.burst(fx.softP, mp, 6, { color: fx.C('#d6d0c8'), speed: 1.5, size: 0.5, life: 0.6, up: 1, grow: 2, alpha: 0.6 });
          audio.play('cannon');
        } else audio.play('arrow');
        break;
      }
      case 'impact': fx.glowSpark(ev.pos, '#ffe0a0', 5, 3); audio.play('hit'); break;
      case 'crit': fx.floatText({ x: ev.pos.x, y: ev.pos.y + 2, z: ev.pos.z }, '치명타!', 'crit'); break;
      case 'execute': fx.floatText({ x: ev.enemy.pos.x, y: ev.enemy.pos.y + 2.2, z: ev.enemy.pos.z }, '처형!', 'crit'); break;
      case 'explode': {
        const p = { x: ev.pos.x, y: 0.4, z: ev.pos.z };
        if (ev.small) {
          fx.burst(fx.glowP, p, 10, { color: fx.C('#ff8a2a', 2.5), color2: fx.C('#ffd25a', 2.5), speed: 4, size: 0.35, life: 0.35, up: 1, gravity: 4 });
          fx.ring(p, ev.radius, '#ffb062', 0.3);
          audio.play('pop');
          break;
        }
        if (ev.rock) {
          // Boulders throw up dirt instead of fire.
          fx.burst(fx.softP, p, 18, { color: fx.C('#b09a7c'), speed: 4.5, size: 1.0, life: 1.0, up: 0.8, grow: 2, alpha: 0.75 });
          fx.burst(fx.softP, p, 14, { color: fx.C('#6e5a46'), speed: 7, size: 0.24, life: 0.9, up: 1.6, gravity: 14, drag: 0.5 });
          fx.ring(p, ev.radius, '#ffe2b0', 0.4);
          addShake(0.14);
          audio.play('boom');
          break;
        }
        if (ev.big) { addShake(0.6); fx.ring(p, ev.radius * 1.2, '#ffffff', 0.5); fx.burst(fx.glowP, p, 50, { color: fx.C('#ff6a1a', 3), speed: 10, size: 0.7, life: 0.6, up: 1, gravity: 5 }); }
        fx.burst(fx.glowP, p, 26, { color: fx.C('#ff8a2a', 2.5), color2: fx.C('#ffd25a', 2.5), speed: 6, size: 0.5, life: 0.45, up: 1, gravity: 4 });
        fx.burst(fx.softP, p, 14, { color: fx.C('#8d8378'), speed: 2.5, size: 0.9, life: 1.0, up: 0.8, grow: 2, alpha: 0.7 });
        fx.burst(fx.softP, p, 10, { color: fx.C('#5c4a3a'), speed: 6, size: 0.18, life: 0.8, up: 1.5, gravity: 14, drag: 0.5 });
        fx.ring(p, ev.radius, '#ffb062', 0.4);
        addShake(0.08);
        audio.play('boom');
        break;
      }
      case 'pulse': {
        const at = ev.at;
        fx.ring({ x: at.x, z: at.z }, ev.range, '#8fe6ff', 0.6, { from: 0.15 });
        const mp = ev.manual ? new THREE.Vector3(at.x, 1, at.z) : muzzleWorld(ev.tower);
        fx.burst(fx.glowP, mp, ev.manual ? 40 : 14, { color: fx.C('#bff4ff', 2), speed: ev.manual ? 6 : 3, size: 0.28, life: 0.7, up: 0.8 });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          fx.glowP.spawn({ x: at.x + Math.cos(a) * 0.8, y: 0.5, z: at.z + Math.sin(a) * 0.8, vx: Math.cos(a) * ev.range * 1.4, vy: 0.4, vz: Math.sin(a) * ev.range * 1.4, ...fx.C('#dff9ff', 1.6), size: 0.22, life: 0.6, drag: 2.5 });
        }
        audio.play('frost');
        break;
      }
      case 'shards': {
        const p = { x: ev.pos.x, y: 0.8, z: ev.pos.z };
        fx.burst(fx.glowP, p, 22, { color: fx.C('#cff6ff', 2.2), speed: 7, size: 0.25, life: 0.45, up: 0.8, gravity: 6 });
        fx.ring(p, 2.6, '#bff4ff', 0.35);
        audio.play('shatter');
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
        if (e.def.boss) { addShake(0.9); fx.ring(p, 5, DEATH_COLOR[e.type], 0.8); audio.play('bossDie'); } else audio.play('die');
        if (!startDying(e)) removeEnemy(e);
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
      case 'meteorCast': fx.meteor(ev.meteor); if (!ev.meteor.small) audio.play('meteorCast'); break;
      case 'meteorImpact': {
        const m = ev.meteor;
        const p = { x: m.x, y: 0.5, z: m.z };
        if (m.small) {
          fx.burst(fx.glowP, p, 30, { color: fx.C('#ff7a2a', 2.6), color2: fx.C('#ffd25a', 2.6), speed: 7, size: 0.5, life: 0.5, up: 1, gravity: 6 });
          fx.ring(p, ev.radius, '#ffb062', 0.4);
          addShake(0.25);
          audio.play('boom');
          break;
        }
        fx.burst(fx.glowP, p, 90, { color: fx.C('#ff7a2a', 3), color2: fx.C('#ffd25a', 3), speed: 11, size: 0.8, life: 0.7, up: 1, gravity: 6 });
        fx.burst(fx.softP, p, 40, { color: fx.C('#5a4c44'), speed: 4, size: 1.6, life: 1.6, up: 0.7, grow: 2.2, alpha: 0.7 });
        fx.burst(fx.softP, p, 30, { color: fx.C('#3a2c22'), speed: 9, size: 0.3, life: 1.2, up: 1.6, gravity: 16, drag: 0.4 });
        fx.ring(p, ev.radius * 1.3, '#ffb062', 0.6);
        fx.ring(p, ev.radius * 0.8, '#ffffff', 0.35);
        addShake(1.0);
        audio.play('meteor');
        break;
      }
      case 'manualShot': addShake(ev.tower.type === 'cannon' || ev.tower.type === 'mortar' ? 0.25 : 0.08); break;
      case 'beam': {
        const mp = muzzleWorld(ev.tower);
        const e = ev.target;
        fx.beam(mp, { x: e.pos.x, y: e.pos.y + e.def.size * 0.6, z: e.pos.z }, ev.power);
        audio.play('beam');
        break;
      }
      case 'shield': {
        const p = ev.enemy.pos;
        fx.ring({ x: p.x, z: p.z }, 4.2, '#6fd8ff', 0.5);
        for (const t of ev.targets) fx.burst(fx.glowP, { x: t.pos.x, y: t.pos.y + 0.8, z: t.pos.z }, 6, { color: fx.C('#8fe6ff', 2), speed: 1.5, size: 0.25, life: 0.5, up: 1 });
        audio.play('shield');
        break;
      }
      case 'shieldBreak': {
        const p = ev.enemy.pos;
        fx.burst(fx.glowP, { x: p.x, y: p.y + 0.8, z: p.z }, 14, { color: fx.C('#8fe6ff', 2.2), speed: 4, size: 0.22, life: 0.35, up: 0.8 });
        break;
      }
      case 'heal': {
        const p = ev.enemy.pos;
        fx.ring({ x: p.x, z: p.z }, 3.6, '#6aff8a', 0.5);
        for (const t of ev.targets) fx.burst(fx.glowP, { x: t.pos.x, y: t.pos.y + 0.4, z: t.pos.z }, 5, { color: fx.C('#7aff9a', 2), speed: 0.6, size: 0.22, life: 0.8, up: 2, upBias: 1 });
        audio.play('heal');
        break;
      }
      case 'jam': {
        const t = ev.tower;
        fx.lightning([{ x: ev.enemy.pos.x, y: 1.2, z: ev.enemy.pos.z }, { x: t.x, y: 1.8, z: t.z }], { color: [2.4, 0.9, 0.4], life: 0.25, jitter: 0.5 });
        fx.floatText({ x: t.x, y: 3.4, z: t.z }, '고장!', 'jam');
        audio.play('jam');
        break;
      }
      case 'frozen': fx.burst(fx.glowP, { x: ev.enemy.pos.x, y: 0.8, z: ev.enemy.pos.z }, 8, { color: fx.C('#dff9ff', 2), speed: 2, size: 0.25, life: 0.4, up: 0.6 }); break;
      case 'pierceShot': {
        const mp = muzzleWorld(ev.tower);
        fx.beam(mp, { x: ev.to.x, y: 0.9, z: ev.to.z }, 1, [3.2, 2.4, 1.2], 0.35);
        fx.burst(fx.glowP, mp, 20, { color: fx.C('#ffe3a0', 2.5), speed: 5, size: 0.3, life: 0.3, up: 0.6 });
        addShake(0.3);
        audio.play('pierce');
        break;
      }
      case 'deepFreeze': {
        const t = ev.tower;
        fx.ring({ x: t.x, z: t.z }, ev.radius, '#bff4ff', 0.9, { from: 0.05 });
        fx.ring({ x: t.x, z: t.z }, ev.radius * 0.7, '#ffffff', 0.6, { from: 0.05 });
        fx.burst(fx.glowP, { x: t.x, y: 1.5, z: t.z }, 80, { color: fx.C('#dff9ff', 2.2), speed: ev.radius * 1.5, size: 0.35, life: 0.8, up: 0.3, drag: 2.5 });
        addShake(0.35);
        audio.play('freeze');
        break;
      }
      case 'smite': {
        for (const p of ev.points) {
          fx.lightning([{ x: p.x + fx.rand(1), y: 16, z: p.z + fx.rand(1) }, { x: p.x + fx.rand(0.5), y: 8, z: p.z }, p], { life: 0.35, width: 0.22, jitter: 0.9 });
          fx.ring({ x: p.x, z: p.z }, 1.8, '#e7a6ff', 0.4);
        }
        addShake(0.5);
        audio.play('thunder');
        break;
      }
      case 'thunder': {
        for (const p of ev.points) {
          fx.lightning([{ x: p.x + fx.rand(1), y: 16, z: p.z + fx.rand(1) }, { x: p.x + fx.rand(0.5), y: 8, z: p.z }, p], { life: 0.3, width: 0.18, jitter: 0.9 });
          fx.ring({ x: p.x, z: p.z }, 2.4, '#e7a6ff', 0.4);
        }
        addShake(0.12);
        audio.play('thunder');
        break;
      }
      case 'zero': {
        fx.ring({ x: ev.tower.x, z: ev.tower.z }, ev.range, '#ffffff', 0.8, { from: 0.05 });
        fx.burst(fx.glowP, { x: ev.tower.x, y: 1.5, z: ev.tower.z }, 36, { color: fx.C('#dff9ff', 2), speed: ev.range * 1.3, size: 0.3, life: 0.7, up: 0.3, drag: 2.5 });
        audio.play('freeze');
        break;
      }
      case 'volley': fx.burst(fx.glowP, muzzleWorld(ev.tower), 16, { color: fx.C('#ffe3a0', 2.4), speed: 5, size: 0.26, life: 0.35, up: 0.6 }); audio.play('pierce'); break;
      case 'evolve': {
        const c = CARDS[ev.id];
        for (const t of game.towers) {
          if (c.tower ? t.type !== c.tower : c.hero) continue;
          fx.ring({ x: t.x, z: t.z }, 2.2, '#d9a6ff', 0.8);
          fx.burst(fx.glowP, { x: t.x, y: 1, z: t.z }, 18, { color: fx.C('#ffe27a', 2.4), color2: fx.C('#c48bff', 2.4), speed: 3, size: 0.32, life: 0.9, up: 2, upBias: 0.8 });
        }
        addShake(0.3);
        audio.play('legend');
        break;
      }
      case 'fever':
        for (const t of game.towers) fx.ring({ x: t.x, z: t.z }, 1.9, '#ff9a3a', 0.6);
        fx.ring({ x: island.crystalPos.x, z: island.crystalPos.z }, 9, '#ffc14a', 0.9, { from: 0.05 });
        addShake(0.45);
        audio.play('fever');
        break;
      case 'feverReady': audio.play('feverReady'); break;
      case 'combo': audio.play('combo'); break;
      case 'special': audio.play('special'); break;
      case 'unjam': fx.burst(fx.glowP, { x: ev.tower.x, y: 2, z: ev.tower.z }, 8, { color: fx.C('#9fe2ff', 1.8), speed: 2, size: 0.25, life: 0.4, up: 1 }); break;
      case 'tooFar': case 'miss': audio.play('error'); break;
      case 'waveStart': audio.play(ev.boss ? 'bossWave' : 'wave'); break;
      case 'waveClear':
        audio.play('clear');
        for (const b of game.beacons) {
          const inc = game.stats(b).income;
          if (inc) fx.floatText({ x: b.x, y: 3.6, z: b.z }, `+${inc}`, 'gold');
        }
        break;
      default: break;
    }
  }

  const v3 = new THREE.Vector3();
  let wallTimer = 0;
  function update(dt, time) {
    if (!game) return;
    island.syncBoard(game.board, time);
    if (routeVersion !== game.board.version) rebuildRoute(game.board);
    drawRoute(time);
    for (const ev of game.events) handle(ev);

    for (const t of game.towers) {
      const o = towers.get(t.id);
      if (!o) continue;
      animateBuild(o, dt);
      animateTower(o.parts, t, time, dt);
      if (t.jam > 0) {
        o.parts.group.rotation.z = Math.sin(time * 40) * 0.03;
        if (dt > 0 && Math.random() < 0.5) fx.glowP.spawn({ x: t.x + fx.rand(0.6), y: 1.2 + Math.random() * 2, z: t.z + fx.rand(0.6), vx: fx.rand(2), vy: 2, vz: fx.rand(2), ...fx.C(Math.random() < 0.5 ? '#ffb04a' : '#fff0c0', 2.2), size: 0.16, life: 0.3, gravity: 8 });
      } else o.parts.group.rotation.z = 0;
      if (o.sel.visible) o.sel.rotation.y += dt;
    }
    if (ghost) animateTower(ghost, { id: 0, aim: null, fireFlash: 0, x: 0, z: 0 }, time, dt);

    // Lightning walls crackle between paired arcane towers.
    wallTimer -= dt;
    if (wallTimer <= 0 && dt > 0) {
      wallTimer = 0.07;
      for (const w of game.walls) {
        const a = muzzleWorld(w.a), b = muzzleWorld(w.b);
        a.y -= 0.6; b.y -= 0.6;
        const mid = { x: (a.x + b.x) / 2, y: 1.0, z: (a.z + b.z) / 2 };
        fx.lightning([a, mid, b], { sparks: false, life: 0.1, steps: 6, jitter: w.active ? 0.55 : 0.3, width: w.active ? 0.2 : 0.11 });
        if (Math.random() < (w.active ? 0.9 : 0.3)) {
          const k = Math.random();
          fx.glowP.spawn({ x: a.x + (b.x - a.x) * k, y: 1.0 + fx.rand(0.4), z: a.z + (b.z - a.z) * k, vy: 0.6, ...fx.C('#e7a6ff', 2), size: 0.25, life: 0.4 });
        }
      }
    }

    bRight.setFromMatrixColumn(camera.matrixWorld, 0);
    for (const e of game.enemies) {
      const o = enemies.get(e.id);
      if (!o) continue;
      o.spawnT = Math.min(1, o.spawnT + dt * 3);
      o.m.group.position.set(e.pos.x, e.pos.y, e.pos.z);
      animateEnemy(o.m, e, time, dt, o.scale * (0.3 + 0.7 * o.spawnT));
      if (e.shield > 0) {
        const b = bubbleFor(o);
        b.visible = true;
        const r = o.m.height * o.scale * 0.62;
        b.position.set(e.pos.x, e.pos.y + r * 0.9, e.pos.z);
        b.scale.setScalar(r * (1 + Math.sin(time * 6) * 0.03));
        b.material.opacity = 0.18 + Math.min(0.25, e.shield / e.maxHp);
      } else if (o.bubble) o.bubble.visible = false;
      // Damage numbers: add up what an enemy lost and show it a few times a second.
      if (o.lastHp > e.hp) o.acc += o.lastHp - e.hp;
      o.lastHp = e.hp;
      o.accT -= dt;
      if (opts.numbers && o.acc >= 1 && o.accT <= 0) {
        fx.floatText({ x: e.pos.x + fx.rand(0.3), y: e.pos.y + o.m.height * o.scale + 0.5, z: e.pos.z }, String(Math.round(o.acc)), o.acc > e.maxHp * 0.25 ? 'dmg big' : 'dmg');
        o.acc = 0;
        o.accT = 0.35;
      }
      if ((e.hp < e.maxHp || e.def.boss) && !(e.phaseT > 0)) drawBar(e, e.pos.y + o.m.height * o.scale + 0.35);
      if (dt > 0 && e.burn && Math.random() < 0.6) {
        fx.glowP.spawn({ x: e.pos.x + fx.rand(0.3), y: e.pos.y + 0.6 + Math.random() * 0.6, z: e.pos.z + fx.rand(0.3), vy: 1.5, ...fx.C(Math.random() < 0.5 ? '#ff7a2a' : '#ffc14a', 2), size: 0.3, life: 0.4 });
      }
      if (dt > 0 && e.slowT > 0 && Math.random() < 0.15) {
        fx.glowP.spawn({ x: e.pos.x + fx.rand(0.4), y: e.pos.y + 0.3 + Math.random(), z: e.pos.z + fx.rand(0.4), vy: -0.3, ...fx.C('#cff6ff', 1.4), size: 0.16, life: 0.6 });
      }
    }

    flushBars();

    const H = game.hero;
    if (H && H.placed) {
      const h = heroModel();
      h.m.group.visible = true;
      h.m.group.position.set(H.x, 0, H.z);
      animateHero(h.m, H, time, dt);
      if (selected === H) showRange(H.x, H.z, H.def.range, '#ffe27a');
    } else if (hero) hero.m.group.visible = false;
    zoneFx(dt);
    // Towers smoulder while the fever lasts.
    if (dt > 0 && game.feverT > 0 && game.towers.length) for (let i = 0; i < 2; i++) {
      const t = game.towers[Math.floor(Math.random() * game.towers.length)];
      fx.glowP.spawn({ x: t.x + fx.rand(0.9), y: 0.4 + Math.random() * 1.6, z: t.z + fx.rand(0.9), vy: 2.4, ...fx.C(Math.random() < 0.5 ? '#ff6a2a' : '#ffc14a', 2.2), size: 0.3, life: 0.6 });
    }

    updateDying(dt);
    fx.syncProjectiles(game.projectiles);

    if (dt > 0 && Math.random() < 0.5) {
      const pp = island.portalPos;
      fx.glowP.spawn({ x: pp.x + fx.rand(0.3), y: pp.y + fx.rand(1.5), z: pp.z + fx.rand(1.4), vx: 1.2, vy: 0.3, vz: fx.rand(0.3), ...fx.C('#c45bff', 2), size: 0.2, life: 1.0 });
    }
    if (dt > 0 && Math.random() < 0.35) {
      const cp = island.crystalPos;
      v3.set(cp.x + fx.rand(1.0), 1.0, cp.z + fx.rand(1.0));
      fx.glowP.spawn({ x: v3.x, y: v3.y, z: v3.z, vy: 1.2, ...fx.C('#7fe3ff', 1.8), size: 0.16, life: 1.4 });
    }
    island.setCrystalHealth(game.lives / game.maxLives);
  }

  function attach(g, board) {
    for (const [, o] of towers) scene.remove(o.holder);
    towers.clear();
    for (const [id] of enemies) removeEnemy({ id });
    for (const d of dying) release(d.o, d.o.type);
    dying.length = 0;
    fx.clear();
    dropHero();
    game = g;
    setSelected(null);
    setPlacement(null);
    rebuildLinks();
    routePts = [];
    dots.count = 0;
    flushBars();
    island.syncBoard(g ? g.board : board, 0);
    if (g) rebuildRoute(g.board);
  }

  // Build one of each model and compile its shaders ahead of time, a little per call, so nothing
  // stutters the first time it appears. Returns false once everything is ready.
  const warmList = [...Object.keys(ENEMY_SCALE).map((t) => ['enemy', t]), ...Object.keys(TOWERS).flatMap((t) => [['tower', t, 0], ['tower', t, 2, 'a', true], ['tower', t, 2, 'b', true]])];
  function warmNext() {
    const w = warmList.shift();
    if (!w) return false;
    if (w[0] === 'enemy') {
      const m = buildEnemy(w[1]);
      ctx.precompile(m.group);
      (spare[w[1]] ||= []).push(m);
    } else ctx.precompile(buildTower(...w.slice(1)).group);
    return true;
  }

  return {
    warmNext,
    update, attach, setPlacement, setSelected,
    towerObject: (t) => towers.get(t.id),
    heroObject: () => hero,
    muzzleWorld,
    setNumbers(on) { opts.numbers = on; },
  };
}
