/**
 * camera.js — getUserMedia setup and video element wiring
 */

export async function initCamera(videoEl) {
  const constraints = {
    video: {
      facingMode: 'user',
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, min: 15 },
    },
    audio: false,
  };

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    if (err.name === 'NotAllowedError') {
      throw new Error('Camera access denied. Please allow camera permission and reload.');
    }
    if (err.name === 'NotFoundError') {
      throw new Error('No camera found. Please connect a webcam and reload.');
    }
    throw new Error(`Camera error: ${err.message}`);
  }

  videoEl.srcObject = stream;

  await new Promise((resolve, reject) => {
    videoEl.onloadedmetadata = resolve;
    videoEl.onerror = () => reject(new Error('Video element error'));
    // Timeout in case onloadedmetadata never fires
    setTimeout(() => reject(new Error('Camera timed out')), 10000);
  });

  await videoEl.play();
  return videoEl;
}
