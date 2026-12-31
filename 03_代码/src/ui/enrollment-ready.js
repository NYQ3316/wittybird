'use strict';

function createEnrollmentReady({
  expectedId = null,
  show,
  done,
  holdMs = 1000
} = {}) {
  let destroyed = false;
  let completed = false;
  let currentId = null;
  let currentPhoto = null;
  let holdingId = null;
  let holdTimer = null;

  const hasExpectedId = expectedId !== null && expectedId !== undefined;

  function clearHold() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    holdingId = null;
  }

  function emit(state) {
    if (!destroyed && typeof show === 'function') {
      show(state);
    }
  }

  function finish() {
    if (destroyed || completed) return;
    completed = true;
    clearHold();
    if (typeof done === 'function') {
      done({ id: currentId, photo: currentPhoto });
    }
  }

  function input({ state, id, photo } = {}) {
    if (destroyed || completed) return;

    id ??= null;
    if (['away','cancel','mismatch','enter'].includes(state)) {
      reset();
      emit(state);
      return;
    }
    if (!['tracking','raise','hold','ready'].includes(state)) return;
    if (hasExpectedId && id !== expectedId) {
      reset();
      emit(id === null && state !== 'hold' && state !== 'ready' ? state : 'mismatch');
      return;
    }
    if (currentId !== id) {
      clearHold();
      currentId = id;
      currentPhoto = photo === undefined ? null : photo;
    } else if (photo !== undefined) {
      currentPhoto = photo;
    }

    // ready 是宿主已验证的保持结果。已有本地计时则必须等它走完。
    if (state === 'ready') {
      if (holdTimer === null) finish();
      return;
    }
    emit(state);
    if (state !== 'hold') {
      clearHold();
      return;
    }

    if (holdingId === id && holdTimer !== null) return;

    clearHold();
    holdingId = id;
    holdTimer = setTimeout(() => {
      if (destroyed || completed || currentId !== id || holdingId !== id) return;
      holdTimer = null;
      holdingId = null;
      finish();
    }, Math.max(0, Number(holdMs) || 0));
  }

  function reset() {
    if (destroyed) return;
    clearHold();
    currentId = null;
    currentPhoto = null;
    completed = false;
  }

  function destroy() {
    if (destroyed) return;
    clearHold();
    currentId = null;
    currentPhoto = null;
    completed = true;
    destroyed = true;
  }

  return { input, reset, destroy };
}
