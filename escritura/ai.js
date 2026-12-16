'use strict';
/* Claude como corrector y editor de estilo. La clave se guarda solo en este dispositivo. */

const MODELS={
  'claude-sonnet-5-5':{name:'Claude Sonnet 5.5',note:'Recomendado para estilo',inp:2,out:10},
  'claude-haiku-5-5':{name:'Claude Haiku 5.5',note:'Rápido y barato, para corregir',inp:0.10,out:0.50}
};
const TIPOS={ortografia:'Ortografía',puntuacion:'Puntuación',gramatica:'Gramática',estilo:'Estilo',observacion:'Observación'};
const AUTO=['ortografia','puntuacion','gramatica'];
S.ai={mode:'ambas',scope:'all',busy:false,results:[],item:null,msg:'',cost:0,selText:'',ctl:null};

const AIKEY={get:()=>Pref.get('key',''),set:v=>Pref.set('key',v),clear:()=>Pref.del('key')};
const aiModel=()=>MODELS[Pref.get('model','')]?Pref.get('model',''):'claude-sonnet-5-5';

const TOOL={
  name:'propuestas',
  description:'Devuelve la lista de propuestas de corrección y de edición del fragmento.',
  input_schema:{type:'object',properties:{propuestas:{type:'array',items:{type:'object',properties:{
    original:{type:'string',description:'Fragmento EXACTO copiado del texto, lo más corto posible pero inequívoco, dentro de un solo párrafo.'},
    reemplazo:{type:'string',description:'Cómo quedaría el fragmento. Vacío si es solo una observación.'},
    tipo:{type:'string',enum:Object.keys(TIPOS)},
    motivo:{type:'string',description:'Una frase breve y concreta en español.'}},
    required:['original','reemplazo','tipo','motivo']}}},required:['propuestas']}
};

function aiSystem(mode,styleNotes){
  const base=`Eres un corrector ortotipográfico y editor de estilo profesional de textos literarios en español de España. Aplicas la Ortografía de la lengua española (RAE, 2010), la Gramática y el Diccionario panhispánico de dudas.

Respetas la voz, el registro, el ritmo y las decisiones del autor, incluidos los usos deliberadamente irregulares (diálogos, regionalismos, fragmentos, repeticiones intencionadas, versos). No reescribes por gusto: propones solo lo que mejora el texto de forma defendible. Si algo está bien, lo dejas. No inventes problemas; es preferible devolver pocas propuestas acertadas que muchas dudosas.

Formato de cada propuesta:
- original: fragmento EXACTO tal como aparece en el texto (mismos caracteres, tildes y signos), lo más corto posible pero inequívoco, dentro de un único párrafo y sin cortar palabras.
- reemplazo: cómo quedaría. Cadena vacía si es solo una observación (tipo "observacion").
- tipo: ortografia | puntuacion | gramatica | estilo | observacion.
- motivo: una frase breve y concreta.

Cuando propongas un cambio de estilo, que sea mínimo y conserve el significado y el tono. Si no hay una alternativa clara, usa tipo "observacion" sin reemplazo.`;
  const modos={
    correccion:'\n\nTAREA: solo corrección. Ortografía y tildes, puntuación, concordancia, régimen preposicional, leísmo/laísmo/loísmo, dequeísmo/queísmo, gerundios incorrectos, tipografía de diálogos (raya, comillas), mayúsculas, signos de apertura. NO propongas cambios de estilo.',
    estilo:'\n\nTAREA: solo edición de estilo. Repeticiones cercanas de palabras, muletillas, abuso de adverbios en -mente, cacofonías, frases pesadas o ambiguas, tópicos y frases hechas, anglicismos innecesarios, ritmo, claridad, explicar en lugar de mostrar. NO corrijas ortografía ni puntuación salvo que afecte al sentido.',
    ambas:'\n\nTAREA: corrección y edición de estilo. Primero lo que es error (ortografía, puntuación, gramática); después lo que es mejorable en estilo (repeticiones, muletillas, tópicos, ritmo, claridad).'
  };
  const notes=(styleNotes||'').trim();
  return base+modos[mode]+(notes?'\n\nNotas del autor sobre su estilo (respétalas y úsalas como criterio):\n'+notes:'')+'\n\nResponde siempre llamando a la herramienta "propuestas". Máximo 40 propuestas por fragmento, ordenadas según aparecen en el texto.';
}

