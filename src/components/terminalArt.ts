const width = 36;
const height = 15;
const shades = '.,-~:;=!*#$@';

function donut(angle: number) {
  const cells = Array<string>(width * height).fill(' ');
  const depth = new Float32Array(cells.length).fill(-Infinity);
  const tilt = 0.8 + 0.9 * Math.sin(angle);
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const roll = Math.cos(angle);
  const turn = Math.sin(angle);

  for (let u = 0; u < Math.PI * 2; u += 0.06) {
    const radius = 2 + Math.cos(u);
    const z = Math.sin(u);
    for (let v = 0; v < Math.PI * 2; v += 0.04) {
      const x = radius * Math.cos(v);
      const y = radius * Math.sin(v);
      const tiltedY = y * cos - z * sin;
      const distance = y * sin + z * cos;
      const col = Math.round(17.5 + 5.4 * (x * roll - tiltedY * turn));
      const row = Math.round(7 + 2.3 * (x * turn + tiltedY * roll));
      const index = row * width + col;
      if (distance <= depth[index]) {
        continue;
      }
      depth[index] = distance;
      const normalY = Math.cos(u) * Math.sin(v);
      const light = (normalY * (sin - cos) + z * (cos + sin)) / Math.SQRT2;
      cells[index] = shades[Math.round(((light + 1) * (shades.length - 1)) / 2)];
    }
  }
  return Array.from({ length: height }, (_, i) =>
    cells.slice(i * width, (i + 1) * width).join(''),
  ).join('\n');
}

function spin(frame: HTMLElement) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  frame.textContent = donut(0);
  const start = performance.now();
  function update() {
    const elapsed = performance.now() - start;
    if (
      motion.matches ||
      !frame.isConnected ||
      frame.classList.contains('finished') ||
      elapsed >= 4200
    ) {
      return;
    }
    frame.textContent = donut((elapsed * Math.PI) / 2100);
    setTimeout(update, 55);
  }
  setTimeout(update, 55);
}

function rain(frame: HTMLElement) {
  const digits = '0123456789ABCDEF';
  for (let i = 0; i < width; i++) {
    const stream = document.createElement('span');
    stream.textContent = Array.from(
      { length: height },
      () => digits[Math.floor(Math.random() * digits.length)],
    ).join('\n');
    stream.style.animationDelay = `-${Math.random() * 2}s`;
    stream.style.animationDuration = `${1.3 + Math.random() * 0.9}s`;
    frame.append(stream);
  }
}

const descriptions = {
  donut: 'A spinning ASCII doughnut.',
  matrix: 'Green columns of hexadecimal digits falling like rain.',
  sl: 'A steam locomotive. Did you mean ls?',
};

export function terminalArt(command: keyof typeof descriptions) {
  const result = document.createElement('div');
  result.setAttribute('role', 'img');
  result.setAttribute('aria-label', descriptions[command]);
  result.className = 'art-container';
  const frame = document.createElement('pre');
  frame.setAttribute('aria-hidden', 'true');
  frame.className = `term-art ${command}`;
  result.append(frame);
  if (command === 'donut') {
    spin(frame);
  } else if (command === 'matrix') {
    rain(frame);
  } else {
    const train = document.createElement('span');
    train.textContent = [
      '       (  )  (  )   (    )',
      '     (  )      __________',
      '     _||_      |  ____  |',
      '    |    |_____| |____| |',
      '   /|  SL               |',
      '  /_|___________________|',
      '    (O)==(O)   (O)==(O)',
      '============================',
    ].join('\n');
    frame.append(train);
  }
  return result;
}
