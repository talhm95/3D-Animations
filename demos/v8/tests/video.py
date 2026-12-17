"""Check the encoded one-second V8 smoke test and extract a review sheet."""
import json
from pathlib import Path
import subprocess

video = Path("demos/v8/output/studio.mp4")
stream = json.loads(subprocess.check_output([
    "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams",
    "-of", "json", video
]))["streams"][0]
for key, expected in dict(codec_name="h264", width=1920, height=1080,
                          r_frame_rate="60/1", nb_frames="60").items():
    assert stream[key] == expected, (key, stream[key])
hashes = subprocess.check_output([
    "ffmpeg", "-v", "error", "-i", video, "-vf", "crop=800:600,scale=200:150",
    "-f", "framemd5", "-"
]).decode().splitlines()
frames = {line.split(",")[-1] for line in hashes if not line.startswith("#")}
assert len(frames) > 30, "Engine region appears frozen"
print(len(frames), "distinct decoded engine frames")
subprocess.run([
    "ffmpeg", "-y", "-v", "error", "-i", video,
    "-vf", "select='eq(n,0)+eq(n,29)+eq(n,59)',scale=800:-1,tile=1x3",
    "-frames:v", "1", video.with_suffix(".png")
], check=True)
