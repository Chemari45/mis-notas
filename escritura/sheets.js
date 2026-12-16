'use strict';
/* Fichas de personajes, lugares y objetos: campos editables, foto y vínculos con las escenas */

function autosize(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight+2,600)+'px'}

function chip(it,onremove){
  const c=h('span',{class:'chip'},
    h('button',{class:'chipb',title:'Abrir '+(it.title||''),onclick:()=>{flushSave();S.sel=it.id;S.view='edit';render()}},
      avatar(it,18),h('span',{},it.title||'Sin título')));
  if(onremove)c.append(h('button',{class:'chipx',html:ico('x',12),'aria-label':'Quitar',onclick:onremove}));
  return c;
}

/* ficha completa (foto + campos + aparece en) que se coloca encima de las notas libres */
function sheetView(it){
  const wrap=h('div',{class:'sheetv'});
  const tpl=TPL[it.tpl];
  /* cabecera: foto y datos básicos */
  const av=h('div',{class:'avbig'});
  const paintAv=()=>{
    av.innerHTML='';av.append(avatar(it,96));
    av.append(h('button',{class:'avedit',html:ico('camera',16),'aria-label':it.img?'Cambiar foto':'Añadir foto',onclick:pickPhoto}));
  };
  const pickPhoto=()=>{
    const inp=h('input',{type:'file',accept:'image/*',style:'display:none'});
    inp.onchange=async()=>{
      const f=inp.files[0];inp.remove();if(!f)return;
      try{it.img=await resizeImage(f);await saveItem(it);paintAv();renderBinder()}catch(e){toast('No se pudo leer la imagen')}
    };
    document.body.append(inp);inp.click();
  };
  paintAv();
  const meta=h('div',{class:'shmeta'},
    h('span',{class:'tplbadge',html:ico(tpl.icon,14)+' '+tpl.label}),
    it.img?h('button',{class:'lnk sm',onclick:async()=>{it.img='';await saveItem(it);paintAv()}},'Quitar foto'):null);
  wrap.append(h('div',{class:'shhead'},av,meta));
  /* campos */
  const list=h('div',{class:'flist'});
  const drawFields=()=>{
    list.innerHTML='';
    for(const f of it.fields){
      const ta=h('textarea',{class:'fv',rows:1,placeholder:'…','aria-label':f.label});ta.value=f.value||'';
      ta.addEventListener('input',()=>{f.value=ta.value;autosize(ta);saveLater(it)});
      list.append(h('div',{class:'frow'},
        h('div',{class:'fl'},
          h('button',{class:'fln',title:'Cambiar el nombre del campo',onclick:async()=>{
            const t=await askText('Nombre del campo',f.label);if(!t)return;f.label=t;await saveItem(it);drawFields()}},f.label),
          h('button',{class:'fx',html:ico('x',14),'aria-label':'Quitar el campo '+f.label,title:'Quitar campo',onclick:async()=>{
            if((f.value||'').trim()&&!await ask('Se borrará el campo «'+f.label+'» y lo que has escrito en él.','Borrar',true))return;
            it.fields=it.fields.filter(x=>x!==f);await saveItem(it);drawFields()}})),
        ta));
    }
    requestAnimationFrame(()=>$$('textarea.fv',list).forEach(autosize));
  };
  drawFields();
  wrap.append(list,
    h('div',{class:'fadd'},
      h('button',{class:'btn sm',onclick:async()=>{
        const t=await askText('Nuevo campo','','Ej.: Color de ojos, Secreto, Cómo huele…');if(!t)return;
        it.fields.push({id:uid(),label:t,value:''});await saveItem(it);drawFields();
        setTimeout(()=>{const ts=$$('textarea.fv',list);ts[ts.length-1]&&ts[ts.length-1].focus()},50)}},'+ Añadir campo'),
      h('button',{class:'btn sm',onclick:()=>restoreFields(it,drawFields)},'Recuperar campos de la plantilla')));
  /* escenas donde aparece */
  const apps=appearsIn(it.id);
  wrap.append(h('div',{class:'lb'},'Aparece en'),
    apps.length?h('div',{class:'chips'},apps.map(s=>h('button',{class:'chip sc',onclick:()=>{flushSave();S.sel=s.id;S.view='edit';render()}},
      h('span',{html:ico('file',13)}),s.title||'Sin título'))):
    h('p',{class:'hint'},'Aún no está vinculado a ninguna escena. Hazlo desde la escena, con «+ Personaje o lugar».'));
  wrap.append(h('div',{class:'lb'},'Notas libres'));
  return wrap;
}
async function restoreFields(it,redraw){
  const have=new Set(it.fields.map(f=>f.label));
  const miss=TPL[it.tpl].fields.filter(l=>!have.has(l));
  if(!miss.length){toast('Ya tiene todos los campos de la plantilla');return}
  miss.forEach(l=>it.fields.push({id:uid(),label:l,value:''}));
  await saveItem(it);redraw();toast('Se han añadido '+miss.length+' campo(s)');
}

/* fila de personajes y lugares vinculados a una escena */
function linksRow(it){
  const row=h('div',{class:'links'});
  const draw=()=>{
    row.innerHTML='';
    for(const x of linkedOf(it))row.append(chip(x,async()=>{it.links=it.links.filter(i=>i!==x.id);await saveItem(it);draw()}));
    row.append(h('button',{class:'chipadd',onclick:()=>pickLinks(it,draw)},'+ Personaje o lugar'));
  };
  draw();return row;
}
function pickLinks(it,done){
  const all=S.items.filter(i=>!i.trashed&&i.section==='fi'&&i.kind==='text'&&i.tpl);
  if(!all.length){toast('Primero crea una ficha en «Fichas y notas»');return}
  const sel=new Set(it.links||[]);
  const body=h('div',{class:'picker'});
  for(const t of ['character','place','object','note']){
    const grp=all.filter(i=>i.tpl===t);if(!grp.length)continue;
    body.append(h('div',{class:'lb'},TPL[t].plural));
    for(const x of grp){
      const cb=h('input',{type:'checkbox'});cb.checked=sel.has(x.id);
      cb.addEventListener('change',()=>{cb.checked?sel.add(x.id):sel.delete(x.id)});
      body.append(h('label',{class:'pk'},cb,avatar(x,28),h('span',{},x.title||'Sin título')));
    }
  }
  modal('En esta escena aparecen…',body,[{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{
    it.links=[...sel];await saveItem(it);done&&done();renderBinder()}}]);
}
