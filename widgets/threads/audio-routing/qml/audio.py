# SPDX-License-Identifier: 0BSD
"""Read and control individual PulseAudio-compatible playback streams."""
import json
import subprocess
import sys


def pactl(*args):
    return subprocess.run(["pactl", *args], check=True, timeout=3,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout


def listing(kind):
    return json.loads(pactl("-f", "json", "list", kind))


def identity(item):
    # Indexes can be reused. Check the same PipeWire object before every edit.
    serial = item["properties"].get("object.serial", item.get("client", item.get("name", "")))
    return str(item["index"]) + ":" + str(serial)


def channels(stream):
    return [channel["value"] for channel in stream.get("volume", {}).values()]


def snapshot():
    sinks = listing("sinks")
    routes = {item["index"]: identity(item) for item in sinks}
    outputs = [dict(id=routes[sink["index"]], name=sink.get("description") or sink["name"])
               for sink in sinks]

    streams = []
    for stream in listing("sink-inputs"):
        props = stream["properties"]
        name = props.get("application.name") or props.get("media.name") or "Stream " + str(stream["index"])
        values = channels(stream)
        streams.append(dict(id=identity(stream), name=name, media=props.get("media.name", ""),
                            output=routes.get(stream["sink"], ""), muted=stream["mute"],
                            volume=round(100 * max(values, default=0) / 65536),
                            adjustable=bool(values) and stream.get("volume_writable", True)))
    return dict(streams=streams, outputs=outputs)


def current(kind, key):
    for item in listing(kind):
        if identity(item) == key:
            return item
    raise ValueError("That stream or output is no longer available.")


def change(action, source, value):
    stream = current("sink-inputs", source)
    index = str(stream["index"])
    if action == "route":
        destination = current("sinks", value)
        pactl("move-sink-input", index, str(destination["index"]))
    elif action == "mute" and value in ("0", "1"):
        pactl("set-sink-input-mute", index, value)
    elif action == "volume" and 0 <= int(value) <= 100:
        values = channels(stream)
        if not values or not stream.get("volume_writable", True):
            raise ValueError("Volume is managed by this application.")
        target = int(value) * 65536 / 100
        peak = max(values)
        levels = [str(round(target * channel / peak if peak else target)) for channel in values]
        pactl("set-sink-input-volume", index, *levels)
    else:
        raise ValueError("Invalid audio control.")


if __name__ == "__main__":
    try:
        if len(sys.argv) > 1:
            change(*sys.argv[1:])
        result = snapshot()
    except FileNotFoundError:
        result = dict(error="Install pactl to connect to desktop audio.")
    except (subprocess.SubprocessError, OSError):
        result = dict(error="Could not reach the audio stream. Check PipeWire Pulse or PulseAudio.")
    except (KeyError, TypeError, json.JSONDecodeError):
        result = dict(error="This widget needs pactl with JSON output.")
    except ValueError as error:
        result = dict(error=str(error))
    print(json.dumps(result, ensure_ascii=True))
