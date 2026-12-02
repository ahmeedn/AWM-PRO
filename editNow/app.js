let currentImage = null;
        let originalImage = null; // لحفظ الصورة الأصلية
        let currentRotation = 0;
        let currentFlip = 1;
        let brightness = 100;
        let contrast = 100;
        let saturation = 100;
        let currentFilter = 'none';
        let isCropping = false;
        let cropData = { x: 50, y: 50, width: 300, height: 300 };
        let isDragging = false;
        let isResizing = false;
        let currentHandle = null;
        let startX, startY;
        let layers = [];
        let selectedLayer = null;
        let selectedLayersList = []; // قائمة بجميع العناصر المحددة
        let selectedTextLayersList = []; // قائمة بجميع طبقات النص المحددة
        let isDraggingMultiple = false; // حالة سحب عناصر متعددة
        let layerCounter = 0;
        let isDraggingLayer = false;
        let isResizingLayer = false;
        let isRotatingLayer = false;
        let startAngle = 0;
        let textCounter = 0;
        let isDrawing = false;
        let drawingContext = null;
        let lastX = 0;
        let lastY = 0;
        let isDrawingMode = false;
        let brushOpacity = 100;
        let brushPattern = 'solid';
        let isShapeMode = false;
        let selectedShapeType = null;
        let shapeStartX = 0;
        let shapeStartY = 0;
        let isDrawingShape = false;
        let shapeCanvas = null;
        let shapeContext = null;
        let selectedTextElement = null;
        let tempShapeElement = null;
        let autoSaveTimer = null;
        let canvasScale = 1;
        const MIN_ZOOM = 0.25;
        const MAX_ZOOM = 3;
        let isHandMode = false;
        let isPanningCanvas = false;
        let panStartX = 0;
        let panStartY = 0;
        let panScrollLeft = 0;
        let panScrollTop = 0;
        const LOCAL_STORAGE_KEY = 'awm_photoshop_project_state_v1';
        let isSelecting = false;
        let selectionStartX = 0;
        let selectionStartY = 0;
        let selectionBox = null;
let isDraggingText = false; 
const toggleSelectBtn = document.getElementById('toggleSelectBtn');
let pen = document.querySelector("#pen");
let currentCropShape = 'rectangle';
let cropShapePicker = null;
let freeCutCanvas = null;
let freeCutContext = null;
let freeCutActions = null;
let isFreeCutMode = false;
let isFreeCutDrawing = false;
let freeCutPoints = [];
let isEraserMode = false;
let isLayerEraserMode = false;
let layerEraserSize = 20;
let layerEraserCanvas = null;
let layerEraserContext = null;
let isLayerEraserDrawing = false;
let layerEraserLastX = 0;
let layerEraserLastY = 0;
let isUnlocked = false
        function loadImage(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    currentImage = e.target.result;
                    originalImage = e.target.result; // حفظ الصورة الأصلية
                    
                    // إخفاء placeholder
                    document.getElementById('placeholder').classList.add('hidden');
                    
                    // تحويل الصورة إلى layer
                    const imgElement = new Image();
                    imgElement.onload = function() {
                        layerCounter++;
                        const layerId = 'layer-' + layerCounter;
                        
                        const canvas = document.getElementById('canvas');
                        const canvasWidth = parseInt(canvas.style.width) || 600;
                        const canvasHeight = parseInt(canvas.style.height) || 500;
                        
                        // حساب الحجم المناسب للصورة
                        let layerWidth = this.width;
                        let layerHeight = this.height;
                        const maxWidth = canvasWidth;
                        const maxHeight = canvasHeight;
                        
                        if (layerWidth > maxWidth || layerHeight > maxHeight) {
                            const scale = Math.min(maxWidth / layerWidth, maxHeight / layerHeight);
                            layerWidth = layerWidth * scale;
                            layerHeight = layerHeight * scale;
                        }
                        
                        const layerData = {
                            id: layerId,
                            src: currentImage,
                            x: (canvasWidth - layerWidth) / 2,
                            y: (canvasHeight - layerHeight) / 2,
                            width: layerWidth,
                            height: layerHeight,
                            rotation: 0,
                            brightness: 100,
                            contrast: 100,
                            saturation: 100,
                            filter: 'none',
                            filterValue: 10,
                            locked: false,
                            name: file.name,
                            isMainImage: true
                        };
                        
                        layers.push(layerData);
                        createLayerElement(layerData);
                        updateLayersList();
                        scheduleAutoSave();
                        
                        // تحديث التفاصيل
                        document.getElementById('dimensions').textContent = `${this.width} × ${this.height} بكسل`;
                        document.getElementById('fileSize').textContent = `${(file.size / 1024).toFixed(2)} كيلوبايت`;
                        document.getElementById('fileType').textContent = file.type;
                    };
                    imgElement.src = currentImage;
                };
                reader.readAsDataURL(file);
            }
        }
        
        function createBackgroundLayer() {
            // تم تعطيل إنشاء طبقة الخلفية
            return;
        }
        
        // إنشاء layer أبيض عند تحميل الصفحة
        window.addEventListener('DOMContentLoaded', function() {
            // createBackgroundLayer(); // تم تعطيل طبقة الخلفية
            initSelectionBox();
        });

        function applyFilter(filter) {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to apply the filter', 'warning');                return;
            }
            selectedLayer.filter = filter;
            updateLayerFilters(selectedLayer);
        }

        function updateBrightness(value) {
            if (!selectedLayer || selectedLayer.isBackground) {
                return;
            }
            selectedLayer.brightness = parseInt(value);
            updateLayerFilters(selectedLayer);
        }

        function updateContrast(value) {
            if (!selectedLayer || selectedLayer.isBackground) {
                return;
            }
            selectedLayer.contrast = parseInt(value);
            updateLayerFilters(selectedLayer);
        }

        function updateSaturation(value) {
            if (!selectedLayer || selectedLayer.isBackground) {
                return;
            }
            selectedLayer.saturation = parseInt(value);
            updateLayerFilters(selectedLayer);
        }

        function updateImageStyle(aaa) {
            // هذه الدالة للتوافق مع الكود القديم، لكن الآن نستخدم updateLayerFilters
            if (selectedLayer && !selectedLayer.isBackground) {
                selectedLayer.filterValue = parseInt(aaa) || 10;
                updateLayerFilters(selectedLayer);
            }
        }

        function updateLayerFilters(layerData) {
            if (!layerData) return;
            
            const layerDiv = document.getElementById(layerData.id);
            if (!layerDiv) return;
            
            const img = layerDiv.querySelector('img');
            if (!img) return;
            
            let filterString = `brightness(${layerData.brightness || 100}%) contrast(${layerData.contrast || 100}%) saturate(${layerData.saturation || 100}%)`;
            
            const filter = layerData.filter || 'none';
            const filterValue = layerData.filterValue || 10;
            
            switch(filter) {
                case 'grayscale':
                    filterString += ` grayscale(${filterValue}%)`;
                    break;
                case 'sepia':
                    filterString += ` sepia(${filterValue}%)`;
                    break;
                case 'blur':
                    filterString += ` blur(${filterValue}px)`;
                    break;
                case 'brightness':
                    filterString += ` brightness(${filterValue}%)`;
                    break;
                case 'contrast':
                    filterString += ` contrast(${filterValue}%)`;
                    break;
            }
            
            img.style.filter = filterString;
        }

        function rotateImage() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to rotate', 'warning');
                                return;
            }
            selectedLayer.rotation = (selectedLayer.rotation || 0) + 90;
            if (selectedLayer.rotation >= 360) selectedLayer.rotation = 0;
            updateLayerPosition(selectedLayer);
        }

        function flipImage() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer for reflection', 'warning');           
                     return;
            }
            const layerDiv = document.getElementById(selectedLayer.id);
            const img = layerDiv.querySelector('img');
            if (img) {
                const currentScale = img.style.transform.includes('scaleX(-1)') ? 1 : -1;
                img.style.transform = `scaleX(${currentScale})`;
            }
        }

        // دوال أداة قص الخلفية
        function showBackgroundRemover() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to cut the background', 'warning');       
                         return;
            }
            
            // إخفاء اللوحات الأخرى
            document.getElementById('drawingTools').classList.remove('active');
            document.getElementById('shapeProperties').classList.remove('active');
            
            // إظهار لوحة قص الخلفية
            const panel = document.getElementById('backgroundRemoverPanel');
            if (panel) {
                panel.classList.add('active');
            }
        }
        
        function toggleAutoColor() {
            const autoColorCheck = document.getElementById('autoColorCheck');
            const colorPicker = document.getElementById('backgroundColorPicker');
            if (autoColorCheck && colorPicker) {
                colorPicker.disabled = autoColorCheck.checked;
            }
        }
        
        function updateTolerance() {
            const slider = document.getElementById('toleranceSlider');
            const value = document.getElementById('toleranceValue');
            if (slider && value) {
                value.textContent = slider.value;
            }
        }
        
        function cancelBackgroundRemoval() {
            const panel = document.getElementById('backgroundRemoverPanel');
            if (panel) {
                panel.classList.remove('active');
            }
        }
        
        function applyBackgroundRemoval() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to cut the background', 'warning');
                                return;
            }
               

            
            
            const autoColor = document.getElementById('autoColorCheck').checked;
            const tolerance = parseInt(document.getElementById('toleranceSlider').value);
            let backgroundColor = '#ffffff';
            
            if (!autoColor) {
                backgroundColor = document.getElementById('backgroundColorPicker').value;
            }
            
            // إنشاء canvas للصورة
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function() {
                const canvas = document.createElement('canvas');
                canvas.width = this.width;
                canvas.height = this.height;
                const ctx = canvas.getContext('2d');
                
                // رسم الصورة على canvas
                ctx.drawImage(this, 0, 0);
                
                // الحصول على بيانات البكسل
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                
                // تحويل لون الخلفية إلى RGB
                let bgR, bgG, bgB;
                if (autoColor) {
                    // استخدام لون الزاوية اليسرى العليا (عادة الخلفية)
                    bgR = data[0];
                    bgG = data[1];
                    bgB = data[2];
                } else {
                    // تحويل hex إلى RGB
                    const hex = backgroundColor.replace('#', '');
                    bgR = parseInt(hex.substring(0, 2), 16);
                    bgG = parseInt(hex.substring(2, 4), 16);
                    bgB = parseInt(hex.substring(4, 6), 16);
                }
                
                // معالجة كل بكسل
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    
                    // حساب المسافة بين لون البكسل ولون الخلفية
                    const distance = Math.sqrt(
                        Math.pow(r - bgR, 2) +
                        Math.pow(g - bgG, 2) +
                        Math.pow(b - bgB, 2)
                    );
                    
                    // إذا كان البكسل قريباً من لون الخلفية، اجعله شفافاً
                    if (distance <= tolerance) {
                        data[i + 3] = 0; // alpha = 0 (شفاف)
                    }
                }
                
                // تطبيق التغييرات
                ctx.putImageData(imageData, 0, 0);
                
                // تحويل canvas إلى صورة
                const newImageSrc = canvas.toDataURL('image/png');
                
                // تحديث الطبقة
                selectedLayer.src = newImageSrc;
                const layerDiv = document.getElementById(selectedLayer.id);
                if (layerDiv) {
                    const layerImg = layerDiv.querySelector('img');
                    if (layerImg) {
                        layerImg.src = newImageSrc;
                    }
                }
                
                // إخفاء اللوحة
                cancelBackgroundRemoval();
                
                // حفظ التغييرات
                scheduleAutoSave();
                
                showPopup('✅ Background cropped successfully!', 'success');

};

img.onerror = function() {
showPopup('❌ Image loading error', 'error');

};

img.src = selectedLayer.src;

}

