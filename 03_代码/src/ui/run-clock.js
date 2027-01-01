class RunClock {
  constructor(startMs, durationMs, ids, config = {}) {
    this.startMs = Number.isFinite(startMs) ? startMs : 0;
    this.durationMs = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
    this.ids = Array.isArray(ids) ? ids.filter((id, i) =>
      typeof id === "string" && ids.indexOf(id) === i
    ) : [];

    const rates = Array.isArray(config.rates) ? config.rates : [1, 0.85, 0.7, 0.55, 0.4];
    this.rates = rates.length === 5 && rates[0] === 1 &&
      rates.every((v,i) => v >= .1 && (!i || v < rates[i-1])) ? rates.slice() : [1,.85,.7,.55,.4];
    this.credit = 0;
    this.awarding = false;
    this.graceMs = this._positive(config.graceMs, 300);
    this.threshold = this._positive(config.threshold, 7000);
    this.awardMs = this._positive(config.awardMs, 1000);
    this.awardDurationMs = this._positive(config.awardDurationMs, 420);
    this.capMs = this._positive(config.capMs, 2000);
    this.tauMs = this._positive(config.tauMs, 180);

    this.remaining = this.durationMs;
    this.bonus = 0;
    this.rate = 1;
    this.running = this.ids.map(() => false);
    this.done = this.ids.map(() => false);
    this.awardAt = -Infinity;
    this.baseBonus = 0;

    this._lastNow = this.startMs;
    this._lastInputTimestamp = this.ids.map(() => -Infinity);
    this._lastTrueAt = this.ids.map(() => -Infinity);

    this._trackingFloor = this.startMs;
  }

  _positive(value, fallback) {
    return Number.isFinite(value) && value >= 1 ? value : fallback;
  }

  _now(value) {
    if (!Number.isFinite(value)) return this._lastNow;
    return Math.max(this._lastNow, value);
  }

  // Integrate exponential speed exactly between input, expiry and award boundaries.
  advance(nowMs) {
    const target = this._now(nowMs);
    while (this._lastNow < target && this.remaining > 0) {
      const now = this._lastNow;
      let stop = target, count = 0;
      this.running.forEach((active,i) => {
        if (!active) return;
        const expiry = this._lastTrueAt[i] + this.graceMs;
        if (expiry <= now) this.running[i] = false;
        else { count++; stop = Math.min(stop, expiry); }
      });
      const earning = count && !this.awarding && this.bonus < this.capMs;
      if (earning && this.credit >= this.threshold - 1e-6) {
        this.credit = 0;
        this.awardAt = now;
        this.baseBonus = this.bonus;
        this.awarding = true;
        continue;
      }
      if (earning) stop = Math.min(stop, now + (this.threshold - this.credit) / count);
      if (this.awarding) stop = Math.min(stop, this.awardAt + this.awardDurationMs);
      const dt = stop - now;
      const rate = this.rates[count], diff = this.rate - rate;
      const decay = -Math.expm1(-dt / this.tauMs);
      this.remaining = Math.max(0, this.remaining - (rate * dt + diff * this.tauMs * decay));
      this.rate -= diff * decay;
      if (earning) this.credit += count * dt;
      if (this.awarding && this.remaining > 0) {
        const grant = Math.min(this.durationMs - this.remaining, this.capMs - this.bonus,
          this.awardMs * dt / this.awardDurationMs);
        this.remaining += grant;
        this.bonus += grant;
        if (stop >= this.awardAt + this.awardDurationMs || this.capMs - this.bonus < 1e-6)
          this.awarding = false;
      }
      this._lastNow = stop;
    }
    this.running.forEach((_,i) => {
      if (!this.remaining || target >= this._lastTrueAt[i] + this.graceMs) this.running[i] = false;
    });
    return this;
  }

  input(event, nowMs) {
    if (event && Number.isFinite(nowMs)) this.advance(nowMs);
    if (!event || typeof event !== "object") return this;

    const i = this.ids.indexOf(event.playerId);
    if (i < 0 || this.done[i] || this.remaining <= 0) return this;

    const timestamp = event.timestamp;
    if (!Number.isFinite(timestamp) || this._lastNow - timestamp >= this.graceMs || timestamp < this._trackingFloor ||
        timestamp > this._lastNow || timestamp <= this._lastInputTimestamp[i]) return this;

    this._lastInputTimestamp[i] = timestamp;
    if (event.trackingValid !== true) {
      this.running[i] = false;
      this._lastTrueAt[i] = -Infinity;
      return this;
    }

    if (event.isRunning === true) {
      this.running[i] = true;
      this._lastTrueAt[i] = timestamp;
    } else if (event.isRunning === false) {
      this.running[i] = false;
      this._lastTrueAt[i] = -Infinity;
    }
    return this;
  }

  submit(index, nowMs) {
    this.advance(nowMs);
    if (!Number.isInteger(index) || index < 0 || index >= this.ids.length ||
        !this.remaining || this.done[index]) return false;
    this.done[index] = true;
    this.running[index] = false;
    this.awarding = false;
    this.awardAt = -Infinity;
    if (this.credit >= this.threshold - 1e-6) this.credit = 0;
    return true;
  }

  resetTracking(nowMs) {
    this.advance(nowMs);
    this.running.fill(false);
    this._lastTrueAt.fill(-Infinity);
    this._lastInputTimestamp.fill(-Infinity);
    this._trackingFloor = this._lastNow;
    return this;
  }
}
if (typeof module !== "undefined") module.exports = RunClock;
