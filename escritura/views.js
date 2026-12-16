'use strict';
/* Vistas: tablero, esquema, inspector, instantáneas, búsqueda, objetivos, ajustes, inicio */

function ctxContainer(){
  const it=S.sel&&byId(S.sel);
  if(it&&it.kind==='folder')return {id:it.id,section:it.section,title:it.title||'Sin título'};
  if(it)return it.parent?{id:it.parent,section:it.section,title:byId(it.parent).title||'Sin título'}:{id:null,section:it.section,title:it.section==='ms'?'Manuscrito':'Fichas y notas'};
  return {id:null,section:'ms',title:'Manuscrito'};
}

function renderBoard(box){
  const c=ctxContainer();
  if(c.section==='fi')return renderFichaBoard(box,c);
  const list=kids(c.id,c.section);
  const head=h('div',{class:'vh'},h('h2',{},'Tablero · '+c.title),
    h('button',{class:'btn sm',onclick:()=>createItem('text',c.section,c.id)},'+ Escena'),
    h('button',{class:'btn sm',onclick:()=>createItem('folder',c.section,c.id)},'+ Carpeta'));
  const grid=h('div',{class:'cork'});
  if(!list.length)grid.append(h('div',{class:'empty-state'},h('p',{},'Esta carpeta está vacía. Añade una escena para empezar.')));
  list.forEach((it,i)=>{
    const syn=h('textarea',{class:'syn',rows:4,placeholder:'Sinopsis: qué pasa en esta escena…','aria-label':'Sinopsis de '+(it.title||'')},it.synopsis||'');
    syn.value=it.synopsis||'';
    syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
    const card=h('div',{class:'card'+(it.kind==='folder'?' fold':'')},
      h('div',{class:'ch'},
        h('button',{class:'ct',onclick:()=>{S.sel=it.id;if(it.kind==='text')S.view='edit';render()}},
          h('span',{html:ico(it.kind==='folder'?'folder':'file',15)}),it.title||'Sin título'),
        h('div',{class:'cm'},
          iconBtn('up','Subir',()=>shift(it,-1),'ib sm'),
          iconBtn('dn','Bajar',()=>shift(it,1),'ib sm'),
          iconBtn('more','Más acciones',()=>itemMenu(it),'ib sm'))),
      syn,
      h('div',{class:'cf'},
        h('span',{},nf(it.words)+' pal.'),
        h('select',{class:'sel','aria-label':'Estado',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},
          STAT.map(s=>h('option',{value:s},s||'Sin estado')))));
    card.querySelector('select').value=it.status||'';
    grid.append(card);
  });
  box.append(head,grid);
}

function renderOutline(box){
  const c=ctxContainer();
  const rows=[];
  const walk=(p,d)=>{for(const k of kids(p,c.section)){rows.push({it:k,d});if(k.kind==='folder')walk(k.id,d+1)}};
  walk(c.id,0);
  const tbl=h('table',{class:'otl'},
    h('thead',{},h('tr',{},h('th',{},'Título'),h('th',{},'Sinopsis'),h('th',{},'Estado'),h('th',{class:'num'},'Palabras'))));
  const tb=h('tbody');
  if(!rows.length)tb.append(h('tr',{},h('td',{colspan:4},'Nada que mostrar.')));
  for(const {it,d} of rows){
    const syn=h('input',{class:'fld sm',value:it.synopsis||'',placeholder:'—','aria-label':'Sinopsis'});
    syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
    const st=h('select',{class:'sel',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},STAT.map(s=>h('option',{value:s},s||'—')));
    st.value=it.status||'';
    tb.append(h('tr',{},
      h('td',{style:`padding-left:${8+d*16}px`},h('button',{class:'lnk',onclick:()=>{S.sel=it.id;if(it.kind==='text')S.view='edit';render()}},
        h('span',{html:ico(tplIcon(it),14)}),' ',it.title||'Sin título')),
      h('td',{},syn),h('td',{},st),h('td',{class:'num'},nf(it.words))));
  }
  tbl.append(tb);
  box.append(h('div',{class:'vh'},h('h2',{},'Esquema · '+c.title)),h('div',{class:'otlw'},tbl));
}

