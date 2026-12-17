const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const script=html.match(/<script>\n([\s\S]*?)<\/script>/)[1];
class El{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.value='';this.checked=true;
    this.style={setProperty:(k,v)=>{this.style[k]=v}};this._cls=new Set(['hidden']);this._text='';this._html='';
    const s=this._cls;this.classList={add:(...c)=>c.forEach(x=>s.add(x)),remove:(...c)=>c.forEach(x=>s.delete(x)),
      toggle:(c,f)=>{if(f===undefined)f=!s.has(c);f?s.add(c):s.delete(c);return f},contains:c=>s.has(c)};}
  set className(v){this._cls=new Set(String(v).split(/\s+/).filter(Boolean));const s=this._cls;
    this.classList={add:(...c)=>c.forEach(x=>s.add(x)),remove:(...c)=>c.forEach(x=>s.delete(x)),
      toggle:(c,f)=>{if(f===undefined)f=!s.has(c);f?s.add(c):s.delete(c);return f},contains:c=>s.has(c)};}
  get className(){return [...this._cls].join(' ')}
  set textContent(v){this._text=String(v)}get textContent(){return this._text}
  set innerHTML(v){this._html=String(v);this.children=[]}get innerHTML(){return this._html}
  get firstChild(){return this.children[0]}
  appendChild(c){c._parent=this;this.children.push(c);return c}
  append(...cs){cs.forEach(c=>this.children.push(c))}
  addEventListener(){}setAttribute(){}scrollIntoView(){}remove(){if(this._parent){const i=this._parent.children.indexOf(this);if(i>=0)this._parent.children.splice(i,1);}}select(){}
  querySelector(){return null}querySelectorAll(){return[]}
}
function makeCtx(opts){
  opts=opts||{};
  const els={};
  const document={getElementById:id=>els[id]||(els[id]=new El()),createElement:t=>new El(t),
    querySelectorAll:()=>[],querySelector:()=>null,addEventListener:()=>{},
    body:new El('body'),documentElement:new El('html'),hidden:false};
  const store={prisma_uno_v3_save:JSON.stringify({name:opts.name||'Eder',coins:500})};
  if(opts.token)store.prisma_uno_token=opts.token;
  let timerSeq=0;const intervals={};
  const sandbox={document,console,URLSearchParams,
    setTimeout:opts.real?setTimeout:(fn)=>{fn();return ++timerSeq;},
    clearTimeout:opts.real?clearTimeout:()=>{},
    setInterval:opts.real?setInterval:(fn,ms)=>{intervals[++timerSeq]=fn;return timerSeq;},
    clearInterval:opts.real?clearInterval:id=>delete intervals[id],
    localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},
    location:{search:'',origin:'https://exemplo.test',pathname:'/prisma-uno-v3-simulador.html'},
    navigator:{},scrollTo:()=>{}};
  sandbox.window=sandbox;sandbox.globalThis=sandbox;
  if(opts.peer)sandbox.Peer=opts.peer;
  vm.createContext(sandbox);
  const expose=`;globalThis.__api={buildDeck,newRound,applyPlay,applyDraw,applyPass,resolveChallenge,
    applyCallUno,applyCatchUno,isPlayable,botChooseCard,botSwapTarget,botChallengeDecision,botForgetsUno,
    cardPoints,hintFor,esc,afterStateChange,hostOnData,hostOnDisconnect,hostStartMatch,makeView,doPlay,humanDraw,humanPass,topCard,pickColor,
    createRoom,joinRoom,sendIntent,promoteToHost,startHostMigration,leaveRoomWithTransfer,makeSnapshot,backToLobby,
    get peer(){return peer},get view(){return view},get mySeat(){return mySeat},set mySeat(v){mySeat=v},
    get roomCode(){return roomCode},get hostSeat(){return hostSeat},set hostSeat(v){hostSeat=v},
    get lastSnapshot(){return lastSnapshot},set lastSnapshot(v){lastSnapshot=v},
    get migrating(){return migrating},
    get game(){return game},set game(v){game=v},
    get transport(){return transport},set transport(v){transport=v},
    get lobbyPlayers(){return lobbyPlayers},set lobbyPlayers(v){lobbyPlayers=v},
    get seatConns(){return seatConns},set seatConns(v){seatConns=v},
    get mode(){return mode},set mode(v){mode=v},
    get userData(){return userData},setRules:r=>{userData.rules=r},setDiff:d=>{userData.diff=d}};`;
  vm.runInContext(script+expose,sandbox);
  return{api:sandbox.__api,els,intervals};
}
const C=(color,value,id)=>({color,value,id:id||color+value+Math.random()});
const P=(name,hand,extra={})=>({name,avatarType:'emoji',avatarValue:'😎',isBot:true,team:null,hand,saidUno:false,score:0,...extra});
const RULES={official:{stack:false,rule70:false,drawUntil:false,jumpIn:false,challenge:true,timer:false},
  casa:{stack:true,rule70:true,drawUntil:true,jumpIn:true,challenge:true,timer:true},
  padrao:{stack:true,rule70:false,drawUntil:false,jumpIn:false,challenge:true,timer:false},
  semDesafio:{stack:true,rule70:true,drawUntil:false,jumpIn:true,challenge:false,timer:false}};
