function paintMarks(host, mode, lives) {
  if (!host || !host.style) return;

  mode = mode === "B" || mode === "C" ? mode : "A";
  lives = Math.max(0, Math.min(3, Math.floor(Number(lives) || 0)));

  host.style.position = "relative";
  host.style.top = "0";
  host.style.right = "0";
  host.style.width = "220px";
  host.style.height = "72px";
  host.style.display = "flex";
  host.style.flexDirection = "row";
  host.style.alignItems = "center";
  host.style.justifyContent = "center";
  host.style.gap = "4px";
  host.setAttribute("aria-label", "剩余 " + lives + " 次");

  const lostCount = 3 - lives;
  const validChildren =
    host.children.length === 3 &&
    Array.from(host.children).every(function (child) {
      return child.tagName === "SPAN";
    });

  if (!validChildren) {
    host.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const span = document.createElement("span");
      span.style.width = "56px";
      span.style.height = "56px";
      span.style.display = "flex";
      span.style.alignItems = "center";
      span.style.justifyContent = "center";
      span.style.flex = "0 0 56px";
      span.setAttribute("aria-hidden", "true");
      host.appendChild(span);
    }
  }

  const markups = {
    A: {
      intact: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="#f3cca9"/></svg>',
      lost: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="#fffdf2"/><g fill="none" stroke-linecap="round"><path d="M15.5 16Q28 26 40.5 40M40 15Q26 26 16 41" stroke="#e0201d" stroke-width="9"/></g></svg>'
    },
    B: {
      intact: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><g transform="rotate(35 28 28) translate(-22.4 -2.8) scale(1.8 1.1)"><path d="M24 9H32V42H24Z" fill="#e9b832"/><path d="M24 9H32V14H24Z" fill="#c98d28"/><path d="M24 42L28 50L32 42Z" fill="#f1d7a0"/><path d="M26 46L28 50L30 46Z" fill="#4b3825"/></g></svg>',
      lost: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><g transform="rotate(35 28 28) translate(-22.4 -2.8) scale(1.8 1.1)" fill="#d49b84"><path d="M24 9H32V22H24Z"/><path d="M24 34H32V42H24Z"/><path d="M24 42L28 50L32 42Z"/><path d="M26 46L28 50L30 46Z" fill="#574e40"/></g></svg>'
    },
    C: {
      intact: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><path d="M28 47S8 35 8 21C8 9 23 7 28 18C33 7 48 9 48 21C48 35 28 47 28 47Z" fill="#fff4dc"/></svg>',
      lost: '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><path d="M28 47S8 35 8 21C8 9 23 7 28 18C33 7 48 9 48 21C48 35 28 47 28 47Z" fill="none" stroke="#ca8273" stroke-width="3"/></svg>'
    }
  };

  Array.from(host.children).forEach(function (span, index) {
    const isLost = index < lostCount;
    const wasLost = span.dataset.lost === "true";
    const sameMode = span.dataset.mode === mode;

    if (!sameMode || wasLost !== isLost || !span.firstElementChild) {
      span.innerHTML = isLost ? markups[mode].lost : markups[mode].intact;
      span.dataset.mode = mode;
      span.dataset.lost = String(isLost);
      span.classList.toggle("lost", isLost);

      if (isLost && !wasLost && sameMode && span.animate) {
        if(mode==="A"){
          span.querySelector("g").animate([{transform:"scale(1.32)",opacity:.3},{transform:"scale(.93)",offset:.55},{transform:"scale(1)"}],{duration:230,easing:"ease-out"});
        } else span.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.16)" },
            { transform: "scale(1)" }
          ],
          { duration: 280, easing: "ease-out" }
        );
      }
    }
  });
}
function updateMarks(){
 lives.dataset.mode=mode;lives.dataset.left=s?.lives??3;paintMarks(lives,mode,s?.lives??3)
}
function resolvePaper(){
 const q=document.querySelector('#page')
 if(s.marks.at(-1).result!=='timeout'){
 const b=boxes[s.side];b.hidden=true
 const polys=['0 0,47% 0,57% 35%,43% 58%,0 39%','47% 0,100% 0,100% 62%,75% 48%,57% 35%','0 39%,43% 58%,57% 100%,0 100%','43% 58%,57% 35%,75% 48%,100% 62%,100% 100%,57% 100%']
 polys.forEach((poly,i)=>{
 let f=b.cloneNode(true);f.replaceChildren();f.hidden=false;f.className="box flying";game.append(f)
 f.style.clipPath="polygon("+poly+")"
 let dir=i%2?1:-1,x=dir*(i<2?110:155),y=i<2?-75:35
 f.animate([{transform:'translateY(-5px)'},{transform:'translate('+x*.55+'px,'+(y-35)+'px) rotate('+dir*14+'deg)',opacity:1,offset:.42},{transform:'translate('+x+'px,'+(y+90)+'px) rotate('+dir*45+'deg)',opacity:0}],410).finished.then(()=>f.remove())
 })
 }
 if(s.lives&&s.index+1<SchoolRules.examSize)setTimeout(()=>{
 if(s.phase!=='feedback')return
 q.dataset.tear=''
 q.animate([{transform:'none'},{transform:'translate(35px,0) rotate(3deg)',offset:.45},{transform:'translate(195px,46px) rotate(7deg)',opacity:0}],{duration:305,fill:'forwards',easing:'ease-in'})
 },940)
}
