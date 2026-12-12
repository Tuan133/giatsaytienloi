/**
 * Nén ảnh thành JPEG base64 gọn nhẹ trên trình duyệt trước khi lưu thẳng lên Firebase Firestore.
 */
export const compressImageFile = (file, maxWidth = 900, quality = 0.75) =>
  new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP)!'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh này!'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ!'));
      img.onload = () => {
        let { width, height } = img;
        const maxSide = Math.max(width || 1, height || 1);
        if (maxSide > maxWidth) {
          const ratio = maxWidth / maxSide;
          width = Math.max(1, Math.round((width || 1) * ratio));
          height = Math.max(1, Math.round((height || 1) * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
