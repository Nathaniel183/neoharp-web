# Neoharp Web

[Play in your browser · 打开网页版](https://nathaniel183.github.io/neoharp-web/)

A touch-first chord harp for phones and computers. This independent project takes inspiration from [Neoharp](https://neoharp.com/). It runs without external hardware or a sign-in.

## Play

Tap a round button to choose a chord. Glide across the long brass keys to play notes. The short keys change octaves. Hold several buttons in one column for extended chords. The settings panel includes scale mode, a metronome, arpeggios, a mixer and presets.

Tap the instrument name or **♫** to preview sounds. Choose **All** to replace the whole instrument, or assign sounds to **Chords**, **Bass** and **Tone** separately. Try acoustic guitar for chords, electric bass for bass and concert harp for the melody. The seven built-in instruments use recorded samples. Additional samples load on demand, so the first note can take a moment on a slow connection.

## Bring your own sound

Open **Sounds → Import sounds**. Select one audio file and set its original pitch, or select a set of files named by pitch such as `C3.wav`, `F#4.mp3` and `72.wav`. Middle C is C4 or MIDI 60. Each pitch needs a unique file. Supported audio formats depend on the browser.

You can also select a PCM SoundFont 2 bank and pick a program. The lightweight reader selects one sample per note using pitch and velocity ranges and supports simple loops. Layered effects, full modulation, stereo pairing and compressed SF3 banks are outside its scope.

The import limit is 128 MiB per selection. Files stay in the current browser's IndexedDB. Clearing site data removes custom sounds and presets.

## 中文说明

点圆键选择和弦，沿金色长键滑奏，短键切换八度。同列多个圆键一起按可触发扩展和弦。点顶部音色名称或 **♫**，可以试听并分别设置和弦、低音与触键音色。

选择「导入本地音源」后，可以导入单个音频并指定原始音高，也可以一次选择多个按音名或 MIDI 编号命名的采样。支持从 PCM SF2 文件中选择音色，复杂分层与调制效果可能与原音源不同。每次最多导入 128 MiB。文件仅保存在当前浏览器，清除网站数据会移除导入的音源和预设。

## Development

Serve the `docs` directory over HTTP with `python -m http.server 8000 --directory docs` and open localhost on port 8000. Run `node test.cjs` and `node audio.test.cjs` for the music and sample tests. GitHub Pages serves `main/docs` directly.

See [sample credits and licenses](docs/samples/CREDITS.txt) for attribution and source links.
