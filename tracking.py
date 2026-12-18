"""Associate detected bodies without faces or persistent identity profiles."""
import math

import cv2
import mediapipe as mp
import numpy as np
from scipy.optimize import linear_sum_assignment

JOINTS = (0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32)
vision = mp.tasks.vision


def detector():
    # IMAGE mode avoids carrying the previous person's landmark state across cuts.
    options = vision.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path='pose.task'),
        num_poses=4, min_pose_detection_confidence=.38, min_pose_presence_confidence=.45)
    return vision.PoseLandmarker.create_from_options(options)


class Body:
    def __init__(self, points, image, i):
        self.points = points
        self.i = i
        h, w = image.shape[:2]
        p = np.asarray(points)
        xy = p[:, :2] * [w, h]
        trunk = xy[[1, 2, 7, 8]]
        self.center = trunk.mean(axis=0)
        self.size = max(6, np.linalg.norm(trunk[:2].mean(axis=0)-trunk[2:].mean(axis=0)))
        self.conf = p[[1, 2, 7, 8, 9, 10, 11, 12], 2].mean()
        self.limbs = (xy[[5, 6, 9, 10, 11, 12]] - self.center) / self.size
        x, y = self.center.astype(int)
        r = max(2, int(.15*self.size))
        patch = image[max(0, y-r):y+r, max(0, x-r):x+r]
        self.color = np.median(patch, axis=(0, 1)) if patch.size else np.zeros(3)


def detect(model, frame, i, rect):
    x, y, w, h = rect
    roi = frame[y:y+h, x:x+w]
    scale = min(1, 896/max(w, h))
    if scale < 1:
        roi = cv2.resize(roi, None, fx=scale, fy=scale)
    result = model.detect(mp.Image(image_format=mp.ImageFormat.SRGB,
                                  data=cv2.cvtColor(roi, cv2.COLOR_BGR2RGB)))
    for landmarks, world in zip(result.pose_landmarks, result.pose_world_landmarks):
        points = []
        for j in JOINTS:
            p, q = landmarks[j], world[j]
            points.append([round((p.x*w+x)/frame.shape[1], 4), round((p.y*h+y)/frame.shape[0], 4),
                           round(p.visibility, 2), round(q.x, 4), round(q.y, 4), round(q.z, 4)])
        body = Body(points, frame, i)
        if body.conf >= .35 and np.isfinite(points).all():
            yield body


def focus(anchors, t, w, h):
    # The user can set more points where athletes cross or the camera pans.
    timeline = [a['t'] for a in anchors]
    x, y, size = [np.interp(t, timeline, [a[k] for a in anchors]) for k in ('x', 'y', 'size')]
    radius = int(size*h*.67)
    cx, cy = int(x*w), int(y*h)
    left, top = max(0, cx-radius), max(0, cy-radius)
    return (left, top, min(w, cx+radius)-left, min(h, cy+radius)-top)


