window.confirm=()=>true
window.alert=msg=>{throw Error(msg)}
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
ready.then(async()=>{
  check(db,'DB')
  show('2026-12-28')
  check(date(6)==='01/03','year')
  state.heading='테스트';change()
  $('next').click()
  check(state.heading!=='테스트','independent')
  $('copy').click()
  show('fixed')
  state.rows[1].title='template';change()
  show('2027-01-18')
  check(state.rows[1].title==='template','fixed')
  let backup
  json=d=>backup=structuredClone(d)
  $('backup').click()
  library.clear()
  restore(backup)
  check(library.get('2026-12-28').heading==='테스트','restore')
  restore({...fresh(),mode:'dated',date:'2026-12-16'})
  check(state.date==='2026-12-14','v5')
  let png
  download=b=>png=b
  await $('save').onclick()
  check(png?.size>10000,'png')
  const pic=await createImageBitmap(png)
  check(pic.width===1920&&pic.height===1080,'dimensions')
  const saved=await new Promise(resolve=>{let req=db.transaction('plans').objectStore('plans').getAll();req.onsuccess=()=>resolve(req.result)})
  check(saved.some(s=>s.heading==='테스트'),'persist')
  show('2027-01-04');document.getElementById('remove').click();check(!library.has('2027-01-04'),'delete');show('2026-12-14');document.title='PASS '+png.size
}).catch(e=>document.title='FAIL '+e.message)
const tick=setInterval(()=>{if(/PASS|FAIL/.test(document.title))clearInterval(tick)},1)