function cropImage() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to crop', 'warning');
                return;
            }

            if (isFreeCutMode) {
                cancelFreeCut();
            }

            isCropping = true;
            const overlay = document.getElementById('cropOverlay');
            const buttons = document.getElementById('cropButtons');
            overlay.classList.add('active');
            buttons.classList.add('active');

            if (!cropShapePicker) {
                cropShapePicker = document.getElementById('cropShapePicker');
            }
            if (cropShapePicker) {
                cropShapePicker.classList.add('active');
                selectCropShape(currentCropShape);
            }
            
            // تهيئة صندوق القص في المنتصف
            const canvas = document.getElementById('canvas');
            const canvasWidth = canvas ? canvas.offsetWidth : 600;
            const canvasHeight = canvas ? canvas.offsetHeight : 500;

            cropData = {
                x: canvasWidth / 4,
                y: canvasHeight / 4,
                width: canvasWidth / 2,
                height: canvasHeight / 2
            };
            updateCropBox();
            initCropHandlers();
        }

        function updateCropBox() {
            const box = document.getElementById('cropBox');
            if (!box) return;
            const previewStyles = getCropShapePreviewStyles(currentCropShape);
            box.style.borderRadius = previewStyles.borderRadius;
            box.style.clipPath = previewStyles.clipPath;
            box.style.left = cropData.x + 'px';
            box.style.top = cropData.y + 'px';
            box.style.width = cropData.width + 'px';
            box.style.height = cropData.height + 'px';
        }

        function getCropShapePreviewStyles(shape) {
            switch (shape) {
                case 'circle':
                    return { borderRadius: '50%', clipPath: 'none' };
                case 'rounded':
                    return { borderRadius: '30px', clipPath: 'none' };
                case 'triangle':
                    return { borderRadius: '0', clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' };
                case 'diamond':
                    return { borderRadius: '0', clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' };
                default:
                    return { borderRadius: '0', clipPath: 'none' };
            }
        }

        function selectCropShape(shape) {
            currentCropShape = shape || 'rectangle';
            if (!cropShapePicker) {
                cropShapePicker = document.getElementById('cropShapePicker');
            }
            if (cropShapePicker) {
                cropShapePicker.querySelectorAll('.crop-shape-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.shape === currentCropShape);
                });
            }
            if (isCropping) {
                updateCropBox();
            }
        }

        function applyShapeMaskToCanvas(ctx, width, height, shape) {
            if (!ctx || !shape || shape === 'rectangle') {
                return;
            }
            ctx.save();
            ctx.globalCompositeOperation = 'destination-in';
            ctx.beginPath();
            switch (shape) {
                case 'circle':
                    ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
                    break;
                case 'rounded':
                    drawRoundedRectPath(ctx, 0, 0, width, height, Math.min(width, height) * 0.2);
                    break;
                case 'triangle':
                    ctx.moveTo(width / 2, 0);
                    ctx.lineTo(0, height);
                    ctx.lineTo(width, height);
                    ctx.closePath();
                    break;
                case 'diamond':
                    ctx.moveTo(width / 2, 0);
                    ctx.lineTo(width, height / 2);
                    ctx.lineTo(width / 2, height);
                    ctx.lineTo(0, height / 2);
                    ctx.closePath();
                    break;
                default:
                    ctx.rect(0, 0, width, height);
                    ctx.closePath();
            }
            ctx.fill();
            ctx.restore();
        }

        function drawRoundedRectPath(ctx, x, y, width, height, radius) {
            const r = Math.min(radius, width / 2, height / 2);
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + width, y, x + width, y + height, r);
            ctx.arcTo(x + width, y + height, x, y + height, r);
            ctx.arcTo(x, y + height, x, y, r);
            ctx.arcTo(x, y, x + width, y, r);
        }

        function initCropHandlers() {
            const box = document.getElementById('cropBox');
            const handles = document.querySelectorAll('.crop-handle');
            
            // سحب الصندوق
            box.addEventListener('mousedown', (e) => {
                if (e.target.classList.contains('crop-handle')) return;
                isDragging = true;
                const pointer = getCanvasPointerPosition(e);
                startX = pointer.x - cropData.x;
                startY = pointer.y - cropData.y;
            });

            // تغيير الحجم
            handles.forEach(handle => {
                handle.addEventListener('mousedown', (e) => {
                    e.stopPropagation();
                    isResizing = true;
                    currentHandle = handle.classList[1];
                    const pointer = getCanvasPointerPosition(e);
                    startX = pointer.x;
                    startY = pointer.y;
                });
            });

            document.addEventListener('mousemove', (e) => {
                if (isDragging) {
                    const pointer = getCanvasPointerPosition(e);
                    cropData.x = pointer.x - startX;
                    cropData.y = pointer.y - startY;
                    updateCropBox();
                } else if (isResizing) {
                    const pointer = getCanvasPointerPosition(e);
                    const dx = pointer.x - startX;
                    const dy = pointer.y - startY;
                    
                    switch(currentHandle) {
                        case 'se':
                            cropData.width += dx;
                            cropData.height += dy;
                            break;
                        case 'sw':
                            cropData.width -= dx;
                            cropData.height += dy;
                            cropData.x += dx;
                            break;
                        case 'ne':
                            cropData.width += dx;
                            cropData.height -= dy;
                            cropData.y += dy;
                            break;
                        case 'nw':
                            cropData.width -= dx;
                            cropData.height -= dy;
                            cropData.x += dx;
                            cropData.y += dy;
                            break;
                    }
                    
                    startX = pointer.x;
                    startY = pointer.y;
                    updateCropBox();
                }
            });

            document.addEventListener('mouseup', () => {
                isDragging = false;
                isResizing = false;
                currentHandle = null;
            });
        }

        function applyCrop() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to cut', 'warning');        
                        return;
            }
            
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            // إنشاء صورة مؤقتة لحساب النسب
            const tempImg = new Image();
            tempImg.onload = function() {
                const layerDiv = document.getElementById(selectedLayer.id);
                const scaleX = tempImg.width / selectedLayer.width;
                const scaleY = tempImg.height / selectedLayer.height;
                
                const cropX = Math.max(0, (cropData.x - selectedLayer.x) * scaleX);
                const cropY = Math.max(0, (cropData.y - selectedLayer.y) * scaleY);
                const cropWidth = Math.min(tempImg.width, cropData.width * scaleX);
                const cropHeight = Math.min(tempImg.height, cropData.height * scaleY);
                
                canvas.width = cropWidth;
                canvas.height = cropHeight;
                
                ctx.drawImage(tempImg, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
                applyShapeMaskToCanvas(ctx, cropWidth, cropHeight, currentCropShape);
                
                // تحديث الطبقة
                selectedLayer.src = canvas.toDataURL();
                selectedLayer.width = cropWidth / scaleX;
                selectedLayer.height = cropHeight / scaleY;
                updateLayerPosition(selectedLayer);
                
                // تحديث الصورة في layer
                const layerImg = layerDiv.querySelector('img');
                if (layerImg) {
                    layerImg.src = selectedLayer.src;
                    layerImg.style.borderRadius = '0';
                    layerImg.style.clipPath = 'none';
                }
                
                cancelCrop();
            };
            tempImg.src = selectedLayer.src;
        }

        function cancelCrop() {
            isCropping = false;
            const overlay = document.getElementById('cropOverlay');
            const buttons = document.getElementById('cropButtons');
            overlay.classList.remove('active');
            buttons.classList.remove('active');
            if (!cropShapePicker) {
                cropShapePicker = document.getElementById('cropShapePicker');
            }
            if (cropShapePicker) {
                cropShapePicker.classList.remove('active');
            }
        }

        function startFreeCutMode() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to cut', 'warning');
                return;
            }
            if (isFreeCutMode) {
                cancelFreeCut();
                return;
            }
            if (isCropping) {
                cancelCrop();
            }
            if (isDrawingMode) {
                cancelDrawing();
            }
            const canvasElement = ensureFreeCutCanvas();
            if (!canvasElement) {
                showPopup('⚠️ Unable to prepare the free cut canvas', 'warning');
                return;
            }
            isFreeCutMode = true;
            freeCutPoints = [];
            if (!freeCutActions) {
                freeCutActions = document.getElementById('freeCutActions');
            }
            canvasElement.classList.add('active');
            const canvasContainer = document.getElementById('canvas');
            if (canvasContainer) {
                canvasContainer.classList.add('free-cut-active');
            }
            if (freeCutActions) {
                freeCutActions.classList.add('active');
            }
            drawFreeCutPath();
            canvasElement.addEventListener('mousedown', handleFreeCutPointerDown);
            canvasElement.addEventListener('mousemove', handleFreeCutPointerMove);
            canvasElement.addEventListener('mouseup', handleFreeCutPointerUp);
            canvasElement.addEventListener('mouseleave', handleFreeCutPointerUp);
            canvasElement.addEventListener('touchstart', handleFreeCutPointerDown, { passive: false });
            canvasElement.addEventListener('touchmove', handleFreeCutPointerMove, { passive: false });
            canvasElement.addEventListener('touchend', handleFreeCutPointerUp);
            canvasElement.addEventListener('touchcancel', handleFreeCutPointerUp);
            showPopup('✂️ Trace around the subject, then click Apply Free Cut', 'info', 5000);
        }

        function ensureFreeCutCanvas() {
            if (!freeCutCanvas) {
                freeCutCanvas = document.getElementById('freeCutCanvas');
            }
            if (!freeCutCanvas) return null;
            const canvasContainer = document.getElementById('canvas');
            const width = canvasContainer ? canvasContainer.offsetWidth : 600;
            const height = canvasContainer ? canvasContainer.offsetHeight : 500;
            freeCutCanvas.width = width;
            freeCutCanvas.height = height;
            if (!freeCutContext) {
                freeCutContext = freeCutCanvas.getContext('2d');
            }
            return freeCutCanvas;
        }

        function handleFreeCutPointerDown(e) {
            if (!isFreeCutMode) return;
            if (e.button !== undefined && e.button !== 0) return;
            if (e.touches && e.touches.length > 1) return;
            e.preventDefault();
            const pointer = getCanvasPointerPosition(e);
            freeCutPoints = [pointer];
            isFreeCutDrawing = true;
            drawFreeCutPath();
        }

        function handleFreeCutPointerMove(e) {
            if (!isFreeCutMode || !isFreeCutDrawing) return;
            if (e.touches && e.touches.length > 1) return;
            e.preventDefault();
            const pointer = getCanvasPointerPosition(e);
            freeCutPoints.push(pointer);
            drawFreeCutPath();
        }

        function handleFreeCutPointerUp(e) {
            if (!isFreeCutMode) return;
            if (isFreeCutDrawing && e && typeof e.preventDefault === 'function') {
                e.preventDefault();
            }
            isFreeCutDrawing = false;
            drawFreeCutPath(true);
        }

        function drawFreeCutPath(closePath = false) {
            ensureFreeCutCanvas();
            if (!freeCutCanvas || !freeCutContext) return;
            freeCutContext.clearRect(0, 0, freeCutCanvas.width, freeCutCanvas.height);
            if (freeCutPoints.length === 0) return;
            freeCutContext.strokeStyle = '#14ffec';
            freeCutContext.lineWidth = 2;
            freeCutContext.lineJoin = 'round';
            freeCutContext.lineCap = 'round';
            freeCutContext.beginPath();
            freeCutPoints.forEach((point, index) => {
                if (index === 0) {
                    freeCutContext.moveTo(point.x, point.y);
                } else {
                    freeCutContext.lineTo(point.x, point.y);
                }
            });
            if (!isFreeCutDrawing || closePath) {
                freeCutContext.closePath();
                freeCutContext.fillStyle = 'rgba(20, 255, 236, 0.1)';
                freeCutContext.fill();
            }
            freeCutContext.stroke();
        }

        function applyFreeCut() {
            if (!isFreeCutMode) {
                showPopup('Start the free cut tool first', 'info');
                return;
            }
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to cut', 'warning');
                return;
            }
            if (freeCutPoints.length < 6) {
                showPopup('Draw a complete outline before applying the cut', 'warning');
                return;
            }

            const tempImg = new Image();
            tempImg.onload = function() {
                const scaleX = tempImg.width / selectedLayer.width;
                const scaleY = tempImg.height / selectedLayer.height;
                const convertedPoints = freeCutPoints.map(point => convertFreeCutPointToLayer(point, selectedLayer, scaleX, scaleY));
                const bounds = getPolygonBounds(convertedPoints);
                if (!bounds) {
                    showPopup('Unable to detect a clear free cut shape', 'warning');
                    return;
                }

                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = tempImg.width;
                maskCanvas.height = tempImg.height;
                const maskCtx = maskCanvas.getContext('2d');
                maskCtx.drawImage(tempImg, 0, 0);
                maskCtx.save();
                maskCtx.globalCompositeOperation = 'destination-in';
                maskCtx.beginPath();
                convertedPoints.forEach((pt, index) => {
                    if (index === 0) {
                        maskCtx.moveTo(pt.x, pt.y);
                    } else {
                        maskCtx.lineTo(pt.x, pt.y);
                    }
                });
                maskCtx.closePath();
                maskCtx.fill();
                maskCtx.restore();

                const finalCanvas = document.createElement('canvas');
                finalCanvas.width = bounds.width;
                finalCanvas.height = bounds.height;
                const finalCtx = finalCanvas.getContext('2d');
                finalCtx.drawImage(
                    maskCanvas,
                    bounds.minX,
                    bounds.minY,
                    bounds.width,
                    bounds.height,
                    0,
                    0,
                    bounds.width,
                    bounds.height
                );

                selectedLayer.src = finalCanvas.toDataURL();
                selectedLayer.width = bounds.width / scaleX;
                selectedLayer.height = bounds.height / scaleY;
                selectedLayer.x += bounds.minX / scaleX;
                selectedLayer.y += bounds.minY / scaleY;

                updateLayerPosition(selectedLayer);
                const freeCutLayerElement = document.getElementById(selectedLayer.id);
                const layerImg = freeCutLayerElement ? freeCutLayerElement.querySelector('img') : null;
                if (layerImg) {
                    layerImg.src = selectedLayer.src;
                    layerImg.style.borderRadius = '0';
                    layerImg.style.clipPath = 'none';
                }
                scheduleAutoSave();
                cancelFreeCut();
                showPopup('✂️ Free cut applied successfully!', 'success');
            };
            tempImg.src = selectedLayer.src;
        }

        function cancelFreeCut() {
            if (!isFreeCutMode) return;
            ensureFreeCutCanvas();
            const canvasContainer = document.getElementById('canvas');
            if (canvasContainer) {
                canvasContainer.classList.remove('free-cut-active');
            }
            if (freeCutCanvas) {
                freeCutCanvas.classList.remove('active');
                freeCutCanvas.removeEventListener('mousedown', handleFreeCutPointerDown);
                freeCutCanvas.removeEventListener('mousemove', handleFreeCutPointerMove);
                freeCutCanvas.removeEventListener('mouseup', handleFreeCutPointerUp);
                freeCutCanvas.removeEventListener('mouseleave', handleFreeCutPointerUp);
                freeCutCanvas.removeEventListener('touchstart', handleFreeCutPointerDown);
                freeCutCanvas.removeEventListener('touchmove', handleFreeCutPointerMove);
                freeCutCanvas.removeEventListener('touchend', handleFreeCutPointerUp);
                freeCutCanvas.removeEventListener('touchcancel', handleFreeCutPointerUp);
                if (freeCutContext) {
                    freeCutContext.clearRect(0, 0, freeCutCanvas.width, freeCutCanvas.height);
                }
            }
            if (!freeCutActions) {
                freeCutActions = document.getElementById('freeCutActions');
            }
            if (freeCutActions) {
                freeCutActions.classList.remove('active');
            }
            freeCutPoints = [];
            isFreeCutMode = false;
            isFreeCutDrawing = false;
        }

        function convertFreeCutPointToLayer(point, layer, scaleX, scaleY) {
            const relativeX = Math.min(Math.max(point.x - (layer.x || 0), 0), layer.width);
            const relativeY = Math.min(Math.max(point.y - (layer.y || 0), 0), layer.height);
            return {
                x: relativeX * scaleX,
                y: relativeY * scaleY
            };
        }

        function getPolygonBounds(points) {
            if (!points || points.length < 3) return null;
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            points.forEach(pt => {
                if (pt.x < minX) minX = pt.x;
                if (pt.y < minY) minY = pt.y;
                if (pt.x > maxX) maxX = pt.x;
                if (pt.y > maxY) maxY = pt.y;
            });
            const width = Math.max(1, Math.round(maxX - minX));
            const height = Math.max(1, Math.round(maxY - minY));
            if (!isFinite(width) || !isFinite(height) || width < 2 || height < 2) {
                return null;
            }
            return { minX: Math.floor(minX), minY: Math.floor(minY), maxX: Math.ceil(maxX), maxY: Math.ceil(maxY), width, height };
        }

        function resizeFreeCutCanvas() {
            if (!isFreeCutMode) return;
            ensureFreeCutCanvas();
            drawFreeCutPath();
        }

        function sampleEdgeColors(data, width, height) {
            const edgePixels = [];
            const sampleSize = Math.min(20, Math.floor(width / 4), Math.floor(height / 4));
            
            // عينات من الحواف
            for (let i = 0; i < sampleSize; i++) {
                const x = Math.floor((i / sampleSize) * width);
                const y = Math.floor((i / sampleSize) * height);
                
                // أعلى
                const topIndex = (y * width + x) * 4;
                if (topIndex < data.length) edgePixels.push({ r: data[topIndex], g: data[topIndex + 1], b: data[topIndex + 2] });
                
                // أسفل
                const bottomIndex = ((height - 1 - y) * width + x) * 4;
                if (bottomIndex < data.length) edgePixels.push({ r: data[bottomIndex], g: data[bottomIndex + 1], b: data[bottomIndex + 2] });
                
                // يسار
                const leftIndex = (x * width + y) * 4;
                if (leftIndex < data.length) edgePixels.push({ r: data[leftIndex], g: data[leftIndex + 1], b: data[leftIndex + 2] });
                
                // يمين
                const rightIndex = ((width - 1 - x) * width + y) * 4;
                if (rightIndex < data.length) edgePixels.push({ r: data[rightIndex], g: data[rightIndex + 1], b: data[rightIndex + 2] });
            }
            
            if (edgePixels.length === 0) {
                return { r: 255, g: 255, b: 255 };
            }
            
            let r = 0, g = 0, b = 0;
            edgePixels.forEach(pixel => {
                r += pixel.r || 0;
                g += pixel.g || 0;
                b += pixel.b || 0;
            });
            return {
                r: Math.round(r / edgePixels.length),
                g: Math.round(g / edgePixels.length),
                b: Math.round(b / edgePixels.length)
            };
        }

        function sampleBackgroundColor(data, width, height) {
            const positions = [
                0,
                (width - 1) * 4,
                ((height - 1) * width) * 4,
                ((height - 1) * width + (width - 1)) * 4
            ];
            let r = 0, g = 0, b = 0;
            positions.forEach(index => {
                r += data[index] || 0;
                g += data[index + 1] || 0;
                b += data[index + 2] || 0;
            });
            const count = positions.length;
            return {
                r: Math.round(r / count),
                g: Math.round(g / count),
                b: Math.round(b / count)
            };
        }

        function colorDistance(r1, g1, b1, r2, g2, b2) {
            const dr = r1 - r2;
            const dg = g1 - g2;
            const db = b1 - b2;
            return Math.sqrt(dr * dr + dg * dg + db * db);
        }

        function startLayerEraser() {
            
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to erase', 'warning');
                return;
            }
            if (isLayerEraserMode) {
                cancelLayerEraser();
                return;
            }
            if (isCropping) {
                cancelCrop();
            }
            if (isFreeCutMode) {
                cancelFreeCut();
            }
            if (isDrawingMode) {
                cancelDrawing();
            }
            
            // قفل الطبقة المحددة
            
            selectedLayer.locked = true;
                const layerDiv = document.getElementById(selectedLayer.id);
                layerDiv.style.pointerEvents = "none" ;
                if (layerDiv) {
                    const lockBtn = layerDiv.querySelector('.layer-control-btn[title*="قفل"], .layer-control-btn[title*="فتح"]');
                    if (lockBtn) {
                        lockBtn.style.color = '#aaa';
                        lockBtn.textContent = 'قفل';
                        lockBtn.title = 'قفل';
                    }
                }

            

            updateLayersList();
            
            isLayerEraserMode = true;
            const btn = document.getElementById('layerEraserBtn');
           
            if (btn) {
                
                btn.classList.add('active');
            }
            
            const canvas = document.getElementById('canvas');
            if (canvas) {
                canvas.style.cursor = 'crosshair';
                canvas.addEventListener('mousedown', handleLayerEraserDown);
                canvas.addEventListener('mousemove', handleLayerEraserMove);
                canvas.addEventListener('mouseup', handleLayerEraserUp);
                canvas.addEventListener('mouseleave', handleLayerEraserUp);
                canvas.addEventListener('touchstart', handleLayerEraserDown, { passive: false });
                canvas.addEventListener('touchmove', handleLayerEraserMove, { passive: false });
                canvas.addEventListener('touchend', handleLayerEraserUp);
                canvas.addEventListener('touchcancel', handleLayerEraserUp);
            }
            
            const panel = document.getElementById('layerEraserPanel');
            if (panel) {
                panel.classList.add('active');
            }
            updateLayerEraserSize();
            showPopup('🧽 Layer eraser active. Layer is locked. Click and drag to erase', 'info', 4000);
        }

        function cancelLayerEraser() {
            if (!isLayerEraserMode) return;
            isLayerEraserMode = false;
            isLayerEraserDrawing = false;
            
            // إلغاء قفل الطبقة عند إيقاف الممحاة
            if (selectedLayer) {
                selectedLayer.locked = false;
                const layerDiv = document.getElementById(selectedLayer.id);
                layerDiv.style.pointerEvents = "all" ;
                if (layerDiv) {
                    const lockBtn = layerDiv.querySelector('.layer-control-btn[title*="قفل"], .layer-control-btn[title*="فتح"]');
                    if (lockBtn) {
                        lockBtn.style.color = '#aaa';
                        lockBtn.textContent = '🔓';
                        lockBtn.title = 'فتح';
                    }
                }
                updateLayersList();
            }
            
            const btn = document.getElementById('layerEraserBtn');
            if (btn) {
                btn.classList.remove('active');
            }
            
            const panel = document.getElementById('layerEraserPanel');
            if (panel) {
                panel.classList.remove('active');
            }
            
            const canvas = document.getElementById('canvas');
            if (canvas) {
                canvas.style.cursor = '';
                canvas.removeEventListener('mousedown', handleLayerEraserDown);
                canvas.removeEventListener('mousemove', handleLayerEraserMove);
                canvas.removeEventListener('mouseup', handleLayerEraserUp);
                canvas.removeEventListener('mouseleave', handleLayerEraserUp);
                canvas.removeEventListener('touchstart', handleLayerEraserDown);
                canvas.removeEventListener('touchmove', handleLayerEraserMove);
                canvas.removeEventListener('touchend', handleLayerEraserUp);
                canvas.removeEventListener('touchcancel', handleLayerEraserUp);
            }
        }

        function handleLayerEraserDown(e) {
            if (!isLayerEraserMode || !selectedLayer || selectedLayer.isBackground) return;
            if (e.button !== undefined && e.button !== 0) return;
            if (e.touches && e.touches.length > 1) return;
            
            const pointer = getCanvasPointerPosition(e);
            const layerDiv = document.getElementById(selectedLayer.id);
            if (!layerDiv) return;
            
            const layerRect = layerDiv.getBoundingClientRect();
            const canvasRect = document.getElementById('canvas').getBoundingClientRect();
            const relativeX = (pointer.x - selectedLayer.x);
            const relativeY = (pointer.y - selectedLayer.y);
            
            if (relativeX < 0 || relativeX > selectedLayer.width || relativeY < 0 || relativeY > selectedLayer.height) {
                return;
            }
            
            isLayerEraserDrawing = true;
            layerEraserLastX = relativeX;
            layerEraserLastY = relativeY;
            eraseOnLayer(relativeX, relativeY, relativeX, relativeY);
        }

        function handleLayerEraserMove(e) {
            if (!isLayerEraserMode || !isLayerEraserDrawing || !selectedLayer || selectedLayer.isBackground) return;
            if (e.touches && e.touches.length > 1) return;
            
            const pointer = getCanvasPointerPosition(e);
            const relativeX = (pointer.x - selectedLayer.x);
            const relativeY = (pointer.y - selectedLayer.y);
            
            if (relativeX < 0 || relativeX > selectedLayer.width || relativeY < 0 || relativeY > selectedLayer.height) {
                return;
            }
            
            eraseOnLayer(layerEraserLastX, layerEraserLastY, relativeX, relativeY);
            layerEraserLastX = relativeX;
            layerEraserLastY = relativeY;
        }

        function handleLayerEraserUp(e) {
            if (!isLayerEraserMode) return;
            isLayerEraserDrawing = false;
        }

        function eraseOnLayer(x1, y1, x2, y2) {
            if (!selectedLayer || selectedLayer.isBackground) return;
            
            const tempImg = new Image();
            tempImg.crossOrigin = 'anonymous';
            tempImg.onload = function() {
                const canvas = document.createElement('canvas');
                const scaleX = tempImg.width / selectedLayer.width;
                const scaleY = tempImg.height / selectedLayer.height;
                canvas.width = tempImg.width;
                canvas.height = tempImg.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(tempImg, 0, 0);
                
                // مسح المنطقة
                ctx.globalCompositeOperation = 'destination-out';
                ctx.beginPath();
                ctx.arc(x1 * scaleX, y1 * scaleY, layerEraserSize * scaleX, 0, Math.PI * 2);
                ctx.fill();
                if (x1 !== x2 || y1 !== y2) {
                    ctx.beginPath();
                    ctx.moveTo(x1 * scaleX, y1 * scaleY);
                    ctx.lineTo(x2 * scaleX, y2 * scaleY);
                    ctx.lineWidth = layerEraserSize * 2 * scaleX;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.stroke();
                }
                ctx.globalCompositeOperation = 'source-over';
                
                // تحديث الطبقة
                selectedLayer.src = canvas.toDataURL('image/png');
                const layerDiv = document.getElementById(selectedLayer.id);
                if (layerDiv) {
                    const layerImg = layerDiv.querySelector('img');
                    if (layerImg) {
                        layerImg.src = selectedLayer.src;
                    }
                }
                scheduleAutoSave();
            };
            tempImg.onerror = function() {
                showPopup('❌ Error loading layer image for erasing', 'error');
            };
            tempImg.src = selectedLayer.src;
        }

        function updateLayerEraserSize() {
            const slider = document.getElementById('layerEraserSize');
            const display = document.getElementById('layerEraserSizeValue');
            if (slider && display) {
                layerEraserSize = parseInt(slider.value, 10);
                display.textContent = layerEraserSize;
            }
        }

        function resetImage() {
            if (!selectedLayer || selectedLayer.isBackground) {
                showPopup('Please select a layer to reset filters', 'warning');                return;
            }
            
            selectedLayer.brightness = 100;
            selectedLayer.contrast = 100;
            selectedLayer.saturation = 100;
            selectedLayer.filter = 'none';
            selectedLayer.filterValue = 10;
            selectedLayer.rotation = 0;
            
            document.getElementById('brightness').value = 100;
            document.getElementById('contrast').value = 100;
            document.getElementById('saturation').value = 100;
            
            updateLayerFilters(selectedLayer);
            updateLayerPosition(selectedLayer);
        }

        function downloadImage() {
            if (layers.length === 0) {
                showPopup('Please add at least one layer', 'warning');                return;
            }

            // إنشاء كانفاس لدمج كل العناصر
            const canvasContainer = document.getElementById('canvas');
            const finalCanvas = document.createElement('canvas');
            const ctx = finalCanvas.getContext('2d');
            
            // تحديد حجم الكانفاس النهائي
            const canvasWidth = parseInt(canvasContainer.style.width) || 600;
            const canvasHeight = parseInt(canvasContainer.style.height) || 500;
            finalCanvas.width = canvasWidth;
            finalCanvas.height = canvasHeight;
            
            // رسم الطبقات بالترتيب
            let loadedLayers = 0;
            const totalLayers = layers.length;
            
            layers.forEach((layer, index) => {
                const layerImg = new Image();
                layerImg.crossOrigin = 'anonymous';
                layerImg.onload = function() {
                    ctx.save();
                    
                    // تطبيق الفلاتر
                    let filterString = `brightness(${layer.brightness || 100}%) contrast(${layer.contrast || 100}%) saturate(${layer.saturation || 100}%)`;
                    const filter = layer.filter || 'none';
                    const filterValue = layer.filterValue || 10;
                    
                    switch(filter) {
                        case 'grayscale':
                            filterString += ` grayscale(${filterValue}%)`;
                            break;
                        case 'sepia':
                            filterString += ` sepia(${filterValue}%)`;
                            break;
                        case 'blur':
                            filterString += ` blur(${filterValue}px)`;
                            break;
                        case 'brightness':
                            filterString += ` brightness(${filterValue}%)`;
                            break;
                        case 'contrast':
                            filterString += ` contrast(${filterValue}%)`;
                            break;
                    }
                    ctx.filter = filterString;
                    
                    // تطبيق الدوران
                    if (layer.rotation) {
                        const centerX = layer.x + layer.width / 2;
                        const centerY = layer.y + layer.height / 2;
                        ctx.translate(centerX, centerY);
                        ctx.rotate(layer.rotation * Math.PI / 180);
                        ctx.translate(-centerX, -centerY);
                    }
                    ctx.drawImage(layerImg, layer.x, layer.y, layer.width, layer.height);
                    ctx.restore();
                    loadedLayers++;
                    
                    if (loadedLayers === totalLayers) {
                        // بعد رسم كل الطبقات، ارسم النصوص
                        drawTextsOnCanvas(ctx, finalCanvas);
                    }
                };
                layerImg.src = layer.src;
            });
        }

        function drawTextsOnCanvas(ctx, finalCanvas) {
            // رسم جميع النصوص
            const textLayers = document.querySelectorAll('.text-layer');
            
            textLayers.forEach(textLayer => {
                const rect = textLayer.getBoundingClientRect();
                const canvasRect = document.getElementById('canvas').getBoundingClientRect();
                
                const x = (rect.left - canvasRect.left) / canvasScale;
                const y = (rect.top - canvasRect.top) / canvasScale;
                
                // الحصول على خصائص النص
                const computedStyle = window.getComputedStyle(textLayer);
                const fontSize = computedStyle.fontSize;
                const fontWeight = computedStyle.fontWeight;
                const color = computedStyle.color;
                const fontFamily = computedStyle.fontFamily;
                
                ctx.font = `${fontWeight} ${fontSize} ${fontFamily}`;
                ctx.fillStyle = color;
                ctx.textBaseline = 'top';
                
                // رسم النص
                const text = textLayer.textContent.replace('×', '').trim();
                ctx.fillText(text, x + 5, y + 5);
            });
            
            // رسم الرسومات إذا كانت موجودة
            const drawingCanvas = document.getElementById('drawingCanvas');
            if (drawingCanvas.width > 0 && drawingCanvas.classList.contains('active')) {
                ctx.drawImage(drawingCanvas, 0, 0);
            }
            
            // تحميل الصورة النهائية
            finalCanvas.toBlob(function(blob) {
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.download = 'edited-image-final.png';
                link.href = url;
                link.click();
                URL.revokeObjectURL(url);
                
                showPopup('✅ Image uploaded successfully with all edits!', 'success');            });
        }

        // وظائف الطبقات
        function addLayer(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function(e) {
                layerCounter++;
                const layerId = 'layer-' + layerCounter;
                
                const layerData = {
                    id: layerId,
                    src: e.target.result,
                    x: 50,
                    y: 50,
                    width: 200,
                    height: 200,
                    rotation: 0,
                    brightness: 100,
                    contrast: 100,
                    saturation: 100,
                    filter: 'none',
                    filterValue: 10,
                    locked: false,
                    name: file.name
                };
                
                layers.push(layerData);
                createLayerElement(layerData);
                updateLayersList();
                scheduleAutoSave();
            };
            reader.readAsDataURL(file);
            event.target.value = '';
        }

        function createLayerElement(layerData) {
            const canvas = document.getElementById('canvas');
            const layerDiv = document.createElement('div');
            layerDiv.className = 'layer';
            layerDiv.id = layerData.id;
            layerDiv.style.left = layerData.x + 'px';
            layerDiv.style.top = layerData.y + 'px';
            layerDiv.style.width = layerData.width + 'px';
            layerDiv.style.height = layerData.height + 'px';
            
            // إخفاء handles و delete button للـ background layer
            const isBackground = layerData.isBackground;
            const resizeHandle = isBackground ? '' : '<div class="layer-resize-handle"></div>';
            const rotateHandle = isBackground ? '' : '<div class="layer-rotate-handle"></div>';
            const deleteBtn = isBackground ? '' : `<div class="layer-delete" onclick="deleteLayer('${layerData.id}')">×</div>`;
            
            layerDiv.innerHTML = `
                <img src="${layerData.src}" alt="layer">
                ${resizeHandle}
                ${rotateHandle}
                ${deleteBtn}
            `;
            
            canvas.appendChild(layerDiv);
            
            // منع تحريك background layer
            if (!isBackground) {
                // أحداث السحب - Mouse
                layerDiv.addEventListener('mousedown', (e) => {
                    handleLayerInteraction(e, layerData, layerDiv);
                });
                
                // أحداث السحب - Touch
                layerDiv.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleLayerInteraction(e, layerData, layerDiv);
                }, { passive: false });
                
                function handleLayerInteraction(e, layerData, layerDiv) {
                    if (isHandMode) {
                        e.stopPropagation();
                        return;
                    }
                    // منع أي تحريك إذا كان layer مقفول
                    if (layerData.locked) {
                        e.stopPropagation();
                        return;
                    }
                    // منع تحريك الطبقات عند تفعيل الممحاة
                    if (isLayerEraserMode) {
                        e.stopPropagation();
                        return;
                    }
                    
                    if (e.touches && e.touches.length > 1) return; // تجاهل multi-touch
                    
                    if (e.target.classList.contains('layer-resize-handle')) {
                        isResizingLayer = true;
                        selectedLayer = layerData;
                    } else if (e.target.classList.contains('layer-rotate-handle')) {
                        isRotatingLayer = true;
                        selectedLayer = layerData;
                        const pointer = getCanvasPointerPosition(e);
                        const centerX = layerData.x + (layerData.width / 2);
                        const centerY = layerData.y + (layerData.height / 2);
                        startAngle = Math.atan2(pointer.y - centerY, pointer.x - centerX) * (180 / Math.PI);
                        startAngle -= (layerData.rotation || 0);
                    } else if (e.target.classList.contains('layer-delete')) {
                        return;
                    } else {
                        isDraggingLayer = true;
                        selectedLayer = layerData;
                        
                        // التحقق من Ctrl/Cmd للسماح بالتحديد المتعدد (لا يعمل على touch)
                        if ((e.ctrlKey || e.metaKey) && !e.touches) {
                            // إضافة/إزالة من التحديد
                            if (layerDiv.classList.contains('selected')) {
                                layerDiv.classList.remove('selected');
                                selectedLayersList = selectedLayersList.filter(l => l.id !== layerData.id);
                            } else {
                                layerDiv.classList.add('selected');
                                if (!selectedLayersList.find(l => l.id === layerData.id)) {
                                    selectedLayersList.push(layerData);
                                }
                            }
                        } else {
                            // تحديد واحد فقط
                            if (!layerDiv.classList.contains('selected')) {
                                deselectAll();
                            }
                            selectLayer(layerData.id);
                        }
                    }
                    
                    if (!isRotatingLayer) {
                        const pointer = getCanvasPointerPosition(e);
                        startX = pointer.x - layerData.x;
                        startY = pointer.y - layerData.y;
                    }
                    e.stopPropagation();
                }
                
                // تطبيق حالة القفل
                if (layerData.locked) {
                    layerDiv.style.opacity = '0.7';
                }
            }
            
            // تطبيق الفلاتر عند إنشاء layer
            updateLayerFilters(layerData);

            // ضمان ترتيب الطبقات بحيث تبقى الخلفية أسفل كل شيء
            reorderLayers();
        }

        function handlePointerMove(e) {
            if (isHandMode) {
                return;
            }
            
            // تحديث صندوق التحديد
            if (isSelecting) {
                updateSelectionBox(e);
                return;
            }
            
            if (selectedLayer && selectedLayer.locked) {
                return;
            }

            if ((!isDraggingLayer && !isResizingLayer && !isRotatingLayer) || !selectedLayer || selectedLayer.isBackground || isLayerEraserMode) {
                return;
            }

            const pointer = getCanvasPointerPosition(e);
            
            if (isDraggingLayer) {
                const newX = pointer.x - startX;
                const newY = pointer.y - startY;
                const deltaX = newX - selectedLayer.x;
                const deltaY = newY - selectedLayer.y;
                
                // تحريك العنصر المحدد
                selectedLayer.x = newX;
                selectedLayer.y = newY;
                updateLayerPosition(selectedLayer);
                
                // تحريك جميع العناصر المحددة الأخرى
                const selected = getAllSelectedItems();
                selected.layers.forEach(layerData => {
                    if (layerData.id !== selectedLayer.id && !layerData.isBackground) {
                        layerData.x += deltaX;
                        layerData.y += deltaY;
                        updateLayerPosition(layerData);
                    }
                });
                
                // تحريك طبقات النص المحددة
                selected.texts.forEach(textDiv => {
                    if (textDiv !== selectedTextElement) {
                        const currentLeft = parseFloat(textDiv.style.left) || 0;
                        const currentTop = parseFloat(textDiv.style.top) || 0;
                        textDiv.style.left = (currentLeft + deltaX) + 'px';
                        textDiv.style.top = (currentTop + deltaY) + 'px';
                    }
                });
            } else if (isResizingLayer) {
                const newWidth = Math.max(10, pointer.x - selectedLayer.x);
                const newHeight = Math.max(10, pointer.y - selectedLayer.y);
                selectedLayer.width = newWidth;
                selectedLayer.height = newHeight;
                updateLayerPosition(selectedLayer);
            } else if (isRotatingLayer) {
                const centerX = selectedLayer.x + (selectedLayer.width / 2);
                const centerY = selectedLayer.y + (selectedLayer.height / 2);
                const currentAngle = Math.atan2(pointer.y - centerY, pointer.x - centerX) * (180 / Math.PI);
                selectedLayer.rotation = currentAngle - startAngle;
                updateLayerPosition(selectedLayer);
            }
        }
        
        document.addEventListener('mousemove', handlePointerMove);
        document.addEventListener('touchmove', (e) => {
            if (isDraggingLayer || isResizingLayer || isRotatingLayer || isSelecting || isDrawing || isDraggingText || isLayerEraserMode) {
                e.preventDefault();
                handlePointerMove(e);
            }
        }, { passive: false });

        document.addEventListener('mouseup', () => {
            isDraggingLayer = false;
            isResizingLayer = false;
            isRotatingLayer = false;
            if (selectedLayer && !selectedLayer.isBackground) {
                scheduleAutoSave();
            }
            
            // إنهاء صندوق التحديد
            if (isSelecting) {
                finishSelection();
            }
        });

        function updateLayerPosition(layerData) {
            const layerDiv = document.getElementById(layerData.id);
            layerDiv.style.left = layerData.x + 'px';
            layerDiv.style.top = layerData.y + 'px';
            layerDiv.style.width = layerData.width + 'px';
            layerDiv.style.height = layerData.height + 'px';
            if (layerData.rotation !== undefined) {
                layerDiv.style.transform = `rotate(${layerData.rotation}deg)`;
            }
        }

        function selectLayer(layerId, addToSelection = false) {
            if (!addToSelection) {
                deselectAll();
            }
            
            const layerDiv = document.getElementById(layerId);
            if (layerDiv) {
                layerDiv.classList.add('selected');
                if (!selectedLayersList.find(l => l.id === layerId)) {
                    const layerData = layers.find(l => l.id === layerId);
                    if (layerData) {
                        selectedLayersList.push(layerData);
                    }
                }
            }
            
            document.querySelectorAll('.layer-item').forEach(item => {
                if (item.dataset.layerId === layerId) {
                    item.classList.add('active');
                }
            });
            
            // تحديث selectedLayer
            selectedLayer = layers.find(l => l.id === layerId);
            
            // إخفاء handles إذا كان layer مقفول
            if (selectedLayer && layerDiv) {
                const resizeHandle = layerDiv.querySelector('.layer-resize-handle');
                const rotateHandle = layerDiv.querySelector('.layer-rotate-handle');
                const deleteBtn = layerDiv.querySelector('.layer-delete');
                
                if (selectedLayer.locked) {
                    if (resizeHandle) resizeHandle.style.display = 'none';
                    if (rotateHandle) rotateHandle.style.display = 'none';
                    if (deleteBtn) deleteBtn.style.display = 'none';
                } else {
                    if (resizeHandle) resizeHandle.style.display = 'block';
                    if (rotateHandle) rotateHandle.style.display = 'block';
                    if (deleteBtn) deleteBtn.style.display = 'flex';
                }
            }
            
            // تحديث قيم الفلاتر في لوحة الخصائص
            if (selectedLayer && !selectedLayer.isBackground) {
                document.getElementById('brightness').value = selectedLayer.brightness || 100;
                document.getElementById('contrast').value = selectedLayer.contrast || 100;
                document.getElementById('saturation').value = selectedLayer.saturation || 100;
            }
        }

        function updateCanvasSize() {
            const width = document.getElementById('canvasWidth').value;
            const height = document.getElementById('canvasHeight').value;
            const canvas = document.getElementById('canvas');
            
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            
            // تحديث background layer إذا كان موجوداً
            const backgroundLayer = layers.find(l => l.id === 'background-layer');
            if (backgroundLayer) {
                // إنشاء canvas أبيض جديد بالحجم الجديد
                const whiteCanvas = document.createElement('canvas');
                whiteCanvas.width = parseInt(width);
                whiteCanvas.height = parseInt(height);
                const ctx = whiteCanvas.getContext('2d');
                ctx.fillStyle = 'white';
                ctx.fillRect(0, 0, whiteCanvas.width, whiteCanvas.height);
                
                backgroundLayer.src = whiteCanvas.toDataURL();
                backgroundLayer.width = parseInt(width);
                backgroundLayer.height = parseInt(height);
                
                const layerDiv = document.getElementById('background-layer');
                if (layerDiv) {
                    layerDiv.style.width = width + 'px';
                    layerDiv.style.height = height + 'px';
                    const img = layerDiv.querySelector('img');
                    if (img) {
                        img.src = backgroundLayer.src;
                    }
                }
            }
            scheduleAutoSave();
        }

        function applyPresetSize() {
            const preset = document.getElementById('presetSizes').value;
            if (!preset) return;
            
            const [width, height] = preset.split(',');
            document.getElementById('canvasWidth').value = width;
            document.getElementById('canvasHeight').value = height;
            updateCanvasSize();
        }


        function toggleLayerLock(layerId) {
            const layer = layers.find(l => l.id === layerId);
            if (layer && !layer.isBackground) {
                layer.locked = !layer.locked;
                updateLayersList();
                
                // إخفاء handles إذا كان مقفول
                const layerDiv = document.getElementById(layerId);
                if (layerDiv) {
                    const resizeHandle = layerDiv.querySelector('.layer-resize-handle');
                    const rotateHandle = layerDiv.querySelector('.layer-rotate-handle');
                    const deleteBtn = layerDiv.querySelector('.layer-delete');
                    
                    if (layer.locked) {
                        layerDiv.style.opacity = '0.7';
                        layerDiv.style.pointerEvents =  "none";
                        if (resizeHandle) resizeHandle.style.display = 'none';
                        if (rotateHandle) rotateHandle.style.display = 'none';
                        if (deleteBtn) deleteBtn.style.display = 'none';
                    } else {
                        layerDiv.style.pointerEvents =  "all";

                        layerDiv.style.opacity = '1';
                        layerDiv.style.cursor = 'move';
                        if (resizeHandle && layerDiv.classList.contains('selected')) resizeHandle.style.display = 'block';
                        if (rotateHandle && layerDiv.classList.contains('selected')) rotateHandle.style.display = 'block';
                        if (deleteBtn && layerDiv.classList.contains('selected')) deleteBtn.style.display = 'flex';
                    }
                }
            }
        }

        function deleteLayer(layerId) {
            const layer = layers.find(l => l.id === layerId);
            if (layer && layer.isBackground) {
                showPopup('The background layer cannot be deleted', 'warning');                return;
            }
            layers = layers.filter(l => l.id !== layerId);
            const layerElement = document.getElementById(layerId);
            if (layerElement) {
                layerElement.remove();
            }
            updateLayersList();
            scheduleAutoSave();
        }

        function moveLayerUp(layerId) {
            const index = layers.findIndex(l => l.id === layerId);
            if (index < layers.length - 1) {
                [layers[index], layers[index + 1]] = [layers[index + 1], layers[index]];
                reorderLayers();
                updateLayersList();
                scheduleAutoSave();
            }
        }

        function moveLayerDown(layerId) {
            const index = layers.findIndex(l => l.id === layerId);
            if (index > 0) {
                [layers[index], layers[index - 1]] = [layers[index - 1], layers[index]];
                reorderLayers();
                updateLayersList();
                scheduleAutoSave();
            }
        }

        function reorderLayers() {
            const canvas = document.getElementById('canvas');
            if (!canvas) return;

            layers.forEach((layer, index) => {
                const layerDiv = document.getElementById(layer.id);
                if (!layerDiv) {
                    return;
                }

                if (layer.isBackground) {
                    layerDiv.style.zIndex = 1;
                } else {
                    layerDiv.style.zIndex = index + 2;
                }
            });
        }

        function updateLayersList() {
            const listDiv = document.getElementById('layersList');
            
            if (layers.length === 0) {
                listDiv.innerHTML = '<div style="text-align: center; color: #666; padding: 20px; font-size: 12px;">لا توجد طبقات</div>';
                return;
            }
            
            listDiv.innerHTML = layers.map((layer, index) => `
                <div class="layer-item" data-layer-id="${layer.id}" onclick="selectLayer('${layer.id}')">
                    <div class="layer-item-info">
                        <img src="${layer.src}" class="layer-thumbnail">
                        <span style="font-size: 12px;">${layer.name.substring(0, 15)}...</span>
                    </div>
                    <div class="layer-controls">
                        ${
                            layer.isBackground
                                ? `<span class="layer-control-btn" style="cursor: not-allowed; color: #ffaa00;" title="مقفلة دائماً">🔒</span>`
                                : `<button class="layer-control-btn" onclick="event.stopPropagation(); toggleLayerLock('${layer.id}')" title="${layer.locked ? 'فتح' : 'قفل'}" style="color: ${layer.locked ? '#ffaa00' : '#aaa'};">${layer.locked ? '🔒' : '🔓'}</button>`
                        }
                        <button class="layer-control-btn" onclick="event.stopPropagation(); moveLayerUp('${layer.id}')" title="تحريك لأعلى">↑</button>
                        <button class="layer-control-btn" onclick="event.stopPropagation(); moveLayerDown('${layer.id}')" title="تحريك لأسفل">↓</button>
                        <button class="layer-control-btn" onclick="event.stopPropagation(); deleteLayer('${layer.id}')" title="حذف">🗑️</button>
                    </div>
                </div>
                            `).reverse().join('');
        }
      
        // قائمة الزر الأيمن
        document.addEventListener('contextmenu', (e) => {
            const img = document.getElementById('editImage');
            const canvas = document.getElementById('canvas');
            const drawingCanvas = document.getElementById('drawingCanvas');
            
            // إذا كان في وضع الرسم
            if (isDrawingMode && (e.target === drawingCanvas || e.target === canvas)) {
                e.preventDefault();
                const toolsMenu = document.getElementById('drawingTools');
                toolsMenu.classList.add('active');
              
                return;
            }
            
            // إذا كان النقر على الصورة العادية
            if (e.target === img || e.target === canvas) {
                if (img.src && originalImage) {
                    e.preventDefault();
                    const menu = document.getElementById('contextMenu');
                    menu.style.left = e.pageX + 'px';
                    menu.style.top = e.pageY + 'px';
                    menu.classList.add('active');
           
                }
            }
        });
      

        // تهيئة صندوق التحديد
        function initSelectionBox() {
            selectionBox = document.getElementById('selectionBox');
            if (!selectionBox) return;
            
            const canvas = document.getElementById('canvas');
            if (!canvas) return;
            
            // بدء التحديد عند النقر على الكانفاس الفارغ - Mouse
            canvas.addEventListener('mousedown', (e) => {
                handleCanvasSelectionStart(e);
            });
            
            // بدء التحديد عند النقر على الكانفاس الفارغ - Touch
            canvas.addEventListener('touchstart', (e) => {
                if (e.touches.length === 1) { // single touch only
                    e.preventDefault();
                    handleCanvasSelectionStart(e);
                }
            }, { passive: false });
            
            function handleCanvasSelectionStart(e) {
                // التحقق من أننا لا نضغط على layer أو text-layer أو أي عنصر تفاعلي
                const isClickOnLayer = e.target.closest('.layer');
                const isClickOnTextLayer = e.target.closest('.text-layer');
                const isClickOnHandle = e.target.closest('.layer-resize-handle') || e.target.closest('.layer-rotate-handle');
                const isClickOnCrop = e.target.closest('.crop-box') || e.target.closest('.crop-handle');
                const isClickOnPlaceholder = e.target === canvas.querySelector('.canvas-placeholder');
                const isClickOnCanvas = e.target === canvas || isClickOnPlaceholder;
                
                // بدء التحديد فقط عند النقر على الكانفاس الفارغ
                if (isClickOnCanvas && !isClickOnLayer && !isClickOnTextLayer && !isClickOnHandle && !isClickOnCrop && !isCropping && !isDrawingMode && !isShapeMode && !isHandMode) {
                    e.preventDefault();
                    startSelection(e);
                }
            }
        }
        
        // بدء التحديد
        function startSelection(e) {
            isSelecting = true;
            const pointer = getCanvasPointerPosition(e);
            selectionStartX = pointer.x;
            selectionStartY = pointer.y;
            
            // حفظ التحديد الحالي قبل البدء في تحديد جديد
            const currentSelected = getAllSelectedItems();
            selectedLayersList = [...currentSelected.layers];
            selectedTextLayersList = [...currentSelected.texts];
            
            if (selectionBox) {
                selectionBox.classList.add('active');
                selectionBox.style.left = selectionStartX + 'px';
                selectionBox.style.top = selectionStartY + 'px';
                selectionBox.style.width = '0px';
                selectionBox.style.height = '0px';
            }
        }
        
        // تحديث صندوق التحديد
        function updateSelectionBox(e) {
            if (!isSelecting || !selectionBox) return;
            
            const pointer = getCanvasPointerPosition(e);
            const currentX = pointer.x;
            const currentY = pointer.y;
            
            const left = Math.min(selectionStartX, currentX);
            const top = Math.min(selectionStartY, currentY);
            const width = Math.abs(currentX - selectionStartX);
            const height = Math.abs(currentY - selectionStartY);
            
            selectionBox.style.left = left + 'px';
            selectionBox.style.top = top + 'px';
            selectionBox.style.width = width + 'px';
            selectionBox.style.height = height + 'px';
            
            // تحديث التحديد أثناء السحب
            selectLayersInBox(left, top, width, height);
        }
        
        // إنهاء التحديد
        function finishSelection() {
            if (!isSelecting) return;
            
            if (selectionBox) {
                const left = parseFloat(selectionBox.style.left);
                const top = parseFloat(selectionBox.style.top);
                const width = parseFloat(selectionBox.style.width);
                const height = parseFloat(selectionBox.style.height);
                
                // تحديد الطبقات النهائية - نحافظ على التحديد الموجود
                if (width > 5 && height > 5) { // تحقق من أن الصندوق ليس صغيراً جداً
                    selectLayersInBox(left, top, width, height, false);
                }
                
                // إخفاء صندوق التحديد
                selectionBox.classList.remove('active');
            }
            
            // حفظ وقت إنهاء التحديد لمنع إزالة التحديد مباشرة بعد
            window.lastSelectionEnd = Date.now();
            isSelecting = false;
        }
        
        // التحقق من تقاطع layer مع صندوق التحديد
        function checkLayerIntersection(layerData, boxLeft, boxTop, boxWidth, boxHeight) {
            const layerLeft = layerData.x;
            const layerTop = layerData.y;
            const layerRight = layerLeft + layerData.width;
            const layerBottom = layerTop + layerData.height;
            
            const boxRight = boxLeft + boxWidth;
            const boxBottom = boxTop + boxHeight;
            
            // التحقق من التقاطع
            return !(layerRight < boxLeft || layerLeft > boxRight || layerBottom < boxTop || layerTop > boxBottom);
        }
        
        // تحديد جميع الطبقات داخل صندوق التحديد
        function selectLayersInBox(boxLeft, boxTop, boxWidth, boxHeight, keepExistingSelection = false) {
            if (boxWidth === 0 || boxHeight === 0) return;
            
            if (!keepExistingSelection) {
                selectedLayersList = [];
                selectedTextLayersList = [];
            }
            
            // التحقق من جميع الطبقات
            layers.forEach(layerData => {
                if (layerData.isBackground) return;
                
                if (checkLayerIntersection(layerData, boxLeft, boxTop, boxWidth, boxHeight)) {
                    if (!selectedLayersList.find(l => l.id === layerData.id)) {
                        selectedLayersList.push(layerData);
                    }
                    const layerDiv = document.getElementById(layerData.id);
                    if (layerDiv) {
                        layerDiv.classList.add('selected');
                    }
                    
                    // تحديث قائمة الطبقات
                    document.querySelectorAll('.layer-item').forEach(item => {
                        if (item.dataset.layerId === layerData.id) {
                            item.classList.add('active');
                        }
                    });
                } else {
                    // إزالة التحديد من الطبقات خارج الصندوق فقط إذا لم نكن نحافظ على التحديد الموجود
                    if (!keepExistingSelection) {
                        const layerDiv = document.getElementById(layerData.id);
                        if (layerDiv) {
                            layerDiv.classList.remove('selected');
                        }
                        
                        document.querySelectorAll('.layer-item').forEach(item => {
                            if (item.dataset.layerId === layerData.id) {
                                item.classList.remove('active');
                            }
                        });
                    }
                }
            });
            
            // التحقق من طبقات النص
            const textLayers = document.querySelectorAll('.text-layer');
            textLayers.forEach(textDiv => {
                const textLeft = parseFloat(textDiv.style.left) || 0;
                const textTop = parseFloat(textDiv.style.top) || 0;
                const textWidth = textDiv.offsetWidth;
                const textHeight = textDiv.offsetHeight;
                
                const textRight = textLeft + textWidth;
                const textBottom = textTop + textHeight;
                const boxRight = boxLeft + boxWidth;
                const boxBottom = boxTop + boxHeight;
                
                // التحقق من التقاطع
                const intersects = !(textRight < boxLeft || textLeft > boxRight || textBottom < boxTop || textTop > boxBottom);
                
                if (intersects) {
                    textDiv.classList.add('selected');
                    if (!selectedTextLayersList.find(t => t === textDiv)) {
                        selectedTextLayersList.push(textDiv);
                    }
                    selectedTextElement = textDiv;
                } else {
                    // إزالة التحديد فقط إذا لم نكن نحافظ على التحديد الموجود
                    if (!keepExistingSelection) {
                        if (!textDiv.classList.contains('selected') || textDiv !== selectedTextElement) {
                            textDiv.classList.remove('selected');
                        }
                    }
                }
            });
            
            // تحديث selectedLayer إلى آخر طبقة محددة (أو الأولى إذا كانت متعددة)
            if (selectedLayersList.length > 0) {
                selectedLayer = selectedLayersList[selectedLayersList.length - 1];
            } else {
                selectedLayer = null;
            }
        }
        
        // الحصول على جميع العناصر المحددة حالياً
        function getAllSelectedItems() {
            const selectedLayers = [];
            const selectedTexts = [];
            
            // جمع الطبقات المحددة
            document.querySelectorAll('.layer.selected').forEach(layerDiv => {
                const layerData = layers.find(l => l.id === layerDiv.id);
                if (layerData && !layerData.isBackground) {
                    selectedLayers.push(layerData);
                }
            });
            
            // جمع طبقات النص المحددة
            document.querySelectorAll('.text-layer.selected').forEach(textDiv => {
                selectedTexts.push(textDiv);
            });
            
            return { layers: selectedLayers, texts: selectedTexts };
        }
        
        // إزالة التحديد من جميع العناصر
        function deselectAll() {
            document.querySelectorAll('.layer').forEach(l => l.classList.remove('selected'));
            document.querySelectorAll('.text-layer').forEach(t => t.classList.remove('selected'));
            document.querySelectorAll('.layer-item').forEach(item => item.classList.remove('active'));
            selectedLayer = null;
            selectedLayersList = [];
            selectedTextLayersList = [];
            selectedTextElement = null;
        }
        
        // تحريك جميع العناصر المحددة
        function moveAllSelected(deltaX, deltaY) {
            const selected = getAllSelectedItems();
            
            // تحريك الطبقات
            selected.layers.forEach(layerData => {
                layerData.x += deltaX;
                layerData.y += deltaY;
                updateLayerPosition(layerData);
            });
            
            // تحريك طبقات النص
            selected.texts.forEach(textDiv => {
                const currentLeft = parseFloat(textDiv.style.left) || 0;
                const currentTop = parseFloat(textDiv.style.top) || 0;
                textDiv.style.left = (currentLeft + deltaX) + 'px';
                textDiv.style.top = (currentTop + deltaY) + 'px';
            });
            
            if (selected.layers.length > 0 || selected.texts.length > 0) {
                scheduleAutoSave();
            }
        }
        
        // حذف جميع العناصر المحددة
        function deleteAllSelected() {
            const selected = getAllSelectedItems();
            
            if (selected.layers.length === 0 && selected.texts.length === 0) {
                showPopup('No items selected to delete', 'warning');
                                return;
            }
            
            // حذف الطبقات
            selected.layers.forEach(layerData => {
                if (layerData.isBackground) return;
                layers = layers.filter(l => l.id !== layerData.id);
                const layerElement = document.getElementById(layerData.id);
                if (layerElement) {
                    layerElement.remove();
                }
            });
            
            // حذف طبقات النص
            selected.texts.forEach(textDiv => {
                textDiv.remove();
            });
            
            deselectAll();
            updateLayersList();
            scheduleAutoSave();
            showPopup(`${selected.layers.length + selected.texts.length} element deleted`, 'success');        }
        
        // نسخ جميع العناصر المحددة
        function copyAllSelected() {
            const selected = getAllSelectedItems();
            
            if (selected.layers.length === 0 && selected.texts.length === 0) {
                showPopup('No selected items to copy', 'warning');                return false;
            }
            
            let copiedCount = 0;
            
            // نسخ الطبقات
            selected.layers.forEach(layerData => {
                if (layerData.isBackground) return;
                
                const clonedLayerData = JSON.parse(JSON.stringify(layerData));
                layerCounter++;
                clonedLayerData.id = 'layer-' + layerCounter;
                clonedLayerData.name = layerData.name + ' (نسخة)';
                clonedLayerData.x = layerData.x + 20; // إزاحة بسيطة للنسخة
                clonedLayerData.y = layerData.y + 20;
                
                layers.push(clonedLayerData);
                createLayerElement(clonedLayerData);
                copiedCount++;
            });
            
            // نسخ طبقات النص
            selected.texts.forEach(textDiv => {
                textCounter++;
                const newTextId = 'text-' + textCounter;
                const newTextDiv = textDiv.cloneNode(true);
                newTextDiv.id = newTextId;
                newTextDiv.classList.remove('selected');
                
                const currentLeft = parseFloat(textDiv.style.left) || 0;
                const currentTop = parseFloat(textDiv.style.top) || 0;
                newTextDiv.style.left = (currentLeft + 20) + 'px';
                newTextDiv.style.top = (currentTop + 20) + 'px';
                
                const canvas = document.getElementById('canvas');
                canvas.appendChild(newTextDiv);
                
                // إعادة إضافة معالجات الأحداث (سيتم إضافتها تلقائياً عند السحب)
                copiedCount++;
            });
            
            updateLayersList();
            scheduleAutoSave();
            showPopup(`The ${copiedCount} element has been copied`, 'success');            return true;
        }

        // إخفاء القوائم عند النقر في أي مكان آخر
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.context-menu') && !e.target.closest('.drawing-tools')) {
                if (!isDrawingMode || !e.target.closest('#canvas')) {
                    document.getElementById('drawingTools').classList.remove('active');
                }
            }
            
            // إلغاء التحديد من جميع الطبقات عند النقر على Canvas الفارغ
            const canvas = document.getElementById('canvas');
            const isClickOnLayer = e.target.closest('.layer');
            const isClickOnTextLayer = e.target.closest('.text-layer');
            const isClickOnCanvas = e.target === canvas || 
                                    e.target === canvas.querySelector('.canvas-placeholder');
            
            // إلغاء التحديد فقط عند النقر على Canvas الفارغ وليس على layer أو text-layer
            // ملاحظة: صندوق التحديد يتم التعامل معه في معالج mousedown
            // لا نزيل التحديد إذا كان المستخدم قد أنهى للتو صندوق التحديد
            if (isClickOnCanvas && !isClickOnLayer && !isClickOnTextLayer && !e.target.closest('.layer-resize-handle') && !e.target.closest('.layer-rotate-handle') && !isSelecting) {
                // التحقق من أن النقر ليس مباشرة بعد إنهاء صندوق التحديد
                const timeSinceSelection = Date.now() - (window.lastSelectionEnd || 0);
                if (timeSinceSelection > 200) { // أكثر من 200ms بعد إنهاء التحديد
                    deselectAll();
                }
            }
        });

        document.addEventListener('keydown', handleKeyboardShortcuts);

        function handleKeyboardShortcuts(e) {
            const isCopyKey =
                e.key.toLowerCase() === 'c' ||
                e.code === 'KeyC'; // يدعم لوحات المفاتيح العربية
            const isDeleteKey = e.key === 'Delete';
            const isEscapeKey = e.key === 'Escape';

            // نسخ جميع العناصر المحددة
            if ((e.ctrlKey || e.metaKey) && isCopyKey) {
                if (copyAllSelected()) {
                    e.preventDefault();
                } else if (copySelectedLayer()) {
                    e.preventDefault();
                }
            }
            
            // حذف جميع العناصر المحددة
            if (isDeleteKey) {
                const selected = getAllSelectedItems();
                if (selected.layers.length > 0 || selected.texts.length > 0) {
                    deleteAllSelected();
                    e.preventDefault();
                }
            }
            
            // إزالة التحديد
            if (isEscapeKey) {
                deselectAll();
                e.preventDefault();
            }
        }

        function copySelectedLayer() {
            const activeLayerId = (selectedLayer && selectedLayer.id) || getSelectedLayerIdFromDom();
            if (!activeLayerId) {
                return false;
            }

            const layerToClone = layers.find(layer => layer.id === activeLayerId);
            if (!layerToClone || layerToClone.isBackground) {
                return false;
            }

            const clonedLayerData = JSON.parse(JSON.stringify(layerToClone));
            layerCounter++;
            clonedLayerData.id = 'layer-' + layerCounter;
            clonedLayerData.name = layerToClone.name
                ? `${layerToClone.name} (نسخة)`
                : `طبقة ${layerCounter}`;
            clonedLayerData.x = (layerToClone.x || 0) + 15;
            clonedLayerData.y = (layerToClone.y || 0) + 15;
            clonedLayerData.locked = false;

            layers.push(clonedLayerData);
            createLayerElement(clonedLayerData);
            reorderLayers();
            updateLayersList();
            selectLayer(clonedLayerData.id);
            scheduleAutoSave();
            return true;
        }

        function getSelectedLayerIdFromDom() {
            const selectedElement = document.querySelector('.layer.selected');
            return selectedElement ? selectedElement.id : null;
        }

        function saveProjectToLocal(showAlert = true) {
            try {
                const canvasElement = document.getElementById('canvas');
                const state = {
                    layers,
                    layerCounter,
                    currentImage,
                    originalImage,
                    canvasWidth: parseInt(canvasElement.style.width) || 600,
                    canvasHeight: parseInt(canvasElement.style.height) || 500
                };
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
                if (showAlert) {
showPopup('✅ Last changes saved in browser', 'success');

}
} catch (error) {
console.error('Save error', error);

if (showAlert) {
showPopup('⚠️ An error occurred while saving, please try again', 'error');

}
}
}

        function scheduleAutoSave() {
            // auto-save disabled intentionally
        }

        const POPUP_ICONS = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        function showPopup(message, type = 'info', duration = 3500) {
            const stack = document.getElementById('popupStack');
            if (!stack) {
                return;
            }

            const popup = document.createElement('div');
            popup.className = `popup-message ${type}`;

            const iconSpan = document.createElement('span');
            iconSpan.className = 'popup-icon';
            iconSpan.textContent = POPUP_ICONS[type] || POPUP_ICONS.info;

            const textSpan = document.createElement('span');
            textSpan.textContent = message;

            popup.appendChild(iconSpan);
            popup.appendChild(textSpan);
            stack.appendChild(popup);

            setTimeout(() => {
                popup.classList.add('hide');
                setTimeout(() => popup.remove(), 250);
            }, duration);
        }

        function getCanvasElement() {
            return document.getElementById('canvas');
        }

        function getCanvasPointerPosition(e) {
            const canvas = getCanvasElement();
            if (!canvas) return { x: 0, y: 0 };
            const rect = canvas.getBoundingClientRect();
            
            // دعم touch events
            let clientX, clientY;
            if (e.touches && e.touches.length > 0) {
                clientX = e.touches[0].clientX;
                clientY = e.touches[0].clientY;
            } else if (e.changedTouches && e.changedTouches.length > 0) {
                clientX = e.changedTouches[0].clientX;
                clientY = e.changedTouches[0].clientY;
            } else {
                clientX = e.clientX;
                clientY = e.clientY;
            }
            
            return {
                x: (clientX - rect.left) / canvasScale,
                y: (clientY - rect.top) / canvasScale
            };
        }
        
        // دالة مساعدة لتحويل touch event إلى mouse event
        function createMouseEventFromTouch(touchEvent, type) {
            const touch = touchEvent.touches ? touchEvent.touches[0] : touchEvent.changedTouches[0];
            const mouseEvent = new MouseEvent(type, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: touch.clientX,
                clientY: touch.clientY,
                button: 0
            });
            return mouseEvent;
        }

        function setCanvasScale(scale) {
            const normalized = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
            canvasScale = normalized;
            const canvas = getCanvasElement();
            if (canvas) {
                canvas.style.transformOrigin = 'center center';
                canvas.style.transform = `scale(${canvasScale})`;
            }
            const slider = document.getElementById('zoomSlider');
            const display = document.getElementById('zoomValue');
            const percent = Math.round(canvasScale * 100);
            if (slider && !slider.matches(':focus')) {
                slider.value = percent;
            }
            if (display) {
                display.textContent = percent + '%';
            }
        }

        function changeZoom(delta) {
            setCanvasScale(canvasScale + delta);
        }

        function handleZoomSlider(value) {
            const numeric = parseInt(value, 10) || 100;
            setCanvasScale(numeric / 100);
        }

        function resetZoom() {
            setCanvasScale(1);
        }

        function clearAllProject() {
            const confirmed = confirm('⚠️ هل أنت متأكد من حذف كل شيء بما في ذلك التخزين المحلي؟');
            if (!confirmed) return;

            try {
                localStorage.removeItem(LOCAL_STORAGE_KEY);
            } catch (error) {
                console.warn('Failed to clear storage', error);
            }

            layers = [];
            layerCounter = 0;
            selectedLayer = null;

            document.querySelectorAll('.layer').forEach(layerEl => layerEl.remove());
            document.querySelectorAll('.text-layer').forEach(textEl => textEl.remove());

            const placeholder = document.getElementById('placeholder');
            if (placeholder) {
                placeholder.classList.remove('hidden');
            }

            const editImage = document.getElementById('editImage');
            if (editImage) {
                editImage.src = '';
                editImage.classList.add('hidden');
            }

            const drawingCanvas = document.getElementById('drawingCanvas');
            if (drawingCanvas && drawingCanvas.getContext) {
                const ctx = drawingCanvas.getContext('2d');
                ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                drawingCanvas.classList.remove('active');
            }

            const contextMenu = document.getElementById('contextMenu');
            if (contextMenu) {
                contextMenu.classList.remove('active');
            }
            const drawingToolsPanel = document.getElementById('drawingTools');
            if (drawingToolsPanel) {
                drawingToolsPanel.classList.remove('active');
            }

            updateLayersList();
            showPopup('✅ Everything was successfully deleted!', 'success');        }

        function toggleHandTool() {
            const backgroundLayer = document.getElementById('background-layer');
            if (backgroundLayer) {
                backgroundLayer.style.cursor = isHandMode ? 'default' : 'grab';
            }
            isHandMode = !isHandMode;
            const btn = document.getElementById('handToolBtn');
            const canvasArea = document.querySelector('.canvas-area');
            if (btn) {
                btn.classList.toggle('active', isHandMode);
            }
            if (canvasArea) {
                canvasArea.classList.toggle('hand-mode', isHandMode);
                if (!isHandMode) {
                    canvasArea.classList.remove('hand-active');
                }
            }
            if (!isHandMode) {
                isPanningCanvas = false;
            }
        }

        function handleCanvasPanStart(e) {
            if (!isHandMode) return;
            if (e.button !== undefined && e.button !== 0) return;
            if (e.touches && e.touches.length > 1) return; // تجاهل multi-touch
            
            const canvasArea = document.querySelector('.canvas-area');
            if (!canvasArea) return;
            isPanningCanvas = true;
            
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            
            panStartX = clientX;
            panStartY = clientY;
            panScrollLeft = canvasArea.scrollLeft;
            panScrollTop = canvasArea.scrollTop;
            canvasArea.classList.add('hand-active');
            e.preventDefault();
        }

        function handleCanvasPanMove(e) {
            if (!isPanningCanvas) return;
            const canvasArea = document.querySelector('.canvas-area');
            if (!canvasArea) return;
            
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            
            const dx = clientX - panStartX;
            const dy = clientY - panStartY;
            canvasArea.scrollLeft = panScrollLeft - dx;
            canvasArea.scrollTop = panScrollTop - dy;
            
            if (e.touches) {
                e.preventDefault();
            }
        }

        function handleCanvasPanEnd() {
            if (!isPanningCanvas) return;
            isPanningCanvas = false;
            const canvasArea = document.querySelector('.canvas-area');
            if (canvasArea) {
                canvasArea.classList.remove('hand-active');
            }
        }

        function loadProjectFromLocal() {
            try {
                const savedState = localStorage.getItem(LOCAL_STORAGE_KEY);
                if (!savedState) {
                    return;
                }

                const state = JSON.parse(savedState);
                const canvasElement = document.getElementById('canvas');
                const placeholder = document.getElementById('placeholder');
                const editImage = document.getElementById('editImage');

                const width = state.canvasWidth || 600;
                const height = state.canvasHeight || 500;

                canvasElement.style.width = width + 'px';
                canvasElement.style.height = height + 'px';

                const canvasWidthInput = document.getElementById('canvasWidth');
                const canvasHeightInput = document.getElementById('canvasHeight');
                if (canvasWidthInput) canvasWidthInput.value = width;
                if (canvasHeightInput) canvasHeightInput.value = height;

                layers = (state.layers || []).map(layer => ({ ...layer }));
                layerCounter = state.layerCounter || layers.length;
                currentImage = state.currentImage || null;
                originalImage = state.originalImage || null;

                document.querySelectorAll('.layer').forEach(layerEl => layerEl.remove());

                if (layers.length > 0) {
                    placeholder.classList.add('hidden');
                    layers.forEach(layer => createLayerElement(layer));
                    reorderLayers();
                    updateLayersList();
                } else {
                    updateLayersList();
                }

                if (currentImage) {
                    editImage.src = currentImage;
                    editImage.classList.remove('hidden');
                } else {
                    editImage.src = '';
                    editImage.classList.add('hidden');
                    placeholder.classList.remove('hidden');
                }

                showPopup('✅ Your last edits were automatically restored', 'success');            } catch (error) {
                console.error('Load error', error);
            }
        }

        // استعادة الصورة الأصلية
        function restoreOriginalImage() {
            if (originalImage) {
                const img = document.getElementById('editImage');
                const currentEditedImage = img.src;
                
                // حفظ الصورة المعدلة كطبقة إذا كانت مختلفة عن الأصلية
                if (currentEditedImage !== originalImage) {
                    layerCounter++;
                    const layerId = 'layer-' + layerCounter;
                    
                const layerData = {
                    id: layerId,
                    src: currentEditedImage,
                    x: 50,
                    y: 50,
                    width: 200,
                    height: 200,
                    rotation: 0,
                    brightness: 100,
                    contrast: 100,
                    saturation: 100,
                    filter: 'none',
                    filterValue: 10,
                    
                    name: 'صورة معدلة ' + layerCounter
                };
                    
                    layers.push(layerData);
                    createLayerElement(layerData);
                    updateLayersList();
                    scheduleAutoSave();
                }
                
                // استعادة الصورة الأصلية
                img.src = originalImage;
                currentImage = originalImage;
                
                // إعادة تعيين كل التعديلات
                currentRotation = 0;
                currentFlip = 1;
                brightness = 100;
                contrast = 100;
                saturation = 100;
                currentFilter = 'none';
                
                document.getElementById('brightness').value = 100;
                document.getElementById('contrast').value = 100;
                document.getElementById('saturation').value = 100;
                
                updateImageStyle();
                
                // إخفاء القائمة
                document.getElementById('contextMenu').classList.remove('active');
                
                showPopup('✅ The original image has been restored and the modified image saved as a layer!', 'success');            }
        }

        // وظائف النصوص
        function addText() {
            textCounter++;
            const textId = 'text-' + textCounter;
            const canvas = document.getElementById('canvas');
            
            const textDiv = document.createElement('div');
            textDiv.className = 'text-layer';
            textDiv.id = textId;
            textDiv.contentEditable = true;
            textDiv.textContent = 'Click Editable or Right Click';
            textDiv.style.left = '100px';
            textDiv.style.top = '100px';
            textDiv.style.fontSize = '24px';
            textDiv.style.color = '#000000';
            textDiv.style.fontWeight = 'bold';
            textDiv.style.fontFamily = 'Arial';
             valueTExt.onkeyup = function(){
                textDiv.textContent = valueTExt.value
            }
            const deleteBtn = document.createElement('div');
            deleteBtn.className = 'text-delete';
            deleteBtn.textContent = 'Delete text';
            deleteBtn.onclick = () => {
                textFormatMenu.classList.remove("active")
                textDiv.remove()
                deleteBtn.remove()
                valueTExt.value = ""
                textDiv.textContent = ""
            };
            textFormatMenu.appendChild(deleteBtn);
            
            canvas.appendChild(textDiv);
            
            // أحداث السحب
            let isDraggingText = false;
            let textStartX, textStartY;
            
            function handleTextInteraction(e) {
                if (e.target === deleteBtn) return;
                if (isHandMode) return;
                if (e.touches && e.touches.length > 1) return; // تجاهل multi-touch
                
                // التحقق من Ctrl/Cmd للسماح بالتحديد المتعدد (لا يعمل على touch)
                if ((e.ctrlKey || e.metaKey) && !e.touches) {
                    // إضافة/إزالة من التحديد
                    if (textDiv.classList.contains('selected')) {
                        textDiv.classList.remove('selected');
                        selectedTextLayersList = selectedTextLayersList.filter(t => t !== textDiv);
                    } else {
                        textDiv.classList.add('selected');
                        if (!selectedTextLayersList.find(t => t === textDiv)) {
                            selectedTextLayersList.push(textDiv);
                        }
                    }
                } else {
                    // تحديد واحد فقط
                    if (!textDiv.classList.contains('selected')) {
                        deselectAll();
                    }
                    document.querySelectorAll('.text-layer').forEach(t => t.classList.remove('selected'));
                    textDiv.classList.add('selected');
                    selectedTextElement = textDiv;
                    if (!selectedTextLayersList.find(t => t === textDiv)) {
                        selectedTextLayersList.push(textDiv);
                    }
                }
                
                if (!textDiv.classList.contains('editing')) {
                    isDraggingText = true;
                    const pointer = getCanvasPointerPosition(e);
                    textStartX = pointer.x - parseInt(textDiv.style.left);
                    textStartY = pointer.y - parseInt(textDiv.style.top);
                    e.preventDefault();
                }
            }
            
            textDiv.addEventListener('mousedown', handleTextInteraction);
            textDiv.addEventListener('touchstart', (e) => {
                e.preventDefault();
                handleTextInteraction(e);
            }, { passive: false });
            
            textDiv.addEventListener('dblclick', () => {
                textDiv.classList.add('editing');
                
                textDiv.focus();
            });
            
            textDiv.addEventListener('blur', () => {
                textDiv.classList.remove('editing');
            });
            

            textDiv.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                selectedTextElement = textDiv;
                
                // تحديث القيم في القائمة
                const computedStyle = window.getComputedStyle(textDiv);
                document.getElementById('textColor').value = rgbToHex(computedStyle.color);
                document.getElementById('textSize').value = parseInt(computedStyle.fontSize);
                document.getElementById('textFont').value = computedStyle.fontFamily.replace(/['"]/g, '').split(',')[0];
                document.getElementById('textWeight').value = computedStyle.fontWeight === '700' || computedStyle.fontWeight === 'bold' ? 'bold' : 'normal';
                
                const menu = document.getElementById('textFormatMenu');
                menu.style.left = '60%';
                menu.style.top = '10%';
                menu.classList.add('active');
            });
            
            function handleTextMove(e) {
                if (isDraggingText) {
                    const pointer = getCanvasPointerPosition(e);
                    const newX = pointer.x - textStartX;
                    const newY = pointer.y - textStartY;
                    const deltaX = newX - (parseFloat(textDiv.style.left) || 0);
                    const deltaY = newY - (parseFloat(textDiv.style.top) || 0);
                    
                    textDiv.style.left = newX + 'px';
                    textDiv.style.top = newY + 'px';
                    
                    // تحريك جميع طبقات النص المحددة الأخرى
                    const selected = getAllSelectedItems();
                    selected.texts.forEach(otherTextDiv => {
                        if (otherTextDiv !== textDiv) {
                            const currentLeft = parseFloat(otherTextDiv.style.left) || 0;
                            const currentTop = parseFloat(otherTextDiv.style.top) || 0;
                            otherTextDiv.style.left = (currentLeft + deltaX) + 'px';
                            otherTextDiv.style.top = (currentTop + deltaY) + 'px';
                        }
                    });
                }
            }
            
            document.addEventListener('mousemove', handleTextMove);
            document.addEventListener('touchmove', (e) => {
                if (isDraggingText) {
                    e.preventDefault();
                    handleTextMove(e);
                }
            }, { passive: false });
            
            function handleTextUp() {
                isDraggingText = false;
            }
            
            document.addEventListener('mouseup', handleTextUp);
            document.addEventListener('touchend', handleTextUp);
            document.addEventListener('touchcancel', handleTextUp);
            
            // تحديد النص عند الإنشاء
            textDiv.classList.add('selected');
            selectedTextElement = textDiv;
            setTimeout(() => {
                textDiv.classList.add('editing');
                textDiv.focus();
                document.execCommand('selectAll', false, null);
            }, 100);
        }

        // تحويل RGB إلى HEX
        function rgbToHex(rgb) {
            const result = rgb.match(/\d+/g);
            if (!result) return '#000000';
            return '#' + result.slice(0, 3).map(x => {
                const hex = parseInt(x).toString(16);
                return hex.length === 1 ? '0' + hex : hex;
            }).join('');
        }

        // تطبيق التنسيق على النص
        function applyTextFormat() {
            if (!selectedTextElement) return;
            
            const color = document.getElementById('textColor').value;
            const size = document.getElementById('textSize').value;
            const font = document.getElementById('textFont').value;
            const weight = document.getElementById('textWeight').value;
            
            selectedTextElement.style.color = color;
            selectedTextElement.style.fontSize = size + 'px';
            selectedTextElement.style.fontFamily = font;
            selectedTextElement.style.fontWeight = weight;
            
            document.getElementById('textFormatMenu').classList.remove('active');
        }

        // حفظ النص كطبقة
        function saveTextAsLayer() {
            if (!selectedTextElement) return;
            
            // إنشاء canvas لتحويل النص إلى صورة
            const textCanvas = document.createElement('canvas');
            const ctx = textCanvas.getContext('2d');
            
            const rect = selectedTextElement.getBoundingClientRect();
            const canvasRect = document.getElementById('canvas').getBoundingClientRect();
            const width = rect.width / canvasScale;
            const height = rect.height / canvasScale;
            
            textCanvas.width = width + 20;
            textCanvas.height = height + 20;
            
            const computedStyle = window.getComputedStyle(selectedTextElement);
            ctx.font = `${computedStyle.fontWeight} ${computedStyle.fontSize} ${computedStyle.fontFamily}`;
            ctx.fillStyle = computedStyle.color;
            ctx.textBaseline = 'top';
            
            const text = selectedTextElement.textContent.replace('×', '').trim();
            ctx.fillText(text, 10, 10);
            
            // إضافة كطبقة
            layerCounter++;
            const layerId = 'layer-' + layerCounter;
            
            const layerData = {
                id: layerId,
                src: textCanvas.toDataURL(),
                x: (rect.left - canvasRect.left) / canvasScale - 10,
                y: (rect.top - canvasRect.top) / canvasScale - 10,
                width: textCanvas.width,
                height: textCanvas.height,
                rotation: 0,
                brightness: 100,
                contrast: 100,
                saturation: 100,
                filter: 'none',
                filterValue: 10,
                locked: false,
                name: 'نص ' + textCounter
            };
            
            layers.push(layerData);
            createLayerElement(layerData);
            updateLayersList();
            scheduleAutoSave();
            scheduleAutoSave();
            
            // حذف النص الأصلي
            selectedTextElement.remove();
            selectedTextElement = null;
            
            document.getElementById('textFormatMenu').classList.remove('active');
            showPopup('✅ Text saved as layer!', 'success');        }

        // إضافة أدوات تنسيق النص في لوحة الخصائص
        document.addEventListener('click', (e) => {
            const selectedText = document.querySelector('.text-layer.selected');
            if (selectedText && e.target.closest('.properties-panel')) {
                // يمكن إضافة أدوات تنسيق هنا لاحقاً
            }
        });

        // وظائف الرسم
        function updateBrushSize() {
            document.getElementById('brushSizeValue').textContent = document.getElementById('brushSize').value;
        }

        function updateOpacity() {
            brushOpacity = document.getElementById('brushOpacity').value;
            document.getElementById('opacityValue').textContent = brushOpacity;
        }
        
        function updateBlur() {
    document.getElementById("blurValue").textContent =
        document.getElementById("brushBlur").value;
}

        function updateBrushPattern() {
            brushPattern = document.getElementById('brushPattern').value;
        }

        function toggleEraserMode(button) {
            if (!isDrawingMode) {
                showPopup('Start drawing before enabling the eraser', 'info');
                return;
            }
            isEraserMode = !isEraserMode;
            const target = button || document.getElementById('eraserToggle');
            if (target) {
                target.classList.toggle('active', isEraserMode);
                target.textContent = isEraserMode ? '🧽 Eraser (ON)' : '🧽 Eraser';
            }
            showPopup(isEraserMode ? '🧼 Eraser enabled' : '✏️ Brush enabled', 'info', 2000);
        }

        function disableEraserMode() {
            if (!isEraserMode) return;
            isEraserMode = false;
            const target = document.getElementById('eraserToggle');
            if (target) {
                target.classList.remove('active');
                target.textContent = '🧽 Eraser';
            }
        }
        
        function startDrawing() {
            pen.classList.add("active")
            if (isFreeCutMode) {
                cancelFreeCut();
            }
            if (isDrawingMode === true) {
                
        stopDrawingMode();
        return;
    }
    function stopDrawingMode() {
        pen.classList.remove("active")
        isDrawingMode = false;
    isDrawing = false;

    const canvas = document.getElementById('drawingCanvas');
    canvas.classList.remove('active');
    const canvasWrapper = document.getElementById('canvas');
    if (canvasWrapper) {
        canvasWrapper.classList.remove('drawing-active');
    }
    disableEraserMode();

    // إزالة كل أحداث الرسم
    canvas.removeEventListener('mousedown', startDrawPath);
    canvas.removeEventListener('mousemove', draw);
    canvas.removeEventListener('mouseup', stopDrawing);
    canvas.removeEventListener('mouseout', stopDrawing);

    canvas.removeEventListener('touchstart', startDrawPath);
    canvas.removeEventListener('touchmove', draw);
    canvas.removeEventListener('touchend', stopDrawing);
    canvas.removeEventListener('touchcancel', stopDrawing);

    showPopup('🎨 Drawing mode has been stopped', 'warning', 3000)

}

            isDrawingMode = true;
            const canvas = document.getElementById('drawingCanvas');
            const canvasContainer = document.getElementById('canvas');
            const width = canvasContainer ? canvasContainer.offsetWidth : 600;
            const height = canvasContainer ? canvasContainer.offsetHeight : 500;
            
            canvas.width = width;
            canvas.height = height;
            canvas.classList.add('active');
            if (canvasContainer) {
                canvasContainer.classList.add('drawing-active');
            }
            
            drawingContext = canvas.getContext('2d');
            drawingContext.lineCap = 'round';
            drawingContext.lineJoin = 'round';
            
            showPopup('💡 Right-click on the drawing area to show drawing tools', 'info', 5000);            
            // أحداث الرسم - Mouse
            canvas.addEventListener('mousedown', startDrawPath);
            canvas.addEventListener('mousemove', draw);
            canvas.addEventListener('mouseup', stopDrawing);
            canvas.addEventListener('mouseout', stopDrawing);
            
            // أحداث الرسم - Touch
            canvas.addEventListener('touchstart', (e) => {
                e.preventDefault();
                startDrawPath(e);
            }, { passive: false });
            canvas.addEventListener('touchmove', (e) => {
                e.preventDefault();
                draw(e);
            }, { passive: false });
            canvas.addEventListener('touchend', (e) => {
                e.preventDefault();
                stopDrawing();
            }, { passive: false });
            canvas.addEventListener('touchcancel', (e) => {
                e.preventDefault();
                stopDrawing();
            }, { passive: false });
        }

        function startDrawPath(e) {
            if (e.button === 2) return; // تجاهل الزر الأيمن
            if (isHandMode) return;
            if (e.touches && e.touches.length > 1) return; // تجاهل multi-touch
            isDrawing = true;
            const pointer = getCanvasPointerPosition(e);
            lastX = pointer.x;
            lastY = pointer.y;
        }

        function draw(e) {
            
            if (!isDrawing) return;
          
            const pointer = getCanvasPointerPosition(e);
    const currentX = pointer.x;
    const currentY = pointer.y;

    const color = document.getElementById('drawColor').value;
    const size = document.getElementById('brushSize').value;
    const opacity = document.getElementById('brushOpacity').value / 100;
    const blur = document.getElementById('brushBlur').value; // البلور الجديد

    if (isEraserMode) {
        drawingContext.filter = "none";
        drawingContext.globalCompositeOperation = 'destination-out';
        drawingContext.lineWidth = size;
        drawingContext.beginPath();
        drawingContext.moveTo(lastX, lastY);
        drawingContext.lineTo(currentX, currentY);
        drawingContext.stroke();
        drawingContext.globalCompositeOperation = 'source-over';
        lastX = currentX;
        lastY = currentY;
        return;
    }

    // تحويل اللون
    const r = parseInt(color.substr(1,2), 16);
    const g = parseInt(color.substr(3,2), 16);
    const b = parseInt(color.substr(5,2), 16);

    // تطبيق البلور + الأوباسيتي
    drawingContext.filter = `blur(${blur}px)`;  

    drawingContext.globalCompositeOperation = 'source-over';
    drawingContext.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
    drawingContext.lineWidth = size;

    // تطبيق نمط الفرشاة
    drawingContext.setLineDash([]);
    drawingContext.lineCap = 'round';
    drawingContext.lineJoin = 'round';

    if (brushPattern === 'dashed') {
        drawingContext.setLineDash([size * 3, size * 2]);
    } else if (brushPattern === 'dotted') {
        drawingContext.setLineDash([0, size * 2]);
        drawingContext.lineCap = 'round';
    } else if (brushPattern === 'dashdot') {
        drawingContext.setLineDash([size * 3, size * 1, size * 1, size * 1]);
    } else if (brushPattern === 'wave') {
        // رسم خط مموج
        const dx = currentX - lastX;
        const dy = currentY - lastY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(2, Math.floor(distance / (size * 0.5)));
        
        drawingContext.beginPath();
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = lastX + dx * t;
            const y = lastY + dy * t + Math.sin(t * Math.PI * 4) * (size * 0.3);
            if (i === 0) {
                drawingContext.moveTo(x, y);
            } else {
                drawingContext.lineTo(x, y);
            }
        }
        drawingContext.stroke();
        lastX = currentX;
        lastY = currentY;
        drawingContext.filter = "none";
        return;
    } else if (brushPattern === 'zigzag') {
        // رسم خط متعرج
        const dx = currentX - lastX;
        const dy = currentY - lastY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(2, Math.floor(distance / (size * 0.8)));
        
        drawingContext.beginPath();
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = lastX + dx * t;
            const y = lastY + dy * t + (i % 2 === 0 ? size * 0.4 : -size * 0.4);
            if (i === 0) {
                drawingContext.moveTo(x, y);
            } else {
                drawingContext.lineTo(x, y);
            }
        }
        drawingContext.stroke();
        lastX = currentX;
        lastY = currentY;
        drawingContext.filter = "none";
        return;
    }
  
    // الرسم العادي للأنماط الأخرى
    drawingContext.beginPath();
    drawingContext.moveTo(lastX, lastY);
    drawingContext.lineTo(currentX, currentY);
    drawingContext.stroke();

    lastX = currentX;
    lastY = currentY;

    drawingContext.filter = "none";  // مهم
}

        function stopDrawing() {
            isDrawing = false;
        }

        function clearDrawing() {
            const canvas = document.getElementById('drawingCanvas');
            drawingContext.clearRect(0, 0, canvas.width, canvas.height);
        }

        function finishDrawing() {
            pen.classList.remove("active")
            const canvas = document.getElementById('drawingCanvas');
            const dataURL = canvas.toDataURL();
            
            // إضافة الرسم كطبقة
            layerCounter++;
            const layerId = 'layer-' + layerCounter;
            
            const layerData = {
                id: layerId,
                src: dataURL,
                x: 0,
                y: 0,
                width: canvas.width,
                height: canvas.height,
                rotation: 0,
                brightness: 100,
                contrast: 100,
                saturation: 100,
                filter: 'none',
                filterValue: 10,
                locked: false,
                name: 'رسم ' + layerCounter
            };
            
            layers.push(layerData);
            createLayerElement(layerData);
            updateLayersList();
            
            cancelDrawing();
            showPopup('✅ The drawing has been saved as a new layer!', 'success');        }

        function cancelDrawing() {
            pen.classList.remove("active")
            isDrawingMode = false;
            const canvas = document.getElementById('drawingCanvas');
            canvas.classList.remove('active');
            const canvasWrapper = document.getElementById('canvas');
            if (canvasWrapper) {
                canvasWrapper.classList.remove('drawing-active');
            }
            disableEraserMode();
            document.getElementById('drawingTools').classList.remove('active');
            if (drawingContext) {
                drawingContext.clearRect(0, 0, canvas.width, canvas.height);
                
            }
            isDrawing = false;
        }
        let currentShapeType = "rect";  // rect | circle | triangle | line
        let currentShapeX = 80;
        let currentShapeY = 80;
        let currentShapeWidth = 120;
        let currentShapeHeight = 120;

        function selectShape(shapeType){
            currentShapeType = shapeType;
            const shapesMenu = document.getElementById("shapesMenuE");
            if (shapesMenu) {
                shapesMenu.classList.remove("active");
            }
            hideShapeProperties();
            startShapeDrawingMode();
            updateShapeTypeName();
            updateShapeSizeInputs();
        }

        function startShapeDrawingMode() {
            isDrawingShape = true;
            const canvas = document.getElementById('canvas');
            canvas.classList.add('shape-draw-mode');
            ensureTempShapeElement();
            updateTempShapeElement(currentShapeX, currentShapeY, currentShapeWidth, currentShapeHeight);
        }

        function ensureTempShapeElement() {
            const canvas = document.getElementById('canvas');
            if (!tempShapeElement) {
                tempShapeElement = document.createElement('div');
                tempShapeElement.className = 'temp-shape-outline';
            }
            if (!canvas.contains(tempShapeElement)) {
                canvas.appendChild(tempShapeElement);
            }
        }

        function handleShapeCanvasMouseDown(e) {
            if (!isDrawingShape || (e.button !== undefined && e.button !== 0) || isHandMode) return;
            if (e.touches && e.touches.length > 1) return; // تجاهل multi-touch
            const canvas = document.getElementById('canvas');
            if (!canvas.contains(e.target)) return;

            const pointer = getCanvasPointerPosition(e);
            shapeStartX = pointer.x;
            shapeStartY = pointer.y;

            ensureTempShapeElement();
            updateTempShapeElement(shapeStartX, shapeStartY, 0, 0);

            document.addEventListener('mousemove', handleShapeMouseMove);
            document.addEventListener('mouseup', handleShapeMouseUp);
            document.addEventListener('touchmove', handleShapeMouseMove, { passive: false });
            document.addEventListener('touchend', handleShapeMouseUp, { passive: false });
        }

        function handleShapeMouseMove(e) {
            const canvas = document.getElementById('canvas');
            if (!isDrawingShape || !tempShapeElement || !canvas.contains(tempShapeElement)) return;
            const pointer = getCanvasPointerPosition(e);
            const canvasWidth = canvas ? canvas.offsetWidth : 0;
            const canvasHeight = canvas ? canvas.offsetHeight : 0;

            let currentX = Math.max(0, Math.min(canvasWidth, pointer.x));
            let currentY = Math.max(0, Math.min(canvasHeight, pointer.y));

            const width = Math.abs(currentX - shapeStartX);
            const height = Math.abs(currentY - shapeStartY);
            const left = Math.min(currentX, shapeStartX);
            const top = Math.min(currentY, shapeStartY);

            currentShapeX = left;
            currentShapeY = top;
            currentShapeWidth = width;
            currentShapeHeight = height;

            updateTempShapeElement(left, top, width, height);
            updateShapeSizeInputs();
        }

        function handleShapeMouseUp() {
            document.removeEventListener('mousemove', handleShapeMouseMove);
            document.removeEventListener('mouseup', handleShapeMouseUp);
            
            // إزالة touch listeners
            const shapeTouchMoveHandler = (e) => {
                if (isDrawingShape) {
                    e.preventDefault();
                    handleShapeMouseMove(e);
                }
            };
            const shapeTouchEndHandler = (e) => {
                if (isDrawingShape) {
                    e.preventDefault();
                    handleShapeMouseUp(e);
                }
            };
            
            document.removeEventListener('touchmove', shapeTouchMoveHandler);
            document.removeEventListener('touchend', shapeTouchEndHandler);

            if (currentShapeWidth < 5 || currentShapeHeight < 5) {
                showPopup('ℹ️ Drag further to create a clear shape.', 'info');                return;
            }

            showShapeProperties();
            updateShapeSizeInputs();
        }

        function updateTempShapeElement(left, top, width, height) {
            if (!tempShapeElement) return;
            tempShapeElement.style.left = left + 'px';
            tempShapeElement.style.top = top + 'px';
            tempShapeElement.style.width = Math.max(1, width) + 'px';
            tempShapeElement.style.height = Math.max(1, height) + 'px';
            
        }

        function updateShapeSizeInputs() {
            const widthInput = document.getElementById('shapeWidthInput');
            const heightInput = document.getElementById('shapeHeightInput');
            if (widthInput && !widthInput.matches(':focus')) {
                widthInput.value = Math.max(1, Math.round(currentShapeWidth));
            }
            if (heightInput && !heightInput.matches(':focus')) {
                heightInput.value = Math.max(1, Math.round(currentShapeHeight));
            }
        }

        function handleShapeDimensionChange(dimension, value) {
            const numericValue = Math.max(10, parseInt(value, 10) || 0);
            if (dimension === 'width') {
                currentShapeWidth = numericValue;
            } else {
                currentShapeHeight = numericValue;
            }
            ensureTempShapeElement();
            updateTempShapeElement(currentShapeX, currentShapeY, currentShapeWidth, currentShapeHeight);
        }

        function updateShapeTypeName() {
            const mapping = {
                    rect: '⬛ Rectangle',
                    circle: '⚪ Circle',
                    triangle: '🔺 Triangle',

                    line: '➖ Line'
                    };
            const title = mapping[currentShapeType] || '⬜ الشكل';
            const titleElement = document.getElementById('shapeTypeName');
            if (titleElement) {
                titleElement.textContent = title;
            }
        }

        function updateBorderWidth() {
            const value = parseInt(document.getElementById("borderWidth").value, 10);
            document.getElementById("borderWidthValue").textContent = value;
        }

        function updateShapeOpacity() {
            const value = parseInt(document.getElementById("shapeOpacity").value, 10);
            document.getElementById("shapeOpacityValue").textContent = value;
        }

        function showShapeProperties() {
            const panel = document.getElementById("shapeProperties");
            if (panel) {
                panel.classList.add("active");
            }
        }

        function hideShapeProperties() {
            const panel = document.getElementById("shapeProperties");
            if (panel) {
                panel.classList.remove("active");
            }
        }

        function removeTempShapePreview() {
            if (tempShapeElement && tempShapeElement.parentNode) {
                tempShapeElement.remove();
            }
            tempShapeElement = null;
        }

        function resetShapeDefaults() {
            currentShapeWidth = 120;
            currentShapeHeight = 120;
            currentShapeX = 80;
            currentShapeY = 80;
            updateShapeSizeInputs();
        }

        function exitShapeDrawingMode() {
            isDrawingShape = false;
            const canvas = document.getElementById('canvas');
            canvas.classList.remove('shape-draw-mode');
            document.removeEventListener('mousemove', handleShapeMouseMove);
            document.removeEventListener('mouseup', handleShapeMouseUp);
            removeTempShapePreview();
        }

