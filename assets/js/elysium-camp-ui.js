(function(){
'use strict';
var X=window.ELY_UI;if(!X||!X.world3d)return;
var h=X.h,me=function(){return X.me();},W3=function(){return X.world3d;},UI=function(){return X.world3d.ui||{};};
async function call(action,args,quiet){var u=UI();if(u.call)return u.call(action,args,quiet);try{var r=await X.realm().act(me(),action,args||{});X.setMe(r.me);var W=W3().W;if(W)W.setMe(X.me());return r.res||{};}catch(e){return null;}}
function toast(t,k){if(UI().banner)UI().banner(t,'',k||'');}
function el(tag,cls,txt){return h(tag,cls?{class:cls}:{},txt==null?'':String(txt));}
function btn(txt,fn){return h('button',{class:'cmp-btn',onclick:fn},txt);}
function obj(v){return v&&typeof v==='object'?v:{};}
function arr(v){return Array.isArray(v)?v:[];}
function keys(v){return v&&typeof v==='object'?Object.keys(v):[];}
function dict(v){var o={},a=arr(v);if(a.length){a.forEach(function(x){if(x&&typeof x==='object')o[x.id||x.name||'item']=x.count==null?1:x.count;});return o;}return obj(v);}
function name(id,v){return obj(v).name||id;}
function kit(){return obj((me()||{}).kit);}
function body(){return obj(kit().body);}
function camp(){return obj(kit().camp);}
function constants(){return window.ELY_CAMP||{};}
var tab='camp',busy=false,rootId='cmp-root';
function style(){
if(document.getElementById('cmp-style'))return;
var s=h('style',null,'.cmp-panel{color:#e7e8df;background:rgba(15,23,25,.96);padding:12px;border-radius:12px;max-height:65vh;overflow:auto}.cmp-card{background:rgba(255,255,255,.06);padding:10px;margin:7px 0;border-radius:8px}.cmp-btn{margin:3px;padding:7px 11px;background:#344c49;color:white;border:1px solid #60756c;border-radius:6px;cursor:pointer}.cmp-muted{opacity:.7;font-size:12px}.cmp-row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.cmp-field{width:65px;padding:6px;background:#172322;color:white;border:1px solid #64756e;border-radius:5px}.cmp-meter{height:10px;background:#273632;border-radius:8px;overflow:hidden}.cmp-fill{height:100%;background:#91bd83}');
s.id='cmp-style';document.head.appendChild(s);
}
function fields(o){
var b=el('div','cmp-muted');
keys(o).forEach(function(k){var v=o[k];b.appendChild(el('div',null,k+': '+(typeof v!=='object'?String(v):JSON.stringify(v))));});
return b;
}
function pos(){var W=W3().W;return W&&W.player&&W.player.pos?{x:W.player.pos.x,z:W.player.pos.z}:{};}
async function act(op,args){
if(busy)return;busy=true;
var a={op:op},k=args||{},p=pos();keys(p).forEach(function(x){a[x]=p[x];});keys(k).forEach(function(x){a[x]=k[x];});
var r=await call('camp',a);busy=false;
if(!r)return;
toast(op+': '+(r.message||r.result||'Done'));
render();
}
async function other(action,args){
if(busy)return;busy=true;var a=Object.assign({},pos(),args||{});var r=await call(action,a);busy=false;
if(!r)return;
toast(r.message||r.result||action+' complete.');render();
}
function countField(){
return h('input',{class:'cmp-field',type:'number',value:'1',min:'1'});
}
function campTab(){
var c=camp(),b=el('div','cmp-panel');
b.appendChild(el('b',null,'Current camp'));
if(!kit().camp)b.appendChild(el('p','cmp-muted','No camp pitched.'));
b.appendChild(fields({zone:c.zone||c.location||'Unknown',fire:c.fire?'Lit':'Out',shelter:c.shelter||'None',bed:c.bed?'Made':'None',timeLeft:c.until?Math.max(0,Math.round((Number(c.until)-Date.now())/60000))+' min':'Unknown'}));
b.appendChild(btn('Pitch camp',function(){act('start');}));
b.appendChild(btn('Light fire',function(){act('fire');}));
b.appendChild(btn('Build shelter',function(){act('shelter');}));
b.appendChild(btn('Make bed',function(){act('bed');}));
b.appendChild(btn('Strike camp',function(){act('strike');}));
return b;
}
function energy(){
var E=Number(body().E)||0,cap=Number(constants().STORE_CAP)||1;
return {E:E,cap:cap,pct:Math.max(0,Math.min(100,E/cap*100))};
}
function foodTab(){
var b=el('div','cmp-panel'),e=energy(),foods=obj(constants().FOOD),inv=dict(kit().items);
b.appendChild(el('b',null,'Energy'));
b.appendChild(el('div','cmp-muted',Math.round(e.E)+' / '+e.cap+' kJ'));
var meter=el('div','cmp-meter');var fill=el('div','cmp-fill');fill.style.width=e.pct+'%';meter.appendChild(fill);b.appendChild(meter);
keys(foods).forEach(function(id){
var f=obj(foods[id]),c=el('div','cmp-card');
c.appendChild(el('b',null,name(id,f)));
c.appendChild(el('div','cmp-muted','Carried: '+String(inv[id]||dict(kit().mats)[id]||0)+(f.kj==null?'':' · '+f.kj+' kJ')));
var n=countField();c.appendChild(n);
c.appendChild(btn('Eat',function(){other('eat',{id:id,n:Math.max(1,Number(n.value)||1)});}));
c.appendChild(btn('Cook',function(){other('cook',{id:id,n:Math.max(1,Number(n.value)||1)});}));
b.appendChild(c);
});
b.appendChild(el('b',null,'Forage'));
[['berries','Gather berries'],['wood','Gather wood'],['game','Hunt game']].forEach(function(x){
var row=el('div','cmp-row'),n=countField();row.appendChild(el('span',null,x[1]));row.appendChild(n);row.appendChild(btn('Forage',function(){other('forage',{how:x[0],kg:Math.max(1,Number(n.value)||1)});}));b.appendChild(row);
});
return b;
}
function makeTab(){
var b=el('div','cmp-panel'),items=obj(constants().MAKE);
keys(items).forEach(function(id){
var v=obj(items[id]),c=el('div','cmp-card');
c.appendChild(el('b',null,name(id,v)));
if(v.description)c.appendChild(el('div','cmp-muted',v.description));
c.appendChild(btn('Make',function(){act('make',{id:id});}));
b.appendChild(c);
});
if(!keys(items).length)b.appendChild(el('p','cmp-muted','No craft recipes available.'));
return b;
}
function render(){
var p=el('div','cmp-panel');p.id=rootId;
p.appendChild(tab==='food'?foodTab():tab==='make'?makeTab():campTab());
var tabs=[['camp','Camp','',function(){tab='camp';render();}],['food','Food','',function(){tab='food';render();}],['make','Make','',function(){tab='make';render();}]];
UI().openPanel('camp','Camp',tabs,tab,p);
}
function open(){style();tab='camp';render();}
async function gather(){var p=pos();var r=await call('woodGather',p);if(r&&r.kg!=null)toast('+'+r.kg+' kg deadwood'+(r.left>0.1?' · '+r.left+' kg left here':' · that was the last of it'),'win');}
async function forage(x,z){var p=pos();var r=await call('forage',{x:x!=null?x:p.x,z:z!=null?z:p.z});if(!r)return;if(r.found)toast('+'+r.found.n+' '+r.found.name+' · '+r.found.kJ+' kJ','win');else toast(r.why||'Nothing here.');}
window.ELY_CAMPUI={open:open,gather:gather,forage:forage};
function hudTick(){
var hud=document.getElementById('hud');if(!hud||hud.hidden)return;
var menu=hud.querySelector('.h-menu');
if(menu&&!menu.querySelector('.h-btn.camp'))menu.append(h('button',{class:'h-btn camp',title:'Camp (B)',onclick:open},h('span',null,'⌂'),h('small',null,'Camp')));
var chip=hud.querySelector('.h-camp');
if(!chip){chip=el('div','h-camp');chip.style.cssText='position:fixed;left:18px;top:124px;z-index:20;padding:6px 10px;background:rgba(15,23,25,.85);color:#fff;border-radius:7px;font-size:12px;';hud.appendChild(chip);}
var b=body(),t=b.core!=null?Number(b.core):b.T!=null?Number(b.T):null;
var E=energy(),warm=t==null?'':(t<36?'cold':t>38?'warm':'comfortable')+' · ';
chip.hidden=body().E==null&&t==null;chip.textContent=warm+(body().E==null?'':'Energy '+Math.round(E.pct)+'%');
}
function typing(e){var t=e.target;return t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable);}
if(!window.__elyCampKeys){
window.__elyCampKeys=true;
document.addEventListener('keydown',function(e){if(typing(e))return;if(String(e.key||'').toLowerCase()==='b'){e.preventDefault();open();}});
}
style();
if(!window.__elyCampHud){window.__elyCampHud=true;setInterval(hudTick,1000);}
})();
