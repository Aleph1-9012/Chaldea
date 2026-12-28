// SPDX-License-Identifier: 0BSD
(()=>{
  const root=document.getElementById('review-map');
  const find=s=>root.querySelector(s);
  const all=s=>[...root.querySelectorAll(s)];
  const scene=find('.scene');
  const reader=find('.reader');
  const iris=find('.iris');
  const code=find('.code');
  const fileInfo=find('.file-info');
  const summary=find('.summary');
  const progress=find('.rule');
  const fill=progress.firstElementChild;
  const check=find('.check');
  const tick=check.querySelector('path');
  const checkLabel=check.querySelector('span');
  const ledger=find('.ledger');
  const picker=find('.sets');
  const flagButton=find('.flag');
  const note=find('.annotation');
  const field=find('.annotation input');
  const importer=find('.importer');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const lf='\n';
  const {min,max,abs,round,floor,sin,cos,PI,exp,hypot}=Math;
  const clamp=(n,l=0,h=1)=>min(h,max(n,l));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const range=(t,l,h)=>smooth((t-l)/(h-l));
  const stateNames=['To check','Checked','Flagged'];
  const statuses=['todo','done','flag'];
  const memory=new Map();
  const art=find('.art img');

  const sources=samples.slice();
  let items=[],current=0,pack=null,book=null,filter='all';
  let pending=0,previous=0,delta=0;
  let visible=true;
  let reading=false,openness=0;
  const look={grid:65,speed:100,accent:'#b01031'};
  let fileTurn=null;
  let checking=null;
  const undoEffects=[];

  function wake() {
    if (!pending && !document.hidden && visible) pending=requestAnimationFrame(paint);
  }

  function paint(t) {
    pending=0;

    if (!visible || document.hidden || !ledger.hidden || !importer.hidden) return;

    delta=previous ? clamp((t-previous)/1000,0,.065)*look.speed/100 : 1/60;
    previous=t;

    if (draw() && !motion.matches) wake();
    else previous=0;
  }

  function surface(w,h) {
    const element=document.createElement('canvas');
    element.width=w;
    element.height=h;

    return element.getContext('2d');
  }

  function context(canvas,w,h) {
    const ratio=window.ChaldeaPreview.pixelRatio(canvas.clientWidth,canvas.clientHeight);
    const width=round(canvas.clientWidth*ratio),height=round(canvas.clientHeight*ratio);

    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }

    const c=canvas.getContext('2d');
    c.setTransform(width/w,0,0,height/h,0,0);
    c.clearRect(0,0,w,h);

    return c;
  }

  function button(el) {
    el.type='button';
    el.classList.add('cursor-interaction');

    return el;
  }

  function notify(message) {
    find('.sr').textContent=message;
  }

  function describe(item) {
    let added=0,removed=0;

    for (const h of item.hunks) {
      for (const l of h.lines) {
        if (l[0]==='+') added++;
        if (l[0]==='-') removed++;
      }
    }

    return {...item,added,removed};
  }

  function makeItems(set) {
    return parsePatch(set.diff).map(describe);
  }

  function mark(i) {
    return book.marks[i];
  }

  // Keep the shortest path suffix that distinguishes each repeated name.
  function fileLabels(files) {
    const paths=files.map((file,i)=>{
      const parts=file.path.split('/').reverse();

      return {i,parts,key:parts.join('/')};
    });
    const labels=[];
    paths.sort((a,b)=>a.key<b.key ? -1 : a.key>b.key ? 1 : 0);

    function shared(a,b) {
      let n=0;

      while (n<a.length && a[n]===b?.[n]) n++;

      return n;
    }

    paths.forEach(({i,parts},k)=>{
      const depth=max(shared(parts,paths[k-1]?.parts),shared(parts,paths[k+1]?.parts));
      const folder=parts.slice(1,depth+1).reverse().join('/');
      labels[i]={folder:folder ? folder+'/' : '',name:parts[0]};
    });

    return labels;
  }

  function settleView() {
    openness=Number(reading);
    scene.hidden=reading;
    scene.inert=reading;
    reader.hidden=!reading;
    reader.inert=!reading;
    reader.style.clipPath='';
    iris.hidden=true;
    if (iris.width) iris.width=0;
  }

  function closeOverlays() {
    stopFeedback();
    finishFileTurn();
    ledger.hidden=importer.hidden=true;
    settleView();
    wake();
  }

  function activate(index,open=false) {
    const next=sources[index];
    const parsed=makeItems(next);

    if (!parsed.length || parsed.length>2500) throw new Error('Use a smaller diff with up to 2,500 review items.');

    rememberLine();
    reading=open;
    closeOverlays();
    pack=next;
    picker.selectedIndex=index;
    const split=next.title.lastIndexOf(' · ');
    find('.source-name').textContent=split<0 ? next.title : next.title.slice(0,split);
    find('.revision').textContent=split<0 ? '' : next.title.slice(split+3);
    items=parsed;
    const saved=memory.get(pack.uid);
    book=saved?.marks.length===items.length ? saved : {marks:items.map(()=>0),cursor:0,notes:new Map(),undo:[]};
    book.positions??=new Map();
    memory.delete(pack.uid);
    memory.set(pack.uid,book);
    current=clamp(book.cursor,0,items.length-1);
    find('.back').hidden=false;
    setup();
    refresh();
  }

  function rememberLine() {
    if (book && reading) book.positions.set(current,code.scrollTop);
  }

  function present(index,read=true,rewind=null) {
    const overlay=!ledger.hidden || !importer.hidden;
    const entering=read && (!reading || overlay);
    const returning=reading && !read;
    const next=clamp(index,0,items.length-1);

    if (index!==next && next===current) return;

    stopFeedback();
    rememberLine();
    const direction=rewind ? -1 : Math.sign(next-current);
    const switching=next!==current && reading && read && !overlay && iris.hidden && !motion.matches;
    const outgoing=switching ? holdFile(next) : null;

    if (!switching) finishFileTurn();

    current=next;
    reading=read;

    if (overlay) closeOverlays();
    else if (entering || returning) {
      if (motion.matches || openness===Number(reading)) settleView();
      else {
        // Keep both surfaces mounted while the lens is between them.
        scene.hidden=reader.hidden=iris.hidden=false;
        scene.inert=true;
        reader.inert=!reading;

        if (openness===0) reader.style.clipPath='inset(50%)';
      }
    }

    refresh({rewind,keepDiff:rewind && !rewind.moved});

    if (outgoing) turnFile(outgoing,direction,Boolean(rewind));
    if (rewind) rewindMark(rewind);

    const lostFocus=!reader.contains(document.activeElement) || document.activeElement.matches(':disabled');
    if (reading && (entering || lostFocus)) find('.back').focus({preventScroll:true});
    if (returning && iris.hidden) keys[current-start].focus({preventScroll:true});

    book.cursor=current;
  }

  function finishFileTurn() {
    if (!fileTurn) return;

    for (const animation of fileTurn.animations) animation.cancel();

    fileTurn.heading.remove();
    fileTurn.lines.remove();
    fileTurn=null;
  }

  function holdFile(next) {
    // Keep one outgoing page. During a fast run of keys the next file
    // can still change underneath it without restarting the motion.
    if (fileTurn) {
      const {cover,index}=fileTurn;
      const progress=cover.effect.getComputedTiming().progress??0;
      const revealed=cover.playbackRate<0 ? 1-progress : progress;

      if (next===index && revealed<.04) {
        finishFileTurn();
        return null;
      }

      if (next===index && revealed<.96) {
        reverseFileTurn();
        return null;
      }

      if (revealed<.33) return null;

      finishFileTurn();
    }

    const heading=fileInfo.cloneNode(true);
    const lines=document.createElement('div');
    const offset=code.scrollTop;

    for (const column of heading.children) column.removeAttribute('class');

    for (const layer of [heading,lines]) {
      layer.className='departing';
      layer.inert=true;
      layer.setAttribute('aria-hidden','true');
    }

    // Reuse the actual lines, including the exact partially visible first row.
    lines.append(code.firstElementChild);
    fileInfo.after(heading);
    code.after(lines);
    lines.scrollTop=offset;
    heading.firstElementChild.scrollTop=fileInfo.firstElementChild.scrollTop;

    return {heading,lines,index:current};
  }

  function reverseFileTurn() {
    // A quick J followed by K retraces the same frames from this point.
    const {heading,lines,animations,cover}=fileTurn;
    const time=cover.currentTime;
    const offset=code.scrollTop;
    heading.firstElementChild.textContent=fileInfo.firstElementChild.textContent;
    heading.lastElementChild.replaceChildren(...fileInfo.lastElementChild.cloneNode(true).children);
    lines.replaceChildren(code.firstElementChild);
    lines.scrollTop=offset;
    fileTurn.index=current;

    const opposite=new Map([[heading,fileInfo],[fileInfo,heading],[lines,code],[code,lines]]);

    for (const animation of animations) {
      animation.effect.target=opposite.get(animation.effect.target);
      animation.reverse();
      animation.currentTime=time;
    }
  }

  function turnFile(outgoing,direction,undoing) {
    const duration=(undoing ? 275 : 245)*100/look.speed;
    const animations=[];
    const slide=distance=>'translateY('+direction*distance+'px)';
    const animate=(node,frames,fraction,easing,delay=0)=>{
      const animation=node.animate(frames,{duration:duration*fraction,delay:duration*delay,easing,fill:'both'});
      animations.push(animation);

      return animation;
    };

    // The name rolls through a short slot. Back and the review controls
    // stay in place while the body moves in the same direction.
    const lift=max(19,(outgoing.heading.firstElementChild.clientHeight+fileInfo.firstElementChild.clientHeight)/2+3);

    animate(outgoing.heading,[
      {opacity:1,transform:slide(0)},
      {opacity:0,transform:slide(-lift)}
    ],.49,'cubic-bezier(.35,0,.7,.55)');
    animate(fileInfo,[
      {opacity:0,transform:slide(lift)},
      {opacity:1,transform:slide(0)}
    ],.78,'cubic-bezier(.17,.75,.23,1)',.21);

    // A feathered boundary keeps two pages of code from being superimposed.
    const axis=direction>0 ? 'to bottom' : 'to top';
    const positions=direction>0 ? ['0% 0%','0% 100%'] : ['0% 100%','0% 0%'];
    const sweep=(node,colors,from,to)=>{
      const maskImage='linear-gradient('+axis+', '+colors+')';

      return animate(node,{
        maskImage:[maskImage,maskImage],
        maskSize:['100% 270%','100% 270%'],
        maskPosition:positions,
        transform:[slide(from),slide(to)]
      },1,'cubic-bezier(.24,.12,.34,1)');
    };

    sweep(code,'transparent 49.6%, black 60%',undoing ? 21 : 14,0);
    const cover=sweep(outgoing.lines,'black 40%, transparent 50.4%',0,undoing ? -16 : -11);
    fileTurn={...outgoing,animations,cover};
    cover.onfinish=()=>{
      if (fileTurn?.cover===cover) finishFileTurn();
    };
  }

  function updateProgress(confirming,rewindTiming) {
    const checked=book.marks.filter(v=>v===1).length;
    const changed=progress.getAttribute('aria-valuenow')!==String(checked)
      || progress.getAttribute('aria-valuemax')!==String(items.length);

    if (!changed) return;

    find('.summary span').textContent=checked+' / '+items.length;
    summary.setAttribute('aria-label','Review progress, '+checked+' of '+items.length+' checked');
    progress.setAttribute('aria-valuenow',checked);
    progress.setAttribute('aria-valuemax',items.length);

    // Undo can arrive partway through the fill. Start from the visible edge.
    const from=fill.getBoundingClientRect().width/max(1,progress.getBoundingClientRect().width);
    const to=checked/items.length;
    const start='scaleX('+from+')',end='scaleX('+to+')';

    for (const animation of fill.getAnimations()) animation.cancel();

    fill.style.transform=end;

    if (motion.matches || !reading) return;

    const speed=100/look.speed;

    if (!confirming) {
      const timing=rewindTiming ?? {duration:240*speed,easing:'ease-out'};

      fill.animate([{transform:start},{transform:end}],timing);
      return;
    }

    // Draw the two strokes as one gesture. The bar follows the upstroke
    // and rests at its exact new fraction before the next diff starts.
    const duration=510*speed;
    const stroke=tick.animate([
      {strokeDashoffset:1,opacity:0,easing:'ease-in'},
      {strokeDashoffset:.93,opacity:1,offset:.105},
      {strokeDashoffset:.665,offset:.245,easing:'cubic-bezier(.26,0,.16,1)'},
      {strokeDashoffset:0,offset:.59},
      {strokeDashoffset:0,opacity:1}
    ],{duration});
    const bar=fill.animate([
      {transform:start},
      {transform:start,offset:.19,easing:'cubic-bezier(.32,.05,.18,1)'},
      {transform:end,offset:.89},
      {transform:end}
    ],{duration});
    checking={bar,stroke};
    bar.onfinish=()=>{
      if (checking?.bar!==bar) return;

      checking=null;
      const next=pendingIndex(current);

      if (next>=0) present(next);
      else updateCheckButton();
    };
  }

  function updateCheckButton() {
    const done=mark(current)===1;
    const label=done ? 'Reopen' : 'Check';
    const action=done ? 'Reopen' : 'Mark checked and advance';
    check.setAttribute('aria-pressed',done);
    check.setAttribute('aria-disabled',Boolean(checking));
    checkLabel.textContent=checking ? 'Checked' : label;
    check.setAttribute('aria-label',(checking ? 'Checked' : action)+' · '+items[current].path);
  }

  function stopFeedback() {
    for (const animation of undoEffects) animation.cancel();

    undoEffects.length=0;

    if (check.hasAttribute('data-retracting')) {
      check.removeAttribute('data-retracting');
      updateCheckButton();
    }

    if (!checking) return;

    // Manual navigation cancels only the pending advance.
    checking.bar.onfinish=null;
    checking.stroke.cancel();
    checking=null;
    updateCheckButton();
  }

  function updateFlag() {
    const flagged=mark(current)===2;
    flagButton.setAttribute('aria-pressed',flagged);
    flagButton.setAttribute('aria-expanded',flagged);
    flagButton.setAttribute('aria-label',flagged ? 'Remove flag' : 'Flag for later');
    flagButton.querySelector('span').textContent=flagged ? 'Unflag' : 'Flag';
    note.inert=!flagged;

    if (flagged) field.value=book.notes.get(current)??'';
  }

  function refresh({confirming=false,keepDiff=false,rewind=null}={}) {
    updateProgress(confirming,rewind?.timing);
    const item=items[current];
    find('.file-name').textContent=item.path;
    reader.querySelector('.totals span').textContent='+'+item.added;
    reader.querySelector('.totals span+span').textContent='−'+item.removed;
    find('.location').textContent=(current+1)+' / '+items.length;
    find('.prev').disabled=!current;
    find('.next').disabled=current===items.length-1;
    find('.undo').disabled=!book.undo.length;
    updateCheckButton();
    updateFlag();

    if (reading && !keepDiff) showDiff(item);

    update();
    wake();
  }

  function showDiff(item) {
    const block=document.createElement('div');
    const heading=value=>{
      const el=document.createElement('div');
      el.className='hunk';
      el.textContent=value;
      block.append(el);
    };

    if (item.oldPath!==item.path) heading(item.oldPath+' → '+item.path);
    if (!item.hunks.length) heading(item.kind==='binary' ? 'Binary change · no text diff' : 'File metadata changed · no text diff');

    for (const h of item.hunks) {
      let left=h.before,right=h.after;
      heading('@@ −'+left+'  +'+right+' @@  '+h.heading);

      for (const line of h.lines) {
        const el=document.createElement('div');
        const gone=line[0]==='-',added=line[0]==='+',meta=line[0]==='\\';
        el.className='line'+(gone?' minus':added?' plus':'');
        const number=document.createElement('i'),symbol=document.createElement('i'),text=document.createElement('span');
        number.textContent=meta ? '' : gone ? left : right;
        symbol.textContent=line[0];
        text.textContent=line.slice(1)||' ';
        el.append(number,symbol,text);
        block.append(el);

        if (!meta && !added) left++;
        if (!meta && !gone) right++;
      }
    }

    code.replaceChildren(block);
    code.scrollTop=book.positions.get(current)??0;
  }

  function pendingIndex(from) {
    for (let i=1;i<=items.length;i++) {
      const next=(from+i+items.length)%items.length;

      if (mark(next)===0) return next;
    }

    return -1;
  }

  function toggle(value) {
    if (checking && value===1) return;

    stopFeedback();
    const old=mark(current);
    const next=old===value ? 0 : value;
    const before=code.scrollTop;
    book.undo.push({i:current,old,before});
    book.marks[current]=next;
    notify(stateNames[next]+' · '+items[current].path);

    const immediate=next===1 && motion.matches ? pendingIndex(current) : -1;

    if (immediate>=0) {
      present(immediate);
      return;
    }

    refresh({confirming:next===1,keepDiff:true});

    // Focus in the activating event so the touch keyboard can open immediately.
    if (next===2) {
      field.focus({preventScroll:true});
      field.setSelectionRange(field.value.length,field.value.length);
    }

    book.cursor=current;
  }

  function rewindMark({from,moved,offset,opacity,timing}) {
    // A flag on the open file already retracts with its note. On a different
    // file, bring the ink back with the returning page before it recedes.
    if (from===2 && moved) {
      const arrival={duration:timing.delay+timing.duration,easing:'ease-in-out'};
      const ink=flagButton.querySelector('.flag-ink');

      undoEffects.push(
        ink.animate([{clipPath:'var(--filled)',offset:.22},{clipPath:'var(--filled)',offset:.38}],arrival),
        flagButton.animate([{color:'var(--red)',offset:.22},{color:'var(--red)',offset:.44}],arrival)
      );
    }

    if (mark(current)===1) {
      undoEffects.push(tick.animate([{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1}],timing));
      return;
    }

    if (from!==1) return;

    check.setAttribute('data-retracting','');
    checkLabel.textContent='Checked';

    const stroke=tick.animate([
      {strokeDashoffset:offset,opacity},
      {strokeDashoffset:mix(offset,1,.665),opacity,offset:.63},
      {strokeDashoffset:1,opacity:0}
    ],{...timing,fill:'both'});

    undoEffects.push(stroke);
    stroke.onfinish=()=>{
      if (!undoEffects.includes(stroke)) return;

      stroke.cancel();
      check.removeAttribute('data-retracting');
      updateCheckButton();
      undoEffects.push(tick.animate([{opacity:0},{opacity:1}],{duration:150*100/look.speed}));
    };
  }

  function undo() {
    const last=book.undo.pop();

    if (!last) return;

    // Capture a partially drawn check before cancelling its pending advance.
    const moved=last.i!==current;
    const style=checking && getComputedStyle(tick);
    const offset=style ? parseFloat(style.strokeDashoffset) : 0;
    const speed=100/look.speed;

    const rewind=motion.matches ? null : {
      from:mark(last.i),moved,offset,opacity:style ? Number(style.opacity) : 1,
      timing:{
        duration:max(95,290*(1-offset))*speed,delay:moved ? 160*speed : 0,
        easing:'cubic-bezier(.34,.04,.24,1)',fill:'backwards'
      }
    };

    book.marks[last.i]=last.old;
    present(last.i,true,rewind);
    code.scrollTop=last.before;
    notify('Undone');
  }

  function showList(kind='all') {
    closeOverlays();
    filter=kind;
    reader.inert=true;
    scene.inert=true;
    ledger.hidden=false;

    for (const key of all('[data-show]')) key.setAttribute('aria-pressed',key.dataset.show===filter);

    const checked=book.marks.filter(s=>s===1).length;
    find('.review-total').textContent=checked+' of '+items.length+' checked';
    const entries=find('.entries');
    const resume=find('.resume');
    const report=find('.report');
    const reporting=filter==='report';
    entries.hidden=reporting;
    report.hidden=!reporting;
    resume.disabled=false;
    entries.replaceChildren();

    if (reporting) {
      const notes=items.map((item,i)=>{
        const flag=mark(i)===2;
        const note=flag && book.notes.get(i);
        const prefix=mark(i)===1 ? '- [x] ' : '- [ ] ';

        return prefix+item.path+(flag ? ' — '+(note||'Revisit') : '');
      });

      report.value=['## '+pack.title,checked+' of '+items.length+' checked','',...notes].join(lf);
      resume.textContent='Copy report';
      return;
    }

    items.forEach((item,i)=>{
      const status=mark(i);

      if (filter!=='all' && filter!==statuses[status]) return;

      const key=button(document.createElement('button'));
      const title=document.createElement('span');
      const icon=document.createElement('b');
      icon.textContent=['○','✓','⚑'][status];
      title.textContent=item.path;
      const reason=book.notes.get(i);

      if (status===2 && reason) title.textContent+=lf+reason;

      key.className+=' '+['todo','done','flagged'][status];
      key.setAttribute('aria-label',title.textContent+', '+stateNames[status]);
      key.append(icon,title);
      key.addEventListener('click',()=>present(i));
      entries.append(key);
    });

    if (!entries.children.length) {
      const message=document.createElement('p');
      message.textContent='No items in this view';
      entries.append(message);
    }

    const unfinished=book.marks.includes(0);
    const flagged=book.marks.includes(2);
    resume.textContent=unfinished ? 'Next unchecked →' : flagged ? 'Review flagged →' : 'All checked ✓';
    resume.disabled=!unfinished && !flagged;
  }

  find('.resume').addEventListener('click',async()=>{
    if (filter==='report') {
      const report=find('.report');
      let message='Copied';

      try {
        if (document.featurePolicy?.allowsFeature('clipboard-write') === false) {
          throw new Error('Clipboard access is disabled');
        }

        await navigator.clipboard.writeText(report.value);
      } catch {
        report.focus({preventScroll:true});
        report.select();
        message='Selected · use your copy shortcut';
      }

      if (filter==='report') find('.resume').textContent=message;
      return;
    }

    const i=mark(current)===0 ? current : pendingIndex(current);
    present(i<0 ? book.marks.indexOf(2) : i);
  });
  find('.dismiss').addEventListener('click',closeOverlays);
  find('.location').addEventListener('click',()=>showList());
  field.addEventListener('input',()=>{
    if (field.value) book.notes.set(current,field.value);
    else book.notes.delete(current);
  });
  find('.note-done').addEventListener('click',()=>flagButton.focus({preventScroll:true}));
  flagButton.addEventListener('click',()=>toggle(2));
  check.addEventListener('click',()=>toggle(1));
  find('.undo').addEventListener('click',undo);
  find('.prev').addEventListener('click',()=>present(current-1));
  find('.next').addEventListener('click',()=>present(current+1));
  find('.back').addEventListener('click',()=>present(current,false));
  summary.addEventListener('click',()=>ledger.hidden ? showList() : closeOverlays());
  all('[data-show]').forEach(b=>b.addEventListener('click',()=>showList(b.dataset.show)));
  picker.addEventListener('change',()=>activate(picker.selectedIndex));
  root.addEventListener('keydown',event=>{
    if (event.isComposing) return;

    if (event.target===field && (event.key==='Enter' || event.key==='Escape')) {
      event.preventDefault();
      flagButton.focus({preventScroll:true});
      return;
    }

    if (event.key==='Escape') {
      if (!ledger.hidden || importer && !importer.hidden) closeOverlays();
      else if (reading) present(current,false);

      return;
    }

    if (event.target.matches('select,input,textarea') || event.ctrlKey || event.metaKey || event.altKey || !reading || !ledger.hidden || !importer.hidden) return;

    const key=event.key.toLowerCase();

    if (!['j','k','v','f','z'].includes(key)) return;

    event.preventDefault();
    if (event.repeat && !['j','k'].includes(key)) return;

    if (key==='j' || key==='k') present(current+(key==='j' ? 1 : -1));
    if (key==='v') toggle(1);
    if (key==='f') toggle(2);
    if (key==='z') undo();
  });

  function fillPicker() {
    picker.replaceChildren(...sources.map((s,i)=>new Option(s.title,String(i))));
  }

  const patchInput=find('.patch-input');
  const issue=find('.import-error');
  const fileInput=find('.choose input');
  const load=find('.load');

  root.append(importer);

  function showImport() {
    closeOverlays();
    importer.hidden=false;
    reader.inert=true;
    scene.inert=true;

    issue.textContent='';
    patchInput.focus({preventScroll:true});
  }

  async function openPatch(text) {
    if (text.length>3000000) throw new Error('This diff is over 3 MB. Try a smaller range.');
    if (text.includes(String.fromCharCode(0))) throw new Error('Choose a plain-text unified diff.');

    const diff=text.replaceAll('\r\n',lf);
    const candidate={diff,title:'Your diff'};
    const units=makeItems(candidate);

    if (units.length>2500) throw new Error('Use a smaller diff with at most 2,500 review items.');

    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(diff));
    candidate.uid=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    const presentIndex=sources.findIndex(s=>s.uid===candidate.uid);

    if (presentIndex>=0) {
      activate(presentIndex);
    } else {
      if (sources.length>=12) throw new Error('This preview can hold up to 12 sources.');

      if (find('.carry input').checked && !memory.has(candidate.uid)) {
        const previous=new Map();

        items.forEach((item,i)=>{
          if (!item.hunks.length) return;

          const key=JSON.stringify(item);
          previous.set(key,previous.has(key) ? -1 : i);
        });

        const notes=new Map();
        const marks=units.map((item,i)=>{
          const key=JSON.stringify(item);
          const old=previous.get(key);

          if (old===undefined || old<0) return 0;

          previous.delete(key);
          if (book.notes.has(old)) notes.set(i,book.notes.get(old));

          return mark(old);
        });

        memory.set(candidate.uid,{marks,notes,cursor:max(0,marks.indexOf(0)),undo:[]});
      }

      candidate.title=units[0].path.split('/').at(-1)+' · '+candidate.uid.slice(0,5);
      sources.push(candidate);
      fillPicker();
      activate(sources.length-1);
    }

    patchInput.value='';
    fileInput.value='';
    find('.carry input').checked=true;
    notify('Loaded '+units.length+' review items');
  }

  async function chooseFile(file) {
    if (!file) return;

    if (file.size>3000000) {
      issue.textContent='This diff is over 3 MB. Try a smaller range.';
      return;
    }

    try {
      patchInput.value=await file.text();
      issue.textContent=file.name;
    } catch {
      issue.textContent='Could not read this file.';
    }
  }

  fileInput.addEventListener('change',()=>chooseFile(fileInput.files[0]));
  find('.import').addEventListener('click',showImport);
  find('.cancel').addEventListener('click',closeOverlays);
  root.addEventListener('dragover',e=>e.preventDefault());
  root.addEventListener('drop',e=>{
    e.preventDefault();
    showImport();
    chooseFile(e.dataTransfer.files[0]);
  });
  load.addEventListener('click',async()=>{
    load.disabled=true;

    try {
      await openPatch(patchInput.value);
    } catch (e) {
      issue.textContent=e.message;
    } finally {
      load.disabled=false;
    }
  });

  function carve(moving=-1) {
    const faces=[];
    const parts=[];

    function partAt(i,j,k) {
      const x=abs(i+.5),y=abs(j+.5),z=abs(k+.5);

      if (moving===0 && x<3 && y<2 && z<1) return j<0 ? 0 : 1;
      if (moving===1 && y<3 && z<2 && x<1) return k<0 ? 2 : 3;
      if (moving===2 && z<3 && x<2 && y<1) return i<0 ? 4 : 5;

      if (x<3 && y<2 && z<1 && (x>=2 || x>=1 && y>=1)) return j<0 ? 0 : 1;
      if (y<3 && z<2 && x<1 && (y>=2 || y>=1 && z>=1)) return k<0 ? 2 : 3;
      if (z<3 && x<2 && y<1 && (z>=2 || z>=1 && x>=1)) return i<0 ? 4 : 5;

      return -1;
    }

    for (let i=-3;i<3;i++) {
      for (let j=-3;j<3;j++) {
        for (let k=-3;k<3;k++) {
          const bar=partAt(i,j,k);

          if (bar>=0) parts.push({bar,pos:[i,j,k]});
        }
      }
    }

    for (const {bar,pos} of parts) {
      const has=(axis,amount,second=0,extra=0)=>{
        const other=pos.slice();
        other[axis]+=amount;
        other[second]+=extra;

        return partAt(...other)===bar;
      };

      for (const axis of [0,1,2]) {
        for (const side of [-1,1]) {
          if (has(axis,side)) continue;

          const a=(axis+1)%3, b=(axis+2)%3;
          const center=pos.map(i=>i*.5+.25);
          center[axis]+=.25*side;
          const edge=(dim,value)=>!has(dim,value) || has(dim,value,axis,side);
          const outline=[edge(b,-1),edge(a,1),edge(b,1),edge(a,-1)];
          faces.push({bar,axis,side,a,b,center,outline});
        }
      }
    }

    return faces;
  }

  const facets=[carve(),carve(0),carve(1),carve(2)];

  function joinery(g,angle,offsets,size) {
    const y=angle*PI/180,e=31.5*PI/180;
    const basis=[[sin(y),cos(y)*sin(e),cos(y)*cos(e)],[-cos(y),sin(y)*sin(e),sin(y)*cos(e)],[0,-cos(e),sin(e)]];
    const visibleFaces=[];

    const reach=max(...offsets.map(abs));
    const axis=reach<.06 ? -1 : offsets.findIndex(x=>abs(x)===reach);

    for (const f of facets[axis+1]) {
      if (basis[f.axis][2]*f.side<=.001) continue;

      const p=f.center.slice();
      p[f.bar>>1]+=offsets[f.bar>>1]*[1,-1,1,-1,-1,1][f.bar];
      const proj=n=>p[0]*basis[0][n]+p[1]*basis[1][n]+p[2]*basis[2][n];
      visibleFaces.push({f,x:proj(0),y:proj(1),depth:proj(2)});
    }

    visibleFaces.sort((a,b)=>a.depth-b.depth);
    g.save();
    g.translate(707,392);
    g.lineJoin='round';
    g.lineCap='round';
    const colors=['#e8e6e5','#dedbda','#f2eff0'];

    for (const {f,x,y} of visibleFaces) {
      const a=basis[f.a],b=basis[f.b];
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[
        size*(x+.25*(a[0]*u+b[0]*v)),size*(y+.25*(a[1]*u+b[1]*v))
      ]);
      g.beginPath();
      corners.forEach(p=>g.lineTo(...p));
      g.closePath();
      g.fillStyle=colors[f.axis];
      g.strokeStyle=g.fillStyle;
      g.lineWidth=.86;
      g.stroke();
      g.fill();
      g.strokeStyle='#211e20';
      g.lineWidth=1.65;
      g.beginPath();
      f.outline.forEach((edge,i)=>{
        if (!edge) return;

        g.moveTo(...corners[i]);
        g.lineTo(...corners[(i+1)%4]);
      });
      g.stroke();
    }

    g.restore();
  }

  const coordinates=[[528,136],[611,136],[694,136],[500,218],[582,218],[664,218],[746,218],[494,300],[574,300],[489,382],[570,382],[563,466]];
  const pageSize=coordinates.length;
  const tray=find('.file-art');
  const artwork=find('.file-art canvas');
  const puzzle=find('.puzzle');
  const names=find('.file-names');
  const chosen=find('.chosen');
  const pager=find('.pager');
  const pageMarks=find('.page-marks');
  const glyphs=['✎','§','⌁','◇','⇧','⌂','△','✦','∿','✜','≋','⌘','◉','❖','※','∑','✳','⊕','∫','⋈','π','⊙','⇌','☷','∞','✷','▤','▽','☰','⌬','⇢','⌖','◑','⪧','⌗','⬡','✧','◎','‹›','♢','⊛','▧','◇','◆','∴','∂','⊞','✢'];
  const sheet=surface(860,1116);
  const shade=surface(430,558);

  // Register the preview before the host sends init, even if decoding is pending.
  art.decode().then(()=>{
    shade.drawImage(art,0,0);
    sheetReady=false;
    wake();
  });

  const glass={x:528,y:136,vx:0,vy:0,shade:0};
  const highlights=coordinates.map(()=>0);
  let previewOrigin=null,leaveTimer=0;
  let start=0,hot=0,drag=null,turn=0,fromSpin=0;
  const keys=[];
  const rows=[];
  let labels=[];
  const symbol=i=>mark(i)===1 ? '✓' : mark(i)===2 ? '⚑' : glyphs[i%glyphs.length];

  function setup() {
    turn=0;
    drag=null;
    hot=current;
    labels=fileLabels(items);
  }

  function show(i,origin=null) {
    if (!items[i]) return;

    clearTimeout(leaveTimer);
    previewOrigin=origin;
    names.toggleAttribute('data-from-map',origin===keys[i-start]);
    hot=i;
    const item=items[i];
    const split=item.path.lastIndexOf('/')+1;
    const binary=item.kind==='binary';
    chosen.dataset.mark=mark(i);
    find('.file-mark').textContent=symbol(i);
    find('.directory').textContent=item.path.slice(0,split);
    find('.path strong').textContent=item.path.slice(split);
    find('.index').textContent='File '+(i+1);
    find('.ins').textContent=binary ? 'Binary' : '+'+item.added;
    find('.del').textContent=binary ? '' : '−'+item.removed;
    find('.status').textContent=stateNames[mark(i)];
    chosen.setAttribute('aria-label','Review '+item.path);
    rows.forEach((el,j)=>el.toggleAttribute('data-active',start+j===hot));
    wake();
  }

  function update() {
    start=floor(current/pageSize)*pageSize;
    hot=current;
    const slot=current-start;

    if (iris.hidden || !reading) {
      [glass.x,glass.y]=coordinates[slot];
      glass.vx=glass.vy=glass.shade=0;
      highlights.fill(0);
      highlights[slot]=1;
    }

    const pages=Math.ceil(items.length/pageSize);
    const page=start/pageSize;
    pager.hidden=pages<2;
    pager.setAttribute('aria-label','File group '+(page+1)+' of '+pages);

    if (pages>6) pageMarks.textContent=(page+1)+' / '+pages;
    else {
      if (pageMarks.children.length!==pages) {
        pageMarks.replaceChildren(...Array.from({length:pages},()=>document.createElement('i')));
      }

      [...pageMarks.children].forEach((dot,i)=>dot.classList.toggle('here',i===page));
    }

    find('.earlier').disabled=start===0;
    find('.later').disabled=start+pageSize>=items.length;
    puzzle.disabled=items.length<=pageSize;

    for (let k=0;k<pageSize;k++) {
      const i=start+k;
      const row=rows[k],key=keys[k];
      key.hidden=row.hidden=!items[i];

      if (!items[i]) continue;

      const item=items[i];
      key.setAttribute('aria-label','Review '+item.path+', '+stateNames[mark(i)]);
      row.setAttribute('aria-label',item.path+', '+stateNames[mark(i)]);
      row.classList.toggle('reviewed',mark(i)===1);
      row.classList.toggle('attention',mark(i)===2);
      row.firstElementChild.textContent=symbol(i);
      row.querySelector('.folder').textContent=labels[i].folder;
      row.lastElementChild.textContent=labels[i].name;
    }

    show(hot,reading && !iris.hidden ? previewOrigin : null);
  }

  function endPreview() {
    clearTimeout(leaveTimer);

    if (previewOrigin && !scene.inert) show(current);
  }

  function leaveFile() {
    // Allow a brief crossing of the gaps between adjacent hit areas.
    clearTimeout(leaveTimer);
    leaveTimer=setTimeout(endPreview,75);
  }

  coordinates.forEach((_,k)=>{
    const key=button(document.createElement('button'));
    const row=button(document.createElement('button'));
    key.classList.add('file-key');
    const folder=document.createElement('span');
    folder.className='folder';
    row.append(document.createElement('span'),folder,document.createElement('span'));

    for (const el of [key,row]) {
      // Uncovering the map under a stationary pointer must not steal the
      // selection after the reviewer has moved to another file with J or K.
      el.addEventListener('pointermove',e=>{
        if (e.pointerType==='touch' || drag) return;

        clearTimeout(leaveTimer);
        if (previewOrigin!==el) show(start+k,el);
      });
      el.addEventListener('pointerleave',leaveFile);
      el.addEventListener('focus',()=>{
        if (el.matches(':focus-visible')) show(start+k,el);
      });
      el.addEventListener('blur',leaveFile);
      el.addEventListener('click',()=>present(start+k));
    }

    tray.append(key);
    names.append(row);
    keys.push(key);
    rows.push(row);
  });

  chosen.addEventListener('pointerenter',()=>clearTimeout(leaveTimer));
  chosen.addEventListener('pointerleave',leaveFile);
  scene.addEventListener('pointerleave',endPreview);
  window.addEventListener('blur',endPreview);

  function flip(direction,angle=0) {
    const count=Math.ceil(items.length/pageSize);
    const page=(floor(current/pageSize)+direction+count)%count;
    fromSpin=angle || direction*.01;
    turn=motion.matches ? 0 : 1;
    present(page*pageSize,false);
  }

  chosen.addEventListener('click',()=>present(hot));
  find('.earlier').addEventListener('click',()=>flip(-1));
  find('.later').addEventListener('click',()=>flip(1));
  puzzle.addEventListener('pointerdown',e=>{
    if (e.button!==0 || drag) return;

    endPreview();
    puzzle.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,angle:0};
    turn=0;
    wake();
  });
  puzzle.addEventListener('pointermove',e=>{
    if (drag?.id!==e.pointerId) return;

    drag.angle=clamp((e.clientX-drag.x)*1.6,-260,260);
    wake();
  });
  puzzle.addEventListener('pointerup',e=>{
    if (drag?.id!==e.pointerId) return;

    const a=drag.angle;
    drag=null;
    flip(a< -10 ? -1 : 1,a);
  });
  puzzle.addEventListener('lostpointercapture',()=>{drag=null;wake()});
  puzzle.addEventListener('click',e=>{if (e.detail===0) flip(1)});

  function glide() {
    const slot=hot-start;
    const [x,y]=coordinates[slot];
    const dx=glass.x-x,dy=glass.y-y;
    const rate=reading ? 42 : 22;
    const decay=exp(-rate*delta);
    const ax=(glass.vx+rate*dx)*delta;
    const ay=(glass.vy+rate*dy)*delta;

    // A critically damped spring keeps its velocity across rapid retargets.
    glass.x=x+(dx+ax)*decay;
    glass.y=y+(dy+ay)*decay;
    glass.vx=(glass.vx-rate*ax)*decay;
    glass.vy=(glass.vy-rate*ay)*decay;
    const moving=!motion.matches && (hypot(glass.x-x,glass.y-y)>.12 || hypot(glass.vx,glass.vy)>3);

    if (!moving) {
      glass.x=x;
      glass.y=y;
      glass.vx=glass.vy=0;
    }

    // Fade the page and the individual ink marks independently, so moving
    // across a list never brings all the symbols back between two rows.
    const target=previewOrigin ? 1 : 0;
    const fade=motion.matches ? 1 : 1-exp(-delta*(previewOrigin ? 13 : 11));
    const tint=motion.matches ? 1 : 1-exp(-delta*16);
    glass.shade=mix(glass.shade,target,fade);
    let fading=abs(glass.shade-target)>.002;

    if (!fading) glass.shade=target;

    for (let k=0;k<pageSize;k++) {
      const active=k===slot ? 1 : 0;
      const value=mix(highlights[k],active,tint);

      if (abs(value-active)<.002) highlights[k]=active;
      else {
        highlights[k]=value;
        fading=true;
      }
    }

    return moving || fading;
  }

  let mapWidth=0,mapHeight=0;

  function placeButtons(w,h,z) {
    if (mapWidth===w && mapHeight===h) return;

    mapWidth=w;
    mapHeight=h;

    function position(el,x,y,dx,dy) {
      el.style.left=w/2+(x-641)*z+'px';
      el.style.top=h/2+(y-317)*z+'px';
      el.style.width=z*dx+'px';
      el.style.height=z*dy+'px';
    }

    position(puzzle,707,392,186,204);
    coordinates.forEach(([x,y],k)=>position(keys[k],x,y,78,78));
  }

  let sheetReady=false;

  function paintSheet(phase) {
    if (sheetReady && !drag && !turn) return;

    sheetReady=!drag && !turn;
    const angle=52+(drag ? drag.angle : mix(fromSpin,fromSpin<0 ? -360 : 360,smooth(phase)));
    const extension=drag ? min(1,abs(drag.angle)/60) : max(sin(phase*PI),turn*min(1,abs(fromSpin)/65));
    const slides=[0,0,0];
    slides[floor(start/pageSize)%3]=extension*1.4;
    sheet.setTransform(2,0,0,2,-852,-76);
    sheet.clearRect(426,38,430,558);
    sheet.drawImage(shade.canvas,426,38);
    joinery(sheet,angle,slides,48.4-7.2*extension);
  }

  const radius=53,zoom=1.54;

  function drawLens(c) {
    const {x,y}=glass;
    c.save();
    c.beginPath();
    c.arc(x,y,radius,0,PI*2);
    c.clip();
    c.fillStyle='#fafafa';
    c.fillRect(x-radius,y-radius,2*radius,2*radius);
    c.translate(x,y);
    c.scale(zoom,zoom);
    c.drawImage(sheet.canvas,426-x,38-y,430,558);
    c.restore();
    c.save();
    c.strokeStyle='rgba(14,14,18,.54)';
    c.lineWidth=1.4;
    c.shadowColor='#0009';
    c.shadowBlur=5;
    c.stroke();
    c.restore();
  }

  function drawSymbols(c,phase) {
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='500 39px "DejaVu Sans",serif';

    coordinates.forEach(([x,y],k)=>{
      const i=start+k;

      if (!items[i]) return;

      const move=range(phase-.1*k/pageSize,0,.55);
      const status=mark(i);
      const weight=smooth(highlights[k]);
      const dim=smooth(glass.shade)*(1-weight);

      // Magnify each mark once around its own center. The moving rim
      // can then cross the glyph without clipping or doubling its strokes.
      const distance=hypot(glass.x-x,glass.y-y);
      const size=mix(1,zoom,weight*(1-range(distance,1,radius)));
      c.save();
      c.translate(x,y-24*(1-move));
      c.scale(size,size);
      c.globalAlpha=(.13+.87*move)*(1-dim*(status ? .53 : .72));
      c.fillStyle=status===1 ? '#1e6654' : status===2 ? look.accent
        : 'color-mix(in srgb, #141316, '+look.accent+' '+weight*100+'%)';
      c.fillText(symbol(i),0,0,50);
      c.restore();
    });
  }

  function moveLens(z) {
    const [tx,ty]=coordinates[current-start];

    // A quick click or tap can arrive before the hover spring has settled.
    if (!motion.matches && !openness && reading && hypot(glass.x-tx,glass.y-ty)>16) return;

    const step=reading ? delta/.47 : -delta/.415;
    openness=motion.matches ? Number(reading) : clamp(openness+step);

    if (openness===Number(reading)) {
      settleView();
      if (!reading) keys[current-start].focus({preventScroll:true});
      return;
    }

    const w=iris.clientWidth,h=iris.clientHeight;
    const c=context(iris,w,h);
    const x=tray.offsetLeft+mapWidth/2+(glass.x-641)*z;
    const y=tray.offsetTop+mapHeight/2+(glass.y-317)*z;
    const r=radius*z;
    const progress=smooth(openness);
    const left=(x-r)*(1-progress),top=(y-r)*(1-progress);
    const width=mix(2*r,w,progress),height=mix(2*r,h,progress);
    const curve=min(width,height)*.5*(1-range(openness,.17,1));

    // The paper edge and the live diff share one outline in both directions.
    const inset=[top,w-left-width,h-top-height,left].map(n=>n+'px').join(' ');
    reader.style.clipPath='inset('+inset+' round '+curve+'px)';
    const frame=new Path2D();
    frame.roundRect(left,top,width,height,curve);
    const outside=new Path2D(frame);
    outside.rect(0,0,w,h);
    c.fillStyle='rgba(251,251,250,'+.66*range(openness,.04,.88)+')';
    c.fill(outside,'evenodd');
    const ink=1-range(openness,.075,.36);
    const paper=1-range(openness,.20,.49);

    if (paper>0) {
      c.save();
      c.clip(frame);
      c.fillStyle='#fafafa';
      c.globalAlpha=paper;
      c.fillRect(left,top,width,height);
      c.translate(left+width/2,top+height/2);
      const magnification=zoom*z*(1+.65*range(openness,0,.46));
      c.scale(magnification,magnification);
      c.globalAlpha=ink*ink;
      c.drawImage(sheet.canvas,426-glass.x,38-glass.y,430,558);
      c.globalAlpha=ink;
      c.font='500 39px "DejaVu Sans",serif';
      c.textAlign='center';
      c.textBaseline='middle';
      c.fillStyle=mark(current)===1 ? '#1e6654' : look.accent;
      c.fillText(symbol(current),0,0,50);
      c.restore();
    }

    c.save();
    c.globalAlpha=1-range(openness,.14,.86);
    c.lineWidth=1.4*z;
    c.strokeStyle='rgba(14,14,18,.54)';
    c.shadowColor='#0009';
    c.shadowBlur=5;
    c.stroke(frame);
    c.restore();
  }

  function draw() {
    if (scene.hidden) return false;

    const w=artwork.clientWidth,h=artwork.clientHeight;

    if (!w || !h) return false;

    const c=context(artwork,w,h);
    const z=min(w/436,h/564);
    placeButtons(w,h,z);
    c.translate(w/2-641*z,h/2-317*z);
    c.scale(z,z);
    const gliding=glide();
    turn=motion.matches ? 0 : max(0,turn-delta*.92);
    paintSheet(1-turn);
    c.drawImage(sheet.canvas,426,38,430,558);

    if (!iris.hidden) moveLens(z);
    if (!openness) drawLens(c);

    drawSymbols(c,1-turn);

    return !iris.hidden || turn>0 || gliding;
  }


  fillPicker();
  all('button').forEach(button);
  activate(0);

  new ResizeObserver(wake).observe(root);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;previous=0;wake()}).observe(root);
  document.addEventListener('visibilitychange',()=>{previous=0;wake()});
  motion.addEventListener('change',()=>{
    if (motion.matches) {
      if (undoEffects.length) stopFeedback();
      if (checking) checking.stroke.finish();

      for (const animation of fill.getAnimations()) animation.finish();
    }

    finishFileTurn();
    wake();
  });

  window.ChaldeaPreview.connect(settings=>{
    look.accent=settings.accent;
    look.speed=settings.speed;
    look.grid=settings.grid;
    const size=32*65/look.grid;
    root.style.setProperty('--red',look.accent);
    root.style.setProperty('--flag-time',310*100/look.speed+'ms');
    root.style.backgroundSize=size+'px '+size+'px';
    wake();
  });
})();
