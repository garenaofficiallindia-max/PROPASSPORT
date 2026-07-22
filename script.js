// Premium Passport Photo Creator - Professional Edition
// Built with love and attention to detail

const imageInput = document.getElementById('imageInput');
const editorSection = document.getElementById('editorSection');
const uploadSection = document.getElementById('uploadSection');
const photoCanvas = document.getElementById('photoCanvas');
const sheetCanvas = document.getElementById('sheetCanvas');
const downloadBtn = document.getElementById('downloadBtn');
const printSheetBtn = document.getElementById('printSheetBtn');
const resetBtn = document.getElementById('resetBtn');
const downloadJpgBtn = document.getElementById('downloadJpgBtn');
const downloadPdfBtn = document.getElementById('downloadPdfBtn');
const sizeSelect = document.getElementById('sizeSelect');
const brightnessInput = document.getElementById('brightness');
const contrastInput = document.getElementById('contrast');
const saturationInput = document.getElementById('saturation');
const showGuideCheckbox = document.getElementById('showGuide');
const zoomInBtn = document.getElementById('zoomIn');
const zoomOutBtn = document.getElementById('zoomOut');
const zoomLevel = document.getElementById('zoomLevel');
const bgBtns = document.querySelectorAll('.bg-btn');
const undoBtn = document.getElementById('undoBtn');
const resetAdjustmentsBtn = document.getElementById('resetAdjustmentsBtn');

// Size presets with professional specifications
const SIZE_PRESETS = {
  india: { width: 413, height: 531, label: 'India 35×45mm', dpi: 300 },
  us: { width: 600, height: 600, label: 'US 2×2"', dpi: 300 },
  uk: { width: 413, height: 531, label: 'UK 35×45mm', dpi: 300 },
  schengen: { width: 413, height: 531, label: 'Schengen 35×45mm', dpi: 300 },
  china: { width: 390, height: 567, label: 'China 33×48mm', dpi: 300 },
  canada: { width: 600, height: 720, label: 'Canada 2×2.4"', dpi: 300 },
  australia: { width: 413, height: 531, label: 'Australia 35×45mm', dpi: 300 },
  japan: { width: 413, height: 531, label: 'Japan 35×45mm', dpi: 300 }
};

// App State
let currentSize = SIZE_PRESETS.india;
let uploadedImage = null;
let isDragging = false;
let startX, startY, offsetX = 0, offsetY = 0;
let scale = 1;
let backgroundColor = '#FFFFFF';
let brightness = 0, contrast = 0, saturation = 0;
let showGuide = true;

// History for undo
let history = [];
const MAX_HISTORY = 20;

// Keyboard shortcuts
const SHORTCUTS = {
  'ctrl+z': undo,
  'ctrl+s': downloadPhoto,
  'ctrl+p': downloadSheet,
  'ctrl+r': resetAll,
  'ctrl+0': resetZoom,
  'ctrl+g': toggleGuide,
  'ArrowUp': () => adjustBrightness(5),
  'ArrowDown': () => adjustBrightness(-5),
  'ArrowLeft': () => adjustContrast(-5),
  'ArrowRight': () => adjustContrast(5),
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  showToast('👋 Welcome! Drag & drop your photo to start');
});