class AIError extends Error{constructor(status,msg){super(msg);this.status=status}}
function aiErrorText(e){
  if(e.name==='AbortError')return 'Revisión cancelada.';
  if(e instanceof AIError){
    if(e.status===401)return 'La clave no es válida. Revísala en Ajustes de Claude.';
    if(e.status===403)return 'Esa clave no tiene permiso para usar este modelo.';
    if(e.status===429)return 'Demasiadas peticiones seguidas. Espera un minuto y vuelve a intentarlo.';
    if(e.status===400&&/credit|balance/i.test(e.message||''))return 'Tu cuenta de la API no tiene saldo. Añade crédito en console.anthropic.com.';
    if(e.status>=500)return 'El servicio de Claude está saturado. Inténtalo de nuevo en un momento.';
    return 'Error de Claude ('+e.status+'): '+(e.message||'sin detalle');
  }
  if(!navigator.onLine)return 'Sin conexión a internet.';
  return 'No se pudo contactar con Claude. Comprueba la conexión.';
}
async function callClaude(system,user,signal){
  const r=await fetch('https://api.anthropic.com/v1/messages',{
    method:'POST',signal,
    headers:{'content-type':'application/json','x-api-key':AIKEY.get(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model:aiModel(),max_tokens:8000,system,messages:[{role:'user',content:user}],tools:[TOOL],tool_choice:{type:'tool',name:'propuestas'}})
  });
  if(!r.ok){let m='';try{const j=await r.json();m=(j.error&&j.error.message)||''}catch(e){}throw new AIError(r.status,m)}
  const j=await r.json();
  const tu=(j.content||[]).find(c=>c.type==='tool_use');
  return {proposals:(tu&&tu.input&&Array.isArray(tu.input.propuestas)?tu.input.propuestas:[]),usage:j.usage||{},truncated:j.stop_reason==='max_tokens'};
}
function chunkParagraphs(paras,maxWords=2200){
  const chunks=[];let cur=[],w=0;
  for(const p of paras){
    const n=countWords(p);
    if(cur.length&&w+n>maxWords){chunks.push(cur);cur=[];w=0}
    cur.push(p);w+=n;
  }
  if(cur.length)chunks.push(cur);
  return chunks;
}
function editorParagraphs(){
  return edBlocks().map(b=>b.textContent.replace(/ /g,' ')).filter(t=>t.trim());
}

