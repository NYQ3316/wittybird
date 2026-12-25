(()=> {
const css=document.createElement('style')
css.textContent=`
#guide .step{position:absolute;left:908px;top:-8px;width:104px;height:104px;filter:drop-shadow(0 2px 0 white)}
#guide .track{position:absolute;left:823px;top:78px;width:274px;height:6px;border-radius:6px;background:#a4cde5}
#guide .side{position:absolute;top:18px;width:44px;height:44px;border:solid #68aade;border-width:0 0 10px 10px;box-sizing:border-box;border-radius:6px;transform:rotate(45deg);left:799px}
#guide .side.r{left:1077px;transform:rotate(225deg)}
`
document.head.append(css)
window.slideDemo=(el)=>{
el.innerHTML=`<i class="track"></i><i class="side"></i><i class="side r"></i><svg class="step" viewBox="-220 -220 440 440" fill="#357fe6" aria-hidden="true">
<defs><clipPath id="headMask"><path d="M30 -8H260V72L245 105V198H60L40 125Z"/></clipPath></defs>
<ellipse class="shoe" cx="-47" cy="140" rx="39" ry="16"/><ellipse class="shoe" cx="47" cy="140" rx="39" ry="16"/>
<g class="torso"><ellipse cx="-118" cy="26" rx="29" ry="72" transform="rotate(44 -118 26)"/><ellipse cx="118" cy="26" rx="29" ry="72" transform="rotate(-44 118 26)"/>
<path fill-rule="evenodd" d="M-76 -83H76V-9H-76Z M0 -139 C89 -139 119 -64 128 19 Q145 138 0 138 Q-145 138 -128 19 C-119 -64 -89 -139 0 -139Z"/>
<g transform="rotate(10 -2 -38) translate(-161 -181)"><image href="review/A2右手·常态.png" x="-105" y="-184" width="560" height="560" clip-path="url(#headMask)"/></g></g></svg>`
const duration=2000
const play=(e,frames)=>e.animate(frames,{duration,iterations:Infinity})
const times=[0,.08,.24,.39,.5,.58,.74,.89,1]
const frame=f=>times.map((offset,i)=>({offset,easing:'ease-in-out',transform:f(i)}))
play(el.querySelector('.step'),[-78,78,-78].map(x=>({transform:'translateX('+x+'px)',easing:'ease-in-out'})))
play(el.querySelector('.torso'),frame(i=>'translateY('+[0,10,4,1][i%4]+'px) rotate('+(i<4?1:-1)*[0,8,11,2][i%4]+'deg)'))
el.querySelectorAll('.shoe').forEach((e,j)=>play(e,frame(i=>{
 const dir=j?1:-1,lead=dir===(i<4?1:-1),k=i%4
 return 'translate('+dir*(lead?[0,25,10,0]:[0,0,40,12])[k]+'px,'+(lead?[0,-12,0,0]:[0,0,-6,-10])[k]+'px)'
})))
el.querySelectorAll('.side').forEach((e,j)=>play(e,(j?[.36,1,.36]:[1,.36,1]).map(opacity=>({opacity}))))
}
})();
