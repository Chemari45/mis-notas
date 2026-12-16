'use strict';
/* Entrelíneas · núcleo: utilidades, base de datos local, estado, ventanas */
const VERSION='0.1.0';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const nf=n=>(n||0).toLocaleString('es-ES');
const STAT=['','Borrador','Revisión','Final'];
const TPL={
  character:{label:'Personaje',plural:'Personajes',icon:'user',fields:['Rol en la historia','Edad','Aspecto físico','Personalidad','Qué quiere (motivación)','Miedo o herida','Conflicto principal','Pasado','Relaciones','Arco de transformación','Voz y manera de hablar']},
  place:{label:'Lugar',plural:'Lugares',icon:'pin',fields:['Tipo de lugar','Descripción','Atmósfera y sentidos','Época o momento','Importancia en la historia','Detalles que se repiten']},
  object:{label:'Objeto o símbolo',plural:'Objetos',icon:'gem',fields:['Descripción','Qué significa','Quién lo tiene','Dónde aparece']},
  note:{label:'Ficha libre',plural:'Fichas',icon:'file',fields:['Resumen']}
};
const tplIcon=it=>it.kind==='folder'?'folder':(it.tpl&&TPL[it.tpl]?TPL[it.tpl].icon:'file');
const mkFields=tpl=>(TPL[tpl]?TPL[tpl].fields:[]).map(l=>({id:uid(),label:l,value:''}));

function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const k in attrs||{}){
    const v=attrs[k];if(v==null||v===false)continue;
    if(k==='class')e.className=v;
    else if(k==='html')e.innerHTML=v;
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='value')e.value=v;
    else if(k==='checked')e.checked=true;
    else e.setAttribute(k,v===true?'':v);
  }
  for(const c of kids.flat(2)){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c))}
  return e;
}

