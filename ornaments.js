const assetDirectory = new URL('./assets/ornaments/', import.meta.url);

function imageLayer(file, className = '') {
  const image = new Image();
  image.className = `ornament-layer ${className}`.trim();
  image.src = new URL(file, assetDirectory).href;
  image.alt = '';
  image.draggable = false;
  return image;
}

export function createOrnament(kind) {
  const display = document.createElement('span');
  display.className = 'floating-ornament';
  display.dataset.kind = kind;
  display.setAttribute('aria-hidden', 'true');
  const art = document.createElement('span');
  art.className = `ornament-art ornament-${kind}`;

  switch (kind) {
    case 'sprout':
      art.append(
        imageLayer('sprout-pot.png'),
        imageLayer('sprout-stem.png'),
        imageLayer('sprout-leaf-left.png', 'sprout-leaf-left'),
        imageLayer('sprout-leaf-right.png', 'sprout-leaf-right'),
      );
      break;
    case 'sapling': {
      const plant = document.createElement('span');
      plant.className = 'sapling-plant';
      plant.append(
        imageLayer('sapling-trunk.png'),
        imageLayer('sapling-crown-left.png', 'sapling-crown-left'),
        imageLayer('sapling-crown-right.png', 'sapling-crown-right'),
        imageLayer('sapling-crown-top.png', 'sapling-crown-top'),
      );
      art.append(imageLayer('sapling-pot.png'), plant);
      break;
    }
    case 'zelkova':
      art.append(imageLayer('zelkova.webp'));
      break;
    case 'woodland': {
      const window = document.createElement('span');
      window.className = 'painting-window';
      window.append(
        imageLayer('forest-floor.webp'),
        imageLayer('forest-trees.webp', 'painting-trees'),
        imageLayer('forest-rays.png', 'painting-rays'),
        imageLayer('forest-rocks.png'),
        imageLayer('forest-flowers-left.png', 'painting-flowers-left'),
        imageLayer('forest-flowers-right.png', 'painting-flowers-right'),
      );
      art.append(window, imageLayer('frame.webp'));
      break;
    }
  }
  display.append(art);
  return display;
}
