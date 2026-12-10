#!/usr/bin/env bash
set -euo pipefail

ORT_VERSION="${ORT_VERSION:-1.24.4}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_DIR="${1:-$ROOT_DIR/ios/Vendor/OnnxRuntimeLocal}"
XCFRAMEWORK_DIR="$TARGET_DIR/onnxruntime.xcframework"
NUPKG_URL="https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/${ORT_VERSION}/microsoft.ml.onnxruntime.${ORT_VERSION}.nupkg"

if [ -f "$XCFRAMEWORK_DIR/ios-arm64/onnxruntime.framework/Headers/onnxruntime_c_api.h" ]; then
  echo "ONNX Runtime iOS XCFramework already present at $XCFRAMEWORK_DIR"
  exit 0
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Downloading official Microsoft.ML.OnnxRuntime ${ORT_VERSION} from NuGet..."
curl -fL --retry 3 --retry-delay 2 -o "$TMP_DIR/ort.nupkg" "$NUPKG_URL"

mkdir -p "$TARGET_DIR"
rm -rf "$XCFRAMEWORK_DIR"
unzip -q "$TMP_DIR/ort.nupkg" "runtimes/ios/native/onnxruntime.xcframework.zip" -d "$TMP_DIR"
unzip -q "$TMP_DIR/runtimes/ios/native/onnxruntime.xcframework.zip" -d "$TARGET_DIR"

if [ ! -f "$XCFRAMEWORK_DIR/ios-arm64/onnxruntime.framework/Headers/onnxruntime_c_api.h" ]; then
  echo "ERROR: Expected header missing in $XCFRAMEWORK_DIR" >&2
  find "$XCFRAMEWORK_DIR" -maxdepth 4 >&2 || true
  exit 1
fi

echo "Prepared $XCFRAMEWORK_DIR (Microsoft.ML.OnnxRuntime ${ORT_VERSION})"
