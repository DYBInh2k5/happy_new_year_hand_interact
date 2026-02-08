import cv2
import numpy as np
import time
from mediapipe import solutions

cap = cv2.VideoCapture(0)
mp_hands = solutions.hands
mp_draw = solutions.drawing_utils
hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.6, min_tracking_confidence=0.6)

fireworks_on = False
last_spawn = 0.0
particles = []


def is_finger_extended(lm, tip, pip):
    return lm[tip].y < lm[pip].y


def is_hand_open(lm):
    thumb = abs(lm[4].x - lm[2].x) > 0.04
    index = is_finger_extended(lm, 8, 6)
    middle = is_finger_extended(lm, 12, 10)
    ring = is_finger_extended(lm, 16, 14)
    pinky = is_finger_extended(lm, 20, 18)
    return sum([thumb, index, middle, ring, pinky]) >= 4


def is_fist(lm):
    thumb = abs(lm[4].x - lm[2].x) < 0.03
    index = not is_finger_extended(lm, 8, 6)
    middle = not is_finger_extended(lm, 12, 10)
    ring = not is_finger_extended(lm, 16, 14)
    pinky = not is_finger_extended(lm, 20, 18)
    return sum([thumb, index, middle, ring, pinky]) >= 4


def spawn_firework(w, h):
    x = np.random.randint(0, w)
    y = np.random.randint(0, h // 2)
    for _ in range(40):
        angle = np.random.rand() * 2 * np.pi
        speed = 1 + np.random.rand() * 3
        particles.append([x, y, np.cos(angle) * speed, np.sin(angle) * speed, 80, np.random.randint(0, 255)])


while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    res = hands.process(rgb)

    if res.multi_hand_landmarks:
        lm = res.multi_hand_landmarks[0].landmark
        mp_draw.draw_landmarks(frame, res.multi_hand_landmarks[0], mp_hands.HAND_CONNECTIONS)

        if is_hand_open(lm):
            fireworks_on = True
        elif is_fist(lm):
            fireworks_on = False

    h, w = frame.shape[:2]
    if fireworks_on and time.time() - last_spawn > 0.2:
        spawn_firework(w, h)
        last_spawn = time.time()

    new_particles = []
    for p in particles:
        p[0] += p[2]
        p[1] += p[3] + 0.3
        p[4] -= 1
        if p[4] > 0:
            new_particles.append(p)
            cv2.circle(frame, (int(p[0]), int(p[1])), 2, (0, p[5], 255), -1)
    particles = new_particles

    cv2.putText(frame, f"Fireworks: {'ON' if fireworks_on else 'OFF'}", (20, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 200, 0), 2)

    cv2.imshow("Happy New Year", frame)
    if cv2.waitKey(1) & 0xFF == 27:
        break

cap.release()
cv2.destroyAllWindows()
