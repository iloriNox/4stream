class Ewma {
  constructor(halfLife) {
    this.alpha = Math.exp(Math.log(0.5) / halfLife);
    this.e = 0;
    this.w = 0;
  }

  sample(weight, value) {
    const a = this.alpha ** weight;
    this.e = value * (1 - a) + a * this.e;
    this.w += weight;
  }

  value() {
    return this.w ? this.e / (1 - this.alpha ** this.w) : 0;
  }
}

const mbps = (bps) => `${(bps / 1e6).toFixed(2)} Mbps`;

export class Abr {
  constructor() {
    this.reset();
    this.lastDownAt = -Infinity;
    this.reason = '';
    this.note = '';
  }

  reset() {
    this.fast = new Ewma(3);
    this.slow = new Ewma(9);
    this.recent = [];
  }

  settle(bps) {
    const { recent } = this;
    this.reset();
    this.recent = recent;
    this.fast.sample(6, bps);
    this.slow.sample(6, bps);
  }

  sample(bytes, seconds, duration) {
    if (bytes < 4000 || seconds <= 0) return;
    const bps = (bytes * 8) / seconds;
    const weight = Math.max(seconds, duration);
    const before = this.estimate;
    this.recent = [...this.recent.slice(-2), bps];
    this.fast.sample(weight, bps);
    this.slow.sample(weight, bps);
    const last = Math.max(...this.recent.slice(-2));
    this.losing = Boolean(duration) && seconds > duration;
    if (this.losing) this.settle(bps);
    else if (this.recent.length === 3 && this.steady > before * 1.3) this.settle(this.steady);
    else if (this.recent.length > 1 && last < before * 0.7) this.settle(last);
    this.fresh = true;
  }

  get estimate() {
    return Math.min(this.fast.value(), this.slow.value());
  }

  get steady() {
    return this.recent.length === 3 ? Math.min(...this.recent) : 0;
  }

  abandon(bytes, total, seconds, buffer, duration = 2) {
    const left = (seconds / bytes) * (total - bytes);
    if (bytes < 4000 || seconds < duration / 2 || left <= buffer) return false;
    this.reset();
    this.sample(bytes, seconds, seconds);
    this.losing = true;
    this.note = `segment dropped (${left.toFixed(1)} s left, buffer ${buffer.toFixed(1)} s), `;
    return true;
  }

  choose(levels, current, buffer, playing, segment = 2, upAt = 0) {
    if (!this.slow.w) return current;
    const low = Math.min(2, segment || 2);
    const fit = (rate) => {
      const index = levels.findIndex((level) => level.bandwidth <= rate * 0.8);
      return index < 0 ? levels.length - 1 : index;
    };
    const best = fit(this.estimate);
    const up = Math.max(best, fit(this.steady));
    let target = current;
    let reason = `estimate ${mbps(this.estimate)} x 0.8 = ${mbps(this.estimate * 0.8)}, buffer ${buffer.toFixed(1)} s`;
    if (playing && this.fresh && this.losing && buffer < low) {
      target = levels.length - 1;
      reason = `buffer ${buffer.toFixed(1)} s < ${low} s`;
    } else if (best > current) {
      target = best;
    } else if (up < current && this.fresh && buffer >= Math.max(2 * low, upAt)
      && performance.now() - this.lastDownAt >= 10000) {
      target = up;
      reason += `, last 3 segments ${mbps(this.steady)} or more`;
    }
    if (target > current) this.lastDownAt = performance.now();
    if (target !== current) {
      this.fresh = false;
      this.reason = this.note + reason;
      this.note = '';
    }
    return target;
  }
}
