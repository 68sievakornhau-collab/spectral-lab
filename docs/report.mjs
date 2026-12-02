import {channels, predict} from './science.mjs';

const finite = Number.isFinite;
const format = value => finite(value) ? Number(value.toPrecision(8)).toString() : '—';
const signed = value => value < 0 ? '− ' + Math.abs(value) : '+ ' + value;
const information = {
  H: ['Abs', 'ความสูงของพีกเหนือเส้นฐานที่จุดกึ่งกลาง'],
  mu: ['nm', 'ความยาวคลื่นที่จุดกึ่งกลางของพีก'],
  sigma: ['nm', 'ส่วนเบี่ยงเบนมาตรฐานที่กำหนดความกว้างของพีก'],
  FWHM: ['nm', 'ความกว้างของพีกที่ครึ่งหนึ่งของความสูง'],
  baseline: ['Abs', 'ค่าการดูดกลืนพื้นหลังที่บวกเข้ากับทั้งสองพีก']
};

function regressionEquation(parameter) {
  if (parameter.method === 'Mean') return 'Mean = ' + parameter.mean;
  const {type, coef, means, scales} = parameter.model;
  let features = channels;
  if (type === 'quadratic') features = [...channels, ...channels.map(key => key + '²')];
  if (type === 'logarithmic' || type === 'power') features = channels.map(key => 'ln(' + key + ')');
  const linear = coef[0] + features.map((feature, i) =>
    ` ${signed(coef[i + 1])} × ((${feature} − (${means[i]})) / ${scales[i]})`).join('');
  return 'ŷ = ' + (type === 'exponential' || type === 'power' ? 'exp(' + linear + ')' : linear);
}

export function concentrationAnalysis(model, spectrum) {
  const calibration = model.calibration;
  const unavailable = 'Concentration unavailable';
  if (!finite(calibration?.slope) || calibration.slope === 0 || !finite(calibration.intercept)) {
    return {value: unavailable, rows: [['สถานะ', 'ไม่พบสัมประสิทธิ์ Standard Curve ที่ใช้คำนวณได้']]};
  }
  const {slope, intercept, wavelengthNm} = calibration;
  const rows = [['Standard Curve', `A = ${slope}c ${signed(intercept)} · c = (A − (${intercept})) / ${slope}`]];
  const standards = model.rows.filter(row => finite(row.concentration) && finite(row.absorbanceAtLambdaMax));
  const levels = standards.map(row => row.concentration);
  const lo = Math.min(...levels), hi = Math.max(...levels);
  const hasRange = levels.length >= 2 && calibration.n === levels.length && hi > lo;
  const wavelengths = [...new Set(standards.map(row => row.lambdaMax).filter(finite))].sort((a,b) => a-b);
  rows.push(['Calibration Range', hasRange ? `${format(lo)}–${format(hi)} mol/L · n = ${levels.length}` : 'ยืนยันช่วงสอบเทียบไม่ได้']);
  const first = spectrum.curve[0].wavelength, last = spectrum.curve.at(-1).wavelength;
  if (!finite(wavelengthNm) || wavelengthNm < first || wavelengthNm > last) {
    rows.push(['สถานะ', finite(wavelengthNm) ? 'ความยาวคลื่นสอบเทียบอยู่นอกช่วงสเปกตรัม' :
      'Standard Curve ไม่ระบุความยาวคลื่นคงที่' +
      (wavelengths.length ? ' · λmax ของแถวฝึกที่บันทึกไว้: ' + wavelengths.join(', ') + ' nm' : '')]);
    return {value: unavailable, rows};
  }
  if (!hasRange) return {value: unavailable, rows: [...rows, ['สถานะ', 'ข้อมูลแถวสอบเทียบไม่ครบ']]};
  if (!standards.every(row => row.lambdaMax === wavelengthNm)) {
    return {value: unavailable, rows: [...rows, ['สถานะ', 'ความยาวคลื่นที่ระบุไม่ตรงกับแถว Standard Curve']]};
  }
  const absorbance = spectrum.baseline + spectrum.peaks.reduce((sum, {H, mu, sigma}) =>
    sum + H * Math.exp(-0.5 * ((wavelengthNm - mu) / sigma) ** 2), 0);
  const value = (absorbance - intercept) / slope;
  rows.push(['Absorbance ที่ใช้', `${format(absorbance)} ที่ ${wavelengthNm} nm`]);
  if (!finite(value)) return {value: unavailable, rows: [...rows, ['สถานะ', 'ผลคำนวณอยู่นอกขอบเขตตัวเลข'] ]};
  rows.push(['สถานะ', value < lo || value > hi ? 'Extrapolation · นอกช่วงสอบเทียบ' : 'อยู่ในช่วงสอบเทียบ']);
  return {value: format(value) + ' mol/L', rows};
}