function assert(cond,msg){if(!cond)throw new Error('ASSERT: '+msg);}

/* ===== 1) partidas variadas no motor (bots x bots / humanos simulados) ===== */
function playEngineMatch(api,cfg){
  const players=[];
  for(let i=0;i<cfg.players;i++)players.push(P('P'+i,[],{team:cfg.duo?(i%2===0?'A':'B'):null}));
  const g=api.newRound(players,{...RULES[cfg.rules]},cfg.diff,
    {startPlayer:cfg.start||0,round:1,isDuo:cfg.duo,teamScores:{A:0,B:0}});
  let turns=0,challenges=0,jumps=0,catches=0,invariantBreak=0;
  while(!g.over&&turns<3000){
    turns++;
    const total=g.deck.length+g.discard.length+g.players.reduce((a,p)=>a+p.hand.length,0);
    if(total!==108||g.players.some(p=>p.hand.some(c=>!c)))invariantBreak++;
    if(g.phase==='challenge'){challenges++;
      const r=api.resolveChallenge(g,api.botChallengeDecision(g));
      assert(r.ok,'resolveChallenge');continue;}
    const idx=g.current,bot=g.players[idx];
    if(bot.hand.length===2&&!api.botForgetsUno(cfg.diff))api.applyCallUno(g,idx);
    const card=api.botChooseCard(g,idx);
    let r;
    if(!card){r=api.applyDraw(g,idx);assert(r.ok,'draw '+JSON.stringify(r));
      if(r.ok&&r.canPlayDrawn&&!g.over){
        if(Math.random()<0.92){const d=bot.hand.find(c=>c.id===r.drawnId);
          r=api.applyPlay(g,idx,d.id,d.color==='wild'?api.pickColor(bot.hand):null,
            g.rules.rule70&&d.value==='7'?api.botSwapTarget(g,idx):null);}
        else r=api.applyPass(g,idx);
        assert(r.ok,'play drawn/pass '+JSON.stringify(r));}}
    else{r=api.applyPlay(g,idx,card.id,card.color==='wild'?api.pickColor(bot.hand):null,
      g.rules.rule70&&card.value==='7'?api.botSwapTarget(g,idx):null);
      assert(r.ok,'play '+JSON.stringify(r)+' card='+JSON.stringify(card));}
    if(g.unoWindow&&Math.random()<0.6){
      const catcher=g.players.findIndex((p,i)=>i!==g.unoWindow.playerIdx);
      const cr=api.applyCatchUno(g,catcher);if(cr.ok)catches++;}
    /* jump-in ocasional de outro jogador */
    if(!g.over&&g.phase==='play'&&g.rules.jumpIn&&Math.random()<0.35){
      const top=api.topCard(g);
      for(let i=0;i<g.players.length;i++){
        if(i===g.current||i===g.lastPlayedBy)continue;
        const jc=g.players[i].hand.find(c=>c.color===top.color&&c.value===top.value&&c.color!=='wild');
        if(jc){const jr=api.applyPlay(g,i,jc.id,null,
          g.rules.rule70&&jc.value==='7'?api.botSwapTarget(g,i):null);
          if(jr.ok)jumps++;break;}}}
  }
  return{finished:g.over,turns,winner:g.winnerIdx,challenges,jumps,catches,invariantBreak,
    points:g.roundPoints};
}
const configs=[];
for(const diff of['easy','medium','hard'])
  for(const rules of['official','casa','padrao','semDesafio'])
    configs.push({label:`solo 1v3 ${diff}/${rules}`,players:4,diff,rules});
