'use strict';
/* Exportar (Word, EPUB, PDF, texto) y copias de seguridad */

/* ---------- zip sin compresión (lo justo para .docx y .epub) ---------- */
const Zip={
  tab:(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})(),
  crc(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=this.tab[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0},
  build(files,mime){
    const enc=new TextEncoder(),parts=[],central=[];let off=0;
    for(const f of files){
      const nm=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data,crc=this.crc(data);
      const l=new DataView(new ArrayBuffer(30));
      l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x0800,true);l.setUint16(8,0,true);
      l.setUint16(10,0,true);l.setUint16(12,0x21,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);
      l.setUint32(22,data.length,true);l.setUint16(26,nm.length,true);l.setUint16(28,0,true);
      parts.push(new Uint8Array(l.buffer),nm,data);
      const c=new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);
      c.setUint16(10,0,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);
      c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
      central.push(new Uint8Array(c.buffer),nm);
      off+=30+nm.length+data.length;
    }
    const size=central.reduce((a,b)=>a+b.length,0);
    const e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);
    e.setUint32(12,size,true);e.setUint32(16,off,true);
    return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:mime});
  }
};

const X=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const slug=s=>(s||'texto').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 _-]+/g,'').trim().replace(/\s+/g,' ').slice(0,60)||'texto';

/* ---------- compilar el manuscrito ---------- */
function parseBlocks(html){
  const doc=new DOMParser().parseFromString('<body>'+cleanHtml(html||'')+'</body>','text/html');
  const out=[];
  const runs=(node,f,acc)=>{
    for(const n of node.childNodes){
      if(n.nodeType===3){if(n.nodeValue)acc.push({t:n.nodeValue,...f})}
      else if(n.nodeType===1){
        if(n.tagName==='BR'){acc.push({br:true});continue}
        const g={...f};
        if(n.tagName==='B')g.b=true;if(n.tagName==='I')g.i=true;if(n.tagName==='U')g.u=true;
        runs(n,g,acc);
      }
    }
    return acc;
  };
  const map={P:'p',H1:'h1',H2:'h2',H3:'h3',BLOCKQUOTE:'q'};
  for(const el of doc.body.children){
    const r=runs(el,{},[]).filter(x=>x.br||x.t.length);
    const txt=r.map(x=>x.t||'').join('').trim();
    if(!txt)continue;
    out.push({s:map[el.tagName]||'p',runs:r});
  }
  return out;
}
function compile(rootId,opts){
  const entries=[];
  const visit=(it,depth)=>{
    if(it.include===false)return;
    const blocks=parseBlocks(it.html);
    entries.push({kind:it.kind,title:it.title||'',depth,blocks,top:depth===0});
    if(it.kind==='folder')for(const k of kids(it.id,'ms'))visit(k,depth+1);
  };
  if(rootId){visit(byId(rootId),0)}
  else for(const k of kids(null,'ms'))visit(k,0);
  return entries;
}
/* Convierte las entradas en una lista plana de bloques con tipo */
function flatten(entries,opts){
  const out=[];let chapters=0,prevScene=false;
  for(const e of entries){
    if(e.kind==='folder'){
      out.push({s:e.depth===0?'h1':'h2',text:e.title,chapter:e.depth===0,n:chapters});
      if(e.depth===0)chapters++;
      prevScene=false;
    }else{
      if(e.top&&opts.sceneTitles){out.push({s:'h1',text:e.title,chapter:true,n:chapters});chapters++;prevScene=false}
      else if(opts.sceneTitles)out.push({s:'h3',text:e.title});
      else if(prevScene)out.push({s:'sep'});
      prevScene=true;
    }
    for(const b of e.blocks)out.push(b);
    if(e.kind==='folder'&&e.blocks.length)prevScene=true;
  }
  return out;
}

