'use strict';
// Studio Nicolly Nascimento — servidor sem dependências (Node >= 22.13, SQLite embutido).
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const PORT=+process.env.PORT||3000,ROOT=__dirname,PUB=path.join(ROOT,'public'),DATA=path.join(ROOT,'data');
fs.mkdirSync(DATA,{recursive:true});
const db=new DatabaseSync(path.join(DATA,'studio.db'));
db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS sectors(id INTEGER PRIMARY KEY,name TEXT NOT NULL,subtitle TEXT DEFAULT '',note TEXT DEFAULT '',default_duration_min INTEGER,sort INTEGER DEFAULT 0,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS services(id INTEGER PRIMARY KEY,sector_id INTEGER NOT NULL REFERENCES sectors(id),name TEXT NOT NULL,description TEXT DEFAULT '',price_cents INTEGER NOT NULL,duration_min INTEGER,sort INTEGER DEFAULT 0,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS conflicts(a INTEGER NOT NULL,b INTEGER NOT NULL,PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,name TEXT NOT NULL,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,created_at TEXT NOT NULL,client_name TEXT NOT NULL,whatsapp TEXT NOT NULL,payment_name TEXT,notes TEXT DEFAULT '',date TEXT NOT NULL,start_min INTEGER NOT NULL,end_min INTEGER NOT NULL,total_cents INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'confirmed');
CREATE TABLE IF NOT EXISTS booking_items(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL REFERENCES bookings(id),service_id INTEGER,sector_name TEXT,name TEXT NOT NULL,price_cents INTEGER NOT NULL,duration_min INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS blocks(id INTEGER PRIMARY KEY,date TEXT NOT NULL,start_min INTEGER NOT NULL,end_min INTEGER NOT NULL,reason TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS b_date ON bookings(date,status);`);
const q=(s,...a)=>db.prepare(s).all(...a),q1=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
const getS=(k,d)=>{const r=q1('SELECT v FROM settings WHERE k=?',k);return r?JSON.parse(r.v):d};
const setS=(k,v)=>run('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,JSON.stringify(v));

/* ---------- carga inicial (somente na 1ª execução) ---------- */
if(!q1('SELECT 1 x FROM sectors')){
 const S=(n,sub,note,dur)=>run('INSERT INTO sectors(name,subtitle,note,default_duration_min,sort) VALUES(?,?,?,?,?)',n,sub,note,dur,q1('SELECT COUNT(*) c FROM sectors').c+1).lastInsertRowid;
 const V=(s,n,p,d,desc='',dur=null)=>run('INSERT INTO services(sector_id,name,description,price_cents,duration_min,sort) VALUES(?,?,?,?,?,?)',s,n,desc,p*100,dur,q1('SELECT COUNT(*) c FROM services').c+1).lastInsertRowid;
 const s1=S('Alongamentos','','Passando do prazo de 30 dias da manutenção, será cobrado R$ 25,00 à parte para reestruturar o alongamento. Prazo máximo para manutenção dos alongamentos: até 30 dias.',240);
 V(s1,'Molde F1',160,0,'Alongamento moldado em gel, com formato e curvatura feitos sob medida para você.');
 V(s1,'Gel na tips',180,0,'Tips aplicadas e reforçadas com gel para um alongamento leve, firme e resistente.');
 V(s1,'Fibra de vidro',210,0);
 V(s1,'Banho de gel',125,0,'Uma camada de gel sobre a unha natural: cor firme, brilho e mais força.');
 V(s1,'Blindagem',110,0,'Reforço que protege a unha natural contra quebras.');
 const s2=S('Manicure e Pedicure','','',120);
 [['Manicure tradicional',40],['Pedicure tradicional',50],['Pé e mão',75],['Pedicure em gel',90],['Pedicure no Molde F1',120],['Reconstrução de unha (cada)',10]].forEach(x=>V(s2,x[0],x[1]));
 const s3=S('Decorações extras','','',60);
 [['Pedraria',5],['Película',5],['Pingente',10]].forEach(x=>V(s3,x[0],x[1]));
 const s4=S('Manutenção','','Manutenção em até 30 dias.',240);
 const mc=V(s4,'Manutenção completa',150,0,'Manutenção em até 30 dias.\nEsmaltação em gel (qualquer arte feita com esmaltação em gel, desde que não seja tão elaborada).\nÀ escolha da cliente: 1 par de encapsulada ou 1 par de decoração.\n1 unha quebrada (cortesia).');
 const ms=V(s4,'Manutenção simples',140,0,'Manutenção em até 30 dias.\nEsmaltação em gel simples.\nCores lisas, sem francesinha e sem artes.\n1 unha quebrada (cortesia).');
 run('INSERT INTO conflicts VALUES(?,?),(?,?)',mc,ms,ms,mc);
 const s5=S('Serviços adicionais de manutenção','','',null);
 [['Reposição de unhas quebradas na manutenção (gel, fibra ou molde F1)',10],['Reposição de unhas quebradas fora da manutenção (gel, fibra ou molde F1)',20],['Remoção de alongamento',40],['Troca da cor do gel de nude para branco, branco para nude ou gel de brilho (necessário remover e reaplicar)',20],['Pó cromo (nos 10 dedos)',10]].forEach(x=>V(s5,x[0],x[1]));
 const s6=S('Arte fixa','Decoração adicional','',null);
 [['Baby Boomer (10 dedos — mão toda)',25],['Encapsulada',10],['Efeito em alto relevo',10]].forEach(x=>V(s6,x[0],x[1]));
}
if(getS('hours',null)===null){setS('hours',{0:null,1:[540,1080],2:[540,1080],3:[540,1080],4:[540,1080],5:[540,1080],6:[540,1080]});setS('step',30);setS('notice_h',2);setS('max_days',60);}
const ADMIN_EMAIL=(process.env.ADMIN_EMAIL||'studionicollynst@hotmail.com').toLowerCase(),ADMIN_PASS=process.env.ADMIN_PASSWORD||'studiocolly0111*';
const cur=getS('admin',null);
if(!cur||cur.email!==ADMIN_EMAIL||process.env.ADMIN_PASSWORD){ // 1ª execução, migração de versões antigas ou senha definida por variável de ambiente
 const salt=crypto.randomBytes(16).toString('hex');setS('admin',{email:ADMIN_EMAIL,salt,hash:crypto.scryptSync(ADMIN_PASS,salt,32).toString('hex')});
}
if(!q1("SELECT v FROM settings WHERE k='secret'"))setS('secret',crypto.randomBytes(32).toString('hex'));
if(!getS('pay_seeded',false)){if(!q1('SELECT 1 x FROM payments'))['Pix','Cartão de crédito','Cartão de débito','Dinheiro'].forEach(n=>run('INSERT INTO payments(name) VALUES(?)',n));setS('pay_seeded',true)}
run("UPDATE sectors SET note='' WHERE note LIKE 'Tempo de duração ainda não definido%'");

/* ---------- utilidades ---------- */
const nowSP=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return{date:`${p.year}-${p.month}-${p.day}`,min:+p.hour*60+ +p.minute}};
const okDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(new Date(d+'T12:00:00Z'));
const dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
const addDays=(d,n)=>new Date(new Date(d+'T12:00:00Z').getTime()+n*864e5).toISOString().slice(0,10);
const effDur=s=>s.duration_min??s.sec_dur??null;
const svcRows=()=>q(`SELECT v.*,s.name sec_name,s.default_duration_min sec_dur FROM services v JOIN sectors s ON s.id=v.sector_id WHERE v.active=1 AND s.active=1`);
function resolve(ids){ // valida combinação e devolve itens com preço/duração atuais
 if(!Array.isArray(ids)||!ids.length||ids.length>20)throw new E('Selecione ao menos um serviço.');
 ids=[...new Set(ids.map(Number))];const all=svcRows(),items=ids.map(i=>all.find(v=>v.id===i));
 if(items.some(x=>!x))throw new E('Um dos serviços não está mais disponível.');
  const bad=q('SELECT a,b FROM conflicts').find(c=>ids.includes(c.a)&&ids.includes(c.b));
 if(bad)throw new E('Alguns dos serviços escolhidos não podem ser combinados.');
 const out=items.map(it=>({service_id:it.id,sector_name:it.sec_name,name:it.name,price_cents:it.price_cents,duration_min:effDur(it)||0}));
 if(!out.some(x=>x.duration_min>0))throw new E('Escolha ao menos um serviço principal (alongamento, manicure, pedicure ou manutenção).');
 return out;
}
class E extends Error{constructor(m,c=400){super(m);this.code=c}}
function slotsFor(date,total){
 if(!okDate(date))throw new E('Data inválida.');
 const n=nowSP(),h=getS('hours',{})[dow(date)],step=getS('step',30),maxd=getS('max_days',60);
 if(!h||date<n.date||date>addDays(n.date,maxd))return[];
 const busy=q("SELECT start_min s,end_min e FROM bookings WHERE date=? AND status='confirmed' UNION ALL SELECT start_min,end_min FROM blocks WHERE date=?",date,date);
 const out=[],min0=date===n.date?n.min+getS('notice_h',2)*60:0;
 for(let s=h[0];s+total<=h[1];s+=step){if(s<min0)continue;if(busy.some(b=>s<b.e&&s+total>b.s))continue;out.push(s)}
 return out;
}
const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const clean=(s,n)=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);

/* ---------- sessão admin e limite de requisições ---------- */
const sign=v=>crypto.createHmac('sha256',getS('secret','')).update(v).digest('hex');
const mkTok=()=>{const e=Date.now()+12*36e5;return e+'.'+sign(String(e))};
const okTok=t=>{if(!t)return false;const[e,s]=t.split('.');return +e>Date.now()&&s&&s.length===64&&crypto.timingSafeEqual(Buffer.from(s),Buffer.from(sign(e)))};
const cookie=(req,n)=>((req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(n+'='))||'').slice(n.length+1);
const hits=new Map();const limit=(k,max,ms)=>{const t=Date.now(),a=(hits.get(k)||[]).filter(x=>t-x<ms);a.push(t);hits.set(k,a);if(a.length>max)throw new E('Muitas tentativas. Aguarde alguns minutos.',429)};
setInterval(()=>{const t=Date.now();for(const[k,a]of hits)if(!a.some(x=>t-x<6e5))hits.delete(k)},6e4).unref();

/* ---------- API ---------- */
const catalog=()=>({sectors:q('SELECT id,name,subtitle,note,default_duration_min FROM sectors WHERE active=1 ORDER BY sort,id').map(s=>({...s,services:svcRows().filter(v=>v.sector_id===s.id).sort((a,b)=>a.sort-b.sort).map(v=>({id:v.id,name:v.name,description:v.description,price_cents:v.price_cents,duration_min:effDur(v),bookable:true}))})),conflicts:q('SELECT a,b FROM conflicts'),payments:q('SELECT id,name FROM payments WHERE active=1 ORDER BY id'),max_days:getS('max_days',60),today:nowSP().date,hours:getS('hours',{})});
function adminData(){return{sectors:q('SELECT * FROM sectors ORDER BY sort,id'),services:q('SELECT * FROM services ORDER BY sector_id,sort,id'),conflicts:q('SELECT a,b FROM conflicts'),payments:q('SELECT * FROM payments ORDER BY id'),hours:getS('hours',{}),step:getS('step',30),notice_h:getS('notice_h',2),max_days:getS('max_days',60),blocks:q('SELECT * FROM blocks WHERE date>=? ORDER BY date,start_min',addDays(nowSP().date,-1)),bookings:q('SELECT * FROM bookings WHERE date>=? ORDER BY date,start_min',addDays(nowSP().date,-1)).map(b=>({...b,items:q('SELECT name,price_cents,duration_min FROM booking_items WHERE booking_id=?',b.id)}))}}
const int=(v,min,max)=>{v=Math.round(Number(v));if(!Number.isFinite(v)||v<min||v>max)throw new E('Valor numérico inválido.');return v};
const durOrNull=v=>(v===''||v==null)?null:int(v,5,720);
const b01=v=>v?1:0;
async function api(req,res,url,body){
 const p=url.pathname,m=req.method,ip=req.socket.remoteAddress;
 if(m==='GET'&&p==='/api/catalog')return catalog();
 if(m==='GET'&&p==='/api/slots'){const items=resolve((url.searchParams.get('ids')||'').split(',').filter(Boolean));const t=items.reduce((a,x)=>a+x.duration_min,0);return{total_min:t,slots:slotsFor(url.searchParams.get('date'),t).map(s=>({start:hhmm(s),end:hhmm(s+t)}))}}
 if(m==='POST'&&p==='/api/bookings'){
  limit('bk'+ip,8,6e5);
  const name=clean(body.name,100),wa=String(body.whatsapp||'').replace(/\D/g,'');
  if(name.length<3||!/\s/.test(name))throw new E('Informe seu nome completo.');
  if(wa.length<10||wa.length>13)throw new E('Informe um WhatsApp válido com DDD.');
  const pays=q('SELECT * FROM payments WHERE active=1');let payName=null;
  if(pays.length){const pay=pays.find(x=>x.id===Number(body.payment_id));if(!pay)throw new E('Escolha como você vai pagar.');payName=pay.name}
  else{payName=clean(body.payment_text,60);if(!payName)throw new E('Informe como você vai pagar.')}
  const items=resolve(body.service_ids),total=items.reduce((a,x)=>a+x.duration_min,0),cents=items.reduce((a,x)=>a+x.price_cents,0);
  const start=int(String(body.start||'').split(':').reduce((h,m)=>h*60+ +m,0),0,1439);
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!slotsFor(body.date,total).includes(start))throw new E('Esse horário acabou de ser ocupado. Escolha outro.',409);
   const id=run("INSERT INTO bookings(created_at,client_name,whatsapp,payment_name,notes,date,start_min,end_min,total_cents) VALUES(?,?,?,?,?,?,?,?,?)",new Date().toISOString(),name,wa,payName,clean(body.notes,500),body.date,start,start+total,cents).lastInsertRowid;
   for(const it of items)run('INSERT INTO booking_items(booking_id,service_id,sector_name,name,price_cents,duration_min) VALUES(?,?,?,?,?,?)',id,it.service_id,it.sector_name,it.name,it.price_cents,it.duration_min);
   db.exec('COMMIT');return{id,date:body.date,start:hhmm(start),end:hhmm(start+total),total_cents:cents,items};
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 if(p==='/api/admin/login'&&m==='POST'){limit('lg'+ip,10,6e5);const a=getS('admin',{});const h=crypto.scryptSync(String(body.password||''),a.salt,32);const mailOk=String(body.email||'').trim().toLowerCase()===a.email;if(!crypto.timingSafeEqual(h,Buffer.from(a.hash,'hex'))||!mailOk)throw new E('E-mail ou senha incorretos.',401);res.setHeader('Set-Cookie',`adm=${mkTok()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`+(req.headers['x-forwarded-proto']==='https'?'; Secure':''));return{ok:1}}
 if(p.startsWith('/api/admin/')){
  if(!okTok(cookie(req,'adm')))throw new E('Sessão expirada.',401);
  if(m==='POST'&&p==='/api/admin/logout'){res.setHeader('Set-Cookie','adm=; HttpOnly; Path=/; Max-Age=0');return{ok:1}}
  if(m==='GET'&&p==='/api/admin/data')return adminData();
  if(m!=='POST')throw new E('Não encontrado.',404);
  const e=p.slice(11);
  if(e==='sector'){const v=[clean(body.name,80),clean(body.subtitle,80),clean(body.note,600),durOrNull(body.default_duration_min),int(body.sort??0,0,999),b01(body.active)];if(!v[0])throw new E('Informe o nome do setor.');
   if(body.id)run('UPDATE sectors SET name=?,subtitle=?,note=?,default_duration_min=?,sort=?,active=? WHERE id=?',...v,int(body.id,1,1e9));else run('INSERT INTO sectors(name,subtitle,note,default_duration_min,sort,active) VALUES(?,?,?,?,?,?)',...v)}
  else if(e==='service'){const v=[int(body.sector_id,1,1e9),clean(body.name,160),clean(body.description,1200),int(Math.round(Number(String(body.price).replace(',','.'))*100),0,10000000),durOrNull(body.duration_min),int(body.sort??0,0,999),b01(body.active)];if(!v[1])throw new E('Informe o nome do serviço.');
   let id=body.id?int(body.id,1,1e9):null;if(id)run('UPDATE services SET sector_id=?,name=?,description=?,price_cents=?,duration_min=?,sort=?,active=? WHERE id=?',...v,id);else id=run('INSERT INTO services(sector_id,name,description,price_cents,duration_min,sort,active) VALUES(?,?,?,?,?,?,?)',...v).lastInsertRowid;
   if(Array.isArray(body.conflicts)){run('DELETE FROM conflicts WHERE a=? OR b=?',id,id);for(const o of body.conflicts.map(Number).filter(o=>o&&o!==id)){run('INSERT OR IGNORE INTO conflicts VALUES(?,?)',id,o);run('INSERT OR IGNORE INTO conflicts VALUES(?,?)',o,id)}}}
  else if(e==='payment'){const n=clean(body.name,60);if(!n)throw new E('Informe o nome.');if(body.id)run('UPDATE payments SET name=?,active=? WHERE id=?',n,b01(body.active),int(body.id,1,1e9));else run('INSERT INTO payments(name) VALUES(?)',n)}
  else if(e==='hours'){const h={};for(let d=0;d<7;d++){const x=body.hours?.[d];h[d]=x&&x[0]!=null&&x[1]!=null?[int(x[0],0,1439),int(x[1],1,1440)]:null;if(h[d]&&h[d][0]>=h[d][1])throw new E('Horário de fechamento deve ser depois da abertura.')}setS('hours',h);setS('step',int(body.step,10,240));setS('notice_h',int(body.notice_h,0,168));setS('max_days',int(body.max_days,1,365))}
  else if(e==='block'){if(!okDate(body.date))throw new E('Escolha a data.');const a=body.full?0:int(body.start,0,1439),z=body.full?1440:int(body.end,1,1440);if(a>=z)throw new E('O fim do bloqueio deve ser depois do início.');run('INSERT INTO blocks(date,start_min,end_min,reason) VALUES(?,?,?,?)',body.date,a,z,clean(body.reason,120))}
  else if(e==='unblock'){run('DELETE FROM blocks WHERE id=?',int(body.id,1,1e9))}
  else if(e==='cancel'){run("UPDATE bookings SET status='cancelled' WHERE id=?",int(body.id,1,1e9))}
  else throw new E('Não encontrado.',404);
  return adminData();
 }
 throw new E('Não encontrado.',404);
}

/* ---------- servidor HTTP ---------- */
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.txt':'text/plain'};
const SEC={'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; frame-src https://maps.google.com https://www.google.com; connect-src 'self'; base-uri 'self'; form-action 'self'"};
http.createServer((req,res)=>{
 for(const k in SEC)res.setHeader(k,SEC[k]);
 const url=new URL(req.url,'http://x');
 if(url.pathname.startsWith('/api/')){
  res.setHeader('Cache-Control','no-store');
  let raw='';req.on('data',c=>{raw+=c;if(raw.length>2e4)req.destroy()});
  req.on('end',async()=>{try{
   let body={};if(req.method==='POST'){if(!/application\/json/.test(req.headers['content-type']||''))throw new E('Requisição inválida.');try{body=JSON.parse(raw||'{}')}catch{throw new E('JSON inválido.')}}
   const out=await api(req,res,url,body);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(out));
  }catch(e){if(!(e instanceof E))console.error(e);res.writeHead(e instanceof E?e.code:500,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:e instanceof E?e.message:'Erro interno.'}))}});
  return;
 }
 let f=decodeURIComponent(url.pathname);if(f==='/')f='/index.html';if(f==='/admin')f='/admin.html';
 const fp=path.normalize(path.join(PUB,f));
 if(!fp.startsWith(PUB+path.sep)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Página não encontrada')}
 const ext=path.extname(fp).toLowerCase();res.writeHead(200,{'Content-Type':MIME[ext]||'application/octet-stream','Cache-Control':ext==='.html'?'no-cache':'public, max-age=86400'});fs.createReadStream(fp).pipe(res);
}).listen(PORT,()=>console.log('Studio Nicolly Nascimento: http://localhost:'+PORT+'  |  painel: /admin'));
