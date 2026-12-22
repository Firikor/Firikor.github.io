/* Camp, food and warmth: the screen for elysium-camp.js (every button here is an action the server knows). */
(function(){
'use strict';
var X=window.ELY_UI;if(!X||!X.world3d)return;
var h=X.h,me=function(){return X.me();},W=function(){return X.world3d.W;},UI=function(){return X.world3d.ui||{};},C=function(){return window.ELY_CAMP||{};};
function call(a,b,q){return UI().call(a,b,q);}
function toast(t){X.toast?X.toast(t):UI().banner&&UI().banner(t,'');}
function kit(){return (me()||{}).kit||{};}
function pos(){var w=W();return w?{x:+w.player.pos.x.toFixed(1),z:+w.player.pos.z.toFixed(1)}:{};}
function have(id){return +((kit().mats||{})[id])||0;}
function kg(x){return (Math.round(x*10)/10)+' kg';}
var tab='camp',busy=false,ID='camp';
function isOpen(){var p=document.querySelector('.cmp');return !!(p&&p.offsetParent);}
async function act(name,args,say){if(busy)return;busy=true;var r=await call(name,Object.assign(pos(),args||{}));busy=false;if(!r)return null;if(say)toast(typeof say==='function'?say(r):say);if(isOpen())render();return r;}
function B(t,f,off){return h('button',{class:'btn'+(off?' ghost':''),disabled:!!off,title:off||'',onclick:f},t);}
function mine(){var c=kit().camp;return c&&C().alive&&C().alive(c,Date.now())?c:null;}
function campTab(){
  var c=mine(),w=W(),st=w&&w.camp.state,p=pos(),near=c&&Math.hypot(c.x-p.x,c.z-p.z)<=6,f=c?C().fireOf(c,Date.now()):null,wood=have('wood'),rows=[];
  if(st)rows.push(h('p',{class:'cmp-air'},'The air is '+Math.round(st.air)+' °C'+(Math.abs(st.felt-st.air)>=1?' (feels '+Math.round(st.felt)+')':'')+'. Your body is '+st.T.toFixed(1)+' °C: '+st.label+'.'+(st.night?' It is night.':'')));
  if(!c)rows.push(h('p',null,'A camp begins with a fire. In the forest, gather deadwood (E at a pile), then light it with a firesteel (Pell sells them), flint and steel, or Warm touch.'),
    h('div',{class:'row'},B('Light a fire here (3 kg of wood)',function(){act('camp',{op:'fire',kg:3},'The fire takes.');},wood<3?'You have '+kg(wood)+' of wood':''),B('Light it with your soul',function(){act('camp',{op:'fire',kg:3,how:'soul'},'It catches under your hand.');},wood<3?'You have '+kg(wood)+' of wood':'')));
  else{
    rows.push(h('p',null,'Your camp '+(near?'is here':'stands '+Math.round(Math.hypot(c.x-p.x,c.z-p.z))+' m away')+'. '+(f.lit?'The fire has '+kg(f.kg)+' of wood on it.':'The fire is out.')+(c.shelter?' '+C().SHELTER[c.shelter].name+' up.':'')+(c.bed?' Bedroll laid.':'')));
    var no=near?'':'Walk to your camp first';
    rows.push(h('div',{class:'row'},
      f.lit?B('Feed the fire (2 kg)',function(){act('camp',{op:'feed',kg:2},'You feed the fire.');},no||(wood<1?'No wood':'')):B('Light the fire again (3 kg)',function(){act('camp',{op:'fire',kg:3},'The fire takes.');},no||(wood<3?'You have '+kg(wood)+' of wood':'')),
      c.shelter?null:B('Lean-to (12 kg of wood)',function(){act('camp',{op:'shelter',kind:'leanto'},'The lean-to stands.');},no||(wood<12?'You have '+kg(wood)+' of wood':'')),
      c.shelter?null:B('Pitch your tent',function(){act('camp',{op:'shelter',kind:'tent'},'The tent is up.');},no||(have('hide tent')<1?'You have no tent':'')),
      c.bed?null:B('Lay your bedroll',function(){act('camp',{op:'bed'},'The bedroll is laid.');},no||(have('bedroll')<1?'You have no bedroll':'')),
      B('Rest by the fire',rest,no||(f.lit?'':'The fire is out')),
      B('Strike camp',function(){act('camp',{op:'strike'},'You strike camp.');},no)));
  }
  var oc=w&&w.camp.nearestCamp(4);if(oc&&!oc.mine&&oc.fire.lit)rows.push(h('div',{class:'row'},B('Rest at '+oc.alias+'’s fire',function(){rest(oc.id);})));
  rows.push(h('p',{class:'note'},'You wake at the last camp you rested at. Beasts keep away from firelight. Wood in your pack: '+kg(wood)+'.'));
  return h('section',{class:'card'},rows);
}
async function rest(host){
  var w=W();if(!w)return;if(w.encounter)return toast('Not in a fight.');var a={op:'start'};if(typeof host==='string'||typeof host==='number')a.foe=host;
  var r=await act('campRest',a);if(!r)return;if(UI().closePanel)UI().closePanel();w.camp.rest(true,{bed:kit().rest&&kit().rest.bed});toast('You settle by the fire. Get up (walk) when you are ready.');
}
function foodTab(){
  var F=C().FOOD||{},E=W()&&W().camp.body.E,cap=C().STORE_CAP||1,ids=Object.keys(F).filter(function(i){return have(i)>0;});
  return h('section',{class:'card'},h('h3',null,'What you have eaten'),h('div',{class:'cmp-bar'},h('i',{style:{width:Math.round(Math.min(1,(E||0)/cap)*100)+'%'}}),h('span',null,Math.round(E||0)+' of '+cap+' kJ')),
    h('p',{class:'note'},'Everything you do burns it. Under a quarter, you slow down and your breath comes back late.'),
    ids.length?h('ul',{class:'cmp-list'},ids.map(function(i){return h('li',null,h('div',null,h('b',null,i+' × '+have(i)),h('small',null,F[i].kJ+' kJ each'+(F[i].raw?' · better cooked':''))),h('div',{class:'row'},B('Eat',function(){act('eat',{id:i,n:1},'You eat.');}),F[i].raw?B('Cook',function(){act('cook',{id:i,n:1},function(r){return r.cooked?'Cooked: '+r.cooked.name:'Cooked.';});},mine()&&C().fireOf(mine(),Date.now()).lit?'':'You need a lit fire'):null));}))
      :h('p',null,'You carry no food. Pick fruit from bushes and dig up roots in the forest (E), take meat from what you hunt, or buy bread from Pell.'));
}
function makeTab(){
  var M=C().MAKE||{};
  return h('section',{class:'card'},h('ul',{class:'cmp-list'},Object.keys(M).map(function(i){var R=M[i],lack=Object.keys(R.mats).filter(function(m){return have(m)<R.mats[m];});
    return h('li',null,h('div',null,h('b',null,i),h('small',null,Object.keys(R.mats).map(function(m){return R.mats[m]+' '+m+' (you have '+Math.floor(have(m))+')';}).join(' · '))),B('Make',function(){act('camp',{op:'make',what:i},'Made: '+i);},lack.length?'You lack '+lack.join(' and '):''));})));
}
function render(){
  var T=[['camp','Camp'],['food','Food'],['make','Make']].map(function(x){return[x[0],x[1],'',function(){tab=x[0];render();}];});
  UI().openPanel(ID,'Camp',T,tab,h('div',{class:'stack cmp'},tab==='food'?foodTab():tab==='make'?makeTab():campTab()));
}
function toggle(){if(isOpen())UI().closePanel();else render();}
async function gather(){var r=await call('woodGather',pos());if(r&&r.kg!=null&&X.world3d.did)X.world3d.did('wood');if(r&&r.kg!=null)toast('+'+r.kg+' kg deadwood'+(r.left>0.1?' · '+r.left+' kg left here':' · that was the last of it'));}
async function forage(x,z){var p=pos();var r=await call('forage',{x:x!=null?x:p.x,z:z!=null?z:p.z});if(!r)return;toast(r.found?'+'+r.found.n+' '+r.found.name+' · '+r.found.kJ+' kJ':r.why||'Nothing here.');}
window.ELY_CAMPUI={open:render,gather:gather,forage:forage};
setInterval(function(){
  var hud=document.getElementById('hud');if(!hud||hud.hidden||!W())return;var menu=hud.querySelector('.h-menu');
  if(menu&&!menu.querySelector('.h-btn.camp'))menu.append(h('button',{class:'h-btn camp',title:'Camp (B)',onclick:toggle},h('span',null,'⌂'),h('small',null,'Camp')));
  var chip=hud.querySelector('.h-camp'),s=W().camp.state;if(!chip){chip=h('div',{class:'h-camp'});hud.append(chip);}
  chip.hidden=!s||s.label==='warm'&&s.E>s.cap*0.3;if(!chip.hidden)chip.textContent=s.label+' · body '+s.T.toFixed(1)+' °C · food '+Math.round(s.E/s.cap*100)+'%';
},1000);
document.addEventListener('keydown',function(e){var t=e.target;if(e.repeat||e.ctrlKey||e.metaKey||t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;if(e.code==='KeyB'&&W()){e.preventDefault();toggle();}});
})();
