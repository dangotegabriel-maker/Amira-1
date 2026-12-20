// Reads a local file (file:// or content://) as a native React Native Blob.
// Firebase Storage cannot upload raw bytes in React Native: it tries to build
// a Blob from an ArrayBuffer, which React Native does not support.
export const readNativeBlob = (uri) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.onload = () => resolve(xhr.response);
  xhr.onerror = () => reject(new Error('The selected media file could not be read. Please select it again.'));
  xhr.responseType = 'blob';
  xhr.open('GET', uri, true);
  xhr.send(null);
});
