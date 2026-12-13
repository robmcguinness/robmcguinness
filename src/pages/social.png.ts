import sharp from 'sharp';
import flame from '../assets/flame.svg?raw';

export async function GET() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="monospace">
  <rect width="1200" height="630" fill="#0d0e11"/>
  <rect x="52" y="56" width="1096" height="518" rx="24" fill="#18191d" stroke="#37393f" stroke-width="2"/>
  <g transform="translate(98 105)">
    <circle r="10" fill="#ff7167"/><circle cx="34" r="10" fill="#efbb54"/><circle cx="68" r="10" fill="#63c97a"/>
  </g>
  <text x="600" y="114" fill="#babdc6" font-size="26" text-anchor="middle">rob@mcguinness — fish</text>
  <path stroke="#37393f" stroke-width="2" d="M53 151H1147"/>
  ${flame.replace('<svg ', '<svg x="100" y="220" width="224" height="224" ')}
  <g transform="translate(366 253)">
    <text font-size="36" fill="#4ade80">$ <tspan fill="#ff995c">whoami</tspan></text>
    <text y="96" font-weight="bold" font-size="75" fill="#f5f5f5" letter-spacing="-3">Rob McGuinness</text>
    <text y="166" font-size="34" fill="#c4c9d2">Engineering leadership &amp; code</text>
    <text y="242" font-size="28" fill="#4ade80">~/robmcguinness.com</text>
    <path fill="#ff995c" d="M340 219h14v28h-14z"/>
  </g>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
