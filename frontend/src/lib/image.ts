/**
 * 폰 사진을 업로드 전에 줄인다 (긴 변 1600px, JPEG 0.85).
 * 백엔드 업로드 한도(10MB)와 바닷가 데이터 통신을 고려.
 * 디코딩에 실패하면(예: 브라우저가 못 여는 형식) 원본을 그대로 보낸다.
 */
export async function resizeImage(file: File, maxSide = 1600): Promise<{ blob: Blob; filename: string }> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob) throw new Error('toBlob failed')
    return { blob, filename: file.name.replace(/\.[^.]+$/, '') + '.jpg' }
  } catch {
    return { blob: file, filename: file.name }
  }
}