for(const diff of['easy','medium','hard'])
  configs.push({label:`dupla 2v2 ${diff}/casa`,players:4,diff,rules:'casa',duo:true});
for(const diff of['medium','hard'])
  configs.push({label:`local 2P ${diff}/padrao`,players:2,diff,rules:'padrao'});
configs.push({label:'local 4P medium/casa',players:4,diff:'medium',rules:'casa'});
configs.push({label:'3 jogadores hard/casa',players:3,diff:'hard',rules:'casa'});
configs.push({label:'2 jogadores hard/oficial',players:2,diff:'hard',rules:'official'});
for(let i=0;i<3;i++)configs.push({label:'solo 1v3 hard/casa inicio '+(i+1),players:4,diff:'hard',rules:'casa',start:i+1});
configs.push({label:'dupla 2v2 medium/official',players:4,diff:'medium',rules:'official',duo:true});
configs.push({label:'local 4P hard/semDesafio',players:4,diff:'hard',rules:'semDesafio'});
configs.push({label:'local 2P easy/casa',players:2,diff:'easy',rules:'casa'});
const engineResults=[];
for(const cfg of configs){
  const{api}=makeCtx();
  const r=playEngineMatch(api,cfg);
  engineResults.push({cfg:cfg.label,...r});
  assert(r.finished,'não terminou: '+cfg.label);
  assert(r.invariantBreak===0,'invariante quebrou: '+cfg.label);
}

