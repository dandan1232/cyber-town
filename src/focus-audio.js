// A quiet loop keeps playing when the browser throttles background timers.
function soundLoop(context, sound) {
  const rate = 22050;
  const buffer = context.createBuffer(1, rate * 12, rate);
  const samples = buffer.getChannelData(0);
  const noise = () => Math.random() * 2 - 1;
  if (sound === "keys") {
    for (let start = 0; start < samples.length;) {
      const pitch = 440 + Math.random() * 320;
      for (let j = 0; j < 1000 && start + j < samples.length; j++) {
        samples[start + j] = Math.exp(-j / 160) *
          (0.09 * noise() + 0.08 * Math.sin(2 * Math.PI * pitch * j / rate));
      }
      const gap = Math.random() < 0.15 ? 0.7 : 0.08;
      start += Math.floor(rate * (gap + Math.random() * 0.14));
    }
  } else {
    let low = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      const hiss = noise();
      low = 0.93 * low + 0.07 * hiss;
      if (sound === "rain") {
        samples[i] = 0.16 * low + 0.019 * hiss;
      } else {
        const steam = 0.5 - 0.5 * Math.cos(Math.PI * t / 3);
        const pump = Math.sin(2 * Math.PI * 78 * t + 0.6 * Math.sin(12 * Math.PI * t));
        samples[i] = steam * (0.035 * pump + 0.24 * low + 0.013 * hiss);
      }
    }
  }
  return buffer;
}

export function createFocusAudio(onError) {
  let current;
  return async function play(sound) {
    if (current) {
      current.close().catch(() => {});
      current = null;
    }
    if (!sound) return;
    let context;
    try {
      context = current = new AudioContext();
      await context.resume();
      if (context !== current) return;
      const source = context.createBufferSource();
      source.buffer = soundLoop(context, sound);
      source.loop = true;
      source.connect(context.destination);
      source.start();
    } catch {
      if (context && current !== context) return;
      if (context) context.close().catch(() => {});
      current = null;
      onError();
    }
  };
}