function saveShapeAsLayer(shapeType, options) {
    // options = { fillColor, borderColor, borderWidth, opacity, width, height, x, y }

    const tempCanvas = document.createElement('canvas');
    const ctx = tempCanvas.getContext('2d');

    const padding = 10;
    tempCanvas.width = options.width + padding * 2;
    tempCanvas.height = options.height + padding * 2;

    ctx.globalAlpha = options.opacity / 100;

    // إعداد القلم
    ctx.fillStyle = options.fillColor;
    ctx.strokeStyle = options.borderColor;
    ctx.lineWidth = options.borderWidth;

    ctx.beginPath();

    // 👇 رسم الشكل حسب النوع
    if (shapeType === "rect") {
        ctx.rect(padding, padding, options.width, options.height);
    } 
    else if (shapeType === "circle") {
        ctx.arc(
            padding + options.width / 2,
            padding + options.height / 2,
            Math.min(options.width, options.height) / 2,
            0, Math.PI * 2
        );
    }
    else if (shapeType === "triangle") {
        ctx.moveTo(padding + options.width / 2, padding);
        ctx.lineTo(padding, padding + options.height);
        ctx.lineTo(padding + options.width, padding + options.height);
        ctx.closePath();
    }
    else if (shapeType === "line") {
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding + options.width, padding + options.height);
    }

    ctx.fill();
    ctx.stroke();

    // إضافة كطبقة
    layerCounter++;
    const layerId = "layer-" + layerCounter;

    const layerData = {
        id: layerId,
        type: "shape",
        src: tempCanvas.toDataURL(),
        x: Math.max(0, options.x - padding),
        y: Math.max(0, options.y - padding),
        width: tempCanvas.width,
        height: tempCanvas.height,
        rotation: 0,
        brightness: 100,
        contrast: 100,
        saturation: 100,
        filter: 'none',
        filterValue: 10,
        locked: false,
        name: "شكل " + layerCounter
    };

    layers.push(layerData);
    createLayerElement(layerData);
    updateLayersList();
    scheduleAutoSave();

    showPopup('✅ Shape saved as layer!', 'success');}