function renderCenter(){
  const box=$('#center');box.innerHTML='';
  box.className='center v-'+S.view;
  if(S.view==='board')renderBoard(box);
  else if(S.view==='plot')renderPlot(box);
  else if(S.view==='out')renderOutline(box);
  else renderEdit(box);
}

/* ---------- panel lateral: ficha de la escena y Claude ---------- */
function renderSide(){
  const el=$('#side');el.innerHTML='';
  const mode=S.ui.side;
  el.classList.toggle('open',!!mode);
  if(mode==='insp')renderInspector(el);
  else if(mode==='claude')renderClaude(el);
}
function sideHead(title){
  return h('div',{class:'sdh'},h('h2',{},title),iconBtn('x','Cerrar panel',()=>{S.ui.side='';render({keepCenter:true})}));
}
function renderInspector(el){
  const it=byId(S.sel);
  el.append(sideHead('Ficha'));
  if(!it){el.append(h('p',{class:'pad'},'Selecciona una escena.'));return}
  const syn=h('textarea',{class:'fld',rows:5,placeholder:'Resumen de esta escena'});syn.value=it.synopsis||'';
  syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
  const notes=h('textarea',{class:'fld',rows:7,placeholder:'Notas, ideas, dudas…'});notes.value=it.notes||'';
  notes.addEventListener('input',()=>{it.notes=notes.value;saveItem(it)});
  const st=h('select',{class:'fld',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},STAT.map(s=>h('option',{value:s},s||'Sin estado')));st.value=it.status||'';
  const inc=h('input',{type:'checkbox',onchange:e=>{it.include=e.target.checked;saveItem(it)}});inc.checked=it.include!==false;
  el.append(h('div',{class:'pad'},
    h('label',{class:'lb'},'Título'),h('div',{class:'ro'},it.title||'Sin título'),
    h('label',{class:'lb'},'Sinopsis'),syn,
    h('label',{class:'lb'},'Notas'),notes,
    h('label',{class:'lb'},'Estado'),st,
    it.section==='ms'?h('label',{class:'chk'},inc,' Incluir al exportar'):null,
    h('div',{class:'lb'},'Instantáneas'),
    h('p',{class:'hint'},'Guardan una copia del texto para poder volver atrás.'),
    h('button',{class:'btn sm',onclick:()=>takeSnap(it)},'Hacer instantánea ahora'),
    h('div',{id:'snaps',class:'snaps'})));
  loadSnaps(it);
}
async function takeSnap(it,label){
  await flushSave();
  const s={id:uid(),item:it.id,project:S.p.id,ts:Date.now(),html:it.html||'',words:it.words||0,label:label||''};
  await DB.put('snaps',s);
  loadSnaps(it);toast('Instantánea guardada');
}
async function loadSnaps(it){
  const box=$('#snaps');if(!box)return;
  const list=(await DB.by('snaps','item',it.id)).sort((a,b)=>b.ts-a.ts);
  box.innerHTML='';
  if(!list.length){box.append(h('p',{class:'hint'},'Aún no hay ninguna.'));return}
  for(const s of list){
    box.append(h('div',{class:'snap'},
      h('div',{},h('b',{},fmtDate(s.ts)),h('small',{},' · '+nf(s.words)+' pal.'+(s.label?' · '+s.label:''))),
      h('div',{class:'sa'},
        h('button',{class:'btn sm',onclick:()=>viewSnap(s)},'Ver'),
        h('button',{class:'btn sm',onclick:()=>restoreSnap(it,s)},'Restaurar'),
        iconBtn('trash','Borrar instantánea',async()=>{await DB.del('snaps',s.id);loadSnaps(it)},'ib sm'))));
  }
}
function viewSnap(s){
  const d=h('div',{class:'snapview ed'});d.innerHTML=cleanHtml(s.html)||'<p><i>(vacío)</i></p>';
  modal('Instantánea · '+fmtDate(s.ts),d,[{t:'Cerrar'}]);
}
async function restoreSnap(it,s){
  if(!await ask('Se guardará una instantánea del texto actual y se restaurará esta versión.','Restaurar'))return;
  await takeSnap(it,'antes de restaurar');
  it.html=s.html;it.words=countWords(plainOf(s.html));await saveItem(it);
  render();toast('Versión restaurada');
}

