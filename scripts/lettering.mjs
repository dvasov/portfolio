// Bake only the four words used by the gallery. No font parser ships to browsers.
import opentype from "opentype.js";
import { writeFileSync } from "node:fs";
const output = {};
for (const [theme, family, weight] of [["amber","stardos-stencil",700],["noir","playfair-display",900]]) {
  const font = opentype.loadSync(`node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff`);
  output[theme] = {};
  for (const word of ["WE","ARE"]) {
    output[theme][word] = font.getPath(word,0,0,1000).commands.map(command =>
      Object.fromEntries(Object.entries(command).map(([k,v])=>[k,typeof v==="number"?+v.toFixed(3):v])));
  }
}
writeFileSync("app/lettering.json",JSON.stringify(output)+"\n");

