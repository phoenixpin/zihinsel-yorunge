/* GLB (ikili glTF) dosyasını okur. acc(i): i. erişimcinin değerleri, bone(k): k. eklemin bağlama
   konumundaki yeri ve eksenleri. eldiven.js ve vr-gom.js kullanır. */
const fs = require('node:fs');
const TUR = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const BOY = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
module.exports = file => {
  const b = fs.readFileSync(file), head = b.readUInt32LE(12), json = JSON.parse(b.slice(20, 20 + head)), bin = b.slice(28 + head);
  const acc = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], C = TUR[a.componentType], n = BOY[a.type], size = C.BYTES_PER_ELEMENT * n;
    const from = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || size, out = new C(a.count * n);
    for (let k = 0; k < a.count; k++) out.set(new C(Uint8Array.from(bin.subarray(from + k * step, from + k * step + size)).buffer), k * n);
    return out;
  };
  const image = i => { const v = json.bufferViews[json.images[i].bufferView]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
  return { json, acc, image };
};
