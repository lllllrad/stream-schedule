function shift(d,n){
  const t=new Date(d+'T12:00:00')
  t.setDate(t.getDate()+n)
  return iso(t)
}
function monday(d){return shift(d,-((new Date(d+'T12:00:00').getDay()+6)%7))}
const today=()=>monday(iso(new Date()))
const key=s=>s.mode==='fixed'?'fixed':s.date
const fresh=()=>({mode:'fixed',date:today(),heading:'고정 방송 일정',rows:structuredClone(defaults)})
let library=new Map(), state, db, pending=0, failed=false
const cache=new Map()
function img(src){
  if(!src)return null
  if(!cache.has(src)){
    const i=new Image()
    cache.set(src,i)
    i.onload=i.onerror=refresh
    i.src=embedded[src]||src
  }
  return cache.get(src)
}
const sources=()=>[BG,...state.rows.map(r=>r.art===null?ARTS[r.cat]:r.art)].filter(Boolean)
function refresh(){
  const used=new Set(sources())
  for(const src of cache.keys())if(!used.has(src))cache.delete(src)
  draw()
  $('warning').textContent=[...used].some(s=>img(s).complete&&!img(s).naturalWidth)?'삽화를 불러오지 못했습니다. 경로를 확인하거나 이미지 파일을 선택하세요.':''
}
function validate(s){
  if(!['dated','fixed'].includes(s.mode)||typeof s.heading!=='string'||typeof s.date!=='string'||
    !/^\d{4}-\d\d-\d\d$/.test(s.date)||shift(s.date,0)!==s.date||!Array.isArray(s.rows)||s.rows.length!==7)throw Error()
  const rows=s.rows.map(({cat,time,title,sub,art})=>{
    if(!cats.includes(cat)||![time,title,sub].every(v=>typeof v==='string')||
      !(art===null||typeof art==='string'&&(!art||/^data:image\//i.test(art)||/^(?![a-z]+:|[\/\\])/i.test(art))))throw Error()
    return {cat,time,title,sub,art}
  })
  return {mode:s.mode,heading:s.heading,date:monday(s.date),rows}
}
function notice(msg,warn=false){
  $('status').textContent=msg
  $('status').classList.toggle('warn',warn)
}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('stream-schedule-studio',1)
    req.onblocked=reject
    req.onupgradeneeded=()=>req.result.createObjectStore('plans')
    req.onerror=reject
    req.onsuccess=()=>{
      db=req.result
      const all=db.transaction('plans').objectStore('plans').getAll()
      all.onsuccess=()=>resolve(all.result.map(validate))
      all.onerror=reject
    }
  })
}
const dirty=new Set()
function write(all=false){
  if(all)library.forEach((_,k)=>dirty.add(k))
  else dirty.add(key(state))
  const batch=new Map([...dirty].map(k=>[k,library.get(k)]))
  dirty.clear()
  pending++
  notice('저장 중…')
  const finish=ok=>{
    pending--
    if(!ok)batch.forEach((_,k)=>dirty.add(k))
    failed=dirty.size>0
    if(failed)notice('저장 실패 · 전체 백업을 받아 주세요',true)
    else if(!pending)notice('✓ 자동 저장됨')
  }
  try{
    const tx=db.transaction('plans','readwrite')
    tx.oncomplete=()=>finish(true)
    tx.onabort=()=>finish(false)
    const store=tx.objectStore('plans')
    batch.forEach((s,k)=>s?store.put(s,k):store.delete(k))
  }catch{finish(false)}
}
window.onbeforeunload=e=>{if(pending||failed){e.preventDefault();e.returnValue=true}}
function updateList(){
  $('remove').hidden=state.mode==='fixed'||!library.has(key(state))
  const keys=[...library.keys()].filter(k=>k!=='fixed').sort().reverse()
  $('archive').replaceChildren(new Option('보관함 · '+keys.length+'주',''),new Option('고정 일정','fixed'),...keys.map(k=>new Option(k+' ~ '+shift(k,6).slice(5),k)))
  $('hint').textContent=state.mode==='fixed'?'고정 일정은 새 주의 기본값입니다. 이미 저장된 주에는 영향을 주지 않습니다.':
    library.has(key(state))?'보관함에 있는 일정입니다. 수정하면 이 주에만 반영됩니다.':'새 주의 초안입니다. 수정하거나 PNG 또는 현재 일정을 저장하면 보관함에 추가됩니다.'
}
function change(){
  const k=key(state), added=!library.has(k)
  library.set(k,state)
  if(added)updateList()
  refresh()
  write()
}
function show(k){
  if(k!=='fixed')lastWeek=k
  state=library.get(k)|| (k==='fixed'?fresh():{mode:'dated',date:k,heading:'방송 일정',rows:structuredClone((library.get('fixed')||fresh()).rows)})
  edit()
}
function control(tag,label){
  const el=document.createElement(tag)
  el.setAttribute('aria-label',label)
  return el
}
function button(label,fn){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=fn
  return b
}
async function upload(file,row){
  if(!file)return
  const owner=state
  try{
    const pic=new Image(),url=URL.createObjectURL(file)
    pic.src=url
    try{await pic.decode()}finally{URL.revokeObjectURL(url)}
    if(owner!==state||!state.rows.includes(row))return
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,960/pic.naturalWidth,300/pic.naturalHeight)
    canvas.width=Math.max(1,Math.round(pic.naturalWidth*ratio))
    canvas.height=Math.max(1,Math.round(pic.naturalHeight*ratio))
    canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height)
    row.art=canvas.toDataURL('image/webp',.95)
    change();edit()
  }catch{alert('이미지를 읽을 수 없습니다. PNG, JPG 또는 WebP 파일을 선택하세요.')}
}
function edit(){
  const fixed=state.mode==='fixed'
  for(const k of ['mode','date','heading'])$(k).value=state[k]
  for(const k of ['dates','copy','template'])$(k).hidden=fixed
  $('week').textContent=state.date.replaceAll('-','.')+' – '+shift(state.date,6).slice(5).replace('-','.')
  $('entries').replaceChildren()
  state.rows.forEach((r,i)=>{
    const day=days[i]+'요일 '
    const article=document.createElement('article'),badge=document.createElement('div'),fields=document.createElement('div')
    badge.className='day'+(r.cat==='휴방'?' off':'')
    badge.textContent=days[i]
    if(!fixed)badge.append(Object.assign(document.createElement('small'),{textContent:date(i)}))
    fields.className='fields'
    const select=control('select',day+'분류')
    cats.forEach(cat=>select.add(new Option(cat,cat)))
    select.value=r.cat
    select.onchange=()=>{
      let old=r.cat
      r.cat=select.value;r.art=null
      if(!r.title||r.title===old||r.cat==='휴방'||old==='휴방'||r.title===defaults[i].title){r.title=r.cat;r.sub=''}
      if(r.cat==='휴방')r.time=''
      else if(old==='휴방')r.time='오후 8시'
      change();edit()
    }
    function input(k,label){
      const el=control('input',day+label)
      el.placeholder=label;el.value=r[k]
      el.oninput=()=>{r[k]=el.value;change()}
      if(k==='time'&&r.cat==='휴방'){el.disabled=true;el.placeholder='휴방'}
      return el
    }
    const desc=document.createElement('div')
    desc.className='desc'
    desc.append(input('title','방송 제목'),input('sub','부가 설명'))
    const detail=document.createElement('details'),summary=document.createElement('summary'),tools=document.createElement('div')
    summary.textContent=r.art===null?'삽화':r.art?'내 삽화':'없음'
    tools.className='line'
    const file=control('input',day+'이미지 선택')
    file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true
    file.onchange=()=>upload(file.files[0],r)
    const path=control('input',day+'삽화 경로')
    path.placeholder='assets/custom.png'
    if(r.art&&!r.art.startsWith('data:'))path.value=r.art
    function setArt(value){r.art=value;change();edit()}
    tools.append(file,button('파일 선택',()=>file.click()),button('기본 삽화',()=>setArt(null)),button('제거',()=>setArt('')),path,button('경로 적용',()=>{
      if(/^(?:[a-z]+:|[\/\\])/i.test(path.value.trim()))return alert('상대 경로를 입력하세요.')
      setArt(path.value.trim()||null)
    }))
    detail.append(summary,tools)
    fields.append(select,input('time','시작 시간'),detail,desc)
    article.append(badge,fields)
    $('entries').append(article)
  })
  updateList();refresh()
}
$('heading').oninput=e=>{state.heading=e.target.value;change()}
$('date').onchange=e=>{if(e.target.value)show(monday(e.target.value))}
$('prev').onclick=()=>show(shift(state.date,-7))
$('next').onclick=()=>show(shift(state.date,7))
$('today').onclick=()=>show(today())
$('archive').onchange=e=>{if(e.target.value)show(e.target.value)}
let lastWeek=today()
$('mode').onchange=e=>{
  if(e.target.value==='fixed'){lastWeek=state.date;show('fixed')}
  else show(lastWeek)
}
$('remove').onclick=()=>{
  const k=key(state)
  if(k==='fixed'||!library.has(k)||!confirm(k+' 주의 저장된 일정을 삭제할까요? 백업이 없으면 복구할 수 없습니다.'))return
  library.delete(k)
  show(k)
  write()
}
function replaceRows(rows,label){
  if(!rows)return alert('지난주에 저장한 일정이 없습니다.')
  if(confirm(label+'으로 현재 7일의 내용을 바꿀까요?')){
    state.rows=structuredClone(rows)
    change();edit()
  }
}
$('copy').onclick=()=>replaceRows(library.get(shift(state.date,-7))?.rows,'지난주 일정')
$('template').onclick=()=>replaceRows((library.get('fixed')||fresh()).rows,'고정 일정')
$('reset').onclick=()=>replaceRows(defaults,'처음 제공된 일정')
function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function json(data,name){
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),name+'.json')
}
$('export').onclick=()=>{change();json(state,'schedule-'+key(state))}
$('backup').onclick=()=>{
  const plans=new Map(library)
  if(!plans.size)plans.set(key(state),state)
  json({version:6,active:key(state),plans:[...plans.values()]},'schedule-backup-'+iso(new Date()))
}
function restore(data){
  const group=data.version===6
  const plans=group?data.plans.map(validate):[validate(data)]
  const keys=new Set(plans.map(key))
  if(!plans.length||keys.size!==plans.length)throw Error()
  const count=plans.filter(p=>library.has(key(p))).length
  if(!confirm((group?'전체 백업 '+plans.length+'건':key(plans[0])==='fixed'?'고정 일정':plans[0].date+' 주간 일정')+'을 불러올까요?'+(count?' 기존 일정 '+count+'건이 덮어써집니다.':'')))return
  plans.forEach(p=>library.set(key(p),p))
  show(keys.has(data.active)?data.active:key(plans[0]))
  write(true)
}
$('import').onclick=()=>$('jsonfile').click()
$('jsonfile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{restore(JSON.parse(await file.text()))}
  catch{alert('일정 파일을 읽을 수 없습니다. v5 설정 또는 스튜디오 JSON 파일을 선택하세요.')}
  e.target.value=''
}
$('save').onclick=async()=>{
  $('save').disabled=true
  try{
    const current=state
    await Promise.all(sources().map(src=>img(src).decode()))
    if(current!==state)return
    change()
    const name='schedule-'+key(state)+'.png'
    const blob=await new Promise(resolve=>$('poster').toBlob(resolve,'image/png'))
    if(!blob)throw Error()
    download(blob,name)
  }catch{alert('PNG 저장 실패. 삽화 경로를 확인하세요. 직접 실행 중이라면 삽화에서 파일 선택으로 이미지를 넣어 주세요.')}
  finally{$('save').disabled=false}
}
async function init(){
  document.querySelector('main').inert=true
  document.querySelector('header').inert=true
  let start=today()
  try{
    const plans=await openDB()
    notice("자동 저장 켜짐")
    plans.forEach(p=>library.set(key(p),p))
    if(!plans.length && !localStorage.getItem('studio-v5-migrated')){
      try{
        const old=validate(JSON.parse(localStorage.getItem('schedule-v5')))
        start=key(old)
        library.set(start,old)
        state=old;write();localStorage.setItem('studio-v5-migrated','yes')
      }catch{}
    }
  }catch{
    db=null
    notice('자동 저장 불가 · 전체 백업을 이용하세요',true)
  }
  show(start)
  document.querySelector('main').inert=false
  document.querySelector('header').inert=false
}
const ready=init()
