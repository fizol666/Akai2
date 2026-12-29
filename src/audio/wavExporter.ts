export function encodeWavFromBuffers(
  leftChunks: Float32Array[],
  rightChunks: Float32Array[],
  sampleRate: number
): Blob {
  let totalLength = 0;
  for (let i = 0; i < leftChunks.length; i++) {
    totalLength += leftChunks[i].length;
  }

  const left = new Float32Array(totalLength);
  const right = new Float32Array(totalLength);
  let offset = 0;
  for (let i = 0; i < leftChunks.length; i++) {
    left.set(leftChunks[i], offset);
    right.set(rightChunks[i], offset);
    offset += leftChunks[i].length;
  }

  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = totalLength * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let writePos = 44;
  for (let i = 0; i < totalLength; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(writePos, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(writePos + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    writePos += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
