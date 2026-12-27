/**
 * How sure the detector must be. To find a hand it needs to be sure. To go on
 * following one it already has, less is enough: blur makes it doubt, and with
 * 0.5 it lost the hand in up to 36 % of the pictures of a fast stroke. A hand
 * that leaves is still let go at once (`npm run films`, docs/EVALUATION.md).
 */
export const BARS = { minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.3, minTrackingConfidence: 0.3 }
