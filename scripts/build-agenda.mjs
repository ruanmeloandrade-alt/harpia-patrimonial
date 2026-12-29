import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const dir='src/features/agenda/';
const cli=path.join(path.dirname(require.resolve('@tailwindcss/cli/package.json')),'dist/index.mjs');
const output=execFileSync(process.execPath,[cli,'--input',dir+'base.tw.css','--minify'],{encoding:'utf8'});
const theme = output.match(/@layer theme\{(:root,:host\{[^}]*\})\}/);
if(!theme || !theme[1].includes('--spacing:')) throw new Error('Missing calendar theme');
const css=output.replace(theme[0],'');
const palette=theme[1].replace(':root,:host','.hp-agenda');
const base=`.hp-agenda {font-family:Inter,system-ui,sans-serif;font-size:16px;line-height:1.5}
.hp-agenda :where(h1,h2,h3,p,button,label,input,textarea,select){font:inherit;letter-spacing:inherit;margin:0;padding:0;border:0 solid #dfdfd6;color:inherit;background:none}
.hp-agenda :where(div,section,article,header,form,span,a){border:0 solid #dfdfd6}
.hp-agenda .control{display:block;width:100%;min-width:0;border:1px solid #dadfd9;background:#fff;color:#152e25;border-radius:.6rem;padding:.6rem .75rem;font-size:.875rem}
.hp-agenda :is(input,textarea,select,button,a):focus-visible{outline:2px solid #a58138;outline-offset:2px}
.hp-agenda button{cursor:pointer}
.hp-agenda button:disabled{cursor:default;opacity:.5}
`;
fs.writeFileSync(dir+'agenda.css',palette+'\n'+base+'\n@scope (.hp-agenda) {\n'+css+'\n}\n');