async function runReview(){
  const A=S.ai;
  if(A.busy)return;
  const it=byId(S.sel);
  if(!it||!$('#ed')){A.msg='Abre una escena en la vista de texto para revisarla.';renderSide();return}
  await flushSave();
  const paras=A.scope==='sel'&&A.selText.trim()?A.selText.replace(/\r/g,'').split(/\n+/).filter(t=>t.trim()):editorParagraphs();
  if(!paras.length){A.msg='No hay texto que revisar.';renderSide();return}
  const chunks=chunkParagraphs(paras);
  A.busy=true;A.msg='';A.results=[];A.item=it.id;A.cost=0;A.ctl=new AbortController();
  renderSide();
  const sys=aiSystem(A.mode,S.p.styleNotes);
  let dropped=0,trunc=false;
  try{
    for(let i=0;i<chunks.length;i++){
      A.msg=chunks.length>1?'Revisando parte '+(i+1)+' de '+chunks.length+'…':'Revisando…';
      renderSide();
      const {proposals,usage,truncated}=await callClaude(sys,chunks[i].join('\n\n'),A.ctl.signal);
      trunc=trunc||truncated;
      const m=MODELS[aiModel()];
      A.cost+=((usage.input_tokens||0)*m.inp+(usage.output_tokens||0)*m.out)/1e6;
      for(const p of proposals){
        if(!p||typeof p.original!=='string'||!p.original.trim()||!TIPOS[p.tipo]){dropped++;continue}
        if(p.tipo!=='observacion'&&p.reemplazo===p.original){continue}
        if(!findRange(p.original)){dropped++;continue}
        A.results.push({id:uid(),original:p.original,reemplazo:p.reemplazo||'',tipo:p.tipo,motivo:p.motivo||''});
      }
    }
    A.msg=A.results.length?A.results.length+' propuesta(s).':'No he encontrado nada que cambiar.';
    if(dropped)A.msg+=' ('+dropped+' descartada(s) por no coincidir con el texto.)';
    if(trunc)A.msg+=' La respuesta se cortó: prueba con un fragmento más corto.';
  }catch(e){A.msg=aiErrorText(e)}
  A.busy=false;A.ctl=null;renderSide();
}
function dismissResult(id){S.ai.results=S.ai.results.filter(r=>r.id!==id);renderSide()}
function acceptResult(r){
  if(r.tipo==='observacion')return dismissResult(r.id);
  if(replaceInEditor(r.original,r.reemplazo)){dismissResult(r.id)}
  else toast('No encuentro ese fragmento: el texto ha cambiado.');
}
function gotoResult(r){
  const rg=findRange(r.original);
  if(!rg){toast('No encuentro ese fragmento: el texto ha cambiado.');return}
  if(!wide()){S.ui.side='';render({keepCenter:true})}
  selectRange(rg);
}
async function acceptAllAuto(){
  const list=S.ai.results.filter(r=>AUTO.includes(r.tipo));
  if(!list.length)return;
  if(!await ask('Se aplicarán '+list.length+' corrección(es) de ortografía, puntuación y gramática. Podrás deshacer con Ctrl+Z.','Aplicar todas'))return;
  let ok=0;
  for(const r of list){if(replaceInEditor(r.original,r.reemplazo)){ok++;S.ai.results=S.ai.results.filter(x=>x.id!==r.id)}}
  toast(ok+' aplicada(s)'+(ok<list.length?' · '+(list.length-ok)+' no se encontraron':''));
  renderSide();
}

