import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Archive, ArrowDownToLine, ArrowRight, AudioLines, Binary, Braces, CalendarCheck, Check, ChevronRight, Crop, FileImage, FileText, Github, Heart, Image, Layers, Link, Maximize, Menu, Minimize2, QrCode, RotateCw, Search, ShieldCheck, Sparkles, Split, Star, Type, Upload, Video, X, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { categories, tools } from './catalog.ts';
import type { Tool } from './catalog.ts';
import { download, formatBytes, transformText } from './utils.ts';
import { defaultOptions, generateQRCode, processFiles } from './processing.ts';
import type { Options, OutputFile } from './processing.ts';
import { ExtendedOptions, TextOperation } from './tool-options.tsx';
import { MyDay } from './my-day.tsx';
import './styles.css';

const icons: Record<string, LucideIcon> = { compress: Minimize2, resize: Maximize, image: Image, merge: Layers, split: Split, pdf: FileImage, video: Video, audio: AudioLines, text: Type, code: Braces, binary: Binary, link: Link, crop: Crop, rotate: RotateCw, qr: QrCode, archive: Archive, sparkles: Sparkles };
const categoryIcons = [Layers, Image, FileText, Video, AudioLines, Braces, Archive];

function getFavorites(): { values: string[]; error: string } {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('pocket-favorites') || '[]');
    if (!Array.isArray(stored) || !stored.every(id => typeof id === 'string')) throw new Error('Invalid favorites data.');
    return { values: stored.filter(id => tools.some(tool => tool.id === id)), error: '' };
  } catch {
    return { values: [], error: 'Saved favorites are unavailable. You can still use every tool.' };
  }
}

