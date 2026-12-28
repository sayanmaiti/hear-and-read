// Takes one voice out of the voices file, which is an uncompressed zip of numpy arrays.
import fs from 'node:fs';
const [, , from, name, to] = process.argv, b = fs.readFileSync(from);
let e = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), p = b.readUInt32LE(e + 16), n = b.readUInt16LE(e + 10);
for (; n--; ) {
  const len = b.readUInt16LE(p + 28), file = b.toString('utf8', p + 46, p + 46 + len), at = b.readUInt32LE(p + 42);
  if (file === name + '.npy') {
    if (b.readUInt16LE(p + 10) !== 0) throw new Error('The voices file is compressed');
    const size = b.readUInt32LE(p + 24), start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    const npy = b.subarray(start, start + size), head = npy[6] === 1 ? 10 + npy.readUInt16LE(8) : 12 + npy.readUInt32LE(8);
    if (!npy.toString('latin1', 0, head).includes("'<f4'")) throw new Error('Unexpected number format');
    fs.writeFileSync(to, npy.subarray(head)); process.exit(0);
  }
  p += 46 + len + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
}
throw new Error(`No voice called ${name}`);
