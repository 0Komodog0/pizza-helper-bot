// STORE: bewaart gegevens in data.json, zodat ze een herstart overleven.
const fs = require('node:fs');
const path = require('node:path');
const file = process.env.DATA_FILE ?? path.join(__dirname, '..', 'data.json');

const data = { robloxUrl: null, giveaways: {} };
if (fs.existsSync(file)) Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8')));

// Eerst naar een tijdelijk bestand, zodat data.json nooit half geschreven is.
function save() {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}
module.exports = { data, save };