function ImagePreview({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? <img className="output-preview" src={url} alt={name}/> : null;
}

function ToolDialog({ tool, close }: { tool: Tool; close: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Options>(defaultOptions);
  const [text, setText] = useState('');
  const [mode, setMode] = useState(tool.id === 'text-case' ? 'upper' : tool.id === 'duplicate-lines' ? 'exact' : 'encode');
  const [result, setResult] = useState<string | OutputFile[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const cancelled = useRef(false);
  const isImage = tool.id.startsWith('image-');
  const isBackground = tool.id === 'image-background';
  const isMedia = tool.category === 'Video' || tool.category === 'Audio';
  const Icon = icons[tool.icon];

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.showModal();
    return () => { cancel.current?.(); if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  useEffect(() => { setResult(null); }, [options]);

  function choose(list: FileList | null) {
    if (!list) return;
    const selected = Array.from(list);
    setError('');
    setResult(null);
    if (!tool.multiple && selected.length > 1) {
      setError('This tool accepts one file at a time.');
      return;
    }
    const accept = tool.accept ?? '';
    const valid = selected.every(file => accept === '*' || (accept.endsWith('/*') ? file.type.startsWith(accept.slice(0, -1)) : accept.split(',').includes(file.type)));
    if (!valid) {
      setError(`Choose supported files: ${accept.replaceAll('image/', '').replaceAll('application/', '').replaceAll('video/*', 'video')}.`);
      return;
    }
    setFiles(selected);
  }

  async function run() {
    setError('');
    setResult(null);
    cancelled.current = false;
    setBusy(true);
    try {
      if (isImage && tool.id === 'image-resizer' && (!Number.isInteger(Number(options.width)) || Number(options.width) < 1 || Number(options.width) > 8192)) throw new Error('Width must be a whole number between 1 and 8192 pixels.');
      const output = tool.id === 'qr-code'
        ? await generateQRCode(text, options)
        : tool.text
        ? transformText(tool.id, text, mode)
        : await processFiles(tool, files, { ...options, width: tool.id === 'image-resizer' ? Number(options.width) : 0 }, setStatus, fn => {
          cancel.current = fn;
          if (fn && cancelled.current) {
            fn();
            throw new Error('Processing cancelled.');
          }
        });
      if (cancelled.current) throw new Error('Processing cancelled.');
      setResult(output);
    } catch (failure) {
      setError(cancelled.current ? 'Processing cancelled. Your original file has not changed.' : failure instanceof Error ? failure.message : typeof failure === 'string' ? failure : 'Processing failed. Please try a different file.');
    } finally {
      setBusy(false);
      setStatus('');
    }
  }

  async function downloadAll() {
    setError('');
    try {
      if (!Array.isArray(result)) throw new Error('No files are available to download.');
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      result.forEach((file, i) => zip.file(`${i + 1}-${file.name}`, file.blob));
      download(await zip.generateAsync({ type: 'blob' }), 'pocket-tools.zip');
    } catch (failure) {
      setError(`Could not create ZIP: ${failure instanceof Error ? failure.message : 'Unknown ZIP error.'}`);
    }
  }

  return <dialog ref={dialog} className="tool-dialog" onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="dialog-heading"><span className={`tool-icon ${tool.category.split(' ')[0].toLowerCase()}`}><Icon size={24}/></span><div><h2>{tool.name}</h2><p>{tool.description}</p></div><button className="icon-button close" onClick={close} disabled={busy} aria-label="Close tool"><X/></button></div>
    <div className="private-note"><ShieldCheck size={16}/> Your files stay on your device. Always.</div>
    <fieldset disabled={busy} className="tool-fields">
      {tool.text ? <>
        {(tool.id === 'base64' || tool.id === 'url-encoder') && <label>Operation<select value={mode} onChange={event => { setMode(event.target.value); setResult(null); }}><option value="encode">Encode</option><option value="decode">Decode</option></select></label>}
        <label>Your text<textarea rows={7} placeholder={tool.id === 'json-formatter' ? '{"hello": "world"}' : 'Paste or type your text here...'} value={text} onChange={event => { setText(event.target.value); setResult(null); }}/></label>
        <TextOperation id={tool.id} mode={mode} change={value => { setMode(value); setResult(null); }}/>
        <ExtendedOptions id={tool.id} options={options} change={setOptions}/>
      </> : <>
        <label className="drop-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!busy) choose(event.dataTransfer.files); }}>
          <Upload size={28}/><strong>Drop your {tool.multiple ? 'files' : 'file'} here</strong><span>or click to browse · {isMedia || tool.id === 'file-compress' ? 'up to 200 MB' : 'processed locally'}</span>
          <input aria-label="Choose files" type="file" accept={tool.accept === '*' ? undefined : tool.accept} multiple={tool.multiple} onChange={event => choose(event.target.files)}/>
        </label>
        {files.length > 0 && <ul className="file-list">{files.map((file, i) => <li key={`${file.name}-${i}`}><span>{i + 1}. {file.name}</span><small>{formatBytes(file.size)}</small><button className="icon-button" aria-label={`Remove ${file.name}`} onClick={() => { setFiles(files.filter((_, index) => index !== i)); setResult(null); }}><X size={15}/></button></li>)}</ul>}
        {tool.multiple && <p className="hint">Files are processed in the order listed. Select again to replace the selection.</p>}
        {isImage && !isBackground && <div className="options"><label>Output format<select value={options.format} onChange={event => setOptions({ ...options, format: event.target.value })}><option value="image/webp">WebP (recommended)</option><option value="image/jpeg">JPG (white background)</option><option value="image/png">PNG (lossless)</option></select></label>
          {tool.id === 'image-resizer' && <label>Width (pixels)<input type="number" min="1" max="8192" value={options.width} onChange={event => setOptions({ ...options, width: event.target.value })}/><small>Aspect ratio is preserved.</small></label>}
          {options.format !== 'image/png' && <label>Quality · {Math.round(options.quality * 100)}%<input type="range" min="0.1" max="1" step="0.05" value={options.quality} onChange={event => setOptions({ ...options, quality: Number(event.target.value) })}/></label>}
        </div>}
        {tool.id === 'pdf-extract' && <label>Pages to extract<input value={options.pages} placeholder="1, 3-5" onChange={event => setOptions({ ...options, pages: event.target.value })}/><small>Page numbers start at 1. Encrypted PDFs are not supported.</small></label>}
        {tool.id === 'pdf-merge' && <p className="hint">Encrypted PDFs are not supported. Merging may invalidate digital signatures.</p>}
        <ExtendedOptions id={tool.id} options={options} change={setOptions}/>
        {isMedia && <p className="warning">The media engine downloads ~32 MB on first use. Processing can take minutes and uses significant memory. Keep this tab open. Desktop browsers are recommended.</p>}
        {tool.id === 'video-compressor' && <div className="options"><label>Maximum width<select value={options.videoWidth} onChange={event => setOptions({ ...options, videoWidth: Number(event.target.value) })}><option value="1920">1920 px</option><option value="1280">1280 px</option><option value="854">854 px</option></select></label><label>Compression<select value={options.crf} onChange={event => setOptions({ ...options, crf: Number(event.target.value) })}><option value="23">Gentle (better quality)</option><option value="28">Balanced</option><option value="34">Strong (smaller file)</option></select></label></div>}
      </>}
    </fieldset>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="run-row"><button className="primary-button" onClick={run} disabled={busy || (!tool.text && !files.length)}>{busy ? 'Working...' : isBackground ? 'Remove background' : tool.id === 'qr-code' ? 'Generate QR code' : tool.text ? 'Process text' : 'Process files'}{!busy && <ArrowRight size={17}/>}</button>{busy && (isMedia || isBackground) && <button className="secondary-button" onClick={() => { cancelled.current = true; cancel.current?.(); }}>Cancel</button>}</div>
    <p className="status" role="status" aria-live="polite">{status}</p>
    {result !== null && <div className="results"><h3><Check size={18}/> Ready to go</h3>{typeof result === 'string' ? <><pre>{result}</pre><button className="secondary-button" onClick={() => download(new Blob([result], { type: 'text/plain;charset=utf-8' }), 'result.txt')}><ArrowDownToLine size={16}/> Download text</button></> : <>
      {isBackground && files[0] && <div className="background-previews"><figure><figcaption>Original</figcaption><ImagePreview blob={files[0]} name="Original image"/></figure><figure><figcaption>Background removed</figcaption><ImagePreview blob={result[0].blob} name="Background removed image"/></figure></div>}
      {((isImage && !isBackground) || tool.id === 'qr-code') && result.map((file, i) => <ImagePreview key={i} blob={file.blob} name={tool.id === 'qr-code' ? 'Generated QR code' : file.name}/>)}
      {result.map((file, i) => <div className="result-file" key={i}><div><strong>{file.name}</strong><small>{formatBytes(file.blob.size)}{file.originalSize !== undefined && (file.blob.size < file.originalSize ? ` · ${Math.round((1 - file.blob.size / file.originalSize) * 100)}% smaller` : ' · not smaller than the original')}</small></div><button className="secondary-button" onClick={() => download(file.blob, file.name)} aria-label={`Download ${file.name}`}><ArrowDownToLine size={16}/> Download</button></div>)}
      {result.length > 1 && <button className="secondary-button" onClick={downloadAll}>Download all as ZIP</button>}
    </>}</div>}
  </dialog>;
}

function App() {
  const [myDay, setMyDay] = useState(() => window.location.hash === '#my-day');
  const [category, setCategory] = useState('All tools');
  const [search, setSearch] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [initial] = useState(getFavorites);
  const [favorites, setFavorites] = useState(initial.values);
  const [storageError, setStorageError] = useState(initial.error);
  const [active, setActive] = useState<Tool | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  useEffect(() => {
    function navigate() {
      setMyDay(window.location.hash === '#my-day');
      setMobileMenu(false);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const shown = tools.filter(tool => (category === 'All tools' || tool.category === category) && (!favoriteOnly || favorites.includes(tool.id)) && `${tool.name} ${tool.description} ${tool.category}`.toLowerCase().includes(search.toLowerCase()));

  function toggleFavorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem('pocket-favorites', JSON.stringify(next)); setStorageError(''); }
    catch { setStorageError('Favorites work for this visit, but your browser could not save them.'); }
  }

  function selectCategory(value: string) { setCategory(value); setFavoriteOnly(false); setMobileMenu(false); setMyDay(false); if (window.location.hash) window.location.hash = ''; }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}>
      <a className="brand" href="./"><span className="brand-icon"><Layers size={22}/></span>Pocket<span className="brand-light">Tools</span><span className="brand-dot">.</span></a>
      <div className="workspace-label">YOUR EVERYDAY TOOLKIT</div>
      <button className={`nav-item ${myDay ? 'selected' : ''}`} onClick={() => { window.location.hash = 'my-day'; setMyDay(true); setMobileMenu(false); }}><CalendarCheck size={19}/><span>My Day</span></button>
      <nav aria-label="Tool categories">{categories.map((value, index) => { const Icon = categoryIcons[index]; return <button key={value} className={`nav-item ${category === value && !favoriteOnly && !myDay ? 'selected' : ''}`} onClick={() => selectCategory(value)}><Icon size={19}/><span>{value}</span><small>{value === 'All tools' ? tools.length : tools.filter(tool => tool.category === value).length}</small></button>; })}</nav>
      <div className="nav-divider"/>
      <button className={`nav-item ${favoriteOnly && !myDay ? 'selected' : ''}`} onClick={() => { selectCategory('All tools'); setFavoriteOnly(true); }}><Star size={19}/><span>My favorites</span><small>{favorites.length}</small></button>
      <div className="sidebar-note"><span className="privacy-icon"><ShieldCheck size={24}/></span><h3>Your files. Your business.</h3><p>Everything happens in your browser. Nothing gets uploaded.</p><span className="local-status"><i/> 100% local processing</span></div>
      <a className="github-link" href="https://github.com/JayasuriyanRP/pocket-tools" target="_blank" rel="noreferrer"><Github size={17}/> Open source on GitHub <ArrowRight size={15}/></a>
    </aside>
    <div className="main-shell">
      <header className="topbar"><button className="icon-button mobile-toggle" aria-label="Toggle navigation" aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}><Menu/></button><div className="breadcrumb">Your workspace <ChevronRight size={14}/><strong>{myDay ? 'My Day' : favoriteOnly ? 'My favorites' : category}</strong></div><span className="free-badge"><span/> Free. No sign-up. No catch.</span></header>
      <main>
        <div hidden={!myDay}><MyDay/></div>
        {!myDay && <>
        <section className="hero"><div><span className="eyebrow"><Sparkles size={15}/> A LITTLE HELP GOES A LONG WAY</span><h1>Small tools.<br/><span>Big possibilities.</span></h1><p>Compress, convert, create. Your everyday tasks,<br className="desktop-break"/> made a little easier — and a whole lot more private.</p><div className="hero-features"><span><ShieldCheck size={16}/> Private by design</span><span><Zap size={16}/> Free to use</span><span><Heart size={16}/> No account needed</span></div></div><div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="art-tile tile-image"><Image size={42}/></div><div className="art-tile tile-pdf"><FileText size={37}/><small>PDF</small></div><div className="art-tile tile-code"><Braces size={34}/></div><div className="art-tile tile-video"><Video size={35}/></div><span className="art-spark spark-one">+</span><span className="art-spark spark-two">+</span><span className="art-dot"/></div></section>
        <section className="catalog" aria-label="Tools">
          <div className="section-heading"><div><h2>{favoriteOnly ? 'Your favorites' : category === 'All tools' ? 'Find your next little lifesaver' : `${category} tools`}</h2><p>{favoriteOnly ? 'The tools you come back to, all in one place.' : 'Useful tools. Zero fuss. Pick one and get going.'}</p></div><label className="search-box"><Search size={19}/><input aria-label="Search tools" placeholder="Search tools..." value={search} onChange={event => setSearch(event.target.value)}/>{search && <button className="icon-button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label></div>
          <div className="filter-row">{categories.map(value => <button key={value} className={`filter-chip ${category === value && !favoriteOnly ? 'active' : ''}`} onClick={() => selectCategory(value)}>{value}</button>)}<span className="tool-count">{shown.length} tools</span></div>
          {storageError && <p role="alert" className="error">{storageError}</p>}
          <div className="tool-grid">{shown.map(tool => { const Icon = icons[tool.icon]; const saved = favorites.includes(tool.id); return <article className="tool-card" key={tool.id}><div className="card-top"><span className={`tool-icon ${tool.category.split(' ')[0].toLowerCase()}`}><Icon size={23}/></span><button className={`favorite-button ${saved ? 'saved' : ''}`} aria-label={`${saved ? 'Unfavorite' : 'Favorite'} ${tool.name}`} aria-pressed={saved} onClick={() => toggleFavorite(tool.id)}><Star size={17} fill={saved ? 'currentColor' : 'none'}/></button></div><button className="card-open" onClick={() => setActive(tool)}><h3>{tool.name}</h3><p>{tool.description}</p><div className="card-bottom"><span>{tool.category}</span>{tool.tag && <small className={tool.tag === 'Popular' ? 'popular-tag' : 'heavy-tag'}>{tool.tag === 'Popular' && <Zap size={11}/>} {tool.tag}</small>}<ArrowRight size={17}/></div></button></article>; })}</div>
          {!shown.length && <div className="empty-state"><Search size={32}/><h3>{favoriteOnly ? 'No favorites found' : 'No tools found'}</h3><p>{favoriteOnly ? 'Use the star on a tool to save it here, or clear your search.' : 'Try a different search or category.'}</p><button className="secondary-button" onClick={() => { setSearch(''); selectCategory('All tools'); }}>Show all tools</button></div>}
        </section>
        <section className="trust-banner"><span className="trust-icon"><ShieldCheck size={26}/></span><div><h3>What happens in your browser, stays in your browser.</h3><p>No uploads. No tracking scripts. No awkward sign-ups. Just tools that work for you.</p></div><span className="trust-badge"><Check size={15}/> Privacy first</span></section>
        <footer><span>© {new Date().getFullYear()} Pocket Tools. A little more done, a little less effort.</span><a href="https://github.com/JayasuriyanRP/pocket-tools" target="_blank" rel="noreferrer">Built in the open <Github size={14}/></a></footer>
        </>}
      </main>
    </div>
    {active && <ToolDialog key={active.id} tool={active} close={() => setActive(null)}/>}
  </div>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root.');
createRoot(root).render(<App/>);