/* ---------- Word (.docx) ---------- */
function wRun(r,sz=24,bold=false,italic=false){
  const b=bold||r.b,i=italic||r.i;
  const rp=`<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${b?'<w:b/>':''}${i?'<w:i/>':''}<w:sz w:val="${sz}"/>${r.u?'<w:u w:val="single"/>':''}<w:lang w:val="es-ES"/></w:rPr>`;
  return `<w:r>${rp}${r.br?'<w:br/>':`<w:t xml:space="preserve">${X(r.t)}</w:t>`}</w:r>`;
}
function wPara(ppr,runs){return `<w:p><w:pPr>${ppr}</w:pPr>${runs}</w:p>`}
function buildDocx(project,flat,opts){
  const body=[];
  if(opts.cover){
    body.push(wPara('<w:spacing w:before="3600" w:after="240"/><w:jc w:val="center"/>',wRun({t:project.name},64,true)));
    if(project.author)body.push(wPara('<w:spacing w:before="480"/><w:jc w:val="center"/>',wRun({t:project.author},32)));
  }
  let afterHead=false;
  for(const b of flat){
    if(b.s==='h1'){
      const brk=(opts.pageBreak&&b.n>0)||(opts.cover&&b.n===0);
      body.push(wPara(`<w:keepNext/>${brk?'<w:pageBreakBefore/>':''}<w:spacing w:before="${brk?1200:480}" w:after="360"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/>`,wRun({t:b.text||' '},40,true)));
      afterHead=true;
    }else if(b.s==='h2'){
      body.push(wPara('<w:keepNext/><w:spacing w:before="360" w:after="200"/><w:jc w:val="center"/><w:outlineLvl w:val="1"/>',wRun({t:b.text||' '},32,true)));afterHead=true;
    }else if(b.s==='h3'){
      body.push(wPara('<w:keepNext/><w:spacing w:before="240" w:after="160"/><w:jc w:val="center"/><w:outlineLvl w:val="2"/>',wRun({t:b.text||' '},26,true)));afterHead=true;
    }else if(b.s==='sep'){
      body.push(wPara('<w:spacing w:before="240" w:after="240"/><w:jc w:val="center"/>',wRun({t:'* * *'},24)));afterHead=true;
    }else if(b.s==='q'){
      body.push(wPara('<w:spacing w:before="120" w:after="120" w:line="360" w:lineRule="auto"/><w:ind w:left="720" w:right="720"/>',b.runs.map(r=>wRun(r,24,false,true)).join('')));
    }else{
      const ind=afterHead?'':'<w:ind w:firstLine="567"/>';
      body.push(wPara(`<w:spacing w:after="0" w:line="360" w:lineRule="auto"/>${ind}`,b.runs.map(r=>wRun(r)).join('')));
      afterHead=false;
    }
  }
  const sect='<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1701" w:bottom="1417" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>';
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}${sect}</w:body></w:document>`;
  return Zip.build([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'},
    {name:'docProps/core.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(project.name)}</dc:title><dc:creator>${X(project.author||'')}</dc:creator><dc:language>es-ES</dc:language></cp:coreProperties>`},
    {name:'word/document.xml',data:doc}
  ],'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

/* ---------- HTML (EPUB y PDF) ---------- */
function runsHtml(runs){
  return runs.map(r=>{
    if(r.br)return'<br/>';
    let t=X(r.t);if(r.u)t=`<u>${t}</u>`;if(r.i)t=`<i>${t}</i>`;if(r.b)t=`<b>${t}</b>`;return t;
  }).join('');
}
function flatHtml(flat,opts){
  let out='',afterHead=true;
  for(const b of flat){
    if(b.s==='h1'){out+=`<h1${opts.pageBreak&&b.n>0?' class="pb"':''}>${X(b.text)}</h1>`;afterHead=true}
    else if(b.s==='h2'){out+=`<h2>${X(b.text)}</h2>`;afterHead=true}
    else if(b.s==='h3'){out+=`<h3>${X(b.text)}</h3>`;afterHead=true}
    else if(b.s==='sep'){out+='<p class="sep">* * *</p>';afterHead=true}
    else if(b.s==='q'){out+=`<blockquote>${runsHtml(b.runs)}</blockquote>`}
    else{out+=`<p${afterHead?' class="first"':''}>${runsHtml(b.runs)}</p>`;afterHead=false}
  }
  return out;
}
const BOOK_CSS=`body{font-family:Georgia,"Times New Roman",serif;line-height:1.5;margin:0 5%}
h1{text-align:center;font-size:1.6em;margin:2.2em 0 1em}h2{text-align:center;font-size:1.3em;margin:1.8em 0 .8em}h3{text-align:center;font-size:1.1em;margin:1.4em 0 .6em}
p{margin:0;text-indent:1.4em;text-align:justify}p.first,p.sep{text-indent:0}p.sep{text-align:center;margin:1.2em 0}
blockquote{margin:.8em 2em;font-style:italic}.cover{text-align:center;margin-top:30%}.cover h1{font-size:2.4em}.cover p{text-indent:0;text-align:center;font-size:1.2em}`;

