const $ = selector => document.querySelector(selector);
const body = document.body, video = $('video'), sound = $('#sound');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const back = $('#back'), pause = $('#pause');
let audio, gain, enabled = true, timer, state = 'intro';
const caption = $('#caption'), progress = $('#progress'), loading = $('#loading');
const lines = [
  [0.35, 1.55, 'Хо-хо-хо!'],
  [1.55, 3.65, 'Ну здравствуй, дорогой друг!'],
  [3.78, 5.34, 'Желаю тебе в новом году'],
  [5.34, 7.46, 'полного бака счастья,'],
  [7.6, 10.36, 'зелёного света во всех начинаниях'],
  [10.36, 12.98, 'и ни одной преграды на пути к мечте!'],
  [13.28, 14.76, 'С Новым годом!'],
  [14.76, 17.68, 'Твой Дед Мороз и команда BUTIKAVTO!']
];
function syncFrame() {
  const time = video.currentTime;
  const line = !enabled && lines.find(([start,end]) => time >= start && time < end);
  caption.hidden = !line;
  if (line && caption.textContent !== line[2]) caption.textContent = line[2];
  progress.style.transform = 'scaleX(' + (time / video.duration || 0) + ')';
}
video.ontimeupdate = syncFrame;
video.onwaiting = () => { loading.hidden = video.paused; };
video.onplaying = () => { loading.hidden = true; };

function show(name) {
  state = name;
  document.querySelectorAll('section').forEach(section => section.hidden = section.id !== name);
  back.hidden = name === 'intro';
  body.className = name === 'intro' ? '' : 'inside';
  clearTimeout(timer);
  loading.hidden = true;
}
function initAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!audio) {
    audio = new Audio();
    gain = audio.createGain();
    gain.connect(audio.destination);
  }
  gain.gain.value = enabled ? 1 : 0;
  audio.resume().catch(()=>{});
}
function chime(notes, step = .19) {
  if (!audio || !enabled) return;
  notes.forEach((note,i) => {
    const start = audio.currentTime + i*step;
    for (const [multiple, level] of [[1,.075],[2.01,.018],[3.99,.006]]) {
      const o = audio.createOscillator(), envelope = audio.createGain();
      o.frequency.value = note*multiple;
      const volume = envelope.gain;
      volume.setValueAtTime(0,start);
      volume.linearRampToValueAtTime(level,start+.014);
      volume.exponentialRampToValueAtTime(.0001,start+2.8/multiple);
      o.connect(envelope).connect(gain);
      o.start(start);
      o.stop(start+3);
    }
  });
}
sound.onclick = () => {
  enabled = !enabled;
  video.muted = !enabled;
  syncFrame();
  sound.setAttribute('aria-pressed',String(enabled));
  sound.setAttribute('aria-label',enabled?'Выключить звук':'Включить звук');
  initAudio();
  if (enabled && state !== 'movie') chime([784,1046]);
};
function finish() {
  show('end');
  body.classList.add('finale');
  $('#end h2').focus();
  if (!video.ended) chime([523,659,784,1046],.25);
}
const wishes = [
  ['Ну здравствуй, дорогой друг!', [784,659,523]],
  ['Желаю тебе в новом году полного бака счастья!', [587,698,880]],
  ['Зелёного света во всех начинаниях и ни одной преграды на пути к мечте!', [659,784,988,1175]]
];
function greet(i=0) {
  if (i===wishes.length) return finish();
  if (!i) { show('wish'); back.focus({preventScroll:true}); }
  const [text,notes] = wishes[i];
  const duration = [2900,3900,5200][i];
  const verse = $('#verse');
  verse.textContent = text;
  if (!reduce) verse.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none',offset:.17},{opacity:1,offset:.87},{opacity:0}], duration);
  chime(notes,.38);
  timer = setTimeout(()=>greet(i+1),duration);
}
function playbackIcon() {
  pause.classList.toggle('paused',video.paused);
  pause.setAttribute('aria-label',video.paused?'Воспроизвести':'Приостановить');
}
function play() {
  if (video.readyState < 3) loading.hidden = false;
  video.play().catch(error=>{
    if (state !== 'movie') return;
    loading.hidden = true;
    if (error.name === 'NotSupportedError') greet();
    else playbackIcon();
  });
}
function launch() {
  if (video.error) greet();
  else {
    show('movie');
    body.classList.add('watching');
    syncFrame();
    playbackIcon();
    pause.focus({preventScroll:true});
    play();
  }
  body.classList.add('reveal');
}
function start() {
  if (state !== 'intro' && state !== 'end') return;
  initAudio();
  // Prime playback within the original tap for mobile browsers.
  if (!video.error) {
    video.currentTime = 0;
    if (state === 'intro') {
      video.play().catch(()=>{});
      video.pause();
    }
  }
  if (state === 'end') return launch();
  state = 'opening';
  if (!reduce) chime([523,659,784,1046],.14);
  body.className = 'opening';
  timer = setTimeout(launch,reduce ? 100 : 1640);
}
function reset() {
  video.pause();
  show('intro');
  if (gain) gain.gain.value = 0;
  $('#open').focus({preventScroll:true});
}
$('#open').onclick = $('#replay').onclick = start;
back.onclick = reset;
video.onplay = playbackIcon;
video.onpause = () => {
  loading.hidden = true;
  playbackIcon();
};
video.onended = () => { if (state === 'movie') finish(); };
video.onerror = () => { if (state === 'movie') greet(); };
video.onclick = pause.onclick = () => video.paused ? play() : video.pause();
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && state!=='intro') reset();
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && state==='movie') video.pause();
});

const canvas = $('canvas'), ctx = canvas.getContext('2d');
let flakes, w, h, previous=0;
function resize() {
  const dpr = Math.min(2,devicePixelRatio);
  w=innerWidth; h=innerHeight;
  canvas.width=w*dpr; canvas.height=h*dpr;
  canvas.style.width=w+'px'; canvas.style.height=h+'px';
  ctx.scale(dpr,dpr);
  flakes = Array.from({length:Math.min(190,Math.ceil(w*h/6700)+40)},()=>({
    x:Math.random()*w,y:Math.random()*h,r:Math.random()**3*2.7+.55,phase:Math.random()*6.28
  }));
}
function snow(now) {
  if (!reduce) requestAnimationFrame(snow);
  if (now-previous<32 || state==='movie') return;
  const dt = Math.min(.09,(now-previous)/1000);
  previous=now;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#fff';
  for (const f of flakes) {
    f.y=(f.y+dt*(10+f.r*11))%h;
    f.x=(f.x+dt*(6+12*Math.sin(f.phase+now*.0008))+w)%w;
    ctx.globalAlpha=.52+.28*Math.sin(now*.0018+f.phase);
    ctx.beginPath();
    ctx.arc(f.x,f.y,f.r,0,Math.PI*2);
    ctx.fill();
  }
}
resize();
window.addEventListener('resize',resize);
if(!reduce) requestAnimationFrame(snow);
