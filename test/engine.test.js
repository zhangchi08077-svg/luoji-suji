/* 运行：node test/engine.test.js   全部通过才能推送 */
const assert=require("assert"),E=require("../engine.js"),{CARDS,UNITS}=require("../data.js");
const IDS=CARDS.map(c=>c[0]);let n=0;const t=(name,f)=>{f();n++;console.log("通过  "+name)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let x=Math.imul(s^s>>>15,1|s);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296};
const skip=(S,k)=>{S.n+=k-1};
t("数据：54 张卡，编号不重复，单元有效",()=>{assert.equal(CARDS.length,54);assert.equal(new Set(IDS).size,54);assert.equal(new Set(CARDS.map(c=>c[1])).size,54);CARDS.forEach(c=>assert(c[1]&&UNITS[c[2]]&&typeof c[3]==="string"))});
t("新题第一次就会：隔 20、50、120 张，第 4 次进入稳定",()=>{const S=E.fresh();const gaps=[];E.judge(S,"1",true,1);assert.equal(E.group(S.it["1"]),"mid");
  for(let i=0;i<3;i++){const g=S.it["1"].due-S.n;gaps.push(g);skip(S,g);E.judge(S,"1",true,1)}assert.deepEqual(gaps,[20,50,120]);assert.equal(E.group(S.it["1"]),"firm")});
t("不会之后：隔 3、8、20 张，连续答对 3 次才离开薄弱",()=>{const S=E.fresh();E.judge(S,"1",false,1);const gaps=[],gs=[];
  for(let i=0;i<3;i++){const g=S.it["1"].due-S.n;gaps.push(g);skip(S,g);E.judge(S,"1",true,1);gs.push(E.group(S.it["1"]))}assert.deepEqual(gaps,[3,8,20]);assert.deepEqual(gs,["weak","weak","mid"])});
t("会了又忘：连续答对 5 次照样稳定，没有历史惩罚",()=>{const S=E.fresh();for(const ok of [0,1,0,1,1,1,1,1]){if(S.it["1"])skip(S,S.it["1"].due-S.n);E.judge(S,"1",!!ok,1)}assert.equal(E.group(S.it["1"]),"firm");assert.equal(S.it["1"].hist.length,8)});
t("稳定的题判不会：立刻回到薄弱，3 张后再考",()=>{const S=E.fresh();S.n=500;S.it["1"]={L:5,due:500,hist:[[1,1,200]]};E.judge(S,"1",false,1);assert.equal(S.it["1"].L,0);assert.equal(S.it["1"].due-S.n,3);assert.equal(E.group(S.it["1"]),"weak")});
t("太早答对不升级",()=>{const S=E.fresh();E.judge(S,"1",true,1);const d=S.it["1"].due;skip(S,5);E.judge(S,"1",true,1);assert.equal(S.it["1"].L,2);assert.equal(S.it["1"].due,d);assert.equal(S.it["1"].hist.length,2)});
t("没救回来的题满 15 条时，不出新题",()=>{const S=E.fresh();S.n=100;for(let i=0;i<15;i++)S.it[IDS[i]]={L:0,due:900,hist:[[1,0,99]]};for(let s=0;s<50;s++)assert(S.it[E.pick(S,IDS,null,rng(s))]);delete S.it[IDS[0]];S.it[IDS[1]].due=900;assert(!S.it[E.pick(S,IDS,null,rng(1))])});
t("重新加强：回到薄弱，不占用张数，历史保留",()=>{const S=E.fresh();E.judge(S,"1",true,1);const b=S.n;E.weaken(S,"1",2);assert.equal(S.n,b);assert.equal(E.group(S.it["1"]),"weak");assert.equal(S.it["1"].hist.length,2)});
t("随机 20000 次：不连续出同一条，每条都反复出现，薄弱题不提前，数据不坏",()=>{for(let seed=1;seed<=5;seed++){const S=E.fresh(),R=rng(seed),last={},seen={};let cur=null,maxGap=0;
  for(let k=1;k<=20000;k++){const id=E.pick(S,IDS,cur,R),r=S.it[id];assert(IDS.includes(id)&&id!==cur);
    if(r&&r.L<=1&&last[id])assert(k-last[id]>=E.GAPS[r.L],"薄弱题出现得太早");if(last[id]&&k>3000)maxGap=Math.max(maxGap,k-last[id]);last[id]=k;seen[id]=(seen[id]||0)+1;E.judge(S,id,R()<.8,k);cur=id}
  for(const i of IDS){assert(seen[i]>20);const r=S.it[i];assert(Number.isInteger(r.due)&&r.L>=0&&r.L<=5&&r.hist.length===seen[i])}assert(maxGap<700,"有题太久没出现 "+maxGap)}});
