/* Parties: the screen for elysium-party.js. */
(function(){
'use strict';
var X=window.ELY_UI;if(!X||!X.world3d)return;
var h=X.h,me=function(){return X.me();},W=function(){return X.world3d.W;},UI=function(){return X.world3d.ui||{};};
function call(a,b,q){return UI().call(a,b,q);}
function toast(t){X.toast?X.toast(t):UI().banner&&UI().banner(t,'');}
var data={},souls=[],soulsAt=0,busy=false,told={};
function isOpen(){var p=document.querySelector('.pty');return !!(p&&p.offsetParent);}
function mine(){return (me().kit||{}).party||null;}
function invites(){var id=String(me().id),now=Date.now(),ms=((window.ELY_PARTY||{}).INV_MS)||10*60e3;return souls.filter(function(s){var p=s.kit&&s.kit.party;return p&&String(p.lead)===String(s.id)&&(p.inv||[]).some(function(x){return String(x.id)===id&&now-x.at<ms;});});}
async function look(force){if(!force&&Date.now()-soulsAt<25000)return;soulsAt=Date.now();try{souls=(await X.realm().characters()).filter(function(s){return s.id!==me().id;});}catch(e){}
  invites().forEach(function(s){var p=s.kit.party,k=p.id;if(told[k])return;told[k]=1;UI().banner&&UI().banner(s.alias+' asks you to join them',matchMedia('(pointer: coarse)').matches?'tap More, then Party, to answer':'press P to answer','win');});}
async function refresh(){var w=W(),a={};if(w&&mine()){a.x=+w.player.pos.x.toFixed(1);a.z=+w.player.pos.z.toFixed(1);}var r=await call('party',a,true);if(!r)return;data=r;if(r.gone)toast('You are no longer in a party.');(r.shares||[]).forEach(function(s){if(UI().gained)UI().gained([['xp',s.xp||0,'xp, with '+(s.from||'a friend')]].concat(s.manicules?[['coin',s.manicules,'coins']]:[]));else toast('Your share of a mate’s kill: +'+(s.xp||0)+' xp');});if(isOpen()&&!document.querySelector('.pty input:focus'))render();}
async function act(n,a,say){if(busy)return;busy=true;var r=await call(n,a||{});busy=false;if(!r)return;if(say)toast(say);if(UI().party)UI().party({k:n,to:a&&(a.to||a.from||a.id)||null,pid:(mine()||{}).id||null});await look(true);await refresh();render();}
function healer(){return window.ELY_SYS.skills(me()).filter(function(s){return s.heal;}).sort(function(a,b){return b.p-a.p;})[0]||null;}
function heal(id){var s=healer();act('support',{dur:1500,casts:[s.tech?{t:200,k:s.tech,ally:id}:{t:200,s:s.id,ally:id}]},'You mend them with '+s.name+'.');}
function render(){
  var p=data.party,lead=p&&String(p.lead)===String(me().id),inv=invites(),card=[],B=function(t,f,g){return h('button',{class:'btn'+(g?' ghost':''),onclick:f},t);};
  inv.forEach(function(s){card.push(h('section',{class:'card'},h('b',null,s.alias+' asks you to join them'),h('div',{class:'row'},B('Join '+s.alias,function(){act('partyAccept',{from:s.id},'You join '+s.alias+'.');}))));});
  if(p)card.push(h('section',{class:'card'},h('h3',null,'With you'),h('ul',{class:'cmp-list'},p.members.map(function(m){var you=String(m.id)===String(me().id);return h('li',null,h('div',null,h('b',null,(String(m.id)===String(p.lead)?'♛ ':'')+m.alias+(you?' (you)':'')),h('small',null,'level '+m.level+(m.species?' · '+m.species:'')+((m.roles||[]).length?' · '+m.roles.join(', '):''))),
      h('div',{class:'row'},!you&&healer()?B('Heal',function(){heal(m.id);}):null,lead&&!you?B('Send away',function(){act('partyKick',{id:m.id});},1):null));})),
    (p.inv||[]).length?h('p',{class:'note'},'Asked: '+p.inv.map(function(x){return x.alias;}).join(', ')):null,(data.missing||[]).length&&p.members.length>1?h('p',{class:'note'},'You have no '+data.missing.join(', no ')+'.'):null,h('div',{class:'row'},B('Leave the party',function(){act('partyLeave',{},'You go your own way.');},1))));
  if(!p||lead){var near={};if(W())W().radar(200).forEach(function(){});var q=h('input',{placeholder:'a name',maxlength:40}),list=h('ul',{class:'cmp-list'}),hereL=(UI().where||[]).map(function(z){return String(z.id);}),fill=function(){var t=q.value.trim().toLowerCase();list.innerHTML='';souls.slice().sort(function(x,y){return (hereL.indexOf(String(y.id))>=0)-(hereL.indexOf(String(x.id))>=0);}).filter(function(s){return s.alias&&(!t||s.alias.toLowerCase().indexOf(t)>=0)&&!(p&&p.members.some(function(m){return m.id===s.id;}));}).slice(0,8).forEach(function(s){list.append(h('li',null,h('div',null,h('b',null,s.alias),h('small',null,(hereL.indexOf(String(s.id))>=0?'● here now · ':'')+'level '+s.level+(s.species?' · '+s.species:''))),B('Ask',function(){act('partyInvite',{to:s.id},'You ask '+s.alias+' to join you.');})));});if(!list.children.length)list.append(h('li',null,'No one by that name.'));};q.addEventListener('input',fill);fill();
    card.push(h('section',{class:'card'},h('h3',null,'Ask someone to join you'),h('p',{class:'note'},'Up to four. They have ten minutes to answer, from this same screen.'),q,list));}
  if(UI().pic)card.push(h('section',{class:'card'},h('h3',null,'What it is good for'),window.ELY_PIC.scene('party')));
  UI().openPanel('party','Party',null,null,h('div',{class:'stack pty'},card));
}
/* v32: the others hear of it at once, and those who walk with you are always on the screen: how they are, how far, which way, and on which server */
function heard(m){if(!m||!me())return;var id=String(me().id);if(m.k==='partyInvite'&&String(m.to)===id){soulsAt=0;setTimeout(function(){look(true).then(function(){if(isOpen())render();});},400);}else if((m.pid&&mine()&&m.pid===mine().id)||String(m.to)===id){setTimeout(function(){look(true).then(refresh);},500);}}
var frames=null;
function frame(){
  var hud=document.getElementById('hud'),w=W(),p=data.party&&mine()?data.party:null;if(!hud||!w)return;if(!frames||!frames.isConnected){frames=h('div',{class:'pty-hud'});hud.append(frames);}
  var L=p?p.members.filter(function(m){return String(m.id)!==String(me().id);}):[];frames.hidden=!L.length;if(!L.length)return;frames.innerHTML='';var P=w.player.pos,yaw=w.view.yaw,here=UI().where||[];
  L.forEach(function(m){var b=w.bodies.filter(function(e){return e.kind==='remote'&&String(e.id)===String(m.id);})[0],on=here.filter(function(q){return String(q.id)===String(m.id);})[0],same=on&&on.s===UI().server,k=b&&b.hpK!=null?b.hpK:1,d=b?Math.hypot(b.pos.x-P.x,b.pos.z-P.z):null,ar=UI().pic('arrow',16);
    if(b)ar.style.transform='rotate('+(yaw-Math.atan2(P.x-b.pos.x,P.z-b.pos.z))+'rad)';
    frames.append(h('div',{class:'pf'+(b?'':' off')+(k<.35&&b?' low':'')},h('b',null,(m.lead?'♛ ':'')+m.alias),h('small',null,'LV '+m.level),h('div',{class:'pf-bar'},h('i',{style:{width:Math.round(k*100)+'%'}})),b?h('span',null,ar,Math.round(d)+' m'):on&&!same?h('button',{class:'mini',onclick:function(){UI().joinServer(on.s);toast('You are on '+UI().serverName(on.s)+', with '+m.alias+'.');}},'on '+UI().serverName(on.s)+': go'):h('span',null,on?(on.l?'in '+on.l:'far off'):'away')));});
}
setInterval(frame,500);window.ELY_PARTYUI={heard:heard,open:function(){open();},get data(){return data;}};
async function open(){render();await look(true);await refresh();if(isOpen())render();}
function toggle(){if(isOpen())UI().closePanel();else open();}
setInterval(function(){var hud=document.getElementById('hud');if(!hud||hud.hidden)return;var menu=hud.querySelector('.h-menu');if(menu&&!menu.querySelector('.h-btn.party'))menu.append(h('button',{class:'h-btn party',title:'Party (P)',onclick:toggle},h('span',null,'☗'),h('small',null,'Party')));},1000);
setInterval(function(){if(!me()||!W()||document.hidden)return;if(mine()||isOpen())refresh();},8000);
setInterval(function(){if(me()&&W()&&!document.hidden&&!W().encounter)look();},60000);
document.addEventListener('keydown',function(e){var t=e.target;if(e.repeat||e.ctrlKey||e.metaKey||t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;if(e.code==='KeyP'&&W()&&me()){e.preventDefault();toggle();}});
})();
