'use strict';
/* Archivador: árbol de carpetas y escenas, mover, duplicar, papelera */

function selectItem(id,opts={}){
  flushSave();
  S.sel=id;Pref.set('sel_'+S.p.id,id);S.ai.selText='';
  const it=byId(id);
  if(it&&it.kind==='text'&&(S.view==='board'||S.view==='plot'))S.view='edit';
  if(!wide()&&it&&it.kind==='text')S.ui.binder=false;
  render();
}

function binderRow(it,depth){
  const isF=it.kind==='folder',open=it.open!==false;
  const row=h('div',{class:'row'+(S.sel===it.id?' sel':''),style:`padding-left:${6+depth*16}px`,draggable:wide()?'true':null,'data-id':it.id});
  const parts=[
    isF?h('button',{class:'tg',html:ico(open?'down':'right',16),'aria-label':open?'Plegar':'Desplegar',
      onclick:e=>{e.stopPropagation();it.open=!open;saveItem(it);renderBinder()}}):h('span',{class:'tg'}),
    h('span',{class:'ri',html:ico(tplIcon(it),16)}),
    h('span',{class:'rt'},it.title||'Sin título'),
    it.status?h('span',{class:'dot s'+STAT.indexOf(it.status),title:it.status}):null,
    isF&&!open&&kids(it.id,it.section).length?h('span',{class:'rn'},String(kids(it.id,it.section).length)):null,
    h('button',{class:'rm',html:ico('more',16),'aria-label':'Acciones de '+(it.title||'elemento'),
      onclick:e=>{e.stopPropagation();itemMenu(it)}})];
  row.append(...parts.filter(Boolean));
  row.addEventListener('click',()=>selectItem(it.id,{keepDrawer:true}));
  row.addEventListener('dblclick',()=>{if(wide())selectItem(it.id)});
  if(wide()){
    row.addEventListener('dragstart',e=>{S.drag=it.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',it.id)});
    row.addEventListener('dragend',()=>{S.drag=null;$$('.dz').forEach(x=>x.classList.remove('dz','dz-b','dz-a','dz-i'))});
    row.addEventListener('dragover',e=>{
      if(!S.drag||S.drag===it.id||isInside(it.id,S.drag))return;
      e.preventDefault();
      const r=row.getBoundingClientRect(),y=(e.clientY-r.top)/r.height;
      const z=isF&&y>.28&&y<.72?'i':(y<.5?'b':'a');
      row.classList.remove('dz-b','dz-a','dz-i');row.classList.add('dz','dz-'+z);row._z=z;
    });
    row.addEventListener('dragleave',()=>row.classList.remove('dz','dz-b','dz-a','dz-i'));
    row.addEventListener('drop',e=>{
      e.preventDefault();const id=S.drag;S.drag=null;
      row.classList.remove('dz','dz-b','dz-a','dz-i');
      if(!id||id===it.id||isInside(it.id,id))return;
      const z=row._z||'a';
      if(z==='i')moveItem(id,it.id,it.section,kids(it.id,it.section).length);
      else{
        const sib=kids(it.parent,it.section),idx=sib.findIndex(s=>s.id===it.id);
        moveItem(id,it.parent,it.section,z==='b'?idx:idx+1);
      }
    });
  }
  return row;
}

function renderBinder(){
  const el=$('#binder');if(!el)return;
  el.innerHTML='';
  el.append(h('div',{class:'bh'},
    h('div',{class:'bpn'},S.p.name),
    iconBtn('search','Buscar en el proyecto',openSearch,'ib sm')));
  for(const [sec,label] of [['ms','Manuscrito'],['fi','Fichas y notas']]){
    const words=sec==='ms'?totalWords('ms'):0;
    el.append(h('div',{class:'bsec'},
      h('span',{},label,sec==='ms'?h('small',{},' · '+nf(words)+' pal.'):null),
      iconBtn('plus','Añadir a '+label,()=>addMenu(sec,null),'ib sm')));
    const list=h('div',{class:'blist'});
    for(const {it,depth} of treeOrder(sec))list.append(binderRow(it,depth));
    if(!kids(null,sec).length)list.append(h('div',{class:'bempty'},'Vacío. Pulsa + para añadir.'));
    el.append(list);
  }
  const trashed=S.items.filter(i=>i.trashed&&!(i.parent&&byId(i.parent)&&byId(i.parent).trashed));
  const tr=h('div',{class:'bsec'+(S.ui.trash?' open':''),onclick:()=>{S.ui.trash=!S.ui.trash;renderBinder()},style:'cursor:pointer'},
    h('span',{},'Papelera',h('small',{},trashed.length?' · '+trashed.length:'')),
    h('span',{html:ico(S.ui.trash?'down':'right',16)}));
  el.append(tr);
  if(S.ui.trash){
    const list=h('div',{class:'blist'});
    for(const it of trashed)list.append(h('div',{class:'row trashrow'},
      h('span',{class:'ri',html:ico(it.kind==='folder'?'folder':'file',16)}),
      h('span',{class:'rt'},it.title||'Sin título'),
      iconBtn('restore','Recuperar',()=>restoreItem(it),'ib sm'),
      iconBtn('trash','Borrar para siempre',()=>purgeItem(it),'ib sm')));
    if(!trashed.length)list.append(h('div',{class:'bempty'},'La papelera está vacía.'));
    else list.append(h('button',{class:'btn sm',style:'margin:6px 10px',onclick:emptyTrash},'Vaciar papelera'));
    el.append(list);
  }
}

/* ---------- altas ---------- */
function addMenu(section,parent){
  if(section==='fi')return sheet('Añadir a fichas y notas',[
    {t:'Personaje',i:'user',fn:()=>createItem('text','fi',parent,null,null,'character')},
    {t:'Lugar',i:'pin',fn:()=>createItem('text','fi',parent,null,null,'place')},
    {t:'Objeto o símbolo',i:'gem',fn:()=>createItem('text','fi',parent,null,null,'object')},
    {t:'Ficha libre',i:'file',fn:()=>createItem('text','fi',parent,null,null,'note')},
    {t:'Carpeta',i:'folder',fn:()=>createItem('folder','fi',parent)}]);
  sheet('Añadir',[
    {t:'Nueva escena (texto)',i:'file',fn:()=>createItem('text',section,parent)},
    {t:'Nueva carpeta'+(section==='ms'?' (capítulo)':''),i:'folder',fn:()=>createItem('folder',section,parent)}]);
}
async function createItem(kind,section,parent,title,at,tpl){
  flushSave();
  const base=kind==='folder'?(section==='ms'?'Capítulo ':'Carpeta '):(tpl?'Nuevo '+TPL[tpl].label.toLowerCase()+' ':(section==='ms'?'Escena ':'Ficha '));
  const n=S.items.filter(i=>!i.trashed&&i.kind===kind&&i.section===section&&(!tpl||i.tpl===tpl)).length+1;
  const it=newItemObj(kind,section,parent,title||(tpl?base.trim():base+n),tpl);
  if(at!=null){
    const sib=kids(parent,section);sib.splice(at,0,it);
    await DB.put('items',it);S.items.push(it);reindex();await renumber(sib);
  }else{S.items.push(it);reindex();await DB.put('items',it)}
  if(parent){const p=byId(parent);if(p&&p.open===false){p.open=true;saveItem(p)}}
  S.sel=it.id;Pref.set('sel_'+S.p.id,it.id);
  if(kind==='text')S.view='edit';
  if(!wide())S.ui.binder=false;
  render();
  if(kind==='text'&&S.view==='edit')setTimeout(()=>{const t=$('#itTitle');if(t){t.focus();t.select()}},60);
}
function quickAdd(kind){
  const sel=S.sel&&byId(S.sel);
  let section='ms',parent=null,at=null;
  if(sel&&sel.section==='fi'&&kind==='text'){return addMenu('fi',sel.kind==='folder'?sel.id:sel.parent)}
  if(sel){
    section=sel.section;
    if(sel.kind==='folder'&&kind!=='folder'){parent=sel.id}
    else{parent=sel.parent;const sib=kids(parent,section);at=sib.findIndex(s=>s.id===sel.id)+1}
  }
  createItem(kind,section,parent,null,at);
}

/* ---------- menú de un elemento ---------- */
function itemMenu(it){
  const isF=it.kind==='folder';
  sheet(it.title||'Sin título',[
    isF?{t:'Añadir escena dentro',i:'file',fn:()=>createItem('text',it.section,it.id)}:null,
    isF?{t:'Añadir carpeta dentro',i:'folder',fn:()=>createItem('folder',it.section,it.id)}:null,
    {t:'Cambiar título',i:'edit',fn:()=>renameItem(it)},
    {t:'Subir',i:'up',fn:()=>shift(it,-1)},
    {t:'Bajar',i:'dn',fn:()=>shift(it,1)},
    {t:'Mover a…',i:'move',fn:()=>moveDialog(it)},
    {t:'Duplicar',i:'copy',fn:()=>duplicateItem(it)},
    {t:'Enviar a la papelera',i:'trash',cls:'danger',fn:()=>trashItem(it)}]);
}
async function renameItem(it){
  const t=await askText('Título',it.title);
  if(t==null||t==='')return;
  it.title=t;await saveItem(it);render();
}
async function shift(it,d){
  const sib=kids(it.parent,it.section),i=sib.findIndex(s=>s.id===it.id),j=i+d;
  if(j<0||j>=sib.length)return;
  sib.splice(j,0,sib.splice(i,1)[0]);
  await renumber(sib);render();
}
async function moveItem(id,parent,section,index){
  flushSave();
  const it=byId(id);if(!it)return;
  if(parent&&(parent===id||isInside(parent,id)))return;
  const oldSib=kids(it.parent,it.section).filter(s=>s.id!==id);
  const changed=new Set([it]);
  it.parent=parent;
  if(it.section!==section){it.section=section;desc(id).forEach(d=>{d.section=section;changed.add(d)})}
  const sib=kids(parent,section).filter(s=>s.id!==id);
  sib.splice(Math.min(index,sib.length),0,it);
  sib.forEach((c,i)=>{if(c.order!==i){c.order=i;changed.add(c)}});
  oldSib.forEach((c,i)=>{if(c.order!==i){c.order=i;changed.add(c)}});
  await DB.putMany('items',[...changed]);
  if(parent){const p=byId(parent);if(p&&p.open===false){p.open=true;saveItem(p)}}
  render();
}
function moveDialog(it){
  const body=h('div',{class:'mvlist'});
  const m=modal('Mover «'+(it.title||'Sin título')+'» a…',body,[{t:'Cancelar'}]);
  for(const [sec,label] of [['ms','Manuscrito (raíz)'],['fi','Fichas y notas (raíz)']]){
    body.append(h('button',{class:'so',onclick:()=>{m.close();moveItem(it.id,null,sec,kids(null,sec).length)}},label));
    for(const {it:f,depth} of treeOrder(sec)){
      if(f.kind!=='folder'||f.id===it.id||isInside(f.id,it.id))continue;
      body.append(h('button',{class:'so',style:`padding-left:${16+(depth+1)*16}px`,
        onclick:()=>{m.close();moveItem(it.id,f.id,sec,kids(f.id,sec).length)}},h('span',{html:ico('folder',16)}),f.title||'Sin título'));
    }
  }
}
async function duplicateItem(it){
  flushSave();
  const copies=[];
  const clone=(src,parent,title)=>{
    const c={...src,id:uid(),parent,title:title||src.title,created:Date.now(),updated:Date.now(),
      fields:(src.fields||[]).map(f=>({...f,id:uid()})),links:[...(src.links||[])]};
    copies.push(c);
    return c;
  };
  const root=clone(it,it.parent,(it.title||'Sin título')+' (copia)');
  const walk=(srcId,newId)=>{for(const k of S.items.filter(i=>i.parent===srcId&&!i.trashed)){const c=clone(k,newId);walk(k.id,c.id)}};
  walk(it.id,root.id);
  S.items.push(...copies);reindex();
  const sib=kids(it.parent,it.section);
  const from=sib.findIndex(s=>s.id===root.id);sib.splice(from,1);
  sib.splice(sib.findIndex(s=>s.id===it.id)+1,0,root);
  await DB.putMany('items',copies);await renumber(sib);
  S.sel=root.id;render();toast('Duplicado');
}

/* ---------- papelera ---------- */
async function trashItem(it){
  flushSave();
  const all=[it,...desc(it.id)];
  all.forEach(x=>x.trashed=true);
  await DB.putMany('items',all);
  if(S.sel&&all.some(x=>x.id===S.sel)){
    const first=treeOrder('ms').find(x=>x.it.kind==='text');
    S.sel=first?first.it.id:null;
  }
  render();
  toast('«'+(it.title||'Sin título')+'» en la papelera','Deshacer',()=>restoreItem(it));
}
async function restoreItem(it){
  const all=[it,...desc(it.id)];
  all.forEach(x=>x.trashed=false);
  const p=it.parent&&byId(it.parent);
  if(p&&p.trashed){it.parent=null}
  const sib=kids(it.parent,it.section);
  it.order=sib.length;
  await DB.putMany('items',all);render();
}
async function purgeItem(it){
  if(!await ask('¿Borrar «'+(it.title||'Sin título')+'» para siempre? No se puede deshacer.','Borrar',true))return;
  await purge([it,...desc(it.id)]);render();
}
async function purge(all){
  const ids=all.map(x=>x.id);
  const snaps=(await DB.all('snaps')).filter(s=>ids.includes(s.item)).map(s=>s.id);
  await DB.delMany('items',ids);await DB.delMany('snaps',snaps);
  S.items=S.items.filter(i=>!ids.includes(i.id));reindex();
}
async function emptyTrash(){
  const all=S.items.filter(i=>i.trashed);
  if(!all.length)return;
  if(!await ask('¿Vaciar la papelera? Se borrarán '+all.length+' elemento(s) para siempre.','Vaciar',true))return;
  await purge(all);render();
}
