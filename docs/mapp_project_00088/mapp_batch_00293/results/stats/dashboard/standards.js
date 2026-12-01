(() => {
  'use strict';

  const find = (identifier) => document.getElementById(identifier);
  const display = (value) => value == null || value === '' ? 'Not reported' : String(value);
  const plotText = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const levelAxis = 'Nominal mixture level';
  const areaAxis = 'Raw MZmine peak area';
  const storageKey = `standards-review:${location.origin}${location.pathname}`;
  function reviewToken() {
    const fragment = new URLSearchParams(location.hash.slice(1));
    const supplied = fragment.get('review');
    if (supplied !== null) {
      history.replaceState(history.state, '', location.pathname + location.search);
      try { sessionStorage.setItem(storageKey, supplied); } catch {}
      return supplied;
    }
    try { return sessionStorage.getItem(storageKey); } catch { return null; }
  }

  let token = reviewToken();
  if (token) find('run-explorer').remove();
  let version;
  let rows = new Map();
  let originals = new Map();
  const dirty = new Set();
  let busy = false;
  let blocked = false;
  const fields = {feature_id: 'review-feature', evidence: 'review-evidence', weighting: 'review-weighting',
    min_level: 'review-min-level', max_level: 'review-max-level'};

  function warnBeforeLeaving(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  function controls() {
    const locked = busy || blocked || !version;
    find('review-fields').disabled = locked || !rows.has(find('compound-select').value);
    find('review-save').disabled = locked || !dirty.size;
    find('review-fit').disabled = locked || dirty.size > 0;
    if (dirty.size) window.addEventListener('beforeunload', warnBeforeLeaving);
    else window.removeEventListener('beforeunload', warnBeforeLeaving);
  }

  function installSheet(sheet) {
    version = sheet.version;
    originals = new Map(sheet.rows.map(row => [row.qid, row]));
    rows = new Map(sheet.rows.map(row => [row.qid, {...row}]));
    dirty.clear();
  }

  function displayAssignment(compound) {
    const row = rows.get(compound.qid);
    find('review-compound').textContent = `${compound.label} · ${compound.qid}`;
    const feature = find('review-feature');
    feature.replaceChildren(new Option('Unassigned', ''));
    for (const candidate of compound.candidates) feature.add(new Option(`Feature ${candidate.feature_id} · ${candidate.rt} min`, candidate.feature_id));
    if (row?.feature_id && !Array.from(feature.options).some(option => option.value === row.feature_id)) {
      feature.add(new Option(`Unavailable feature ${row.feature_id}`, row.feature_id));
    }
    for (const [field, identifier] of Object.entries(fields)) find(identifier).value = row?.[field] ?? '';
    controls();
  }

  async function request(endpoint, payload) {
    const identifier = Array.from(crypto.getRandomValues(new Uint32Array(4)), number => number.toString(16).padStart(8, '0')).join('');
    const headers = {'Authorization': `Bearer ${token}`, 'X-Request-ID': identifier};
    if (payload) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/api/${endpoint}`, {method: payload ? 'POST' : 'GET', headers, redirect: 'error',
      cache: 'no-store', signal: AbortSignal.timeout(endpoint === 'fit' ? 120000 : 30000), body: payload && JSON.stringify(payload)});
    if (response.headers.get('X-Request-ID') !== identifier) throw new Error('The review service did not confirm this request. Open its printed review link.');
    if (response.status === 401 || response.status === 403) {
      blocked = true;
      token = null;
      try { sessionStorage.removeItem(storageKey); } catch {}
      find('review-directions').hidden = false;
      throw new Error('Review access expired or was denied. Copy any unsaved changes, then open the current review link.');
    }
    const result = await response.json();
    if (response.status === 409) {
      blocked = true;
      throw new Error(`${result.error} Copy any unsaved changes before reopening the current review link.`);
    }
    if (!response.ok) throw new Error(result.error || `Review request failed (HTTP ${response.status}).`);
    return result;
  }

  async function reviewAction(operation) {
    if (blocked || busy) return;
    const status = find('review-status');
    busy = true;
    status.classList.remove('error');
    status.textContent = {open: 'Opening assignment sheet…', save: 'Saving assignment sheet…', fit: 'Fitting saved assignments…'}[operation];
    controls();
    try {
      if (operation === 'fit') {
        const result = await request('fit', {version});
        version = result.version;
        try { await load(); }
        catch (error) { throw new Error(`Fit completed. Report refresh failed. ${error.message}`); }
        status.textContent = 'Fit completed. Showing the refreshed report.';
      } else {
        const payload = operation === 'save' ? {version, rows: Array.from(rows.values())} : undefined;
        installSheet(await request('assignments', payload));
        const compound = compounds[find('compound-select').selectedIndex];
        if (compound) displayAssignment(compound);
        status.textContent = operation === 'save' ? 'Assignments saved. Fit to update the report below.' : 'Viewing the saved assignment sheet.';
      }
    } catch (error) {
      status.classList.add('error');
      status.textContent = error.message;
    } finally {
      busy = false;
      controls();
    }
  }

  for (const [field, identifier] of Object.entries(fields)) {
    find(identifier).addEventListener('input', event => {
      const qid = find('compound-select').value;
      const row = rows.get(qid);
      row[field] = event.target.value;
      const original = originals.get(qid);
      if (Object.keys(fields).some(key => row[key] !== original[key])) dirty.add(qid);
      else dirty.delete(qid);
      find('review-status').classList.remove('error');
      find('review-status').textContent = dirty.size ? `Unsaved assignments for ${dirty.size} compound(s).` : 'No unsaved changes.';
      controls();
    });
  }
  find('review-save').addEventListener('click', () => reviewAction('save'));
  find('review-fit').addEventListener('click', () => reviewAction('fit'));
  let compounds = [];
  find('compound-select').addEventListener('change', () => showCompound(compounds[find('compound-select').selectedIndex]));

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function facts(container, entries) {
    for (const [label, value] of entries) {
      const group = element('div');
      const definition = element('dd');
      definition.append(value instanceof Node ? value : display(value));
      group.append(element('dt', label), definition);
      container.append(group);
    }
  }

  function table(container, columns, rows, empty) {
    if (!rows.length) {
      container.append(element('p', empty, 'note'));
      return;
    }
    const wrapper = element('div', null, 'table-wrap');
    const grid = element('table');
    const header = grid.createTHead().insertRow();
    for (const [, label] of columns) {
      const heading = element('th', label);
      heading.scope = 'col';
      header.append(heading);
    }
    const body = grid.createTBody();
    for (const record of rows) {
      const row = body.insertRow();
      for (const [field] of columns) row.insertCell().textContent = record[field] == null ? '—' : display(record[field]);
    }
    wrapper.append(grid);
    container.append(wrapper);
  }

  function card(container, title) {
    const section = element('section', null, 'card');
    section.append(element('h3', title));
    container.append(section);
    return section;
  }

  function clear(container) {
    for (const chart of container.querySelectorAll('.js-plotly-plot')) window.Plotly.purge(chart);
    container.replaceChildren();
  }

  function chart(container, title, horizontal, vertical, traces, empty) {
    container.append(element('h4', title));
    if (!traces.length || !window.Plotly) {
      container.append(element('p', traces.length ? 'Plotly could not be loaded. Download the report to inspect the plotted values.' : empty, 'note'));
      return;
    }
    const figure = element('div', null, 'plot');
    container.append(figure);
    const layout = {
      margin: {t: 15, r: 15, b: 65, l: 78}, xaxis: {title: horizontal, automargin: true},
      yaxis: {title: vertical, automargin: true}, legend: {orientation: 'h', y: -0.25}, hovermode: 'closest'
    };
    window.Plotly.newPlot(figure, traces, layout, {responsive: true, displaylogo: false}).catch(() => {
      if (figure.isConnected) figure.replaceWith(element('p', 'Chart unavailable. The report download contains the original values.', 'notice error'));
    });
  }

  function observations(rows, field, name) {
    const measured = rows.filter((row) => Number.isFinite(row[field]));
    if (!measured.length) return [];
    return [{type: 'scatter', mode: 'markers', name, x: measured.map((row) => row.level),
      y: measured.map((row) => row[field]), text: measured.map((row) => plotText(row.filename)),
      hovertemplate: '%{text}<br>Level %{x}<br>%{y}<extra></extra>'}];
  }

  function showCandidate(container, candidate) {
    clear(container);
    const evidence = element('dl', null, 'identity-facts facts');
    facts(evidence, [['Feature ID', candidate.feature_id], ['Observed m/z', candidate.mz], ['Retention time (min)', candidate.rt], ['Mass error (ppm)', candidate.ppm_error]]);
    container.append(evidence);
    chart(container, 'Observed standards response', levelAxis, areaAxis, observations(candidate.points, 'area', 'Standard injection'), 'No measured peak areas for this candidate.');
    table(container, [['filename', 'Standard injection'], ['level', levelAxis], ['area', areaAxis]], candidate.points, 'No standards response rows.');
    const traces = candidate.traces.filter((trace) => trace.time.length).map((trace) => ({
      type: 'scatter', mode: trace.time.length === 1 ? 'markers' : 'lines',
      x: trace.time, y: trace.intensity, name: plotText(`${trace.filename} · level ${trace.level}`)
    }));
    chart(container, 'Extracted ion chromatograms', 'Retention time (min)', 'Ion intensity', traces, 'No chromatogram points available for this candidate.');
    for (const trace of candidate.traces) {
      if (!trace.time.length) container.append(element('p', `No scans in the extraction window for ${trace.filename} (level ${trace.level}).`, 'note'));
    }
  }

  function candidates(container, compound) {
    const section = card(container, 'Candidate feature evidence');
    if (!compound.candidates.length) {
      section.append(element('p', 'No candidate features were reported.', 'note'));
      return;
    }
    section.append(element('p', 'Compare raw MZmine peak areas across mixture levels. Extracted ion chromatograms from mzML support identity review only. Selecting a candidate does not approve an assignment.', 'note'));
    const picker = element('select');
    picker.id = 'candidate-select';
    const label = element('label', `Inspect candidate (${compound.candidates.length} available)`);
    label.htmlFor = picker.id;
    const detail = element('div');
    for (const candidate of compound.candidates) {
      const assigned = compound.feature_id === candidate.feature_id;
      const option = new Option(`Feature ${candidate.feature_id} · ${candidate.rt} min${assigned ? ' · assigned' : ''}`, candidate.feature_id, false, assigned);
      picker.add(option);
    }
    section.append(label, picker, detail);
    const render = () => showCandidate(detail, compound.candidates[picker.selectedIndex]);
    picker.addEventListener('change', render);
    render();
  }

  function fittedCharts(section, compound) {
    const model = compound.model;
    section.append(element('p', `Assigned feature ${compound.feature_id}. Peak area = intercept + slope × nominal mixture level.`, 'note'));
    const parameters = element('dl', null, 'identity-facts facts');
    facts(parameters, [['Slope', model.slope], ['Intercept', model.intercept], ['R²', model.r_squared], ['Weighting', model.weighting], ['Minimum fitted level', model.min_level], ['Maximum fitted level', model.max_level]]);
    section.append(parameters);
    const included = compound.calibration.filter((row) => row.included);
    const excluded = compound.calibration.filter((row) => !row.included);
    const levels = [model.min_level, model.max_level];
    const byInclusion = (field) => [...observations(included, field, 'Included'), ...observations(excluded, field, 'Excluded')];
    chart(section, 'Calibration curve', levelAxis, areaAxis, [...byInclusion('area'), {type: 'scatter', mode: 'lines', name: 'Fitted response', x: levels, y: levels.map((level) => model.intercept + model.slope * level)}]);
    chart(section, 'Residuals', levelAxis, 'Observed minus fitted peak area', byInclusion('residual'), 'No residuals reported.');
    chart(section, 'Back-calculated bias', levelAxis, 'Bias (%)', byInclusion('bias_percent'), 'No back-calculated bias reported.');
  }

  function calibration(container, compound) {
    const section = card(container, 'Calibration and diagnostics');
    if (compound.model) fittedCharts(section, compound);
    else section.append(element('p', 'No fitted calibration is available for this compound.', 'notice'));
    if (compound.calibration.length) {
      table(section, [['filename', 'Injection'], ['level', levelAxis], ['area', areaAxis], ['included', 'Included in fit'], ['exclusion', 'Reason for exclusion'], ['residual', 'Residual'], ['back_calculated', 'Back-calculated level'], ['bias_percent', 'Bias (%)']], compound.calibration);
    }
    if (!compound.model && !compound.samples.length) return;
    const estimates = card(container, 'Blank, QC and sample estimates');
    estimates.append(element('p', 'Estimates are relative to the fitted mixture scale. Interpret each estimate with its range flag. A dash denotes an unavailable value.', 'note'));
    const responseTraces = [];
    for (const role of ['sample', 'QC', 'blank']) {
      const rows = compound.samples.filter((row) => row.role === role && Number.isFinite(row.area));
      if (rows.length) responseTraces.push({type: 'scatter', mode: 'markers', name: role,
        x: rows.map((row) => plotText(row.sample_id)), y: rows.map((row) => row.area)});
    }
    chart(estimates, 'Sample, QC and blank responses', 'Injection', areaAxis, responseTraces, 'No measured responses.');
    const quantified = compound.samples.filter((row) => row.role === 'sample' && Number.isFinite(row.estimate));
    chart(estimates, 'Relative amounts across biological samples', 'Sample', levelAxis,
      quantified.length ? [{type: 'scatter', mode: 'markers', name: 'Within fitted range',
        x: quantified.map((row) => plotText(row.sample_id)), y: quantified.map((row) => row.estimate)}] : [],
      'No biological sample has a reportable estimate within the fitted range.');
    table(estimates, [['filename', 'Injection'], ['sample_id', 'Sample ID'], ['role', 'Role'], ['area', areaAxis], ['estimate', 'Estimated nominal level'], ['flag', 'Range or measurement flag']], compound.samples, 'No sample, blank or QC rows were reported.');
  }

  function showCompound(compound) {
    if (!find('review-editor').hidden) displayAssignment(compound);
    const container = find('compound-detail');
    clear(container);
    const heading = element('div', null, 'section-heading');
    heading.append(element('span', 'COMPOUND RECORD', 'eyebrow'), element('h2', compound.label));
    container.append(heading);
    const identity = card(container, 'Identity and assignment');
    const source = element('a', `${compound.qid} · revision ${compound.revision}`);
    source.href = `https://www.wikidata.org/w/index.php?title=${encodeURIComponent(compound.qid)}&oldid=${encodeURIComponent(compound.revision)}`;
    const values = element('dl', null, 'identity-facts facts');
    facts(values, [['Wikidata source', source], ['Molecular formula', compound.formula], ['Mixture', compound.mix], ['Reported [M−H]− m/z', compound.reported_m_minus_h_mz], ['Target adduct', compound.adduct], ['Target m/z', compound.target_mz], ['Status', compound.status], ['Assigned MZmine feature', compound.feature_id ?? 'Unassigned']]);
    identity.append(values);
    if (compound.reason) identity.append(element('p', compound.reason, 'notice'));
    if (compound.evidence) identity.append(element('h4', 'Assignment evidence'), element('p', compound.evidence));
    candidates(container, compound);
    calibration(container, compound);
  }

  async function load() {
    const response = await fetch('../standards/report.json', {cache: 'no-store', signal: AbortSignal.timeout(30000)});
    if (response.status === 404) throw new Error('No standards report has been published for this batch.');
    if (!response.ok) throw new Error(`Standards report request failed (HTTP ${response.status}).`);
    const original = await response.blob();
    const report = JSON.parse(await original.text());
    if (report.schema_version !== 1 || !Array.isArray(report.compounds) || !Array.isArray(report.levels)) throw new Error('Unsupported standards report format.');
    compounds = report.compounds;
    find('batch-facts').replaceChildren();
    find('mapping-content').replaceChildren();
    facts(find('batch-facts'), [['Batch', report.batch], ['Report stage', report.stage], ['Estimate unit', report.unit], ['Compounds', report.compounds.length]]);
    const picker = find('compound-select');
    const selected = picker.value;
    picker.replaceChildren();
    for (const compound of report.compounds) picker.add(new Option(`${compound.label} · ${compound.qid} · ${compound.status}`, compound.qid));
    table(find('mapping-content'), [['filename', 'Standard injection'], ['mix', 'Mixture'], ['level', levelAxis]], report.levels, 'No mapping rows.');
    find('provenance-content').textContent = JSON.stringify(report.provenance, null, 2);
    find('report').hidden = false;
    if (report.compounds.length) {
      picker.disabled = false;
      if (report.compounds.some(compound => compound.qid === selected)) picker.value = selected;
      showCompound(report.compounds[picker.selectedIndex]);
    }
    const download = find('download-report');
    if (download.href) URL.revokeObjectURL(download.href);
    download.href = URL.createObjectURL(original);
    download.hidden = false;
    find('status').textContent = report.compounds.length ? `${report.batch} · ${report.stage} report · ${report.compounds.length} compounds` : 'The report contains no compounds.';
  }

  load().then(() => {
    if (!token) return;
    find('review-directions').hidden = true;
    find('review-editor').hidden = false;
    return reviewAction('open');
  }).catch((error) => {
    find('status').classList.add('error');
    find('status').textContent = error.message;
  });
})();