/* ---------- búsqueda ---------- */
function openSearch(){
  const inp=h('input',{class:'fld',type:'search',placeholder:'Buscar en títulos, textos, sinopsis y notas…','aria-label':'Buscar'});
  const out=h('div',{class:'results'});
  const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const run=()=>{
    out.innerHTML='';
    const q=norm(inp.value.trim());if(q.length<2)return;
    let n=0;
    for(const it of S.items){
      if(it.trashed)continue;
      const text=it===byId(S.sel)&&$('#ed')?$('#ed').innerText:plainOf(it.html);
      const fields=[['Título',it.title],['Texto',text],['Sinopsis',it.synopsis],['Notas',it.notes],['Ficha',(it.fields||[]).map(f=>f.label+': '+f.value).join(' · ')]];
      for(const [lbl,val] of fields){
        const v=norm(val),i=v.indexOf(q);
        if(i<0)continue;
        const raw=val||'';
        const snip=(i>30?'…':'')+raw.slice(Math.max(0,i-30),i+q.length+50).replace(/\s+/g,' ')+'…';
        out.append(h('button',{class:'res',onclick:()=>{m.close();selectItem(it.id);
          if(lbl==='Texto')setTimeout(()=>{const r=findRange(inp.value.trim())||findRange(inp.value.trim().toLowerCase());r&&selectRange(r)},120)}},
          h('b',{},(it.title||'Sin título')),h('small',{},' · '+lbl),h('div',{class:'sn'},snip)));
        if(++n>=60)return;
        break;
      }
    }
    if(!n)out.append(h('p',{class:'hint'},'Sin resultados.'));
  };
  inp.addEventListener('input',debounce(run,160));
  const m=modal('Buscar',h('div',{},inp,out),[{t:'Cerrar'}]);
  setTimeout(()=>inp.focus(),40);
}

/* ---------- objetivos ---------- */
function openGoals(){
  const g=h('input',{class:'fld',type:'number',min:0,step:1000,value:S.p.goal||''});
  const sg=h('input',{class:'fld',type:'number',min:0,step:100,value:S.p.sessionGoal||''});
  const info=h('p',{class:'hint'},'Manuscrito: '+nf(totalWords('ms'))+' palabras · Hoy: '+(wordsToday()>0?'+':'')+nf(wordsToday()));
  modal('Objetivos',h('div',{},
    h('label',{class:'lb'},'Palabras del manuscrito completo'),g,
    h('label',{class:'lb'},'Palabras por día'),sg,info),
    [{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{
      S.p.goal=parseInt(g.value)||0;S.p.sessionGoal=parseInt(sg.value)||0;await touchProject();updateBar();renderBinder()}}]);
}

