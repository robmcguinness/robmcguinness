const width = 36;
const height = 15;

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
  if (command === 'matrix') {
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
