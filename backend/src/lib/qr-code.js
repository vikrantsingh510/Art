import QRCode from 'qrcode';

export async function qrModulesForPayload(payload) {
  const text = String(payload || '');
  if (!text) {
    throw new Error('QR payload is required.');
  }
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const modules = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      row.push(Boolean(qr.modules.get(x, y)));
    }
    modules.push(row);
  }
  return modules;
}

export default {
  qrModulesForPayload,
};
