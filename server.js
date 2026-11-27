require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const { Pool } = require('pg');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined });
const PORT = process.env.PORT || 3000;
const ROOM = (process.env.ROOM_CODE || 'BINGO').toUpperCase();
let state;
let queue = Promise.resolve();

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/state', (_req, res) => res.json(publicState()));

function blankState() {
  return { room: ROOM, phase: 'waiting', round: 0, balls: [], players: [], awards: [], lastDraw: null, prizeWinners: {}, updatedAt: Date.now() };
}
function publicState(viewerId = null, isHost = false) {
  if (!state) return blankState();
  return { ...state, players: state.players.map(p => ({ id: isHost || p.id === viewerId ? p.id : null, name: p.name, card: isHost || p.id === viewerId ? p.card : null, marks: isHost || p.id === viewerId ? p.marks : [], lastMarkAt: isHost || p.id === viewerId ? p.lastMarkAt : null, joinedAt: p.joinedAt })) };
}
async function save() {
  state.updatedAt = Date.now();
  await pool.query('UPDATE bingo_state SET data = $1 WHERE id = 1', [JSON.stringify(state)]);
  for (const socket of io.sockets.sockets.values()) socket.emit('state', publicState(socket.data.playerId, socket.data.isHost));
}
function serialized(fn) {
  const task = queue.then(fn);
  queue = task.catch(() => {});
  return task;
}
function fail(res, status, message) { return res.status(status).json({ error: message }); }
function host(req, res, next) {
  if (!process.env.HOST_PIN) return fail(res, 503, 'Configure HOST_PIN nas variáveis do Railway.');
  if (req.get('x-host-pin') !== process.env.HOST_PIN) return fail(res, 401, 'PIN do host incorreto.');
  next();
}
function cardKey(card) { return card.flat().join(','); }
function createCard() {
  const cols = [[1,15],[16,30],[31,45],[46,60],[61,75]].map(([min,max]) => {
    const nums = Array.from({length:max-min+1}, (_,i) => min+i);
    for (let i=nums.length-1; i>0; i--) { const j=Math.floor(Math.random()*(i+1)); [nums[i],nums[j]]=[nums[j],nums[i]]; }
    return nums.slice(0,5);
  });
  const card = Array.from({length:5}, (_,r) => cols.map(col => col[r]));
  card[2][2] = 'FREE';
  return card;
}
function newUniqueCards(players) {
  const used = new Set();
  for (const p of players) {
    let card, key;
    do { card=createCard(); key=cardKey(card); } while (used.has(key));
    used.add(key); p.card=card; p.marks=[]; p.lastMarkAt=null;
  }
}
function nextMarkTime() { return Math.max(Date.now(), ...state.players.map(p => (p.lastMarkAt || 0) + 1)); }
function isMarked(p, r, c) { return (r===2 && c===2) || p.marks.includes(`${r},${c}`); }
function patternComplete(p, type) {
  if (type === 'vertical') return Array.from({length:5},(_,c)=>Array.from({length:5},(_,r)=>isMarked(p,r,c)).every(Boolean)).some(Boolean);
  if (type === 'horizontal') return Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>isMarked(p,r,c)).every(Boolean)).some(Boolean);
  if (type === 'corners') return [[0,0],[0,4],[4,0],[4,4]].every(([r,c])=>isMarked(p,r,c));
  if (type === 'full') return Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>isMarked(p,r,c)).every(Boolean)).every(Boolean);
  return false;
}
function roundAwards() {
  return [
    { key:'azarão', label:'Azarão' }, { key:'vertical', label:'Linha vertical' },
    { key:'horizontal', label:'Linha horizontal' }, { key:'corners', label:'Quatro cantos' },
    { key:'full', label:'Cartela cheia' }, { key:'sorteio', label:'Sorteio' }
  ];
}

