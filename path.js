// 3DBenchy by Creative Tools (CC0), sliced with PrusaSlicer 2.7.4.
// Coordinates are millimeters, time is seconds. Each flag describes the incoming segment.
export async function loadPath() {
  const response = await fetch(new URL('./benchy.path', import.meta.url));
  if (!response.ok) throw new Error('Не удалось загрузить траекторию кораблика');
  const data = new DataView(await response.arrayBuffer());
  if (data.getUint32(0) !== 0x42434831) throw new Error('Некорректная траектория');
  const count = data.getUint32(4, true);
  if (data.byteLength !== 16 + 15 * count) throw new Error('Траектория загружена не полностью');
  const path = {
    x: new Float32Array(count), y: new Float32Array(count), z: new Float32Array(count),
    t: new Float64Array(count), print: new Uint8Array(count), filament: new Float32Array(count),
    duration: data.getUint32(8, true), layers: data.getUint32(12, true)
  };
  let fed = 0;
  for (let i = 0, at = 16; i < count; i++, at += 15) {
    path.x[i] = data.getInt16(at, true) / 1000;
    path.y[i] = data.getInt16(at + 2, true) / 1000;
    path.z[i] = data.getInt16(at + 4, true) / 500;
    path.t[i] = data.getUint32(at + 6, true) / 100000;
    fed += data.getFloat32(at + 10, true);
    path.filament[i] = fed;
    path.print[i] = data.getUint8(at + 14);
  }
  return path;
}