function buildEpub(project,flat,opts){
  const files=[];
  const id='urn:uuid:'+([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
  const chapters=[];let cur=null;
  const start=title=>{cur={title,items:[]};chapters.push(cur)};
  if(opts.cover){chapters.push({title:project.name,cover:true,items:[]})}
  for(const b of flat){
    if(b.s==='h1'||!cur)start(b.s==='h1'?b.text:project.name);
    cur.items.push(b);
  }
  const xh=(title,inner)=>`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es"><head><meta charset="utf-8"/><title>${X(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${inner}</body></html>`;
  const manifest=[],spine=[],nav=[];
  chapters.forEach((c,i)=>{
    const fn=`c${String(i+1).padStart(3,'0')}.xhtml`;
    const inner=c.cover?`<div class="cover"><h1>${X(project.name)}</h1>${project.author?`<p>${X(project.author)}</p>`:''}</div>`:flatHtml(c.items,{pageBreak:false});
    files.push({name:'OEBPS/'+fn,data:xh(c.title,inner)});
    manifest.push(`<item id="c${i}" href="${fn}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="c${i}"/>`);
    if(!c.cover)nav.push(`<li><a href="${fn}">${X(c.title||'Sin título')}</a></li>`);
  });
  const modified=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  return Zip.build([
    {name:'mimetype',data:'application/epub+zip'},
    {name:'META-INF/container.xml',data:'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'},
    {name:'OEBPS/content.opf',data:`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bid">${id}</dc:identifier><dc:title>${X(project.name)}</dc:title><dc:language>es</dc:language>${project.author?`<dc:creator>${X(project.author)}</dc:creator>`:''}<meta property="dcterms:modified">${modified}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${manifest.join('')}</manifest><spine>${spine.join('')}</spine></package>`},
    {name:'OEBPS/nav.xhtml',data:`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es"><head><meta charset="utf-8"/><title>Índice</title></head><body><nav epub:type="toc"><h1>Índice</h1><ol>${nav.join('')}</ol></nav></body></html>`},
    {name:'OEBPS/style.css',data:BOOK_CSS},
    ...files
  ],'application/epub+zip');
}

/* ---------- texto y markdown ---------- */
function buildText(project,flat,md){
  const lines=[];
  lines.push(md?'# '+project.name:project.name.toUpperCase());
  if(project.author)lines.push(project.author);
  lines.push('');
  const runsTxt=runs=>runs.map(r=>{
    if(r.br)return'\n';
    if(!md)return r.t;
    let t=r.t;if(r.i)t='*'+t+'*';if(r.b)t='**'+t+'**';return t;
  }).join('');
  for(const b of flat){
    if(b.s==='h1')lines.push('',md?'## '+b.text:b.text.toUpperCase(),'');
    else if(b.s==='h2')lines.push('',md?'### '+b.text:b.text,'');
    else if(b.s==='h3')lines.push('',md?'#### '+b.text:b.text,'');
    else if(b.s==='sep')lines.push('','* * *','');
    else if(b.s==='q')lines.push((md?'> ':'    ')+runsTxt(b.runs),'');
    else lines.push(runsTxt(b.runs),'');
  }
  return new Blob([lines.join('\n').replace(/\n{3,}/g,'\n\n')],{type:'text/plain;charset=utf-8'});
}

/* ---------- PDF: abre el cuadro de imprimir del sistema ---------- */
function printBook(project,flat,opts){
  const cover=opts.cover?`<div class="cover"><h1>${X(project.name)}</h1>${project.author?`<p>${X(project.author)}</p>`:''}</div><div class="pb0"></div>`:'';
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${X(project.name)}</title><style>
@page{size:A4;margin:25mm 22mm}${BOOK_CSS}
body{margin:0;font-size:12pt;line-height:1.55}h1.pb,.pb0{page-break-before:always}h1,h2,h3{page-break-after:avoid}
.cover{margin-top:90mm}p{orphans:2;widows:2}</style></head><body>${cover}${flatHtml(flat,opts)}</body></html>`;
  const fr=h('iframe',{style:'position:fixed;right:0;bottom:0;width:0;height:0;border:0',srcdoc:html,title:'Impresión'});
  fr.onload=()=>{setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){toast('No se pudo abrir el cuadro de impresión')}setTimeout(()=>fr.remove(),60000)},300)};
  document.body.append(fr);
}

/* ---------- diálogo de exportación ---------- */
async function openExport(){
  await flushSave();
  const sel=S.sel&&byId(S.sel);
  const scope=h('select',{class:'fld'},
    h('option',{value:'all'},'Todo el manuscrito'),
    sel&&sel.section==='ms'?h('option',{value:'sel'},'Solo «'+(sel.title||'Sin título')+'»'):null);
  const fmtSel=h('select',{class:'fld'},
    h('option',{value:'docx'},'Word (.docx)'),
    h('option',{value:'epub'},'Libro electrónico (.epub)'),
    h('option',{value:'pdf'},'PDF (abre el cuadro de imprimir)'),
    h('option',{value:'txt'},'Texto plano (.txt)'),
    h('option',{value:'md'},'Markdown (.md)'));
  const chk=(label,on)=>{const i=h('input',{type:'checkbox'});i.checked=on;return {i,el:h('label',{class:'chk'},i,' '+label)}};
  const cover=chk('Portada con título y autor',true),st=chk('Mostrar títulos de las escenas',false),pb=chk('Cada capítulo en página nueva',true);
  modal('Exportar',h('div',{},
    h('label',{class:'lb'},'Qué exportar'),scope,
    h('label',{class:'lb'},'Formato'),fmtSel,
    cover.el,st.el,pb.el,
    h('p',{class:'hint'},'Se exportan las escenas y carpetas del manuscrito que tengan marcada la opción «Incluir al exportar». Las fichas y notas no se exportan.')),
    [{t:'Cancelar'},{t:'Exportar',cls:'pri',fn:()=>{
      const opts={cover:cover.i.checked,sceneTitles:st.i.checked,pageBreak:pb.i.checked};
      const entries=compile(scope.value==='sel'?S.sel:null,opts);
      const flat=flatten(entries,opts);
      if(!flat.length){toast('No hay nada que exportar');return false}
      const f=fmtSel.value,name=slug(S.p.name);
      if(f==='docx')download(buildDocx(S.p,flat,opts),name+'.docx');
      else if(f==='epub')download(buildEpub(S.p,flat,opts),name+'.epub');
      else if(f==='pdf')printBook(S.p,flat,opts);
      else download(buildText(S.p,flat,f==='md'),name+(f==='md'?'.md':'.txt'));
    }}]);
}

/* ---------- copias de seguridad ---------- */
async function backupDownload(){
  await flushSave();
  const snaps=(await DB.all('snaps')).filter(s=>s.project===S.p.id);
  const data={app:'entrelineas',version:1,exported:new Date().toISOString(),project:S.p,items:S.items,snaps};
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),slug(S.p.name)+' copia '+today()+'.json');
  Pref.set('lastBackup',Date.now());
  toast('Copia de seguridad descargada');
}
function openBackup(){
  const last=Pref.get('lastBackup',0);
  modal('Copia de seguridad',h('div',{},
    h('p',{},'Tus textos viven solo en este dispositivo. Una copia de seguridad es un archivo que puedes guardar en Drive, enviarte por correo o pasar a otro móvil.'),
    h('p',{class:'hint'},last?'Última copia descargada: '+fmtDate(last):'Todavía no has descargado ninguna copia.')),
    [{t:'Importar…',fn:()=>{importBackup();return false}},{t:'Descargar copia',cls:'pri',fn:backupDownload}]);
}
function importBackup(){
  const inp=h('input',{type:'file',accept:'.json,application/json',style:'display:none'});
  inp.onchange=async()=>{
    const f=inp.files[0];inp.remove();if(!f)return;
    try{
      const d=JSON.parse(await f.text());
      if(d.app!=='entrelineas'||!d.project||!Array.isArray(d.items))throw new Error('formato');
      const map={};d.items.forEach(i=>map[i.id]=uid());
      const pid=uid();
      const project={...d.project,id:pid,updated:Date.now(),name:d.project.name+(await DB.get('projects',d.project.id)?' (importado)':'')};
      const items=d.items.map(i=>({...i,id:map[i.id],project:pid,parent:i.parent?map[i.parent]||null:null}));
      const snaps=(d.snaps||[]).filter(s=>map[s.item]).map(s=>({...s,id:uid(),item:map[s.item],project:pid}));
      await DB.put('projects',project);await DB.putMany('items',items);await DB.putMany('snaps',snaps);
      toast('Proyecto importado');
      await openProject(pid);
    }catch(e){toast('Ese archivo no es una copia de Entrelíneas')}
  };
  document.body.append(inp);inp.click();
}
