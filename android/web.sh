set -eu
node_modules/.bin/vite build --mode android --outDir android/build/web
cp -r node_modules/@mediapipe/tasks-vision/wasm android/build/web/
cp pose.task android/build/web/
