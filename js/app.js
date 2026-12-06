// Ana Uygulama Yöneticisi: Sahne Geçişleri, Kamera/Zoom/3D Derinlik ve HUD (Düz JS)
(function () {
  class PhotorealIoTApp {
    constructor() {
      this.stageEl = document.getElementById('stage');
      this.viewportEl = document.getElementById('viewport-outer');
      this.cameraEl = document.getElementById('diorama-camera');
      this.frameEl = document.getElementById('diorama-frame');
      this.sceneImg = document.getElementById('scene-img');
      this.waterBasinEl = document.getElementById('water-basin');
      this.waterDepthEl = document.getElementById('water-depth');
      this.waterSurfaceEl = document.getElementById('water-surface');
      this.sceneFgEl = document.getElementById('scene-fg');
      this.vfxCanvas = document.getElementById('vfx-canvas');
      this.vfxCtx = this.vfxCanvas.getContext('2d');
      this.pinLayer = document.getElementById('pin-layer');

      this.paperBadgeEl = document.getElementById('paper-badge');
      this.sceneTitleEl = document.getElementById('scene-title');
      this.paperRefEl = document.getElementById('paper-ref');
      this.stepsListEl = document.getElementById('steps-list');
      this.stepChipEl = document.getElementById('step-chip');
      this.stepCardTitleEl = document.getElementById('step-card-title');
      this.stepCardWhereEl = document.getElementById('step-card-where');
      this.stepCardDescEl = document.getElementById('step-card-desc');
      this.controlsBoxEl = document.getElementById('controls-box');
      this.metricsGridEl = document.getElementById('metrics-grid');
      this.statusPillEl = document.getElementById('status-pill');
      this.alertBannerEl = document.getElementById('alert-banner');
      this.alertTitleEl = document.getElementById('alert-title');
      this.alertMsgEl = document.getElementById('alert-msg');
      this.eventLogEl = document.getElementById('event-log');
      this.chartCanvas = document.getElementById('telemetry-chart');
      this.chartLabelEl = document.getElementById('chart-label');
      this.chartUnitEl = document.getElementById('chart-unit');

      this.activeScene = null;
      this.activeStep = 0;
      this.autoplayTimer = null;

      this.camZoom = 1;
      this.targetZoom = 1;
      this.camPanX = 0;
      this.camPanY = 0;
      this.targetPanX = 0;
      this.targetPanY = 0;

      this.parallaxEnabled = true;
      this.tiltX = 0;
      this.tiltY = 0;
      this.targetTiltX = 0;
      this.targetTiltY = 0;

      this.isDragging = false;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.panStartX = 0;
      this.panStartY = 0;

      this.lastTime = performance.now();
      this.elapsed = 0;
      this.hudTimer = 0;

      this.bindUI();
      this.bindViewportInteractions();
      this.syncCanvasSize();
      window.addEventListener('resize', () => this.syncCanvasSize());
      this.switchScene('flood');
      requestAnimationFrame((now) => this.loop(now));
    }

    syncCanvasSize() {
      const rect = this.frameEl.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(rect.width * dpr));
      const ch = Math.max(1, Math.round(rect.height * dpr));
      if (this.vfxCanvas.width !== cw || this.vfxCanvas.height !== ch) {
        this.vfxCanvas.width = cw;
        this.vfxCanvas.height = ch;
      }
    }

    bindUI() {
      document.querySelectorAll('.tab-btn[data-scene]').forEach((btn) => {
        btn.addEventListener('click', () => this.switchScene(btn.dataset.scene));
      });

      document.getElementById('btn-autoplay').addEventListener('click', () => this.startAutoplay());
      document.getElementById('btn-show-all').addEventListener('click', () => this.resetCamera());

      const btnOverview = document.getElementById('btn-cam-overview');
      const btnZoom = document.getElementById('btn-cam-zoom');
      const btnParallax = document.getElementById('btn-parallax');
      const btnToggleHud = document.getElementById('btn-toggle-hud');

      btnOverview.addEventListener('click', () => {
        btnOverview.classList.add('active');
        btnZoom.classList.remove('active');
        this.resetCamera();
      });

      btnZoom.addEventListener('click', () => {
        btnZoom.classList.add('active');
        btnOverview.classList.remove('active');
        this.stopAutoplay();
        const step = this.activeStep > 0 ? this.activeStep : 3;
        this.selectStep(step, true);
      });

      btnParallax.addEventListener('click', () => {
        this.parallaxEnabled = !this.parallaxEnabled;
        btnParallax.textContent = `3D Derinlik: ${this.parallaxEnabled ? 'Açık' : 'Kapalı'}`;
        if (!this.parallaxEnabled) {
          this.targetTiltX = 0;
          this.targetTiltY = 0;
        }
      });

      btnToggleHud.addEventListener('click', () => {
        const hidden = this.stageEl.classList.toggle('hud-hidden');
        btnToggleHud.textContent = hidden ? 'Panelleri Göster' : 'Panelleri Gizle';
      });

      const modal = document.getElementById('compare-modal');
      document.getElementById('btn-compare').addEventListener('click', () => modal.classList.remove('hidden'));
      document.getElementById('btn-close-compare').addEventListener('click', () => modal.classList.add('hidden'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    }

    bindViewportInteractions() {
      this.viewportEl.addEventListener('mousemove', (e) => {
        const rect = this.viewportEl.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        if (this.parallaxEnabled && !this.isDragging) {
          this.targetTiltY = nx * 5.2;
          this.targetTiltX = -ny * 4.2;
        }
        if (this.isDragging) {
          const dx = ((e.clientX - this.dragStartX) / rect.width) * 100;
          const dy = ((e.clientY - this.dragStartY) / rect.height) * 100;
          this.targetPanX = Math.max(-42, Math.min(42, this.panStartX + dx));
          this.targetPanY = Math.max(-36, Math.min(36, this.panStartY + dy));
        }
      });

      this.viewportEl.addEventListener('mousedown', (e) => {
        if (e.target.closest('.pin-marker')) return;
        this.isDragging = true;
        this.stopAutoplay();
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.panStartX = this.targetPanX;
        this.panStartY = this.targetPanY;
      });

      window.addEventListener('mouseup', () => {
        this.isDragging = false;
      });

      this.viewportEl.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.stopAutoplay();
          const delta = e.deltaY > 0 ? -0.18 : 0.18;
          this.targetZoom = Math.max(1.0, Math.min(2.5, this.targetZoom + delta));
          if (this.targetZoom <= 1.05) {
            this.targetPanX = 0;
            this.targetPanY = 0;
          }
        },
        { passive: false }
      );
    }

    switchScene(id) {
      this.stopAutoplay();
      this.eventLogEl.innerHTML = '';

      const { FloodScene, EarthquakeScene, WildfireScene } = window.IoTSim;
      const instance =
        id === 'flood'
          ? new FloodScene()
          : id === 'earthquake'
            ? new EarthquakeScene()
            : new WildfireScene();

      this.activeScene = instance;
      document.documentElement.style.setProperty('--accent', instance.accentHex);
      document.querySelectorAll('.tab-btn[data-scene]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.scene === id);
      });

      this.sceneImg.src = instance.imageUrl;
      if (instance.waterRig) {
        this.waterSurfaceEl.src = instance.waterRig.waterUrl;
        this.sceneFgEl.src = instance.waterRig.fgUrl;
        this.waterBasinEl.style.display = 'block';
        this.sceneFgEl.style.display = 'block';
      } else {
        this.waterBasinEl.style.display = 'none';
        this.sceneFgEl.style.display = 'none';
        this.waterSurfaceEl.style.opacity = '0';
        this.waterDepthEl.style.opacity = '0';
      }
      instance.init((msg, level = 'info') => this.addLog(msg, level));

      this.paperBadgeEl.textContent = instance.badge;
      this.sceneTitleEl.textContent = instance.title;
      this.paperRefEl.textContent = instance.paperRef;

      this.buildStepsList(instance);
      this.buildPinMarkers(instance);
      instance.renderControls(this.controlsBoxEl);

      this.resetCamera();
      this.showStepCard(1);
      this.updateHUD();
    }

    buildStepsList(instance) {
      this.stepsListEl.innerHTML = '';
      instance.getSteps().forEach((s) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'step-item';
        btn.dataset.step = String(s.step);
        btn.innerHTML = `<span class="step-circle">${s.step}</span><span>${s.title}</span>`;
        btn.addEventListener('click', () => {
          this.stopAutoplay();
          this.selectStep(s.step, true);
        });
        this.stepsListEl.appendChild(btn);
      });
    }

    buildPinMarkers(instance) {
      this.pinLayer.innerHTML = '';
      instance.getHotspots().forEach((h) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const align = h.align || 'center';
        btn.className = `pin-marker align-${align}`;
        btn.dataset.step = String(h.step);
        btn.style.left = `${(h.x * 100).toFixed(2)}%`;
        btn.style.top = `${(h.y * 100).toFixed(2)}%`;
        btn.innerHTML = `<span class="pin-num">${h.step}</span><span>${h.label}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.stopAutoplay();
          this.selectStep(h.step, true);
        });
        this.pinLayer.appendChild(btn);
      });
    }

    showStepCard(step) {
      if (!this.activeScene) return;
      const steps = this.activeScene.getSteps();
      const info = steps.find((s) => s.step === step) || steps[0];
      this.stepChipEl.textContent = `ADIM ${info.step}/${steps.length}`;
      this.stepCardTitleEl.textContent = info.title;
      this.stepCardWhereEl.textContent = info.where;
      this.stepCardDescEl.textContent = info.description;
    }

    selectStep(step, focusCamera) {
      if (!this.activeScene) return;
      this.activeStep = step;
      this.showStepCard(step);

      this.stepsListEl.querySelectorAll('.step-item').forEach((el) => {
        el.classList.toggle('active', parseInt(el.dataset.step || '0', 10) === step);
      });
      this.pinLayer.querySelectorAll('.pin-marker').forEach((el) => {
        el.classList.toggle('active', parseInt(el.dataset.step || '0', 10) === step);
      });

      const info = this.activeScene.getSteps().find((s) => s.step === step);
      if (focusCamera && info) {
        this.targetZoom = info.zoom;
        this.targetPanX = (0.5 - info.focusX) * 100 * (info.zoom * 0.55);
        this.targetPanY = (0.5 - info.focusY) * 100 * (info.zoom * 0.55);
      }
    }

    resetCamera() {
      this.stopAutoplay();
      this.activeStep = 0;
      this.targetZoom = 1.0;
      this.targetPanX = 0;
      this.targetPanY = 0;
      this.stepsListEl.querySelectorAll('.step-item').forEach((el) => el.classList.remove('active'));
      this.pinLayer.querySelectorAll('.pin-marker').forEach((el) => el.classList.remove('active'));
    }

    startAutoplay() {
      this.stopAutoplay();
      let step = 1;
      this.selectStep(step, true);
      this.addLog('Adım adım gerçekçi kurulum turu başlatıldı.', 'info');
      this.autoplayTimer = window.setInterval(() => {
        step++;
        if (step > 5) {
          this.resetCamera();
          this.addLog('Kurulum turu tamamlandı! Canlı sensörleri test edebilirsin.', 'ok');
          return;
        }
        this.selectStep(step, true);
      }, 2800);
    }

    stopAutoplay() {
      if (this.autoplayTimer !== null) {
        window.clearInterval(this.autoplayTimer);
        this.autoplayTimer = null;
      }
    }

    addLog(msg, level = 'info') {
      const now = new Date();
      const ts = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const div = document.createElement('div');
      div.className = `log-entry ${level}`;
      div.textContent = `[${ts}] ${msg}`;
      this.eventLogEl.prepend(div);
      while (this.eventLogEl.children.length > 14) {
        this.eventLogEl.removeChild(this.eventLogEl.lastChild);
      }
    }

    updateHUD() {
      if (!this.activeScene) return;
      const snap = this.activeScene.getTelemetry();

      this.statusPillEl.textContent = snap.statusText;
      this.statusPillEl.className = `status-pill ${snap.status}`;

      if (snap.alertTitle && snap.alertMessage) {
        this.alertBannerEl.classList.remove('hidden');
        this.alertBannerEl.classList.toggle('warn', snap.status === 'warn');
        this.alertTitleEl.textContent = `${snap.alertTitle}: `;
        this.alertMsgEl.textContent = snap.alertMessage;
      } else {
        this.alertBannerEl.classList.add('hidden');
      }

      this.metricsGridEl.innerHTML = snap.metrics
        .map(
          (m) => `
          <div class="metric-card">
            <div class="metric-label">${m.label}</div>
            <div class="metric-val">${m.value}</div>
            ${m.sub ? `<div class="metric-sub">${m.sub}</div>` : ''}
          </div>`
        )
        .join('');

      this.chartLabelEl.textContent = snap.chartLabel;
      this.chartUnitEl.textContent = snap.chartUnit;
      this.drawChart(snap.chartSeries, snap.chartMin, snap.chartMax);
    }

    drawChart(series, minVal, maxVal) {
      const ctx = this.chartCanvas.getContext('2d');
      if (!ctx) return;
      const w = this.chartCanvas.width;
      const h = this.chartCanvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        const y = (h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const range = Math.max(0.001, maxVal - minVal);
      series.forEach((s) => {
        if (s.values.length < 2) return;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        s.values.forEach((v, idx) => {
          const x = (idx / (s.values.length - 1)) * w;
          const norm = Math.max(0, Math.min(1, (v - minVal) / range));
          const y = h - 5 - norm * (h - 10);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      });
    }

    loop(now) {
      requestAnimationFrame((t) => this.loop(t));
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.elapsed += dt;

      const k = Math.min(1, dt * 6.5);
      this.camZoom += (this.targetZoom - this.camZoom) * k;
      this.camPanX += (this.targetPanX - this.camPanX) * k;
      this.camPanY += (this.targetPanY - this.camPanY) * k;
      this.tiltX += (this.targetTiltX - this.tiltX) * Math.min(1, dt * 5);
      this.tiltY += (this.targetTiltY - this.tiltY) * Math.min(1, dt * 5);

      if (this.activeScene) {
        this.activeScene.update(dt, this.elapsed);

        const shake = this.activeScene.getShakeOffset();
        this.cameraEl.style.transform =
          `translate3d(${shake.x.toFixed(1)}px, ${shake.y.toFixed(1)}px, 0) ` +
          `rotateX(${this.tiltX.toFixed(2)}deg) rotateY(${this.tiltY.toFixed(2)}deg) ` +
          `translate(${this.camPanX.toFixed(2)}%, ${this.camPanY.toFixed(2)}%) ` +
          `scale(${this.camZoom.toFixed(3)})`;

        const imgFilter = this.activeScene.getImageFilter();
        this.sceneImg.style.filter = imgFilter;

        if (typeof this.activeScene.getWaterTransform === 'function') {
          const wt = this.activeScene.getWaterTransform(this.elapsed);
          this.waterSurfaceEl.style.opacity = String(wt.opacity);
          this.waterSurfaceEl.style.transform = `translate3d(${wt.swayX}%, ${wt.liftY}%, 0)`;
          this.waterSurfaceEl.style.maskImage = wt.maskImage;
          this.waterSurfaceEl.style.webkitMaskImage = wt.maskImage;
          this.waterSurfaceEl.style.filter = imgFilter;
          this.waterDepthEl.style.opacity = String(wt.depthOpacity);
          this.sceneFgEl.style.filter = imgFilter;
        }

        this.syncCanvasSize();
        const cw = this.vfxCanvas.width;
        const ch = this.vfxCanvas.height;
        this.vfxCtx.clearRect(0, 0, cw, ch);
        this.activeScene.drawVfx(this.vfxCtx, cw, ch, this.elapsed, this.activeStep);
      }

      this.hudTimer += dt;
      if (this.hudTimer >= 0.2) {
        this.hudTimer = 0;
        this.updateHUD();
      }
    }
  }

  new PhotorealIoTApp();
})();
