(() => {
  "use strict";
  const API = "https://api.beatsaver.com";
  const MAX_ZIP = 48 * 1024 * 1024;
  const MAX_UNPACKED = 180 * 1024 * 1024;
  // BSMG beatmap format: https://bsmg.wiki/mapping/map-format/beatmap.html
  const DIRECTIONS = ["up", "down", "left", "right", "up-left", "up-right", "down-left", "down-right"];

  async function request(url, options = {}) {
    const response = await fetch(url, { signal: options.signal, mode: "cors" });
    if (!response.ok) throw new Error(response.status === 404 ? "That map is no longer available." : `BeatSaver returned ${response.status}. Try again in a moment.`);
    return response;
  }
  async function browse(query = "", signal) {
    const url = query.trim()
      ? `${API}/search/text/0?q=${encodeURIComponent(query.trim())}&order=Rating&pageSize=8`
      : `${API}/maps/latest?sort=CURATED&pageSize=8`;
    const data = await (await request(url, { signal })).json();
    return Array.isArray(data.docs) ? data.docs.filter(map => map.versions?.length && map.metadata && !map.nsfw) : [];
  }

  async function inflate(data, method) {
    if (method === 0) return data;
    if (method !== 8 || typeof DecompressionStream !== "function") throw new Error("This browser cannot unpack this map format.");
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).arrayBuffer();
    } catch { throw new Error("The downloaded map archive could not be unpacked."); }
  }
  async function unzip(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(buffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("BeatSaver sent an invalid map archive.");
    const count = view.getUint16(eocd + 10, true), centralOffset = view.getUint32(eocd + 16, true);
    if (count > 3000) throw new Error("This map archive contains too many files.");
    const entries = new Map(), decoder = new TextDecoder();
    let offset = centralOffset, expanded = 0;
    for (let i = 0; i < count; i++) {
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("BeatSaver sent an invalid map directory.");
      const method = view.getUint16(offset + 10, true), compressed = view.getUint32(offset + 20, true), size = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true), extraLength = view.getUint16(offset + 30, true), commentLength = view.getUint16(offset + 32, true), local = view.getUint32(offset + 42, true);
      const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)).replaceAll("\\", "/");
      offset += 46 + nameLength + extraLength + commentLength;
      if (!name || name.startsWith("/") || name.split("/").includes("..") || name.endsWith("/")) continue;
      expanded += size;
      if (expanded > MAX_UNPACKED || size > 90 * 1024 * 1024) throw new Error("This map archive is larger than the game can safely load.");
      if (view.getUint32(local, true) !== 0x04034b50) throw new Error("BeatSaver sent an invalid map file.");
      const localName = view.getUint16(local + 26, true), localExtra = view.getUint16(local + 28, true), start = local + 30 + localName + localExtra;
      if (start + compressed > bytes.length) throw new Error("This map archive is incomplete.");
      const content = await inflate(bytes.slice(start, start + compressed), method);
      if (content.byteLength !== size) throw new Error("A file in this map archive did not pass its size check.");
      entries.set(name.toLowerCase(), content);
    }
    return entries;
  }
  function get(entries, path) {
    const key = String(path || "").replaceAll("\\", "/").split("/").pop().toLowerCase();
    const value = entries.get(key);
    if (!value) throw new Error(`The map is missing ${path || "a required file"}.`);
    return value;
  }
  function parseChart(info, level) {
    if (Number.parseInt(level.version || level._version || "2",10) >= 4) throw new Error("This map uses the v4 beatmap format. Choose another map with a v2 or v3 chart.");
    const bpm = Number(info._beatsPerMinute ?? info.audio?.bpm ?? 100);
    if (!Number.isFinite(bpm) || bpm <= 0) throw new Error("This map has an invalid song tempo.");
    const notes = level._notes || level.colorNotes || level.notes || [];
    const bpmEvents = (level._customData?._BPMChanges || level.customData?.BPMChanges || level.bpmEvents || []).map(event=>({beat:Number(event.b ?? event._time),bpm:Number(event.m ?? event._BPM)})).filter(event=>Number.isFinite(event.beat)&&Number.isFinite(event.bpm)&&event.bpm>0).sort((a,b)=>a.beat-b.beat);
    const direction = d => DIRECTIONS[Number(d)];
    function beatSeconds(beat){let seconds=0,lastBeat=0,currentBpm=bpm;for(const event of bpmEvents){if(event.beat>beat)break;if(event.beat>lastBeat)seconds+=(event.beat-lastBeat)*60/currentBpm;lastBeat=event.beat;currentBpm=event.bpm;}return seconds+Math.max(0,beat-lastBeat)*60/currentBpm;}
    const chart = notes.map(note => {
      const beat = Number(note.b ?? note._time);
      const x = Number(note.x ?? note._lineIndex), y = Number(note.y ?? note._lineLayer);
      const color = Number(note.c ?? note._type), cut = note.d ?? note._cutDirection;
      if (!Number.isFinite(beat) || beat < 0 || ![x,y,color,Number(cut)].every(Number.isInteger) || color < 0 || color > 1 || x < 0 || x > 3 || y < 0 || y > 2 || Number(cut)<0 || Number(cut)>8 || note.bomb === true) return null;
      return { time: beatSeconds(beat), lane: x, row: y, hand: color, direction: direction(cut), kind: Number(cut)===8?"dot":"arrow" };
    }).filter(Boolean).sort((a, b) => a.time - b.time);
    if (!chart.length) throw new Error("That difficulty has no playable color notes.");
    return chart;
  }
  function difficulties(map) {
    const version = map.versions[0], diffs = version.diffs || [];
    return diffs.filter(diff => ["Standard", "SoloStandard"].includes(diff.characteristic) && !diff.me && !diff.ne && !diff.cinema)
      .sort((a, b) => ["Easy", "Normal", "Hard", "Expert", "ExpertPlus"].indexOf(a.difficulty) - ["Easy", "Normal", "Hard", "Expert", "ExpertPlus"].indexOf(b.difficulty));
  }
  async function load(map, difficulty, audioContext, signal) {
    const version = map.versions[0], diff = difficulties(map).find(item => item.difficulty === difficulty);
    if (!diff) throw new Error("Choose a supported Standard difficulty for this map.");
    let downloadURL;
    try { downloadURL=new URL(version.downloadURL); } catch { throw new Error("BeatSaver did not provide a valid map download link."); }
    if(downloadURL.protocol!=="https:"||!new Set(["cdn.beatsaver.com","r2cdn.beatsaver.com"]).has(downloadURL.hostname))throw new Error("This map does not point to the BeatSaver download host.");
    const response = await request(downloadURL.href, { signal });
    const length = Number(response.headers.get("content-length"));
    if (length > MAX_ZIP) throw new Error("That map download is too large for this browser game.");
    const archive = await response.arrayBuffer();
    if (archive.byteLength > MAX_ZIP) throw new Error("That map download is too large for this browser game.");
    const files = await unzip(archive), decoder = new TextDecoder();
    const infoBytes = files.get("info.dat");
    if (!infoBytes) throw new Error("The map has no Info.dat file.");
    const info = JSON.parse(decoder.decode(infoBytes));
    if(Number.parseInt(info.version || info._version || "2",10)>=4)throw new Error("This map uses the v4 beatmap format. Choose another map with a v2 or v3 chart.");
    const sets = info._difficultyBeatmapSets || info.difficultyBeatmapSets || [];
    let selected;
    for (const set of sets) {
      if (!/[Ss]tandard/.test(set._beatmapCharacteristicName || set.beatmapCharacteristicName || "Standard")) continue;
      selected = (set._difficultyBeatmaps || set.difficultyBeatmaps || []).find(item => (item._difficulty || item.difficulty) === difficulty);
      if (selected) break;
    }
    const filename = selected?._beatmapFilename || selected?.beatmapFilename;
    if (!filename) throw new Error("The chosen difficulty file is not in this map.");
    const level = JSON.parse(decoder.decode(get(files, filename)));
    const chart = parseChart(info, level);
    const audioName = info._songFilename || info.audio?.songFilename || info.songFilename;
    const audioBytes = get(files, audioName);
    const audio = await audioContext.decodeAudioData(audioBytes.slice(0));
    return { chart, audio, duration: audio.duration, bpm: Number(info._beatsPerMinute || 100), title: [info._songName || info.songName || map.metadata.songName, info._songSubName || info.songSubName].filter(Boolean).join(" "), artist: info._songAuthorName || info.songAuthorName || map.metadata.songAuthorName, mapper: info._levelAuthorName || info.levelAuthorName || map.uploader?.name || "BeatSaver mapper", coverURL: version.coverURL || map.versions[0].coverURL };
  }

  window.BeatSaverMaps = Object.freeze({ browse, difficulties, load });
})();
