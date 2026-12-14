// Run with the pinned client checkout as cwd and the map directory as argv[2].
const path = require('node:path');
const fs = require('node:fs');
const { MapValidator } = require(path.resolve('libs/map-editor/src/GameMap/MapValidator.ts'));
const directory = path.resolve(process.argv[2]);
const fileExists = async (file) => fs.existsSync(path.join(directory, file));
new MapValidator('info', { fileExists })
  .validateStringMap(fs.readFileSync(path.join(directory, 'windward.tmj'), 'utf8'))
  .then((result) => {
    if (!result.ok) {
      console.error(result.error);
      process.exitCode = 1;
    } else {
      console.log('Universe MapValidator passed at info level');
    }
  });
