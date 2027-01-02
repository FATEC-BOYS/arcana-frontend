import qrcode from "qrcode-generator";

/** White margin that the standard asks for around the code. */
const QUIET = 4;
/** A QR code as one path of squares, sharp in any size. */
export function qrPath(text: string) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { d, box: `${-QUIET} ${-QUIET} ${n + QUIET * 2} ${n + QUIET * 2}` };
}