/* ===== 2) regressões dos bugs da v2 ===== */
const reg={};
{const{api}=makeCtx(); /* desafio + empilhamento sem pendência sobrando */
  const g=api.newRound([P('A',[]),P('B',[],{isBot:false}),P('C',[]),P('D',[])],RULES.casa,'medium',{});
  g.players[0].hand=[C('wild','+4','w1'),C('red','3','r3')];
  g.players[1].hand=[C('blue','2','b2')];g.players[2].hand=[C('blue','4','b4')];g.players[3].hand=[C('blue','5','b5')];
  g.discard=[{...C('wild','+4','w0'),angle:0}];g.activeColor='red';g.current=0;g.direction=1;
  g.pendingDraw=4;g.pendingType='+4';g.deck=Array.from({length:30},(_,i)=>C('green','5','g'+i));
  let r=api.applyPlay(g,0,'w1','blue',null);assert(r.ok&&r.challenge,'abre desafio');
  assert(g.challenge.total===8,'total acumulado 8, veio '+g.challenge.total);
  r=api.resolveChallenge(g,false);assert(r.ok,'aceita');
  assert(g.pendingDraw===0,'pending zerado');assert(g.players[1].hand.length===9,'alvo comprou 8, mao='+g.players[1].hand.length+' deck='+g.deck.length+' total='+(g.challenge&&g.challenge.total));
  assert(g.current===2,'pula o alvo');
  reg.desafio_empilhamento='OK (total 8, sem sobra)';}
{const{api}=makeCtx(); /* jogar fora do turno (timer+modal da v2) é rejeitado */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.padrao,'medium',{});
  g.players[0].hand=[C('red','3','a3')];g.players[1].hand=[C('wild','wild','bw'),C('blue','2','b2')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  const r=api.applyPlay(g,1,'bw','blue',null);
  assert(!r.ok,'coringa fora do turno rejeitado');
  reg.fora_do_turno='OK (rejeitado: '+r.error+')';}
{const{api}=makeCtx(); /* Pegar! em si mesmo / em outro / saidUno reseta */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.padrao,'medium',{});
  g.players[0].hand=[C('red','3','a3'),C('red','4','a4')];g.players[1].hand=[C('blue','2','b2'),C('blue','6','b6')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  api.applyPlay(g,0,'a3',null,null);
  assert(g.unoWindow&&g.unoWindow.playerIdx===0,'janela abre');
  assert(!api.applyCatchUno(g,0).ok,'não pega a si mesmo');
  assert(api.applyCatchUno(g,1).ok,'outro pega');
  assert(g.players[0].hand.length===3,'+2 aplicado');
  reg.pegar_uno='OK';}
{const{api}=makeCtx(); /* só joga a carta comprada */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.padrao,'medium',{});
  g.players[0].hand=[C('red','3','a3'),C('blue','4','a4')];g.players[1].hand=[C('blue','2','b2')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  g.deck=[C('green','9','x9'),C('red','9','a9')];
  const r=api.applyDraw(g,0);assert(r.canPlayDrawn,'comprou jogável');
  assert(!api.applyPlay(g,0,'a3',null,null).ok,'outra carta rejeitada');
  assert(api.applyPlay(g,0,'a9',null,null).ok,'comprada joga');
  reg.carta_comprada='OK';}
{const{api}=makeCtx(); /* baralho vazio sem undefined */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.padrao,'medium',{});
  g.players[0].hand=[C('blue','3','a3')];g.players[1].hand=[C('blue','2','b2')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;g.deck=[];
  const r=api.applyDraw(g,0);assert(r.ok,'compra sem crash');
  assert(g.players.every(p=>p.hand.every(c=>c)),'sem undefined');
  reg.baralho_vazio='OK';}
{const{api}=makeCtx(); /* última carta +2 aplica penalidade e pontos */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.casa,'medium',{});
  g.players[0].hand=[C('red','+2','a2')];g.players[1].hand=[C('blue','2','b2')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  g.deck=Array.from({length:10},(_,i)=>C('green','7','g'+i));
  const r=api.applyPlay(g,0,'a2',null,null);
  assert(r.finished&&g.players[1].hand.length===3,'penalidade aplicada');
  assert(g.roundPoints===2+7+7,'pontos incluem penalidade: '+g.roundPoints);
  reg.ultima_carta='OK ('+g.roundPoints+' pts)';}
{const{api}=makeCtx(); /* dupla não conta mão do parceiro */
  const g=api.newRound([P('Voce',[],{team:'A'}),P('B1',[],{team:'B'}),
    P('Parceiro',[],{team:'A'}),P('B2',[],{team:'B'})],RULES.padrao,'medium',
    {isDuo:true,teamScores:{A:0,B:0}});
  g.players[0].hand=[C('red','3','a3')];g.players[1].hand=[C('red','9','b9')];
  g.players[2].hand=[C('wild','+4','pw')];g.players[3].hand=[C('red','1','c1')];
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  api.applyPlay(g,0,'a3',null,null);
  assert(g.roundPoints===10,'só adversários: '+g.roundPoints);
  assert(g.teamScores.A===10,'placar da equipe');
  reg.dupla_pontos='OK';}
{const{api}=makeCtx(); /* +4 sobre +2 rejeitado (regra da tela) */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.casa,'medium',{});
  g.players[0].hand=[C('wild','+4','w4'),C('red','+2','r2')];g.players[1].hand=[C('blue','2','b2')];
  g.discard=[{...C('red','+2','t2'),angle:0}];g.activeColor='red';g.current=0;
  g.pendingDraw=2;g.pendingType='+2';
  assert(!api.applyPlay(g,0,'w4','blue',null).ok,'+4 sobre +2 rejeitado');
  assert(api.applyPlay(g,0,'r2',null,null).ok,'+2 sobre +2 ok');
  assert(g.pendingDraw===4,'acumulou 4');
  reg.empilhamento='OK';}
{const{api}=makeCtx(); /* médio != difícil */
  const g=api.newRound([P('A',[]),P('B',[])],RULES.casa,'medium',{});
  g.discard=[{...C('red','5','t5'),angle:0}];g.activeColor='red';g.current=0;
  let diff=0;const n=300;
  for(let i=0;i<n;i++){
    g.players[0].hand=Array.from({length:7},(_,k)=>C(
      ['red','blue','green','yellow','wild'][Math.floor(Math.random()*5)],
      ['1','5','9','skip','rev','+2','wild','+4'][Math.floor(Math.random()*8)],'h'+i+'-'+k));
    g.players[1].hand=[C('blue','2','b2')];
    g.diff='medium';const a=api.botChooseCard(g,0);
    g.diff='hard';const b=api.botChooseCard(g,0);
    if((a&&a.id)!==(b&&b.id))diff++;}
  reg.medio_vs_dificil=diff+'/'+n+' decisões diferentes';
  assert(diff>10,'dificuldades diferem');}
{const{api}=makeCtx();
  assert(api.esc('<img onerror=x>')==='&lt;img onerror=x&gt;','esc');
  reg.nome_xss='OK (escapado)';}

