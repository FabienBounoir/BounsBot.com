// Micro de la page démo : 16 kHz, un octet par échantillon (loi µ), un paquet toutes les 40 ms
const RATE = 16000, SIZE = 640

class DemoVoice extends AudioWorkletProcessor {
    packet = new Uint8Array(SIZE)
    filled = 0
    energy = 0
    sum = 0
    count = 0
    phase = 0

    process([[channel]]) {
        if (!channel) return true
        for (const sample of channel) {
            // moyenne des échantillons du navigateur (44,1 ou 48 kHz) qui tombent dans un échantillon à 16 kHz
            this.sum += sample
            this.count++
            this.phase += RATE
            if (this.phase < sampleRate) continue
            this.phase -= sampleRate
            const value = Math.max(-1, Math.min(1, this.sum / this.count))
            this.sum = this.count = 0

            this.energy += value * value
            this.packet[this.filled++] = Math.round((Math.sign(value) * Math.log1p(255 * Math.abs(value)) / Math.log(256) + 1) * 127.5)
            if (this.filled < SIZE) continue
            this.port.postMessage({ packet: this.packet, level: Math.sqrt(this.energy / SIZE) })
            this.packet = new Uint8Array(SIZE)
            this.filled = this.energy = 0
        }
        return true
    }
}

registerProcessor("demo-voice", DemoVoice)
