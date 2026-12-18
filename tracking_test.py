"""Regression for a moving runner and a similarly dressed, stationary bystander."""
import subprocess
import tempfile
from pathlib import Path

from measure import measure


def verify():
    with tempfile.TemporaryDirectory() as folder:
        clip = str(Path(folder) / 'pair.mp4')
        subprocess.run([
            'ffmpeg', '-v', 'error', '-ss', '4.2', '-t', '1.8', '-i', 'public/clips/sprint.mp4',
            '-loop', '1', '-t', '1.8', '-framerate', '25', '-i', 'public/clips/sprint.jpg',
            '-filter_complex', '[0:v]scale=640:360,setsar=1[a];[1:v]scale=640:360,setsar=1[b];'
            '[a][b]hstack=inputs=2:shortest=1', '-an', '-threads', '2', '-pix_fmt', 'yuv420p', clip
        ], check=True)
        for x in (None, .25, .75):
            anchors = [] if x is None else [dict(x=x, y=.41, t=.72, size=.8)]
            result = measure(clip, audio=False, anchors=anchors)
            hips = [p[7][0] for p in result['poses'] if p]
            assert result['tracking']['coverage'] >= (50 if x is None else 85)
            assert all((hip > .5) == (x == .75) for hip in hips)
    print('Tracciamento automatico e selezione delle due persone OK')


if __name__ == '__main__':
    verify()
