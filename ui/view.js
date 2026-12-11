import lines from '../world/lines.it.json' with { type: 'json' };
import presentation from '../config/presentation.json' with { type: 'json' };
import { TREATMENT } from '../world/rooms.js';
import { contractionFrame, drawSigil, sigilScaleForLumen } from './sigil.js';
import { GLASS, mothOpacity, replayCopy } from './replay.js';
import { KEYS } from './storage.js';
import { LIMITE_CODICE } from './limite.js';
import { CORRIDOR_PLATE, PLACEHOLDER, SLOTS } from './innesti.js';
import { RELEASE } from './version.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function mount(root, app, options = {}) {
  const fast = Boolean(options.fast);
  const curves = Boolean(options.curves);
  const copy = replayCopy();

  function codeField() {
    const field = document.createElement('input');
    field.type = 'text';
    field.lang = 'it';
    field.inputMode = 'numeric';
    field.autocomplete = 'off';
    field.maxLength = 8;
    field.enterKeyHint = 'done';
    field.spellcheck = false;
    field.setAttribute('aria-label', 'codice');
    return field;
  }
  const plate = presentation.splashPlates[presentation.splashPlate] || presentation.splashPlates.red;
  const storage = app.storage;
  let mode = 'boot';
  let chain = Promise.resolve();
  let logText = '';
  let reduced = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { /* optional */ }

  root.className = 'stage';
  const corridor = el('img', 'plate corridor');
  corridor.src = 'assets/lastre/corridor-plate-noring.png';
  corridor.alt = '';
  const ticks = el('div', 'ticks hidden');
  const lamps = [];
  for (let i = 0; i < 10; i += 1) {
    const lamp = document.createElement('i');
    ticks.append(lamp);
    lamps.push(lamp);
  }
  const sigilWrap = el('div', 'sigil-slot');
  const sigil = document.createElement('canvas');
  sigil.width = 480;
  sigil.height = 480;
  sigilWrap.append(sigil);
  const splash = el('div', 'splash-layer');
  const splashImg = el('img', 'plate');
  splashImg.src = plate;
  splashImg.alt = '';
  const edition = el('div', 'edition', '// ΣΟΛΟΝ EDITION');
  const splashSigil = el('div', 'sigil-slot splash-sigil');
  const splashCanvas = document.createElement('canvas');
  splashCanvas.width = 480;
  splashCanvas.height = 480;
  splashSigil.append(splashCanvas);
  splash.append(splashImg, splashSigil, edition);
  const terminal = el('div', 'terminal');
  const frame = el('img', 'frame');
  frame.src = 'assets/lastre/clio7-terminal-frame.png';
  frame.alt = '';
  const glass = el('div', 'terminal-glass');
  const log = el('div', 'log');
  const form = document.createElement('form');
  const input = document.createElement('input');
  input.type = 'text';
  input.lang = 'it';
  input.maxLength = 400;
  input.inputMode = 'text';
  input.enterKeyHint = 'send';
  input.autocapitalize = 'sentences';
  input.autocomplete = 'off';
  input.spellcheck = true;
  input.setAttribute('aria-label', 'A bordo');
  const send = el('button', '', '>');
  send.type = 'submit';
  form.append(input, send);
  glass.append(log, form);
  terminal.append(frame, glass);
  const listen = document.createElement('input');
  listen.className = 'listen-only hidden';
  listen.autocomplete = 'off';
  const placeholder = el('aside', 'placeholder hidden', PLACEHOLDER);
  const innestoImg = el('img', 'innesto hidden');
  innestoImg.alt = '';
  const sealInnesto = el('img', 'innesto seal-innesto hidden');
  sealInnesto.alt = '';
  const menu = el('button', 'menu hidden', copy.menu);
  menu.type = 'button';
  const finale = el('div', 'finale hidden');
  const finaleImg = el('img', '');
  finaleImg.alt = '';
  finaleImg.src = 'assets/finale/finale-seq-01.png';
  const finaleText = el('div', 'finale-text');
  const finaleSigil = el('div', 'sigil-slot');
  const finaleCanvas = document.createElement('canvas');
  finaleCanvas.width = 640;
  finaleCanvas.height = 640;
  finaleSigil.append(finaleCanvas);
  finale.append(finaleImg, finaleSigil, sealInnesto, finaleText);
  const system = el('div', 'system hidden');
  const replay = el('div', 'replay hidden');
  const digits = el('div', 'lumen-digits hidden');
  digits.innerHTML = '<span>AEON LUMEN COUNT:</span><strong></strong>';
  root.append(corridor, ticks, sigilWrap, splash, terminal, innestoImg, placeholder, menu, digits, finale, listen, system, replay);

  let phaseAnim = 0;
  let running = true;
  function frameSigils() {
    if (!running) return;
    phaseAnim += 0.08;
    const state = app.getState();
    const lumenScale = sigilScaleForLumen(state.lumen ?? 10);
    if (!splash.classList.contains('hidden')) {
      drawSigil(splashCanvas, { scale: 0.9, amplitude: 1, rain: reduced ? 0 : 0.45, phase: phaseAnim });
    }
    drawSigil(sigil, { scale: lumenScale, amplitude: 0.75 + 0.25 * lumenScale, rain: 0, phase: phaseAnim });
    lamps.forEach((lamp, index) => lamp.classList.toggle('on', index < (state.lumen ?? 0)));
    if (options.digits) {
      digits.classList.remove('hidden');
      digits.querySelector('strong').textContent = String(state.lumen ?? 0);
    }
    requestAnimationFrame(frameSigils);
  }
  requestAnimationFrame(frameSigils);

  let plateToken = 0;
  function probeSlot(key, onOk, onMiss) {
    const token = ++plateToken;
    const probe = new Image();
    probe.onload = () => {
      if (token !== plateToken) return;
      onOk();
    };
    probe.onerror = () => {
      if (token !== plateToken) return;
      onMiss();
    };
    probe.src = SLOTS[key];
  }

  function showInnesto(img, key, mark) {
    img.classList.add('hidden');
    if (mark) mark.classList.remove('hidden');
    probeSlot(key, () => {
      img.src = SLOTS[key];
      img.classList.remove('hidden');
      if (mark) mark.classList.add('hidden');
    }, () => {
      img.removeAttribute('src');
      img.classList.add('hidden');
      if (mark) mark.classList.remove('hidden');
    });
  }

  function setRoom(room) {
    corridor.className = `plate corridor ${TREATMENT[room] || ''}`;
    innestoImg.className = 'innesto hidden';
    placeholder.classList.add('hidden');
    if (room === 'camera') {
      probeSlot('camera', () => {
        corridor.src = SLOTS.camera;
        corridor.classList.add('plate-camera');
      }, () => {
        corridor.src = CORRIDOR_PLATE;
        placeholder.dataset.subject = 'camera';
        placeholder.classList.remove('hidden');
      });
      return;
    }
    corridor.src = CORRIDOR_PLATE;
    if (room === 'plancia') {
      innestoImg.className = 'innesto meret-figure hidden';
      showInnesto(innestoImg, 'meret', placeholder);
      placeholder.dataset.subject = 'meret';
    }
  }

  function showPlay() {
    menu.classList.remove('hidden');
    ticks.classList.remove('hidden');
    splash.classList.add('hidden');
    terminal.classList.remove('hidden');
    corridor.classList.remove('hidden');
    input.classList.remove('hidden');
    send.classList.remove('hidden');
    menu.classList.remove('hidden');
  }

  async function typeLines(list) {
    const pause = fast || reduced ? 0 : 1200;
    const step = fast || reduced ? 0 : 16;
    for (const line of list) {
      if (!line) continue;
      if (pause) await sleep(pause);
      let built = '';
      for (const ch of line) {
        built += ch;
      log.textContent = `${logText}${built}`;
      log.scrollTop = log.scrollHeight;
      if (step) await sleep(step);
    }
    logText = `${logText}${built}\n`;
    log.textContent = logText;
    log.scrollTop = log.scrollHeight;
    }
  }

  function enqueue(job) {
    chain = chain.then(job).catch(() => {});
    return chain;
  }

  async function submit(text) {
    const result = await app.receive(text);
    if (result?.external) return;
    if (result?.neroToggle) {
      root.classList.toggle('nero', app.isNero());
      input.focus();
      return;
    }
    const spoken = String(text ?? '').trim();
    if (spoken) {
      logText = `${logText}${spoken}\n`;
      log.textContent = logText;
    }
    const state = app.getState();
    setRoom(state.room);
    if (result.finale || state.phase === 'final') {
      await playFinale(result.lines || []);
      return;
    }
    await typeLines(result.lines || []);
    input.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    enqueue(() => submit(text));
  });

  listen.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      enqueue(() => submit(listen.value));
      listen.value = '';
    }
  });

  async function playFinale(voiceLines) {
    mode = 'finale';
    terminal.classList.add('hidden');
    splash.classList.add('hidden');
    menu.classList.add('hidden');
    ticks.classList.add('hidden');
    placeholder.classList.add('hidden');
    finale.classList.remove('hidden');
    sealInnesto.className = 'seal-object hidden';
    showInnesto(sealInnesto, 'sigillo', null);
    listen.classList.remove('hidden');
    listen.focus();
    finaleText.textContent = '';
    const pause = fast ? 40 : 900;
    for (const line of voiceLines) {
      finaleText.textContent = line;
      if (pause) await sleep(pause);
    }
    finaleText.textContent = '';
    const duration = reduced ? 1500 : (fast ? 700 : 8000);
    const started = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const frame = contractionFrame(now - started, duration);
        finaleImg.src = `assets/finale/finale-seq-0${frame.plate + 1}.png`;
        drawSigil(finaleCanvas, { scale: frame.scale, amplitude: frame.amplitude, rain: 0, phase: now / 200 });
        if (!frame.done) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    finaleImg.src = 'assets/finale/finale-seq-04.png';
    drawSigil(finaleCanvas, { scale: 0.15, amplitude: 0.08, rain: 0, phase: 0 });
    listen.classList.add('hidden');
    menu.classList.remove('hidden');
    if (app.registryStatus().needsCode) openCode();
    else mode = 'silence';
  }

  function openCode() {
    mode = 'code';
    system.classList.remove('hidden');
    system.replaceChildren();
    const card = el('div', 'card');
    const title = el('h1', '', copy.codice.imposta);
    const hint = el('p', '', copy.codice.lunghezza);
    const again = el('p', '', copy.codice.ripeti);
    const a = document.createElement('input');
    const b = document.createElement('input');
    for (const field of [a, b]) {
      field.inputMode = 'numeric';
      field.autocomplete = 'off';
      field.maxLength = 8;
    }
    const note = el('p', '', '');
    const row = el('div', 'row');
    const go = el('button', '', copy.codice.chiudi);
    go.type = 'button';
    const wipe = el('button', '', copy.codice.cancella);
    wipe.type = 'button';
    row.append(go, wipe);
    card.append(title, hint, a, again, b, note, row);
    system.append(card);
    go.addEventListener('click', () => {
      enqueue(async () => {
        const result = await app.setCode(a.value, b.value);
        if (!result.ok && result.reason === 'format') note.textContent = copy.codice.soloCifre;
        else if (!result.ok) note.textContent = copy.codice.nonCoincide;
        else {
          system.classList.add('hidden');
          mode = 'silence';
        }
        a.value = '';
        b.value = '';
      });
    });
    wipe.addEventListener('click', () => confirmDelete());
  }

  function confirmDelete() {
    const card = el('div', 'card');
    card.append(el('p', '', copy.codice.perso));
    card.append(el('p', '', copy.codice.conferma));
    const row = el('div', 'row');
    const yes = el('button', '', copy.codice.cancella);
    yes.type = 'button';
    const no = el('button', '', copy.menu);
    no.type = 'button';
    row.append(yes, no);
    card.append(row);
    system.replaceChildren(card);
    system.classList.remove('hidden');
    yes.addEventListener('click', () => {
      app.removeRuns(null, true);
      system.classList.add('hidden');
      mode = 'silence';
    });
    no.addEventListener('click', () => {
      if (app.registryStatus().needsCode) openCode();
      else system.classList.add('hidden');
    });
  }

  function openSystem() {
    if (mode === 'finale') return;
    if (mode === 'replay') {
      replay.classList.add('hidden');
      const video = replay.querySelector('video');
      if (video) { video.pause(); video.remove(); }
      mode = app.getState().phase === 'final' ? 'silence' : 'play';
      return;
    }
    system.classList.remove('hidden');
    const card = el('div', 'card');
    card.append(el('p', 'edition-mark', `BETA · ${RELEASE}`));
    card.append(el('p', '', 'Questa è una versione di prova. Qualcosa può rompersi e qualcosa cambierà.'));
    card.append(el('p', '', 'Il registro resta su questo dispositivo e non viene mandato da nessuna parte.'));
    card.append(el('h1', '', copy.menu));
    card.append(el('p', '', 'Il testo della traversata resta su questo dispositivo. Si rilegge nel registro di bordo con un codice scelto da te. Se il codice si perde, il registro non si apre e si può solo cancellare. Non esce dal dispositivo. Lo cancelli solo tu.'));
    card.append(el('p', '', LIMITE_CODICE));
    const row = el('div', 'row');
    const read = el('button', '', copy.codice.leggi);
    read.type = 'button';
    const local = el('button', '', 'Cancella dati locali');
    local.type = 'button';
    const wipe = el('button', '', copy.codice.cancella);
    wipe.type = 'button';
    const change = el('button', '', copy.codice.cambia);
    change.type = 'button';
    row.append(read, change, local, wipe, el('button', '', copy.menu));
    card.append(row);
    system.replaceChildren(card);
    read.addEventListener('click', () => {
      system.classList.add('hidden');
      openReplay();
    });
    local.addEventListener('click', () => {
      app.clearLocal({ transcriptConfirmed: false });
      system.classList.add('hidden');
      // Ripartenza pulita dal primo avvio (preflight e falena).
      window.location.reload();
    });
    wipe.addEventListener('click', () => confirmDelete());
    change.addEventListener('click', () => openChange());
    row.lastChild.addEventListener('click', () => system.classList.add('hidden'));
  }

  function openChange() {
    if (!app.registryStatus().hasVault) {
      openCode();
      return;
    }
    mode = 'code';
    system.classList.remove('hidden');
    const card = el('div', 'card');
    const note = el('p', '', '');
    const oldCode = codeField();
    const nextCode = codeField();
    const again = codeField();
    const go = el('button', '', copy.codice.cambia);
    go.type = 'button';
    const wipe = el('button', '', copy.codice.cancella);
    wipe.type = 'button';
    card.append(
      el('p', '', copy.codice.serveVecchio),
      oldCode,
      el('p', '', copy.codice.nuovo),
      nextCode,
      el('p', '', copy.codice.ripeti),
      again,
      el('p', '', copy.codice.perso),
      note,
    );
    const row = el('div', 'row');
    row.append(go, wipe);
    card.append(row);
    system.replaceChildren(card);
    go.addEventListener('click', () => {
      enqueue(async () => {
        const result = await app.changeCode(oldCode.value, nextCode.value, again.value);
        oldCode.value = '';
        nextCode.value = '';
        again.value = '';
        if (!result.ok && result.reason === 'format') note.textContent = copy.codice.soloCifre;
        else if (!result.ok && result.reason === 'mismatch') note.textContent = copy.codice.nonCoincide;
        else if (!result.ok && result.reason === 'wait') note.textContent = copy.codice.attesa;
        else if (!result.ok) note.textContent = copy.codice.sbagliato;
        else note.textContent = copy.codice.cambiato;
      });
    });
    wipe.addEventListener('click', () => confirmDelete());
  }

  async function openReplay() {
    const status = app.registryStatus();
    if (status.needsCode) {
      openCode();
      return;
    }
    if (!status.hasVault) {
      system.classList.remove('hidden');
      system.replaceChildren(el('div', 'card', null) );
      system.firstChild.append(el('p', '', copy.vuoto));
      return;
    }
    system.classList.remove('hidden');
    const card = el('div', 'card');
    const note = el('p', '', '');
    const field = document.createElement('input');
    field.inputMode = 'numeric';
    field.maxLength = 8;
    field.autocomplete = 'off';
    const go = el('button', '', copy.codice.leggi);
    go.type = 'button';
    card.append(el('p', '', copy.codice.apri), field, note, go);
    const wipe = el('button', '', copy.codice.cancella);
    wipe.type = 'button';
    card.append(wipe);
    system.replaceChildren(card);
    wipe.addEventListener('click', () => confirmDelete());
    go.addEventListener('click', () => {
      enqueue(async () => {
        const opened = await app.openReplay(field.value, Date.now());
        field.value = '';
        if (!opened.ok && opened.reason === 'wait') {
          note.textContent = copy.codice.attesa;
          return;
        }
        if (!opened.ok) {
          note.textContent = copy.codice.sbagliato;
          return;
        }
        system.classList.add('hidden');
        await showRuns(opened.runs);
      });
    });
  }

  function showRuns(runs) {
    mode = 'replay';
    replay.classList.remove('hidden');
    paintRuns(runs);
  }

  function paintRuns(runs) {
    replay.replaceChildren();
    const crt = el('div', 'crt');
    const plateImg = el('img', 'plate');
    plateImg.src = 'assets/rilettura/crt-rilettura-lastra.png';
    plateImg.alt = '';
    const moth = el('img', 'moth');
    moth.src = 'assets/rilettura/falena-fosfori.png';
    moth.alt = '';
    const text = el('div', 'glass-text');
    text.style.left = `${GLASS.x * 100}%`;
    text.style.top = `${GLASS.y * 100}%`;
    text.style.width = `${GLASS.w * 100}%`;
    text.style.height = `${GLASS.h * 100}%`;
    text.append(el('p', '', copy.scorrimento));
    const tags = copy.etichette;
    for (const run of runs) {
      const block = el('section', 'run');
      for (const line of run.lines || []) {
        const row = document.createElement('p');
        const mark = line.register === 'camera'
          ? tags.camera
          : line.role === 'player'
            ? tags.tu
            : tags.nave;
        row.append(mark, document.createElement('br'), document.createTextNode(line.text || ''));
        block.append(row);
      }
      text.append(block);
    }
    moth.style.opacity = String(mothOpacity(0));
    text.addEventListener('scroll', () => {
      const max = text.scrollHeight - text.clientHeight;
      const progress = max <= 0 ? 1 : text.scrollTop / max;
      moth.style.opacity = String(mothOpacity(progress));
    });
    crt.append(plateImg, moth, text);
    replay.append(crt);
  }

  menu.addEventListener('click', () => openSystem());
  splash.addEventListener('click', () => {
    if (splash.classList.contains('leave')) return;
    splash.classList.add('leave');
    const wait = reduced || fast ? 0 : 1600;
    window.setTimeout(() => {
      showPlay();
      logText = '';
      enqueue(() => typeLines([lines.nameAsk]));
    }, wait);
  });

  function bootGate() {
    const gate = storage.get(KEYS.gate);
    let parsed = null;
    try { parsed = gate ? JSON.parse(gate) : null; } catch { parsed = null; }
    const saved = storage.get(KEYS.state);
    if (parsed && parsed.adult === false) return stop();
    if (saved) return resume();
    if (parsed?.adult && parsed?.consent) return showSplash();
    return preflight(0);
  }

  function openMoth(done) {
    const layer = el('div', 'moth-open');
    const video = document.createElement('video');
    video.src = 'assets/video/falena.mp4';
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    video.poster = 'assets/rilettura/falena-fosfori.png';
    layer.append(video);
    root.append(layer);
    let started = false;
    let startedAt = 0;
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      app.storage.set(KEYS.falena, '1');
      video.pause();
      layer.remove();
      done();
    };
    video.addEventListener('error', finish);
    video.addEventListener('ended', finish);
    layer.addEventListener('pointerdown', () => {
      if (!started) {
        started = true;
        startedAt = Date.now();
        const playing = video.play();
        if (playing) playing.catch(finish);
        return;
      }
      // Un tocco salta il clip, ma non nei primi due secondi (evita il doppio tocco).
      if (Date.now() - startedAt < 2000) return;
      finish();
    });
  }

  function showSplash() {
    if (app.storage.get(KEYS.falena) !== '1') {
      openMoth(() => showSplash());
      return;
    }
    mode = 'splash';
    menu.classList.remove('hidden');
    system.classList.add('hidden');
    terminal.classList.add('hidden');
    splash.classList.remove('hidden');
    ticks.classList.add('hidden');
  }

  function resume() {
    showPlay();
    const state = app.getState();
    setRoom(state.room);
    const journal = app.getJournal();
    const tail = (journal.lines || []).slice(-6).map((line) => line.text).filter(Boolean);
    logText = tail.join('\n');
    if (logText) logText += '\n';
    log.textContent = logText;
    if (state.phase === 'final') playFinale([]);
  }

  function stop() {
    mode = 'stop';
    system.classList.remove('hidden');
    splash.classList.add('hidden');
    terminal.classList.add('hidden');
    const card = el('div', 'card');
    card.append(el('p', '', 'Questa traversata non si apre.'));
    const button = el('button', '', 'Cancella dati locali');
    button.type = 'button';
    button.addEventListener('click', () => {
      app.clearLocal({ transcriptConfirmed: false });
      preflight(0);
    });
    card.append(button);
    system.replaceChildren(card);
  }

  function preflight(step) {
    mode = 'preflight';
    system.classList.remove('hidden');
    splash.classList.add('hidden');
    terminal.classList.add('hidden');
    const card = el('div', 'card');
    const pages = [
      () => {
        card.append(el('h1', '', 'Contenuti'));
        card.append(el('p', '', 'Morte certa del personaggio. Lutto. Sostanze. Temi di autolesione.'));
      },
      () => {
        card.append(el('h1', '', 'Dati'));
        card.append(el('p', '', 'Il testo della traversata resta su questo dispositivo. Si rilegge nel registro di bordo con un codice scelto da te. Se il codice si perde, il registro non si apre e si può solo cancellare. Non esce dal dispositivo. Lo cancelli solo tu.'));
        card.append(el('p', '', LIMITE_CODICE));
      },
      () => {
        card.append(el('h1', '', 'Età'));
        card.append(el('p', '', 'Confermi di essere adulto?'));
      },
      () => {
        card.append(el('h1', '', 'Consenso'));
        card.append(el('p', '', 'Le domande riguardano il personaggio. Quanto di te metterci lo decidi tu.'));
      },
    ];
    pages[step]();
    const row = el('div', 'row');
    if (step === 2) {
      const yes = el('button', '', 'Sì');
      const no = el('button', '', 'No');
      yes.type = 'button';
      no.type = 'button';
      yes.addEventListener('click', () => preflight(3));
      no.addEventListener('click', () => {
        storage.set(KEYS.gate, JSON.stringify({ adult: false, consent: false, seen: true }));
        stop();
      });
      row.append(yes, no);
    } else {
      const next = el('button', '', step === 3 ? 'Accetto' : 'Avanti');
      next.type = 'button';
      next.addEventListener('click', () => {
        if (step === 3) {
          storage.set(KEYS.gate, JSON.stringify({ adult: true, consent: true, seen: true }));
          system.classList.add('hidden');
          showSplash();
        } else preflight(step + 1);
      });
      row.append(next);
    }
    card.append(row);
    system.replaceChildren(card);
  }

  bootGate();
  return { destroy() { running = false; } };
}
