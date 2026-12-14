// From a prepared Universe checkout: node --import tsx /path/to/src/wam-check.cjs /path/to/windward.wam
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const game = (file) => require(path.resolve(file));
const { WAMFileFormat } = game('libs/map-editor/src/types.ts');
const { wamFileMigration } = game('libs/map-editor/src/Migrations/WamFileMigration.ts');
const { GameMapAreas } = game('libs/map-editor/src/GameMap/GameMapAreas.ts');
const { getSpeakerMegaphoneAreaName } = game('libs/map-editor/src/Utils.ts');
const { areaSpaceName } = game('libs/shared-utils/src/Space/areaSpaceName.ts');
const { attendeeCameraAreaSpaces, listenOnlyAreaSpaces, refusedAreaSpaces } = game(
  'back/src/Services/AreaSpaceRights.ts'
);
const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const wam = WAMFileFormat.parse(wamFileMigration.migrate(raw));
assert.deepEqual(wam, raw, 'schema or migration changed the overlay');
assert.equal(wam.mapUrl, './windward.tmj');
const areas = new GameMapAreas(wam);
const entries = (type) => wam.areas.flatMap((a) => a.properties.filter((p) => p.type === type).map((p) => [a, p]));
const ids = wam.areas.flatMap((a) => [a.id, ...a.properties.map((p) => p.id)]);
assert.equal(new Set(ids).size, ids.length);
const stages = entries('speakerMegaphone');
const audiences = entries('listenerMegaphone');
const rooms = entries('livekitRoomProperty');
assert.equal(stages.length, 1);
assert.equal(audiences.length, 1);
assert.equal(rooms.length, 3);
const [[stage, speaker]] = stages;
const [[audience, listener]] = audiences;
assert.equal(getSpeakerMegaphoneAreaName(areas.getAreas(), listener.speakerZoneName), speaker.name);
assert.equal(areas.isUserHasAreaAccess(stage.id, []), false);
assert.equal(areas.isUserHasAreaAccess(audience.id, []), true);
assert.equal(listener.allowTalking, false);
assert.ok(listener.raiseHandEnabled && speaker.chatEnabled && listener.chatEnabled);
const url = 'http://localhost:18180/~/windward/v1/windward.wam';
const guest = { uuid: 'guest', tags: [], canEdit: false };
assert.deepEqual(attendeeCameraAreaSpaces(wam, url), []);
assert.deepEqual(refusedAreaSpaces(wam, url, guest), []);
assert.deepEqual(listenOnlyAreaSpaces(wam, url, guest), [areaSpaceName(speaker.name, url)]);
for (const tag of ['admin', 'editor']) {
  assert.ok(areas.isUserHasAreaAccess(stage.id, [tag]));
  assert.deepEqual(listenOnlyAreaSpaces(wam, url, { ...guest, tags: [tag] }), []);
}
assert.equal(new Set(rooms.map(([, p]) => areaSpaceName(p.roomName, url))).size, 3);
for (const [a, p] of rooms) {
  assert.ok(areas.isUserHasAreaAccess(a.id, []));
  const cfg = p.livekitRoomConfig;
  assert.ok(cfg.startWithAudioMuted && cfg.startWithVideoMuted && !cfg.disableChat && cfg.raiseHandEnabled);
  assert.ok(a.properties.some((prop) => prop.type === 'lockableAreaPropertyData'));
}
for (const a of wam.areas) {
  assert.ok(areas.isPlayerInsideArea(a.id, { x: a.x + a.width / 2, y: a.y + a.height / 2 - 16 }));
}
console.log(
  `Validated ${wam.areas.length} areas. One linked Stage and Audience, guest and host rights, three distinct muted meetings.`
);