const ICON={
  menu:'<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  more:'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  folder:'<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  plus:'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  right:'<polyline points="9 18 15 12 9 6"/>',
  down:'<polyline points="6 9 12 15 18 9"/>',
  spark:'<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  up:'<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  dn:'<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  check:'<polyline points="20 6 9 17 4 12"/>',
  x:'<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  panel:'<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/>',
  undo:'<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  redo:'<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  move:'<polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>',
  restore:'<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  gear:'<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  pin:'<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  gem:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
  left:'<polyline points="15 18 9 12 15 6"/>',
  expand:'<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
};
const ico=(n,s=20)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]||''}</svg>`;
const iconBtn=(n,label,fn,cls='ib',size=20)=>h('button',{class:cls,html:ico(n,size),'aria-label':label,title:label,onclick:fn});

/* ---------- preferencias (por dispositivo) ---------- */
const Pref={
  get(k,d){try{const v=localStorage.getItem('en_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem('en_'+k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem('en_'+k)}catch(e){}}
};

/* ---------- base de datos local (IndexedDB) ---------- */
const DB={
  open(){
    if(this._p)return this._p;
    this._p=new Promise((res,rej)=>{
      const r=indexedDB.open('entrelineas',1);
      r.onupgradeneeded=()=>{
        const d=r.result;
        d.createObjectStore('projects',{keyPath:'id'});
        d.createObjectStore('items',{keyPath:'id'}).createIndex('project','project');
        d.createObjectStore('snaps',{keyPath:'id'}).createIndex('item','item');
      };
      r.onsuccess=()=>res(r.result);
      r.onerror=()=>rej(r.error);
    });
    return this._p;
  },
  async tx(store,mode,fn){
    const d=await this.open();
    return new Promise((res,rej)=>{
      const t=d.transaction(store,mode);
      let out;const q=fn(t.objectStore(store));
      if(q&&'onsuccess' in q)q.onsuccess=()=>{out=q.result};
      t.oncomplete=()=>res(out);
      t.onerror=()=>rej(t.error);
      t.onabort=()=>rej(t.error);
    });
  },
  get:(s,k)=>DB.tx(s,'readonly',o=>o.get(k)),
  put:(s,v)=>DB.tx(s,'readwrite',o=>o.put(v)),
  del:(s,k)=>DB.tx(s,'readwrite',o=>o.delete(k)),
  all:s=>DB.tx(s,'readonly',o=>o.getAll()),
  by:(s,i,k)=>DB.tx(s,'readonly',o=>o.index(i).getAll(k)),
  putMany:(s,arr)=>arr.length?DB.tx(s,'readwrite',o=>{arr.forEach(v=>o.put(v))}):Promise.resolve(),
  delMany:(s,ids)=>ids.length?DB.tx(s,'readwrite',o=>{ids.forEach(k=>o.delete(k))}):Promise.resolve(),
};

/* ---------- estado ---------- */
const S={projects:[],p:null,items:[],map:new Map(),sel:null,view:'edit',
  ui:{binder:innerWidth>=1000,side:'',focus:false}};
const byId=id=>S.map.get(id);
const reindex=()=>{S.map=new Map(S.items.map(i=>[i.id,i]))};
const wide=()=>innerWidth>=1000;

function kids(parent,section){
  return S.items.filter(i=>!i.trashed&&i.parent===parent&&(parent!==null||i.section===section)).sort((a,b)=>a.order-b.order);
}
function secOf(it){return it.section}
function desc(id){
  const out=[];const walk=p=>{for(const c of S.items.filter(i=>i.parent===p)){out.push(c);walk(c.id)}};
  walk(id);return out;
}
function treeOrder(section,parent=null,depth=0,out=[]){
  for(const c of kids(parent,section)){out.push({it:c,depth});if(c.kind==='folder')treeOrder(section,c.id,depth+1,out)}
  return out;
}
function isInside(id,ancestorId){
  let c=byId(id);
  while(c){if(c.id===ancestorId)return true;c=c.parent?byId(c.parent):null}
  return false;
}
function countWords(t){const m=(t||'').match(/[^\s]+/g);return m?m.length:0}
function totalWords(section='ms'){
  return S.items.reduce((a,i)=>a+(!i.trashed&&i.section===section?(i.words||0):0),0);
}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function ensureDay(){
  const p=S.p;if(!p)return;
  if(!p.day||p.day.d!==today()){p.day={d:today(),base:totalWords('ms')};DB.put('projects',p)}
}
function wordsToday(){ensureDay();return totalWords('ms')-S.p.day.base}
const fmtDate=ts=>new Date(ts).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

function newItemObj(kind,section,parent,title,tpl){
  const sib=kids(parent,section);
  return {id:uid(),project:S.p.id,parent,section,kind,title,html:'',synopsis:'',notes:'',status:'',
    tpl:tpl||null,fields:tpl?mkFields(tpl):[],img:'',links:[],
    order:sib.length?sib[sib.length-1].order+1:0,words:0,created:Date.now(),updated:Date.now(),include:true,open:true,trashed:false};
}
function saveItem(it){it.updated=Date.now();return DB.put('items',it)}
function touchProject(){S.p.updated=Date.now();return DB.put('projects',S.p)}
function renumber(list){const ch=[];list.forEach((c,i)=>{if(c.order!==i){c.order=i;ch.push(c)}});return DB.putMany('items',ch)}

/* ---------- ventanas ---------- */
function modal(title,body,buttons=[{t:'Cerrar'}],opts={}){
  const dlg=h('dialog',{class:'modal'+(opts.cls?' '+opts.cls:'')});
  const close=()=>{try{dlg.close()}catch(e){}};
  dlg.addEventListener('close',()=>{dlg.remove();opts.onclose&&opts.onclose()});
  dlg.addEventListener('mousedown',e=>{if(e.target===dlg)dlg._bd=true});
  dlg.addEventListener('click',e=>{if(e.target===dlg&&dlg._bd&&!opts.sticky)close();dlg._bd=false});
  const foot=h('div',{class:'mf'},buttons.map(b=>h('button',{class:'btn '+(b.cls||''),onclick:async()=>{
    if(b.fn){const r=await b.fn();if(r===false)return}
    close();
  }},b.t)));
  dlg.append(h('div',{class:'mc'},
    h('div',{class:'mh'},h('h2',{},title),iconBtn('x','Cerrar',close)),
    h('div',{class:'mb'},body),
    buttons.length?foot:null));
  document.body.append(dlg);dlg.showModal();
  return {dlg,close};
}
function sheet(title,opts){
  const dlg=h('dialog',{class:'sheet'});
  const close=()=>{try{dlg.close()}catch(e){}};
  dlg.addEventListener('close',()=>dlg.remove());
  dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
  dlg.append(h('div',{class:'sc'},
    title?h('div',{class:'sh'},title):null,
    opts.filter(Boolean).map(o=>h('button',{class:'so '+(o.cls||''),onclick:()=>{close();o.fn&&o.fn()}},
      o.i?h('span',{html:ico(o.i,18)}):null,o.t))));
  document.body.append(dlg);dlg.showModal();
}
function ask(msg,ok='Aceptar',danger=false){
  return new Promise(res=>{
    let done=false;const fin=v=>{if(!done){done=true;res(v)}};
    modal('Confirmar',h('p',{},msg),[
      {t:'Cancelar',fn:()=>fin(false)},
      {t:ok,cls:danger?'danger':'pri',fn:()=>fin(true)}],{onclose:()=>fin(false)});
  });
}
function askText(title,value='',placeholder='',multiline=false){
  return new Promise(res=>{
    let done=false;const fin=v=>{if(!done){done=true;res(v)}};
    const inp=multiline?h('textarea',{class:'fld',rows:5,placeholder,value}):h('input',{class:'fld',type:'text',placeholder,value});
    const m=modal(title,inp,[
      {t:'Cancelar',fn:()=>fin(null)},
      {t:'Aceptar',cls:'pri',fn:()=>fin(inp.value.trim())}],{onclose:()=>fin(null)});
    if(!multiline)inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();fin(inp.value.trim());m.close()}});
    setTimeout(()=>{inp.focus();inp.select&&inp.select()},30);
  });
}
let toastT;
function toast(msg,act,fn){
  let t=$('#toast');
  if(!t){t=h('div',{id:'toast',role:'status'});document.body.append(t)}
  t.innerHTML='';t.append(h('span',{},msg));
  if(act)t.append(h('button',{onclick:()=>{t.classList.remove('on');fn&&fn()}},act));
  t.classList.add('on');clearTimeout(toastT);
  toastT=setTimeout(()=>t.classList.remove('on'),act?7000:2800);
}
function download(blob,name){
  const a=h('a',{href:URL.createObjectURL(blob),download:name});
  document.body.append(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}
function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}

/* ---------- fichas: utilidades ---------- */
function appearsIn(id){return S.items.filter(i=>!i.trashed&&i.section==='ms'&&(i.links||[]).includes(id))}
function linkedOf(it){return (it.links||[]).map(byId).filter(x=>x&&!x.trashed)}
function subtitleOf(it){
  const f=(it.fields||[]).find(x=>(x.value||'').trim());
  return f?(f.value.trim().split('\n')[0].slice(0,90)):'';
}
function hue(s){let n=0;for(const ch of s||'?')n=(n*31+ch.charCodeAt(0))%360;return n}
function avatar(it,size=40){
  const d=h('span',{class:'av',style:`width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px`});
  if(it.img){d.style.backgroundImage=`url(${it.img})`;d.classList.add('ph')}
  else{d.textContent=(it.title||'?').trim().charAt(0).toUpperCase();d.style.background=`hsl(${hue(it.title)} 35% 45%)`}
  return d;
}
function resizeImage(file,max=480){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      const k=Math.min(1,max/Math.max(img.width,img.height));
      const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      URL.revokeObjectURL(url);res(cv.toDataURL('image/jpeg',.82));
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('imagen'))};
    img.src=url;
  });
}
const _later=new Map();
function saveLater(it,ms=450){clearTimeout(_later.get(it.id));_later.set(it.id,setTimeout(()=>saveItem(it),ms))}
