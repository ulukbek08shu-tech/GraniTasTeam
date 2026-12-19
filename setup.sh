#!/bin/bash
# Установка зависимостей конвейера монтажа (идемпотентно)
set -e
cd "$(dirname "$0")"
pip install -q faster-whisper numpy soundfile pillow opencv-python-headless onnxruntime pyworld piper-tts librosa
# 3D (Blender как модуль Python, ~430 МБ) — нужен только для pipeline/block3d.py
python3 -c "import bpy" 2>/dev/null || pip install -q bpy
(cd remotion && npm install --silent)
mkdir -p input output work assets/sfx remotion/public/jobs remotion/public/fonts
[ -f assets/sfx/pop.wav ] || python3 pipeline/sfx.py
for f in Inter-Black Inter-ExtraBold Inter-SemiBold; do
  [ -f remotion/public/fonts/$f.otf ] || cp /usr/share/fonts/opentype/inter/$f.otf remotion/public/fonts/ 2>/dev/null || true
done
mkdir -p models/vision
[ -f models/vision/modnet.onnx ] || curl -sL -o models/vision/modnet.onnx https://huggingface.co/Xenova/modnet/resolve/main/onnx/model.onnx
[ -f models/vision/yunet.onnx ] || curl -sL -o models/vision/yunet.onnx https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx
[ -f models/vision/depth_anything_v2_s.onnx ] || curl -sL -o models/vision/depth_anything_v2_s.onnx https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx
HF_HUB_DISABLE_XET=1 python3 -c "from faster_whisper import WhisperModel; WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', download_root='models')" && echo "setup ok"
