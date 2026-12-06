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
  }

  sample(bytes, seconds, duration) {
    if (bytes < 4000 || seconds <= 0) return;
    const bps = (bytes * 8) / seconds;
    const weight = Math.max(seconds, duration);
    this.fast.sample(weight, bps);
    this.slow.sample(weight, bps);
    this.fresh = true;
  }

  get estimate() {
    return Math.min(this.fast.value(), this.slow.value());
  }

  abandon(bytes, total, seconds, buffer) {
    const left = (seconds / bytes) * (total - bytes);
    if (bytes < 4000 || seconds < 0.5 || left < buffer - 1) return false;
    this.reset();
    this.sample(bytes, seconds, seconds);
    this.note = `segment dropped (${left.toFixed(1)} s left, buffer ${buffer.toFixed(1)} s), `;
    return true;
  }

  choose(levels, current, buffer, playing, segment = 2, upAt = 0) {
    if (!this.slow.w) return current;
    const low = Math.min(2, segment || 2);
    const lowest = levels.length - 1;
    const budget = this.estimate * 0.8;
    let target = levels.findIndex((level) => level.bandwidth <= budget);
    let reason = `estimate ${mbps(this.estimate)} x 0.8 = ${mbps(budget)}, buffer ${buffer.toFixed(1)} s`;
    if (target < 0) target = lowest;
    if (playing && buffer < low) {
      target = lowest;
      reason = `buffer ${buffer.toFixed(1)} s < ${low} s`;
    }
    if (target < current) {
      const ready = this.fresh && buffer >= Math.max(2 * low, upAt) && performance.now() - this.lastDownAt >= 10000;
      target = ready ? current - 1 : current;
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
