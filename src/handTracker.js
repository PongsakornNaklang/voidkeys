/**
 * handTracker.js — MediaPipe Hands integration
 *
 * Uses the global `Hands` and `Camera` from CDN scripts loaded in index.html.
 * Calls onResults({ multiHandLandmarks, multiHandedness }) each processed frame.
 */

export function initHandTracker(onResults) {
  // `Hands` is the global from @mediapipe/hands CDN
  const hands = new Hands({ // eslint-disable-line no-undef
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`,
  });

  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.5,
    selfieMode: false, // We mirror via CSS; MediaPipe gets un-mirrored feed
  });

  hands.onResults(onResults);

  return hands;
}

/**
 * Creates a MediaPipe Camera that pumps video frames into the Hands model.
 * Returns the camera instance (call .start() to begin).
 *
 * @param {HTMLVideoElement} videoEl
 * @param {object} hands — return value of initHandTracker
 */
export function createMpCamera(videoEl, hands) {
  // `Camera` is the global from @mediapipe/camera_utils CDN
  return new Camera(videoEl, { // eslint-disable-line no-undef
    onFrame: async () => {
      if (videoEl.readyState >= 2) {
        await hands.send({ image: videoEl });
      }
    },
    width: 1280,
    height: 720,
  });
}

/**
 * Standard MediaPipe hand connections for skeleton drawing.
 * Each entry is [landmarkIndexA, landmarkIndexB].
 */
export const HAND_CONNECTIONS = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [5, 6], [6, 7], [7, 8],
  // Middle
  [9, 10], [10, 11], [11, 12],
  // Ring
  [13, 14], [14, 15], [15, 16],
  // Pinky
  [17, 18], [18, 19], [19, 20],
  // Palm
  [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
];

/** Fingertip landmark indices: Thumb, Index, Middle, Ring, Pinky */
export const FINGERTIP_INDICES = [4, 8, 12, 16, 20];
