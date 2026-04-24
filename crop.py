import cv2
import numpy as np
import os

img = cv2.imread('assets/game_sheet.png', cv2.IMREAD_UNCHANGED)
if img is None:
    print("Could not read image")
    exit(1)

# Extract alpha channel to find contours
if img.shape[2] == 4:
    alpha = img[:,:,3]
else:
    # If no alpha, assume white background and convert to mask
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, alpha = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY_INV)

# Find contours
contours, _ = cv2.findContours(alpha, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

bboxes = []
for c in contours:
    x, y, w, h = cv2.boundingRect(c)
    # Filter out text and small artifacts (text is usually small, characters are > 60px tall)
    if w > 40 and h > 50 and w < 200 and h < 200:
        # Also ignore blades and effects (they are at the bottom > y=550)
        # Wait, the user uploaded cropped images, so maybe the whole image is just animations
        bboxes.append((x, y, w, h))

print(f"Found {len(bboxes)} character sprites")

# Sort by Y first (to get rows), then by X
bboxes.sort(key=lambda b: (b[1] // 50, b[0]))

# We expect 4 rows (IDLE, RUN, CHASE, ESCAPE)
# Let's group them by Y
rows = []
current_row = []
last_y = -1

for b in bboxes:
    if last_y == -1 or abs(b[1] - last_y) < 40:
        current_row.append(b)
    else:
        rows.append(current_row)
        current_row = [b]
    last_y = b[1]

if current_row:
    rows.append(current_row)

state_names = ["idle", "run", "chase", "escape"]

for i, row in enumerate(rows):
    if i >= len(state_names):
        break
    state = state_names[i]
    # Sort left to right
    row.sort(key=lambda b: b[0])
    
    # We only want the first 3 frames (the water avatar) based on the user's new request,
    # wait, the user's second image had 5 frames for the water avatar!
    # Let's just save the first 5 frames per row.
    for j, (x, y, w, h) in enumerate(row[:5]):
        # Add a little padding
        px = max(0, x - 5)
        py = max(0, y - 5)
        pw = min(img.shape[1] - px, w + 10)
        ph = min(img.shape[0] - py, h + 10)
        
        crop = img[py:py+ph, px:px+pw]
        cv2.imwrite(f'assets/{state}_{j}.png', crop)
        print(f"Saved assets/{state}_{j}.png")

print("Cropping complete!")
