(() => {
  const body = document.body;
  const shoot = document.getElementById("shoot");
  const retry = document.getElementById("retry");
  const continueButton = document.getElementById("continue");

  for(const btn of [retry,continueButton]){
    btn.addEventListener('pointermove',()=>{if(phase==='review' && document.activeElement!==btn)btn.focus({preventScroll:true})})
    btn.addEventListener('focus',()=>{for(const b of [retry,continueButton])b.classList.toggle('selected',b===btn)})
  }
  let phase = "live";
  function afterMotion(done){
    const move=document.querySelector('#rig').getAnimations()[0];
    if(!move){requestAnimationFrame(done);return}
    move.finished.then(done,done)
  }

  function setPhase(next) {
    phase = next;
    body.dataset.phase = next;
  }

  function focusButton(button) {
    button?.focus({ preventScroll: true });
  }

  function takePhoto() {
    if (shoot.disabled || phase !== "live") return;

    window.freezePhoto();
    setPhase("flash");
    afterMotion(() => {
      if (phase !== "flash") return;
      setPhase("review");
      focusButton(continueButton);
    });
  }

  function retryPhoto() {
    if (phase !== "review") return;

    setPhase("returning");
    afterMotion(()=>{
      window.resumePhoto();
      setPhase("live");
      focusButton(shoot);
    });
  }

  function continueToNext() {
    if (phase !== "review") return;


    setPhase("leaving");
    Journey.advance();
  }

  shoot.addEventListener("click", takePhoto);
  retry.addEventListener("click", retryPhoto);
  continueButton.addEventListener("click", continueToNext);

  window.photoGesture = (gesture) => {
    if (gesture === "confirm") takePhoto();
    else if (gesture === "left") retryPhoto();
    else if (gesture === "right") continueToNext();
  };

  document.addEventListener("keydown", (event) => {
    if(event.repeat && ["Enter"," "].includes(event.key))event.preventDefault();
    if (event.repeat || phase === "flash" || phase === "leaving") return;

    if (phase === "live" && (event.key === " " || event.key === "Enter")) {
      event.preventDefault();
      takePhoto();
      return;
    }

    if (phase !== "review") return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      retryPhoto();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      continueToNext();
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      const focused = document.activeElement;
      if (focused === retry) retryPhoto();
      else continueToNext();
    }
  });

  setPhase("live");
})();
