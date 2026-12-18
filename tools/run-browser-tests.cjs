/** In-process static test server: wait for the actual listening callback, then
 * spawn each test. No shell-specific background jobs or readiness races. */
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const root=path.resolve('dist');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2','.wav':'audio/wav'};
const server=http.createServer((req,res)=>{
 try{
  const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file).toLowerCase()]||'application/octet-stream');
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404).end();}
});
async function run(){
 if(!fs.existsSync(path.join(root,'index.html')))throw Error('Run npm run build:web first.');
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(4173,'127.0.0.1',resolve);});
 try{
  for(const file of ['responsive','gallery','theme','connectivity']){
   await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['tests/'+file+'.browser.cjs'],{stdio:'inherit'});
    child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(file+' exited with '+code)));
   });
  }
 }finally{server.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
