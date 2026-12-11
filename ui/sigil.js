function colorOf(name, fallback) {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Un solo componente: anello, non disco, con waveform. Stessi colori ovunque. */
export function drawSigil(canvas, { scale = 1, amplitude = 1, rain = 0, phase = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const red = colorOf('--reactor', 'red');
  const hot = colorOf('--reactor-hot', 'red');
  const deep = colorOf('--reactor-deep', 'red');
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(w, h) * 0.28 * scale;
  if (rain > 0) {
    ctx.save();
    ctx.globalAlpha = 0.35 * rain;
    ctx.fillStyle = hot;
    ctx.font = `${Math.max(10, w * 0.035)}px "IBM Plex Mono", monospace`;
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 47 + phase * 20) % w;
      const y = (i * 80 + phase * 40) % h;
      ctx.fillText(String.fromCharCode(48 + ((i + Math.floor(phase)) % 10)), x, y);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = deep;
  ctx.lineWidth = Math.max(2, radius * 0.18);
  ctx.shadowColor = red;
  ctx.shadowBlur = 24 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, radius), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = hot;
  ctx.lineWidth = Math.max(1.2, radius * 0.06);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, radius), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = hot;
  ctx.lineWidth = Math.max(1, radius * 0.045);
  ctx.shadowColor = red;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  const amp = radius * 0.85 * amplitude;
  for (let x = 0; x <= w; x += 2) {
    const nx = (x - cx) / (w * 0.34);
    const env = Math.exp(-nx * nx * 1.6);
    const beat = Math.sin(x * 0.045 + phase) * Math.sin(x * 0.01 + phase * 0.4);
    const y = cy + beat * amp * env;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = colorOf('--muted', 'gray');
  ctx.font = `${Math.max(8, radius * 0.34)}px "EB Garamond", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 0;
  ctx.fillText('Σ', cx, cy);
  ctx.restore();
}

export function sigilScaleForLumen(lumen) {
  const clamped = Math.max(0, Math.min(10, lumen));
  return 0.42 + 0.58 * (clamped / 10);
}

export function contractionFrame(elapsed, duration = 8000) {
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const eased = t * t * t;
  return {
    t,
    scale: 1 - eased * 0.85,
    amplitude: Math.max(0.08, 1 - eased * 0.92),
    plate: Math.min(3, Math.floor(t * 4)),
    done: t >= 1,
  };
}
