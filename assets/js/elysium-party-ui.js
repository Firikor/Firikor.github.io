(function(){
'use strict';
var X=window.ELY_UI;if(!X||!X.world3d)return;
var h=X.h,me=function(){return X.me();},W3=function(){return X.world3d;},UI=function(){return X.world3d.ui||{};};
async function call(action,args,quiet){var u=UI();if(u.call)return u.call(action,args,quiet);try{var r=await X.realm().act(me(),action,args||{});X.setMe(r.me);var W=W3().W;if(W)W.setMe(X.me());return r.res||{};}catch(e){return null;}}
function toast(t,k){if(UI().banner)UI().banner(t,'',k||'');}
function el(tag,cls,txt){return h(tag,cls?{class:cls}:{},txt==null?'':String(txt));}
function btn(txt,fn,cls){return h('button',{class:'pty-btn '+(cls||''),onclick:fn},txt);}
function val(v){return v==null?'—':String(v);}
function obj(v){return v&&typeof v==='object'?v:{};}
function arr(v){return Array.isArray(v)?v:[];}
function style(){
if(document.getElementById('pty-style'))return;
var s=h('style',null,
'.pty-panel{color:#e7e8df;background:rgba(15,23,25,.96);padding:12px;border-radius:12px;max-height:65vh;overflow:auto}.pty-card{background:rgba(255,255,255,.06);padding:10px;margin:7px 0;border-radius:8px}.pty-btn{margin:3px;padding:7px 11px;background:#344c49;color:#fff;border:1px solid #60756c;border-radius:6px;cursor:pointer}.pty-btn:disabled{opacity:.4}.pty-muted{opacity:.7;font-size:12px}.pty-row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.pty-warn{color:#ffc77b}.pty-field{padding:8px;background:#172322;color:white;border:1px solid #64756e;border-radius:5px;max-width:100%}');
s.id='pty-style';document.head.appendChild(s);
}
var data={},tab='party',timer=null,active=false,rootId='pty-root',busy=false;
function root(){return document.getElementById(rootId);}
function alive(){var r=root();return !!(active&&r&&document.documentElement.contains(r));}
function members(){return arr(obj(data.party).members);}
function roles(m){return arr(m.roles).length?m.roles.join(', '):val(m.role||'Adventurer');}
function summary(r){if(!r)return'No result';var a=[];Object.keys(r).forEach(function(k){if(k!=='me'&&k!=='res')a.push(k+': '+val(typeof r[k]==='object'?JSON.stringify(r[k]):r[k]));});return a.join(' · ')||'Success';}
async function refresh(quiet){
var args={},W=W3().W;
if(W&&W.player&&W.player.pos&&data.party){args.x=W.player.pos.x;args.z=W.player.pos.z;}
var r=await call('party',args,true);if(!r)return;
data=r;
if(r.gone)toast('You have left the party.');
arr(r.shares).forEach(function(s){toast('Party reward: '+summary(s));});
if(active&&alive())render();
}
async function act(name,args){
if(busy)return;busy=true;
var r=await call(name,args||{});
busy=false;
if(!r){return;}
toast(name==='bossClaim'?'Boss rewards: '+summary(r):name==='partyInvite'?'Invitation sent.':name==='partyAccept'?'Party joined.':name==='partyLeave'?'Left party.':name==='partyKick'?'Member removed.':name==='bossStart'?'The Rootwarden stirs.':summary(r));
await refresh();
}
function memberCard(m){
var id=m.id,lead=String(id)===String(obj(data.party).lead),mine=String(id)===String(me().id);
var c=el('div','pty-card');
c.appendChild(el('div',null,(lead?'♛ ':'')+val(m.alias||m.name||id)));
c.appendChild(el('div','pty-muted','Level '+val(m.level)+' · '+val(m.species)+' · '+roles(m)));
var row=el('div','pty-row');
if(!mine)row.appendChild(btn('Heal',function(){act('support',{to:id});}));
if(String(obj(data.party).lead)===String(me().id)&&!mine)row.appendChild(btn('Kick',function(){if(window.confirm('Remove this member?'))act('partyKick',{id:id});}));
c.appendChild(row);return c;
}
function partyTab(){
var max=Number(data.max)||4,ms=members(),b=el('div','pty-panel');
if(!data.party){b.appendChild(el('p',null,'You are travelling alone. Invite another character to form a party.'));return b;}
ms.forEach(function(m){b.appendChild(memberCard(obj(m)));});
for(var i=ms.length;i<max;i++)b.appendChild(el('div','pty-card pty-muted','Empty party slot'));
arr(data.missing).forEach(function(r){b.appendChild(el('div','pty-warn','Your party lacks a '+val(r)+'.'));});
b.appendChild(btn('Leave party',function(){act('partyLeave',{});}));
return b;
}
function inviteTab(){
var b=el('div','pty-panel'),input=h('input',{class:'pty-field',placeholder:'Character ID or alias'});
b.appendChild(el('p',null,'Invite a character by ID or alias.'));
b.appendChild(input);
b.appendChild(btn('Send invitation',function(){var v=String(input.value||'').trim();if(v)act('partyInvite',{to:v});else toast('Enter a character ID or alias.');}));
b.appendChild(el('hr'));
b.appendChild(el('b',null,'Pending invitations'));
arr(obj(data.party).inv).forEach(function(v){var x=obj(v);var c=el('div','pty-card',val(x.alias||x.id));c.appendChild(el('div','pty-muted','Invitation sent'));b.appendChild(c);});
b.appendChild(el('p',null,'Accept an invitation by entering the leader ID.'));
var accept=h('input',{class:'pty-field',placeholder:'Leader ID'});
b.appendChild(accept);
b.appendChild(btn('Accept invitation',function(){var v=String(accept.value||'').trim();if(v)act('partyAccept',{to:v});else toast('Enter the leader ID.');}));
return b;
}
function bossTab(){
var b=el('div','pty-panel'),p=obj(data.party),boss=obj(data.boss),meId=String(me().id);
b.appendChild(el('b',null,'The Rootwarden'));
b.appendChild(el('p',null,'A huge forest guardian. A guard must hold its attention, a healer must keep the party alive, and strikers must bring it down.'));
b.appendChild(el('p','pty-muted','Lair: '+val(typeof data.lair==='object'?JSON.stringify(data.lair):data.lair)));
if(boss.id){
b.appendChild(el('div','pty-card','Fight active'));
b.appendChild(el('div',null,'HP: '+val(boss.hp)+' · Level '+val(boss.L)));
b.appendChild(btn('Log fight',function(){act('bossLog',{id:boss.id});}));
if(arr(boss.logged).map(String).indexOf(meId)>=0)b.appendChild(el('p','pty-muted','Your fight log is recorded.'));
b.appendChild(btn('Claim rewards',function(){act('bossClaim',{id:boss.id});}));
}else{
b.appendChild(el('p',null,'No active Rootwarden fight.'));
var leader=String(p.lead)===meId;
b.appendChild(btn('Wake the Rootwarden',function(){act('bossStart',{});},leader?'':'pty-muted'));
if(!leader)b.appendChild(el('p','pty-muted','Only the party leader can start the fight.'));
}
return b;
}
function render(){
var p=el('div','pty-panel');p.id=rootId;
p.appendChild(tab==='invite'?inviteTab():tab==='boss'?bossTab():partyTab());
var tabs=[['party','Party','',function(){tab='party';render();}],['invite','Invite','',function(){tab='invite';render();}],['boss','Boss','',function(){tab='boss';render();}]];
UI().openPanel('party','Party',tabs,tab,p);
}
function open(){style();active=true;tab='party';refresh();render();}
function hudTick(){
var hud=document.getElementById('hud');if(!hud||hud.hidden)return;
var menu=hud.querySelector('.h-menu');
if(menu&&!menu.querySelector('.h-btn.party'))menu.append(h('button',{class:'h-btn party',title:'Party (P)',onclick:open},h('span',null,'☗'),h('small',null,'Party')));
}
function typing(e){var t=e.target;return t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable);}
if(!window.__elyPartyKeys){
window.__elyPartyKeys=true;
document.addEventListener('keydown',function(e){if(typing(e))return;if(String(e.key||'').toLowerCase()==='p'){e.preventDefault();open();}});
}
style();
if(!window.__elyPartyHud){window.__elyPartyHud=true;setInterval(hudTick,1000);setInterval(function(){if(me()&&data.party&&!document.hidden)refresh(true);else if(active&&alive())refresh(true);},5000);}
})();
