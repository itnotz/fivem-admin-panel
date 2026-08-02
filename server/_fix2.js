const fs=require('fs'), path=require('path'), dir=path.join(process.cwd(),'routes');
const CANDIDATES=['authMiddleware','requirePage','requirePageWrite','requireCapability',
  'hasPage','hasPageWrite','hasCapability','adminOnly','adminOrManagement','managementOnly',
  'managementOrAdmin','logDirect','auditLog'];
let fixed=0;
for(const fn of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){
  const fp=path.join(dir,fn); const src=fs.readFileSync(fp,'utf8');
  const m=src.match(/const \{[^}]*\} = require\('\.\.\/middleware'\);/);
  if(!m) continue;
  const body=src.slice(m.index+m[0].length);          // everything after the import
  const needed=CANDIDATES.filter(n=>{
    const re=new RegExp('\b'+n.replace(/[.*+?^${}()|[\]\]/g,'\$&')+'\b');
    return re.test(body);
  });
  const rebuilt=`const { ${needed.join(', ')} } = require('../middleware');`;
  if(rebuilt!==m[0]){
    fs.writeFileSync(fp, src.slice(0,m.index)+rebuilt+src.slice(m.index+m[0].length));
    fixed++; console.log(`  ${fn.padEnd(24)} ${needed.join(', ')}`);
  }
}
console.log(`\nrepaired ${fixed}`);
