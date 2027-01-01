import './ui/win95.css';
import { IsoCanvasView } from './renderer/IsoCanvasView';
import { ShopAudioEngine } from './systems/audio';
import { loadSaveData, TycoonSimulation } from './systems/simulation';
import { AppUI } from './ui/AppUI';

function boot(): void {
  const appRoot = document.getElementById('app')!;
  const save = loadSaveData();
  const audio = new ShopAudioEngine();
  audio.enabled = save.bgmOn;

  let view!: IsoCanvasView;
  let ui!: AppUI;

  const sim = new TycoonSimulation(save, {
    onFloatText: (x, y, text, color) => view?.addFloatingText(x, y, text, color),
    onLog: () => ui?.updateHud(),
    onDialogue: (speaker, portrait, text) => ui?.showDialogue(speaker, portrait, text),
    onDayEnd: (summary) => ui?.showDaySummary(summary),
    onSound: (sfx) => {
      if (sfx === 'coin') audio.playCoin();
      else if (sfx === 'pop') audio.playPop();
      else if (sfx === 'sizzle') audio.playSizzle();
      else if (sfx === 'bell') audio.playDoorChime();
      else if (sfx === 'cat') audio.playCatPurr();
      else if (sfx === 'error') audio.playError();
      else if (sfx === 'success') audio.playSuccess();
    },
  });

  ui = new AppUI(appRoot, sim, audio, () => boot());
  view = new IsoCanvasView(ui.getCanvas(), sim, {
    onTapFishballWarmer: () => ui.openCookingResearch(),
    onDragStateChanged: (name) => ui.setDragBanner(name),
  });

  let last = performance.now();
  let hudTimer = 0;

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    sim.step(dt);
    view.render(dt);

    hudTimer += dt;
    if (hudTimer >= 0.25) {
      hudTimer = 0;
      if (sim.isOpen) ui.updateHud();
    }
    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
