const fs = require("fs");
const JSZip = require("jszip");

const SLOTS = [
  "dk1",
  "lt1",
  "dk2",
  "lt2",
  "accent1",
  "accent2",
  "accent3",
  "accent4",
  "accent5",
  "accent6",
  "hlink",
  "folHlink",
];

const DASHES = [
  "solid",
  "dot",
  "dash",
  "lgDash",
  "dashDot",
  "lgDashDot",
  "lgDashDotDot",
  "sysDash",
  "sysDot",
  "sysDashDot",
  "sysDashDotDot",
];

function themeXml(xml, theme) {
  if (!theme || !theme.name) {
    throw new Error("theme.name is required. Nothing was changed.");
  }
  const name = String(theme.name)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const colors = theme.colors || theme;
  for (const k of SLOTS) {
    if (!/^[0-9A-Fa-f]{6}$/.test(String(colors[k]))) {
      throw new Error(
        `theme.colors.${k} is ${JSON.stringify(colors[k])}; must be 6 hex digits with no "#".`
      );
    }
  }
  const scheme =
    `<a:clrScheme name="${name}">` +
    SLOTS.map(
      (k) => `<a:${k}><a:srgbClr val="${String(colors[k]).toUpperCase()}"/></a:${k}>`
    ).join("") +
    "</a:clrScheme>";
  const out = xml
    .replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, () => scheme)
    .replace(
      /(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g,
      (_, head) => `${head}${name}"`
    );
  if (!out.includes(scheme)) {
    throw new Error("ppt/theme/theme1.xml has no <a:clrScheme> to replace.");
  }
  return out;
}

async function applyTheme(deckPath, theme, outPath = deckPath) {
  const zip = await JSZip.loadAsync(fs.readFileSync(deckPath));
  const part = "ppt/theme/theme1.xml";
  if (!zip.file(part)) {
    throw new Error(`${deckPath} has no ${part}.`);
  }
  zip.file(part, themeXml(await zip.file(part).async("string"), theme));

  for (const name of Object.keys(zip.files)) {
    if (!name.endsWith(".xml")) continue;
    let xml = await zip.file(name).async("string");
    const bad = xml.match(/<a:srgbClr val="((?![0-9A-Fa-f]{6}")[^"]*)"/);
    if (bad) {
      throw new Error(
        `${name} has invalid <a:srgbClr val="${bad[1]}"> (expected 6 hex digits).`
      );
    }
    const dash = [...xml.matchAll(/<a:prstDash val="([^"]*)"/g)].find(
      (m) => !DASHES.includes(m[1].trim())
    );
    if (dash) {
      throw new Error(`${name} has invalid <a:prstDash val="${dash[1]}">.`);
    }
    if (xml.includes('<c:crossesAt val="autoZero"/>')) {
      xml = xml.replaceAll('<c:crossesAt val="autoZero"/>', '<c:crosses val="autoZero"/>');
      zip.file(name, xml);
    }
  }

  for (const name of Object.keys(zip.files)) {
    if (zip.files[name].dir) delete zip.files[name];
  }

  fs.writeFileSync(
    outPath,
    await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
  );
}

module.exports = { applyTheme };