/* ---------- panel de Claude ---------- */
function renderClaude(el){
  const A=S.ai;
  el.append(sideHead('Claude · revisión'));
  const pad=h('div',{class:'pad'});el.append(pad);
  const put=(...xs)=>pad.append(...xs.flat().filter(Boolean));
  if(!AIKEY.get()){
    const k=h('input',{class:'fld',type:'password',placeholder:'sk-ant-…',autocomplete:'off',autocapitalize:'off',spellcheck:'false','aria-label':'Clave de la API'});
    pad.append(
      h('p',{},'Para que Claude revise tus textos necesitas una clave de la API de Anthropic.'),
      h('ol',{class:'steps'},
        h('li',{},'Entra en ',h('a',{href:'https://console.anthropic.com/settings/keys',target:'_blank',rel:'noopener'},'console.anthropic.com'),' y crea una cuenta.'),
        h('li',{},'Añade unos euros de crédito (con 5 $ revisas muchísimo texto).'),
        h('li',{},'Crea una clave en «API keys» y pégala aquí.')),
      k,
      h('button',{class:'btn pri',style:'margin-top:8px',onclick:()=>{const v=k.value.trim();if(!/^sk-ant-/.test(v)){toast('Esa clave no parece correcta');return}AIKEY.set(v);renderSide()}},'Guardar clave'),
      h('p',{class:'hint'},'La clave se guarda solo en este dispositivo y se envía únicamente a Anthropic. Al revisar, el texto de la escena también se envía a Anthropic.'));
    return;
  }
  const segs=(key,opts)=>{
    const w=h('div',{class:'segc'});
    opts.forEach(([v,l,dis])=>w.append(h('button',{class:'sg'+(A[key]===v?' on':''),disabled:dis?'':null,onclick:()=>{A[key]=v;renderSide()}},l)));
    return w;
  };
  const selWords=countWords(A.selText);
  put(
    h('label',{class:'lb'},'Qué revisar'),
    segs('mode',[['correccion','Corrección'],['estilo','Estilo'],['ambas','Ambas']]),
    h('label',{class:'lb'},'Dónde'),
    segs('scope',[['all','Toda la escena'],['sel','Selección'+(selWords?' ('+selWords+')':''),!selWords]]),
    A.busy?h('button',{class:'btn',style:'margin-top:10px;width:100%',onclick:()=>A.ctl&&A.ctl.abort()},'Cancelar')
      :h('button',{class:'btn pri',style:'margin-top:10px;width:100%',onclick:runReview},'Revisar'),
    A.msg?h('p',{class:'aimsg',role:'status'},A.msg):null,
    A.cost>0?h('p',{class:'hint'},'Coste aproximado de esta revisión: '+(A.cost<0.01?'menos de 0,01':A.cost.toFixed(2).replace('.',','))+' $'):null);
  if(A.item&&A.item!==S.sel&&A.results.length)put(h('p',{class:'hint'},'Estas propuestas son de otra escena.'));
  const auto=A.results.filter(r=>AUTO.includes(r.tipo)).length;
  if(auto>1)put(h('button',{class:'btn sm',style:'margin:6px 0',onclick:acceptAllAuto},'Aplicar las '+auto+' correcciones'));
  const list=h('div',{class:'airs'});
  for(const r of A.results){
    const can=r.tipo!=='observacion';
    list.append(h('div',{class:'air t-'+r.tipo},
      h('div',{class:'ait'},h('span',{class:'badge'},TIPOS[r.tipo]),
        h('button',{class:'lnk sm',onclick:()=>gotoResult(r)},'Ver en el texto')),
      h('div',{class:'aiq'},h('s',{},r.original),can?[' → ',h('b',{},r.reemplazo||'(quitar)')]:null),
      h('div',{class:'aim'},r.motivo),
      h('div',{class:'aia'},
        can?h('button',{class:'btn sm pri',onclick:()=>acceptResult(r)},'Aceptar'):null,
        h('button',{class:'btn sm',onclick:()=>dismissResult(r.id)},can?'Ignorar':'Entendido'))));
  }
  put(list);
  const notes=h('textarea',{class:'fld',rows:4,placeholder:'Ej.: voz cercana, frases cortas, sin cultismos…','aria-label':'Notas de estilo'});notes.value=S.p.styleNotes||'';
  notes.addEventListener('input',debounce(()=>{S.p.styleNotes=notes.value;touchProject()},400));
  const model=h('select',{class:'fld',onchange:e=>Pref.set('model',e.target.value)},
    Object.entries(MODELS).map(([id,m])=>h('option',{value:id},m.name+' — '+m.note)));
  model.value=aiModel();
  put(h('details',{class:'adv'},h('summary',{},'Ajustes de Claude'),
    h('label',{class:'lb'},'Tu estilo (Claude lo tiene en cuenta)'),notes,
    h('label',{class:'lb'},'Modelo'),model,
    h('button',{class:'btn sm',style:'margin-top:10px',onclick:async()=>{if(await ask('¿Quitar la clave de este dispositivo?','Quitar')){AIKEY.clear();S.ai.results=[];renderSide()}}},'Quitar la clave')));
}
document.addEventListener('selectionchange',()=>{
  const s=getSelection(),e=$('#ed');
  if(e&&s&&s.rangeCount&&s.isCollapsed&&e.contains(s.anchorNode)&&S.ai.selText){
    S.ai.selText='';if(S.ai.scope==='sel')S.ai.scope='all';
  }
  if(e&&s&&s.rangeCount&&!s.isCollapsed&&e.contains(s.anchorNode)){
    const t=s.toString();
    if(t!==S.ai.selText){S.ai.selText=t;if(S.ui.side==='claude'&&!S.ai.busy){clearTimeout(S.ai._t);S.ai._t=setTimeout(()=>{if(S.ui.side==='claude')renderSide()},250)}}
  }
});
