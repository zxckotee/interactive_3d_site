/**
 * 3D просмотрщик на Three.js
 * Обеспечивает загрузку и интерактивный просмотр FBX моделей
 */

class Viewer3D {
  constructor() {
    this.container = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.currentModel = null;
    this.lights = {};
    this.helpers = {};
    
    // Настройки
    this.settings = {
      enableGrid: true,
      enableAxes: false,
      enableWireframe: false,
      enableShadows: true,
      backgroundColor: 0x282c34,
      gridSize: 20,
      gridDivisions: 20
    };

    this.isInitialized = false;
    this.animationId = null;
    
    console.log('🎨 3D Viewer инициализируется...');
  }

  /**
   * Инициализация просмотрщика
   */
  init() {
    this.container = document.getElementById('scene-container');
    if (!this.container) {
      console.error('❌ Контейнер для 3D сцены не найден');
      return false;
    }

    try {
      this.setupScene();
      this.setupCamera();
      this.setupRenderer();
      this.setupLights();
      this.setupControls();
      this.setupHelpers();
      this.setupEventListeners();
      this.startRenderLoop();
      
      this.isInitialized = true;
      console.log('✅ 3D Viewer успешно инициализирован');
      return true;
    } catch (error) {
      console.error('❌ Ошибка инициализации 3D Viewer:', error);
      return false;
    }
  }

