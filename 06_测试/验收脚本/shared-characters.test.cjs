const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'../../03_代码/src');
const source = fs.readFileSync(path.join(root,'ui/bird-sequences.js'),'utf8');
const api = vm.runInNewContext(source+'\n;BirdSequences');
const roles = ['naonao','pipi','congcong','lele'];
const full = [72,72,72,72];
const counts = {
  idle:[26,24,34,26], 'sad-idle':[26,25,26,26],
  entrance:full, applause:full, victory:full,
  'success-up':[12,12,24,24], 'fail-up':[12,12,12,12],
  'success-down':[24,24,24,24], 'fail-down':[24,24,24,24]
};
function collectFiles(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(dir,entry.name);
    return entry.isDirectory()?collectFiles(file):[file];
  });
}
test('公共角色库按 24fps 保留逻辑帧，重复画面只存一份',()=>{
  assert.equal(api.fps,24);
  const physical=new Set(), digests=new Map();
  let repeats=0;
  for(const [action,lengths] of Object.entries(counts)){
    roles.forEach((role,i)=>{
      const frames=api.urls(action,i);
      assert.equal(frames.length,lengths[i]);
      frames.forEach((url,n)=>{
        assert.equal(url,api.path(action,n,i));
        assert.ok(url.startsWith('assets/characters/'+role+'-sequences/'),url);
        const file=path.resolve(root,url);
        assert.ok(file.startsWith(path.join(root,'assets/characters')+path.sep));
        if(physical.has(file)){repeats++;return;}
        physical.add(file);
        const digest=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        assert.ok(!digests.has(digest),url+' duplicates '+digests.get(digest));
        digests.set(digest,url);
      });
    });
  }
  assert.equal(repeats,40);
  const stored=collectFiles(path.join(root,'assets/characters')).filter(f=>/frame_\d+\.png$/i.test(f));
  assert.deepEqual(new Set(stored),physical);
  console.log('24fps',physical.size+repeats,'slots',physical.size,'images',repeats,'reused');
});
test('玩法目录不得引入独立角色序列',()=>{
  for(const base of ['assets/team','assets/ui','ui']){
    for(const f of collectFiles(path.join(root,base))){
      const url=path.relative(root,f).split(path.sep).join('/');
      assert.doesNotMatch(url,/(?:角色序列\/|(?:idle|applause|entrance|victory)\/\d+\.(?:png|webp)$|frame_\d+\.png$|review\/(?:闹闹|乐乐|皮皮|聪聪)-\d+\.png$|award-(?:win|clap)\w*\.webp$)/i);
    }
  }
});
