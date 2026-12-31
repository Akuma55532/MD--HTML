// Node.js 18+ 运行 node md-to-html.mjs [源文件夹]。仅转换可信的本地教程。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Marked} from './vendor/marked.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '../示例教程'));
const output = root + '-HTML';
const isInside = (dir, file) => {
  const rel = path.relative(dir, file);
  return !rel || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
};
if (isInside(root, here) || isInside(output, here) || root === here)
  throw Error('请选择单独的教程目录，不能包含工具本身。');
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory())
  throw Error('请拖入包含 Markdown 文件的文件夹。');
if (!fs.statSync(root).isDirectory() || root === path.parse(root).root)
  throw Error('请指定教程文件夹');
const assets = [], pages = [], missing = new Set();
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const local = url => !/^(?:[a-z][\w+.-]*:|\/|#)/i.test(url);
const htmlPath = url => url.replace(/\.md$/i, '.html');
function collect(dir) {
  for (const item of fs.readdirSync(dir,{withFileTypes:true})) {
    if (item.isSymbolicLink() || item.name.startsWith('.') || item.name==='node_modules') continue;
    const src = path.join(dir,item.name);
    if(item.isDirectory()) { collect(src); continue; }
    if(!item.isFile()) continue;
    const rel = path.relative(root,src).split(path.sep).join('/');
    if(!/\.md$/i.test(rel)) {
      const dst = path.join(output,rel);
      assets.push({src,dst});
      continue;
    }
    const md = fs.readFileSync(src,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
    const title = md.match(/^# +(.+)$/m)?.[1] || path.parse(src).name;
    pages.push({rel,md,title,href:htmlPath(rel)});
  }
}
collect(root);
if (!pages.length) throw Error('没有找到 Markdown 文件');
for (const {src,dst} of assets) {
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.copyFileSync(src,dst);
}
pages.sort((a,b)=>Number(b.rel==='index.md')-Number(a.rel==='index.md') || a.rel.localeCompare(b.rel,'zh-CN',{numeric:true}));

for (const page of pages) {
  const renderer = new Marked({gfm:true});
  const slugs = new Map();
  renderer.use({
    walkTokens(t) {
      if (t.type==='link' && local(t.href))
        t.href=t.href.replace(/^[^?#]+/,htmlPath);
    },
    renderer:{
      heading({tokens,depth,text}) {
        const slug=text.toLowerCase().replace(/[^\p{Letter}\p{Number}\s_-]/gu,'').trim().replace(/\s+/g,'-');
        const n=slugs.get(slug)||0;
        slugs.set(slug,n+1);
        return '<h'+depth+' id="'+slug+(n?'-'+n:'')+'">'+this.parser.parseInline(tokens)+'</h'+depth+'>\n';
      },
      image(token) {
        if (!local(token.href)) return false;
        const file=decodeURIComponent(token.href.split(/[?#]/)[0]);
        const disk=path.resolve(root,path.dirname(page.rel),file);
        if (fs.existsSync(disk)) return false;
        missing.add(path.relative(root,disk));
        return '<span class="missing">图片待补充 · '+escape(token.text || path.basename(file))+'</span>';
      }
    }
  });
  const body=renderer.parse(page.md);
  const nav=pages.map(p=>{
    const href=path.posix.relative(path.posix.dirname(page.href),p.href).split('/').map(encodeURIComponent).join('/');
    const label=p.rel==='index.md'?'教程首页':path.parse(p.rel).name.replace(/^(\d+)-/,'$1  ');
    return '<a href="'+href+'"'+(p===page?' aria-current="page"':'')+'>'+escape(label)+'</a>';
  }).join('\n');
  const css=fs.readFileSync(path.join(here,'style.css'),'utf8');
  const doc='<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(page.title)+'</title><style>'+css+'</style></head>\n<body><nav aria-label="教程目录"><strong>'+escape(path.basename(root))+'</strong>'+nav+'</nav><main>'+body+'</main></body></html>\n';
  const dst=path.join(output,page.href);
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.writeFileSync(dst,doc);
}
console.log('已生成 '+pages.length+' 页，入口 '+path.join(output,pages[0].href));
if(missing.size) console.warn('缺少 '+missing.size+' 张图片，已显示占位文字。');