function setupEventListeners() {
  // File upload
  imageInput.addEventListener('change', handleImageUpload);
  
  // Drag & Drop with visual feedback
  const uploadBox = document.querySelector('.upload-box');
  
  ['dragenter', 'dragover'].forEach(eventName => {
    uploadSection.addEventListener(eventName, (e) => {
      e.preventDefault();
      uploadBox.style.borderColor = '#6C5CE7';
      uploadBox.style.background = 'linear-gradient(135deg, rgba(108, 92, 231, 0.1), rgba(0, 210, 255, 0.1))';
    });
  });
  
  ['dragleave', 'drop'].forEach(eventName => {
    uploadSection.addEventListener(eventName, (e) => {
      e.preventDefault();
      uploadBox.style.borderColor = 'rgba(108, 92, 231, 0.3)';
      uploadBox.style.background = 'linear-gradient(135deg, rgba(108, 92, 231, 0.03), rgba(0, 210, 255, 0.03))';
    });
  });
  
  uploadSection.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      processFile(file);
      showToast('✅ Photo uploaded successfully!');
    }
  });

  // Canvas interactions
  photoCanvas.addEventListener('mousedown', startDrag);
  photoCanvas.addEventListener('mousemove', drag);
  photoCanvas.addEventListener('mouseup', stopDrag);
  photoCanvas.addEventListener('mouseleave', stopDrag);
  photoCanvas.addEventListener('touchstart', startDrag, { passive: false });
  photoCanvas.addEventListener('touchmove', drag, { passive: false });
  photoCanvas.addEventListener('touchend', stopDrag);

  // Mouse wheel zoom
  photoCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!uploadedImage) return;
    const zoomDelta = e.deltaY * -0.001;
    scale += zoomDelta;
    scale = Math.min(Math.max(0.3, scale), 3);
    updateZoomDisplay();
    saveHistory();
    drawPhoto();
  }, { passive: false });

  // Tool handlers
  sizeSelect.addEventListener('change', () => {
    currentSize = SIZE_PRESETS[sizeSelect.value];
    if (uploadedImage) {
      fitImageToCanvas();
      showToast(`📐 Size changed to ${currentSize.label}`);
    }
  });

  brightnessInput.addEventListener('input', updateBrightness);
  contrastInput.addEventListener('input', updateContrast);
  saturationInput.addEventListener('input', updateSaturation);
  showGuideCheckbox.addEventListener('change', toggleGuideUI);

  // Zoom controls
  zoomInBtn.addEventListener('click', () => {
    scale = Math.min(scale * 1.2, 3);
    updateZoomDisplay();
    saveHistory();
    drawPhoto();
  });

  zoomOutBtn.addEventListener('click', () => {
    scale = Math.max(scale / 1.2, 0.3);
    updateZoomDisplay();
    saveHistory();
    drawPhoto();
  });

  // Background color buttons
  bgBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      bgBtns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      backgroundColor = this.dataset.bg;
      saveHistory();
      drawPhoto();
      showToast('🎨 Background color updated');
    });
  });

  // Download buttons
  downloadBtn.addEventListener('click', downloadPhoto);
  if (downloadJpgBtn) downloadJpgBtn.addEventListener('click', downloadJpg);
  if (downloadPdfBtn) downloadPdfBtn.addEventListener('click', downloadPdf);
  printSheetBtn.addEventListener('click', downloadSheet);
  resetBtn.addEventListener('click', resetAll);
  if (undoBtn) undoBtn.addEventListener('click', undo);
  if (resetAdjustmentsBtn) resetAdjustmentsBtn.addEventListener('click', resetAdjustments);

  // Keyboard shortcuts
  document.addEventListener('keydown', handleKeyboardShortcuts);
}

// Image Processing
function handleImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  processFile(file);
}

function processFile(file) {
  // Validate file size (max 20MB)
  if (file.size > 20 * 1024 * 1024) {
    showToast('⚠️ File too large. Max 20MB allowed', true);
    return;
  }

  const reader = new FileReader();
  reader.onload = function(event) {
    const img = new Image();
    img.onload = function() {
      uploadedImage = img;
      fitImageToCanvas();
      editorSection.style.display = 'block';
      uploadSection.style.display = 'none';
      history = [];
      saveHistory();
      showToast('🎉 Photo ready! Adjust and download');
    };
    img.onerror = function() {
      showToast('❌ Failed to load image', true);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

// Canvas Drawing
function getEventPos(e) {
  const rect = photoCanvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const scaleX = currentSize.width / rect.width;
  const scaleY = currentSize.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function startDrag(e) {
  if (!uploadedImage) return;
  isDragging = true;
  const pos = getEventPos(e);
  startX = pos.x - offsetX;
  startY = pos.y - offsetY;
  photoCanvas.style.cursor = 'grabbing';
}

function drag(e) {
  if (!isDragging || !uploadedImage) return;
  e.preventDefault();
  const pos = getEventPos(e);
  offsetX = pos.x - startX;
  offsetY = pos.y - startY;
  drawPhoto();
}

function stopDrag() {
  if (isDragging) {
    saveHistory();
  }
  isDragging = false;
  photoCanvas.style.cursor = 'grab';
}

function fitImageToCanvas() {
  if (!uploadedImage) return;
  
  const scaleX = currentSize.width / uploadedImage.width;
  const scaleY = currentSize.height / uploadedImage.height;
  scale = Math.max(scaleX, scaleY);
  
  offsetX = (currentSize.width - uploadedImage.width * scale) / 2;
  offsetY = (currentSize.height - uploadedImage.height * scale) / 2;
  
  updateZoomDisplay();
  drawPhoto();
}

function updateZoomDisplay() {
  const percentage = Math.round(scale * 100 / (currentSize.width / uploadedImage.width * 100) * 100);
  zoomLevel.textContent = percentage + '%';
}

function drawPhoto() {
  if (!uploadedImage) return;
  
  photoCanvas.width = currentSize.width;
  photoCanvas.height = currentSize.height;
  
  const ctx = photoCanvas.getContext('2d');
  
  // Background
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, currentSize.width, currentSize.height);
  
  // Draw image with professional adjustments
  ctx.filter = `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%)`;
  ctx.drawImage(
    uploadedImage,
    offsetX,
    offsetY,
    uploadedImage.width * scale,
    uploadedImage.height * scale
  );
  ctx.filter = 'none';
  
  // Face guide overlay
  if (showGuide) {
    drawProfessionalGuide(ctx);
  }
  
  // Professional crop marks
  drawCropMarks(ctx);
  
  // Generate print sheet preview
  generateSheetPreview();
}

function drawProfessionalGuide(ctx) {
  const cx = currentSize.width / 2;
  const cy = currentSize.height * 0.42;
  const headWidth = currentSize.width * 0.28;
  const headHeight = currentSize.height * 0.28;
  
  // Elegant oval guide
  ctx.save();
  ctx.strokeStyle = 'rgba(108, 92, 231, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 3]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, headWidth, headHeight, 0, 0, Math.PI * 2);
  ctx.stroke();
  
  // Subtle crosshair
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(108, 92, 231, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 25, cy);
  ctx.lineTo(cx + 25, cy);
  ctx.moveTo(cx, cy - 25);
  ctx.lineTo(cx, cy + 25);
  ctx.stroke();
  
  // Professional label
  ctx.fillStyle = 'rgba(108, 92, 231, 0.6)';
  ctx.font = '11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Center face in oval', cx, cy - headHeight - 12);
  
  // Shoulder line indicator
  ctx.strokeStyle = 'rgba(108, 92, 231, 0.3)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy + headHeight + 20);
  ctx.lineTo(cx + 60, cy + headHeight + 20);
  ctx.stroke();
  ctx.setLineDash([]);
  
  ctx.restore();
}

function drawCropMarks(ctx) {
  const margin = 6;
  const markLength = 25;
  
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  
  // Elegant corner marks
  const corners = [
    { x: margin, y: margin, dx: 1, dy: 1 },
    { x: currentSize.width - margin, y: margin, dx: -1, dy: 1 },
    { x: margin, y: currentSize.height - margin, dx: 1, dy: -1 },
    { x: currentSize.width - margin, y: currentSize.height - margin, dx: -1, dy: -1 }
  ];
  
  corners.forEach(({ x, y, dx, dy }) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * markLength);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * markLength, y);
    ctx.stroke();
  });
  
  ctx.restore();
}

