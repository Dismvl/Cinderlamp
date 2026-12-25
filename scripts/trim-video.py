#!/usr/bin/env python3
"""Drop leading light frames (Playwright about:blank) and print the first-frame luma."""
import subprocess
import sys

path, dest, threshold_s = sys.argv[1:]
threshold = float(threshold_s)
probe = subprocess.run(
    ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate", "-of", "csv=p=0", path],
    check=True, capture_output=True, text=True,
)
num, den = probe.stdout.strip().split("/")
fps = float(num) / float(den or 1)
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", path, "-vf", "scale=16:16,format=gray", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    check=True, capture_output=True,
).stdout
frame = 16 * 16
start = 0.0
for index in range(0, len(raw) - frame + 1, frame):
    mean = sum(raw[index:index + frame]) / frame
    if mean < threshold:
        start = (index // frame) / fps
        break
subprocess.run(
    ["ffmpeg", "-y", "-ss", f"{start:.3f}", "-i", path, "-an", "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-deadline", "realtime", dest],
    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
first = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", dest, "-frames:v", "1", "-vf", "scale=16:16,format=gray", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    check=True, capture_output=True,
).stdout
print(f"{sum(first) / len(first):.2f}")
