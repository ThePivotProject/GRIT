export function oneRepBarSpeed({
  plateDiameterPixels,
  plateDiameterCm = 45,
  bottomY,
  topY,
  bottomTime,
  topTime,
  timeMultiplier = 0.125,
}) {
  const values = [plateDiameterPixels, plateDiameterCm, bottomY, topY, bottomTime, topTime, timeMultiplier];
  if (!values.every(Number.isFinite)) throw new Error('Mark the plate and both rep positions in the video first.');
  if (plateDiameterPixels < 8 || plateDiameterCm <= 0) throw new Error('Draw around the full plate face so its size can be calibrated.');
  if (topY >= bottomY) throw new Error('Mark the bottom position first, then mark the higher lockout position.');
  if (topTime <= bottomTime) throw new Error('The lockout frame must come after the bottom frame.');
  if (timeMultiplier <= 0) throw new Error('Choose a valid recording rate.');

  const travelCm = (bottomY - topY) * plateDiameterCm / plateDiameterPixels;
  const elapsedSeconds = (topTime - bottomTime) * timeMultiplier;
  if (travelCm <= 0 || elapsedSeconds <= 0) throw new Error('The marked one-rep segment is too short to measure.');
  return {
    travelCm,
    elapsedSeconds,
    averageSpeedMps: (travelCm / 100) / elapsedSeconds,
  };
}
