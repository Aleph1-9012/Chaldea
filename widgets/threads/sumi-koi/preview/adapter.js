// SPDX-License-Identifier: 0BSD
(() => {
  const root=document.getElementById('sumi-koi');
  const surface=root.querySelector('.stage');
  const canvas=surface.querySelector('canvas');
  const pen=canvas.getContext('2d');
  const score=root.querySelector('.score');
  const status=root.querySelector('[role=status]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fish=[...root.querySelectorAll('.fish')];
  const colors=['red','indigo','gold'];
  const slip=root.querySelector('.slip');
  const field=slip.querySelector('textarea');
  const keep=slip.querySelector('.keep');
  const remove=slip.querySelector('.remove');
  const hint=root.querySelector('.hint');

  const clips=fish.map(()=>'');
  const ink=new Image();
  const settings={};
  let editing=-1,hintTimer=0,pointer=null,visible=true;
  let frame=0,timer=0,last=0;
  const scene=create({
    wake,
    hint:(text,ready=false)=>{
      hint.classList.toggle('ready',ready);
      showHint(text);
    },
    clearHover:()=>{ if (!hintTimer) showHint(''); },
    editing:()=>editing,
    clip:i=>clips[i],
    open:openSlip,
    close:()=>closeSlip(false),
    copy:i=>copyClip(i,true),
    scored:(n,item)=>{
      score.textContent=n+(n===1 ? ' catch' : ' catches');
      status.textContent='Caught the '+item+'. '+score.textContent;
    }
  },settings,Path2D,ink);

  function wake() {
    clearTimeout(timer);
    if (!frame && visible && !document.hidden && ink.naturalWidth && settings.red) frame=requestAnimationFrame(paint);
  }

  function paint(now) {
    frame=0;
    if (!visible || document.hidden) return;

    scene.frame(pen,canvas.width,canvas.height,last ? (now-last)/1000 : 1/60);
    last=now;
    const delay=scene.delay();

    if (delay===0) wake();
    else if (delay>0) timer=setTimeout(wake,delay);
    else last=0;
  }

  function resize() {
    const { width,height }=surface.getBoundingClientRect();
    if (!width || !height) return;

    scene.resize(width,height);
    fish.forEach((button,i)=>{
      const {left,top,bottom,span}=scene.hitBox(i);
      Object.assign(button.style,{left:left+'px',top:top+'px',width:span+'px',height:(bottom-top)+'px'});
    });
    wake();
  }

  function showHint(text,brief=false) {
    clearTimeout(hintTimer);
    hint.textContent=text;
    hint.hidden=!text || !slip.hidden;
    hintTimer=brief ? setTimeout(()=>showHint(''),1550) : 0;
  }

  function updateSlip() {
    const saved=clips[editing];
    remove.hidden=!saved;
    keep.disabled=!field.value.trim();
    keep.textContent=saved && saved===field.value ? 'Copy' : 'Keep';
  }

  function closeSlip(focus=true) {
    if (editing<0) return;

    const button=fish[editing];
    editing=-1;
    button.setAttribute('aria-expanded','false');
    slip.hidden=true;
    field.value='';
    showHint('');

    if (focus) button.focus({preventScroll:true});
  }

  function openSlip(i,quick=false) {
    if (editing===i) {
      closeSlip();
      return;
    }

    closeSlip(false);
    editing=i;
    const button=fish[i];
    button.setAttribute('aria-expanded','true');
    showHint('');
    field.readOnly=quick;
    field.value=clips[i];
    updateSlip();
    slip.classList.toggle('right',scene.left());
    slip.hidden=false;
    const pin=button.getBoundingClientRect().left+button.offsetWidth/2-slip.getBoundingClientRect().left;
    slip.style.setProperty('--pin',Math.max(10,Math.min(pin-3,slip.offsetWidth-14))+'px');
    field.focus({preventScroll:true});
    field.select();

    if (quick) return;

    scene.bring(i);

    if (!settings.reducedMotion) {
      slip.animate([{opacity:0,transform:'translateY(-8px) rotate(-1.4deg)'},{opacity:1,transform:'none'}],
        {duration:235,easing:'cubic-bezier(.22,.72,.22,1)'});
    }
  }

  function reportClip(text,announcement=text) {
    status.textContent=announcement;
    showHint(text,true);
  }

  function storeClip(i,text) {
    if (i<0) {
      reportClip('All three fish are full');
      return;
    }

    clips[i]=text.replace(/\r\n?/g,'\n');
    const button=fish[i];
    button.setAttribute('aria-label',text ? 'Open the '+colors[i]+' koi’s text, or pull down to copy' : 'Store text in the '+colors[i]+' koi');
    closeSlip();
    if (text) scene.bring(i);

    if (text) reportClip('Pull down to copy','Text saved in the '+colors[i]+' koi. Pull down or open it to copy.');
    else reportClip('Clip removed');
  }

  async function copyClip(i,release=false) {
    if (release) openSlip(i,true);

    const text=clips[i];

    if (!release) {
      field.focus({preventScroll:true});
      field.select();
    }

    try {
      if (!document.execCommand('copy')) await navigator.clipboard.writeText(text);
    } catch {
      if (editing!==i || field.value!==text) return;

      field.readOnly=false;
      field.select();
      keep.textContent='Selected';
      status.textContent='Text selected. Use your copy shortcut.';
      return;
    }

    if (editing!==i || field.value!==text) return;

    closeSlip(!release);
    reportClip('Copied');
  }

  function connectControls() {
    fish.forEach((button,i)=>{
      button.addEventListener('click',e=>{ if (!e.detail) openSlip(i); });
    });
    field.addEventListener('input',updateSlip);
    field.addEventListener('keydown',e=>{
      if (e.key!=='Enter' || e.shiftKey || e.isComposing) return;

      e.preventDefault();
      keep.click();
    });
    keep.addEventListener('click',()=>{
      if (editing<0 || !field.value.trim()) return;

      if (field.value===clips[editing]) copyClip(editing);
      else storeClip(editing,field.value);
    });
    remove.addEventListener('click',()=>storeClip(editing,''));
    slip.querySelector('.close').addEventListener('click',()=>closeSlip());
    root.addEventListener('keydown',e=>{
      if (e.isComposing || e.altKey || e.metaKey || e.ctrlKey || pointer!==null) return;

      if (e.key==='Escape') closeSlip();
      else if (editing<0 && /^[123]$/.test(e.key)) openSlip(Number(e.key)-1);
      else if (editing<0 && e.key.toLowerCase()==='p') scene.pet();
    });
    root.addEventListener('paste',e=>{
      if (editing>=0 || pointer!==null) return;

      const text=e.clipboardData.getData('text/plain');

      if (!text.trim()) return;

      e.preventDefault();
      storeClip(clips.indexOf(''),text);
    });
    root.addEventListener('dragover',e=>{
      if (editing>=0 || !e.dataTransfer.types.includes('text/plain')) return;

      e.preventDefault();
      e.dataTransfer.dropEffect='copy';
    });
    root.addEventListener('drop',e=>{
      if (editing>=0 || !e.dataTransfer.types.includes('text/plain')) return;

      e.preventDefault();
      const text=e.dataTransfer.getData('text/plain');
      const target=fish.indexOf(e.target.closest('.fish'));

      if (text.trim()) storeClip(clips[target]==='' ? target : clips.indexOf(''),text);
    });
  }

  function position(e) {
    const box=canvas.getBoundingClientRect();

    return [e.clientX-box.left,e.clientY-box.top];
  }

  function cancel() {
    if (pointer===null) return;

    pointer=null;
    scene.cancel();
    surface.style.cursor='';
  }

  root.addEventListener('pointerdown',e=>{
    if (pointer!==null || e.button!==0 || !e.isPrimary || slip.contains(e.target)) return;

    // Keep the keyboard in the newly opened slip after a touchscreen tap.
    if (e.target.closest('.fish')) e.preventDefault();

    pointer=e.pointerId;
    root.setPointerCapture(pointer);
    scene.press(...position(e),e.timeStamp);
  });

  root.addEventListener('pointermove',e=>{
    if ((pointer!==null && pointer!==e.pointerId) || slip.contains(e.target)) return;

    const [x,y]=position(e);
    scene.move(x,y,e.timeStamp,e.pointerType==='mouse');
    surface.style.cursor=scene.grabbing() ? 'grabbing' : scene.playable(x,y) ? 'grab' : '';
  });

  root.addEventListener('pointerup',e=>{
    if (pointer!==e.pointerId) return;

    pointer=null;
    scene.release(e.timeStamp);
    surface.style.cursor='';
  });
  root.addEventListener('pointerleave',scene.leave);
  root.addEventListener('lostpointercapture',e=>{ if (e.pointerId===pointer) cancel(); });
  root.addEventListener('pointercancel',cancel);
  window.addEventListener('blur',cancel);
  surface.addEventListener('click',e=>{ if (!e.detail) scene.toss(); });
  document.addEventListener('visibilitychange',()=>{
    last=0;
    if (document.hidden) cancel();
    else wake();
  });
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    last=0;
    if (visible) wake();
    else cancel();
  }).observe(surface);

  connectControls();
  ink.onload=wake;
  ink.src='../assets/ink.png';
  window.ChaldeaPreview.watchCanvas(canvas,resize);
  resize();
  let quiet=false;
  reduced.addEventListener('change',()=>{
    settings.reducedMotion=quiet || reduced.matches;
    wake();
  });
  window.ChaldeaPreview.connect(values=>{
    quiet=values.reducedMotion;
    Object.assign(settings,values,{reducedMotion:quiet || reduced.matches});
    root.style.setProperty('--grid',settings.grid+'px');
    root.style.setProperty('--accent',settings.red);
    wake();
  });
})();
