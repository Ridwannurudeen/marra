import hashlib
import json
from pathlib import Path
import sys


def check(paths):
    checked = 0
    for path in paths:
        fixture = json.loads(path.read_text(encoding="utf-8"))
        for vector in fixture["vectors"]:
            for case in vector["cases"]:
                if "derived" not in case:
                    continue
                label = f"{path.name}:{vector['id']}/{case['name']}"
                try:
                    if case["derived"] != "sha256(hex)":
                        raise ValueError("unsupported derivation")
                    expected = case["expected"]
                    hex_bytes = case["input"].get("hex", expected.get("hex"))
                    data = bytes.fromhex(hex_bytes)
                    digest = hashlib.sha256(data).hexdigest().upper()
                    if digest != expected["hash"]:
                        raise ValueError(f"SHA-256 mismatch: computed {digest}")
                    if len(data) != expected["byteLength"]:
                        raise ValueError("byte length mismatch")
                except (KeyError, TypeError, ValueError) as error:
                    raise ValueError(f"{label}: {error}") from error
                print(f"{label}: OK")
                checked += 1
    print(f"Checked {checked} derived hashes.")


if __name__ == "__main__":
    paths = (
        [Path(value) for value in sys.argv[1:]]
        if len(sys.argv) > 1
        else sorted((Path(__file__).resolve().parent.parent / "vectors").glob("*.json"))
    )
    try:
        check(paths)
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
