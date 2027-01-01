// STORE: bewaart gegevens (giveaways, link, XP en tickets) in data.json, zodat ze een herstart overleven.
const fs = require('node:fs');
const path = require('node:path');
const file = process.env.DATA_FILE ?? path.join(__dirname, '..', 'data.json');

const data = { robloxUrl: null, giveaways: {}, xp: {}, tickets: {}, ticketCount: 0 };
if (fs.existsSync(file)) Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8')));

// Eerst naar een tijdelijk bestand, zodat data.json nooit half geschreven is.
function save() {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

// XP verandert vaak. Daarom wordt dat hooguit één keer per 20 seconden opgeslagen.
let timer = null;
function saveSoon() {
  timer ??= setTimeout(() => {
    timer = null;
    try { save(); } catch (e) { console.error('Opslaan mislukt:', e.message); }
  }, 20_000);
}
module.exports = { data, save, saveSoon };
