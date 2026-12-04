(function() {
  function genDQ() { const t=today(); if(S.qd===t&&S.dq.length) return; const l=tlog(); S.dq=[...DQUESTS].sort(()=>Math.random()-0.5).slice(0,4).map(q=>{ const o=DQUESTS.find(x=>x.id===q.id); return {id:q.id,d:q.d,xp:q.xp,done:!!(o&&o.c(S,l))}; }); S.qd=t; }
  function genWQ() { const w=ws(); if(S.wqd===w&&S.wq.length) return; S.wq=[...WQUESTS].sort(()=>Math.random()-0.5).slice(0,5).map(q=>{ const o=WQUESTS.find(x=>x.id===q.id); return {id:q.id,d:q.d,xp:q.xp,done:!!(o&&o.c(S))}; }); S.wqd=w; }
  function genMQ() { const m=ms(); if(S.mqd===m&&S.mq.length) return; S.mq=[...MQUESTS].sort(()=>Math.random()-0.5).slice(0,7).map(q=>{ const o=MQUESTS.find(x=>x.id===q.id); return {id:q.id,d:q.d,xp:q.xp,done:!!(o&&o.c(S))}; }); S.mqd=m; }
  function genYQ() { const y=ys(); if(S.yqd===y&&S.yq.length) return; S.yq=[...YQUESTS].sort(()=>Math.random()-0.5).slice(0,10).map(q=>{ const o=YQUESTS.find(x=>x.id===q.id); return {id:q.id,d:q.d,xp:q.xp,done:!!(o&&o.c(S))}; }); S.yqd=y; }
  function genLQ() { if(!S.lq) S.lq=[]; const existing=new Set(S.lq.map(q=>q.id)); for(const q of LQUESTS) if(!existing.has(q.id)) S.lq.push({id:q.id,d:q.d,xp:q.xp,done:!!q.c(S)}); S.lqd='set'; }
  function checkQ() {
    let u=false, gained=0; const l=tlog(); const completed=[];
    for(const q of S.dq){ const o=DQUESTS.find(x=>x.id===q.id); if(o&&!q.done&&o.c(S,l)){ q.done=true; gained+=q.xp; S.tq++; trackQuestXP('daily',q.xp); completed.push(q); u=true; } }
    for(const q of S.wq){ const o=WQUESTS.find(x=>x.id===q.id); if(o&&!q.done&&o.c(S)){ q.done=true; gained+=q.xp; S.tq++; trackQuestXP('weekly',q.xp); completed.push(q); u=true; } }
    for(const q of S.mq){ const o=MQUESTS.find(x=>x.id===q.id); if(o&&!q.done&&o.c(S)){ q.done=true; gained+=q.xp; S.tq++; trackQuestXP('monthly',q.xp); completed.push(q); u=true; } }
    for(const q of S.yq){ const o=YQUESTS.find(x=>x.id===q.id); if(o&&!q.done&&o.c(S)){ q.done=true; gained+=q.xp; S.tq++; trackQuestXP('yearly',q.xp); completed.push(q); u=true; } }
    for(const q of S.lq){ const o=LQUESTS.find(x=>x.id===q.id); if(o&&!q.done&&o.c(S)){ q.done=true; gained+=q.xp; S.tq++; trackQuestXP('lifetime',q.xp); completed.push(q); u=true; } }
    if(u){
      applyXpDelta(gained);
      checkA();
      saveState();
      if (typeof window !== 'undefined' && typeof window.toast === 'function') {
        const ico = (typeof window.iqIcon === 'function') ? window.iqIcon('scroll') : '';
        const trFn = (typeof window.t === 'function') ? window.t : function(k) { return k; };
        const nfmt = (typeof window.iqFormatNum === 'function') ? window.iqFormatNum : function(v) { return String(v); };
        const msg = completed.length === 1
          ? trFn('Quest Completed') + ': ' + trFn(completed[0].d) + ' (+' + nfmt(gained) + ' XP)'
          : nfmt(completed.length) + ' ' + trFn('Quests Completed') + ' (+' + nfmt(gained) + ' XP)';
        window.toast(ico, msg, false, 3800);
      }
      if (typeof window !== 'undefined') {
        if (typeof window.markDirty === 'function') {
          window.markDirty('quests'); window.markDirty('topbar'); window.markDirty('lv'); window.markDirty('progress');
        }
        if (typeof window.renderHomeQuests === 'function') window.renderHomeQuests();
        if (typeof window.renderQ === 'function') window.renderQ();
        if (typeof window.renderIqFeed === 'function') window.renderIqFeed();
        if (typeof window.renderTopBar === 'function') window.renderTopBar();
        if (typeof window.renderLv === 'function') window.renderLv();
      }
    }
  }
  function trackQuestXP(type, xp) { if (!S.questXP) S.questXP = {daily:0,weekly:0,monthly:0,yearly:0,lifetime:0}; S.questXP[type] = (S.questXP[type] || 0) + xp; S.questXP.lifetime = (S.questXP.lifetime || 0) + xp; }
  function toggleQuest(id,type,xp){ let arr; if(type==='daily') arr=S.dq; else if(type==='weekly') arr=S.wq; else if(type==='monthly') arr=S.mq; else if(type==='yearly') arr=S.yq; else if(type==='lifetime') arr=S.lq; else return; const q=arr.find(x=>x.id===id); if(!q) return; q.done=!q.done; const xpVal=xp||q.xp; if(q.done){ applyXpDelta(xpVal); if (typeof window.iqHaptic === 'function') window.iqHaptic(10); S.tq++; trackQuestXP(type,xpVal); } else { spendXp(xpVal); S.tq=Math.max(0,S.tq-1); trackQuestXP(type,-xpVal); } saveState(); markDirty('quests'); markDirty('topbar'); markDirty('lv'); markDirty('progress'); renderDynamic(); }

  window.genDQ = genDQ;
  window.genWQ = genWQ;
  window.genMQ = genMQ;
  window.genYQ = genYQ;
  window.genLQ = genLQ;
  window.checkQ = checkQ;
  window.trackQuestXP = trackQuestXP;
  window.toggleQuest = toggleQuest;
})();
