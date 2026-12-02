/* ============================================================
   同行者（Companion）：訪客帶伴一起來看房（例：guest-Hammond 和女友）。
   · 登入的人自己走；同行者跟在後面，沿著登入者走過的路線走（所以不會穿牆）
   · 停下來時站在旁邊、轉頭面向登入者；離太遠（例如瞬移）就直接移到身邊
   · window.GUEST_COMPANION = faces.js 的外型代號（例：hgf）；沒設就不會出現
   ============================================================ */
(() => {
  "use strict";
  let C = null;
  const api = (window.Companion = { mount, unmount, state: () => (C ? { x: +C.av.root.position.x.toFixed(2), z: +C.av.root.position.z.toFixed(2), trail: C.trail.length, speed: +C.spd.toFixed(2) } : null) });
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const GAP = 0.95, NEAR = 0.7, FAR = 7;   // 跟在後面的路程距離 / 已經在旁邊就不再走舊路線 / 超過這個距離直接移到身邊

  function unmount() { if (!C) return; C.dead = true; if (C.av.root.parent) C.av.root.parent.remove(C.av.root); C = null; }

  function mount(ctx) {
    unmount();
    const who = window.GUEST_COMPANION; if (!who || !ctx || !ctx.buildAvatar || !ctx.getMe) return;
    const { THREE, scene, hooks, HOUSE } = ctx;
    const av = ctx.buildAvatar(window.Faces ? window.Faces.opts(who) : undefined);
    if (window.Faces) window.Faces.apply(THREE, av, who);
    scene.add(av.root);
    const floorY = () => (ctx.getLevel ? ctx.getLevel() : 1) * (ctx.UY || 0);
    const inHouse = (x, z) => (HOUSE ? { x: Math.min(Math.max(x, HOUSE.x0 - 0.35), HOUSE.x1 - 0.4), z: Math.min(Math.max(z, HOUSE.z0 + 0.4), HOUSE.z1 - 0.4) } : { x, z });
    const beside = (me) => inHouse(me.x + Math.cos(me.f) * 0.65, me.z - Math.sin(me.f) * 0.65);   // 登入者的身旁（側邊 0.65 公尺）
    const me0 = ctx.getMe(), p0 = beside(me0);
    av.root.position.set(p0.x, floorY(), p0.z); av.root.rotation.y = me0.f;
    const c = (C = { av, trail: [], spd: 0, f: me0.f, dead: false });
    hooks.push((dt, t) => {
      if (c.dead) return;
      const me = ctx.getMe(), r = av.root.position, last = c.trail[c.trail.length - 1];
      if (!last || Math.hypot(me.x - last.x, me.z - last.z) > 0.12) c.trail.push({ x: me.x, z: me.z });   // 記下登入者走過的路
      if (c.trail.length > 400) c.trail.splice(0, c.trail.length - 400);
      const direct = Math.hypot(me.x - r.x, me.z - r.z);
      if (direct > FAR) { const p = beside(me); r.x = p.x; r.z = p.z; c.trail.length = 0; }
      let rem = 0, px = r.x, pz = r.z;   // 沿著路線還要走多遠才到登入者身邊
      for (const q of c.trail) { rem += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
      rem += Math.hypot(me.x - px, me.z - pz);
      let v = 0;
      if (direct < NEAR) c.trail.length = 0;   // 已經在旁邊：舊路線不用再走
      else if (rem > GAP && c.trail.length) {
        v = Math.min(4.2, Math.max(1.2, (rem - GAP) * 2.6));   // 落後越多走越快，最多小跑步
        let step = v * dt;
        while (step > 0 && c.trail.length) {
          const q = c.trail[0], dx = q.x - r.x, dz = q.z - r.z, d = Math.hypot(dx, dz);
          if (d <= step) { r.x = q.x; r.z = q.z; step -= d; c.trail.shift(); }
          else { r.x += (dx / d) * step; r.z += (dz / d) * step; step = 0; c.f += angDiff(c.f, Math.atan2(dx, dz)) * Math.min(1, dt * 10); }
        }
      }
      if (v === 0 && direct > 0.05) c.f += angDiff(c.f, Math.atan2(me.x - r.x, me.z - r.z)) * Math.min(1, dt * 4);   // 停下來：轉頭看登入者
      c.spd += (v - c.spd) * Math.min(1, dt * 8);
      r.y = floorY(); av.root.rotation.y = c.f;
      av.update(dt, c.spd, t + 1.3);
    });
  }
})();
