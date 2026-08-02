const fs=require('fs'), path=require('path'), dir=path.join(process.cwd(),'routes');
let fixed=0;
for(const fn of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){
  const fp=path.join(dir,fn); let src=fs.readFileSync(fp,'utf8');
  const m=src.match(/const \{([^}]*)\} = require\('\.\.\/middleware'\);/);
  if(!m) continue;
  const orig=m[0];
  // Drop the bogus call-expression tokens the swap injected, then dedupe.
  let names=m[1].split(',').map(s=>s.trim()).filter(Boolean)
    .filter(n=>!/^requirePageWrite\(/.test(n))
    .filter(n=>!/^requirePage\(/.test(n));
  const body=src.slice(m.index+orig.length);
  // Keep only names actually referenced below the import.
  names=[...new Set(names)].filter(n=>new RegExp(`\b${n}\b`).test(body));
  for(const need of ['requirePage','requirePageWrite']){
    if(new RegExp(`\b${need}\(`).test(body) && !names.includes(need)) names.push(need);
  }
  if(!names.includes('authMiddleware') && /\bauthMiddleware\b/.test(body)) names.unshift('authMiddleware');
  const rebuilt=`const { ${names.join(', ')} } = require('../middleware');`;
  if(rebuilt!==orig){ src=src.slice(0,m.index)+rebuilt+src.slice(m.index+orig.length); fs.writeFileSync(fp,src); fixed++;
    console.log(`  ${fn.padEnd(24)} ${names.join(', ')}`); }
}
console.log(`\nrepaired ${fixed} import lines`);
