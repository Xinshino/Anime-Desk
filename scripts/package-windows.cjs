const fs=require('node:fs'), path=require('node:path');
if(process.platform!=='win32') throw Error('Windows is required');
const root=path.resolve(__dirname,'..');
const folder=process.argv[2]||'Anime-Desk-win';
if(!/^[A-Za-z0-9._-]+$/.test(folder)) throw Error('Output folder must be a simple name');
const out=path.join(root,'dist',folder);
if(fs.existsSync(out)) throw Error('Output already exists: '+out);
fs.mkdirSync(out,{recursive:true});
fs.cpSync(path.join(root,'node_modules','electron','dist'),out,{recursive:true});
fs.renameSync(path.join(out,'electron.exe'),path.join(out,'Anime Desk.exe'));
const app=path.join(out,'resources','app');
fs.mkdirSync(app,{recursive:true});
for(const rel of ['app','assets/bm-cover','assets/plus','assets/plus-chrome','THIRD_PARTY_NOTICES.md','package.json','LICENSE','README.md']){
 const dest=path.join(app,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.cpSync(path.join(root,rel),dest,{recursive:true});
}
for(const rel of ['yauzl','pend']){
 const source=path.join(root,'node_modules',rel), dest=path.join(app,'node_modules',rel);
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.cpSync(source,dest,{recursive:true});
}
console.log(out);
