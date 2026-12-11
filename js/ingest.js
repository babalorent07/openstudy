(function (app) {
  'use strict';

  var PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var pdfLoaderPromise = null;

  // Safe tokenizer for math exponents (x^2, x^{n+1}), chemical subscripts (H_2O, CO_2), and inline `code`
  function tokenizeStudyText(text) {
    var str = String(text || '');
    var tokens = [];
    var pattern = /`([^`]+)`|([A-Za-z0-9)\]])\^(\{[^}]+\}|[A-Za-z0-9+\-]+)|([A-Za-z)\]])_(\{[^}]+\}|[0-9]+)/g;
    var lastIdx = 0;
    var match;

    while ((match = pattern.exec(str)) !== null) {
      if (match.index > lastIdx) {
        tokens.push({ type: 'text', text: str.slice(lastIdx, match.index) });
      }
      if (match[1] !== undefined) {
        tokens.push({ type: 'code', text: match[1] });
      } else if (match[2] !== undefined && match[3] !== undefined) {
        tokens.push({ type: 'text', text: match[2] });
        var supVal = match[3].charAt(0) === '{' ? match[3].slice(1, -1) : match[3];
        tokens.push({ type: 'sup', text: supVal });
      } else if (match[4] !== undefined && match[5] !== undefined) {
        tokens.push({ type: 'text', text: match[4] });
        var subVal = match[5].charAt(0) === '{' ? match[5].slice(1, -1) : match[5];
        tokens.push({ type: 'sub', text: subVal });
      }
      lastIdx = pattern.lastIndex;
    }

    if (lastIdx < str.length) {
      tokens.push({ type: 'text', text: str.slice(lastIdx) });
    }
    return tokens;
  }

  function renderFormattedText(parentEl, text) {
    if (!parentEl) return;
    parentEl.replaceChildren();
    var tokens = tokenizeStudyText(text);
    tokens.forEach(function (tk) {
      if (tk.type === 'sup') {
        var sup = document.createElement('sup');
        sup.className = 'math-sup';
        sup.textContent = tk.text;
        parentEl.appendChild(sup);
      } else if (tk.type === 'sub') {
        var sub = document.createElement('sub');
        sub.className = 'chem-sub';
        sub.textContent = tk.text;
        parentEl.appendChild(sub);
      } else if (tk.type === 'code') {
        var code = document.createElement('code');
        code.className = 'inline-code';
        code.textContent = tk.text;
        parentEl.appendChild(code);
      } else {
        parentEl.appendChild(document.createTextNode(tk.text));
      }
    });
  }

  function isSpeechSupported() {
    return typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function';
  }

  function stopSpeaking() {
    if (isSpeechSupported()) {
      try { window.speechSynthesis.cancel(); } catch (_err) {}
    }
  }

  function detectStudyLanguage(text) {
    var raw = String(text || '').trim();
    if (!raw) return '';
    var lower = raw.toLowerCase();
    var svScore = 0;
    var enScore = 0;

    var svChars = lower.match(/[åäö]/g);
    if (svChars) svScore += svChars.length * 3;

    var svWords = lower.match(/\b(och|att|det|som|är|för|med|till|från|eller|inte|på|av|ett|den|har|kan|vid|sker|bildar|genom|mellan|utgör)\b/g);
    if (svWords) svScore += svWords.length * 2;

    var enWords = lower.match(/\b(the|and|that|with|for|from|this|which|are|was|into|have|can|not|occurs|produces|between|through|cells|energy)\b/g);
    if (enWords) enScore += enWords.length * 2;

    if (svScore === 0 && enScore === 0) return 'en';
    return svScore > enScore ? 'sv' : 'en';
  }

  function resolveSpeechLocale(detectedLanguage, uiLang) {
    var lang = String(detectedLanguage || uiLang || 'en').toLowerCase();
    if (lang.indexOf('sv') === 0 || lang.indexOf('swed') !== -1 || lang.indexOf('svens') !== -1) {
      return 'sv-SE';
    }
    return 'en-US';
  }

  function speakText(text, detectedLanguage, uiLang, onEnd) {
    if (!isSpeechSupported() || !text) return false;
    stopSpeaking();
    try {
      var utter = new window.SpeechSynthesisUtterance(String(text));
      utter.lang = resolveSpeechLocale(detectedLanguage, uiLang);
      utter.rate = 0.98;
      if (typeof onEnd === 'function') {
        utter.onend = onEnd;
        utter.onerror = onEnd;
      }
      window.speechSynthesis.speak(utter);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(typeof reader.result === 'string' ? reader.result : ''); };
      reader.onerror = function () { reject(new Error('read_failed')); };
      reader.readAsText(file);
    });
  }

  async function processImageFile(file) {
    var allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!file || allowed.indexOf(file.type) === -1) {
      throw new Error('unsupported_image');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('image_too_large');
    }
    var dataUrl = await new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('read_failed')); };
      reader.readAsDataURL(file);
    });

    return await new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var maxDim = 1280;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          var ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas_failed'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        var outUrl = canvas.toDataURL('image/jpeg', 0.82);
        var commaIdx = outUrl.indexOf(',');
        resolve({
          id: 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          name: file.name || 'study-photo.jpg',
          mimeType: 'image/jpeg',
          base64Data: commaIdx !== -1 ? outUrl.slice(commaIdx + 1) : '',
          dataUrl: outUrl
        });
      };
      img.onerror = function () { reject(new Error('image_decode_failed')); };
      img.src = dataUrl;
    });
  }

  async function inflateRawBytes(bytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('docx_unsupported');
    }
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    var ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  function findZipEntryInBuffer(buffer, targetName) {
    if (!buffer || !targetName) return null;
    var bytes = new Uint8Array(buffer);
    var view = new DataView(buffer);
    var decoder = new TextDecoder('utf-8');

    // 1. Primary path: locate End of Central Directory (handles bit-3 streaming ZIPs where local compSize === 0)
    var minEocd = Math.max(0, bytes.length - 65557);
    var eocdOffset = -1;
    for (var i = bytes.length - 22; i >= minEocd; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        var commentLen = view.getUint16(i + 20, true);
        if (i + 22 + commentLen === bytes.length) {
          eocdOffset = i;
          break;
        }
      }
    }

    if (eocdOffset !== -1) {
      var totalEntries = view.getUint16(eocdOffset + 10, true);
      var cdOffset = view.getUint32(eocdOffset + 16, true);
      var cdPos = cdOffset;
      for (var entryIdx = 0; entryIdx < totalEntries && cdPos + 46 <= eocdOffset; entryIdx++) {
        if (view.getUint32(cdPos, true) !== 0x02014b50) break;
        var compression = view.getUint16(cdPos + 10, true);
        var compSize = view.getUint32(cdPos + 20, true);
        var nameLen = view.getUint16(cdPos + 28, true);
        var extraLen = view.getUint16(cdPos + 30, true);
        var entryCommentLen = view.getUint16(cdPos + 32, true);
        var localOffset = view.getUint32(cdPos + 42, true);
        var nameStart = cdPos + 46;
        if (nameStart + nameLen > eocdOffset) break;
        var fileName = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
        if (fileName === targetName) {
          if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
            return null;
          }
          var localNameLen = view.getUint16(localOffset + 26, true);
          var localExtraLen = view.getUint16(localOffset + 28, true);
          var dataStart = localOffset + 30 + localNameLen + localExtraLen;
          if (compSize === 0xffffffff || dataStart + compSize > bytes.length) return null;
          return {
            compression: compression,
            bytes: bytes.subarray(dataStart, dataStart + compSize)
          };
        }
        cdPos = nameStart + nameLen + extraLen + entryCommentLen;
      }
    }

    // 2. Fallback path: walk local file headers sequentially
    var pos = 0;
    while (pos + 30 <= bytes.length) {
      var sig = view.getUint32(pos, true);
      if (sig !== 0x04034b50) break;
      var lComp = view.getUint16(pos + 8, true);
      var lCompSize = view.getUint32(pos + 18, true);
      var lNameLen = view.getUint16(pos + 26, true);
      var lExtraLen = view.getUint16(pos + 28, true);
      var lNameStart = pos + 30;
      if (lNameStart + lNameLen > bytes.length) break;
      var lFileName = decoder.decode(bytes.subarray(lNameStart, lNameStart + lNameLen));
      var lDataStart = lNameStart + lNameLen + lExtraLen;
      if (lCompSize === 0xffffffff || lDataStart + lCompSize > bytes.length) break;
      if (lFileName === targetName) {
        return {
          compression: lComp,
          bytes: bytes.subarray(lDataStart, lDataStart + lCompSize)
        };
      }
      if (lCompSize === 0) break;
      pos = lDataStart + lCompSize;
    }
    return null;
  }

  // Zero-dependency offline .docx (ZIP + word/document.xml) text extractor
  async function extractDocxText(file) {
    var buffer = await file.arrayBuffer();
    var decoder = new TextDecoder('utf-8');
    var entry = findZipEntryInBuffer(buffer, 'word/document.xml');
    var docXmlBytes = null;

    if (entry) {
      if (entry.compression === 0) docXmlBytes = entry.bytes;
      else if (entry.compression === 8) docXmlBytes = await inflateRawBytes(entry.bytes);
    }

    if (!docXmlBytes) throw new Error('docx_parse_failed');
    var xmlText = decoder.decode(docXmlBytes);
    var xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
    var paragraphs = xmlDoc.getElementsByTagNameNS('*', 'p');
    var lines = [];
    for (var i = 0; i < paragraphs.length; i++) {
      var runs = paragraphs[i].getElementsByTagNameNS('*', 't');
      var line = '';
      for (var j = 0; j < runs.length; j++) {
        line += runs[j].textContent || '';
      }
      if (line.trim()) lines.push(line.trim());
    }
    return lines.join('\n');
  }

  function loadPdfJsLazy() {
    if (typeof window !== 'undefined' && window.pdfjsLib) {
      return Promise.resolve(window.pdfjsLib);
    }
    if (pdfLoaderPromise) return pdfLoaderPromise;
    pdfLoaderPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = PDFJS_CDN;
      script.async = true;
      script.onload = function () {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('pdf_unavailable'));
        }
      };
      script.onerror = function () {
        pdfLoaderPromise = null;
        reject(new Error('pdf_offline'));
      };
      document.head.appendChild(script);
    });
    return pdfLoaderPromise;
  }

  async function extractPdfText(file) {
    var pdfjs = await loadPdfJsLazy();
    var buf = await file.arrayBuffer();
    var doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    var pages = [];
    for (var p = 1; p <= doc.numPages; p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var pageText = content.items.map(function (it) { return it.str || ''; }).join(' ').replace(/\s+/g, ' ').trim();
      if (pageText) pages.push(pageText);
    }
    return pages.join('\n\n');
  }

  async function ingestStudyFile(file) {
    if (!file) throw new Error('no_file');
    var name = (file.name || '').toLowerCase();
    var type = (file.type || '').toLowerCase();

    if (type.indexOf('image/') === 0 || /\.(png|jpe?g|webp)$/i.test(name)) {
      var img = await processImageFile(file);
      return { kind: 'image', image: img, name: file.name };
    }
    if (name.endsWith('.docx') || type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      var docxText = await extractDocxText(file);
      return { kind: 'text', text: docxText, name: file.name };
    }
    if (name.endsWith('.pdf') || type === 'application/pdf') {
      var pdfText = await extractPdfText(file);
      return { kind: 'text', text: pdfText, name: file.name };
    }
    var plainText = await readFileAsText(file);
    return { kind: 'text', text: plainText, name: file.name };
  }

  function getDemoStudyPack(lang) {
    var isSv = lang === 'sv';
    if (isSv) {
      return {
        id: 'demo_sv_bio',
        title: 'Fotosyntes & Cellandning (Demo)',
        subject: 'Biologi',
        notes: [
          'Cellandning & Fotosyntes',
          '1. Fotosyntesens ljusreaktion: Sker i kloroplasternas tylakoidmembran. Klorofyll fångar upp ljusenergi och spjälkar vatten (H_2O) via fotolys, vilket frigör syrgas (O_2) och bildar ATP samt NADPH.',
          '2. Calvincykeln: Sker i kloroplastens stroma. Enzymet RuBisCO binder koldioxid (CO_2) till RuBP, och ATP samt NADPH används för att bygga glukos (C_6H_12O_6).',
          '3. Cellandning: Glykolysen sker i cytoplasman och spjälkar glukos till pyruvat med 2 netto-ATP. I mitokondrierna driver citronsyracykeln och andningskedjan fram störst mängd ATP med O_2 som slutlig elektronmottagare.'
        ].join('\n'),
        exam: {
          examTitle: 'Fotosyntes & Cellandning — Snabbtest',
          detectedLanguage: 'sv',
          topics: ['Ljusreaktionen', 'Calvincykeln', 'Cellandning'],
          questions: [
            {
              id: 'demo_sv_1',
              type: 'multiple_choice',
              topicTag: 'Ljusreaktionen',
              prompt: 'Var i kloroplasten sker fotosyntesens ljusreaktion?',
              options: ['I tylakoidmembranet', 'I stromat', 'I cellkärnan', 'I mitokondriens matris'],
              correctIndex: 0,
              correctBool: null,
              expectedAnswer: null,
              keyPoints: null,
              explanation: 'Ljusreaktionen sker i kloroplasternas tylakoidmembran där klorofyll fångar upp ljusenergi.',
              sourceExcerpt: 'Fotosyntesens ljusreaktion: Sker i kloroplasternas tylakoidmembran.'
            },
            {
              id: 'demo_sv_2',
              type: 'true_false',
              topicTag: 'Calvincykeln',
              prompt: 'Enzymet RuBisCO binder koldioxid (CO_2) i kloroplastens stroma under Calvincykeln.',
              options: null,
              correctIndex: null,
              correctBool: true,
              expectedAnswer: null,
              keyPoints: null,
              explanation: 'Stämmer: Calvincykeln sker i stromat där RuBisCO fixerar CO_2 till RuBP.',
              sourceExcerpt: 'Sker i kloroplastens stroma. Enzymet RuBisCO binder koldioxid (CO_2) till RuBP'
            },
            {
              id: 'demo_sv_3',
              type: 'fill_blank',
              topicTag: 'Cellandning',
              prompt: 'Glykolysen sker i cytoplasman och spjälkar glukos till ____ med 2 netto-ATP.',
              options: null,
              correctIndex: null,
              correctBool: null,
              expectedAnswer: 'pyruvat',
              keyPoints: ['pyruvat'],
              explanation: 'I cytoplasman spjälkas glukos till pyruvat under glykolysen.',
              sourceExcerpt: 'Glykolysen sker i cytoplasman och spjälkar glukos till pyruvat med 2 netto-ATP.'
            },
            {
              id: 'demo_sv_4',
              type: 'multiple_choice',
              topicTag: 'Ljusreaktionen',
              prompt: 'Vilken gas frigörs när vatten (H_2O) spjälkas genom fotolys?',
              options: ['Koldioxid (CO_2)', 'Syrgas (O_2)', 'Kvävgas (N_2)', 'Metan (CH_4)'],
              correctIndex: 1,
              correctBool: null,
              expectedAnswer: null,
              keyPoints: null,
              explanation: 'Vid fotolys spjälkas vatten och syrgas (O_2) frigörs.',
              sourceExcerpt: 'spjälkar vatten (H_2O) via fotolys, vilket frigör syrgas (O_2)'
            },
            {
              id: 'demo_sv_5',
              type: 'multiple_choice',
              topicTag: 'Cellandning',
              prompt: 'Vilken roll har syrgas (O_2) i andningskedjan i mitokondrierna?',
              options: ['Den spjälkar vatten direkt', 'Den binder CO_2 till RuBP', 'Den fungerar som slutlig elektronmottagare', 'Den bildar klorofyll'],
              correctIndex: 2,
              correctBool: null,
              expectedAnswer: null,
              keyPoints: null,
              explanation: 'I mitokondriernas andningskedja är O_2 slutlig elektronmottagare.',
              sourceExcerpt: 'andningskedjan fram störst mängd ATP med O_2 som slutlig elektronmottagare.'
            }
          ]
        },
        flashcards: [
          { id: 'demo_sv_fc1', topicTag: 'Ljusreaktionen', front: 'Var sker fotosyntesens ljusreaktion och vad bildas?', back: 'I tylakoidmembranet. Vatten spjälkas (ger O_2) och ATP + NADPH bildas.', sourceExcerpt: 'Sker i kloroplasternas tylakoidmembran... frigör syrgas (O_2) och bildar ATP samt NADPH.' },
          { id: 'demo_sv_fc2', topicTag: 'Calvincykeln', front: 'Vilket enzym binder CO_2 i Calvincykeln?', back: 'RuBisCO, som binder CO_2 till RuBP i kloroplastens stroma.', sourceExcerpt: 'Enzymet RuBisCO binder koldioxid (CO_2) till RuBP' },
          { id: 'demo_sv_fc3', topicTag: 'Cellandning', front: 'Var sker glykolysen och hur mycket netto-ATP ger den?', back: 'I cytoplasman; den spjälkar glukos till pyruvat och ger 2 netto-ATP.', sourceExcerpt: 'Glykolysen sker i cytoplasman och spjälkar glukos till pyruvat med 2 netto-ATP.' },
          { id: 'demo_sv_fc4', topicTag: 'Cellandning', front: 'Vad fungerar som slutlig elektronmottagare i mitokondrierna?', back: 'Syrgas (O_2) i andningskedjan.', sourceExcerpt: 'andningskedjan fram störst mängd ATP med O_2 som slutlig elektronmottagare.' }
        ],
        cramSheet: {
          detectedLanguage: 'sv',
          title: 'Fotosyntes & Cellandning — Sammanfattning',
          overview: 'Växter fångar ljusenergi i kloroplaster för att bygga glukos av vatten och koldioxid. Alla eukaryota celler utvinner sedan användbar energi (ATP) ur glukos genom glykolys och mitokondriell cellandning.',
          keyTerms: [
            { term: 'Fotolys', definition: 'Vatten (H_2O) spjälkas i ljusreaktionen så att syrgas (O_2) frigörs.', sourceExcerpt: 'spjälkar vatten (H_2O) via fotolys, vilket frigör syrgas (O_2)' },
            { term: 'RuBisCO', definition: 'Enzymet i stromat som binder koldioxid (CO_2) till RuBP i Calvincykeln.', sourceExcerpt: 'Enzymet RuBisCO binder koldioxid (CO_2) till RuBP' },
            { term: 'Glykolys', definition: 'Spjälkar glukos till pyruvat i cytoplasman och ger 2 netto-ATP.', sourceExcerpt: 'Glykolysen sker i cytoplasman och spjälkar glukos till pyruvat med 2 netto-ATP.' }
          ],
          formulasAndRules: [
            { label: 'Ljusreaktionen', expression: 'H_2O + ljus -> O_2 + ATP + NADPH', explanation: 'Sker i tylakoidmembranet och driver Calvincykeln.', sourceExcerpt: 'bildar ATP samt NADPH' },
            { label: 'Andningskedjan', expression: 'Glukos + O_2 -> ATP (störst mängd i mitokondrier)', explanation: 'O_2 är slutlig elektronmottagare.', sourceExcerpt: 'O_2 som slutlig elektronmottagare.' }
          ],
          commonPitfalls: [
            { pitfall: 'Att blanda ihop tylakoidmembranet och stromat', tip: 'Kom ihåg: Ljusreaktionen sker i tylakoidmembranet; Calvincykeln sker i stromat.', sourceExcerpt: 'Sker i kloroplasternas tylakoidmembran... Sker i kloroplastens stroma.' }
          ]
        }
      };
    }

    return {
      id: 'demo_en_bio',
      title: 'Cellular Energy & Photosynthesis (Demo)',
      subject: 'Biology',
      notes: [
        'Cellular Energy & Photosynthesis',
        '1. Light-Dependent Reactions: Occur in chloroplast thylakoid membranes. Chlorophyll absorbs photons and splits water (H_2O) via photolysis, releasing O_2 and generating ATP and NADPH.',
        '2. The Calvin Cycle: Occurs in the chloroplast stroma. The enzyme RuBisCO fixes CO_2 to RuBP, using ATP and NADPH to build glucose (C_6H_12O_6).',
        '3. Cellular Respiration: Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP. In mitochondria, the citric acid cycle and oxidative phosphorylation produce most cellular ATP with O_2 as the final electron acceptor.'
      ].join('\n'),
      exam: {
        examTitle: 'Cellular Energy & Photosynthesis — Quick Demo',
        detectedLanguage: 'en',
        topics: ['Light Reactions', 'Calvin Cycle', 'Cellular Respiration'],
        questions: [
          {
            id: 'demo_en_1',
            type: 'multiple_choice',
            topicTag: 'Light Reactions',
            prompt: 'Where inside the chloroplast do the light-dependent reactions take place?',
            options: ['Thylakoid membranes', 'Chloroplast stroma', 'Cytoplasm', 'Mitochondrial matrix'],
            correctIndex: 0,
            correctBool: null,
            expectedAnswer: null,
            keyPoints: null,
            explanation: 'Chlorophyll captures light inside the chloroplast thylakoid membranes.',
            sourceExcerpt: 'Light-Dependent Reactions: Occur in chloroplast thylakoid membranes.'
          },
          {
            id: 'demo_en_2',
            type: 'true_false',
            topicTag: 'Calvin Cycle',
            prompt: 'The enzyme RuBisCO fixes CO_2 to RuBP inside the chloroplast stroma.',
            options: null,
            correctIndex: null,
            correctBool: true,
            expectedAnswer: null,
            keyPoints: null,
            explanation: 'True: the Calvin Cycle occurs in the stroma where RuBisCO fixes CO_2 to RuBP.',
            sourceExcerpt: 'Occurs in the chloroplast stroma. The enzyme RuBisCO fixes CO_2 to RuBP'
          },
          {
            id: 'demo_en_3',
            type: 'fill_blank',
            topicTag: 'Cellular Respiration',
            prompt: 'Glycolysis splits glucose into ____ in the cytoplasm, producing 2 net ATP.',
            options: null,
            correctIndex: null,
            correctBool: null,
            expectedAnswer: 'pyruvate',
            keyPoints: ['pyruvate'],
            explanation: 'During glycolysis in the cytoplasm, glucose is split into pyruvate.',
            sourceExcerpt: 'Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP.'
          },
          {
            id: 'demo_en_4',
            type: 'multiple_choice',
            topicTag: 'Light Reactions',
            prompt: 'Which gas is released when water (H_2O) is split by photolysis?',
            options: ['CO_2', 'O_2', 'N_2', 'CH_4'],
            correctIndex: 1,
            correctBool: null,
            expectedAnswer: null,
            keyPoints: null,
            explanation: 'Photolysis splits H_2O and releases O_2.',
            sourceExcerpt: 'splits water (H_2O) via photolysis, releasing O_2'
          },
          {
            id: 'demo_en_5',
            type: 'multiple_choice',
            topicTag: 'Cellular Respiration',
            prompt: 'What role does oxygen (O_2) play in mitochondrial oxidative phosphorylation?',
            options: ['It fixes carbon to RuBP', 'It splits glucose in the cytoplasm', 'It acts as the final electron acceptor', 'It absorbs photons'],
            correctIndex: 2,
            correctBool: null,
            expectedAnswer: null,
            keyPoints: null,
            explanation: 'Oxygen serves as the final electron acceptor in mitochondria.',
            sourceExcerpt: 'with O_2 as the final electron acceptor.'
          }
        ]
      },
      flashcards: [
        { id: 'demo_en_fc1', topicTag: 'Light Reactions', front: 'Where do light-dependent reactions occur and what do they produce?', back: 'In thylakoid membranes; they split H_2O (releasing O_2) and produce ATP and NADPH.', sourceExcerpt: 'Occur in chloroplast thylakoid membranes... releasing O_2 and generating ATP and NADPH.' },
        { id: 'demo_en_fc2', topicTag: 'Calvin Cycle', front: 'Which enzyme fixes CO_2 in the Calvin Cycle?', back: 'RuBisCO, fixing CO_2 to RuBP in the chloroplast stroma.', sourceExcerpt: 'The enzyme RuBisCO fixes CO_2 to RuBP' },
        { id: 'demo_en_fc3', topicTag: 'Cellular Respiration', front: 'Where does glycolysis occur and what is its net ATP yield?', back: 'In the cytoplasm; splits glucose into pyruvate for 2 net ATP.', sourceExcerpt: 'Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP.' },
        { id: 'demo_en_fc4', topicTag: 'Cellular Respiration', front: 'What is the final electron acceptor in mitochondria?', back: 'Oxygen (O_2) during oxidative phosphorylation.', sourceExcerpt: 'with O_2 as the final electron acceptor.' }
      ],
      cramSheet: {
        detectedLanguage: 'en',
        title: 'Cellular Energy & Photosynthesis — Cram Sheet',
        overview: 'Photosynthesis converts light into glucose inside chloroplasts, while cellular respiration breaks down glucose in the cytoplasm and mitochondria to generate usable ATP.',
        keyTerms: [
          { term: 'Photolysis', definition: 'Splitting of H_2O in the light reactions, releasing O_2.', sourceExcerpt: 'splits water (H_2O) via photolysis, releasing O_2' },
          { term: 'RuBisCO', definition: 'Enzyme in the stroma that fixes CO_2 to RuBP in the Calvin Cycle.', sourceExcerpt: 'The enzyme RuBisCO fixes CO_2 to RuBP' },
          { term: 'Glycolysis', definition: 'Cytoplasmic pathway splitting glucose into pyruvate for 2 net ATP.', sourceExcerpt: 'Glycolysis splits glucose into pyruvate in the cytoplasm, producing 2 net ATP.' }
        ],
        formulasAndRules: [
          { label: 'Light Reactions', expression: 'H_2O + light -> O_2 + ATP + NADPH', explanation: 'Runs in thylakoid membranes to power the Calvin Cycle.', sourceExcerpt: 'generating ATP and NADPH.' },
          { label: 'Mitochondrial ATP', expression: 'Pyruvate + O_2 -> Most cellular ATP', explanation: 'O_2 acts as final electron acceptor.', sourceExcerpt: 'with O_2 as the final electron acceptor.' }
        ],
        commonPitfalls: [
          { pitfall: 'Confusing thylakoids and stroma', tip: 'Light-dependent reactions happen in thylakoids; the Calvin Cycle happens in the stroma.', sourceExcerpt: 'Occur in chloroplast thylakoid membranes... Occurs in the chloroplast stroma.' }
        ]
      }
    };
  }

  // Zero-allocation word counter so typing/pasting huge notes never stalls keystrokes
  function countWordsFast(text) {
    var str = String(text || '');
    var count = 0;
    var inWord = false;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      var isSpace = code === 32 || code === 9 || code === 10 || code === 13 || code === 11 || code === 12 || code === 160;
      if (isSpace) {
        inWord = false;
      } else if (!inWord) {
        inWord = true;
        count++;
      }
    }
    return count;
  }

  app.Ingest = {
    countWordsFast: countWordsFast,
    tokenizeStudyText: tokenizeStudyText,
    renderFormattedText: renderFormattedText,
    detectStudyLanguage: detectStudyLanguage,
    findZipEntryInBuffer: findZipEntryInBuffer,
    isSpeechSupported: isSpeechSupported,
    speakText: speakText,
    stopSpeaking: stopSpeaking,
    ingestStudyFile: ingestStudyFile,
    getDemoStudyPack: getDemoStudyPack
  };
})(window.StudyApp = window.StudyApp || {});
