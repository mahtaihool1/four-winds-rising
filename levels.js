// Four Winds Rising: level data. Coordinates are 16px tiles. Add new levels to LEVELS.
// Tiles: 0 empty, 1 stone, 2 wooden platform (one way), 3 cracked block (earth breaks it).
function makeLevel(W, H, build) {
  const L = { W, H, t: new Uint8Array(W * H), props: [], shrines: [], arenas: [], spawns: [], jars: [], tips: [] };
  const fill = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) L.t[j * W + i] = v; };
  build({
    ground: (x0, x1, top) => fill(x0, top, x1 - x0, H - top, 1), block: (x, y, w, h) => fill(x, y, w, h, 1), plat: (x, y, w) => fill(x, y, w, 1, 2), cracked: (x, y, w, h) => fill(x, y, w, h, 3),
    prop: (k, x, y, ...a) => L.props.push([k, x, y, ...a]), shrine: (x, y, el) => L.shrines.push({ x, y, el }), arena: (x0, x1, waves, o = {}) => L.arenas.push({ x0, x1, waves, ...o }),
    spawn: (type, x, y) => L.spawns.push({ type, x, y }), jar: (x, y) => L.jars.push({ x, y }), tip: (x0, x1, f) => L.tips.push({ x0, x1, f }),
  });
  return L;
}
const LEVELS = {
  village: {
    name: 'Village ruins',
    sky: [[0, '#33244f'], [34, '#553568'], [66, '#8b4a78'], [96, '#cf7580'], [122, '#f2ac8c'], [180, '#f7cfa0']],
    build: () => makeLevel(276, 13, ({ ground, block, plat, cracked, prop, shrine, arena, spawn, jar, tip }) => {
      // Waking up, first jump
      ground(0, 12, 10); ground(12, 23, 9); ground(26, 125, 10);
      prop('pillar', 1.5, 10, 62); prop('cradle', 5, 10); prop('pillar', 9.5, 10, 40); prop('tree', 15, 9); prop('wall', 18, 9, 48, 5); prop('lantern', 28, 10); prop('house', 29.5, 10, 84, 2);
      tip(0, 12, k => `${k.move} to walk. ${k.jump} to jump.`); tip(12, 26, k => `Hold ${k.jump} longer to jump higher.`);
      // Water, first fight
      shrine(36, 10, 'water'); prop('banner', 33.8, 10, 'water');
      arena(39, 60, [[['husk', 53]], [['husk', 42], ['husk', 56]]], { tip: k => `${k.atk} lashes the water whip. It reaches far, so keep your distance.` });
      prop('house', 41, 10, 100, 7); prop('well', 51, 10); prop('tree', 57, 10); jar(48.5, 10); jar(61.5, 10);
      // Guard and parry
      arena(63, 84, [[['slinger', 78]], [['husk', 80], ['slinger', 66]]], { tip: k => `Tap ${k.guard} just before a hit lands to parry. Your next strike then deals double.` });
      prop('wall', 64, 10, 96, 11); prop('house', 71.5, 10, 92, 4); prop('lantern', 70.5, 10); prop('pillar', 80, 10, 56);
      // Earth, armor, cracked gate
      shrine(88, 10, 'earth'); prop('banner', 85.8, 10, 'earth'); jar(90.3, 10);
      arena(91, 112, [[['shellback', 106]], [['shellback', 94], ['husk', 108]]], { tip: k => `Armor shrugs off most hits. Stomp with earth (${k.atk}) to break it.` });
      prop('house', 93, 10, 110, 9); prop('tree', 104, 10); prop('wall', 107, 10, 64, 21);
      block(115, 0, 2, 5); cracked(115, 5, 2, 5); tip(112, 117, k => `Cracked stone gives way to an earth stomp (${k.atk}).`);
      // Rooftops
      prop('lantern', 119, 10); prop('arch', 119.8, 10); plat(127, 8, 4); plat(133, 6, 4); plat(139, 8, 3); ground(143, 188, 10); spawn('wisp', 131, 4); spawn('wisp', 137, 3); tip(119, 143, k => `Wisps blink white, then dive. A parry stops them cold.`);
      // Fire, crowd fight
      shrine(147, 10, 'fire'); prop('banner', 144.8, 10, 'fire'); jar(149.5, 10); jar(150.5, 10);
      arena(152, 174, [[['husk', 166], ['husk', 170]], [['husk', 154], ['slinger', 171], ['wisp', 163]]], { tip: k => `Switch element with ${k.sw} right after a hit lands. That is Flow, and it refunds Focus.` });
      prop('house', 153, 10, 96, 14); prop('wall', 161, 10, 56, 8); prop('house', 166, 10, 88, 17); block(161, 9, 4, 1);
      // Air, glide, ledges
      shrine(180, 10, 'air'); prop('banner', 177.8, 10, 'air'); prop('tree', 184, 10); tip(182, 198, k => `In air stance, hold ${k.jump} while falling to glide across.`);
      ground(198, 214, 10); ground(217, 276, 10); prop('pillar', 200, 10, 44); prop('arch', 203, 10); prop('wall', 209, 10, 64, 31); jar(200.8, 10);
      arena(201, 228, [[['husk', 211], ['shellback', 222]], [['husk', 204], ['husk', 219], ['slinger', 225]]], { tip: k => `The air gust (${k.sig}) throws enemies off ledges.` });
      prop('house', 218, 10, 96, 6); prop('lantern', 226, 10);
      // Rest, then the Warden
      shrine(234, 10, 'rest'); jar(231, 10); jar(237, 10); prop('tree', 240, 10); prop('wall', 229, 10, 48, 13);
      tip(232, 246, k => `Freeze, then strike with earth to shatter. Burn, then strike with air to spread the flames.`);
      prop('arch', 243, 10); prop('pillar', 249, 10, 70); prop('pillar', 254, 10, 46); prop('pillar', 262, 10, 58); prop('pillar', 267, 10, 74); prop('lantern', 252, 10, 1); prop('lantern', 264.5, 10, 1);
      arena(247, 269, [[['warden', 263]]], { boss: true }); prop('house', 270, 10, 84, 12);
    }),
  },
};
