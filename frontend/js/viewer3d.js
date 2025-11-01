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
    
    // Инициализируем после загрузки DOM
    this.init();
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
    
    // Устанавливаем начальную позицию камеры
    this.camera.position.set(5, 5, 5);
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
    this.renderer.setClearColor(this.settings.backgroundColor);
    
    // Исправляем устаревший API
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    
    if (this.settings.enableShadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    
    this.container.appendChild(this.renderer.domElement);
  }

  /**
   * Настройка освещения
   */
  setupLights() {
    // Основной направленный свет
    this.lights.directional = new THREE.DirectionalLight(0xffffff, 1);
    this.lights.directional.position.set(5, 5, 5);
    this.lights.directional.castShadow = true;
    this.lights.directional.shadow.mapSize.width = 2048;
    this.lights.directional.shadow.mapSize.height = 2048;
    this.scene.add(this.lights.directional);

    // Окружающий свет
    this.lights.ambient = new THREE.AmbientLight(0x404040, 0.4);
    this.scene.add(this.lights.ambient);

    // Вспомогательный свет
    this.lights.hemisphere = new THREE.HemisphereLight(0xffffbb, 0x080820, 0.3);
    this.scene.add(this.lights.hemisphere);
  }

  /**
   * Настройка контроллеров камеры
   */
  setupControls() {
    if (!window.OrbitControls) {
      console.error('❌ OrbitControls не загружен');
      return;
    }
    
    this.controls = new window.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.enableZoom = true;
    this.controls.enableRotate = true;
    this.controls.enablePan = true;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.5;
    
    console.log('✅ OrbitControls инициализированы');
  }

  /**
   * Настройка вспомогательных объектов
   */
  setupHelpers() {
    // Сетка
    if (this.settings.enableGrid) {
      this.helpers.grid = new THREE.GridHelper(
        this.settings.gridSize, 
        this.settings.gridDivisions,
        0x888888,
        0x444444
      );
      this.scene.add(this.helpers.grid);
    }

    // Оси координат
    if (this.settings.enableAxes) {
      this.helpers.axes = new THREE.AxesHelper(5);
      this.scene.add(this.helpers.axes);
    }
  }

  /**
   * Настройка обработчиков событий
   */
  setupEventListeners() {
    // Изменение размера окна
    window.addEventListener('resize', this.handleResize.bind(this));

    // Обработчики кнопок управления
    const resetCameraBtn = document.getElementById('resetCamera');
    const toggleWireframeBtn = document.getElementById('toggleWireframe');
    const toggleGridBtn = document.getElementById('toggleGrid');

    if (resetCameraBtn) {
      resetCameraBtn.addEventListener('click', this.resetCamera.bind(this));
    }

    if (toggleWireframeBtn) {
      toggleWireframeBtn.addEventListener('click', this.toggleWireframe.bind(this));
    }

    if (toggleGridBtn) {
      toggleGridBtn.addEventListener('click', this.toggleGrid.bind(this));
    }
  }

  /**
   * Запуск цикла рендеринга
   */
  startRenderLoop() {
    const animate = () => {
      this.animationId = requestAnimationFrame(animate);
      
      if (this.controls) {
        this.controls.update();
      }
      
      this.renderer.render(this.scene, this.camera);
    };
    
    animate();
    console.log('🔄 Цикл рендеринга запущен');
  }

  /**
   * Остановка рендеринга
   */
  stopRenderLoop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * Обработка изменения размера окна
   */
  handleResize() {
    if (!this.camera || !this.renderer) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Сброс камеры в исходное положение
   */
  resetCamera() {
    if (!this.camera || !this.controls) return;

    this.camera.position.set(5, 5, 5);
    this.camera.lookAt(0, 0, 0);
    this.controls.reset();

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

    console.log(`🔲 Каркасный режим: ${this.settings.enableWireframe ? 'включен' : 'выключен'}`);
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

    console.log(`⚏ Сетка: ${this.settings.enableGrid ? 'показана' : 'скрыта'}`);
  }

  /**
   * Загрузка FBX модели
   */
  async loadModel(url) {
    if (!window.FBXLoader) {
      throw new Error('FBXLoader не загружен');
    }

    return new Promise((resolve, reject) => {
      const loader = new THREE.FBXLoader();
      
      loader.load(
        url,
        (object) => {
          // Удаляем предыдущую модель
          if (this.currentModel) {
            this.scene.remove(this.currentModel);
          }

          // Настраиваем новую модель
          this.currentModel = object;
          this.setupModel(this.currentModel);
          this.scene.add(this.currentModel);
          
          // Центрируем камеру на модель
          this.centerCameraOnModel();
          
          console.log('✅ FBX модель загружена:', url);
          resolve(this.currentModel);
        },
        (progress) => {
          const percentage = (progress.loaded / progress.total) * 100;
          console.log(`📥 Загрузка модели: ${percentage.toFixed(1)}%`);
        },
        (error) => {
          console.error('❌ Ошибка загрузки модели:', error);
          reject(error);
        }
      );
    });
  }

  /**
   * Настройка загруженной модели
   */
  setupModel(model) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    // Центрируем модель
    model.position.sub(center);

    // Настраиваем материалы и тени
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        
        if (child.material) {
          // Применяем настройки материала
          if (Array.isArray(child.material)) {
            child.material.forEach(material => {
              material.wireframe = this.settings.enableWireframe;
            });
          } else {
            child.material.wireframe = this.settings.enableWireframe;
          }
        }
      }
    });

    console.log('🔧 Модель настроена, размер:', size);
  }

  /**
   * Центрирование камеры на модель
   */
  centerCameraOnModel() {
    if (!this.currentModel || !this.camera || !this.controls) return;

    const box = new THREE.Box3().setFromObject(this.currentModel);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const distance = Math.max(size.x, size.y, size.z) * 2;
    
    this.camera.position.set(
      center.x + distance,
      center.y + distance,
      center.z + distance
    );
    
    this.camera.lookAt(center);
    this.controls.target.copy(center);
    this.controls.update();

    console.log('📷 Камера центрирована на модель');
  }

  /**
   * Очистка сцены
   */
  clear() {
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
      this.currentModel = null;
    }
  }

  /**
   * Освобождение ресурсов
   */
  dispose() {
    this.stopRenderLoop();
    
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
    }
    
    if (this.renderer) {
      this.renderer.dispose();
    }
    
    this.isInitialized = false;
    console.log('🗑️ 3D Viewer освобожден');
  }
}

// Экспорт по умолчанию
export default Viewer3D;