function finishShape() {
    if (!isDrawingShape) {
showPopup('ℹ️ Choose a shape and set its size first.', 'info');

return;

}

if (currentShapeWidth < 10 || currentShapeHeight < 10) {
showPopup('⚠️ Draw the shape at a larger size before saving.', 'warning');

return;

}

const shapesMenu = document.getElementById("shapesMenuE");
    if (shapesMenu) {
        shapesMenu.classList.remove("active");
    }
    const fillColor = document.getElementById("shapeFillColor").value;
    const borderColor = document.getElementById("shapeBorderColor").value;
    const borderWidth = parseInt(document.getElementById("borderWidth").value);
    const opacity = parseInt(document.getElementById("shapeOpacity").value);

    // بيانات الشكل المختار (حدود – حجم – نوع)
    const shapeType = currentShapeType; // اجعلها تتغير حسب الزر (مستطيل - دائرة)
    const width = currentShapeWidth;
    const height = currentShapeHeight;
    const x = currentShapeX;
    const y = currentShapeY;

    saveShapeAsLayer(shapeType, {
        fillColor,
        borderColor,
        borderWidth,
        opacity,
        width,
        height,
        x,
        y
    });

    hideShapeProperties();
    exitShapeDrawingMode();
    resetShapeDefaults();
    
}

        function toggleShapesMenu() {
            
            const shapesMenu = document.getElementById("shapesMenuE");
            const shapeProperties = document.getElementById("shapeProperties");
            if (!shapesMenu || !shapeProperties) return;

            shapesMenu.classList.toggle("active");

            // إذا كانت مفتوحة → أغلقها
            if (shapeProperties.classList.contains("active")) {
                hideShapeProperties();
                shapesMenu.classList.remove("active");
                exitShapeDrawingMode();
                return;
            }

            shapesMenu.classList.add("active");
            hideShapeProperties();
        }