def candidates(model, frame, i, t, anchors):
    h, w = frame.shape[:2]
    bodies = list(detect(model, frame, i, (0, 0, w, h)))
    # In a stadium a distant runner can be too small for a full-frame detection.
    if anchors:
        rect = focus(anchors, t, w, h)
    elif len(bodies) != 1 or abs(bodies[0].center[0]/w-.5) > .24:
        rect = (w//4, 0, w//2, h)
    else:
        return bodies
    if not anchors:
        rect = (w//3, 0, w//3, int(.7*h))
    for other in detect(model, frame, i, rect):
        duplicate = next((b for b in bodies if np.linalg.norm(b.center-other.center)
                          < .55*max(b.size, other.size)), None)
        if duplicate:
            if duplicate.conf >= other.conf:
                continue
            bodies.remove(duplicate)
        bodies.append(other)
    return bodies


def distance(track, body, dt):
    last = track[-1]
    gap = body.i-last.i
    velocity = np.zeros(2)
    if len(track) > 1:
        prev = track[max(0, len(track)-4)]
        velocity = (last.center-prev.center)/(last.i-prev.i)
    predicted = last.center + velocity*gap
    displacement = np.linalg.norm(predicted-body.center) / last.size
    scale = abs(math.log(body.size/last.size))
    appearance = np.linalg.norm(last.color-body.color)/145
    if displacement > .65+gap*dt*14 or scale > .57 or appearance > 1.25:
        return 100
    return displacement + scale + appearance*.75


def associate(tracks, bodies, dt):
    active = [tr for tr in tracks if bodies and (bodies[0].i-tr[-1].i)*dt <= .32]
    used = set()
    if active and bodies:
        costs = np.array([[distance(tr, b, dt) for b in bodies] for tr in active])
        for a, b in zip(*linear_sum_assignment(costs)):
            if costs[a, b] < 2.05:
                active[a].append(bodies[b])
                used.add(b)
    tracks.extend([b] for j, b in enumerate(bodies) if j not in used)


def activity(track, w):
    if len(track) < 2:
        return 0
    # Prefer sustained limb motion relative to the torso over audience size.
    limbs = np.array([b.limbs for b in track])
    stride = np.median(np.linalg.norm(limbs[1:]-limbs[:-1], axis=2))
    travel = np.ptp([b.center[0] for b in track])/w
    central = np.mean([abs(b.center[0]/w-.5) < .3 for b in track])
    return len(track)**.72*(min(stride, .55)+.23*travel+.08*central+.025)


def reconnect(chosen, tracks, dt):
    """Bridge short occlusions only if position, shirt and body scale agree."""
    linked = {id(tr): tr for _, tr in chosen}
    while linked:
        additions = []
        for track in tracks:
            if len(track) < 2 or id(track) in linked:
                continue
            for other in linked.values():
                early, late = sorted((track, other), key=lambda tr: tr[0].i)
                a, b = early[-1], late[0]
                gap = (b.i-a.i)*dt
                if not 0 < gap <= .5:
                    continue
                scale = abs(math.log(a.size/b.size))
                shift = np.linalg.norm(a.center-b.center)/max(a.size,b.size)
                color = np.linalg.norm(a.color-b.color)/150
                if scale < .8 and shift < 1+gap*6 and color < .88:
                    additions.append((shift+color+scale,track))
        if not additions:
            break
        track = min(additions,key=lambda pair:pair[0])[1]
        if any(a.i <= track[-1].i and b.i >= track[0].i
               for a,b in [(tr[0],tr[-1]) for tr in linked.values()]):
            tracks = [tr for tr in tracks if tr is not track]
        else:
            linked[id(track)] = track
    return linked.values()


def select(tracks, anchors, count, dt, w, h):
    poses = [[] for _ in range(count)]
    chosen = []
    if anchors:
        for a in anchors:
            target = np.array([a['x']*w, a['y']*h])
            possible = []
            for track in tracks:
                for b in track:
                    delta = abs(b.i*dt-a['t'])
                    if delta > max(.13, dt*1.5):
                        continue
                    d = np.linalg.norm(target-b.center)/(h*a['size'])
                    if d < .31:
                        possible.append((d+delta+.05*abs(math.log(b.size*3/(a['size']*h))), track))
            if possible:
                chosen.append((a['t'], min(possible,key=lambda pair:pair[0])[1]))
    elif tracks:
        chosen.append((0,max(tracks,key=lambda tr:activity(tr,w))))
    for track in reconnect(chosen, tracks, dt):
        for b in track:
            if not poses[b.i] or min(chosen,key=lambda pair:abs(pair[0]-b.i*dt))[1] is track:
                poses[b.i] = b.points
    return poses


def refine(path, step, count, dt, sparse, anchors):
    """Measure just the selected athlete at full sampling cadence, with a moving crop."""
    support = [(i, p) for i, p in enumerate(sparse) if p]
    if not support and not anchors:
        return sparse
    cap = cv2.VideoCapture(path)
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    centers = []
    for i, p in support:
        torso = np.array([p[j][:2] for j in (1, 2, 7, 8)]) * [w, h]
        height = np.linalg.norm(torso[:2].mean(axis=0)-torso[2:].mean(axis=0))
        centers.append((i*dt, *torso.mean(axis=0), max(40, height*3.65)))
    for a in anchors:
        centers.append((a['t'], a['x']*w, a['y']*h, a['size']*h))
    timeline, xs, ys, sizes = np.array(sorted(centers)).T
    poses = list(sparse)
    try:
        with mp.solutions.pose.Pose(model_complexity=1, smooth_landmarks=False,
                                    min_detection_confidence=.4, min_tracking_confidence=.45) as pose:
            for n in range(count*step):
                if not cap.grab():
                    break
                if n % step:
                    continue
                i = n//step
                t = i*dt
                if np.min(abs(timeline-t)) > .24:
                    continue
                x, y, size = [np.interp(t, timeline, v) for v in (xs, ys, sizes)]
                r = int(.68*size)
                left, top = max(0, int(x)-r), max(0, int(y)-r)
                ok, frame = cap.retrieve()
                if not ok:
                    continue
                roi = frame[top:int(y)+r, left:int(x)+r]
                if not roi.size:
                    continue
                rh, rw = roi.shape[:2]
                scale = min(1, 640/max(rh, rw))
                if scale < 1:
                    roi = cv2.resize(roi, None, fx=scale, fy=scale)
                result = pose.process(cv2.cvtColor(roi, cv2.COLOR_BGR2RGB))
                if not result.pose_landmarks or not result.pose_world_landmarks:
                    continue
                points = []
                for j in JOINTS:
                    p = result.pose_landmarks.landmark[j]
                    q = result.pose_world_landmarks.landmark[j]
                    points.append([round((p.x*rw+left)/w, 4), round((p.y*rh+top)/h, 4),
                                   round(p.visibility, 2), round(q.x, 4), round(q.y, 4), round(q.z, 4)])
                body = Body(points, frame, i)
                if (body.conf >= .35 and np.linalg.norm(body.center-[x,y]) < size*.24
                        and .09*size < body.size < .55*size):
                    poses[i] = points
                else:
                    pose.reset()
    finally:
        cap.release()
    return poses
