(() => {
  const style = document.createElement('style');
  style.textContent = `
    aside#ledger, div#guide {
      position: absolute !important;
      box-sizing: border-box !important;
      z-index: 4 !important;
    }

    aside#ledger {
      top: 48px !important;
      right: 36px !important;
      height:auto;display:block;width: 295px !important;
      padding: 24px 22px 30px !important;
      color: #56391f !important;
      background: url("review/批改本缩略.png") center / 100% 100% no-repeat !important;
      border: 0 !important;
      box-shadow: none !important;
      transform: rotate(3deg) !important;
      transform-origin: center !important;
      font-family: "WittyBird Game Sans Extended", "Microsoft YaHei", sans-serif !important;
      text-align: center !important;
    }

    aside#ledger .review-title {
      margin: 0 0 15px !important;
      font-size: 30px !important;
      line-height: 1.2 !important;
      font-weight: 800 !important;
    }

    aside#ledger .review-grid {
      display: grid !important;
      grid-template-columns: repeat(6, minmax(0, 1fr)) !important;
      gap: 7px 5px !important;
      justify-items: center !important;
    }

    aside#ledger .review-cell {
      display: grid !important;
      place-items: center !important;
      width: 30px !important;
      height: 31px !important;
      box-sizing: border-box !important;
      border: 2px solid transparent !important;
      background:#eddfbf; border-radius: 50% !important;
      font-size: 17px !important;
      font-weight: 800 !important;
    }

    aside#ledger .review-cell.current {
      border-color: #e8a52c !important;
      background: rgba(255, 241, 190, .48) !important;
      box-shadow: 0 0 0 2px rgba(232, 165, 44, .2) !important;
      animation: review-pop .42s cubic-bezier(.2, 1.6, .4, 1) both !important;
    }

    @keyframes review-pop {
      from { transform: scale(.45) rotate(-9deg); opacity: .25; }
      to { transform: scale(1) rotate(0); opacity: 1; }
    }

  `;
 document.head.appendChild(style);
  function paintReview(s, event) {
    if(event==='ready')return;

    const ledger = document.querySelector('aside#ledger');
    const guide = document.querySelector('div#guide');

    if (s.phase === 'end') {
      if (ledger) ledger.style.setProperty('display', 'none', 'important');
      guide.hidden=true;
      return;
    }

    const total = Math.max(0, Math.min(12, Number(s.total) || 0));
    const index = Number.isInteger(s.index) ? s.index : -1;
    const marks = Array.isArray(s.marks) ? s.marks : [];

    if (ledger && ['question','feedback'].includes(event)) {
      ledger.style.removeProperty('display');
      ledger.innerHTML = '';
      const title = document.createElement('div');
      title.className = 'review-title';
      title.textContent = '本轮批改';
      ledger.appendChild(title);

      const grid = document.createElement('div');
      grid.className = 'review-grid';
      for (let i = 0; i < total; i++) {
        const cell = document.createElement('div');
        cell.style.position='relative';cell.className = 'review-cell' + (i === index && !marks[i] ? ' current' : '');
        const mark = marks[i] && marks[i].result;
        if (mark === 'correct') {
          const img = document.createElement('img');
          img.src = '../assets/shared/ui/question/v2-judge1.png';
          img.alt = '';
          img.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;object-fit:contain;';
          cell.appendChild(img);
        } else if (mark === 'wrong' || mark === 'timeout') {
          const img = document.createElement('img');
          img.src = '../assets/shared/ui/question/v2-judge0.png';
          img.alt = '';
          img.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;object-fit:contain;';
          cell.appendChild(img);
        } else {
          cell.textContent = '';
        }
        if(mark){cell.style.background='transparent';if(i===index)cell.animate([{transform:'scale(1.9)',opacity:0},{transform:'scale(1)',opacity:1}],260)}
        grid.appendChild(cell);
      }
      ledger.appendChild(grid);
    }

    if (guide) {
      guide.hidden=!['opening','answer'].includes(s.phase);
      if(guide.hidden)return;
      if(event==='question'||!guide.querySelector('.step'))slideDemo(guide);
    }
  }
  window.paintReview=paintReview
})();
