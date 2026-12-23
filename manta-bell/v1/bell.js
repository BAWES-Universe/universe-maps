// The Manta Bell. The hull is permanent. No WAM, locks or persistent state.
(async () => {
  await WA.onInit();
  const states = new Map();
  const subscriptions = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let gone = false;
  function layer(name, on) {
    if (gone || states.get(name) === on) return;
    states.set(name, on);
    WA.room[on ? 'showLayer' : 'hideLayer'](name);
  }
  function motion() { layer('plankton', !reduced.matches); }
  motion();
  reduced.addEventListener('change', motion);

  const map = await WA.room.getTiledMap();
  const marks = map.layers.find(l => l.name === 'floorLayer').objects;
  const seats = marks.filter(o => o.type === 'seat');
  const pads = marks.filter(o => o.type === 'pad');
  const shell = marks.find(o => o.type === 'discovery');
  const distance = (p, o) => Math.hypot(p.x - o.x, p.y + 16 - o.y);
  const note = WA.sound.loadSound('pearl.wav');
  const chord = WA.sound.loadSound('duet.wav');
  let lastSound = -Infinity;
  function ring(sound, rate = 1) {
    if (performance.now() - lastSound < 950 && sound !== chord) return;
    lastSound = performance.now();
    sound.play({volume: .29, loop: false, rate});
  }

  let me = await WA.player.getPosition();
  let revealed = false, found = false, paired = false, tracking = false;
  let pending, aligning = false, lastSeat, lastPad, pairTimer;
  // The two discs are separate. One Woka can never cover both. Compare only
  // nearby positions already sent to this client, even after a late join.
  function chorus() {
    if (gone) return;
    const here = pads.find(o => distance(me, o) < 22);
    if (!here && !lastPad && !paired) return;
    const others = tracking ? [...WA.players.list()] : [];
    const active = pads.map(o => here === o || others.some(p => distance(p.position, o) < 22));
    const both = Boolean(here && active.every(Boolean));
    pads.forEach((o, i) => layer(o.name, Boolean(here && active[i])));
    if (here && here !== lastPad && !both) ring(note, here === pads[0] ? 1 : 1.25);
    lastPad = here;
    if (!both) {
      clearTimeout(pairTimer);
      pairTimer = undefined;
      paired = false;
      layer('golden-tide', false);
    } else if (!paired && !pairTimer) {
      // Ignore a passer-by cutting across a pad.
      pairTimer = setTimeout(() => {
        pairTimer = undefined;
        if (gone) return;
        paired = true;
        layer('golden-tide', true);
        ring(chord);
      }, 400);
    }
  }
  function update(p) {
    me = p;
    // A hidden script frame may never get the change event, so check here too.
    motion();
    const foot = p.y + 16;
    if (foot < 648) revealed = true;
    layer('descent', !revealed);
    layer('bell-door', Math.abs(foot - 672) > 121);
    layer('salon-door', Math.hypot(p.x - 368, foot - 320) > 124);
    if (!found && distance(p, shell) < 51) {
      found = true;
      layer('nursery', true);
      ring(note, 1.5);
    }
    chorus();
  }
  // Only after stopping over a cushion. The one-tile approach or the return
  // can be interrupted with a movement key or a new tap. Never lock controls.
  function face(p) {
    if (aligning) return;
    clearTimeout(pending);
    if (lastSeat && distance(p, lastSeat) > 25) lastSeat = null;
    if (p.moving) return;
    const seat = seats.find(o => distance(p, o) < 15);
    if (!seat || seat === lastSeat) return;
    const facing = seat.properties.find(o => o.name === 'facing').value;
    const [dx, dy] = {up:[0,1], down:[0,-1], left:[1,0], right:[-1,0]}[facing];
    if (p.direction === facing && distance(p, seat) < 4) {
      lastSeat = seat;
      return;
    }
    pending = setTimeout(async () => {
      if (gone || distance(me, seat) >= 15 || me.moving) return;
      aligning = true;
      try {
        if (me.direction !== facing) {
          const step = await WA.player.moveTo(seat.x + dx*32, seat.y + dy*32);
          if (step.cancelled || gone) return;
        }
        const sit = await WA.player.moveTo(seat.x, seat.y);
        // An interrupted approach stays unset, so stopping here again retries.
        if (!sit.cancelled) lastSeat = seat;
      } catch (error) {
        console.warn('Chair approach interrupted', error);
      } finally {
        aligning = false;
      }
    }, 165);
  }

  update(me);
  subscriptions.push(WA.player.onPlayerMove(p => { update(p); face(p); }));
  addEventListener('pagehide', () => {
    gone = true;
    clearTimeout(pending);
    clearTimeout(pairTimer);
    reduced.removeEventListener('change', motion);
    subscriptions.forEach(s => s.unsubscribe());
  }, {once:true});
  try {
    await WA.players.configureTracking({players:true, movement:true});
    if (gone) return;
    tracking = true;
    for (const stream of [WA.players.onPlayerMoves, WA.players.onPlayerEnters, WA.players.onPlayerLeaves]) {
      subscriptions.push(stream.subscribe(chorus));
    }
    chorus();
  } catch (error) {
    console.warn('The duet needs nearby player positions', error);
  }
})().catch(error => console.error('Manta Bell initialization', error));
