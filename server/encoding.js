import iconv from 'iconv-lite';

export function fromGBK(bytes) {
  return iconv.decode(Buffer.from(bytes), 'gb18030');
}
export function toGBK(word) {
  const buf = iconv.encode(word, 'gbk');
  if (iconv.decode(buf, 'gbk') !== word) return '';
  return Array.from(buf, (c) =>
    c < 128
      ? encodeURIComponent(String.fromCharCode(c))
      : '%' + c.toString(16).padStart(2, '0').toUpperCase(),
  ).join('');
}
