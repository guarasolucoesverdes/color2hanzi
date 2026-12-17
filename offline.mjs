import {build} from 'esbuild';
import fs from 'node:fs';
const read = path => fs.readFileSync(path,'utf8');
fs.mkdirSync('local',{recursive:true});
const js=(await build({entryPoints:['src/app.ts'],bundle:true,write:false,format:'iife',
plugins:[{name:'local-pinyin',setup(b){
 b.onLoad({filter:/core\.ts$/},({path})=>({contents:read(path).replace('await import("pinyin-pro")','globalThis.pinyinPro'),loader:'ts'}))
}}]})).outputFiles[0].text;
if(!js.includes('globalThis.pinyinPro')||js.length>100000)throw Error('Check external pinyin-pro dependency');
const html=read('dist/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]+rel="stylesheet"[^>]*>/g,'')
.replace('</head>',()=>'<style>'+read('src/style.css')+'</style></head>')
.replace('</body>',()=>'<script src="./pinyin-pro.js"></script>\n<script>'+js.replaceAll('</script','<\\/script')+'</script></body>');
fs.writeFileSync('local/Color2Hanzi_v1_9_EN.html',html);
fs.copyFileSync('public/exercises-en.json','local/exercises-en.json');
fs.writeFileSync('local/pinyin-pro.js','/*! '+read('node_modules/pinyin-pro/LICENSE')+' */\n'+read('node_modules/pinyin-pro/dist/index.js'));