function cancelShape() {
    document.getElementById("shapesMenuE").classList.remove("active");
    removeTempShapePreview();
    hideShapeProperties();
    exitShapeDrawingMode();
}
function clearShape() {

    removeTempShapePreview();
    resetShapeDefaults();

    // إعادة القيم الابتدائية (اختياري)
    document.getElementById("shapeFillColor").value = "#3498db";
    document.getElementById("shapeBorderColor").value = "#2c3e50";
    document.getElementById("borderWidth").value = 2;
    document.getElementById("shapeOpacity").value = 100;

    document.getElementById("borderWidthValue").textContent = "2";
    document.getElementById("shapeOpacityValue").textContent = "100";

    ensureTempShapeElement();
    updateTempShapeElement(currentShapeX, currentShapeY, currentShapeWidth, currentShapeHeight);
}

        document.addEventListener('DOMContentLoaded', () => {
            const canvas = document.getElementById('canvas');
            if (canvas) {
                canvas.addEventListener('mousedown', handleShapeCanvasMouseDown);
                canvas.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    handleShapeCanvasMouseDown(e);
                }, { passive: false });
            }
            const canvasArea = document.querySelector('.canvas-area');
            if (canvasArea) {
                canvasArea.addEventListener('mousedown', handleCanvasPanStart);
                canvasArea.addEventListener('touchstart', handleCanvasPanStart, { passive: false });
            }
            document.addEventListener('mousemove', handleCanvasPanMove);
            document.addEventListener('mouseup', handleCanvasPanEnd);
            document.addEventListener('touchmove', handleCanvasPanMove, { passive: false });
            document.addEventListener('touchend', handleCanvasPanEnd);
            document.addEventListener('touchcancel', handleCanvasPanEnd);
            loadProjectFromLocal();
            updateBorderWidth();
            updateShapeOpacity();
            updateShapeSizeInputs();
            hideShapeProperties();
            cropShapePicker = document.getElementById('cropShapePicker');
            if (cropShapePicker) {
                cropShapePicker.querySelectorAll('.crop-shape-btn').forEach(btn => {
                    btn.addEventListener('click', () => selectCropShape(btn.dataset.shape));
                });
                selectCropShape(currentCropShape);
            }
            freeCutCanvas = document.getElementById('freeCutCanvas');
            freeCutActions = document.getElementById('freeCutActions');
            setCanvasScale(1);
        });
        window.addEventListener('resize', resizeFreeCutCanvas);
        function initSelectionBox() {
    // إذا كانت شاشة الهاتف، لا نفعل التحديد
    if (window.innerWidth <= 768) return;

    selectionBox = document.getElementById('selectionBox');
    if (!selectionBox) return;
    
    const canvas = document.getElementById('canvas');
    if (!canvas) return;
    
    // بدء التحديد عند النقر على الكانفاس الفارغ - Mouse
    canvas.addEventListener('mousedown', (e) => {
        handleCanvasSelectionStart(e);
    });
    
    // بدء التحديد عند النقر على الكانفاس الفارغ - Touch
    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) { // single touch only
            e.preventDefault();
            handleCanvasSelectionStart(e);
        }
    }, { passive: false });
    
    function handleCanvasSelectionStart(e) {
        // التحقق من أننا لا نضغط على layer أو text-layer أو أي عنصر تفاعلي
        const isClickOnLayer = e.target.closest('.layer');
        const isClickOnTextLayer = e.target.closest('.text-layer');
        const isClickOnHandle = e.target.closest('.layer-resize-handle') || e.target.closest('.layer-rotate-handle');
        const isClickOnCrop = e.target.closest('.crop-box') || e.target.closest('.crop-handle');
        const isClickOnPlaceholder = e.target === canvas.querySelector('.canvas-placeholder');
        const isClickOnCanvas = e.target === canvas || isClickOnPlaceholder;
        
        // بدء التحديد فقط عند النقر على الكانفاس الفارغ
        if (isClickOnCanvas && !isClickOnLayer && !isClickOnTextLayer && !isClickOnHandle && !isClickOnCrop && !isCropping && !isDrawingMode && !isShapeMode && !isHandMode) {
            e.preventDefault();
            startSelection(e);
        }
        }
    }

        let currentLanguage = 'ar';
        const translations = {
            ar: {
                title: 'Edit-Now',
                addImage: 'إضافة صورة',
                cut: 'قص',
                freeCut: 'قص حر',
                layerEraser: 'ممحاة الطبقة',
                rotate: 'دوران',
                reflection: 'انعكاس',
                reset: 'إعادة تعيين',
                movementHand: 'يد الحركة',
                newLayer: 'طبقة جديدة',
                addText: 'إضافة نص',
                freeDrawing: 'رسم حر',
                shapes: 'أشكال',
                cutBackground: 'قص الخلفية',
            },
            en: {
                title: 'Edit-Now',
                addImage: 'Add image',
                cut: 'Cut',
                freeCut: 'Free cut',
                layerEraser: 'Layer Eraser',
                rotate: 'Rotate',
                reflection: 'Reflection',
                reset: 'Reset',
                movementHand: 'Movement Hand',
                newLayer: 'New layer',
                addText: 'Add text',
                freeDrawing: 'Free drawing',
                shapes: 'Shapes',
                cutBackground: 'Cut background',
            }
        };

        function toggleLanguage(silent = false) {
            currentLanguage = currentLanguage === 'ar' ? 'en' : 'ar';
            const langIcon = document.getElementById('languageIcon');
            if (langIcon) {
                langIcon.textContent = '🌐';
            }
            
            document.documentElement.setAttribute('lang', currentLanguage);
            
            const t = translations[currentLanguage];
            const titleEl = document.querySelector('.header h1');
            if (titleEl) titleEl.textContent = t.title;
            
            const toolButtons = document.querySelectorAll('.tool-btn span:last-child');
            if (toolButtons.length > 0) {
                const toolTexts = [
                    t.addImage, t.cut, t.freeCut,t.layerEraser, t.rotate, t.reflection, 
                    t.reset, t.movementHand, t.newLayer, t.addText, 
                    t.freeDrawing, t.shapes, t.cutBackground, t.layerEraser
                ];
                toolButtons.forEach((btn, index) => {
                    if (toolTexts[index]) {
                        btn.textContent = toolTexts[index];
                    }
                });
            }
            
            if (!silent) showPopup(currentLanguage === 'ar' ? '✅ تم تغيير اللغة إلى العربية' : '✅ Language changed to English', 'success', 2000);
        }
        toggleLanguage(true);
