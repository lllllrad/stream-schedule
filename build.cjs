const fs=require('fs')
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const original=read('original.txt')
const embedded=Object.fromEntries(fs.readdirSync('assets').filter(f=>f.endsWith('.webp')).map(f=>['assets/'+f,'data:image/webp;base64,'+fs.readFileSync('assets/'+f).toString('base64')]))
const script=[
original.slice(original.indexOf('const BG'),original.indexOf('let now=')),
original.slice(original.indexOf('const iso='),original.indexOf('let state=')),
'const embedded='+JSON.stringify(embedded),
original.slice(original.indexOf('function rect'),original.indexOf('function change()')).replaceAll(';',';\n'),
read('app.js')
].join('\n')
new Function(script)
const html=read('layout.html').replace('/* POSTER */',()=>script)
fs.writeFileSync('index.html',html)
if(fs.existsSync('test.js'))fs.writeFileSync('check.html',html.replace('</script>',()=>read('test.js')+'</script>'))
