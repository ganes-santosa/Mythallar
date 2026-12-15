/**
 * Background tool proficiencies from 5etools: fixed tools (`{ "thieves' tools": true }`)
 * and tools the player chooses (`{ anyGamingSet: 1 }`, `{ choose: { from, count } }`).
 * A choice becomes one labelled entry for the player to rename on the sheet.
 */
const ANY_TOOLS = {
  anyGamingSet: ['Gaming Set', 'Gaming Sets'],
  anyMusicalInstrument: ['Musical Instrument', 'Musical Instruments'],
  anyArtisansTool: ["Artisan's Tools", "Artisan's Tools"],
};
const COUNT_WORDS = { 2: 'Two', 3: 'Three', 4: 'Four' };
const titleCase = (text) => String(text).replace(/(^|\s)([a-z])/g, (m, space, c) => space + c.toUpperCase());
const optionName = (key) => (ANY_TOOLS[key] ? ANY_TOOLS[key][0] : titleCase(key));

export function parseToolProfs(toolProficiencies) {
  if (!Array.isArray(toolProficiencies) || toolProficiencies.length === 0) return [];
  const tools = [];
  for (const tp of toolProficiencies) {
    for (const [key, value] of Object.entries(tp || {})) {
      if (key === 'choose' && Array.isArray(value?.from)) {
        const names = value.from.map(optionName);
        const count = Number(value.count) || 1;
        const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0];
        tools.push(`${count > 1 ? `${COUNT_WORDS[count] || count} of ` : ''}${list} (Your Choice)`);
      } else if (ANY_TOOLS[key]) {
        const count = Number(value) || 1;
        const [one, many] = ANY_TOOLS[key];
        tools.push(count > 1 ? `${COUNT_WORDS[count] || count} ${many} (Your Choice)` : `${one} (Your Choice)`);
      } else if (value === true) {
        tools.push(key);
      }
    }
  }
  return tools;
}