/* ---------- ajustes de aspecto ---------- */
const FONTS={serif:'"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif',sans:'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',mono:'"SF Mono",Menlo,Consolas,"Roboto Mono",monospace'};
function applyPrefs(){
  const r=document.documentElement;
  let th=Pref.get('theme',null);
  if(!th)th=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  r.dataset.theme=th;
  r.style.setProperty('--ed-font',FONTS[Pref.get('font','serif')]||FONTS.serif);
  r.style.setProperty('--ed-size',Pref.get('size',19)+'px');
  r.style.setProperty('--ed-lh',Pref.get('lh',1.7));
  r.style.setProperty('--ed-w',Pref.get('width',680)+'px');
  const m=$('meta[name=theme-color]');if(m)m.content={light:'#f4f1ea',sepia:'#e9dfc9',dark:'#16181a'}[th];
}
function openAppearance(){
  const range=(key,min,max,step,def,label)=>{
    const o=h('span',{class:'hint'},String(Pref.get(key,def)));
    const i=h('input',{type:'range',min,max,step,value:Pref.get(key,def),'aria-label':label,oninput:e=>{Pref.set(key,+e.target.value);o.textContent=e.target.value;applyPrefs()}});
    return h('div',{class:'rng'},i,o);
  };
  const mkSeg=(key,opts,def)=>{
    const w=h('div',{class:'segc'});
    const btns=opts.map(([v,l])=>h('button',{class:'sg'+(Pref.get(key,def)===v?' on':''),onclick:()=>{Pref.set(key,v);applyPrefs();btns.forEach(b=>b.classList.remove('on'));btns[opts.findIndex(o=>o[0]===v)].classList.add('on')}},l));
    w.append(...btns);return w;
  };
  const cur=Pref.get('theme',null)||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  const themeSeg=(()=>{const w=h('div',{class:'segc'});const bs=[['light','Claro'],['sepia','Sepia'],['dark','Oscuro']].map(([v,l])=>h('button',{class:'sg'+(cur===v?' on':''),onclick:()=>{Pref.set('theme',v);applyPrefs();bs.forEach(b=>b.classList.remove('on'));bs[['light','sepia','dark'].indexOf(v)].classList.add('on')}},l));w.append(...bs);return w})();
  modal('Aspecto',h('div',{},
    h('label',{class:'lb'},'Tema'),themeSeg,
    h('label',{class:'lb'},'Tipografía'),mkSeg('font',[['serif','Serif'],['sans','Sans'],['mono','Máquina']],'serif'),
    h('label',{class:'lb'},'Tamaño del texto'),range('size',14,28,1,19,'Tamaño'),
    h('label',{class:'lb'},'Interlineado'),range('lh',1.3,2.2,0.1,1.7,'Interlineado'),
    h('label',{class:'lb'},'Ancho de la columna'),range('width',480,980,20,680,'Ancho')),[{t:'Listo',cls:'pri'}]);
}

/* ---------- datos del proyecto ---------- */
function openProjectInfo(){
  const n=h('input',{class:'fld',value:S.p.name,maxlength:'120'});
  const a=h('input',{class:'fld',value:S.p.author||'',placeholder:'Nombre que aparecerá al exportar'});
  modal('Proyecto',h('div',{},h('label',{class:'lb'},'Título'),n,h('label',{class:'lb'},'Autor/a'),a),
    [{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{S.p.name=n.value.trim()||S.p.name;S.p.author=a.value.trim();await touchProject();render()}}]);
}

/* ---------- menú principal ---------- */
function mainMenu(){
  sheet(S.p.name,[
    {t:'Buscar',i:'search',fn:openSearch},
    {t:'Objetivos de palabras',i:'target',fn:openGoals},
    {t:'Exportar (Word, EPUB, PDF, texto)',i:'download',fn:openExport},
    {t:'Copia de seguridad',i:'book',fn:openBackup},
    {t:'Datos del proyecto',i:'edit',fn:openProjectInfo},
    {t:'Aspecto del editor',i:'gear',fn:openAppearance},
    {t:'Modo concentración',i:'expand',fn:()=>{S.ui.focus=true;render({keepCenter:true})}},
    {t:'Mis proyectos',i:'folder',fn:async()=>{await flushSave();showHome()}}]);
}