function generateSheetPreview() {
  const sheetWidth = 1800;
  const sheetHeight = 1200;
  
  sheetCanvas.width = sheetWidth;
  sheetCanvas.height = sheetHeight;
  
  const ctx = sheetCanvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheetWidth, sheetHeight);
  
  const cols = 4;
  const rows = 2;
  const spacing = 24;
  const totalWidth = cols * currentSize.width + (cols - 1) * spacing;
  const totalHeight = rows * currentSize.height + (rows - 1) * spacing;
  const marginX = (sheetWidth - totalWidth) / 2;
  const marginY = (sheetHeight - totalHeight) / 2;
  
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = marginX + col * (currentSize.width + spacing);
      const y = marginY + row * (currentSize.height + spacing);
      
      ctx.drawImage(photoCanvas, x, y, currentSize.width, currentSize.height);
      
      // Subtle border around each photo
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, currentSize.width, currentSize.height);
    }
  }
  
  // Professional cutting guides
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 4]);
  const borderPadding = 10;
  ctx.strokeRect(
    marginX - borderPadding, 
    marginY - borderPadding, 
    totalWidth + borderPadding * 2, 
    totalHeight + borderPadding * 2
  );
  ctx.setLineDash([]);
  
  // Watermark/label
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.font = '14px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Passport Photos - ${currentSize.label}`, sheetWidth / 2, sheetHeight - 20);
}

// History Management
function saveHistory() {
  if (!uploadedImage) return;
  
  history.push({
    offsetX, offsetY, scale, brightness, contrast, saturation, backgroundColor
  });
  
  if (history.length > MAX_HISTORY) {
    history.shift();
  }
}

function undo() {
  if (history.length > 1) {
    history.pop(); // Remove current
    const prev = history[history.length - 1];
    offsetX = prev.offsetX;
    offsetY = prev.offsetY;
    scale = prev.scale;
    brightness = prev.brightness;
    contrast = prev.contrast;
    saturation = prev.saturation;
    backgroundColor = prev.backgroundColor;
    
    brightnessInput.value = brightness;
    contrastInput.value = contrast;
    saturationInput.value = saturation;
    updateZoomDisplay();
    drawPhoto();
    showToast('↩️ Undo applied');
  }
}

// Adjustment Functions
function updateBrightness() {
  brightness = parseInt(brightnessInput.value);
  saveHistory();
  drawPhoto();
}

