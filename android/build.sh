set -eu
build=android/build
tools=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
platform=${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}
mkdir -p "$build/classes"
bash android/web.sh
if [ -n "${ECJ:-}" ]; then
 java -jar "$ECJ" -1.8 -proc:none -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$build/classes" android/MainActivity.java
else
 javac -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$build/classes" android/MainActivity.java
fi
"$tools/d8" --min-api 29 --lib "$platform" --output "$build" "$build"/classes/it/trackiq/local/*.class
"$tools/aapt" package -f -M android/AndroidManifest.xml -I "$platform" -S android/res -A "$build/web" -F "$build/raw.apk"
(cd "$build" && "$tools/aapt" add raw.apk classes.dex)
"$tools/zipalign" -f 4 "$build/raw.apk" "$build/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$build/TrackIQ-local.apk" "$build/aligned.apk"
"$tools/apksigner" verify --verbose "$build/TrackIQ-local.apk"
