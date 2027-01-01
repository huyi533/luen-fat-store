import './ui/cozy.css';
import { CozyDioramaCanvas } from './renderer/CozyDioramaCanvas';
import { ShopAudioEngine } from './systems/audio';
import { CozySimulation, loadCozySave } from './systems/cozySim';
import { CozyAppUI } from './ui/CozyAppUI';

function boot(): void {
  const root = document.getElementById('app')!;
  const save = loadCozySave();
  const audio = new ShopAudioEngine();
  audio.enabled = save.radio !== 'off';

  let diorama!: CozyDioramaCanvas;
  let ui!: CozyAppUI;

  const sim = new CozySimulation(save, {
    onToast: (msg) => ui?.showToast(msg),
    onFloat: (floor, gx, gy, text, color) => diorama?.addFloat(floor, gx, gy, text, color),
    onReceipt: (receipt) => ui?.showReceipt(receipt),
    onSound: (s) => {
      if (s === 'coin') audio.playCoin();
      else if (s === 'pop') audio.playPop();
      else if (s === 'bell') audio.playDoorChime();
      else if (s === 'sizzle') audio.playSizzle();
      else if (s === 'cat') audio.playCatPurr();
      else if (s === 'success') audio.playSuccess();
    },
  });

  ui = new CozyAppUI(root, sim, audio, () => boot());
  diorama = new CozyDioramaCanvas(ui.getCanvas(), sim, {
    onTapCounter: () => ui.openFrontDesk(),
    onTapMaintenance: (uid) => ui.openMaintenance(uid),
    onSelectBuildItem: () => ui.renderBuildBar(),
    onPlaceOrMoveToTile: (gx, gy) => ui.handleBuildTileTap(gx, gy),
  });
  ui.bindDiorama(diorama);

  let last = performance.now();
  let hudAcc = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    sim.step(dt);
    diorama.render(dt);

    hudAcc += dt;
    if (hudAcc >= 0.25) {
      hudAcc = 0;
      if (sim.running) ui.updateHud();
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
