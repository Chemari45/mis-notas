'use strict';
/* Tableros: fichas (personajes, lugares…) y escaleta por capítulos, con plantillas de estructura */

/* ---------- tablero de fichas ---------- */
function renderFichaBoard(box,c){
  const list=kids(c.id,'fi');
  const head=h('div',{class:'vh'},h('h2',{},'Fichas · '+c.title),
    h('button',{class:'btn sm pri',onclick:()=>createItem('text','fi',c.id,null,null,'character')},'+ Personaje'),
    h('button',{class:'btn sm',onclick:()=>createItem('text','fi',c.id,null,null,'place')},'+ Lugar'),
    h('button',{class:'btn sm',onclick:()=>createItem('text','fi',c.id,null,null,'object')},'+ Objeto'),
    h('button',{class:'btn sm',onclick:()=>createItem('text','fi',c.id,null,null,'note')},'+ Ficha'),
    h('button',{class:'btn sm',onclick:()=>createItem('folder','fi',c.id)},'+ Carpeta'));
  const grid=h('div',{class:'fgrid'});
  if(!list.length)grid.append(h('div',{class:'empty-state'},h('p',{},'Aquí irán tus personajes, lugares y objetos. Empieza con «+ Personaje».')));
  for(const it of list){
    const isF=it.kind==='folder';
    const n=isF?kids(it.id,'fi').length:appearsIn(it.id).length;
    grid.append(h('div',{class:'fcard'+(isF?' fold':'')},
      h('button',{class:'fmain',onclick:()=>{S.sel=it.id;if(!isF)S.view='edit';render()}},
        isF?h('span',{class:'av fa',html:ico('folder',22)}):avatar(it,52),
        h('span',{class:'ftx'},
          h('b',{},it.title||'Sin título'),
          h('small',{},isF?(n+' elemento(s)'):(TPL[it.tpl]?TPL[it.tpl].label:'Ficha')),
          !isF&&subtitleOf(it)?h('span',{class:'fsub'},subtitleOf(it)):null)),
      h('div',{class:'ffoot'},
        h('span',{},isF?'':(n?'En '+n+' escena'+(n>1?'s':''):'Sin escenas')),
        h('div',{class:'cm'},
          iconBtn('left','Mover antes',()=>shift(it,-1),'ib sm'),
          iconBtn('right','Mover después',()=>shift(it,1),'ib sm'),
          iconBtn('more','Más acciones',()=>itemMenu(it),'ib sm')))));
  }
  box.append(head,grid);
}

