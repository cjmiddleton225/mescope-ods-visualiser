(() => {
  'use strict';

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    structure: null, // { points, lines, idToIndex, labelToIndices, center, radius, bounds, medianSpacing }
    frf: null,       // { freqs, df, xUnit, yUnit, nFreqs, nDofs, dofs, mags, phases, re, im, rms, max, mean, sampleIdx, refZones }
    dofToPoints: [], // Array<number[]> mapping dof index -> structure point indices
    pointToDof: new Map(), // structure point index -> first matching dof index

    // Selection state
    selMode: 'line', // 'line' | 'band'
    lineBin: 0,
    bandBin1: 0,
    bandBin2: 0,
    sumMethod: 'complex',      // 'complex' | 'magsum' | 'rss'
    freqMethod: 'amp_weighted',// 'amp_weighted' | 'pow_weighted' | 'unweighted' | 'centroid' | 'rms_peak'

    // Active computed shape & saved shapes
    rawLiveShape: null,
    liveShape: null,
    shapes: [],            // saved shape objects
    activeShapeIdx: -1,    // -1 = live FRF selection, >=0 = saved shape index
    rawMpc: 0,
    cleanMpc: 0,

    // Spatial Phase / Shape Cleanup settings
    smooth: {
      mode: 'off',     // 'off' | 'axial2phi' | 'complex_gauss' | 'spatial_real' | 'real_normal'
      radius: 2.5,
      strength: 1.0,
      passes: 1,
      keepMag: true,
      sameRef: true,
    },

    // Inspected / highlighted DOF
    selectedDofIdx: -1,
    hoveredPointIdx: -1,

    // 3D Camera & Animation
    cam: {
      yaw: -0.68,     // radians around Z
      pitch: 0.48,    // elevation radians
      zoom: 1.28,
      panX: 0,
      panY: 0,
      proj: 'persp',  // 'persp' | 'ortho'
    },
    anim: {
      playing: true,
      phaseDeg: 0,
      speedHz: 1.0,
      scaleMult: 1.0,
      autoScale: true,
      fixedRefDisp: 1e-3,
      showGhost: true,
      showNodes: true,
      showVectors: false,
      fillUnmeasured: false,
      colorMode: 'disp', // 'disp' | 'mag' | 'phase' | 'ref'
      refFilter: 'ALL',
    },

    // FRF Plot Axis & Options
    plot: {
      xScale: 'linear', // 'linear' | 'log'
      yScale: 'log',    // 'linear' | 'log'
      xMin: 0,
      xMax: 100,
      yMin: 1e-6,
      yMax: 1,
      showRms: true,
      showMax: true,
      showMean: false,
      showCloud: false,
      hoverX: null,
      hoverY: null,
    },

    // DOF Table sorting & filtering
    dofSort: { key: 'mag', dir: -1 },
    dofFilter: '',
  };

  const REF_PALETTE = ['#38bdf8', '#f59e0b', '#34d399', '#a78bfa', '#fb7185', '#2dd4bf', '#facc15'];

  // =========================================================================
  // DOM References
  // =========================================================================
  const $ = (id) => document.getElementById(id);
  const dom = {
    loadingFill: $('loadingFill'),
    pillStructure: $('pillStructure'),
    metaStructure: $('metaStructure'),
    inputStructure: $('inputStructure'),
    pillFrf: $('pillFrf'),
    metaFrf: $('metaFrf'),
    inputFrf: $('inputFrf'),
    pillShapes: $('pillShapes'),
    metaShapes: $('metaShapes'),
    inputShapes: $('inputShapes'),
    inputMulti: $('inputMulti'),

    emptyCard3d: $('emptyCard3d'),
    btnEmptyLoadMulti: $('btnEmptyLoadMulti'),
    btnEmptyLoadStruct: $('btnEmptyLoadStruct'),
    btnEmptyLoadFrf: $('btnEmptyLoadFrf'),

    leftCol: $('leftCol'),
    hSplitter: $('hSplitter'),
    wrap3d: $('wrap3d'),
    canvas3d: $('canvas3d'),
    tip3d: $('tip3d'),
    hudSource: $('hudSource'),
    hudPeak: $('hudPeak'),
    hudPhase: $('hudPhase'),

    viewPresets: $('viewPresets'),
    projMode: $('projMode'),
    btnResetCam: $('btnResetCam'),
    selColorMode: $('selColorMode'),
    selRefFilter: $('selRefFilter'),
    chkGhost: $('chkGhost'),
    chkNodes: $('chkNodes'),
    chkVectors: $('chkVectors'),
    chkFillUnmeas: $('chkFillUnmeas'),

    btnPlayPause: $('btnPlayPause'),
    btnStepBack: $('btnStepBack'),
    btnStepFwd: $('btnStepFwd'),
    rngPhase: $('rngPhase'),
    valPhase: $('valPhase'),
    rngSpeed: $('rngSpeed'),
    valSpeed: $('valSpeed'),
    rngScale: $('rngScale'),
    valScale: $('valScale'),
    chkAutoScale: $('chkAutoScale'),

    wrapFrf: $('wrapFrf'),
    canvasFrf: $('canvasFrf'),
    tipFrf: $('tipFrf'),
    selModeToggle: $('selModeToggle'),
    lineInputGroup: $('lineInputGroup'),
    bandInputGroup: $('bandInputGroup'),
    lblLineFreqUnit: $('lblLineFreqUnit'),
    lblBandFreqUnit: $('lblBandFreqUnit'),
    lblXAxisCtrl: $('lblXAxisCtrl'),
    lblYAxisCtrl: $('lblYAxisCtrl'),
    inpLineFreq: $('inpLineFreq'),
    btnPrevBin: $('btnPrevBin'),
    btnNextBin: $('btnNextBin'),
    inpBandF1: $('inpBandF1'),
    inpBandF2: $('inpBandF2'),
    btnAddShape: $('btnAddShape'),

    xScaleToggle: $('xScaleToggle'),
    yScaleToggle: $('yScaleToggle'),
    inpXMin: $('inpXMin'),
    inpXMax: $('inpXMax'),
    inpYMin: $('inpYMin'),
    inpYMax: $('inpYMax'),
    btnAutoX: $('btnAutoX'),
    btnAutoY: $('btnAutoY'),
    btnZoomLow: $('btnZoomLow'),
    btnZoomMid: $('btnZoomMid'),
    btnZoomFull: $('btnZoomFull'),
    chkPlotRms: $('chkPlotRms'),
    chkPlotMax: $('chkPlotMax'),
    chkPlotMean: $('chkPlotMean'),
    chkPlotCloud: $('chkPlotCloud'),
    selPlotDof: $('selPlotDof'),

    btnExportShapes: $('btnExportShapes'),
    statFreq: $('statFreq'),
    statPeakDisp: $('statPeakDisp'),
    statSelection: $('statSelection'),
    statPeakDof: $('statPeakDof'),
    selSumMethod: $('selSumMethod'),
    selFreqMethod: $('selFreqMethod'),
    mpcReadout: $('mpcReadout'),
    selSmoothMode: $('selSmoothMode'),
    cleanupParams: $('cleanupParams'),
    rngSmoothRadius: $('rngSmoothRadius'),
    valSmoothRadius: $('valSmoothRadius'),
    rngSmoothStrength: $('rngSmoothStrength'),
    valSmoothStrength: $('valSmoothStrength'),
    rngSmoothPasses: $('rngSmoothPasses'),
    valSmoothPasses: $('valSmoothPasses'),
    chkKeepMag: $('chkKeepMag'),
    chkSameRef: $('chkSameRef'),
    shapeCount: $('shapeCount'),
    shapeList: $('shapeList'),
    btnAnimateLive: $('btnAnimateLive'),
    btnClearShapes: $('btnClearShapes'),
    inpDofSearch: $('inpDofSearch'),
    thDofMag: $('thDofMag'),
    thDofPkFreq: $('thDofPkFreq'),
    dofTableBody: $('dofTableBody'),

    dropOverlay: $('dropOverlay'),
    toast: $('toast'),
  };

  // =========================================================================
  // Utilities
  // =========================================================================
  let toastTimer = null;
  function showToast(msg, duration = 2800) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), duration);
  }

  function setProgress(pct) {
    dom.loadingFill.style.width = pct + '%';
    if (pct >= 100) {
      setTimeout(() => { dom.loadingFill.style.width = '0%'; }, 350);
    }
  }

  function stripQuotes(s) {
    if (!s) return '';
    let t = s.trim();
    if (t.length >= 2 && t[0] === '"' && t[t.length - 1] === '"') {
      return t.slice(1, -1);
    }
    return t;
  }

  function fmtEng(v, digits = 3) {
    if (!isFinite(v)) return '—';
    const av = Math.abs(v);
    if (av === 0) return '0';
    if (av >= 1e-2 && av < 1e4) return v.toPrecision(digits + 1).replace(/\.?0+$/, '');
    return v.toExponential(digits);
  }

  // Exact ME'scope scientific format matching Spreadsheet Shape Table (.TXT)
  function fmtMEscopeSci(val) {
    if (!isFinite(val) || Math.abs(val) < 1e-35) {
      return ' 0.0000E+00';
    }
    const sign = val < 0 ? '-' : '+';
    const expStr = Math.abs(val).toExponential(4);
    const [mant, rawExp] = expStr.split('e');
    const expSign = rawExp[0];
    let expDigits = rawExp.slice(1);
    if (expDigits.length < 2) expDigits = '0' + expDigits;
    return `${sign}${mant}E${expSign}${expDigits}`;
  }

  function getActiveUnits() {
    const xUnit = state.frf ? state.frf.xUnit : 'Hz';
    let yUnit = '';
    if (state.frf) {
      yUnit = state.frf.yUnit;
    } else {
      const sh = getDisplayShape();
      if (sh && sh.dofsMeta && sh.dofsMeta[0]) yUnit = sh.dofsMeta[0].unit || '';
    }
    return { xUnit: xUnit || 'Hz', yUnit: yUnit || 'units' };
  }

  function syncUnitLabels() {
    const { xUnit, yUnit } = getActiveUnits();
    dom.lblLineFreqUnit.textContent = `f (${xUnit})`;
    dom.lblBandFreqUnit.textContent = xUnit;
    dom.lblXAxisCtrl.textContent = `X (${xUnit})`;
    dom.lblYAxisCtrl.textContent = yUnit === 'units' ? 'Y' : `Y (${yUnit})`;
    dom.thDofMag.textContent = yUnit === 'units' ? 'Mag' : `Mag (${yUnit})`;
    dom.thDofPkFreq.textContent = `Pk ${xUnit}`;
  }

  function parseDofString(dofStr) {
    const clean = stripQuotes(dofStr);
    const [respPart, refPart = ''] = clean.split(':');
    const m = respPart.match(/^([+-]?)(\d+)([XYZxyz])$/);
    if (!m) {
      return { pointLabel: respPart, axis: 'Z', sign: 1, ref: refPart };
    }
    return {
      pointLabel: m[2],
      axis: m[3].toUpperCase(),
      sign: m[1] === '-' ? -1 : 1,
      ref: refPart,
    };
  }

  function colorTurbo(t) {
    t = Math.max(0, Math.min(1, t));
    const r = Math.round(255 * Math.max(0, Math.min(1, 0.1357 + t * (4.6154 + t * (-42.6603 + t * (132.131 + t * (-152.9424 + t * 59.2864)))))));
    const g = Math.round(255 * Math.max(0, Math.min(1, 0.0914 + t * (2.2641 + t * (3.2419 + t * (-34.6024 + t * (55.345 + t * -26.417)))))));
    const b = Math.round(255 * Math.max(0, Math.min(1, 0.1067 + t * (12.6419 + t * (-60.582 + t * (110.3628 + t * (-89.9031 + t * 27.3482)))))));
    return `rgb(${r},${g},${b})`;
  }

  function colorSigned(t) {
    t = Math.max(-1, Math.min(1, t));
    if (t >= 0) {
      const r = Math.round(90 + 165 * Math.pow(t, 0.65));
      const g = Math.round(180 + 50 * Math.sin(t * Math.PI) - 135 * Math.pow(t, 1.4));
      const b = Math.round(160 * (1 - t) * (1 - t) + 35);
      return `rgb(${r},${g},${b})`;
    } else {
      const u = -t;
      const r = Math.round(90 * (1 - u) * (1 - u) + 25);
      const g = Math.round(180 + 35 * Math.sin(u * Math.PI) - 95 * Math.pow(u, 1.3));
      const b = Math.round(160 + 95 * Math.pow(u, 0.6));
      return `rgb(${r},${g},${b})`;
    }
  }

  function colorPhase(deg) {
    const h = ((deg % 360) + 360) % 360;
    return `hsl(${h.toFixed(0)}, 85%, 58%)`;
  }

  // =========================================================================
  // Parsers
  // =========================================================================
  function parseStructureText(text) {
    const rawLines = text.split(/\r?\n/);
    const points = [];
    const lines = [];
    const idToIndex = new Map();
    const labelToIndices = new Map();

    let section = 'none';
    for (let i = 0; i < rawLines.length; i++) {
      const row = rawLines[i];
      if (!row || !row.trim()) continue;
      if (row.startsWith('"Point"')) { section = 'points'; continue; }
      if (row.startsWith('"Line Name"')) { section = 'lines'; continue; }
      if (row.startsWith('"Surface') || row.startsWith('"SubStructure')) { section = 'other'; continue; }
      if (row.startsWith('"')) continue;

      const cols = row.split('\t');
      if (section === 'points' && cols.length >= 5) {
        const id = cols[0].trim();
        const label = stripQuotes(cols[1]);
        const x = parseFloat(cols[2]);
        const y = parseFloat(cols[3]);
        const z = parseFloat(cols[4]);
        if (!isFinite(x) || !isFinite(y) || !isFinite(z)) continue;
        const idx = points.length;
        points.push({ idx, id, label, x, y, z });
        idToIndex.set(id, idx);
        if (!labelToIndices.has(label)) labelToIndices.set(label, []);
        labelToIndices.get(label).push(idx);
      } else if (section === 'lines' && cols.length >= 3) {
        const a = idToIndex.get(cols[1].trim());
        const b = idToIndex.get(cols[2].trim());
        if (a !== undefined && b !== undefined) {
          lines.push({ a, b });
        }
      }
    }

    if (points.length === 0) {
      throw new Error('No valid points found in Structure file.');
    }

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const cx = 0.5 * (minX + maxX);
    const cy = 0.5 * (minY + maxY);
    const cz = 0.5 * (minZ + maxZ);
    const dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
    const radius = Math.max(1e-6, 0.5 * Math.hypot(dx, dy, dz));

    // Estimate median nearest-neighbor spacing to auto-calibrate spatial smoothing radius
    const nnDists = [];
    const sampleStep = Math.max(1, Math.floor(points.length / 250));
    for (let i = 0; i < points.length; i += sampleStep) {
      const pi = points[i];
      let best = Infinity;
      for (let j = 0; j < points.length; j++) {
        if (i === j) continue;
        const pj = points[j];
        const d2 = (pi.x - pj.x) ** 2 + (pi.y - pj.y) ** 2 + (pi.z - pj.z) ** 2;
        if (d2 > 1e-12 && d2 < best) best = d2;
      }
      if (isFinite(best)) nnDists.push(Math.sqrt(best));
    }
    nnDists.sort((a, b) => a - b);
    const medianSpacing = nnDists.length > 0 ? nnDists[Math.floor(nnDists.length / 2)] : radius * 0.1;

    return {
      points,
      lines,
      idToIndex,
      labelToIndices,
      center: { x: cx, y: cy, z: cz },
      radius,
      medianSpacing,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    };
  }

  function calibrateSmoothingRadius(medianSpacing) {
    if (!isFinite(medianSpacing) || medianSpacing <= 0) return;
    const minR = Number((medianSpacing * 0.5).toPrecision(2));
    const maxR = Number((medianSpacing * 9.0).toPrecision(2));
    const defR = Number((medianSpacing * 2.5).toPrecision(2));
    const stepR = Number(((maxR - minR) / 40).toPrecision(1)) || 0.1;

    dom.rngSmoothRadius.min = String(minR);
    dom.rngSmoothRadius.max = String(maxR);
    dom.rngSmoothRadius.step = String(stepR);
    dom.rngSmoothRadius.value = String(defR);
    state.smooth.radius = defR;
    dom.valSmoothRadius.textContent = fmtEng(defR, 2);
  }

  async function parseFrfText(text, onProgress) {
    const rawLines = text.split(/\r?\n/);
    let measLabelsRow = null;
    let dofsRow = null;
    let unitsRow = null;
    let xUnit = 'Hz';
    let dataStart = -1;

    for (let i = 0; i < Math.min(35, rawLines.length); i++) {
      const line = rawLines[i];
      if (line.startsWith('"X Axis Units"')) {
        const parts = line.split('\t');
        if (parts[1]) xUnit = stripQuotes(parts[1]) || 'Hz';
      } else if (line.startsWith('"Measurement Labels"')) {
        measLabelsRow = line.split('\t');
      } else if (line.startsWith('"Y Axis DOFs"')) {
        dofsRow = line.split('\t');
      } else if (line.startsWith('"Y Axis Units"')) {
        unitsRow = line.split('\t');
      } else if (line.startsWith('"Frequency"')) {
        dataStart = i + 1;
        break;
      }
    }

    if (dataStart < 0 || !dofsRow) {
      throw new Error('Unrecognized ME\'scope FRF Data Block format.');
    }

    const nDofs = Math.floor((dofsRow.length - 1) / 2);
    const dofs = new Array(nDofs);
    const refSet = new Set();
    let firstUnit = '';
    for (let k = 0; k < nDofs; k++) {
      const col = 1 + 2 * k;
      const dofStr = stripQuotes(dofsRow[col]);
      const measLabel = measLabelsRow ? stripQuotes(measLabelsRow[col]) : dofStr;
      const unit = unitsRow ? stripQuotes(unitsRow[col]) : '';
      if (!firstUnit && unit) firstUnit = unit;
      const parsed = parseDofString(dofStr);
      if (parsed.ref) refSet.add(parsed.ref);
      dofs[k] = {
        index: k,
        dof: dofStr,
        measLabel,
        unit: unit || firstUnit || 'units',
        pointLabel: parsed.pointLabel,
        axis: parsed.axis,
        sign: parsed.sign,
        ref: parsed.ref,
      };
    }

    const validRowIndices = [];
    for (let i = dataStart; i < rawLines.length; i++) {
      if (rawLines[i] && rawLines[i].trim().length > 0) validRowIndices.push(i);
    }
    const nFreqs = validRowIndices.length;
    if (nFreqs === 0) throw new Error('No frequency rows found in FRF file.');

    const freqs = new Float64Array(nFreqs);
    const mags = new Float32Array(nFreqs * nDofs);
    const phases = new Float32Array(nFreqs * nDofs);
    const re = new Float32Array(nFreqs * nDofs);
    const im = new Float32Array(nFreqs * nDofs);
    const rms = new Float64Array(nFreqs);
    const max = new Float64Array(nFreqs);
    const mean = new Float64Array(nFreqs);

    const DEG2RAD = Math.PI / 180;
    const CHUNK = 120;

    for (let f = 0; f < nFreqs; f++) {
      const line = rawLines[validRowIndices[f]];
      const len = line.length;
      let pos = 0;
      let tab = line.indexOf('\t', pos);
      freqs[f] = parseFloat(tab === -1 ? line : line.slice(0, tab));
      pos = tab + 1;

      const base = f * nDofs;
      let sumSq = 0;
      let sumM = 0;
      let mx = 0;

      for (let k = 0; k < nDofs; k++) {
        tab = line.indexOf('\t', pos);
        const mVal = parseFloat(tab === -1 ? line.slice(pos) : line.slice(pos, tab));
        pos = tab === -1 ? len : tab + 1;

        tab = line.indexOf('\t', pos);
        const pVal = parseFloat(tab === -1 ? line.slice(pos) : line.slice(pos, tab));
        pos = tab === -1 ? len : tab + 1;

        const m = isFinite(mVal) ? mVal : 0;
        const p = isFinite(pVal) ? pVal : 0;
        const idx = base + k;
        mags[idx] = m;
        phases[idx] = p;
        const rad = p * DEG2RAD;
        re[idx] = m * Math.cos(rad);
        im[idx] = m * Math.sin(rad);

        sumSq += m * m;
        sumM += m;
        if (m > mx) mx = m;
      }

      rms[f] = Math.sqrt(sumSq / nDofs);
      max[f] = mx;
      mean[f] = sumM / nDofs;

      if (f % CHUNK === 0) {
        if (onProgress) onProgress(15 + Math.round((f / nFreqs) * 80));
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const sampleIdx = [];
    const stride = Math.max(1, Math.floor(nDofs / 24));
    for (let k = 0; k < nDofs; k += stride) sampleIdx.push(k);

    const refZones = Array.from(refSet);
    const df = nFreqs > 1 ? freqs[1] - freqs[0] : 1;

    return {
      freqs,
      df,
      xUnit,
      yUnit: firstUnit || 'units',
      nFreqs,
      nDofs,
      dofs,
      mags,
      phases,
      re,
      im,
      rms,
      max,
      mean,
      sampleIdx,
      refZones,
    };
  }

  function parseShapeTableText(text) {
    const rawLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (rawLines.length < 9 || !rawLines[0].includes('Shape Table')) {
      throw new Error('File does not look like a ME\'scope Spreadsheet Shape Table.');
    }

    const labelRow = rawLines[3].split('\t');
    const freqRow = rawLines[5].split('\t');
    const dampRow = rawLines[6].split('\t');
    const nShapes = Math.floor((freqRow.length - 3) / 2);
    const dataRows = rawLines.slice(8);
    const nDofs = dataRows.length;

    const dofsMeta = new Array(nDofs);
    const parsedShapes = [];
    for (let s = 0; s < nShapes; s++) {
      parsedShapes.push({
        freq: parseFloat(freqRow[3 + 2 * s]) || 0,
        damping: parseFloat(dampRow[3 + 2 * s]) || 0,
        label: stripQuotes(labelRow[3 + 2 * s] || ''),
        isBand: false,
        imported: true,
        smoothTag: '',
        f1: parseFloat(freqRow[3 + 2 * s]) || 0,
        f2: parseFloat(freqRow[3 + 2 * s]) || 0,
        sumMethod: 'imported',
        freqMethod: 'imported',
        mags: new Float32Array(nDofs),
        phases: new Float32Array(nDofs),
        re: new Float32Array(nDofs),
        im: new Float32Array(nDofs),
        pkFreqs: new Float64Array(nDofs),
        maxDisp: 0,
        peakDofIdx: 0,
        dofsMeta,
      });
    }

    const DEG2RAD = Math.PI / 180;
    for (let k = 0; k < nDofs; k++) {
      const cols = dataRows[k].split('\t');
      const measLabel = stripQuotes(cols[0]);
      const dofStr = stripQuotes(cols[1]);
      const unit = stripQuotes(cols[2]) || 'units';
      const p = parseDofString(dofStr);
      dofsMeta[k] = {
        index: k,
        dof: dofStr,
        measLabel,
        unit,
        pointLabel: p.pointLabel,
        axis: p.axis,
        sign: p.sign,
        ref: p.ref,
      };
      for (let s = 0; s < nShapes; s++) {
        const sh = parsedShapes[s];
        const m = parseFloat(cols[3 + 2 * s]) || 0;
        const ph = parseFloat(cols[4 + 2 * s]) || 0;
        sh.mags[k] = m;
        sh.phases[k] = ph;
        sh.re[k] = m * Math.cos(ph * DEG2RAD);
        sh.im[k] = m * Math.sin(ph * DEG2RAD);
        sh.pkFreqs[k] = sh.freq;
        if (m > sh.maxDisp) {
          sh.maxDisp = m;
          sh.peakDofIdx = k;
        }
      }
    }
    return parsedShapes;
  }

  // =========================================================================
  // DOF <-> Structure Mapping
  // =========================================================================
  function getActiveDofsMeta() {
    if (state.frf) return state.frf.dofs;
    const sh = getDisplayShape();
    return sh ? sh.dofsMeta : null;
  }

  function rebuildDofMapping() {
    state.dofToPoints = [];
    state.pointToDof.clear();
    const struct = state.structure;
    const dofs = getActiveDofsMeta();
    if (!struct || !dofs) return;

    state.dofToPoints = new Array(dofs.length);
    for (let k = 0; k < dofs.length; k++) {
      const d = dofs[k];
      let pts = struct.labelToIndices.get(d.pointLabel);
      if (!pts) {
        const fallback = struct.idToIndex.get('Point#' + d.pointLabel);
        if (fallback !== undefined) pts = [fallback];
      }
      state.dofToPoints[k] = pts ? pts.slice() : [];
      for (const pIdx of state.dofToPoints[k]) {
        if (!state.pointToDof.has(pIdx)) state.pointToDof.set(pIdx, k);
      }
    }
  }

  function populateDropdowns() {
    const frf = state.frf;
    dom.selRefFilter.innerHTML = '<option value="ALL">All Zones</option>';
    if (frf) {
      frf.refZones.forEach((z) => {
        const opt = document.createElement('option');
        opt.value = z;
        opt.textContent = `Ref ${z}`;
        dom.selRefFilter.appendChild(opt);
      });
    }

    dom.selPlotDof.innerHTML = '<option value="-1">Trace: None</option>';
    if (frf) {
      const frag = document.createDocumentFragment();
      for (let k = 0; k < frf.nDofs; k++) {
        const opt = document.createElement('option');
        opt.value = String(k);
        opt.textContent = frf.dofs[k].dof;
        frag.appendChild(opt);
      }
      dom.selPlotDof.appendChild(frag);
    }
  }

  // =========================================================================
  // Band & Single-Line Shape Computation
  // =========================================================================
  function computeLiveShape() {
    const frf = state.frf;
    if (!frf) {
      state.rawLiveShape = null;
      state.liveShape = null;
      return;
    }

    const nDofs = frf.nDofs;
    const isBand = state.selMode === 'band';
    const i1 = isBand ? Math.min(state.bandBin1, state.bandBin2) : state.lineBin;
    const i2 = isBand ? Math.max(state.bandBin1, state.bandBin2) : state.lineBin;

    const mags = new Float32Array(nDofs);
    const phases = new Float32Array(nDofs);
    const re = new Float32Array(nDofs);
    const im = new Float32Array(nDofs);
    const pkFreqs = new Float64Array(nDofs);

    const RAD2DEG = 180 / Math.PI;
    const DEG2RAD = Math.PI / 180;

    let maxDisp = 0;
    let peakDofIdx = 0;
    let shapeFreq = frf.freqs[i1];

    if (!isBand || i1 === i2) {
      const base = i1 * nDofs;
      for (let k = 0; k < nDofs; k++) {
        const m = frf.mags[base + k];
        const ph = frf.phases[base + k];
        mags[k] = m;
        phases[k] = ph;
        re[k] = frf.re[base + k];
        im[k] = frf.im[base + k];
        pkFreqs[k] = frf.freqs[i1];
        if (m > maxDisp) {
          maxDisp = m;
          peakDofIdx = k;
        }
      }
    } else {
      let sumW_amp = 0, sumWF_amp = 0;
      let sumW_pow = 0, sumWF_pow = 0;
      let countNz = 0, sumF_unw = 0;

      for (let k = 0; k < nDofs; k++) {
        let sRe = 0, sIm = 0, sMag = 0, sSq = 0;
        let bestM = -1, bestF = frf.freqs[i1], bestPh = 0;

        for (let b = i1; b <= i2; b++) {
          const idx = b * nDofs + k;
          const m = frf.mags[idx];
          sRe += frf.re[idx];
          sIm += frf.im[idx];
          sMag += m;
          sSq += m * m;
          if (m > bestM) {
            bestM = m;
            bestF = frf.freqs[b];
            bestPh = frf.phases[idx];
          }
        }

        pkFreqs[k] = bestF;
        if (bestM > 0) {
          sumW_amp += bestM;
          sumWF_amp += bestM * bestF;
          const b2 = bestM * bestM;
          sumW_pow += b2;
          sumWF_pow += b2 * bestF;
          countNz++;
          sumF_unw += bestF;
        }

        if (sMag === 0) {
          mags[k] = 0; phases[k] = 0; re[k] = 0; im[k] = 0;
          continue;
        }

        let outMag = 0, outPh = 0, outRe = 0, outIm = 0;
        if (state.sumMethod === 'complex') {
          outRe = sRe;
          outIm = sIm;
          outMag = Math.hypot(sRe, sIm);
          outPh = Math.atan2(sIm, sRe) * RAD2DEG;
        } else if (state.sumMethod === 'magsum') {
          outMag = sMag;
          outPh = bestPh;
          outRe = outMag * Math.cos(outPh * DEG2RAD);
          outIm = outMag * Math.sin(outPh * DEG2RAD);
        } else {
          outMag = Math.sqrt(sSq);
          const vecMag = Math.hypot(sRe, sIm);
          outPh = vecMag > 1e-30 ? Math.atan2(sIm, sRe) * RAD2DEG : bestPh;
          outRe = outMag * Math.cos(outPh * DEG2RAD);
          outIm = outMag * Math.sin(outPh * DEG2RAD);
        }

        mags[k] = outMag;
        phases[k] = outPh;
        re[k] = outRe;
        im[k] = outIm;
        if (outMag > maxDisp) {
          maxDisp = outMag;
          peakDofIdx = k;
        }
      }

      const centerF = 0.5 * (frf.freqs[i1] + frf.freqs[i2]);
      if (state.freqMethod === 'amp_weighted') {
        shapeFreq = sumW_amp > 0 ? sumWF_amp / sumW_amp : centerF;
      } else if (state.freqMethod === 'pow_weighted') {
        shapeFreq = sumW_pow > 0 ? sumWF_pow / sumW_pow : centerF;
      } else if (state.freqMethod === 'unweighted') {
        shapeFreq = countNz > 0 ? sumF_unw / countNz : centerF;
      } else if (state.freqMethod === 'centroid') {
        let sw = 0, swf = 0;
        for (let b = i1; b <= i2; b++) {
          sw += frf.rms[b];
          swf += frf.rms[b] * frf.freqs[b];
        }
        shapeFreq = sw > 0 ? swf / sw : centerF;
      } else {
        let bestRms = -1, bestB = i1;
        for (let b = i1; b <= i2; b++) {
          if (frf.rms[b] > bestRms) { bestRms = frf.rms[b]; bestB = b; }
        }
        shapeFreq = frf.freqs[bestB];
      }
    }

    state.rawLiveShape = {
      freq: shapeFreq,
      damping: 0,
      label: '',
      isBand: isBand && i1 !== i2,
      imported: false,
      f1: frf.freqs[i1],
      f2: frf.freqs[i2],
      i1,
      i2,
      bins: i2 - i1 + 1,
      sumMethod: isBand && i1 !== i2 ? state.sumMethod : 'line',
      freqMethod: isBand && i1 !== i2 ? state.freqMethod : 'line',
      smoothTag: '',
      mags,
      phases,
      re,
      im,
      pkFreqs,
      maxDisp,
      peakDofIdx,
      dofsMeta: frf.dofs,
    };

    refreshSmoothedLiveShape();
  }

  // =========================================================================
  // Spatial Phase Smoothing & 180°-Preserving Shape Cleanup
  // =========================================================================
  function wrapAngleRad(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  function lerpAngleRad(a, b, t) {
    return wrapAngleRad(a + wrapAngleRad(b - a) * t);
  }

  function computeMPC(reArr, imArr) {
    let sxx = 0, syy = 0, sxy = 0;
    for (let k = 0; k < reArr.length; k++) {
      const r = reArr[k], im = imArr[k];
      sxx += r * r;
      syy += im * im;
      sxy += r * im;
    }
    const tr = sxx + syy;
    if (tr <= 1e-30) return 0;
    const disc = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy));
    const l1 = 0.5 * (tr + disc);
    const l2 = 0.5 * (tr - disc);
    const ratio = (l1 - l2) / Math.max(1e-30, l1 + l2);
    return ratio * ratio;
  }

  function applyShapeSmoothing(raw) {
    if (!raw) return null;
    const cfg = state.smooth;
    if (cfg.mode === 'off' || cfg.strength <= 0) {
      return raw;
    }

    const dofsMeta = raw.dofsMeta;
    const n = dofsMeta.length;
    const struct = state.structure;
    const RAD2DEG = 180 / Math.PI;

    const cx = new Float64Array(n);
    const cy = new Float64Array(n);
    const cz = new Float64Array(n);
    const hasCoord = new Uint8Array(n);
    if (struct) {
      for (let k = 0; k < n; k++) {
        const pts = state.dofToPoints[k];
        if (pts && pts.length > 0) {
          const p = struct.points[pts[0]];
          cx[k] = p.x; cy[k] = p.y; cz[k] = p.z;
          hasCoord[k] = 1;
        }
      }
    }

    let curRe = new Float32Array(raw.re);
    let curIm = new Float32Array(raw.im);
    let curMag = new Float32Array(raw.mags);
    const strength = cfg.strength;
    const radius = Math.max(1e-6, cfg.radius);
    const r2Max = radius * radius;
    const inv2Sig2 = 1.0 / (2.0 * (radius * 0.5) * (radius * 0.5));
    const passes = Math.max(1, cfg.passes | 0);
    const sameRef = cfg.sameRef;
    const keepMag = cfg.keepMag;

    function computePrincipalAxes(reA, imA) {
      const axes = new Map();
      if (sameRef) {
        const acc = new Map();
        for (let k = 0; k < n; k++) {
          const rKey = dofsMeta[k].ref || '__ALL__';
          let v = acc.get(rKey);
          if (!v) { v = [0, 0, 0]; acc.set(rKey, v); }
          v[0] += reA[k] * reA[k];
          v[1] += imA[k] * imA[k];
          v[2] += reA[k] * imA[k];
        }
        for (const [rKey, [sxx, syy, sxy]] of acc.entries()) {
          axes.set(rKey, 0.5 * Math.atan2(2 * sxy, sxx - syy));
        }
      } else {
        let sxx = 0, syy = 0, sxy = 0;
        for (let k = 0; k < n; k++) {
          sxx += reA[k] * reA[k];
          syy += imA[k] * imA[k];
          sxy += reA[k] * imA[k];
        }
        axes.set('__ALL__', 0.5 * Math.atan2(2 * sxy, sxx - syy));
      }
      return axes;
    }

    function runComplexGaussian(inRe, inIm, blend) {
      const outRe = new Float32Array(n);
      const outIm = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        if (!hasCoord[i] || raw.mags[i] === 0) {
          outRe[i] = inRe[i]; outIm[i] = inIm[i];
          continue;
        }
        const xi = cx[i], yi = cy[i], zi = cz[i];
        const ri = dofsMeta[i].ref;
        let sRe = 0, sIm = 0, wSum = 0;
        for (let j = 0; j < n; j++) {
          if (!hasCoord[j] || raw.mags[j] === 0) continue;
          if (sameRef && dofsMeta[j].ref !== ri) continue;
          const dx = xi - cx[j], dy = yi - cy[j], dz = zi - cz[j];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > r2Max) continue;
          const w = Math.exp(-d2 * inv2Sig2);
          sRe += w * inRe[j];
          sIm += w * inIm[j];
          wSum += w;
        }
        if (wSum > 0) {
          const lRe = sRe / wSum;
          const lIm = sIm / wSum;
          outRe[i] = (1 - blend) * inRe[i] + blend * lRe;
          outIm[i] = (1 - blend) * inIm[i] + blend * lIm;
        } else {
          outRe[i] = inRe[i]; outIm[i] = inIm[i];
        }
      }
      return [outRe, outIm];
    }

    if (cfg.mode === 'axial2phi') {
      for (let p = 0; p < passes; p++) {
        const nextRe = new Float32Array(n);
        const nextIm = new Float32Array(n);
        const nextMag = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const m0 = curMag[i];
          if (m0 === 0 || !hasCoord[i]) {
            nextRe[i] = curRe[i]; nextIm[i] = curIm[i]; nextMag[i] = m0;
            continue;
          }
          const xi = cx[i], yi = cy[i], zi = cz[i];
          const ri = dofsMeta[i].ref;
          let c2 = 0, s2 = 0, zRe = 0, zIm = 0, wSum = 0;
          for (let j = 0; j < n; j++) {
            if (!hasCoord[j] || curMag[j] === 0) continue;
            if (sameRef && dofsMeta[j].ref !== ri) continue;
            const dx = xi - cx[j], dy = yi - cy[j], dz = zi - cz[j];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > r2Max) continue;
            const w = Math.exp(-d2 * inv2Sig2);
            const rj = curRe[j], ij = curIm[j];
            c2 += w * (rj * rj - ij * ij);
            s2 += w * (2 * rj * ij);
            zRe += w * rj;
            zIm += w * ij;
            wSum += w;
          }
          const curPh = Math.atan2(curIm[i], curRe[i]);
          const axis = (c2 !== 0 || s2 !== 0) ? 0.5 * Math.atan2(s2, c2) : curPh;
          const locRe = wSum > 0 ? zRe / wSum : curRe[i];
          const locIm = wSum > 0 ? zIm / wSum : curIm[i];
          const proj = locRe * Math.cos(axis) + locIm * Math.sin(axis);
          const targetPh = proj >= 0 ? axis : wrapAngleRad(axis + Math.PI);
          const outPh = lerpAngleRad(curPh, targetPh, strength);
          const outMag = keepMag
            ? raw.mags[i]
            : ((1 - strength) * m0 + strength * Math.hypot(locRe, locIm));
          nextMag[i] = outMag;
          nextRe[i] = outMag * Math.cos(outPh);
          nextIm[i] = outMag * Math.sin(outPh);
        }
        curRe = nextRe; curIm = nextIm; curMag = nextMag;
      }
    } else if (cfg.mode === 'complex_gauss') {
      for (let p = 0; p < passes; p++) {
        [curRe, curIm] = runComplexGaussian(curRe, curIm, strength);
      }
      if (keepMag) {
        for (let i = 0; i < n; i++) {
          const ph = Math.atan2(curIm[i], curRe[i]);
          const m = raw.mags[i];
          curRe[i] = m * Math.cos(ph);
          curIm[i] = m * Math.sin(ph);
        }
      }
    } else if (cfg.mode === 'spatial_real' || cfg.mode === 'real_normal') {
      let smRe = curRe, smIm = curIm;
      if (cfg.mode === 'spatial_real') {
        for (let p = 0; p < passes; p++) {
          [smRe, smIm] = runComplexGaussian(smRe, smIm, 1.0);
        }
      } else if (struct) {
        [smRe, smIm] = runComplexGaussian(curRe, curIm, 0.5);
      }
      const axes = computePrincipalAxes(smRe, smIm);
      const outRe = new Float32Array(n);
      const outIm = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const m0 = raw.mags[i];
        if (m0 === 0) { outRe[i] = 0; outIm[i] = 0; continue; }
        const rKey = sameRef ? (dofsMeta[i].ref || '__ALL__') : '__ALL__';
        const axis = axes.get(rKey) || 0;
        const cA = Math.cos(axis), sA = Math.sin(axis);
        const proj = smRe[i] * cA + smIm[i] * sA;
        const targetPh = proj >= 0 ? axis : wrapAngleRad(axis + Math.PI);
        const rawPh = Math.atan2(raw.im[i], raw.re[i]);
        const outPh = lerpAngleRad(rawPh, targetPh, strength);
        const targetMag = keepMag ? m0 : Math.abs(proj);
        const outMag = (1 - strength) * m0 + strength * targetMag;
        outRe[i] = outMag * Math.cos(outPh);
        outIm[i] = outMag * Math.sin(outPh);
      }
      curRe = outRe; curIm = outIm;
    }

    const mags = new Float32Array(n);
    const phases = new Float32Array(n);
    let maxDisp = 0, peakDofIdx = 0;
    for (let k = 0; k < n; k++) {
      const m = Math.hypot(curRe[k], curIm[k]);
      mags[k] = m;
      phases[k] = m > 1e-30 ? Math.atan2(curIm[k], curRe[k]) * RAD2DEG : 0;
      if (m > maxDisp) { maxDisp = m; peakDofIdx = k; }
    }

    const modeShort = {
      axial2phi: '2φ',
      complex_gauss: 'Gauss',
      spatial_real: 'SpReal',
      real_normal: 'Real',
    }[cfg.mode] || 'Clean';

    return {
      ...raw,
      smoothTag: modeShort,
      mags,
      phases,
      re: curRe,
      im: curIm,
      maxDisp,
      peakDofIdx,
    };
  }

  function refreshSmoothedLiveShape() {
    if (!state.rawLiveShape) {
      state.liveShape = null;
      state.rawMpc = 0;
      state.cleanMpc = 0;
      updateSummaryUI();
      renderDofTable();
      return;
    }
    state.rawMpc = computeMPC(state.rawLiveShape.re, state.rawLiveShape.im);
    state.liveShape = applyShapeSmoothing(state.rawLiveShape);
    state.cleanMpc = computeMPC(state.liveShape.re, state.liveShape.im);

    if (state.liveShape.maxDisp > 0 && state.anim.fixedRefDisp === 1e-3) {
      state.anim.fixedRefDisp = state.liveShape.maxDisp;
    }

    updateSummaryUI();
    renderDofTable();
    draw3D();
  }

  function getDisplayShape() {
    if (state.activeShapeIdx >= 0 && state.activeShapeIdx < state.shapes.length) {
      return state.shapes[state.activeShapeIdx];
    }
    return state.liveShape;
  }

  function updateSummaryUI() {
    const sh = getDisplayShape();
    const { xUnit } = getActiveUnits();
    if (!sh) {
      dom.statFreq.textContent = '—';
      dom.statPeakDisp.textContent = '—';
      dom.statSelection.textContent = '—';
      dom.statPeakDof.textContent = '—';
      dom.hudSource.textContent = state.structure ? 'Structure loaded · Load FRFs or Shapes' : 'No data loaded';
      dom.hudPeak.textContent = '—';
      dom.mpcReadout.textContent = 'MPC: —';
      return;
    }

    const peakMeta = sh.dofsMeta ? sh.dofsMeta[sh.peakDofIdx] : null;
    const unit = peakMeta ? peakMeta.unit : '';
    dom.statFreq.textContent = `${sh.freq.toFixed(4)} ${xUnit}`;
    dom.statPeakDisp.textContent = `${fmtEng(sh.maxDisp, 3)}${unit ? ' ' + unit : ''}`;
    dom.statPeakDof.textContent = peakMeta ? peakMeta.dof : '—';

    const cleanSuffix = sh.smoothTag ? ` · ${sh.smoothTag}` : '';

    if (state.activeShapeIdx >= 0) {
      const mpcVal = computeMPC(sh.re, sh.im);
      dom.mpcReadout.textContent = `MPC: ${mpcVal.toFixed(2)}`;
      dom.statSelection.textContent = `Saved #${state.activeShapeIdx + 1}` + (sh.isBand ? ` (${sh.f1.toFixed(2)}–${sh.f2.toFixed(2)})` : '') + cleanSuffix;
      dom.hudSource.textContent = `Saved Shape #${state.activeShapeIdx + 1} · ${sh.freq.toFixed(4)} ${xUnit}${cleanSuffix}`;
      dom.hudSource.className = 'amber';
    } else if (sh.isBand) {
      dom.mpcReadout.textContent = state.smooth.mode !== 'off'
        ? `MPC: ${state.rawMpc.toFixed(2)} → ${state.cleanMpc.toFixed(2)}`
        : `MPC: ${state.rawMpc.toFixed(2)}`;
      dom.statSelection.textContent = `${sh.f1.toFixed(2)}–${sh.f2.toFixed(2)} ${xUnit} (${sh.bins} bins)`;
      dom.hudSource.textContent = `Band [${sh.f1.toFixed(2)}–${sh.f2.toFixed(2)} ${xUnit}] → ${sh.freq.toFixed(4)} ${xUnit} (${sh.sumMethod}${cleanSuffix})`;
      dom.hudSource.className = 'amber';
    } else {
      dom.mpcReadout.textContent = state.smooth.mode !== 'off'
        ? `MPC: ${state.rawMpc.toFixed(2)} → ${state.cleanMpc.toFixed(2)}`
        : `MPC: ${state.rawMpc.toFixed(2)}`;
      dom.statSelection.textContent = `Single Line (bin #${sh.i1})`;
      dom.hudSource.textContent = `Line ${sh.freq.toFixed(4)} ${xUnit} (bin #${sh.i1}${cleanSuffix})`;
      dom.hudSource.className = 'accent';
    }
    dom.hudPeak.textContent = `${fmtEng(sh.maxDisp, 3)}${unit ? ' ' + unit : ''}`;
  }

  // =========================================================================
  // Saved Shape Table Management & Export
  // =========================================================================
  function addCurrentSelectionToShapeTable() {
    if (!state.liveShape) return;
    const s = state.liveShape;
    const copy = {
      ...s,
      mags: new Float32Array(s.mags),
      phases: new Float32Array(s.phases),
      re: new Float32Array(s.re),
      im: new Float32Array(s.im),
      pkFreqs: new Float64Array(s.pkFreqs),
    };
    state.shapes.push(copy);
    renderShapeList();
    drawFrf();
    const { xUnit } = getActiveUnits();
    showToast(`Added shape at ${copy.freq.toFixed(4)} ${xUnit} (${copy.isBand ? 'Band Sum' : 'Single Line'})`);
  }

  function renderShapeList() {
    dom.shapeCount.textContent = String(state.shapes.length);
    dom.btnExportShapes.disabled = state.shapes.length === 0;
    dom.btnClearShapes.disabled = state.shapes.length === 0;

    if (state.shapes.length === 0) {
      dom.shapeList.innerHTML = '<div class="empty-state">Load FRF data, select a single frequency line or drag a band, then click <strong>+ Add to Shape Table</strong>.</div>';
      return;
    }

    const { xUnit, yUnit } = getActiveUnits();
    dom.shapeList.innerHTML = '';
    state.shapes.forEach((sh, idx) => {
      const el = document.createElement('div');
      el.className = 'shape-item' + (state.activeShapeIdx === idx ? ' active' : '');

      const tagClass = sh.imported ? 'imported' : (sh.isBand ? 'band' : '');
      const baseTag = sh.imported
        ? 'Imported'
        : (sh.isBand ? `Band ${sh.f1.toFixed(2)}–${sh.f2.toFixed(2)}` : 'Line');
      const tagText = sh.smoothTag ? `${baseTag} · ${sh.smoothTag}` : baseTag;
      const shUnit = (sh.dofsMeta && sh.dofsMeta[0] && sh.dofsMeta[0].unit) ? sh.dofsMeta[0].unit : yUnit;

      el.innerHTML = `
        <div class="shape-item-top">
          <span class="shape-freq">#${idx + 1} · ${sh.freq.toFixed(4)} ${xUnit}</span>
          <span class="shape-tag ${tagClass}">${tagText}</span>
        </div>
        <div class="shape-item-meta">
          <span>Max: <strong style="color:var(--text-0);font-family:var(--mono);">${fmtEng(sh.maxDisp, 2)}</strong> ${shUnit}</span>
          <input type="text" class="shape-label-input" placeholder="Label (optional)" value="${sh.label.replace(/"/g, '&quot;')}" />
          <div class="shape-actions">
            <button class="btn btn-icon btn-sm" data-act="up" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button class="btn btn-icon btn-sm" data-act="down" title="Move down" ${idx === state.shapes.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="btn btn-icon btn-sm" data-act="del" title="Remove" style="color:var(--red);">✕</button>
          </div>
        </div>
      `;

      const lblInput = el.querySelector('.shape-label-input');
      lblInput.addEventListener('click', (e) => e.stopPropagation());
      lblInput.addEventListener('input', (e) => { sh.label = e.target.value; });

      el.querySelectorAll('button[data-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'del') {
            state.shapes.splice(idx, 1);
            if (state.activeShapeIdx === idx) state.activeShapeIdx = -1;
            else if (state.activeShapeIdx > idx) state.activeShapeIdx--;
          } else if (act === 'up' && idx > 0) {
            [state.shapes[idx - 1], state.shapes[idx]] = [state.shapes[idx], state.shapes[idx - 1]];
            if (state.activeShapeIdx === idx) state.activeShapeIdx = idx - 1;
            else if (state.activeShapeIdx === idx - 1) state.activeShapeIdx = idx;
          } else if (act === 'down' && idx < state.shapes.length - 1) {
            [state.shapes[idx + 1], state.shapes[idx]] = [state.shapes[idx], state.shapes[idx + 1]];
            if (state.activeShapeIdx === idx) state.activeShapeIdx = idx + 1;
            else if (state.activeShapeIdx === idx + 1) state.activeShapeIdx = idx;
          }
          renderShapeList();
          updateSummaryUI();
          renderDofTable();
          drawFrf();
        });
      });

      el.addEventListener('click', () => {
        state.activeShapeIdx = idx;
        rebuildDofMapping();
        renderShapeList();
        updateSummaryUI();
        renderDofTable();
        drawFrf();
      });

      dom.shapeList.appendChild(el);
    });
  }

  function exportShapeTableTxt() {
    if (state.shapes.length === 0) return;
    const shapes = state.shapes;
    const dofsMeta = shapes[0].dofsMeta;
    const nDofs = dofsMeta.length;
    const { xUnit } = getActiveUnits();

    const out = [];
    out.push(`"ME'scope Spreadsheet Shape Table"`);
    out.push(`"Shape Type"\t"ODS"`);
    out.push(`"Data Type"\t"Magnitude"`);

    let rLabel = `"Shape Label"\t""\t""`;
    let rFreqUnit = `"Frequency Units"\t""\t""`;
    let rFreq = `"Shape Frequency"\t""\t""`;
    let rDamp = `"Shape Damping"\t""\t""`;
    let rColHdr = `"Label"\t"DOFs"\t"Units"`;

    for (const sh of shapes) {
      const cleanLbl = (sh.label || '').replace(/"/g, '');
      rLabel += `\t"${cleanLbl}"\t""`;
      rFreqUnit += `\t"${xUnit}"\t""`;
      rFreq += `\t${fmtMEscopeSci(sh.freq)}\t""`;
      rDamp += `\t${fmtMEscopeSci(sh.damping || 0)}\t""`;
      rColHdr += `\t"Magnitude"\t"Phase"`;
    }

    out.push(rLabel, rFreqUnit, rFreq, rDamp, rColHdr);

    for (let k = 0; k < nDofs; k++) {
      const m = dofsMeta[k];
      let row = `"${m.measLabel}"\t"${m.dof}"\t"${m.unit}"`;
      for (const sh of shapes) {
        const mag = k < sh.mags.length ? sh.mags[k] : 0;
        const ph = k < sh.phases.length ? sh.phases[k] : 0;
        row += `\t${fmtMEscopeSci(mag)}\t${fmtMEscopeSci(ph)}`;
      }
      out.push(row);
    }

    const content = out.join('\r\n') + '\r\n';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Shape Table.TXT';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported Shape Table.TXT (${shapes.length} shapes × ${nDofs} DOFs)`);
  }

  // =========================================================================
  // DOF Table Rendering
  // =========================================================================
  function renderDofTable() {
    const sh = getDisplayShape();
    if (!sh || !sh.dofsMeta) {
      dom.dofTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-2);padding:16px;">Load FRF or Shape Table data to inspect DOFs</td></tr>';
      return;
    }

    const q = state.dofFilter.trim().toLowerCase();
    const rows = [];
    for (let k = 0; k < sh.dofsMeta.length; k++) {
      const meta = sh.dofsMeta[k];
      if (state.anim.refFilter !== 'ALL' && meta.ref !== state.anim.refFilter) continue;
      if (q && !meta.dof.toLowerCase().includes(q) && !meta.pointLabel.toLowerCase().includes(q)) continue;
      rows.push({
        k,
        dof: meta.dof,
        mag: sh.mags[k],
        phase: sh.phases[k],
        pkFreq: sh.pkFreqs ? sh.pkFreqs[k] : sh.freq,
      });
    }

    const { key, dir } = state.dofSort;
    rows.sort((a, b) => {
      if (key === 'dof') return dir * a.dof.localeCompare(b.dof);
      return dir * (a[key] - b[key]);
    });

    const limit = Math.min(rows.length, 200);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < limit; i++) {
      const r = rows[i];
      const tr = document.createElement('tr');
      if (r.k === state.selectedDofIdx) tr.className = 'selected';
      tr.innerHTML = `
        <td>${r.dof}</td>
        <td>${fmtEng(r.mag, 3)}</td>
        <td>${r.phase.toFixed(1)}</td>
        <td>${r.pkFreq.toFixed(2)}</td>
      `;
      tr.addEventListener('click', () => {
        state.selectedDofIdx = (state.selectedDofIdx === r.k) ? -1 : r.k;
        dom.selPlotDof.value = String(state.selectedDofIdx);
        renderDofTable();
        drawFrf();
      });
      frag.appendChild(tr);
    }
    dom.dofTableBody.innerHTML = '';
    dom.dofTableBody.appendChild(frag);
  }

  // =========================================================================
  // 3D Structure Viewport
  // =========================================================================
  let projectedPts = [];

  function resizeCanvas(canvas, wrap) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }

  function projectPoint(wx, wy, wz, cx, cy, cz, W, H, baseScale) {
    const { yaw, pitch, zoom, panX, panY, proj } = state.cam;
    const dx = wx - cx;
    const dy = wy - cy;
    const dz = wz - cz;

    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const rx = dx * cyaw - dy * syaw;
    const ry = dx * syaw + dy * cyaw;
    const rz = dz;

    const camX = rx;
    const camY = rz * cp - ry * sp;
    const camZ = ry * cp + rz * sp;

    let scale = baseScale * zoom;
    if (proj === 'persp') {
      const dist = state.structure.radius * 3.4;
      const denom = Math.max(state.structure.radius * 0.2, dist + camZ);
      scale = (scale * dist) / denom;
    }

    const sx = W * 0.5 + panX + camX * scale;
    const sy = H * 0.5 + panY - camY * scale;
    return { sx, sy, depth: camZ, scale };
  }

  function draw3D() {
    const { w: W, h: H, dpr } = resizeCanvas(dom.canvas3d, dom.wrap3d);
    const ctx = dom.canvas3d.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const struct = state.structure;
    dom.emptyCard3d.style.display = struct ? 'none' : 'block';
    if (!struct) {
      drawAxisTriad(ctx, 42, H - 42, 26);
      return;
    }

    const sh = getDisplayShape();
    const { x: cx, y: cy, z: cz } = struct.center;
    const baseScale = (Math.min(W, H) * 0.40) / struct.radius;

    const theta = (state.anim.phaseDeg * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const nPts = struct.points.length;
    const dispX = new Float32Array(nPts);
    const dispY = new Float32Array(nPts);
    const dispZ = new Float32Array(nPts);
    const ptSigned = new Float32Array(nPts);
    const ptPeak = new Float32Array(nPts);
    const ptPhase = new Float32Array(nPts);
    const ptMeasured = new Uint8Array(nPts);
    const ptRefIdx = new Int16Array(nPts).fill(-1);

    let maxPeak = 1e-12;
    let dispScale = 0;

    if (sh && sh.dofsMeta) {
      maxPeak = Math.max(sh.maxDisp, 1e-12);
      const refDisp = state.anim.autoScale ? maxPeak : Math.max(state.anim.fixedRefDisp, 1e-12);
      dispScale = (struct.radius * 0.22 * state.anim.scaleMult) / refDisp;

      const refZones = state.frf ? state.frf.refZones : [];
      for (let k = 0; k < sh.dofsMeta.length; k++) {
        const meta = sh.dofsMeta[k];
        if (state.anim.refFilter !== 'ALL' && meta.ref !== state.anim.refFilter) continue;
        const pts = state.dofToPoints[k];
        if (!pts || pts.length === 0) continue;

        const u = (sh.re[k] * cosT - sh.im[k] * sinT) * meta.sign;
        const m = sh.mags[k];
        const ph = sh.phases[k];
        const rIdx = refZones.indexOf(meta.ref);

        for (let p = 0; p < pts.length; p++) {
          const pi = pts[p];
          ptMeasured[pi] = 1;
          ptRefIdx[pi] = rIdx;
          if (meta.axis === 'X') dispX[pi] += u * dispScale;
          else if (meta.axis === 'Y') dispY[pi] += u * dispScale;
          else dispZ[pi] += u * dispScale;
          ptSigned[pi] = u;
          if (m > ptPeak[pi]) ptPeak[pi] = m;
          ptPhase[pi] = ph;
        }
      }

      if (state.anim.fillUnmeasured) {
        const fillR = Math.max(struct.medianSpacing * 2.5, state.smooth.radius);
        const fillR2 = fillR * fillR;
        const inv2s2 = 1.0 / (2.0 * (fillR * 0.5) * (fillR * 0.5));
        for (let i = 0; i < nPts; i++) {
          if (ptMeasured[i]) continue;
          const pi = struct.points[i];
          let wSum = 0, sx = 0, sy = 0, sz = 0, ss = 0, spk = 0;
          for (let j = 0; j < nPts; j++) {
            if (ptMeasured[j] !== 1) continue;
            const pj = struct.points[j];
            const dx = pi.x - pj.x, dy = pi.y - pj.y, dz = pi.z - pj.z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > fillR2) continue;
            const w = Math.exp(-d2 * inv2s2);
            sx += w * dispX[j];
            sy += w * dispY[j];
            sz += w * dispZ[j];
            ss += w * ptSigned[j];
            spk += w * ptPeak[j];
            wSum += w;
          }
          if (wSum > 0) {
            dispX[i] = sx / wSum;
            dispY[i] = sy / wSum;
            dispZ[i] = sz / wSum;
            ptSigned[i] = ss / wSum;
            ptPeak[i] = spk / wSum;
            ptMeasured[i] = 2;
          }
        }
      }
    }

    const projUndef = new Array(nPts);
    const projDef = new Array(nPts);
    for (let i = 0; i < nPts; i++) {
      const p = struct.points[i];
      if (state.anim.showGhost || state.anim.showVectors) {
        projUndef[i] = projectPoint(p.x, p.y, p.z, cx, cy, cz, W, H, baseScale);
      }
      projDef[i] = projectPoint(
        p.x + dispX[i],
        p.y + dispY[i],
        p.z + dispZ[i],
        cx, cy, cz, W, H, baseScale
      );
    }
    projectedPts = projDef;

    if (state.anim.showGhost) {
      ctx.beginPath();
      for (let i = 0; i < struct.lines.length; i++) {
        const ln = struct.lines[i];
        const a = projUndef[ln.a], b = projUndef[ln.b];
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
      }
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const colorMode = state.anim.colorMode;
    function getPtColor(pi) {
      if (!ptMeasured[pi]) return 'rgba(100, 116, 139, 0.45)';
      if (colorMode === 'disp') return colorSigned(ptSigned[pi] / maxPeak);
      if (colorMode === 'mag') return colorTurbo(ptPeak[pi] / maxPeak);
      if (colorMode === 'phase') return colorPhase(ptPhase[pi]);
      const rIdx = ptRefIdx[pi];
      return rIdx >= 0 ? REF_PALETTE[rIdx % REF_PALETTE.length] : '#64748b';
    }

    const lineOrder = new Array(struct.lines.length);
    for (let i = 0; i < struct.lines.length; i++) {
      const ln = struct.lines[i];
      lineOrder[i] = { i, d: 0.5 * (projDef[ln.a].depth + projDef[ln.b].depth) };
    }
    lineOrder.sort((a, b) => b.d - a.d);

    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let k = 0; k < lineOrder.length; k++) {
      const ln = struct.lines[lineOrder[k].i];
      const pa = projDef[ln.a], pb = projDef[ln.b];
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      if (!sh) {
        ctx.strokeStyle = '#38bdf8';
      } else if (!ptMeasured[ln.a] && !ptMeasured[ln.b]) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      } else if (colorMode === 'disp') {
        ctx.strokeStyle = colorSigned(0.5 * (ptSigned[ln.a] + ptSigned[ln.b]) / maxPeak);
      } else if (colorMode === 'mag') {
        ctx.strokeStyle = colorTurbo(0.5 * (ptPeak[ln.a] + ptPeak[ln.b]) / maxPeak);
      } else {
        ctx.strokeStyle = getPtColor(ptMeasured[ln.a] ? ln.a : ln.b);
      }
      ctx.stroke();
    }

    if (state.anim.showVectors && sh) {
      ctx.beginPath();
      for (let i = 0; i < nPts; i++) {
        if (!ptMeasured[i]) continue;
        const u = projUndef[i], d = projDef[i];
        ctx.moveTo(u.sx, u.sy);
        ctx.lineTo(d.sx, d.sy);
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    if (state.anim.showNodes) {
      for (let i = 0; i < nPts; i++) {
        const pd = projDef[i];
        const isMeas = ptMeasured[i] === 1;
        const r = isMeas ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.arc(pd.sx, pd.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = sh ? getPtColor(i) : '#7dd3fc';
        ctx.fill();
      }
    }

    if (state.selectedDofIdx >= 0 && state.dofToPoints[state.selectedDofIdx]) {
      for (const pi of state.dofToPoints[state.selectedDofIdx]) {
        const pd = projDef[pi];
        if (!pd) continue;
        ctx.beginPath();
        ctx.arc(pd.sx, pd.sy, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 121, 249, 0.35)';
        ctx.fill();
      }
    }
    if (state.hoveredPointIdx >= 0 && projDef[state.hoveredPointIdx]) {
      const pd = projDef[state.hoveredPointIdx];
      ctx.beginPath();
      ctx.arc(pd.sx, pd.sy, 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    drawAxisTriad(ctx, 42, H - 42, 26);
    if (sh) drawColorbar(ctx, W - 26, 18, 12, 130, maxPeak);
  }

  function drawAxisTriad(ctx, ox, oy, len) {
    const { yaw, pitch } = state.cam;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const axes = [
      { label: 'X', v: [1, 0, 0], color: '#f87171' },
      { label: 'Y', v: [0, 1, 0], color: '#34d399' },
      { label: 'Z', v: [0, 0, 1], color: '#38bdf8' },
    ];
    axes.forEach((ax) => {
      const [dx, dy, dz] = ax.v;
      const rx = dx * cyaw - dy * syaw;
      const ry = dx * syaw + dy * cyaw;
      const camX = rx;
      const camY = dz * cp - ry * sp;
      const ex = ox + camX * len;
      const ey = oy - camY * len;

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = ax.color;
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ax.label, ox + camX * (len + 10), oy - camY * (len + 10));
    });
  }

  function drawColorbar(ctx, x, y, w, h, maxPeak) {
    const mode = state.anim.colorMode;
    if (mode === 'ref' && state.frf) {
      const zones = state.frf.refZones;
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      zones.forEach((z, idx) => {
        const yy = y + idx * 16;
        ctx.fillStyle = REF_PALETTE[idx % REF_PALETTE.length];
        ctx.fillRect(x, yy - 4, 10, 10);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(z, x - 6, yy + 1);
      });
      return;
    }

    for (let i = 0; i < h; i++) {
      const t = 1 - i / (h - 1);
      if (mode === 'disp') ctx.fillStyle = colorSigned(t * 2 - 1);
      else if (mode === 'mag') ctx.fillStyle = colorTurbo(t);
      else ctx.fillStyle = colorPhase(t * 360 - 180);
      ctx.fillRect(x, y + i, w, 1.5);
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (mode === 'disp') {
      ctx.fillText('+' + fmtEng(maxPeak, 2), x - 5, y + 4);
      ctx.fillText('0', x - 5, y + h * 0.5);
      ctx.fillText('-' + fmtEng(maxPeak, 2), x - 5, y + h - 4);
    } else if (mode === 'mag') {
      ctx.fillText(fmtEng(maxPeak, 2), x - 5, y + 4);
      ctx.fillText(fmtEng(maxPeak * 0.5, 2), x - 5, y + h * 0.5);
      ctx.fillText('0', x - 5, y + h - 4);
    } else {
      ctx.fillText('+180°', x - 5, y + 4);
      ctx.fillText('0°', x - 5, y + h * 0.5);
      ctx.fillText('-180°', x - 5, y + h - 4);
    }
  }

  // =========================================================================
  // FRF Interactive Canvas Line Chart
  // =========================================================================
  const PAD = { left: 68, right: 20, top: 20, bottom: 38 };

  function frfMapX(freq, plotW) {
    const { xScale, xMin, xMax } = state.plot;
    if (xScale === 'log') {
      const lo = Math.log10(Math.max(xMin, 1e-3));
      const hi = Math.log10(Math.max(xMax, Math.max(xMin, 1e-3) * 1.1));
      const v = Math.log10(Math.max(freq, 1e-6));
      return PAD.left + ((v - lo) / (hi - lo)) * plotW;
    }
    return PAD.left + ((freq - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
  }

  function frfUnmapX(px, plotW) {
    const { xScale, xMin, xMax } = state.plot;
    const t = (px - PAD.left) / Math.max(1, plotW);
    if (xScale === 'log') {
      const lo = Math.log10(Math.max(xMin, 1e-3));
      const hi = Math.log10(Math.max(xMax, Math.max(xMin, 1e-3) * 1.1));
      return Math.pow(10, lo + t * (hi - lo));
    }
    return xMin + t * (xMax - xMin);
  }

  function frfMapY(val, plotH) {
    const { yScale, yMin, yMax } = state.plot;
    if (yScale === 'log') {
      const lo = Math.log10(Math.max(yMin, 1e-12));
      const hi = Math.log10(Math.max(yMax, Math.max(yMin, 1e-12) * 10));
      const v = Math.log10(Math.max(val, 1e-15));
      return PAD.top + (1 - (v - lo) / (hi - lo)) * plotH;
    }
    return PAD.top + (1 - (val - yMin) / Math.max(1e-15, yMax - yMin)) * plotH;
  }

  function niceLinearTicks(min, max, targetCount = 6) {
    const range = max - min;
    if (range <= 0 || !isFinite(range)) return [min];
    const rough = range / targetCount;
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    let step = mag;
    if (norm >= 5) step = 5 * mag;
    else if (norm >= 2) step = 2 * mag;
    const start = Math.ceil(min / step) * step;
    const ticks = [];
    for (let v = start; v <= max + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
      if (ticks.length > 50) break;
    }
    return ticks;
  }

  function niceLogTicks(min, max) {
    const lo = Math.floor(Math.log10(Math.max(min, 1e-12)));
    const hi = Math.ceil(Math.log10(Math.max(max, 1e-11)));
    const major = [];
    const minor = [];
    for (let e = lo; e <= hi; e++) {
      const base = Math.pow(10, e);
      if (base >= min * 0.999 && base <= max * 1.001) major.push(base);
      if (hi - lo <= 4) {
        for (const m of [2, 3, 5]) {
          const v = m * base;
          if (v >= min && v <= max) minor.push(v);
        }
      }
    }
    return { major, minor };
  }

  function freqToNearestBin(f) {
    const frf = state.frf;
    if (!frf) return 0;
    const b = Math.round((f - frf.freqs[0]) / frf.df);
    return Math.max(0, Math.min(frf.nFreqs - 1, b));
  }

  function autoFitY() {
    const frf = state.frf;
    if (!frf) return;
    const iStart = Math.max(0, freqToNearestBin(state.plot.xMin));
    const iEnd = Math.min(frf.nFreqs - 1, freqToNearestBin(state.plot.xMax));
    let mn = Infinity, mx = -Infinity;

    for (let b = iStart; b <= iEnd; b++) {
      if (state.plot.xScale === 'log' && frf.freqs[b] <= 0) continue;
      const vals = [];
      if (state.plot.showMax) vals.push(frf.max[b]);
      if (state.plot.showRms) vals.push(frf.rms[b]);
      if (state.plot.showMean) vals.push(frf.mean[b]);
      if (state.selectedDofIdx >= 0) vals.push(frf.mags[b * frf.nDofs + state.selectedDofIdx]);
      if (vals.length === 0) vals.push(frf.rms[b]);
      for (const v of vals) {
        if (v > mx) mx = v;
        if (v > 0 && v < mn) mn = v;
      }
    }
    if (!isFinite(mx) || mx <= 0) { mn = 1e-7; mx = 1e-2; }

    if (state.plot.yScale === 'log') {
      const hiExp = Math.ceil(Math.log10(mx * 1.4));
      const loExp = Math.max(hiExp - 6, Math.floor(Math.log10(Math.max(mn, 1e-10))));
      state.plot.yMin = Math.pow(10, loExp);
      state.plot.yMax = Math.pow(10, hiExp);
    } else {
      state.plot.yMin = 0;
      state.plot.yMax = mx * 1.12;
    }
    syncAxisInputs();
    drawFrf();
  }

  function syncAxisInputs() {
    dom.inpXMin.value = Number(state.plot.xMin.toPrecision(5));
    dom.inpXMax.value = Number(state.plot.xMax.toPrecision(5));
    dom.inpYMin.value = fmtEng(state.plot.yMin, 2);
    dom.inpYMax.value = fmtEng(state.plot.yMax, 2);
  }

  function drawFrf() {
    const { w: W, h: H, dpr } = resizeCanvas(dom.canvasFrf, dom.wrapFrf);
    const ctx = dom.canvasFrf.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#080c13';
    ctx.fillRect(0, 0, W, H);

    const frf = state.frf;
    if (!frf) {
      ctx.fillStyle = '#64748b';
      ctx.font = '13.5px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Load a ME\'scope FRF Data Block (.TXT) to plot frequency response spectra', W * 0.5, H * 0.5);
      return;
    }

    const plotW = Math.max(40, W - PAD.left - PAD.right);
    const plotH = Math.max(40, H - PAD.top - PAD.bottom);

    ctx.fillStyle = '#0b111d';
    ctx.fillRect(PAD.left, PAD.top, plotW, plotH);

    // X Grid & Ticks
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (state.plot.xScale === 'log') {
      const { major, minor } = niceLogTicks(Math.max(state.plot.xMin, 0.1), state.plot.xMax);
      for (const v of minor) {
        const px = frfMapX(v, plotW);
        ctx.strokeStyle = 'rgba(42, 57, 82, 0.32)';
        ctx.beginPath(); ctx.moveTo(px, PAD.top); ctx.lineTo(px, PAD.top + plotH); ctx.stroke();
      }
      for (const v of major) {
        const px = frfMapX(v, plotW);
        ctx.strokeStyle = 'rgba(59, 81, 117, 0.55)';
        ctx.beginPath(); ctx.moveTo(px, PAD.top); ctx.lineTo(px, PAD.top + plotH); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(fmtEng(v, 2), px, PAD.top + plotH + 6);
      }
    } else {
      const ticks = niceLinearTicks(state.plot.xMin, state.plot.xMax, Math.max(4, Math.floor(plotW / 90)));
      for (const v of ticks) {
        const px = frfMapX(v, plotW);
        ctx.strokeStyle = 'rgba(59, 81, 117, 0.45)';
        ctx.beginPath(); ctx.moveTo(px, PAD.top); ctx.lineTo(px, PAD.top + plotH); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(String(Number(v.toFixed(4))), px, PAD.top + plotH + 6);
      }
    }

    // Y Grid & Ticks
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (state.plot.yScale === 'log') {
      const { major, minor } = niceLogTicks(Math.max(state.plot.yMin, 1e-12), state.plot.yMax);
      for (const v of minor) {
        const py = frfMapY(v, plotH);
        ctx.strokeStyle = 'rgba(42, 57, 82, 0.25)';
        ctx.beginPath(); ctx.moveTo(PAD.left, py); ctx.lineTo(PAD.left + plotW, py); ctx.stroke();
      }
      for (const v of major) {
        const py = frfMapY(v, plotH);
        ctx.strokeStyle = 'rgba(59, 81, 117, 0.5)';
        ctx.beginPath(); ctx.moveTo(PAD.left, py); ctx.lineTo(PAD.left + plotW, py); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(v.toExponential(0), PAD.left - 7, py);
      }
    } else {
      const ticks = niceLinearTicks(state.plot.yMin, state.plot.yMax, Math.max(4, Math.floor(plotH / 42)));
      for (const v of ticks) {
        const py = frfMapY(v, plotH);
        ctx.strokeStyle = 'rgba(59, 81, 117, 0.45)';
        ctx.beginPath(); ctx.moveTo(PAD.left, py); ctx.lineTo(PAD.left + plotW, py); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(fmtEng(v, 2), PAD.left - 7, py);
      }
    }

    // Axis Titles
    ctx.fillStyle = '#8a9bb5';
    ctx.font = '11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Frequency (${frf.xUnit})`, PAD.left + plotW * 0.5, H - 3);

    ctx.save();
    ctx.translate(13, PAD.top + plotH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`Amplitude (${frf.yUnit})`, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD.left, PAD.top, plotW, plotH);
    ctx.clip();

    const startBin = Math.max(0, freqToNearestBin(state.plot.xMin) - 1);
    const endBin = Math.min(frf.nFreqs - 1, freqToNearestBin(state.plot.xMax) + 1);

    function drawCurve(getter, strokeStyle, lineWidth = 1.4) {
      ctx.beginPath();
      let started = false;
      for (let b = startBin; b <= endBin; b++) {
        const f = frf.freqs[b];
        if (state.plot.xScale === 'log' && f <= 0) continue;
        const val = getter(b);
        if (state.plot.yScale === 'log' && val <= 0) {
          started = false;
          continue;
        }
        const px = frfMapX(f, plotW);
        const py = frfMapY(val, plotH);
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    if (state.plot.showCloud) {
      for (const k of frf.sampleIdx) {
        drawCurve((b) => frf.mags[b * frf.nDofs + k], 'rgba(148, 163, 184, 0.16)', 0.9);
      }
    }

    if (state.plot.showMax) drawCurve((b) => frf.max[b], 'rgba(251, 146, 60, 0.8)', 1.25);
    if (state.plot.showMean) drawCurve((b) => frf.mean[b], 'rgba(52, 211, 153, 0.85)', 1.3);
    if (state.plot.showRms) drawCurve((b) => frf.rms[b], '#38bdf8', 1.8);

    if (state.selectedDofIdx >= 0) {
      const k = state.selectedDofIdx;
      drawCurve((b) => frf.mags[b * frf.nDofs + k], '#e879f9', 1.7);
    }

    if (state.selMode === 'line') {
      const fSel = frf.freqs[state.lineBin];
      const sx = frfMapX(fSel, plotW);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, PAD.top);
      ctx.lineTo(sx, PAD.top + plotH);
      ctx.stroke();

      const pyRms = frfMapY(frf.rms[state.lineBin], plotH);
      ctx.beginPath();
      ctx.arc(sx, pyRms, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const tag = `${fSel.toFixed(4)} ${frf.xUnit}`;
      ctx.font = 'bold 11px ui-monospace, monospace';
      const tw = ctx.measureText(tag).width + 10;
      const tx = Math.min(PAD.left + plotW - tw - 4, Math.max(PAD.left + 4, sx - tw * 0.5));
      ctx.fillStyle = 'rgba(2, 132, 199, 0.92)';
      ctx.fillRect(tx, PAD.top + 4, tw, 18);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, tx + tw * 0.5, PAD.top + 13);
    } else {
      const b1 = Math.min(state.bandBin1, state.bandBin2);
      const b2 = Math.max(state.bandBin1, state.bandBin2);
      const x1 = frfMapX(frf.freqs[b1], plotW);
      const x2 = frfMapX(frf.freqs[b2], plotW);
      const bw = Math.max(2, x2 - x1);

      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fillRect(x1, PAD.top, bw, plotH);

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, PAD.top); ctx.lineTo(x1, PAD.top + plotH);
      ctx.moveTo(x2, PAD.top); ctx.lineTo(x2, PAD.top + plotH);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x1 - 3, PAD.top + plotH * 0.5 - 14, 6, 28);
      ctx.fillRect(x2 - 3, PAD.top + plotH * 0.5 - 14, 6, 28);

      if (state.liveShape) {
        const fx = frfMapX(state.liveShape.freq, plotW);
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, PAD.top);
        ctx.lineTo(fx, PAD.top + plotH);
        ctx.stroke();
        ctx.restore();

        const tag = `PkAvg: ${state.liveShape.freq.toFixed(3)} ${frf.xUnit}`;
        ctx.font = 'bold 10.5px ui-monospace, monospace';
        const tw = ctx.measureText(tag).width + 10;
        const tx = Math.min(PAD.left + plotW - tw - 4, Math.max(PAD.left + 4, fx - tw * 0.5));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(tx, PAD.top + 4, tw, 18);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, PAD.top + 4, tw, 18);
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, tx + tw * 0.5, PAD.top + 13);
      }
    }

    state.shapes.forEach((sh, idx) => {
      const mx = frfMapX(sh.freq, plotW);
      if (mx < PAD.left || mx > PAD.left + plotW) return;
      const isAct = state.activeShapeIdx === idx;
      ctx.fillStyle = isAct ? '#34d399' : 'rgba(167, 139, 250, 0.85)';
      ctx.beginPath();
      ctx.moveTo(mx, PAD.top + plotH - 9);
      ctx.lineTo(mx - 5, PAD.top + plotH);
      ctx.lineTo(mx + 5, PAD.top + plotH);
      ctx.closePath();
      ctx.fill();
    });

    if (state.plot.hoverX !== null && state.plot.hoverX >= PAD.left && state.plot.hoverX <= PAD.left + plotW) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(state.plot.hoverX, PAD.top);
      ctx.lineTo(state.plot.hoverX, PAD.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    ctx.strokeStyle = '#2a3952';
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD.left, PAD.top, plotW, plotH);

    const items = [];
    if (state.plot.showRms) items.push({ label: 'RMS', color: '#38bdf8' });
    if (state.plot.showMax) items.push({ label: 'Max', color: '#fb923c' });
    if (state.plot.showMean) items.push({ label: 'Mean', color: '#34d399' });
    if (state.selectedDofIdx >= 0) items.push({ label: frf.dofs[state.selectedDofIdx].dof, color: '#e879f9' });

    if (items.length > 0) {
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      let lx = PAD.left + plotW - 8;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        const tw = ctx.measureText(it.label).width;
        lx -= tw + 18;
        ctx.fillStyle = it.color;
        ctx.fillRect(lx, PAD.top + 11, 10, 3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(it.label, lx + 14, PAD.top + 12.5);
        lx -= 8;
      }
    }
  }

  // =========================================================================
  // Interactions: 3D Viewport
  // =========================================================================
  function init3DInteractions() {
    let dragMode = null;
    let lastX = 0, lastY = 0;
    let downX = 0, downY = 0;

    dom.canvas3d.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.canvas3d.addEventListener('mousedown', (e) => {
      dragMode = (e.button === 2 || e.shiftKey || e.button === 1) ? 'pan' : 'rotate';
      lastX = downX = e.clientX;
      lastY = downY = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragMode) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (dragMode === 'rotate') {
        state.cam.yaw += dx * 0.008;
        state.cam.pitch = Math.max(-Math.PI * 0.495, Math.min(Math.PI * 0.495, state.cam.pitch + dy * 0.008));
      } else {
        state.cam.panX += dx;
        state.cam.panY += dy;
      }
      if (!state.anim.playing) draw3D();
    });

    window.addEventListener('mouseup', (e) => {
      if (!dragMode) return;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      dragMode = null;
      if (moved < 4 && state.hoveredPointIdx >= 0) {
        const dofIdx = state.pointToDof.get(state.hoveredPointIdx);
        if (dofIdx !== undefined) {
          state.selectedDofIdx = (state.selectedDofIdx === dofIdx) ? -1 : dofIdx;
          dom.selPlotDof.value = String(state.selectedDofIdx);
          renderDofTable();
          drawFrf();
        }
      }
    });

    dom.canvas3d.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0014);
      state.cam.zoom = Math.max(0.15, Math.min(18, state.cam.zoom * factor));
      if (!state.anim.playing) draw3D();
    }, { passive: false });

    dom.canvas3d.addEventListener('mousemove', (e) => {
      if (dragMode || !state.structure || projectedPts.length === 0) {
        dom.tip3d.style.display = 'none';
        return;
      }
      const rect = dom.canvas3d.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let bestIdx = -1, bestDist = 11;
      for (let i = 0; i < projectedPts.length; i++) {
        const p = projectedPts[i];
        const d = Math.hypot(p.sx - mx, p.sy - my);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      state.hoveredPointIdx = bestIdx;

      if (bestIdx >= 0) {
        const pt = state.structure.points[bestIdx];
        const dofIdx = state.pointToDof.get(bestIdx);
        const sh = getDisplayShape();
        let html = `<strong>${pt.id}</strong> (Label ${pt.label})<br/><span class="t-sub">XYZ: (${pt.x}, ${pt.y}, ${pt.z})</span>`;
        if (dofIdx !== undefined && sh) {
          const meta = sh.dofsMeta[dofIdx];
          html += `<br/>DOF: <strong style="color:var(--accent);">${meta.dof}</strong>`;
          html += `<br/><span class="t-sub">Mag: ${fmtEng(sh.mags[dofIdx], 3)} ${meta.unit} · φ: ${sh.phases[dofIdx].toFixed(1)}°</span>`;
        } else {
          html += `<br/><span class="t-sub">Unmeasured point</span>`;
        }
        dom.tip3d.innerHTML = html;
        dom.tip3d.style.display = 'block';
        dom.tip3d.style.left = Math.min(rect.width - 190, mx + 14) + 'px';
        dom.tip3d.style.top = Math.max(8, my - 10) + 'px';
      } else {
        dom.tip3d.style.display = 'none';
      }
    });

    dom.canvas3d.addEventListener('mouseleave', () => {
      state.hoveredPointIdx = -1;
      dom.tip3d.style.display = 'none';
    });
  }

  // =========================================================================
  // Interactions: FRF Plot
  // =========================================================================
  function initFrfInteractions() {
    let frfDrag = null;
    let dragAnchorBin = 0;
    let origB1 = 0, origB2 = 0;

    function getPlotMetrics(e) {
      const rect = dom.canvasFrf.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const plotW = Math.max(40, rect.width - PAD.left - PAD.right);
      const plotH = Math.max(40, rect.height - PAD.top - PAD.bottom);
      return { rect, mx, my, plotW, plotH };
    }

    function hitBandZone(mx, plotW) {
      if (!state.frf || state.selMode !== 'band') return null;
      const b1 = Math.min(state.bandBin1, state.bandBin2);
      const b2 = Math.max(state.bandBin1, state.bandBin2);
      const x1 = frfMapX(state.frf.freqs[b1], plotW);
      const x2 = frfMapX(state.frf.freqs[b2], plotW);
      if (Math.abs(mx - x1) <= 8) return 'band-left';
      if (Math.abs(mx - x2) <= 8) return 'band-right';
      if (mx > x1 + 8 && mx < x2 - 8) return 'band-move';
      return 'band-new';
    }

    dom.canvasFrf.addEventListener('mousedown', (e) => {
      if (!state.frf || e.button !== 0) return;
      const { mx, my, plotW, plotH } = getPlotMetrics(e);
      if (mx < PAD.left || mx > PAD.left + plotW || my < PAD.top || my > PAD.top + plotH) return;

      if (state.activeShapeIdx !== -1) {
        state.activeShapeIdx = -1;
        renderShapeList();
      }

      const bin = freqToNearestBin(frfUnmapX(mx, plotW));
      if (state.selMode === 'line') {
        frfDrag = 'line';
        setLineBin(bin);
      } else {
        const zone = hitBandZone(mx, plotW);
        frfDrag = zone;
        dragAnchorBin = bin;
        origB1 = Math.min(state.bandBin1, state.bandBin2);
        origB2 = Math.max(state.bandBin1, state.bandBin2);
        if (zone === 'band-new') setBandBins(bin, bin);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!frfDrag || !state.frf) return;
      const { mx, plotW } = getPlotMetrics(e);
      const bin = freqToNearestBin(frfUnmapX(mx, plotW));

      if (frfDrag === 'line') {
        setLineBin(bin);
      } else if (frfDrag === 'band-new') {
        setBandBins(dragAnchorBin, bin);
      } else if (frfDrag === 'band-left') {
        setBandBins(Math.min(bin, origB2), origB2);
      } else if (frfDrag === 'band-right') {
        setBandBins(origB1, Math.max(bin, origB1));
      } else if (frfDrag === 'band-move') {
        const shift = bin - dragAnchorBin;
        const span = origB2 - origB1;
        const nb1 = Math.max(0, Math.min(state.frf.nFreqs - 1 - span, origB1 + shift));
        setBandBins(nb1, nb1 + span);
      }
    });

    window.addEventListener('mouseup', () => { frfDrag = null; });

    dom.canvasFrf.addEventListener('mousemove', (e) => {
      if (!state.frf) return;
      const { rect, mx, my, plotW, plotH } = getPlotMetrics(e);
      if (mx < PAD.left || mx > PAD.left + plotW || my < PAD.top || my > PAD.top + plotH) {
        state.plot.hoverX = null;
        dom.tipFrf.style.display = 'none';
        dom.canvasFrf.style.cursor = 'default';
        drawFrf();
        return;
      }

      if (!frfDrag) {
        if (state.selMode === 'band') {
          const z = hitBandZone(mx, plotW);
          dom.canvasFrf.style.cursor = (z === 'band-left' || z === 'band-right') ? 'ew-resize' : (z === 'band-move' ? 'grab' : 'crosshair');
        } else {
          dom.canvasFrf.style.cursor = 'crosshair';
        }
      }

      state.plot.hoverX = mx;
      const bin = freqToNearestBin(frfUnmapX(mx, plotW));
      const f = state.frf.freqs[bin];
      const u = state.frf.yUnit;
      let html = `<strong>${f.toFixed(4)} ${state.frf.xUnit}</strong> <span class="t-sub">(bin #${bin})</span>`;
      html += `<br/><span style="color:#38bdf8;">RMS:</span> ${fmtEng(state.frf.rms[bin], 3)} ${u}`;
      html += `<br/><span style="color:#fb923c;">Max:</span> ${fmtEng(state.frf.max[bin], 3)} ${u}`;
      if (state.selectedDofIdx >= 0) {
        const k = state.selectedDofIdx;
        const m = state.frf.mags[bin * state.frf.nDofs + k];
        const ph = state.frf.phases[bin * state.frf.nDofs + k];
        html += `<br/><span style="color:#e879f9;">${state.frf.dofs[k].dof}:</span> ${fmtEng(m, 3)} ${u} ∠${ph.toFixed(1)}°`;
      }
      dom.tipFrf.innerHTML = html;
      dom.tipFrf.style.display = 'block';
      dom.tipFrf.style.left = Math.min(rect.width - 195, mx + 14) + 'px';
      dom.tipFrf.style.top = Math.max(8, my - 16) + 'px';
      drawFrf();
    });

    dom.canvasFrf.addEventListener('mouseleave', () => {
      state.plot.hoverX = null;
      dom.tipFrf.style.display = 'none';
      drawFrf();
    });

    dom.canvasFrf.addEventListener('wheel', (e) => {
      if (!state.frf) return;
      e.preventDefault();
      const { mx, plotW } = getPlotMetrics(e);
      const maxF = state.frf.freqs[state.frf.nFreqs - 1];
      const fCursor = frfUnmapX(mx, plotW);
      const factor = e.deltaY > 0 ? 1.2 : 1 / 1.2;

      if (state.plot.xScale === 'log') {
        const minPos = Math.max(state.frf.df, 1e-3);
        const lo = Math.log10(Math.max(state.plot.xMin, minPos));
        const hi = Math.log10(state.plot.xMax);
        const lc = Math.log10(Math.max(fCursor, minPos));
        const nLo = Math.max(Math.log10(minPos), lc - (lc - lo) * factor);
        const nHi = Math.min(Math.log10(maxF), lc + (hi - lc) * factor);
        if (nHi - nLo > 0.05) {
          state.plot.xMin = Math.pow(10, nLo);
          state.plot.xMax = Math.pow(10, nHi);
        }
      } else {
        const nMin = Math.max(0, fCursor - (fCursor - state.plot.xMin) * factor);
        const nMax = Math.min(maxF, fCursor + (state.plot.xMax - fCursor) * factor);
        if (nMax - nMin >= state.frf.df * 4) {
          state.plot.xMin = nMin;
          state.plot.xMax = nMax;
        }
      }
      syncAxisInputs();
      drawFrf();
    }, { passive: false });

    dom.canvasFrf.addEventListener('dblclick', () => {
      if (!state.frf) return;
      state.plot.xMin = state.plot.xScale === 'log' ? Math.max(state.frf.df, 1e-3) : state.frf.freqs[0];
      state.plot.xMax = state.frf.freqs[state.frf.nFreqs - 1];
      autoFitY();
    });
  }

  function setLineBin(bin) {
    if (!state.frf) return;
    state.lineBin = Math.max(0, Math.min(state.frf.nFreqs - 1, bin));
    dom.inpLineFreq.value = state.frf.freqs[state.lineBin].toFixed(4);
    computeLiveShape();
    drawFrf();
  }

  function setBandBins(b1, b2) {
    if (!state.frf) return;
    const lo = Math.max(0, Math.min(state.frf.nFreqs - 1, Math.min(b1, b2)));
    const hi = Math.max(0, Math.min(state.frf.nFreqs - 1, Math.max(b1, b2)));
    state.bandBin1 = lo;
    state.bandBin2 = hi;
    dom.inpBandF1.value = state.frf.freqs[lo].toFixed(4);
    dom.inpBandF2.value = state.frf.freqs[hi].toFixed(4);
    computeLiveShape();
    drawFrf();
  }

  // =========================================================================
  // File Loading & Drag-and-Drop (100% Client-Side; No Default Auto-Load)
  // =========================================================================
  async function loadStructureFromText(text, filename = 'Structure.TXT') {
    dom.pillStructure.classList.add('loading');
    try {
      state.structure = parseStructureText(text);
      dom.pillStructure.classList.remove('loading');
      dom.pillStructure.classList.add('loaded');
      dom.metaStructure.textContent = `${state.structure.points.length} pts · ${state.structure.lines.length} lines`;
      calibrateSmoothingRadius(state.structure.medianSpacing);
      rebuildDofMapping();
      refreshSmoothedLiveShape();
      draw3D();
      showToast(`Loaded ${filename}: ${state.structure.points.length} points, ${state.structure.lines.length} lines`);
    } catch (err) {
      dom.pillStructure.classList.remove('loading');
      showToast('Structure parse error: ' + err.message, 4500);
      console.error(err);
    }
  }

  async function loadFrfFromText(text, filename = 'FRFs.TXT') {
    dom.pillFrf.classList.add('loading');
    dom.metaFrf.textContent = 'Parsing...';
    setProgress(10);
    try {
      state.frf = await parseFrfText(text, (p) => setProgress(p));
      setProgress(100);
      dom.pillFrf.classList.remove('loading');
      dom.pillFrf.classList.add('loaded');
      dom.metaFrf.textContent = `${state.frf.nDofs} DOFs · ${state.frf.nFreqs} bins`;
      dom.btnAddShape.disabled = false;

      const minF = state.frf.freqs[0];
      const maxF = state.frf.freqs[state.frf.nFreqs - 1];

      // Auto-select strongest RMS peak (excluding DC bin 0) as initial line & band
      let bestBin = Math.min(1, state.frf.nFreqs - 1);
      let bestRms = -1;
      for (let b = 1; b < state.frf.nFreqs; b++) {
        if (state.frf.rms[b] > bestRms) { bestRms = state.frf.rms[b]; bestBin = b; }
      }

      // Dynamic zoom preset labels based on loaded frequency span
      const lowF = Number((maxF * 0.1).toPrecision(2));
      const midF = Number((maxF * 0.25).toPrecision(2));
      dom.btnZoomLow.textContent = `0–${lowF}`;
      dom.btnZoomMid.textContent = `0–${midF}`;
      dom.btnZoomFull.textContent = 'Full';

      state.plot.xMin = state.plot.xScale === 'log' ? Math.max(state.frf.df, 1e-3) : minF;
      state.plot.xMax = maxF;
      dom.inpLineFreq.step = String(state.frf.df);
      dom.inpBandF1.step = String(state.frf.df);
      dom.inpBandF2.step = String(state.frf.df);

      syncUnitLabels();
      populateDropdowns();
      rebuildDofMapping();
      setLineBin(bestBin);
      setBandBins(Math.max(1, bestBin - 2), Math.min(state.frf.nFreqs - 1, bestBin + 2));
      autoFitY();
      showToast(`Loaded ${filename}: ${state.frf.nDofs} DOFs × ${state.frf.nFreqs} bins`);
    } catch (err) {
      setProgress(100);
      dom.pillFrf.classList.remove('loading');
      dom.metaFrf.textContent = 'Error';
      showToast('FRF parse error: ' + err.message, 4500);
      console.error(err);
    }
  }

  function loadShapeTableFromText(text, filename = 'Shape Table.TXT') {
    try {
      const imported = parseShapeTableText(text);
      state.shapes.push(...imported);
      dom.pillShapes.classList.add('loaded');
      dom.metaShapes.textContent = `+${imported.length} imported`;
      if (!state.frf && state.shapes.length > 0) {
        state.activeShapeIdx = 0;
        syncUnitLabels();
        rebuildDofMapping();
        updateSummaryUI();
        renderDofTable();
      }
      renderShapeList();
      drawFrf();
      showToast(`Imported ${imported.length} shapes from ${filename}`);
    } catch (err) {
      showToast('Shape Table parse error: ' + err.message, 4500);
      console.error(err);
    }
  }

  async function handleDroppedOrSelectedFile(file) {
    const text = await file.text();
    const firstLine = text.slice(0, 220);
    if (firstLine.includes('Spreadsheet Structure')) {
      await loadStructureFromText(text, file.name);
    } else if (firstLine.includes('Spreadsheet Data Block')) {
      await loadFrfFromText(text, file.name);
    } else if (firstLine.includes('Spreadsheet Shape Table')) {
      loadShapeTableFromText(text, file.name);
    } else {
      showToast(`Unrecognized ME'scope file: ${file.name}`, 4000);
    }
  }

  // =========================================================================
  // UI Wiring
  // =========================================================================
  function initUI() {
    dom.inputStructure.addEventListener('change', async (e) => {
      if (e.target.files[0]) await loadStructureFromText(await e.target.files[0].text(), e.target.files[0].name);
      e.target.value = '';
    });
    dom.inputFrf.addEventListener('change', async (e) => {
      if (e.target.files[0]) await loadFrfFromText(await e.target.files[0].text(), e.target.files[0].name);
      e.target.value = '';
    });
    dom.inputShapes.addEventListener('change', async (e) => {
      if (e.target.files[0]) loadShapeTableFromText(await e.target.files[0].text(), e.target.files[0].name);
      e.target.value = '';
    });
    dom.inputMulti.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) await handleDroppedOrSelectedFile(f);
      e.target.value = '';
    });

    // Empty-state quick buttons
    dom.btnEmptyLoadMulti.addEventListener('click', () => dom.inputMulti.click());
    dom.btnEmptyLoadStruct.addEventListener('click', () => dom.inputStructure.click());
    dom.btnEmptyLoadFrf.addEventListener('click', () => dom.inputFrf.click());

    // Window drag-and-drop
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => { e.preventDefault(); dragCounter++; dom.dropOverlay.classList.add('visible'); });
    window.addEventListener('dragleave', (e) => { e.preventDefault(); dragCounter--; if (dragCounter <= 0) { dragCounter = 0; dom.dropOverlay.classList.remove('visible'); } });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragCounter = 0;
      dom.dropOverlay.classList.remove('visible');
      const files = Array.from(e.dataTransfer.files || []);
      for (const f of files) await handleDroppedOrSelectedFile(f);
    });

    // Horizontal splitter
    let splitting = false;
    dom.hSplitter.addEventListener('mousedown', () => { splitting = true; });
    window.addEventListener('mousemove', (e) => {
      if (!splitting) return;
      const rect = dom.leftCol.getBoundingClientRect();
      const pct = Math.max(22, Math.min(78, ((e.clientY - rect.top) / rect.height) * 100));
      dom.leftCol.style.gridTemplateRows = `${pct.toFixed(1)}% 6px 1fr`;
      draw3D();
      drawFrf();
    });
    window.addEventListener('mouseup', () => { splitting = false; });

    // 3D Camera presets
    dom.viewPresets.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.viewPresets.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const v = btn.dataset.view;
        state.cam.panX = 0; state.cam.panY = 0;
        if (v === 'iso') { state.cam.yaw = -0.68; state.cam.pitch = 0.48; }
        else if (v === 'top') { state.cam.yaw = 0; state.cam.pitch = Math.PI * 0.495; }
        else if (v === 'front') { state.cam.yaw = 0; state.cam.pitch = 0.04; }
        else if (v === 'side') { state.cam.yaw = -Math.PI * 0.5; state.cam.pitch = 0.04; }
        draw3D();
      });
    });

    dom.projMode.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.projMode.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.cam.proj = btn.dataset.proj;
        draw3D();
      });
    });

    dom.btnResetCam.addEventListener('click', () => {
      state.cam = { yaw: -0.68, pitch: 0.48, zoom: 1.28, panX: 0, panY: 0, proj: state.cam.proj };
      draw3D();
    });

    dom.selColorMode.addEventListener('change', (e) => { state.anim.colorMode = e.target.value; draw3D(); });
    dom.selRefFilter.addEventListener('change', (e) => { state.anim.refFilter = e.target.value; renderDofTable(); draw3D(); });
    dom.chkGhost.addEventListener('change', (e) => { state.anim.showGhost = e.target.checked; draw3D(); });
    dom.chkNodes.addEventListener('change', (e) => { state.anim.showNodes = e.target.checked; draw3D(); });
    dom.chkVectors.addEventListener('change', (e) => { state.anim.showVectors = e.target.checked; draw3D(); });
    dom.chkFillUnmeas.addEventListener('change', (e) => { state.anim.fillUnmeasured = e.target.checked; draw3D(); });

    // Animation controls
    dom.btnPlayPause.addEventListener('click', () => {
      state.anim.playing = !state.anim.playing;
      dom.btnPlayPause.textContent = state.anim.playing ? '⏸ Pause' : '▶ Play';
    });
    dom.btnStepBack.addEventListener('click', () => {
      state.anim.playing = false;
      dom.btnPlayPause.textContent = '▶ Play';
      state.anim.phaseDeg = (state.anim.phaseDeg - 15 + 360) % 360;
      syncPhaseUI();
      draw3D();
    });
    dom.btnStepFwd.addEventListener('click', () => {
      state.anim.playing = false;
      dom.btnPlayPause.textContent = '▶ Play';
      state.anim.phaseDeg = (state.anim.phaseDeg + 15) % 360;
      syncPhaseUI();
      draw3D();
    });
    dom.rngPhase.addEventListener('input', (e) => {
      state.anim.playing = false;
      dom.btnPlayPause.textContent = '▶ Play';
      state.anim.phaseDeg = parseFloat(e.target.value);
      syncPhaseUI();
      draw3D();
    });
    dom.rngSpeed.addEventListener('input', (e) => {
      state.anim.speedHz = parseFloat(e.target.value);
      dom.valSpeed.textContent = state.anim.speedHz.toFixed(1) + ' Hz';
    });
    dom.rngScale.addEventListener('input', (e) => {
      state.anim.scaleMult = parseFloat(e.target.value);
      dom.valScale.textContent = state.anim.scaleMult.toFixed(1) + '×';
      draw3D();
    });
    dom.chkAutoScale.addEventListener('change', (e) => {
      state.anim.autoScale = e.target.checked;
      const sh = getDisplayShape();
      if (!state.anim.autoScale && sh && sh.maxDisp > 0) {
        state.anim.fixedRefDisp = sh.maxDisp;
      }
      draw3D();
    });

    // FRF Selection Mode
    dom.selModeToggle.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.selModeToggle.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.selMode = btn.dataset.mode;
        dom.lineInputGroup.style.display = state.selMode === 'line' ? 'inline-flex' : 'none';
        dom.bandInputGroup.style.display = state.selMode === 'band' ? 'inline-flex' : 'none';
        state.activeShapeIdx = -1;
        renderShapeList();
        computeLiveShape();
        drawFrf();
      });
    });

    dom.inpLineFreq.addEventListener('change', (e) => {
      const f = parseFloat(e.target.value);
      if (isFinite(f)) {
        state.activeShapeIdx = -1;
        renderShapeList();
        setLineBin(freqToNearestBin(f));
      }
    });
    dom.btnPrevBin.addEventListener('click', () => { state.activeShapeIdx = -1; renderShapeList(); setLineBin(state.lineBin - 1); });
    dom.btnNextBin.addEventListener('click', () => { state.activeShapeIdx = -1; renderShapeList(); setLineBin(state.lineBin + 1); });

    dom.inpBandF1.addEventListener('change', () => {
      const f1 = parseFloat(dom.inpBandF1.value), f2 = parseFloat(dom.inpBandF2.value);
      if (isFinite(f1) && isFinite(f2)) {
        state.activeShapeIdx = -1;
        renderShapeList();
        setBandBins(freqToNearestBin(f1), freqToNearestBin(f2));
      }
    });
    dom.inpBandF2.addEventListener('change', () => {
      const f1 = parseFloat(dom.inpBandF1.value), f2 = parseFloat(dom.inpBandF2.value);
      if (isFinite(f1) && isFinite(f2)) {
        state.activeShapeIdx = -1;
        renderShapeList();
        setBandBins(freqToNearestBin(f1), freqToNearestBin(f2));
      }
    });

    // Axis scale toggles & limit inputs
    dom.xScaleToggle.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.xScaleToggle.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.plot.xScale = btn.dataset.scale;
        if (state.plot.xScale === 'log' && state.plot.xMin <= 0) {
          state.plot.xMin = state.frf ? Math.max(state.frf.df, 1e-3) : 0.1;
        }
        syncAxisInputs();
        drawFrf();
      });
    });

    dom.yScaleToggle.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.yScaleToggle.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.plot.yScale = btn.dataset.scale;
        autoFitY();
      });
    });

    function applyXInputs() {
      let x1 = parseFloat(dom.inpXMin.value);
      let x2 = parseFloat(dom.inpXMax.value);
      if (!isFinite(x1) || !isFinite(x2) || x2 <= x1) return;
      if (state.plot.xScale === 'log' && x1 <= 0) x1 = state.frf ? Math.max(state.frf.df, 1e-3) : 0.1;
      state.plot.xMin = x1;
      state.plot.xMax = x2;
      syncAxisInputs();
      drawFrf();
    }
    dom.inpXMin.addEventListener('change', applyXInputs);
    dom.inpXMax.addEventListener('change', applyXInputs);

    function applyYInputs() {
      let y1 = parseFloat(dom.inpYMin.value);
      let y2 = parseFloat(dom.inpYMax.value);
      if (!isFinite(y1) || !isFinite(y2) || y2 <= y1) return;
      if (state.plot.yScale === 'log' && y1 <= 0) y1 = 1e-10;
      state.plot.yMin = y1;
      state.plot.yMax = y2;
      syncAxisInputs();
      drawFrf();
    }
    dom.inpYMin.addEventListener('change', applyYInputs);
    dom.inpYMax.addEventListener('change', applyYInputs);

    dom.btnAutoX.addEventListener('click', () => {
      if (!state.frf) return;
      state.plot.xMin = state.plot.xScale === 'log' ? Math.max(state.frf.df, 1e-3) : state.frf.freqs[0];
      state.plot.xMax = state.frf.freqs[state.frf.nFreqs - 1];
      syncAxisInputs();
      drawFrf();
    });
    dom.btnAutoY.addEventListener('click', autoFitY);

    document.querySelectorAll('button[data-xfrac]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state.frf) return;
        const frac = parseFloat(btn.dataset.xfrac);
        const minF = state.frf.freqs[0];
        const maxF = state.frf.freqs[state.frf.nFreqs - 1];
        const targetMax = frac >= 1 ? maxF : Number((maxF * frac).toPrecision(2));
        state.plot.xMin = state.plot.xScale === 'log' ? Math.max(state.frf.df, 1e-3) : minF;
        state.plot.xMax = Math.min(maxF, Math.max(state.plot.xMin + state.frf.df * 4, targetMax));
        autoFitY();
      });
    });

    // Trace toggles
    dom.chkPlotRms.addEventListener('change', (e) => { state.plot.showRms = e.target.checked; drawFrf(); });
    dom.chkPlotMax.addEventListener('change', (e) => { state.plot.showMax = e.target.checked; drawFrf(); });
    dom.chkPlotMean.addEventListener('change', (e) => { state.plot.showMean = e.target.checked; drawFrf(); });
    dom.chkPlotCloud.addEventListener('change', (e) => { state.plot.showCloud = e.target.checked; drawFrf(); });
    dom.selPlotDof.addEventListener('change', (e) => {
      state.selectedDofIdx = parseInt(e.target.value, 10);
      renderDofTable();
      drawFrf();
    });

    // Band computation methods
    dom.selSumMethod.addEventListener('change', (e) => {
      state.sumMethod = e.target.value;
      computeLiveShape();
      drawFrf();
    });
    dom.selFreqMethod.addEventListener('change', (e) => {
      state.freqMethod = e.target.value;
      computeLiveShape();
      drawFrf();
    });

    // Shape Cleanup controls
    function onSmoothChanged() {
      const active = state.smooth.mode !== 'off';
      dom.cleanupParams.style.opacity = active ? '1' : '0.45';
      dom.cleanupParams.style.pointerEvents = active ? 'auto' : 'none';
      if (state.activeShapeIdx !== -1 && state.rawLiveShape) {
        state.activeShapeIdx = -1;
        renderShapeList();
      }
      refreshSmoothedLiveShape();
    }

    dom.selSmoothMode.addEventListener('change', (e) => {
      state.smooth.mode = e.target.value;
      onSmoothChanged();
    });
    dom.rngSmoothRadius.addEventListener('input', (e) => {
      state.smooth.radius = parseFloat(e.target.value);
      dom.valSmoothRadius.textContent = fmtEng(state.smooth.radius, 2);
      onSmoothChanged();
    });
    dom.rngSmoothStrength.addEventListener('input', (e) => {
      state.smooth.strength = parseFloat(e.target.value) / 100;
      dom.valSmoothStrength.textContent = Math.round(state.smooth.strength * 100) + '%';
      onSmoothChanged();
    });
    dom.rngSmoothPasses.addEventListener('input', (e) => {
      state.smooth.passes = parseInt(e.target.value, 10);
      dom.valSmoothPasses.textContent = String(state.smooth.passes);
      onSmoothChanged();
    });
    dom.chkKeepMag.addEventListener('change', (e) => {
      state.smooth.keepMag = e.target.checked;
      onSmoothChanged();
    });
    dom.chkSameRef.addEventListener('change', (e) => {
      state.smooth.sameRef = e.target.checked;
      onSmoothChanged();
    });

    // Shape Table controls
    dom.btnAddShape.addEventListener('click', addCurrentSelectionToShapeTable);
    dom.btnExportShapes.addEventListener('click', exportShapeTableTxt);
    dom.btnAnimateLive.addEventListener('click', () => {
      state.activeShapeIdx = -1;
      rebuildDofMapping();
      renderShapeList();
      updateSummaryUI();
      renderDofTable();
      drawFrf();
    });
    dom.btnClearShapes.addEventListener('click', () => {
      state.shapes = [];
      state.activeShapeIdx = -1;
      renderShapeList();
      updateSummaryUI();
      renderDofTable();
      drawFrf();
    });

    // DOF table search & sort
    dom.inpDofSearch.addEventListener('input', (e) => {
      state.dofFilter = e.target.value;
      renderDofTable();
    });
    document.querySelectorAll('table.dof-table thead th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.dofSort.key === key) state.dofSort.dir *= -1;
        else { state.dofSort.key = key; state.dofSort.dir = key === 'dof' ? 1 : -1; }
        renderDofTable();
      });
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        dom.btnPlayPause.click();
      } else if (e.code === 'ArrowLeft' && state.frf && state.selMode === 'line') {
        e.preventDefault();
        setLineBin(state.lineBin - 1);
      } else if (e.code === 'ArrowRight' && state.frf && state.selMode === 'line') {
        e.preventDefault();
        setLineBin(state.lineBin + 1);
      }
    });

    window.addEventListener('resize', () => { draw3D(); drawFrf(); });
  }

  function syncPhaseUI() {
    const d = Math.round(state.anim.phaseDeg) % 360;
    dom.rngPhase.value = String(d);
    dom.valPhase.textContent = d + '°';
    dom.hudPhase.textContent = d + '°';
  }

  // =========================================================================
  // Main 60fps Animation Loop
  // =========================================================================
  let lastFrame = performance.now();
  function animate(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (state.anim.playing && state.structure) {
      state.anim.phaseDeg = (state.anim.phaseDeg + dt * state.anim.speedHz * 360) % 360;
      syncPhaseUI();
    }
    draw3D();
    requestAnimationFrame(animate);
  }

  // =========================================================================
  // Bootstrap (No default files loaded)
  // =========================================================================
  initUI();
  init3DInteractions();
  initFrfInteractions();
  syncUnitLabels();
  syncAxisInputs();
  draw3D();
  drawFrf();
  requestAnimationFrame(animate);
})();
