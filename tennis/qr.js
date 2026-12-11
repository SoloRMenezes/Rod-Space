/**
 * Lightweight, dependency-free QR Code (Byte mode, ECC Level M, Versions 1-10) SVG renderer.
 * Ensures LAN-only operation with zero external CDNs.
 */
(function (global) {
  "use strict";

  // Total data codewords and ECC codewords per block for Level M, versions 1..10 (1 block for v1..4, 2 blocks for v5..10)
  // Format: [version, dataCodewordsTotal, eccPerBlock, numBlocks]
  const VERSION_SPEC_M = {
    1: [16, 10, 1],
    2: [28, 16, 1],
    3: [44, 26, 1],
    4: [64, 18, 2],
    5: [86, 24, 2],
    6: [108, 16, 4],
    7: [124, 18, 4],
    8: [154, 22, 4],
    9: [182, 22, 5],
    10: [216, 26, 5],
  };

  // Actually, to avoid any block-group split complexity (versions 7,8,9,10 have mixed block sizes in spec!),
  // let's use exact ISO 18004 Level M block counts: [totalDataBytes, eccBytesPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
  const QR_M_TABLE = {
    1:  { totalData: 16,  eccPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
    2:  { totalData: 28,  eccPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
    3:  { totalData: 44,  eccPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
    4:  { totalData: 64,  eccPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
    5:  { totalData: 86,  eccPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
    6:  { totalData: 108, eccPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
    7:  { totalData: 124, eccPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
    8:  { totalData: 154, eccPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
    9:  { totalData: 182, eccPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
    10: { totalData: 216, eccPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] },
  };

  // Precomputed 15-bit BCH format strings for ECC Level M (00), masks 0..7
  // Format bits = (00 << 3) | mask, BCH(15,5), XOR 0x5412
  const FORMAT_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0,
  ];

  // Precomputed 18-bit BCH version strings for versions 7..10
  const VERSION_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3,
  };

  // GF(256) log/exp tables with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEcc(data, eccLen) {
    const gen = rsGeneratorPoly(eccLen);
    const rem = new Uint8Array(eccLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < eccLen - 1; j++) {
        rem[j] = rem[j + 1];
      }
      rem[eccLen - 1] = 0;
      for (let j = 0; j < eccLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  function encodeQR(text) {
    const bytes = new TextEncoder().encode(text);
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const spec = QR_M_TABLE[v];
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      const maxBytes = Math.floor((spec.totalData * 8 - headerBits) / 8);
      if (bytes.length <= maxBytes) {
        version = v;
        break;
      }
    }
    if (!version) {
      throw new Error("URL too long for QR v10");
    }

    const spec = QR_M_TABLE[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator (0100)
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const totalDataBits = spec.totalData * 8;
    const terminator = Math.min(4, totalDataBits - bits.length);
    for (let i = 0; i < terminator; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < totalDataBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const dataBytes = new Uint8Array(spec.totalData);
    for (let i = 0; i < spec.totalData; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataBytes[i] = b;
    }

    // Split into blocks and compute ECC
    const blocks = [];
    const eccBlocks = [];
    let offset = 0;
    for (let i = 0; i < spec.g1Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + spec.g1Data);
      offset += spec.g1Data;
      blocks.push(blk);
      eccBlocks.push(rsComputeEcc(blk, spec.eccPerBlock));
    }
    for (let i = 0; i < spec.g2Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + spec.g2Data);
      offset += spec.g2Data;
      blocks.push(blk);
      eccBlocks.push(rsComputeEcc(blk, spec.eccPerBlock));
    }

    // Interleave data then ECC
    const codewords = [];
    const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
    for (let col = 0; col < maxDataLen; col++) {
      for (let b = 0; b < blocks.length; b++) {
        if (col < blocks[b].length) codewords.push(blocks[b][col]);
      }
    }
    for (let col = 0; col < spec.eccPerBlock; col++) {
      for (let b = 0; b < eccBlocks.length; b++) {
        codewords.push(eccBlocks[b][col]);
      }
    }

    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0=unset/white, 1=black
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setMod(r, c, dark, fn = true) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      if (fn) isFunc[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const inRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setMod(r, c, inOuter && (inRing || inCore), true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    const pos = spec.align;
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const rCenter = pos[i];
        const cCenter = pos[j];
        if (
          (rCenter === 6 && cCenter === 6) ||
          (rCenter === 6 && cCenter === size - 7) ||
          (rCenter === size - 7 && cCenter === 6)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(rCenter + dr, cCenter + dc, dark, true);
          }
        }
      }
    }

    // Dark module
    setMod(size - 8, 8, true, true);

    // Reserve format areas
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      if (i < 7) isFunc[size - 1 - i][8] = 1;
    }

    // Version info if version >= 7
    if (version >= 7) {
      const vbits = VERSION_BITS[version];
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >>> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit === 1, true);
        setMod(b, a, bit === 1, true);
      }
    }

    // Place data bits in zig-zag
    const allBits = [];
    for (let i = 0; i < codewords.length; i++) {
      for (let b = 7; b >= 0; b--) allBits.push((codewords[i] >>> b) & 1);
    }

    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!isFunc[r][c]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            modules[r][c] = bit;
          }
        }
      }
    }

    function applyMask(maskId, grid) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isFunc[r][c]) continue;
          let inv = false;
          switch (maskId) {
            case 0: inv = (r + c) % 2 === 0; break;
            case 1: inv = r % 2 === 0; break;
            case 2: inv = c % 3 === 0; break;
            case 3: inv = (r + c) % 3 === 0; break;
            case 4: inv = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
            case 5: inv = ((r * c) % 2) + ((r * c) % 3) === 0; break;
            case 6: inv = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
            case 7: inv = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
          }
          if (inv) grid[r][c] ^= 1;
        }
      }
      // Write format bits
      const fbits = FORMAT_M[maskId];
      for (let i = 0; i <= 5; i++) grid[8][i] = (fbits >>> i) & 1;
      grid[8][7] = (fbits >>> 6) & 1;
      grid[8][8] = (fbits >>> 7) & 1;
      grid[7][8] = (fbits >>> 8) & 1;
      for (let i = 9; i < 15; i++) grid[14 - i][8] = (fbits >>> i) & 1;

      for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (fbits >>> i) & 1;
      for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = (fbits >>> i) & 1;
    }

    function penalty(grid) {
      let score = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            score += 3;
          }
        }
      }
      return score;
    }

    let bestMask = 0;
    let bestScore = Infinity;
    let bestGrid = null;
    for (let m = 0; m < 8; m++) {
      const candidate = modules.map((row) => new Int8Array(row));
      applyMask(m, candidate);
      const s = penalty(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestMask = m;
        bestGrid = candidate;
      }
    }

    return { size, grid: bestGrid, mask: bestMask, version };
  }

  function renderSvg(text, opts = {}) {
    const qr = encodeQR(text);
    const pad = opts.margin ?? 3;
    const total = qr.size + pad * 2;
    const dark = opts.dark || "#0b1320";
    const light = opts.light || "#ffffff";
    let paths = "";
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.grid[r][c]) {
          paths += `M${c + pad},${r + pad}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${light}"/><path d="${paths}" fill="${dark}"/></svg>`;
  }

  global.QRCodeGen = { encodeQR, renderSvg };
})(window);