/* ---------- escaleta: columnas = capítulos, tarjetas = escenas ---------- */
function plotCard(it,col){
  const sib=col.items,i=sib.findIndex(s=>s.id===it.id);
  const isF=it.kind==='folder';
  const card=h('div',{class:'pcard2'+(isF?' fold':''),draggable:wide()?'true':null,'data-id':it.id});
  const links=linkedOf(it);
  card.append(
    h('div',{class:'pch'},
      h('button',{class:'pct',onclick:()=>{S.sel=it.id;S.view=isF?'board':'edit';render()}},
        h('span',{html:ico(tplIcon(it),14)}),it.title||'Sin título'),
      it.status?h('span',{class:'dot s'+STAT.indexOf(it.status),title:it.status}):null,
      iconBtn('more','Acciones',()=>plotMenu(it,col),'ib sm')),
    h('div',{class:'psyn'+(it.synopsis?'':' none')},it.synopsis||'Sin sinopsis'),
    h('div',{class:'pcf'},
      links.length?h('span',{class:'pav'},links.slice(0,4).map(x=>avatar(x,20)),links.length>4?h('em',{},'+'+(links.length-4)):null):h('span'),
      h('span',{class:'pw'},nf(it.words)+' pal.')));
  if(wide()){
    card.addEventListener('dragstart',e=>{S.drag=it.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',it.id);setTimeout(()=>card.classList.add('dragging'),0)});
    card.addEventListener('dragend',()=>{S.drag=null;card.classList.remove('dragging');$$('.pmark').forEach(x=>x.remove())});
  }
  return card;
}
function plotMenu(it,col){
  const cols=S.plotCols||[],ci=cols.findIndex(c=>c.id===col.id);
  const sib=col.items,i=sib.findIndex(s=>s.id===it.id);
  sheet(it.title||'Sin título',[
    {t:'Abrir',i:'edit',fn:()=>{S.sel=it.id;S.view=it.kind==='folder'?'board':'edit';render()}},
    i>0?{t:'Subir',i:'up',fn:()=>shift(it,-1)}:null,
    i<sib.length-1?{t:'Bajar',i:'dn',fn:()=>shift(it,1)}:null,
    ci>0&&cols[ci-1].id?{t:'Al capítulo anterior',i:'left',fn:()=>moveItem(it.id,cols[ci-1].id,'ms',kids(cols[ci-1].id,'ms').length)}:null,
    ci>=0&&ci<cols.length-1&&cols[ci+1].id?{t:'Al capítulo siguiente',i:'right',fn:()=>moveItem(it.id,cols[ci+1].id,'ms',0)}:null,
    {t:'Mover a…',i:'move',fn:()=>moveDialog(it)},
    {t:'Cambiar título',i:'edit',fn:()=>renameItem(it)},
    {t:'Enviar a la papelera',i:'trash',cls:'danger',fn:()=>trashItem(it)}]);
}
function plotDropIndex(body,y){
  const cards=$$('.pcard2:not(.dragging)',body);
  for(let i=0;i<cards.length;i++){const r=cards[i].getBoundingClientRect();if(y<r.top+r.height/2)return i}
  return cards.length;
}
function renderPlot(box){
  const roots=kids(null,'ms');
  const folders=roots.filter(c=>c.kind==='folder'),loose=roots.filter(c=>c.kind==='text');
  const cols=folders.map(f=>({id:f.id,it:f,title:f.title||'Sin título',items:kids(f.id,'ms')}));
  if(loose.length)cols.push({id:null,it:null,title:'Escenas sin capítulo',items:loose});
  S.plotCols=cols;
  const head=h('div',{class:'vh'},h('h2',{},'Escaleta'),
    h('button',{class:'btn sm pri',onclick:()=>createItem('folder','ms',null)},'+ Capítulo'),
    h('button',{class:'btn sm',onclick:openStructure},'Plantilla de estructura'));
  const wrap=h('div',{class:'plot'});
  if(!cols.length)wrap.append(h('div',{class:'empty-state'},h('p',{},'Crea un capítulo o empieza con una plantilla de estructura.')));
  cols.forEach((col,ci)=>{
    const words=col.items.reduce((a,x)=>a+(x.words||0),0)+(col.it?col.it.words||0:0);
    const body=h('div',{class:'pbody','data-col':col.id||''});
    col.items.forEach(it=>body.append(plotCard(it,col)));
    if(!col.items.length)body.append(h('div',{class:'pnone'},'Sin escenas'));
    if(wide()){
      body.addEventListener('dragover',e=>{
        if(!S.drag)return;e.preventDefault();
        $$('.pmark').forEach(x=>x.remove());
        const idx=plotDropIndex(body,e.clientY),cards=$$('.pcard2:not(.dragging)',body),m=h('div',{class:'pmark'});
        if(cards[idx])body.insertBefore(m,cards[idx]);else body.append(m);
      });
      body.addEventListener('dragleave',e=>{if(!body.contains(e.relatedTarget))$$('.pmark',body).forEach(x=>x.remove())});
      body.addEventListener('drop',e=>{
        e.preventDefault();const id=S.drag;S.drag=null;
        const idx=plotDropIndex(body,e.clientY);
        $$('.pmark').forEach(x=>x.remove());
        const it=id&&byId(id);if(!it)return;
        if(col.it&&(col.it.id===id||isInside(col.it.id,id)))return;
        moveItem(id,col.id,'ms',idx);
      });
    }
    wrap.append(h('div',{class:'pcol'},
      h('div',{class:'pcolh'},
        h('div',{class:'pcolt'},
          h('button',{class:'pct',title:'Abrir el capítulo',onclick:()=>{if(col.it){S.sel=col.it.id;S.view='board';render()}}},col.title),
          h('small',{},nf(words)+' pal. · '+col.items.length+' esc.')),
        col.it?h('div',{class:'cm'},
          iconBtn('left','Mover capítulo antes',()=>shift(col.it,-1),'ib sm'),
          iconBtn('right','Mover capítulo después',()=>shift(col.it,1),'ib sm'),
          iconBtn('plus','Añadir escena',()=>createItem('text','ms',col.id),'ib sm'),
          iconBtn('more','Acciones del capítulo',()=>itemMenu(col.it),'ib sm')):null),
      col.it&&col.it.synopsis?h('div',{class:'pcolsyn'},col.it.synopsis):null,
      body));
  });
  box.append(head,wrap);
}

/* ---------- plantillas de estructura ---------- */
const STRUCT=[
  {name:'Tres actos',desc:'La estructura clásica: planteamiento, nudo y desenlace (8 partes).',beats:[
    ['Imagen inicial','Cómo es la vida del protagonista antes de que todo cambie.'],
    ['Detonante','El suceso que rompe su rutina y plantea el problema.'],
    ['Primer punto de giro','El protagonista se compromete y cruza el umbral: ya no hay vuelta atrás.'],
    ['Obstáculos y aliados','Pruebas, nuevos personajes, la historia se complica.'],
    ['Punto medio','Una victoria o revelación que cambia la dirección de la historia.'],
    ['Todo está perdido','El peor momento: lo que el protagonista creía se derrumba.'],
    ['Clímax','El enfrentamiento final; aplica lo que ha aprendido.'],
    ['Resolución','El nuevo equilibrio: cómo ha cambiado el mundo y el protagonista.']]},
  {name:'El viaje del héroe',desc:'Las 12 etapas de Vogler/Campbell.',beats:[
    ['El mundo ordinario','La vida cotidiana del héroe.'],
    ['La llamada a la aventura','Algo le plantea un reto o un problema.'],
    ['El rechazo de la llamada','Duda, miedo o excusas.'],
    ['El encuentro con el mentor','Recibe consejo, ayuda o un don.'],
    ['El cruce del umbral','Entra en el mundo especial.'],
    ['Pruebas, aliados y enemigos','Aprende las reglas del nuevo mundo.'],
    ['El acercamiento a la cueva más profunda','Se prepara para el mayor peligro.'],
    ['La prueba suprema','Se enfrenta a la muerte o al mayor miedo.'],
    ['La recompensa','Consigue lo que buscaba, a un precio.'],
    ['El camino de vuelta','Decide regresar; las consecuencias le persiguen.'],
    ['La resurrección','Última prueba: renace transformado.'],
    ['El regreso con el elixir','Vuelve con algo que beneficia a su mundo.']]},
  {name:'Save the Cat',desc:'15 momentos de Blake Snyder, muy usada en novela comercial.',beats:[
    ['Imagen inicial','Una instantánea del «antes».'],['Tema','Qué se plantea que el protagonista debe aprender.'],
    ['Planteamiento','Personajes, mundo y qué falta en su vida.'],['Detonante','Algo irrumpe y lo cambia todo.'],
    ['Debate','Duda: ¿debo hacerlo?'],['Paso al segundo acto','Decide actuar y entra en un mundo nuevo.'],
    ['Trama B','Aparece la historia secundaria, a menudo la de amor o amistad.'],['Diversión y juegos','La promesa de la premisa.'],
    ['Punto medio','Falsa victoria o falsa derrota; suben las apuestas.'],['Los malos se acercan','Fuerzas externas e internas aprietan.'],
    ['Todo está perdido','Pérdida que parece definitiva.'],['La noche oscura del alma','El momento más bajo, antes del cambio.'],
    ['Paso al tercer acto','Una idea nueva que lo reúne todo.'],['Final','Se aplica lo aprendido y se vence al conflicto.'],
    ['Imagen final','El «después», opuesto a la imagen inicial.']]},
  {name:'Diez capítulos en blanco',desc:'Diez capítulos vacíos para ir rellenando.',beats:Array.from({length:10},(_,i)=>['Capítulo '+(i+1),''])}
];
function openStructure(){
  const body=h('div',{class:'mvlist'});
  const m=modal('Plantilla de estructura',h('div',{},
    h('p',{class:'hint'},'Añade al final del manuscrito un capítulo por cada parte de la estructura, con una pista en la sinopsis. No borra nada de lo que ya tienes.'),body),[{t:'Cancelar'}]);
  for(const s of STRUCT)body.append(h('button',{class:'so stru',onclick:async()=>{m.close();await applyStructure(s)}},
    h('div',{},h('b',{},s.name),h('div',{class:'hint'},s.desc))));
}
async function applyStructure(s){
  flushSave();
  const created=[];
  let n=kids(null,'ms').length;
  for(const [title,hint] of s.beats){
    const it=newItemObj('folder','ms',null,title);
    it.synopsis=hint;it.order=n++;it.open=true;
    S.items.push(it);created.push(it);
  }
  reindex();await DB.putMany('items',created);
  S.view='plot';render();toast('Estructura «'+s.name+'» añadida');
}
