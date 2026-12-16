import Phaser from 'phaser';

class WorldScene extends Phaser.Scene {
  create() {
    const camera = this.cameras.main;
    camera.setBackgroundColor('#17251e');

    this.coins = 1000;
    this.playerName = 'Player';
    this.selectedPlot = null;
    this.plots = [];
    this.isPinching = false;
    this.pinchAnchor = null;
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

    // Exact outer map edges
    this.worldBounds = {
      left: -600,
      right: 1800,
      top: 80,
      bottom: 1280
    };

    camera.setZoom(1);
    camera.centerOn(600, 680);

    this.targetZoom = 1;
    this.targetScrollX = camera.scrollX;
    this.targetScrollY = camera.scrollY;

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

    // Touch controls
    this.input.addPointer(1);

    let pinchDistance = 0;
    let dragging = false;
    let previousX = 0;
    let previousY = 0;
    let dragStartX = 0;
    let dragStartY = 0;

    const distanceBetween = (a, b) =>
      Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

    const isOnHUD = (x, y) => {
      const hudObjects = [
        title,
        subtitle,
        this.balance,
        this.info
      ];

      return hudObjects.some(object =>
        object.getBounds().contains(x, y)
      );
    };

    this.input.on('pointerdown', pointer => {
      const first = this.input.pointer1;
      const second = this.input.pointer2;

      if (first.isDown && second.isDown) {
        this.isPinching = true;
        this.pinchAnchor = null;
        dragging = false;
        pinchDistance = distanceBetween(first, second);
        return;
      }

      if (isOnHUD(pointer.x, pointer.y)) return;

      const worldPoint = camera.getWorldPoint(
        pointer.x,
        pointer.y
      );

      if (
        this.buyPopup.visible &&
        this.buyPopup.getBounds().contains(
          worldPoint.x,
          worldPoint.y
        )
      ) {
        return;
      }

      dragging = true;

      previousX = pointer.x;
      previousY = pointer.y;

      dragStartX = pointer.x;
      dragStartY = pointer.y;
    });

    this.input.on('pointermove', pointer => {
      const first = this.input.pointer1;
      const second = this.input.pointer2;

      // Pinch zoom
      if (first.isDown && second.isDown) {
        this.isPinching = true;
        dragging = false;

        const currentDistance = distanceBetween(
          first,
          second
        );

        const centerX = (first.x + second.x) / 2;
        const centerY = (first.y + second.y) / 2;

        if (pinchDistance > 0 && currentDistance > 0) {
          const worldPoint = camera.getWorldPoint(
            centerX,
            centerY
          );

          const ratio = currentDistance / pinchDistance;

          this.targetZoom = Phaser.Math.Clamp(
            this.targetZoom * ratio,
            0.5,
            12
          );

          this.pinchAnchor = {
            worldX: worldPoint.x,
            worldY: worldPoint.y,
            screenX: centerX,
            screenY: centerY
          };
        }

        pinchDistance = currentDistance;
        return;
      }

      if (!dragging || !pointer.isDown || this.isPinching) {
        return;
      }

      // Independent horizontal and vertical movement
      const deltaX = pointer.x - previousX;
      const deltaY = pointer.y - previousY;

      this.targetScrollX -= deltaX / camera.zoom;
      this.targetScrollY -= deltaY / camera.zoom;

      previousX = pointer.x;
      previousY = pointer.y;
    });

    this.input.on('pointerup', pointer => {
      if (this.popupUsed) {
        this.popupUsed = false;
        return;
      }

      const first = this.input.pointer1;
      const second = this.input.pointer2;

      if (!first.isDown || !second.isDown) {
        pinchDistance = 0;
        dragging = false;
        this.isPinching = false;
        this.pinchAnchor = null;
      }

      if (this.isPinching) return;

      const moved = Phaser.Math.Distance.Between(
        dragStartX,
        dragStartY,
        pointer.x,
        pointer.y
      );

      if (moved > 10) return;
      if (isOnHUD(pointer.x, pointer.y)) return;

      const worldPoint = camera.getWorldPoint(
        pointer.x,
        pointer.y
      );

      this.selectPlotAt(worldPoint.x, worldPoint.y);
    });
  }

  update() {
    const camera = this.cameras.main;

    // Smooth zoom
    camera.zoom = Phaser.Math.Linear(
      camera.zoom,
      this.targetZoom,
      0.22
    );

    // Preserve the world point under the pinch midpoint
    if (this.pinchAnchor) {
      const anchor = this.pinchAnchor;

      const currentWorldPoint = camera.getWorldPoint(
        anchor.screenX,
        anchor.screenY
      );

      camera.scrollX +=
        anchor.worldX - currentWorldPoint.x;

      camera.scrollY +=
        anchor.worldY - currentWorldPoint.y;

      this.targetScrollX = camera.scrollX;
      this.targetScrollY = camera.scrollY;
    } else {
      camera.scrollX = Phaser.Math.Linear(
        camera.scrollX,
        this.targetScrollX,
        0.28
      );

      camera.scrollY = Phaser.Math.Linear(
        camera.scrollY,
        this.targetScrollY,
        0.28
      );
    }

    this.clampCamera();
  }

  clampCamera() {
    const camera = this.cameras.main;
    const bounds = this.worldBounds;

    // Visible world dimensions at current zoom
    const viewWidth = camera.width / camera.zoom;
    const viewHeight = camera.height / camera.zoom;

    let minX = bounds.left;
    let maxX = bounds.right - viewWidth;

    let minY = bounds.top;
    let maxY = bounds.bottom - viewHeight;

    // Center horizontally if viewport is wider than the world
    if (maxX < minX) {
      minX = maxX =
        (bounds.left + bounds.right - viewWidth) / 2;
    }

    // Center vertically if viewport is taller than the world
    if (maxY < minY) {
      minY = maxY =
        (bounds.top + bounds.bottom - viewHeight) / 2;
    }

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

    this.targetScrollX = Phaser.Math.Clamp(
      this.targetScrollX,
      minX,
      maxX
    );

    this.targetScrollY = Phaser.Math.Clamp(
      this.targetScrollY,
      minY,
      maxY
    );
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