/* ===== 3) P2P com conexões falsas: 2, 3 e 4 humanos + bots ===== */
function fakeConn(){return{open:true,sent:[],send(m){this.sent.push(m)},close(){this.open=false}};}
function playP2PMatch(humans,fillBots,rulesKey,diff,modeOpt){console.error('P2P start',humans,fillBots,rulesKey,diff,modeOpt||'solo4');
  const{api,els}=makeCtx();
  api.mode=modeOpt||'solo4';api.setDiff(diff);api.setRules({...RULES[rulesKey]});
  api.userData.fast=true;
  els['fillBots']=new El('input');els['fillBots'].checked=fillBots;
  api.transport='host';api.game=null;api.seatConns={};
  api.lobbyPlayers=[{seat:0,name:'Eder',avatar:'😎',token:'host'}];
  const conns=[];
  for(let i=1;i<humans;i++){
    const conn=fakeConn();conns.push(conn);
    api.hostOnData(conn,{type:'join',name:'Convidado'+i,avatar:'🦊',token:'tok'+i});
    assert(conn._seat===i,'seat atribuído');
    assert(conn.sent.some(m=>m.type==='welcome'&&m.seat===i),'welcome');}
  /* sala cheia rejeita o 5º */
  let rejected=null;
  if(humans===4){const extra=fakeConn();
    api.hostOnData(extra,{type:'join',name:'Extra',avatar:'🐼',token:'tokX'});
    rejected=extra.sent.some(m=>m.type==='reject');}
  api.hostStartMatch(true);
  const g=api.game;
  assert(g,'partida criada');
  const totalPlayers=g.players.length;
  /* mão secreta nas views */
  let secretOk=true;
  conns.forEach((conn,i)=>{
    const viewMsg=[...conn.sent].reverse().find(m=>m.type==='view');
    assert(viewMsg,'view recebida');
    const v=viewMsg.view;
    if(v.players[i+1].hand.some(c=>!c))secretOk=false;
    v.players.forEach((p,j)=>{if(j!==i+1&&p.hand.some(c=>c!==null))secretOk=false;});
    if(v.deck.some(c=>c!==null))secretOk=false;
    if(v.challenge&&'hadColor' in v.challenge)secretOk=false;});
  assert(secretOk,'mão secreta');
  /* jogada inválida de convidado é rejeitada sem mudar o estado */
  let invalidRejected=null;
  if(conns.length){
    const before=g.players.map(p=>p.hand.length).join(',');
    const notCurrent=conns.findIndex((c,i)=>g.current!==i+1);
    if(notCurrent>=0){
      const conn=conns[notCurrent];
      const cardId=g.players[notCurrent+1].hand[0].id;
      api.hostOnData(conn,{type:'intent',action:'play',cardId,color:'red',swapTarget:null});
      invalidRejected=conn.sent.some(m=>m.type==='error')&&
        g.players.map(p=>p.hand.length).join(',')===before;}}
  /* joga a partida inteira: humanos via intent, bots pelo controlador */
  let steps=0,disconnectTested=null;
  while(!g.over&&steps<600){
    steps++;
    if(g.phase==='challenge'){
      const t=g.challenge.targetIdx;
      if(t===0){const r=api.resolveChallenge(g,Math.random()<0.5);assert(r.ok,'host desafio');api.afterStateChange();}
      else if(g.players[t].remote){
        api.hostOnData(conns[t-1],{type:'intent',action:'challenge',decision:Math.random()<0.5});}
      else{console.error('BREAK challenge bot',JSON.stringify(g.challenge));break;}
      continue;}
    const idx=g.current,p=g.players[idx];
    if(p.isBot||p.botProxy){console.error('BREAK bot turn',idx,p.name,'phase',g.phase,'hands',g.players.map(x=>x.hand.length));break;}
    if(idx===0){ /* anfitrião joga como humano */
      if(p.hand.length===2)api.applyCallUno(g,0);
      const card=api.botChooseCard(g,0);
      if(!card){const r=api.applyDraw(g,0);
        if(r.ok&&r.canPlayDrawn){const d=p.hand.find(c=>c.id===r.drawnId);
          api.doPlay(0,d.id,d.color==='wild'?api.pickColor(p.hand):null,
            g.rules.rule70&&d.value==='7'?api.botSwapTarget(g,0):null);}
        else if(r.ok&&r.canPlayDrawn){api.applyPass(g,0);api.afterStateChange();}
        else api.afterStateChange();}
      else api.doPlay(0,card.id,card.color==='wild'?api.pickColor(p.hand):null,
        g.rules.rule70&&card.value==='7'?api.botSwapTarget(g,0):null);
    }else{ /* convidado joga só com a própria view */
      const conn=conns[idx-1];
      const viewMsg=[...conn.sent].reverse().find(m=>m.type==='view');
      const myHand=viewMsg.view.players[idx].hand;
      if(myHand.length===2)api.hostOnData(conn,{type:'intent',action:'uno'});
      const card=api.botChooseCard(g,idx);
      if(!card){
        api.hostOnData(conn,{type:'intent',action:'draw'});
        if(!g.over&&g.current===idx&&g.drewCardId){
          const d=g.players[idx].hand.find(c=>c.id===g.drewCardId);
          api.hostOnData(conn,{type:'intent',action:'play',cardId:d.id,
            color:d.color==='wild'?api.pickColor(g.players[idx].hand):null,
            swapTarget:g.rules.rule70&&d.value==='7'?api.botSwapTarget(g,idx):null});}
      }else{
        assert(myHand.some(c=>c.id===card.id),'carta está na view do convidado');
        api.hostOnData(conn,{type:'intent',action:'play',cardId:card.id,
          color:card.color==='wild'?api.pickColor(g.players[idx].hand):null,
          swapTarget:g.rules.rule70&&card.value==='7'?api.botSwapTarget(g,idx):null});}}
    /* queda + retorno de um convidado no meio da partida */
    if(disconnectTested===null&&steps===6&&conns.length&&!g.over){
      const seat=1,conn=conns[0];
      api.hostOnDisconnect(conn);
      const proxy=g.players[seat].botProxy===true;
      const conn2=fakeConn();conns[0]=conn2;
      api.hostOnData(conn2,{type:'join',name:'Convidado1',avatar:'🦊',token:'tok1'});
      disconnectTested={proxy,reclaimed:conn2._seat===seat&&g.players[seat].botProxy===false,
        viewSent:conn2.sent.some(m=>m.type==='view')};}
  }
  console.error('P2P end',humans,fillBots,'steps',steps,'over',g.over);
  return{humans,fillBots,totalPlayers,finished:g.over,steps,winner:g.winnerIdx,
    secretOk,invalidRejected,rejected,disconnectTested,
    viewsSent:conns.map(c=>c.sent.filter(m=>m.type==='view').length)};
}
const p2pResults=[
  playP2PMatch(2,true,'casa','medium'),
  playP2PMatch(3,true,'padrao','hard'),
  playP2PMatch(4,false,'casa','medium'),
  playP2PMatch(2,false,'official','easy'),
  playP2PMatch(3,false,'semDesafio','medium'),
  playP2PMatch(4,false,'official','hard'),
  playP2PMatch(4,false,'casa','hard','duo'),
  playP2PMatch(2,true,'casa','hard','duo'),
];
p2pResults.forEach(r=>assert(r.finished,'P2P terminou: '+JSON.stringify(r)));

