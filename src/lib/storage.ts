import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { storage } from './firebase';

export async function compressImage(file: File) {
  const options = {
    maxSizeMB: 1, // Compress to max 1MB
    maxWidthOrHeight: 1920,
    useWebWorker: true,
  };
  try {
    const compressedFile = await imageCompression(file, options);
    return compressedFile;
  } catch (error) {
    console.error('Image compression failed', error);
    return file; // Fallback to original
  }
}

export async function uploadMedia(file: File, path: string, onProgress?: (progress: number) => void): Promise<string> {
  let fileToUpload = file;
  
  // Conditionally compress if image
  if (file.type.startsWith('image/')) {
    fileToUpload = await compressImage(file);
  }

  const storageRef = ref(storage, `${path}/${Date.now()}_${fileToUpload.name}`);
  const uploadTask = uploadBytesResumable(storageRef, fileToUpload);

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        if (onProgress) onProgress(progress);
      },
      (error) => reject(error),
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        resolve(downloadURL);
      }
    );
  });
}