t("判过会或不会的卡，再出现时不能免试",()=>{const S=E.fresh();assert(E.canExempt(S,"1"));assert(!E.canExempt(S,null));
  E.judge(S,"1",true,1);E.judge(S,"2",false,1);const was=JSON.stringify(S);for(const i of ["1","2"]){assert(!E.canExempt(S,i));E.exempt(S,i,9)}assert.equal(JSON.stringify(S),was)});
t("没判过的卡：免试、拉回、再免试，不限次数，中间隔多少张都行",()=>{const S=E.fresh(),R=rng(5);let c=null;for(let r=0;r<30;r++){assert(E.canExempt(S,"3"));E.exempt(S,"3",r+1);assert(S.ex["3"]);
  for(let k=0;k<r;k++){c=E.pick(S,IDS,c,R);assert(c!=="3");E.judge(S,c,true,k)}r%2?E.restore(S,"3"):E.undoExempt(S,"3");assert(!S.ex["3"]&&!S.it["3"])}
  E.judge(S,"3",true,1);assert(!E.canExempt(S,"3"))});
t("免试后不再出题、不计入其他统计；全部免试返回空；只剩一条也能背",()=>{const S=E.fresh();E.exempt(S,"1",2);E.exempt(S,"2",3);assert.deepEqual(E.count(S),{weak:0,mid:0,firm:0,ex:2});
  let c=null;const R=rng(7);for(let k=0;k<5000;k++){c=E.pick(S,IDS,c,R);assert(c!=="1"&&c!=="2");E.judge(S,c,R()<.8,k)}
  const A=E.fresh();IDS.forEach(i=>E.exempt(A,i,3));assert.equal(E.pick(A,IDS,"1"),null);E.restore(A,"5");assert.equal(E.pick(A,IDS,"5"),"5")});
t("旧版进度能直接读取：v1 没有免试字段；v3 被拉回后失去资格的卡恢复资格，真判过的记录不动",()=>{const S=E.fresh();E.judge(S,"1",true,1);const o=JSON.parse(JSON.stringify(S));delete o.ex;assert.deepEqual(E.parse(JSON.stringify(o),IDS),S);
  const v3=JSON.parse(JSON.stringify(S));v3.ex={"9":5};for(const i of ["8","9"])v3.it[i]={L:2,due:22,hist:[[5,1,2,"exempt"]]};v3.it["7"]={L:0,due:9,hist:[[5,1,2,"exempt"],[6,0,6]]};
  const N=E.parse(JSON.stringify(v3),IDS);assert(N.ex["9"]&&!N.it["9"]&&!N.it["8"]);assert(E.canExempt(N,"8"));assert(!E.canExempt(N,"7"));assert.deepEqual(N.it["7"].hist,[[6,0,6]]);assert.deepEqual(N.it["1"],S.it["1"])});
t("备份能原样恢复；历史口诀和法律速记的备份、残缺备份会被拒绝",()=>{const S=E.fresh(),R=rng(3);let c=null;for(let k=1;k<300;k++){c=E.pick(S,IDS,c,R);E.judge(S,c,R()<.7,k)}S.day="2026-12-27";S.today=9;assert.deepEqual(E.parse(JSON.stringify(S),IDS),S);
  for(const bad of [JSON.stringify(S).replace("lj-suji","fl-suji"),'{"n":3,"day":"x","today":1,"it":{"1":{"s":"ok","t":1}}}','{"v":2,"n":3,"it":{}}',JSON.stringify(S).slice(0,200),"","null",'{"app":"lj-suji","v":2,"n":1,"it":{"1":{"L":9,"due":1,"hist":[[1,1,1]]}}}'])assert.throws(()=>E.parse(bad,IDS))});
console.log("\n"+n+" 项测试全部通过");
