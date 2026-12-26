/* 梯子算法：全部是纯函数，不碰界面。唯一的调度单位是“判定张数” n，不看日期。
   记录 it[id] = { L:等级0-5, due:第几张到期, hist:[[时间戳, 1会/0不会, 当时的n, 来源]] }，hist 只追加不删除。
   免试 ex[id] = 时间戳：不再出题。能不能免试只看一件事：这张卡判过会/不会没有。没判过就能免；免了再拉回来，等于没动过，还能再免，不限次数、不限时间。 */
const Engine=(()=>{
  const GAPS=[3,8,20,50,120,300],TOP=GAPS.length-1,GATE=15,APP="lj-suji",V=2;
  const fresh=()=>({app:APP,v:V,n:0,day:"",today:0,it:{},ex:{}});
  const misses=r=>r.hist.reduce((a,h)=>a+(h[1]?0:1),0);
  /* 判过不会的，要连续答对 3 次才离开“薄弱”；第一次就会的，直接算“巩固中” */
  const isWeak=r=>r.L<=1||r.L===2&&misses(r)>0;
  const group=r=>isWeak(r)?"weak":r.L<TOP?"mid":"firm";
  const last=r=>r.hist[r.hist.length-1][2];
  const count=S=>{const c={weak:0,mid:0,firm:0,ex:Object.keys(S.ex).length};for(const k in S.it)if(!S.ex[k])c[group(S.it[k])]++;return c};
  /* 还没救回来的题（判过不会、等级还在 0/1）太多时，先不出新题 */
  const struggling=S=>{let c=0;for(const k in S.it)if(!S.ex[k]&&S.it[k].L<=1)c++;return c};

  function judge(S,id,ok,now,src){
    S.n++;const r=S.it[id],h=[now,ok?1:0,S.n];if(src)h.push(src);
    if(!r){const L=ok?2:0;S.it[id]={L,due:S.n+GAPS[L],hist:[h]};return S}
    if(!ok){r.L=0;r.due=S.n+GAPS[0]}
    else{
      /* 提前抽到的题，隔够一半才算真记住、才升级；太早答对不升级，按原计划再考 */
      const since=S.n-(r.due-GAPS[r.L]);
      if(since>=GAPS[r.L]/2){r.L=Math.min(TOP,r.L+1);r.due=S.n+GAPS[r.L]}
    }
    r.hist.push(h);return S;
  }
  /* 清单里的“重新加强”：不占用判定张数 */
  function weaken(S,id,now){const r=S.it[id];r.L=0;r.due=S.n+GAPS[0];r.hist.push([now,0,S.n,"manual"]);return S}

  const canExempt=(S,id)=>id!==null&&!S.it[id]&&!S.ex[id];
  /* 免试也算翻过一张卡，所以 n 照样 +1；undo 是刚免完就退回，restore 是从清单里拉回 */
  function exempt(S,id,now){if(!canExempt(S,id))return S;S.n++;S.ex[id]=now;return S}
  function undoExempt(S,id){if(S.ex[id]){delete S.ex[id];S.n--}return S}
  function restore(S,id){delete S.ex[id];return S}

  function pick(S,ids,cur,rnd){
    rnd=rnd||Math.random;
    const next=S.n+1,open=ids.filter(i=>!S.ex[i]),others=open.filter(i=>i!==cur);if(!others.length)return open.length?open[0]:null;
    const seen=others.filter(i=>S.it[i]),unseen=others.filter(i=>!S.it[i]);
    const byNeed=(a,b)=>{const x=S.it[a],y=S.it[b];return x.L-y.L||misses(y)-misses(x)||x.due-y.due};
    const due=seen.filter(i=>S.it[i].due<=next).sort(byNeed);
    /* 1. 判过不会、还没救回来的，到期必先出 */
    const urgent=due.filter(i=>isWeak(S.it[i]));
    if(urgent.length)return urgent[0];
    /* 2. 先把整份清单扫完一遍：新题排在“本来就会”的复习前面 */
    if(unseen.length&&(struggling(S)<GATE||!seen.length))return unseen[Math.floor(rnd()*unseen.length)];
    /* 3. 其余到期的 */
    if(due.length)return due[0];
    /* 4. 没有到期的，也不出新题：拿已经较稳的题垫一张，让薄弱题的间隔保持真实 */
    const ratio=i=>(next-last(S.it[i]))/GAPS[S.it[i].L];
    const firm=seen.filter(i=>S.it[i].L>=3),pool=firm.length?firm:seen.length?seen:unseen;
    return pool.sort((a,b)=>ratio(b)-ratio(a))[0];
  }

  /* 恢复备份前的检查：不是本程序的、残缺的一律拒绝；不认识的编号丢掉 */
  function parse(text,ids){
    const r=JSON.parse(text);
    if(!r||r.app!==APP||r.v!==V||!Number.isInteger(r.n)||typeof r.it!=="object"||!r.it)throw new Error("bad");
    const S=fresh();S.n=r.n;S.day=String(r.day||"");S.today=Number.isInteger(r.today)?r.today:0;
    for(const id of ids){const x=r.it[id];if(!x)continue;
      if(!Number.isInteger(x.L)||x.L<0||x.L>TOP||!Number.isInteger(x.due)||!Array.isArray(x.hist)||!x.hist.length||!x.hist.every(h=>Array.isArray(h)&&h.length>=3&&h.slice(0,3).every(Number.isFinite)))throw new Error("bad");
      /* v3 会给免试的卡补一条“exempt”记录，那不是真的判过，去掉 */
      const hist=x.hist.filter(h=>h[3]!=="exempt");if(hist.length)S.it[id]={L:x.L,due:x.due,hist}}
    if(r.ex&&typeof r.ex==="object")for(const id of ids)if(Number.isFinite(r.ex[id]))S.ex[id]=r.ex[id];
    return S;
  }
  return {GAPS,GATE,TOP,fresh,group,misses,count,struggling,judge,weaken,canExempt,exempt,undoExempt,restore,pick,parse};
})();
if(typeof module!=="undefined")module.exports=Engine;
