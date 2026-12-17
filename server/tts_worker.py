import asyncio
import inspect
import json
import sys
import edge_tts


async def synthesize(text: str, voice: str, rate: str, out_mp3: str, out_json: str):
    kwargs = {"text": text, "voice": voice, "rate": rate}
    sig = inspect.signature(edge_tts.Communicate.__init__)
    if "boundary" in sig.parameters:
        kwargs["boundary"] = "WordBoundary"

    communicate = edge_tts.Communicate(**kwargs)
    words = []
    sentences = []

    with open(out_mp3, "wb") as audio_file:
        async for chunk in communicate.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                audio_file.write(chunk["data"])
            elif ctype == "WordBoundary":
                start = chunk["offset"] / 10_000_000.0
                dur = chunk["duration"] / 10_000_000.0
                words.append({
                    "word": chunk["text"],
                    "start": round(start, 4),
                    "end": round(start + dur, 4),
                })
            elif ctype == "SentenceBoundary":
                start = chunk["offset"] / 10_000_000.0
                dur = chunk["duration"] / 10_000_000.0
                sentences.append({
                    "text": chunk["text"],
                    "start": round(start, 4),
                    "end": round(start + dur, 4),
                })

    # Fallback: if the voice only emitted SentenceBoundary, distribute words evenly inside each sentence
    if not words and sentences:
        for s in sentences:
            tokens = [t for t in s["text"].split() if t.strip()]
            if not tokens:
                continue
            total_chars = sum(max(1, len(t)) for t in tokens)
            cursor = s["start"]
            span = max(0.1, s["end"] - s["start"])
            for tok in tokens:
                w_dur = span * (max(1, len(tok)) / total_chars)
                words.append({
                    "word": tok,
                    "start": round(cursor, 4),
                    "end": round(cursor + w_dur, 4),
                })
                cursor += w_dur

    duration = words[-1]["end"] + 0.18 if words else (sentences[-1]["end"] + 0.2 if sentences else 2.5)
    result = {
        "voice": voice,
        "rate": rate,
        "duration": round(duration, 4),
        "words": words,
    }
    with open(out_json, "w", encoding="utf-8") as jf:
        json.dump(result, jf, ensure_ascii=False, indent=2)
    print(json.dumps(result, ensure_ascii=False))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    payload = json.loads(sys.stdin.read())
    asyncio.run(
        synthesize(
            text=payload["text"],
            voice=payload.get("voice", "en-US-ChristopherNeural"),
            rate=payload.get("rate", "+8%"),
            out_mp3=payload["out_mp3"],
            out_json=payload["out_json"],
        )
    )


if __name__ == "__main__":
    main()
