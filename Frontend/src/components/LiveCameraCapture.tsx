import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';

interface Props {
  hasPhoto: boolean;
  onCapture: (file: File) => void;
  onReset: () => void;
}

export function LiveCameraCapture({ hasPhoto, onCapture, onReset }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState('');

  function stop() {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }

  useEffect(() => () => { generation.current++; stop(); }, []);

  async function start() {
    const request = ++generation.current;
    stop();
    onReset();
    setError(''); setReady(false); setOpen(true); setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires HTTPS or localhost and a supported browser.');
      }
      const next = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (request !== generation.current) { next.getTracks().forEach(track => track.stop()); return; }
      stream.current = next;
      if (video.current) {
        video.current.srcObject = next;
        await video.current.play();
      }
    } catch (cause) {
      if (request !== generation.current) return;
      stop(); setOpen(false);
      const name = cause instanceof Error ? cause.name : '';
      setError(name === 'NotAllowedError' ? 'Camera permission is required. Allow camera access in your browser and try again.'
        : name === 'NotFoundError' ? 'No camera was found. Use a device with a camera to report this incident.'
        : cause instanceof Error && name === 'Error' ? cause.message
        : 'Could not open the camera. Check camera permissions and close other apps using it, then try again.');
    } finally {
      if (request === generation.current) setStarting(false);
    }
  }

  async function capture() {
    const current = video.current;
    if (!current || !ready || capturing || !stream.current?.active) return;
    const request = generation.current;
    setCapturing(true); setError('');
    try {
      if (!current.videoWidth || !current.videoHeight) throw new Error('Wait for the live camera preview before taking a photo.');
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1600 / Math.max(current.videoWidth, current.videoHeight));
      canvas.width = Math.round(current.videoWidth * scale);
      canvas.height = Math.round(current.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not capture the photo. Try again in a supported browser.');
      context.drawImage(current, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (request !== generation.current) return;
      if (!blob) throw new Error('Could not capture the photo. Please try again.');
      onCapture(new File([blob], `live-animal-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      stop(); setOpen(false); setReady(false);
    } catch (cause) {
      if (request === generation.current) setError(cause instanceof Error ? cause.message : 'Could not capture the photo. Please try again.');
    } finally {
      if (request === generation.current) setCapturing(false);
    }
  }

  const button = 'inline-flex items-center gap-2 rounded-md bg-[#F5AD28] px-3 py-2 text-sm font-semibold text-[#161716] disabled:opacity-50';
  return <div className="space-y-3 pt-3 border-t border-white/10">
    <p className="text-[12.5px] font-medium text-white/85">Live animal photo *</p>
    <p className="text-xs text-white/60">Enable your camera and take a clear photo of the animal at the incident location.</p>
    <video ref={video} autoPlay muted playsInline aria-label="Live camera preview" className={open ? 'w-full rounded-md bg-black max-h-80' : 'hidden'} onLoadedMetadata={() => setReady(Boolean(video.current?.videoWidth && video.current?.videoHeight))} />
    {hasPhoto && <p role="status" className="text-sm text-green-400">Live photo captured. You can continue or retake it.</p>}
    {error && <p role="alert" className="text-sm text-[#E86B5A]">{error}</p>}
    <div className="flex gap-3">
      {!open && <button type="button" className={button} onClick={() => void start()}><Camera size={16} />{hasPhoto ? 'Retake photo' : 'Enable camera'}</button>}
      {open && <>
        <button type="button" className={button} disabled={starting || !ready || capturing} onClick={() => void capture()}>{starting ? 'Opening camera…' : capturing ? 'Capturing…' : 'Take live photo'}</button>
        <button type="button" className="text-sm text-white/70" onClick={() => { generation.current++; stop(); setOpen(false); setStarting(false); setCapturing(false); setReady(false); }}>Cancel camera</button>
      </>}
    </div>
  </div>;
}
