// Optional overlay for a fresh Windward room. A TMJ-only room uses proximity.
// IDs stay fixed across geometry changes and reordering. Meeting names distinguish
// separate conversations. Changing a meeting name deliberately creates a new ID.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// UUIDv5 with the standard URL namespace and the source folder as the prefix.
function uid(key) {
  const bytes = createHash('sha1')
    .update(Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex'))
    .update('https://github.com/BAWES-Universe/universe-maps/tree/master/public/windward/v1/' + key)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

function area({ name, kind, x, y, w, h }) {
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    ![x, y, w, h].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0
  ) {
    throw new Error('Windward needs a name and a positive pixel rectangle for each area');
  }
  name = name.trim();
  const key = kind === 'stage' || kind === 'audience' ? kind : kind + '/' + name;
  const id = uid(key);
  const properties = [];
  const add = (type, settings) => properties.push({ id: uid(key + '/' + type), type, ...settings });

  if (kind === 'stage') {
    // Entering a Stage begins streaming. Keep it out of general search and
    // restrict it to hosts. The Audience remains open to guests.
    add('speakerMegaphone', { name: 'Windward Stage', chatEnabled: true, seeAttendees: false });
    add('restrictedRightsPropertyData', { readTags: [], writeTags: ['admin', 'editor'] });
  } else if (kind === 'audience') {
    // The historical field name points to a WAM area ID, not its label.
    add('listenerMegaphone', {
      speakerZoneName: uid('stage'),
      chatEnabled: true,
      allowTalking: false,
      raiseHandEnabled: true,
    });
  } else if (kind === 'meet') {
    add('livekitRoomProperty', {
      roomName: 'windward-' + id,
      livekitRoomConfig: {
        startWithAudioMuted: true,
        startWithVideoMuted: true,
        disableChat: false,
        raiseHandEnabled: true,
      },
    });
    // Initially unlocked. Any signed-in occupant may lock it from inside.
    add('lockableAreaPropertyData', { allowedTags: [] });
  } else if (kind !== 'info') {
    throw new Error('Unknown area kind ' + kind);
  }

  if (kind !== 'stage') add('areaDescriptionProperties', { searchable: true, description: name });
  return { id, name, x, y, width: w, height: h, visible: true, properties };
}

export function writeWam(zones) {
  for (const [kind, expected] of Object.entries({ stage: 1, audience: 1, meet: 3 })) {
    if (zones.filter((zone) => zone.kind === kind).length !== expected) {
      throw new Error('Expected ' + expected + ' Windward areas of kind ' + kind);
    }
  }
  const areas = zones.map(area);
  if (new Set(areas.map((a) => a.id)).size !== areas.length) throw new Error('Duplicate Windward area ID');
  const media = zones.filter((z) => z.kind !== 'info');
  for (const [i, a] of media.entries()) {
    for (const b of media.slice(i + 1)) {
      // The Game client counts both endpoints of a rectangle as inside.
      if (a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h) {
        throw new Error('Overlapping media areas: ' + a.name + ' and ' + b.name);
      }
    }
  }
  const wam = {
    version: '2.0.0',
    mapUrl: './windward.tmj',
    entities: {},
    areas,
    entityCollections: [],
    metadata: { name: 'Windward', areasSearchable: areas.length - 1, entitiesSearchable: 0 },
  };
  writeFileSync('windward.wam', JSON.stringify(wam, null, 2) + '\n');
  return wam;
}
