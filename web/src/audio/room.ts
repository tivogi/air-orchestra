/** A hall made with numbers: a few walls near, and a tail that loses its treble first. */
export function hall(context: BaseAudioContext, seconds = 2.3): AudioBuffer {
  const rate = context.sampleRate
  const buffer = context.createBuffer(2, Math.round(seconds * rate), rate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let dark = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      if (t < 0.02) continue
      const close = 0.75 * 10 ** ((-3 * t) / seconds) // more of the sound is lost in the air as time passes
      dark += (Math.random() * 2 - 1 - dark) * close
      data[i] = dark * 10 ** ((-3 * t) / seconds) * Math.min(1, (t - 0.02) / 0.03)
    }
    for (const [at, size] of [[0.021, 0.5], [0.034, 0.36], [0.047, 0.3], [0.063, 0.2]] as const) data[Math.round((at + channel * 0.0037) * rate)]! += size
  }
  return buffer
}

/** Some ninety people clapping, each with a pair of hands and a pace of their own. */
export function applause(context: BaseAudioContext, seconds = 6): AudioBuffer {
  const rate = context.sampleRate
  const buffer = context.createBuffer(2, Math.round(seconds * rate), rate)
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)]
  for (let person = 0; person < 90; person++) {
    const pace = 0.19 + Math.random() * 0.13
    const seat = Math.random()
    const near = 0.25 + Math.random() ** 3
    const tone = 700 + Math.random() * 1500
    const begins = Math.random() ** 2 * 1.1
    const ends = seconds - 0.4 - Math.random() * 2.6
    for (let t = begins; t < ends; t += pace * (0.9 + Math.random() * 0.2)) {
      const start = Math.round(t * rate)
      const size = near * (0.6 + Math.random() * 0.4) * 0.14 * Math.min(1, (ends - t) / 1.2)
      let a = 0
      let b = 0
      const turn = 2 * Math.sin((Math.PI * tone) / rate)
      for (let i = 0; i < rate * 0.028 && start + i < left.length; i++) {
        const noise = (Math.random() * 2 - 1) * Math.exp(-i / (rate * 0.005))
        a += turn * b
        b += turn * (noise - a - 0.7 * b)
        left[start + i]! += b * size * (1 - seat)
        right[start + i]! += b * size * seat
      }
    }
  }
  return buffer
}
