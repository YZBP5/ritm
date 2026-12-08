export function applyTheme(theme='dark'){
 const resolved=theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):theme;
 document.documentElement.dataset.theme=resolved;
 const color=resolved==='dark'?'#111925':resolved==='sepia'?'#f4eee1':'#f2f5fa';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',color);
 window.RhythmNative?.setTheme?.(resolved);
}