/* ===== 4) migracao de anfitriao com rede Peer falsa (varios aparelhos) ===== */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,what,timeout=12000){const t0=Date.now();
  while(Date.now()-t0<timeout){if(fn())return true;await sleep(60);}
  throw new Error('timeout esperando: '+what);}
function makeFakeNetwork(){
  const registry=new Map();
  class FakeConn{
    constructor(peer){this.peer=peer;this.open=false;this.handlers={};this.other=null;}
    on(ev,fn){(this.handlers[ev]=this.handlers[ev]||[]).push(fn);}
    emit(ev,arg){(this.handlers[ev]||[]).slice().forEach(fn=>fn(arg));}
    send(data){if(!this.open||!this.other)return;
      const copy=JSON.parse(JSON.stringify(data));
      setTimeout(()=>{if(this.other&&this.other.open)this.other.emit('data',copy);},0);}
    close(){if(!this.open&&this._closed)return;this._closed=true;
      const other=this.other;this.open=false;
      setTimeout(()=>this.emit('close'),0);
      if(other&&other.open){other.open=false;setTimeout(()=>other.emit('close'),0);}}}
  class FakePeer{
    constructor(id){this.id=id||('rand'+Math.random().toString(36).slice(2));
      this.handlers={};this.conns=[];this.destroyed=false;this.open=false;
      if(id&&registry.has(id)){setTimeout(()=>this.emit('error',{type:'unavailable-id'}),0);}
      else{if(id)registry.set(id,this);
        setTimeout(()=>{if(!this.destroyed){this.open=true;this.emit('open',this.id);}},0);}}
    on(ev,fn){(this.handlers[ev]=this.handlers[ev]||[]).push(fn);}
    emit(ev,arg){(this.handlers[ev]||[]).slice().forEach(fn=>fn(arg));}
    connect(targetId){const client=new FakeConn(this);this.conns.push(client);
      const target=registry.get(targetId);
      if(!target||target.destroyed){
        setTimeout(()=>this.emit('error',{type:'peer-unavailable'}),0);
        return client;}
      const server=new FakeConn(target);target.conns.push(server);
      client.other=server;server.other=client;
      setTimeout(()=>{target.emit('connection',server);
        client.open=true;server.open=true;
        client.emit('open');server.emit('open');},0);
      return client;}
    destroy(){this.destroyed=true;this.open=false;
      if(registry.get(this.id)===this)registry.delete(this.id);
      this.conns.slice().forEach(c=>c.close());}}
  return{FakePeer,registry};}
