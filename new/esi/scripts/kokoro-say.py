# Local, free Kokoro TTS for the landing conversation (used by generate-doud-voice-placeholders.ps1 -Engine kokoro).
# Needs: python -m pip install --user kokoro-onnx soundfile lameenc
# Model files (no key): https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
#   kokoro-v1.0.int8.onnx and voices-v1.0.bin in the folder passed as --model-dir.
import argparse
import sys

import numpy as np
from kokoro_onnx import Kokoro


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", required=True)
    parser.add_argument("--voice", required=True)
    parser.add_argument("--speed", type=float, default=1.0)
    parser.add_argument("--text", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    kokoro = Kokoro(f"{args.model_dir}/kokoro-v1.0.int8.onnx", f"{args.model_dir}/voices-v1.0.bin")
    samples, rate = kokoro.create(args.text, voice=args.voice, speed=args.speed, lang="en-us")

    if args.out.endswith(".mp3"):
        import lameenc

        pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes()
        encoder = lameenc.Encoder()
        encoder.set_bit_rate(64)
        encoder.set_in_sample_rate(rate)
        encoder.set_channels(1)
        encoder.set_quality(2)
        with open(args.out, "wb") as f:
            f.write(encoder.encode(pcm) + encoder.flush())
    else:
        import soundfile

        soundfile.write(args.out, samples, rate)
    return 0


if __name__ == "__main__":
    sys.exit(main())