/* ---------- inicio: lista de proyectos ---------- */
async function showHome(){
  await flushSave();
  S.p=null;S.items=[];reindex();
  $('#app').hidden=true;
  const home=$('#home');home.hidden=false;home.innerHTML='';
  const projects=(await DB.all('projects')).sort((a,b)=>b.updated-a.updated);
  const items=await DB.all('items');
  const wc={};for(const i of items)if(!i.trashed&&i.section==='ms')wc[i.project]=(wc[i.project]||0)+(i.words||0);
  home.append(h('div',{class:'hwrap'},
    h('div',{class:'hbrand'},h('img',{src:'icon-192.png',alt:'',width:56,height:56}),h('div',{},h('h1',{},'Entrelíneas'),h('p',{},'Tu taller de escritura'))),
    h('div',{class:'hact'},
      h('button',{class:'btn pri',onclick:newProjectDialog},'Nuevo proyecto'),
      h('button',{class:'btn',onclick:importBackup},'Importar copia')),
    projects.length?h('div',{class:'plist'},projects.map(p=>h('div',{class:'pcard'},
      h('button',{class:'pmain',onclick:()=>openProject(p.id)},
        h('b',{},p.name),h('small',{},(p.author?p.author+' · ':'')+nf(wc[p.id]||0)+' palabras · '+fmtDate(p.updated))),
      iconBtn('more','Más acciones',()=>sheet(p.name,[
        {t:'Abrir',i:'book',fn:()=>openProject(p.id)},
        {t:'Descargar copia de seguridad',i:'download',fn:async()=>{await openProject(p.id);backupDownload()}},
        {t:'Borrar proyecto',i:'trash',cls:'danger',fn:()=>deleteProject(p)}]),'ib')))):
      h('div',{class:'empty-state'},h('p',{},'Todavía no tienes ningún proyecto.')),
    h('p',{class:'foot'},'Todo se guarda en este dispositivo. Haz copias de seguridad de vez en cuando. · v'+VERSION)));
}
function newProjectDialog(){
  const n=h('input',{class:'fld',placeholder:'Título de la novela, relato…',maxlength:'120'});
  const a=h('input',{class:'fld',placeholder:'Autor/a (opcional)'});
  modal('Nuevo proyecto',h('div',{},h('label',{class:'lb'},'Título'),n,h('label',{class:'lb'},'Autor/a'),a),
    [{t:'Cancelar'},{t:'Crear',cls:'pri',fn:async()=>{
      if(!n.value.trim()){n.focus();return false}
      await createProject(n.value.trim(),a.value.trim());}}]);
  setTimeout(()=>n.focus(),40);
}
async function createProject(name,author){
  const p={id:uid(),name,author,created:Date.now(),updated:Date.now(),goal:0,sessionGoal:0,
    styleNotes:'Evita tópicos y frases hechas. Prefiero una voz humana, cercana y con carga emocional.'};
  await DB.put('projects',p);S.p=p;S.items=[];
  const mk=(kind,section,parent,title)=>{const it=newItemObj(kind,section,parent,title);S.items.push(it);reindex();return it};
  const c1=mk('folder','ms',null,'Capítulo 1');
  const e1=mk('text','ms',c1.id,'Escena 1');
  mk('folder','fi',null,'Personajes');mk('folder','fi',null,'Lugares');mk('folder','fi',null,'Notas');
  await DB.putMany('items',S.items);
  Pref.set('sel_'+p.id,e1.id);
  await openProject(p.id);
}
async function deleteProject(p){
  if(!await ask('¿Borrar el proyecto «'+p.name+'» con todo su contenido? No se puede deshacer. Si no tienes copia de seguridad, se pierde.','Borrar proyecto',true))return;
  const items=await DB.by('items','project',p.id);
  const snaps=(await DB.all('snaps')).filter(s=>s.project===p.id);
  await DB.delMany('items',items.map(i=>i.id));await DB.delMany('snaps',snaps.map(s=>s.id));
  await DB.del('projects',p.id);showHome();
}