function updateContrast() {
  contrast = parseInt(contrastInput.value);
  saveHistory();
  drawPhoto();
}

function updateSaturation() {
  saturation = parseInt(saturationInput.value);
  saveHistory();
  drawPhoto();
}

function adjustBrightness(delta) {
  brightness = Math.min(Math.max(brightness + delta, -50), 50);
  brightnessInput.value = brightness;
  saveHistory();
  drawPhoto();
}

function adjustContrast(delta) {
  contrast = Math.min(Math.max(contrast + delta, -50), 50);
  contrastInput.value = contrast;
  saveHistory();
  drawPhoto();
}

function toggleGuide() {
  showGuide = !showGuide;
  showGuideCheckbox.checked = showGuide;
  drawPhoto();
}

function toggleGuideUI() {
  showGuide = showGuideCheckbox.checked;
  drawPhoto();
}

function resetZoom() {
  fitImageToCanvas();
  showToast('🔍 Zoom reset');
}

function resetAdjustments() {
  brightness = 0;
  contrast = 0;
  saturation = 0;
  brightnessInput.value = 0;
  contrastInput.value = 0;
  saturationInput.value = 0;
  drawPhoto();
  showToast('🎨 Adjustments reset');
}

// Download Functions
function downloadPhoto() {
  if (!uploadedImage) return;
  
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = currentSize.width;
  tempCanvas.height = currentSize.height;
  const tempCtx = tempCanvas.getContext('2d');
  tempCtx.drawImage(photoCanvas, 0, 0);
  
  const link = document.createElement('a');
  link.download = `passport-photo-${currentSize.label.replace(/[×\s]/g, '-')}.png`;
  link.href = tempCanvas.toDataURL('image/png');
  link.click();
  
  showToast('📥 Photo downloaded!');
}

function downloadJpg() {
  if (!uploadedImage) return;
  
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = currentSize.width;
  tempCanvas.height = currentSize.height;
  const tempCtx = tempCanvas.getContext('2d');
  tempCtx.drawImage(photoCanvas, 0, 0);
  
  const link = document.createElement('a');
  link.download = `passport-photo-${currentSize.label.replace(/[×\s]/g, '-')}.jpg`;
  link.href = tempCanvas.toDataURL('image/jpeg', 0.95);
  link.click();
  
  showToast('📥 JPG photo downloaded!');
}

function downloadPdf() {
  showToast('📄 PDF export coming soon!', true);
}

function downloadSheet() {
  if (!uploadedImage) return;
  
  const link = document.createElement('a');
  link.download = `passport-print-sheet-${currentSize.label.replace(/[×\s]/g, '-')}.png`;
  link.href = sheetCanvas.toDataURL('image/png');
  link.click();
  
  showToast('🖨️ Print sheet downloaded!');
}

// Reset
function resetAll() {
  uploadedImage = null;
  scale = 1;
  offsetX = 0;
  offsetY = 0;
  brightness = 0;
  contrast = 0;
  saturation = 0;
  brightnessInput.value = 0;
  contrastInput.value = 0;
  saturationInput.value = 0;
  backgroundColor = '#FFFFFF';
  bgBtns.forEach(b => b.classList.remove('active'));
  bgBtns[0].classList.add('active');
  history = [];
  
  editorSection.style.display = 'none';
  uploadSection.style.display = 'block';
  imageInput.value = '';
  
  showToast('🔄 Reset complete');
}

// Keyboard Shortcuts
function handleKeyboardShortcuts(e) {
  const key = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;
  
  if (ctrl && key === 'z') { e.preventDefault(); undo(); }
  if (ctrl && key === 's') { e.preventDefault(); downloadPhoto(); }
  if (ctrl && key === 'p') { e.preventDefault(); downloadSheet(); }
  if (ctrl && key === 'r') { e.preventDefault(); resetAll(); }
  if (ctrl && key === '0') { e.preventDefault(); resetZoom(); }
  if (ctrl && key === 'g') { e.preventDefault(); toggleGuide(); }
  
  if (!ctrl && uploadedImage) {
    if (key === 'arrowup') { e.preventDefault(); adjustBrightness(5); }
    if (key === 'arrowdown') { e.preventDefault(); adjustBrightness(-5); }
    if (key === 'arrowleft') { e.preventDefault(); adjustContrast(-5); }
    if (key === 'arrowright') { e.preventDefault(); adjustContrast(5); }
  }
}

// Toast Notifications
function showToast(message, isError = false) {
  const existingToast = document.querySelector('.toast');
  if (existingToast) existingToast.remove();
  
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.borderLeft = `4px solid ${isError ? '#FF6B6B' : '#00B894'}`;
  toast.textContent = message;
  
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}