async function migrationTest(){
  const net=makeFakeNetwork();
  const mk=(name,token)=>makeCtx({real:true,peer:net.FakePeer,name,token}).api;
  const host=mk('Criador','tok-criador');
  const g1=mk('Ana','tok-ana');
  let g2=mk('Beto','tok-beto');
  [host,g1,g2].forEach(a=>{a.userData.fast=true;a.mode='solo4';});
  await host.createRoom();
  await waitFor(()=>host.roomCode,'sala criada');
  const code=host.roomCode;
  await g1.joinRoom(code);await g2.joinRoom(code);
  await waitFor(()=>g1.mySeat===1&&g2.mySeat===2,'convidados entraram');
  host.hostStartMatch(true);
  await waitFor(()=>g1.lastSnapshot&&g1.lastSnapshot.game&&g2.view,'partida sincronizada');
  const drive=async(getHost,ctxs,maxSteps)=>{
    let steps=0;
    while(steps<maxSteps){steps++;
      const h=getHost();const g=h.game;
      if(!g||g.over)break;
      if(g.phase==='challenge'){
        const t=g.challenge.targetIdx;const ctx=ctxs[t];
        if(ctx&&ctx!==h&&!g.players[t].botProxy)ctx.sendIntent({action:'challenge',decision:true});
        await sleep(90);continue;}
      const cur=g.current;const pl=g.players[cur];
      if(pl.isBot||pl.botProxy){await sleep(90);continue;}
      const ctx=ctxs[cur];if(!ctx){await sleep(90);continue;}
      const card=h.botChooseCard(g,cur);
      if(!card){
        if(ctx===h)h.humanDraw();else ctx.sendIntent({action:'draw'});
        await sleep(90);
        const g2state=getHost().game;
        if(g2state&&!g2state.over&&g2state.current===cur&&g2state.drewCardId){
          const drawn=g2state.players[cur].hand.find(c=>c.id===g2state.drewCardId);
          if(drawn&&h.isPlayable(g2state,drawn)){
            const intent={action:'play',cardId:drawn.id,
              color:drawn.color==='wild'?h.pickColor(g2state.players[cur].hand):null,
              swapTarget:g2state.rules.rule70&&drawn.value==='7'?h.botSwapTarget(g2state,cur):null};
            if(ctx===h)h.applyPlay(g2state,cur,intent.cardId,intent.color,intent.swapTarget),h.afterStateChange();
            else ctx.sendIntent(intent);}
          else if(ctx===h)h.humanPass();else ctx.sendIntent({action:'pass'});}
        await sleep(90);continue;}
      const intent={action:'play',cardId:card.id,
        color:card.color==='wild'?h.pickColor(pl.hand):null,
        swapTarget:g.rules.rule70&&card.value==='7'?h.botSwapTarget(g,cur):null};
      if(ctx===h){const r=h.applyPlay(g,cur,intent.cardId,intent.color,intent.swapTarget);
        assert(r.ok,'host joga '+JSON.stringify(r));h.afterStateChange();}
      else ctx.sendIntent(intent);
      await sleep(90);}
    return steps;};
  await drive(()=>host,[host,g1,g2],14);
  /* Beto cai (internet) -> bot assume; Beto volta (reload) -> reassume */
  g2.peer.destroy();
  await waitFor(()=>host.game.players[2].botProxy===true,'bot assumiu lugar do Beto');
  const handBefore=host.game.players[2].hand.map(c=>c.id).join(',');
  g2=mk('Beto','tok-beto');g2.userData.fast=true;g2.mode='solo4';
  await g2.joinRoom(code,{retry:true});
  await waitFor(()=>g2.mySeat===2&&host.game.players[2].botProxy===false,'Beto reassumiu');
  assert(host.game.players[2].hand.map(c=>c.id).join(',')===handBefore,'mesma mao ao voltar');
  await drive(()=>host,[host,g1,g2],8);
  /* Criador cai de repente -> Ana assume, Beto reconecta, partida continua */
  const stateBefore=JSON.stringify(host.game.players.map(p=>p.hand.length))+'|'+host.game.current;
  host.peer.destroy();
  await waitFor(()=>g1.transport==='host','Ana assumiu a sala',15000);
  await waitFor(()=>g2.hostSeat===1&&g1.game.players[2].botProxy===false,'Beto reconectou no novo anfitriao',15000);
  assert(g1.game,'novo anfitriao tem o estado');
  assert(g1.game.players[0].botProxy===true,'lugar do criador virou bot');
  const stepsAfter=await drive(()=>g1,[null,g1,g2],16);
  /* Criador volta -> reassume o lugar 0 como jogador */
  const hostBack=mk('Criador','tok-criador');hostBack.userData.fast=true;hostBack.mode='solo4';
  await hostBack.joinRoom(code,{retry:true});
  await waitFor(()=>hostBack.mySeat===0&&g1.game.players[0].botProxy===false,'criador reassumiu o lugar',15000);
  await drive(()=>g1,[hostBack,g1,g2],10);
  /* Ana (anfitria atual) sai de proposito -> transfere para o menor lugar conectado */
  g1.leaveRoomWithTransfer(()=>{});
  await waitFor(()=>hostBack.transport==='host'||g2.transport==='host','transferencia voluntaria',15000);
  const newHost=hostBack.transport==='host'?hostBack:g2;
  await waitFor(()=>newHost.game&&newHost.game.players[1].botProxy===true,'lugar da Ana virou bot',15000);
  const finalSteps=await drive(()=>newHost,[hostBack,null,g2],14);
  return{code,stateBefore,stepsAfter,finalSteps,
    newHostSeat:newHost.mySeat,gameContinues:!!newHost.game,
    anaBotProxy:newHost.game.players[1].botProxy};}

migrationTest().then(migration=>{
console.log(JSON.stringify({
  engineMatches:engineResults.length,
  engineFinished:engineResults.filter(r=>r.finished).length,
  engineAvgTurns:+(engineResults.reduce((a,r)=>a+r.turns,0)/engineResults.length).toFixed(1),
  engineMaxTurns:Math.max(...engineResults.map(r=>r.turns)),
  challenges:engineResults.reduce((a,r)=>a+r.challenges,0),
  jumps:engineResults.reduce((a,r)=>a+r.jumps,0),
  catches:engineResults.reduce((a,r)=>a+r.catches,0),
  detail:engineResults,
  regressions:reg,
  p2p:p2pResults,
  migration,
},null,1));
process.exit(0);
}).catch(e=>{console.error('MIGRATION FAIL',e);process.exit(1);});