  /**
   * Настройка сцены Three.js
   */
  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.settings.backgroundColor);
    
    // Включаем туман для лучшего визуального эффекта
    this.scene.fog = new THREE.Fog(this.settings.backgroundColor, 1, 1000);
  }

  /**
   * Настройка камеры
   */
  setupCamera() {
    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
    
    // Начальная позиция камеры
    this.camera.position.set(10, 10, 10);
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Настройка рендерера
   */
  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({ 
      antialias: true,
      alpha: true 
    });
    
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // Включаем тени если поддерживается
    this.renderer.shadowMap.enabled = this.settings.enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Настройки рендерера
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    
    this.container.appendChild(this.renderer.domElement);
  }

  /**
   * Настройка освещения
   */
  setupLights() {
    // Основной направленный свет
    this.lights.directional = new THREE.DirectionalLight(0xffffff, 1);
    this.lights.directional.position.set(50, 50, 50);
    this.lights.directional.castShadow = this.settings.enableShadows;
    this.lights.directional.shadow.mapSize.width = 2048;
    this.lights.directional.shadow.mapSize.height = 2048;
    this.lights.directional.shadow.camera.near = 0.5;
    this.lights.directional.shadow.camera.far = 500;
    this.lights.directional.shadow.camera.left = -50;
    this.lights.directional.shadow.camera.right = 50;
    this.lights.directional.shadow.camera.top = 50;
    this.lights.directional.shadow.camera.bottom = -50;
    this.scene.add(this.lights.directional);

    // Заполняющий свет (мягкое освещение)
    this.lights.ambient = new THREE.AmbientLight(0x404040, 0.4);
    this.scene.add(this.lights.ambient);

    // Дополнительный свет сзади
    this.lights.back = new THREE.DirectionalLight(0x0c0c0c, 0.15);
    this.lights.back.position.set(-50, -50, -50);
    this.scene.add(this.lights.back);

    // Полусферическое освещение для реалистичности
    this.lights.hemisphere = new THREE.HemisphereLight(0xffeeb1, 0x080820, 0.2);
    this.scene.add(this.lights.hemisphere);
  }

  /**
   * Настройка элементов управления
   */
  setupControls() {
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    
    // Настройки элементов управления
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 100;
    this.controls.maxPolarAngle = Math.PI;
    
    // События элементов управления
    this.controls.addEventListener('change', () => {
      if (!this.isAnimating) {
        this.render();
      }
    });
  }

  /**
   * Настройка вспомогательных элементов
   */
  setupHelpers() {
    // Сетка
    this.helpers.grid = new THREE.GridHelper(
      this.settings.gridSize, 
      this.settings.gridDivisions, 
      0x888888, 
      0x444444
    );
    this.helpers.grid.visible = this.settings.enableGrid;
    this.scene.add(this.helpers.grid);

    // Оси координат
    this.helpers.axes = new THREE.AxesHelper(5);
    this.helpers.axes.visible = this.settings.enableAxes;
    this.scene.add(this.helpers.axes);

    // Плоскость для теней
    if (this.settings.enableShadows) {
      const planeGeometry = new THREE.PlaneGeometry(100, 100);
      const planeMaterial = new THREE.ShadowMaterial({ opacity: 0.2 });
      this.helpers.shadowPlane = new THREE.Mesh(planeGeometry, planeMaterial);
      this.helpers.shadowPlane.rotation.x = -Math.PI / 2;
      this.helpers.shadowPlane.position.y = -0.01;
      this.helpers.shadowPlane.receiveShadow = true;
      this.scene.add(this.helpers.shadowPlane);
    }
  }

  /**
   * Настройка обработчиков событий
   */
  setupEventListeners() {
    // Изменение размера окна
    window.addEventListener('resize', () => {
      this.onWindowResize();
    });

    // Кнопки управления
    const resetCameraBtn = document.getElementById('resetCamera');
    if (resetCameraBtn) {
      resetCameraBtn.addEventListener('click', () => {
        this.resetCamera();
      });
    }

    const toggleWireframeBtn = document.getElementById('toggleWireframe');
    if (toggleWireframeBtn) {
      toggleWireframeBtn.addEventListener('click', () => {
        this.toggleWireframe();
      });
    }

    const toggleGridBtn = document.getElementById('toggleGrid');
    if (toggleGridBtn) {
      toggleGridBtn.addEventListener('click', () => {
        this.toggleGrid();
      });
    }

    console.log('🎮 Обработчики событий настроены');
  }

  /**
   * Обработка изменения размера окна
   */
  onWindowResize() {
    if (!this.camera || !this.renderer || !this.container) {
      return;
    }

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.render();
  }

  /**
   * Загрузка FBX модели
   */
  async loadModel(modelPath) {
    if (!this.isInitialized) {
      console.error('❌ 3D Viewer не инициализирован');
      return false;
    }

    try {
      console.log('📥 Загрузка модели:', modelPath);
      
      // Удаляем предыдущую модель
      this.clearModel();
      
      // Показываем индикатор загрузки
      this.showLoadingIndicator(true);
      
      const loader = new THREE.FBXLoader();
      
      return new Promise((resolve, reject) => {
        loader.load(
          modelPath,
          (object) => {
            this.onModelLoaded(object);
            resolve(true);
          },
          (progress) => {
            const percentComplete = (progress.loaded / progress.total) * 100;
            console.log('📥 Загрузка модели:', Math.round(percentComplete) + '%');
          },
          (error) => {
            console.error('❌ Ошибка загрузки модели:', error);
            this.showLoadingIndicator(false);
            reject(error);
          }
        );
      });

    } catch (error) {
      console.error('❌ Ошибка при загрузке модели:', error);
      this.showLoadingIndicator(false);
      return false;
    }
  }

  /**
   * Обработка загруженной модели
   */
  onModelLoaded(object) {
    console.log('✅ Модель загружена:', object);
    
    this.currentModel = object;
    
    // Настройка материалов и теней
    this.setupModelMaterials(object);
    
    // Центрирование модели
    this.centerModel(object);
    
    // Добавление в сцену
    this.scene.add(object);
    
    // Настройка камеры для модели
    this.fitModelInView(object);
    
    this.showLoadingIndicator(false);
    
    console.log('✅ Модель успешно добавлена в сцену');
  }

  /**
   * Настройка материалов модели
   */
  setupModelMaterials(object) {
    object.traverse((child) => {
      if (child.isMesh) {
        // Включаем тени
        child.castShadow = this.settings.enableShadows;
        child.receiveShadow = this.settings.enableShadows;
        
        // Настройка материала
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(material => {
              this.configureMaterial(material);
            });
          } else {
            this.configureMaterial(child.material);
          }
        }
      }
    });
  }

  /**
   * Настройка индивидуального материала
   */
  configureMaterial(material) {
    if (material.isMeshBasicMaterial) {
      // Конвертируем в более реалистичный материал
      const newMaterial = new THREE.MeshLambertMaterial({
        color: material.color,
        map: material.map,
        transparent: material.transparent,
        opacity: material.opacity
      });
      return newMaterial;
    }
    
    // Для других типов материалов просто включаем нужные свойства
    material.needsUpdate = true;
    return material;
  }

  /**
   * Центрирование модели
   */
  centerModel(object) {
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    
    object.position.x = -center.x;
    object.position.y = -box.min.y;
    object.position.z = -center.z;
  }

  /**
   * Подгонка камеры под размер модели
   */
  fitModelInView(object) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    
    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = this.camera.fov * (Math.PI / 180);
    let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
    
    cameraZ *= 1.5; // Отступ
    
    this.camera.position.set(cameraZ, cameraZ, cameraZ);
    this.camera.lookAt(center);
    
    this.controls.target.copy(center);
    this.controls.update();
    
    console.log('📐 Камера настроена для модели');
  }

  /**
   * Очистка текущей модели
   */
  clearModel() {
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
      
      // Очистка геометрии и материалов
      this.currentModel.traverse((child) => {
        if (child.geometry) {
          child.geometry.dispose();
        }
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(material => material.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      
      this.currentModel = null;
      console.log('🗑️ Предыдущая модель удалена');
    }
  }

  /**
   * Сброс камеры
   */
  resetCamera() {
    if (this.currentModel) {
      this.fitModelInView(this.currentModel);
    } else {
      this.camera.position.set(10, 10, 10);
      this.camera.lookAt(0, 0, 0);
      this.controls.target.set(0, 0, 0);
    }
    this.controls.update();
    console.log('📷 Камера сброшена');
  }

  /**
   * Переключение каркасного режима
   */
  toggleWireframe() {
    this.settings.enableWireframe = !this.settings.enableWireframe;
    
    if (this.currentModel) {
      this.currentModel.traverse((child) => {
        if (child.isMesh && child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(material => {
              material.wireframe = this.settings.enableWireframe;
            });
          } else {
            child.material.wireframe = this.settings.enableWireframe;
          }
        }
      });
    }

    const btn = document.getElementById('toggleWireframe');
    if (btn) {
      btn.classList.toggle('active', this.settings.enableWireframe);
    }
    
    console.log('🔗 Каркасный режим:', this.settings.enableWireframe);
  }

  /**
   * Переключение сетки
   */
  toggleGrid() {
    this.settings.enableGrid = !this.settings.enableGrid;
    
    if (this.helpers.grid) {
      this.helpers.grid.visible = this.settings.enableGrid;
    }

    const btn = document.getElementById('toggleGrid');
    if (btn) {
      btn.classList.toggle('active', this.settings.enableGrid);
    }
    
    console.log('📐 Сетка:', this.settings.enableGrid);
  }

  /**
   * Показ/скрытие индикатора загрузки
   */
  showLoadingIndicator(show) {
    // Здесь можно добавить индикатор загрузки
    console.log(show ? '⏳ Загрузка...' : '✅ Загрузка завершена');
  }

  /**
   * Цикл рендеринга
   */
  startRenderLoop() {
    const animate = () => {
      this.animationId = requestAnimationFrame(animate);
      
      if (this.controls) {
        this.controls.update();
      }
      
      this.render();
    };
    
    animate();
    console.log('🔄 Цикл рендеринга запущен');
  }

  /**
   * Рендеринг сцены
   */
  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Получение текущей модели
   */
  getCurrentModel() {
    return this.currentModel;
  }

  /**
   * Проверка инициализации
   */
  isReady() {
    return this.isInitialized;
  }

  /**
   * Уничтожение просмотрщика
   */
  dispose() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    
    this.clearModel();
    
    if (this.renderer) {
      this.renderer.dispose();
      this.container?.removeChild(this.renderer.domElement);
    }
    
    if (this.controls) {
      this.controls.dispose();
    }
    
    this.isInitialized = false;
    console.log('🗑️ 3D Viewer уничтожен');
  }
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
  window.viewer3d = new Viewer3D();
  window.viewer3d.init();
});

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Viewer3D;
}