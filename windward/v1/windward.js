// Windward. Visual cues are local. Access and meeting roles belong to the fresh-room WAM.
(async () => {
  await WA.onInit();
  const map = await WA.room.getTiledMap();
  const markers = map.layers.find((l) => l.name === 'floorLayer').objects;
  const seats = markers.filter((o) => o.type === 'seat');
  const doors = markers.filter((o) => o.type === 'door');
  const lens = markers.find((o) => o.type === 'discovery');
  const pair = seats.filter((o) => o.name.startsWith('studio-25-31-'));
  const subscriptions = [];
  const states = new Map();
  const distance = (p, o) => Math.hypot(p.x - o.x, p.y + 16 - o.y);
  let me = await WA.player.getPosition(),
    alive = true,
    tracking = false;
  let pending,
    aligning = false,
    lastSeat,
    found = false;
  function show(key, value) {
    if (!alive || states.get(key) === value) return;
    states.set(key, value);
    WA.room[value ? 'showLayer' : 'hideLayer'](key);
  }

  // No polling, room variables, messaging, auth calls or persistent player data.
  function signals() {
    if (!alive) return;
    const nearby = tracking ? [...WA.players.list()].map((p) => p.position) : [];
    const people = [me, ...nearby];
    const linked = pair.length === 2 && pair.every((o) => people.some((p) => distance(p, o) < 15));
    show('Linked', linked);
    // One presenter at a time. The occupied mark closest to its centre
    // wins. Use a fixed order to break ties and leave no stale status.
    let choice = '',
      closest = 22;
    for (const [name, x] of [
      ['Demo', 48],
      ['Questions', 51],
      ['Break', 55],
    ]) {
      const distanceToMark = Math.min(...people.map((p) => Math.hypot(p.x - (32 * x + 16), p.y + 16 - 400)));
      if (distanceToMark < closest) {
        choice = name;
        closest = distanceToMark;
      }
    }
    for (const name of ['Demo', 'Questions', 'Break']) show(name, choice === name);
  }
  function update(p) {
    me = p;
    for (const d of doors) {
      const dx = Math.max(0, Math.abs(p.x - d.x) - d.properties[0].value / 2);
      show(d.name, Math.hypot(dx, p.y + 16 - d.y) > 108);
    }
    if (!found && distance(p, lens) < 49) {
      found = true;
      show('Skywatch', true);
    }
    signals();
  }
  // Only after stopping over a cushion. The one-tile approach or the return
  // can be interrupted with a movement key or a new tap. Never lock controls.
  function face(p) {
    if (aligning) return;
    clearTimeout(pending);
    if (lastSeat && distance(p, lastSeat) > 25) lastSeat = null;
    if (p.moving) return;
    const seat = seats.find((o) => distance(p, o) < 15);
    if (!seat || seat === lastSeat) return;
    lastSeat = seat;
    const facing = seat.properties.find((o) => o.name === 'facing').value;
    const [dx, dy] = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[facing];
    if (p.direction === facing && distance(p, seat) < 4) return;
    pending = setTimeout(async () => {
      if (!alive || distance(me, seat) >= 15 || me.moving) return;
      aligning = true;
      try {
        if (me.direction !== facing) {
          const step = await WA.player.moveTo(seat.x + dx * 32, seat.y + dy * 32);
          if (step.cancelled || !alive) return;
        }
        await WA.player.moveTo(seat.x, seat.y);
      } catch (error) {
        console.warn('Chair approach interrupted', error);
      } finally {
        aligning = false;
      }
    }, 165);
  }

  update(me);
  subscriptions.push(
    WA.player.onPlayerMove((p) => {
      update(p);
      face(p);
    })
  );
  addEventListener(
    'pagehide',
    () => {
      alive = false;
      clearTimeout(pending);
      subscriptions.forEach((s) => s.unsubscribe());
    },
    { once: true }
  );
  try {
    await WA.players.configureTracking({ players: true, movement: true });
    if (!alive) return;
    tracking = true;
    for (const stream of [WA.players.onPlayerMoves, WA.players.onPlayerEnters, WA.players.onPlayerLeaves]) {
      subscriptions.push(stream.subscribe(signals));
    }
    signals();
  } catch (error) {
    console.warn('Peer cues need nearby movement events', error);
  }
})().catch((error) => console.error('Windward initialization failed', error));
