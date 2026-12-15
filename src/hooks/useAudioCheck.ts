import { useState } from 'react';

export function useAudioCheck() {
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [audioCheckResult, setAudioCheckResult] = useState<string>();

  async function testAudio(): Promise<void> {
    if (isTestingAudio) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setAudioCheckResult('Le test audio est indisponible sur ce navigateur.');
      return;
    }

    setIsTestingAudio(true);
    setAudioCheckResult(undefined);
    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    try {
      context = new AudioContext();
      await context.resume();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.frequency.value = 440;
      const now = context.currentTime;
      volume.gain.setValueAtTime(0, now);
      volume.gain.linearRampToValueAtTime(0.06, now + 0.06);
      volume.gain.linearRampToValueAtTime(0, now + 0.65);
      tone.connect(volume).connect(context.destination);
      await new Promise<void>((resolve) => {
        tone.onended = () => resolve();
        tone.start(now);
        tone.stop(now + 0.65);
      });
      setAudioCheckResult('Micro accessible. Si vous avez entendu le son, votre sortie audio fonctionne.');
    } catch {
      setAudioCheckResult('Test audio impossible. Vérifiez le casque, le micro et les permissions du navigateur.');
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== 'closed') void context.close().catch(() => {});
      setIsTestingAudio(false);
    }
  }

  return { isTestingAudio, audioCheckResult, testAudio };
}