export function buildReport(capture, stats, spectrum, measuredAt) {
  const {model, selection, measurement} = capture;
  const {mean, sd, n} = stats;
  const params = new Map(model.params.map(parameter => [parameter.key, parameter]));
  const sourceOrder = [1, 2].sort((a,b) => predict(params.get('mu' + a), mean) - predict(params.get('mu' + b), mean));
  const parameterRows = [];
  function addParameter(label, kind, value, sourceKey, formula) {
    const parameter = params.get(sourceKey);
    const [unit, meaning] = information[kind];
    const equation = formula ?? regressionEquation(parameter);
    parameterRows.push({label, kind, value, unit, meaning, equation, sourceKey});
  }
  spectrum.peaks.forEach((peak, index) => {
    for (const key of ['H','mu','sigma']) {
      addParameter(({H:'H',mu:'μ',sigma:'σ'})[key] + (index + 1), key, peak[key], key + sourceOrder[index]);
    }
    addParameter('FWHM' + (index + 1), 'FWHM', 2.35482 * peak.sigma, '', '2.35482 × σ' + (index + 1));
  });
  if (spectrum.hasBaseline) addParameter('Baseline', 'baseline', spectrum.baseline, 'baseline');
  const equation = 'A(λ) = ' + spectrum.baseline + spectrum.peaks.map(({H, mu, sigma}) =>
    ` + ${H} × exp(−0.5 × ((λ − (${mu})) / ${sigma})²)`).join('');
  const concentration = concentrationAnalysis(model, spectrum);
  const first = spectrum.curve[0].wavelength, last = spectrum.curve.at(-1).wavelength;
  const wavelengthDetails = `${first}–${last} nm · Δλ ${spectrum.curve[1].wavelength - first} nm · ${spectrum.curve.length} จุด`;
  const metrics = [
    ['Concentration', concentration.value, 'ความเข้มข้นที่ประมาณจาก Standard Curve ของสาร'],
    ['λmax', format(spectrum.maximum.wavelength) + ' nm', 'ความยาวคลื่นที่สเปกตรัมรวมมีค่าสูงสุด'],
    ['Amax', format(spectrum.maximum.total), 'ค่าการดูดกลืนสูงสุดของสเปกตรัมรวมที่ทำนาย']
  ];
  const rawCounts = model.rgbInputType === 'raw-counts';
  const channelAbsorbance = model.rgbInputType === 'channel-absorbance';
  const sample = [
    ['Selected Substance', selection.compound],
    ['เวลาที่เริ่มวัด', measuredAt.toISOString()],
    ['ระยะเวลาเก็บข้อมูล', (measurement.end - measurement.start) / 1000 + ' s'],
    ['จำนวนเฟรม (N)', n],
    ...channels.map(key => ['Mean ' + key + ' ± Sample SD', format(mean[key]) + ' ± ' + format(sd[key]) + (rawCounts ? ' counts' : '')]),
    ['Regression input', rawCounts ? 'raw-counts · sensor counts' :
      channelAbsorbance ? 'A_R / A_G / A_B · absorbance (ไม่มีหน่วย)' : 'ยังไม่ยืนยันชนิดและหน่วย']
  ];
  const performance = [...params.values()].filter(p => parameterRows.some(row => row.sourceKey === p.key)).map(p => [
    p.key, p.method || p.model?.type || '—', format(p.cvR2), format(p.cvRMSE),
    ['mu1','mu2','sigma1','sigma2'].includes(p.key) ? 'nm' : 'Abs'
  ]);
  const ranges = channels.map(key => {
    const values = model.rows.map(row => row[key]).filter(finite);
    return values.length ? `${key} ${format(Math.min(...values))}–${format(Math.max(...values))}` : `${key} —`;
  }).join(' · ');
  const modelInfo = [
    ['Snapshot', selection.snapshot.id + ' · ' + selection.snapshot.createdAt],
    ['ช่วงฝึก Regression รายช่อง', ranges],
    ['สถานะอินพุต', spectrum.outside.length ? 'Extrapolation · นอกช่วงฝึกในช่อง ' + spectrum.outside.join(', ') :
      'อยู่ในช่วงค่าต่ำสุด–สูงสุดของแต่ละช่อง']
  ];
  const gaussian = parameterRows.map(p => [
    p.label, format(p.value), p.unit, p.sourceKey || '—', p.equation, p.meaning
  ]);
  return {metrics, sample, concentration, gaussian, parameterRows, equation, wavelengthDetails, modelInfo, performance};
}

export function gaussianCsv(report) {
  const headers = ['Parameter','Value','Unit','Source_Model_Key','Equation','Meaning'];
  return [headers, ...report.parameterRows.map(p => [p.label,p.value,p.unit,p.sourceKey,p.equation,p.meaning])]
    .map(row => row.map(value => '"' + String(value).replaceAll('"','""') + '"').join(',')).join('\r\n');
}

export function reportText(report, validationNote) {
  const pairs = rows => rows.map(([label, value]) => label + ' — ' + value).join('\n');
  const table = rows => rows.map(row => row.join('\t')).join('\n');
  return [
    'SPECTRAL LAB · Results Summary',
    pairs(report.metrics),
    'Sample Information\n' + pairs(report.sample),
    'Concentration Analysis\n' + pairs(report.concentration.rows),
    'Gaussian Parameters\n' + table([
      ['Parameter','Value','Unit','Model key','Equation','ความหมาย'], ...report.gaussian
    ]),
    'Spectral Analysis\n' + report.wavelengthDetails + '\n' + report.equation,
    'Model Performance\n' + pairs(report.modelInfo) + '\n' + validationNote + '\n' + table([
      ['Model key','Method','CV R²','CV RMSE','RMSE unit'], ...report.performance
    ])
  ].join('\n\n');
}
