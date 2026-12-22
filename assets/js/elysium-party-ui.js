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
  invites().forEach(function(s){var p=s.kit.party,k=p.id;if(told[k])return;told[k]=1;UI().banner&&UI().banner(s.alias+' asks you to join them','press P to answer','win');});}
async function refresh(){var w=W(),a={};if(w&&mine()){a.x=+w.player.pos.x.toFixed(1);a.z=+w.player.pos.z.toFixed(1);}var r=await call('party',a,true);if(!r)return;data=r;if(r.gone)toast('You are no longer in a party.');(r.shares||[]).forEach(function(s){toast('Your share of a mate’s kill: +'+(s.xp||0)+' xp');});if(isOpen()&&!document.querySelector('.pty input:focus'))render();}
async function act(n,a,say){if(busy)return;busy=true;var r=await call(n,a||{});busy=false;if(!r)return;if(say)toast(say);await look(true);await refresh();render();}
function healer(){return window.ELY_SYS.skills(me()).filter(function(s){return s.heal;}).sort(function(a,b){return b.p-a.p;})[0]||null;}
function heal(id){var s=healer();act('support',{dur:1500,casts:[s.tech?{t:200,k:s.tech,ally:id}:{t:200,s:s.id,ally:id}]},'You mend them with '+s.name+'.');}
function render(){
  var p=data.party,lead=p&&String(p.lead)===String(me().id),inv=invites(),card=[],B=function(t,f,g){return h('button',{class:'btn'+(g?' ghost':''),onclick:f},t);};
  inv.forEach(function(s){card.push(h('section',{class:'card'},h('b',null,s.alias+' asks you to join them'),h('div',{class:'row'},B('Join '+s.alias,function(){act('partyAccept',{from:s.id},'You join '+s.alias+'.');}))));});
  if(p)card.push(h('section',{class:'card'},h('h3',null,'With you'),h('ul',{class:'cmp-list'},p.members.map(function(m){var you=String(m.id)===String(me().id);return h('li',null,h('div',null,h('b',null,(String(m.id)===String(p.lead)?'♛ ':'')+m.alias+(you?' (you)':'')),h('small',null,'level '+m.level+(m.species?' · '+m.species:'')+((m.roles||[]).length?' · '+m.roles.join(', '):''))),
      h('div',{class:'row'},!you&&healer()?B('Heal',function(){heal(m.id);}):null,lead&&!you?B('Send away',function(){act('partyKick',{id:m.id});},1):null));})),
    (p.inv||[]).length?h('p',{class:'note'},'Asked: '+p.inv.map(function(x){return x.alias;}).join(', ')):null,(data.missing||[]).length&&p.members.length>1?h('p',{class:'note'},'You have no '+data.missing.join(', no ')+'.'):null,h('div',{class:'row'},B('Leave the party',function(){act('partyLeave',{},'You go your own way.');},1))));
  if(!p||lead){var near={};if(W())W().radar(200).forEach(function(){});var q=h('input',{placeholder:'a name',maxlength:40}),list=h('ul',{class:'cmp-list'}),fill=function(){var t=q.value.trim().toLowerCase();list.innerHTML='';souls.filter(function(s){return s.alias&&(!t||s.alias.toLowerCase().indexOf(t)>=0)&&!(p&&p.members.some(function(m){return m.id===s.id;}));}).slice(0,8).forEach(function(s){list.append(h('li',null,h('div',null,h('b',null,s.alias),h('small',null,'level '+s.level+(s.species?' · '+s.species:''))),B('Ask',function(){act('partyInvite',{to:s.id},'You ask '+s.alias+' to join you.');})));});if(!list.children.length)list.append(h('li',null,'No one by that name.'));};q.addEventListener('input',fill);fill();
    card.push(h('section',{class:'card'},h('h3',null,'Ask someone to join you'),h('p',{class:'note'},'Up to four. They have ten minutes to answer, from this same screen.'),q,list));}
  card.push(h('section',{class:'card'},h('h3',null,'The Rootwarden'),h('p',null,'Something vast sleeps in the hollow at the foot of the great tree. Its rules are written but it has no body in the world yet, so it cannot be fought.')));
  UI().openPanel('party','Party',null,null,h('div',{class:'stack pty'},card));
}
async function open(){render();await look(true);await refresh();if(isOpen())render();}
function toggle(){if(isOpen())UI().closePanel();else open();}
setInterval(function(){var hud=document.getElementById('hud');if(!hud||hud.hidden)return;var menu=hud.querySelector('.h-menu');if(menu&&!menu.querySelector('.h-btn.party'))menu.append(h('button',{class:'h-btn party',title:'Party (P)',onclick:toggle},h('span',null,'☗'),h('small',null,'Party')));},1000);
setInterval(function(){if(!me()||!W()||document.hidden)return;if(mine()||isOpen())refresh();},8000);
setInterval(function(){if(me()&&W()&&!document.hidden&&!W().encounter)look();},60000);
document.addEventListener('keydown',function(e){var t=e.target;if(e.repeat||e.ctrlKey||e.metaKey||t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;if(e.code==='KeyP'&&W()&&me()){e.preventDefault();toggle();}});
})();
