"""Frame-aligned pose and sound measurements for TrackIQ."""
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault('MPLCONFIGDIR', tempfile.gettempdir() + '/tiq-mpl')
os.environ.setdefault('XDG_CACHE_HOME', tempfile.gettempdir() + '/tiq-cache')
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import cv2
from tracking import associate, candidates, detector, select, refine
import numpy as np
from scipy.signal import find_peaks

cv2.setNumThreads(1)



def sound(path):
    raw = subprocess.run([
        'ffmpeg', '-loglevel', 'error', '-i', path, '-vn', '-t', '30',
        '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'
    ], capture_output=True, timeout=30).stdout
    audio = np.frombuffer(raw, np.float32)
    if len(audio) < 320 or np.max(np.abs(audio)) < .0001:
        return [], []
    # RMS every 10 ms. Detect transients relative to a local floor.
    rms = np.sqrt(np.mean(audio[:len(audio)//160*160].reshape(-1, 160)**2, axis=1))
    window = min(len(rms), 21)
    baseline = np.convolve(rms, np.ones(window) / window, mode='same')
    peaks = find_peaks(rms - baseline, distance=16, prominence=max(
        np.percentile(rms, 90)*.45, np.max(rms)*.09))[0]
    wave = np.clip(rms/max(.0001, np.percentile(rms, 99.5)), 0, 1)**.7
    return np.round(wave, 3).tolist(), (peaks/100).tolist()


def measure(path, dense=False, anchors=(), audio=True):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if not (0 < fps <= 121 and 1 <= frames <= 3610):
        cap.release()
        raise ValueError('Invalid stream')
    step = 1 if dense else max(1, round(fps/24), int(np.ceil(frames/360)))
    tracks = []
    dt = step/fps
    count = 0
    stride = max(1, round(.135/dt))
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    with ThreadPoolExecutor(1) as pool, detector() as model:
        job = pool.submit(sound, path) if audio else None
        try:
            for i in range(frames):
                if not cap.grab():
                    break
                if i % step:
                    continue
                if count % stride and not any(abs(count*dt-a['t']) < dt*.51 for a in anchors):
                    count += 1
                    continue
                ok, im = cap.retrieve()
                if ok:
                    h, w = im.shape[:2]
                    bodies = candidates(model, im, count, i/fps, anchors)
                    associate(tracks, bodies, dt)
                count += 1
        finally:
            cap.release()
        wave, peaks = job.result() if job else ([], [])
    poses = select(tracks, anchors, count, dt, w, h)
    poses = refine(path, step, count, dt, poses, anchors)
    tracking = dict(manual=bool(anchors), coverage=round(100*sum(map(bool, poses))/max(1,count)),
                    people=sum(len(t)*dt*stride >= .3 for t in tracks))
    return dict(fps=fps, duration=frames/fps, aspect=w/h, step=step,
                poses=poses, tracking=tracking, wave=wave, peaks=peaks)


if __name__ == '__main__':
    if sys.argv[1] == '--worker':
        for line in sys.stdin:
            try:
                payload = json.dumps(measure(**json.loads(line)), separators=(',', ':'), allow_nan=False)
            except Exception:
                payload = '{"error":true}'
            print(payload, flush=True)
    else:
        print(json.dumps(measure(sys.argv[1], len(sys.argv)>2), separators=(',', ':')))
