
import Phaser from 'phaser';

class WorldScene extends Phaser.Scene {
  create() {
    const camera = this.cameras.main;
    camera.setBackgroundColor('#17251e');

    this.coins = 1000;
    this.playerName = 'Player';
    this.selectedPlot = null;
    this.plots = [];
    this.popupUsed = false;

    this.map = this.add.graphics();
    this.highlight = this.add.graphics();

    this.worldObjects = [
      this.map,
      this.highlight
    ];

    // Fixed HUD
    const title = this.add.text(20, 18, 'DIGITAL LAND', {
      fontSize: '23px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setDepth(20);

    const subtitle = this.add.text(20, 47, 'YOUR VIRTUAL WORLD', {
      fontSize: '10px',
      color: '#9ab99c',
      letterSpacing: 2
    }).setDepth(20);

    this.balance = this.add.text(20, 76, '◈  1,000 COINS', {
      fontSize: '15px',
      color: '#f5d76e',
      backgroundColor: '#263b2c',
      padding: { x: 12, y: 9 }
    }).setDepth(20);

    this.info = this.add.text(20, 130, 'EXPLORE YOUR WORLD', {
      fontSize: '13px',
      color: '#ffffff',
      backgroundColor: '#263b2c',
      padding: 12
    }).setDepth(20);

    // Purchase popup
    this.buyPopup = this.add.text(0, 0, 'BUY PLOT\n100 COINS', {
      fontSize: '13px',
      color: '#ffffff',
      fontStyle: 'bold',
      align: 'center',
      backgroundColor: '#267c45',
      padding: { x: 13, y: 10 }
    })
      .setOrigin(0.5, 1)
      .setDepth(100)
      .setInteractive()
      .setVisible(false);

    this.worldObjects.push(this.buyPopup);

    this.buyPopup.on('pointerdown', () => {
      this.popupUsed = true;
      this.buyPlot();
    });

    // Generate world
    for (let row = 0; row < 30; row++) {
      for (let col = 0; col < 30; col++) {
        const x = 600 + (col - row) * 40;
        const y = 100 + (col + row) * 20;

        const corners = [
          { x, y: y - 20 },
          { x: x + 40, y },
          { x, y: y + 20 },
          { x: x - 40, y }
        ];

        this.map.fillStyle(
          (row + col) % 2 ? 0x5b9955 : 0x69a960
        );

        this.map.fillPoints(corners, true);

        this.map.lineStyle(1, 0x376b3c);
        this.map.strokePoints(corners, true);

        this.plots.push({
          id: `P-${row + 1}-${col + 1}`,
          x,
          y,
          owned: false,
          sign: null
        });
      }
    }

    this.worldBounds = {
      left: -600,
      right: 1800,
      top: 80,
      bottom: 1280
    };

    camera.setZoom(1);
    camera.centerOn(600, 680);

    this.targetZoom = 1;

    // Camera movement and inertia
    this.panVelocityX = 0;
    this.panVelocityY = 0;

    this.gestureMode = 'idle';
    this.activePointers = new Map();
    this.pinchData = null;

    // HUD camera
    const hudCamera = this.cameras.add(
      0, 0, this.scale.width, this.scale.height
    );

    hudCamera.setScroll(0, 0);
    hudCamera.setZoom(1);

    camera.ignore([
      title,
      subtitle,
      this.balance,
      this.info
    ]);

    hudCamera.ignore(this.worldObjects);

    this.scale.on('resize', size => {
      hudCamera.setSize(size.width, size.height);
      this.clampCamera();
    });

    // Enable two simultaneous touch pointers
    this.input.addPointer(1);

    const isOnHUD = (x, y) => {
      return [
        title,
        subtitle,
        this.balance,
        this.info
      ].some(object =>
        object.getBounds().contains(x, y)
      );
    };

    const getMidpoint = (a, b) => ({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2
    });

    const getDistance = (a, b) =>
      Phaser.Math.Distance.Between(
        a.x, a.y, b.x, b.y
      );

    // Start gesture
    this.input.on('pointerdown', pointer => {
      const worldPoint = camera.getWorldPoint(
        pointer.x,
        pointer.y
      );

      if (isOnHUD(pointer.x, pointer.y)) return;

      if (
        this.buyPopup.visible &&
        this.buyPopup.getBounds().contains(
          worldPoint.x,
          worldPoint.y
        )
      ) {
        return;
      }

      this.activePointers.set(pointer, {
        x: pointer.x,
        y: pointer.y,
        startX: pointer.x,
        startY: pointer.y,
        lastTime: this.time.now,
        tapEligible: true
      });

      const pointers = [...this.activePointers.keys()];

      if (pointers.length === 1) {
        this.gestureMode = 'pan';
        this.panVelocityX = 0;
        this.panVelocityY = 0;
      }

      if (pointers.length === 2) {
        this.startPinch(pointers[0], pointers[1]);
      }
    });

    // Move gesture
    this.input.on('pointermove', pointer => {
      const state = this.activePointers.get(pointer);

      if (!state) return;

      const oldX = state.x;
      const oldY = state.y;

      state.x = pointer.x;
      state.y = pointer.y;

      if (this.gestureMode === 'pinch') {
        this.updatePinch();
        return;
      }

      if (this.gestureMode !== 'pan') return;

      const dx = pointer.x - oldX;
      const dy = pointer.y - oldY;

      if (
        Math.abs(pointer.x - state.startX) > 10 ||
        Math.abs(pointer.y - state.startY) > 10
      ) {
        state.tapEligible = false;
      }

      const zoom = camera.zoom;

      camera.scrollX -= dx / zoom;
      camera.scrollY -= dy / zoom;

      const now = this.time.now;
      const dt = Math.max(1, now - state.lastTime);

      const velocityX = -dx / zoom / dt;
      const velocityY = -dy / zoom / dt;

      this.panVelocityX =
        this.panVelocityX * 0.65 +
        velocityX * 0.35;

      this.panVelocityY =
        this.panVelocityY * 0.65 +
        velocityY * 0.35;

      state.lastTime = now;

      this.clampCamera();
    });

    // End gesture
    this.input.on('pointerup', pointer => {
      if (this.popupUsed) {
        this.popupUsed = false;
        return;
      }

      const state = this.activePointers.get(pointer);

      if (!state) return;

      const wasPinching = this.gestureMode === 'pinch';

      const moved = Phaser.Math.Distance.Between(
        state.startX,
        state.startY,
        pointer.x,
        pointer.y
      );

      this.activePointers.delete(pointer);

      const remaining = [...this.activePointers.keys()];

      if (wasPinching) {
        this.pinchData = null;
        this.panVelocityX = 0;
        this.panVelocityY = 0;

        if (remaining.length === 1) {
          const remainingState =
            this.activePointers.get(remaining[0]);

          remainingState.startX = remainingState.x;
          remainingState.startY = remainingState.y;
          remainingState.lastTime = this.time.now;
          remainingState.tapEligible = false;

          this.gestureMode = 'pan';
        } else {
          this.gestureMode = 'idle';
        }

        return;
      }

      if (remaining.length === 0) {
        this.gestureMode = 'idle';
      }

      if (
        state.tapEligible &&
        moved <= 10 &&
        !wasPinching &&
        !isOnHUD(pointer.x, pointer.y)
      ) {
        const point = camera.getWorldPoint(
          pointer.x,
          pointer.y
        );

        this.selectPlotAt(point.x, point.y);
      }
    });

    // Cancel gestures if the browser interrupts touch input
    this.input.on('gameout', () => {
      this.activePointers.clear();
      this.gestureMode = 'idle';
      this.pinchData = null;
      this.panVelocityX = 0;
      this.panVelocityY = 0;
    });
  }

  // Begin pinch
  startPinch(first, second) {
    const camera = this.cameras.main;

    const midpoint = {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2
    };

    const anchor = camera.getWorldPoint(
      midpoint.x,
      midpoint.y
    );

    this.gestureMode = 'pinch';

    this.panVelocityX = 0;
    this.panVelocityY = 0;

    for (const state of this.activePointers.values()) {
      state.tapEligible = false;
    }

    this.pinchData = {
      startDistance: Math.max(
        1,
        Phaser.Math.Distance.Between(
          first.x,
          first.y,
          second.x,
          second.y
        )
      ),

      startZoom: camera.zoom,

      worldX: anchor.x,
      worldY: anchor.y
    };
  }

  // Update pinch target
  updatePinch() {
    const pointers = [...this.activePointers.keys()];

    if (pointers.length !== 2 || !this.pinchData) {
      return;
    }

    const [first, second] = pointers;

    const distance = Phaser.Math.Distance.Between(
      first.x,
      first.y,
      second.x,
      second.y
    );

    const ratio =
      distance / this.pinchData.startDistance;

    this.targetZoom = Phaser.Math.Clamp(
      this.pinchData.startZoom * ratio,
      0.5,
      12
    );
  }

  update(time, delta) {
    const camera = this.cameras.main;

    const dt = Math.min(delta, 50);

    // Smooth zoom
    camera.zoom = Phaser.Math.Linear(
      camera.zoom,
      this.targetZoom,
      1 - Math.pow(0.78, dt / 16.67)
    );

    // Keep the original world anchor under the moving midpoint
    if (
      this.gestureMode === 'pinch' &&
      this.pinchData
    ) {
      const pointers = [...this.activePointers.keys()];

      if (pointers.length === 2) {
        const midpoint = getMidpoint(
          pointers[0],
          pointers[1]
        );

        const currentWorld = camera.getWorldPoint(
          midpoint.x,
          midpoint.y
        );

        camera.scrollX +=
          this.pinchData.worldX - currentWorld.x;

        camera.scrollY +=
          this.pinchData.worldY - currentWorld.y;
      }

      this.panVelocityX = 0;
      this.panVelocityY = 0;
    }

    // Momentum after releasing a drag
    else if (
      this.gestureMode === 'idle' &&
      this.activePointers.size === 0
    ) {
      camera.scrollX += this.panVelocityX * dt;
      camera.scrollY += this.panVelocityY * dt;

      const friction = Math.pow(0.92, dt / 16.67);

      this.panVelocityX *= friction;
      this.panVelocityY *= friction;

      if (Math.abs(this.panVelocityX) < 0.002) {
        this.panVelocityX = 0;
      }

      if (Math.abs(this.panVelocityY) < 0.002) {
        this.panVelocityY = 0;
      }
    }

    this.clampCamera();
  }

  clampCamera() {
    const camera = this.cameras.main;
    const bounds = this.worldBounds;

    const viewWidth = camera.width / camera.zoom;
    const viewHeight = camera.height / camera.zoom;

    let minX = bounds.left;
    let maxX = bounds.right - viewWidth;

    let minY = bounds.top;
    let maxY = bounds.bottom - viewHeight;

    if (maxX < minX) {
      minX = maxX =
        (bounds.left + bounds.right - viewWidth) / 2;
    }

    if (maxY < minY) {
      minY = maxY =
        (bounds.top + bounds.bottom - viewHeight) / 2;
    }

    const oldX = camera.scrollX;
    const oldY = camera.scrollY;

    camera.scrollX = Phaser.Math.Clamp(
      camera.scrollX,
      minX,
      maxX
    );

    camera.scrollY = Phaser.Math.Clamp(
      camera.scrollY,
      minY,
      maxY
    );

    // Stop momentum when hitting an edge
    if (Math.abs(oldX - camera.scrollX) > 0.01) {
      this.panVelocityX = 0;
    }

    if (Math.abs(oldY - camera.scrollY) > 0.01) {
      this.panVelocityY = 0;
    }
  }

  // Accurate plot selection
  selectPlotAt(worldX, worldY) {
    let selected = null;

    for (let i = this.plots.length - 1; i >= 0; i--) {
      const plot = this.plots[i];

      const dx = Math.abs(worldX - plot.x);
      const dy = Math.abs(worldY - plot.y);

      if (dx / 40 + dy / 20 <= 1) {
        selected = plot;
        break;
      }
    }

    if (selected) {
      this.selectPlot(selected);
    }
  }

  selectPlot(plot) {
    this.selectedPlot = plot;

    this.highlight.clear();

    this.highlight.lineStyle(
      3,
      plot.owned ? 0x55e6a5 : 0xffdf62,
      1
    );

    this.highlight.strokePoints([
      { x: plot.x, y: plot.y - 20 },
      { x: plot.x + 40, y: plot.y },
      { x: plot.x, y: plot.y + 20 },
      { x: plot.x - 40, y: plot.y }
    ], true);

    if (plot.owned) {
      this.info.setText(
        `PLOT ${plot.id}\nOWNED BY ${this.playerName}`
      );

      this.buyPopup.setVisible(false);
      return;
    }

    this.info.setText(`PLOT ${plot.id}\nAVAILABLE`);

    this.buyPopup.setPosition(
      plot.x,
      plot.y - 32
    );

    this.buyPopup.setText('BUY PLOT\n100 COINS');
    this.buyPopup.setVisible(true);
  }

  // Ownership banner
  createOwnershipSign(plot) {
    const sign = this.add.container(
      plot.x,
      plot.y - 25
    );

    const pole = this.add.graphics();

    pole.fillStyle(0x49331f, 1);
    pole.fillRect(-2, -2, 4, 43);

    pole.fillStyle(0x79502c, 1);
    pole.fillRect(-1, 0, 2, 40);

    const board = this.add.graphics();

    board.fillStyle(0x263b2c, 1);
    board.fillRoundedRect(-35, -30, 70, 23, 3);

    board.lineStyle(2, 0xe4c66b, 1);
    board.strokeRoundedRect(-35, -30, 70, 23, 3);

    const name = this.add.text(
      0,
      -18,
      this.playerName,
      {
        fontSize: '10px',
        color: '#ffffff',
        fontStyle: 'bold',
        align: 'center'
      }
    ).setOrigin(0.5);

    sign.add([pole, board, name]);
    sign.setDepth(plot.y + 10);

    plot.sign = sign;
    this.worldObjects.push(sign);

    this.cameras.cameras[1].ignore(sign);
  }

  buyPlot() {
    const plot = this.selectedPlot;

    if (!plot || plot.owned) return;

    if (this.coins < 100) {
      this.info.setText('NOT ENOUGH COINS');
      return;
    }

    this.coins -= 100;
    plot.owned = true;

    this.balance.setText(
      `◈  ${this.coins.toLocaleString()} COINS`
    );

    this.buyPopup.setVisible(false);

    this.createOwnershipSign(plot);

    this.info.setText(
      `CONGRATULATIONS!\nYOU OWN ${plot.id}`
    );

    this.highlight.clear();
    this.highlight.lineStyle(3, 0x55e6a5, 1);

    this.highlight.strokePoints([
      { x: plot.x, y: plot.y - 20 },
      { x: plot.x + 40, y: plot.y },
      { x: plot.x, y: plot.y + 20 },
      { x: plot.x - 40, y: plot.y }
    ], true);
  }
}

function getMidpoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2
  };
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#17251e',

  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },

  render: {
    antialias: false,
    pixelArt: true
  },

  scene: [WorldScene]
});
