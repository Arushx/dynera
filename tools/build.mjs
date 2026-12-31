import {build} from "esbuild";import fs from "node:fs";
for(const f of fs.readdirSync("public/js"))if(/^three-.*\.js$/.test(f))fs.rmSync("public/js/"+f);
await build({entryPoints:["src/gallery.js"],bundle:true,format:"esm",minify:true,outfile:"public/js/gallery.js",target:"es2022",legalComments:"none"});
await build({entryPoints:["src/voice.js"],bundle:true,format:"esm",minify:true,outfile:"public/js/voice.js",target:"es2022",platform:"browser",define:{global:"globalThis"},banner:{js:"/* meSpeak 2.0.2 (eSpeak), GNU GPL. Source: https://www.npmjs.com/package/mespeak */"}});
await build({entryPoints:["src/dice3d.js"],bundle:true,format:"esm",minify:true,outfile:"public/js/dice3d.js",target:"es2022",legalComments:"none",banner:{js:"/* three.js and cannon-es, MIT licence */"}});
await build({entryPoints:["src/case3d.js"],bundle:true,format:"esm",minify:true,outfile:"public/js/case3d.js",target:"es2022",legalComments:"none",banner:{js:"/* three.js, MIT licence */"}});