app.post('/api/join', (req,res) => serialized(async () => {
  const name = String(req.body.name || '').trim().replace(/\s+/g,' ').slice(0,28);
  const code = String(req.body.code || '').trim().toUpperCase();
  if (!name) return fail(res,400,'Digite seu nome.');
  if (code !== ROOM) return fail(res,403,'Código da sala incorreto.');
  if (state.phase !== 'waiting') return fail(res,409,'As inscrições desta partida foram encerradas.');
  const existingId = String(req.body.playerId || '');
  const existing = state.players.find(p=>p.id===existingId);
  if (existing) return res.json({ id:existing.id, state:publicState(existing.id) });
  if(state.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return fail(res,409,'Esse nome já está em uso. Escolha outro nome.');
  const player={ id: require('crypto').randomUUID(), name, card:null, marks:[], joinedAt:Date.now(), lastMarkAt:null };
  state.players.push(player); await save(); res.json({id:player.id,state:publicState(player.id)});
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao entrar na sala.'});}));

app.post('/api/host/start', host, (_req,res) => serialized(async()=>{
  if(state.phase!=='waiting') return fail(res,409,'A partida já foi iniciada. Reinicie para começar outra.');
  if(state.players.length===0) return fail(res,400,'Aguarde pelo menos um jogador.');
  state.round=1; state.phase='playing'; state.balls=[]; state.lastDraw=null; state.prizeWinners={}; state.awards=[];
  newUniqueCards(state.players); await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Não foi possível iniciar a rodada.'});}));

app.post('/api/host/draw', host, (req,res) => serialized(async()=>{
  if(state.phase!=='playing') return fail(res,409,'Não há rodada em andamento.');
  const remaining=Array.from({length:75},(_,i)=>i+1).filter(n=>!state.balls.includes(n));
  if(!remaining.length) return fail(res,409,'Todas as bolas já foram sorteadas.');
  const n=remaining[Math.floor(Math.random()*remaining.length)]; state.balls.push(n); state.lastDraw=n;
  await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao sortear.'});}));

app.post('/api/host/ball', host, (req,res) => serialized(async()=>{
  const n=Number(req.body.number);
  if(state.phase!=='playing'||!Number.isInteger(n)||n<1||n>75||state.balls.includes(n)) return fail(res,400,'Bola inválida ou já sorteada.');
  state.balls.push(n); state.lastDraw=n; await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao registrar a bola.'});}));

app.post('/api/mark', (req,res) => serialized(async()=>{
  const p=state.players.find(x=>x.id===req.body.playerId); const r=Number(req.body.row), c=Number(req.body.col);
  if(!p) return fail(res,404,'Jogador não encontrado.');
  if(req.get('x-player-id')!==p.id) return fail(res,401,'Sessão do jogador inválida.');
  if(state.phase!=='playing'||!Number.isInteger(r)||!Number.isInteger(c)||r<0||r>4||c<0||c>4||(r===2&&c===2)) return fail(res,400,'Marcação inválida.');
  if(!state.balls.includes(p.card[r][c])) return fail(res,400,'Esse número ainda não foi sorteado.');
  const key=`${r},${c}`;
  if(!p.marks.includes(key)){ p.marks.push(key); p.lastMarkAt=nextMarkTime(); await save(); }
  res.json(publicState(p.id));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao marcar.'});}));

app.post('/api/host/award', host, (req,res) => serialized(async()=>{
  const {type}=req.body; let p=state.players.find(x=>x.id===req.body.playerId);
  if(type==='sorteio'&&state.players.length) p=state.players[Math.floor(Math.random()*state.players.length)];
  if(!roundAwards().some(a=>a.key===type)||!p||state.prizeWinners[type]) return fail(res,400,'Prêmio ou jogador inválido.');
  if(type==='vertical'||type==='horizontal'||type==='corners'||type==='full') {
    if(!patternComplete(p,type)) return fail(res,400,'A cartela ainda não confirma esse padrão.');
  }
  if(type==='azarão') {
    const active=state.players.filter(x=>x.lastMarkAt);
    const latest=active.sort((a,b)=>b.lastMarkAt-a.lastMarkAt)[0];
    if(!latest||latest.id!==p.id) return fail(res,400,'Azarão é quem marcou por último entre as marcações válidas.');
  }
  if(type==='sorteio'&&state.players.length<1) return fail(res,400,'Não há jogadores para o sorteio.');
  state.prizeWinners[type]={id:p.id,name:p.name,at:Date.now()};
  state.awards.push({round:state.round,type,label:roundAwards().find(a=>a.key===type).label,playerId:p.id,name:p.name,at:Date.now()});
  await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao registrar prêmio.'});}));

app.post('/api/host/next', host, (req,res) => serialized(async()=>{
  if(state.phase!=='playing'||!state.prizeWinners.full) return fail(res,409,'A rodada só avança depois do prêmio de cartela cheia.');
  if(roundAwards().some(a=>!state.prizeWinners[a.key])) return fail(res,409,'Confirme os seis prêmios antes de avançar.');
  if(state.round>=4){state.phase='finished';await save();return res.json(publicState(null,true));}
  state.round++; state.balls=[]; state.lastDraw=null; state.prizeWinners={}; newUniqueCards(state.players); await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao avançar rodada.'});}));

app.post('/api/host/reset', host, (_req,res) => serialized(async()=>{
  state=blankState(); await save(); res.json(publicState(null,true));
}).catch(e=>{console.error(e);res.status(500).json({error:'Erro ao reiniciar.'});}));

app.get('*', (req,res) => {
  if(req.path.startsWith('/api/')) return res.status(404).json({error:'Rota não encontrada.'});
  res.sendFile(path.join(__dirname,'public','index.html'));
});

io.on('connection', socket => {
  socket.data.playerId=null;socket.data.isHost=false;socket.emit('state',publicState());
  socket.on('identify', data=>{
    const input=data||{};
    if(process.env.HOST_PIN && input.hostPin===process.env.HOST_PIN) socket.data.isHost=true;
    else socket.data.playerId=String(input.playerId||'');
    socket.emit('state',publicState(socket.data.playerId,socket.data.isHost));
  });
});

async function boot(){
  await pool.query('CREATE TABLE IF NOT EXISTS bingo_state (id integer PRIMARY KEY, data jsonb NOT NULL)');
  const result=await pool.query('SELECT data FROM bingo_state WHERE id=1');
  if(result.rows.length) state=result.rows[0].data;
  else {state=blankState();await pool.query('INSERT INTO bingo_state(id,data) VALUES(1,$1)',[JSON.stringify(state)]);}
  server.listen(PORT,'0.0.0.0',()=>console.log(`Bingo ouvindo na porta ${PORT}`));
}
boot().catch(e=>{console.error('Falha ao iniciar: verifique DATABASE_URL.',e);process.exit(1);});
