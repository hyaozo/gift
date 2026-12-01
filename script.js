const STORAGE_KEY = 'gifticon_mobile_ocr_box';

// ========================================
// 화면 요소
// ========================================

const fileInput = document.getElementById('fileInput');
const addBtn = document.getElementById('addBtn');
const content = document.getElementById('content');
const countChip = document.getElementById('countChip');

const modal = document.getElementById('modal');
const modalImage = document.getElementById('modalImage');
const modalDday = document.getElementById('modalDday');
const modalSubtext = document.getElementById('modalSubtext');

const brandInput = document.getElementById('brandInput');
const memoInput = document.getElementById('memoInput');
const expireInput = document.getElementById('expireInput');
const ocrText = document.getElementById('ocrText');

const closeBtn = document.getElementById('closeBtn');
const saveBtn = document.getElementById('saveBtn');
const deleteBtn = document.getElementById('deleteBtn');
const usedBtn = document.getElementById('usedBtn');

const filterAll = document.getElementById('filterAll');
const filterSoon = document.getElementById('filterSoon');
const filterExpired = document.getElementById('filterExpired');
const filterUsed = document.getElementById('filterUsed');

// ========================================
// 상태
// ========================================

let storageReadFailed = false;
let items = loadItems();

let selectedId = null;
let pressTimer = null;
let isLongPress = false;
let currentFilter = 'all';
let uploadInProgress = false;

const ocrQueue = [];
let ocrProcessing = false;

const BRAND_RULES = [
  {
    brand: '메가MGC커피',
    patterns: [
      '메가mgc커피',
      '메가mgc',
      'megamgccoffee',
      'megamgc',
      '메가커피',
      '메가'
    ]
  },
  {
    brand: '스타벅스',
    patterns: ['스타벅스', 'starbucks']
  },
  {
    brand: '이디야',
    patterns: ['이디야', 'ediya']
  },
  {
    brand: '투썸플레이스',
    patterns: ['투썸플레이스', '투썸', 'twosome']
  },
  {
    brand: '빽다방',
    patterns: ['빽다방']
  },
  {
    brand: '컴포즈커피',
    patterns: ['컴포즈커피', '컴포즈']
  },
  {
    brand: '할리스',
    patterns: ['할리스', 'hollys']
  },
  {
    brand: '엔제리너스',
    patterns: ['엔제리너스']
  },
  {
    brand: '폴바셋',
    patterns: ['폴바셋', 'paulbassett']
  },
  {
    brand: '배스킨라빈스',
    patterns: ['배스킨라빈스', '베스킨라빈스']
  },
  {
    brand: '던킨',
    patterns: ['던킨', 'dunkin']
  },
  {
    brand: '파리바게뜨',
    patterns: ['파리바게뜨', '파리바게트']
  },
  {
    brand: '뚜레쥬르',
    patterns: ['뚜레쥬르']
  },
  {
    brand: '맘스터치',
    patterns: ['맘스터치']
  },
  {
    brand: '버거킹',
    patterns: ['버거킹', 'burgerking']
  },
  {
    brand: '맥도날드',
    patterns: ['맥도날드', 'mcdonald']
  },
  {
    brand: '롯데리아',
    patterns: ['롯데리아', 'lotteria']
  },
  {
    brand: '서브웨이',
    patterns: ['서브웨이', 'subway']
  },
  {
    brand: '교촌치킨',
    patterns: ['교촌치킨', '교촌']
  },
  {
    brand: '굽네치킨',
    patterns: ['굽네치킨', '굽네']
  },
  {
    brand: 'BHC',
    patterns: ['bhc']
  }
];

const BRAND_SUGGESTIONS = BRAND_RULES.map(rule => rule.brand);

// ========================================
// 저장소
// ========================================

function createId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function loadItems() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (
      !Array.isArray(parsed) ||
      parsed.some(item => !item || typeof item !== 'object')
    ) {
      throw new Error('저장 데이터 형식이 올바르지 않습니다.');
    }

    const usedIds = new Set();

    return parsed.map(item => {
      let id = item.id;

      if (id === undefined || id === null || usedIds.has(id)) {
        id = createId();
      }

      usedIds.add(id);

      return {
        ...item,
        id,
        image: typeof item.image === 'string' ? item.image : '',
        brand: typeof item.brand === 'string' ? item.brand : '',
        memo: typeof item.memo === 'string' ? item.memo : '',
        expireDate:
          typeof item.expireDate === 'string'
            ? item.expireDate
            : '',
        ocrRawText:
          typeof item.ocrRawText === 'string'
            ? item.ocrRawText
            : '',
        used: item.used === true
      };
    });
  } catch (error) {
    console.error('저장 데이터 읽기 실패:', error);

    // 읽지 못한 기존 데이터를 빈 배열로 덮어쓰지 않도록 보호
    storageReadFailed = true;

    return [];
  }
}

function saveItems() {
  if (storageReadFailed) {
    throw new Error(
      '기존 저장 데이터를 읽지 못해 저장을 중단했습니다. ' +
      '같은 브라우저에서 페이지를 다시 열어 주세요. ' +
      '기존 데이터가 필요하다면 사이트 데이터를 삭제하지 마세요.'
    );
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('기프티콘 저장 실패:', error);

    if (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    ) {
      throw new Error(
        '브라우저 저장 공간이 부족합니다. ' +
        '필요 없는 기프티콘을 일부 삭제한 뒤 다시 시도해 주세요.'
      );
    }

    throw new Error(
      '브라우저에 저장하지 못했습니다. ' +
      '사이트의 저장소 사용이 차단되어 있는지 확인해 주세요.'
    );
  }
}

function migrateItems() {
  let changed = false;

  items.forEach(item => {
    if (!item.brand) {
      const detectedBrand = extractBrand(
        `${item.memo}\n${item.ocrRawText}`
      );

      if (detectedBrand) {
        item.brand = detectedBrand;

        if (item.memo.trim() === detectedBrand) {
          item.memo = '';
        }

        changed = true;
      }
    }
  });

  if (changed) {
    try {
      saveItems();
    } catch (error) {
      console.error('기존 데이터 보완 저장 실패:', error);
    }
  }
}

// ========================================
// 브랜드 인식
// ========================================

function normalizeKoreanForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^가-힣a-z0-9]/g, '');
}

function extractBrand(text) {
  const normalizedText = normalizeKoreanForMatch(text);

  if (!normalizedText) return '';

  for (const rule of BRAND_RULES) {
    const matched = rule.patterns.some(pattern =>
      normalizedText.includes(normalizeKoreanForMatch(pattern))
    );

    if (matched) return rule.brand;
  }

  return '';
}

function normalizeBrand(value) {
  const current = String(value || '').trim();

  if (!current) return '';

  const detected = extractBrand(current);

  if (detected) return detected;

  const exact = BRAND_SUGGESTIONS.find(
    brand => brand.toLowerCase() === current.toLowerCase()
  );

  return exact || current;
}

// ========================================
// 날짜 처리
// ========================================

function normalizeDateString(y, m, d) {
  const yearText = String(y);
  const year = Number(
    yearText.length === 2 ? `20${yearText}` : yearText
  );
  const month = Number(m);
  const day = Number(d);

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return '';
  }

  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0')
  ].join('-');
}

function findDateInText(text) {
  const patterns = [
    /(?:^|[^\d])(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?!\d)/g,
    /(?:^|[^\d])(\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?!\d)/g,
    /(?:^|[^\d])(\d{4})\s+(\d{1,2})\s+(\d{1,2})(?!\d)/g
  ];

  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const date = normalizeDateString(
        match[1],
        match[2],
        match[3]
      );

      if (date) return date;
    }
  }

  return '';
}

function extractDate(text) {
  if (!text) return '';

  const lines = String(text)
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  // 만료일 관련 문구가 있는 줄부터 우선 확인
  for (let i = 0; i < lines.length; i += 1) {
    if (/유효|만료|사용\s*기한|사용\s*기간/.test(lines[i])) {
      const nearbyText = [
        lines[i],
        lines[i + 1] || ''
      ].join(' ');

      const date = findDateInText(nearbyText);

      if (date) return date;
    }
  }

  return findDateInText(String(text).replace(/\s+/g, ' '));
}

function getDayDifference(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
    String(dateString || '')
  );

  if (!match) return null;

  if (!normalizeDateString(match[1], match[2], match[3])) {
    return null;
  }

  const today = new Date();

  const todayUTC = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const endUTC = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );

  return Math.round(
    (endUTC - todayUTC) / (1000 * 60 * 60 * 24)
  );
}

function getDday(dateString, used = false) {
  if (used) {
    return {
      text: '사용완료',
      className: 'used'
    };
  }

  const diff = getDayDifference(dateString);

  if (diff === null) {
    return {
      text: '날짜 미설정',
      className: ''
    };
  }

  if (diff < 0) {
    return {
      text: `만료 ${Math.abs(diff)}일 지남`,
      className: 'expired'
    };
  }

  if (diff === 0) {
    return {
      text: 'D-Day',
      className: 'soon'
    };
  }

  return {
    text: `D-${diff}`,
    className: diff <= 7 ? 'soon' : ''
  };
}

function formatDate(dateString, used = false) {
  if (used) {
    return '이미 사용한 기프티콘입니다';
  }

  if (dateString) {
    return `만료일 ${dateString}`;
  }

  return '사진은 등록되었습니다. 아래 만료일 항목에서 날짜를 직접 선택해 주세요.';
}

// ========================================
// 화면 렌더링
// ========================================

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function updateFilterButtons() {
  filterAll.classList.toggle('active', currentFilter === 'all');
  filterSoon.classList.toggle('active', currentFilter === 'soon');
  filterExpired.classList.toggle(
    'active',
    currentFilter === 'expired'
  );
  filterUsed.classList.toggle('active', currentFilter === 'used');
}

function renderEmpty(title, message, emoji = '🗂️') {
  content.classList.add('is-empty');

  content.innerHTML = `
    <div class="empty">
      <div class="emoji">${emoji}</div>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function render() {
  if (storageReadFailed) {
    countChip.textContent = '-';

    renderEmpty(
      '저장 데이터를 읽지 못했어요',
      '페이지를 다시 열어 주세요. 기존 데이터가 필요하면 사이트 데이터를 삭제하지 마세요.',
      '⚠️'
    );

    return;
  }

  const filtered = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const dday = getDday(item.expireDate, item.used);

      if (currentFilter === 'soon') {
        return !item.used && dday.className === 'soon';
      }

      if (currentFilter === 'expired') {
        return !item.used && dday.className === 'expired';
      }

      if (currentFilter === 'used') {
        return item.used;
      }

      return !item.used;
    });

  countChip.textContent = `${filtered.length}개`;

  if (items.length === 0) {
    renderEmpty(
      '기프티콘을 추가해보세요',
      '아래 + 버튼으로 사진을 올리면 보관하고 만료일을 관리할 수 있어요.',
      '🎁'
    );

    return;
  }

  if (filtered.length === 0) {
    const messages = {
      all: '아직 사용하지 않은 기프티콘이 없습니다.',
      soon: '만료일까지 7일 이내인 기프티콘이 없습니다.',
      expired: '만료된 기프티콘이 없습니다.',
      used: '사용완료한 기프티콘이 없습니다.'
    };

    renderEmpty(
      '표시할 기프티콘이 없어요',
      messages[currentFilter]
    );

    return;
  }

  content.classList.remove('is-empty');

  const sorted = filtered.sort((a, b) => {
    const aDiff = getDayDifference(a.item.expireDate);
    const bDiff = getDayDifference(b.item.expireDate);

    if (aDiff === null && bDiff === null) return 0;
    if (aDiff === null) return 1;
    if (bDiff === null) return -1;

    return aDiff - bDiff;
  });

  content.innerHTML = `
    <div class="grid">
      ${sorted.map(({ item, index }) => {
        const dday = getDday(item.expireDate, item.used);

        // 저장소에 외부 주소가 들어 있어도 자동 요청하지 않음
        const imageSource = /^data:image\//i.test(item.image)
          ? item.image
          : '';

        return `
          <div
            class="card ${item.used ? 'is-used' : ''}"
            onclick="handleCardClick(${index})"
            onmousedown="startPress(${index})"
            onmouseup="cancelPress()"
            onmouseleave="cancelPress()"
            ontouchstart="startPress(${index})"
            ontouchmove="cancelPress()"
            ontouchend="cancelPress()"
            ontouchcancel="cancelPress()"
          >
            <div class="thumb-wrap">
              <img
                class="thumb"
                src="${escapeHtml(imageSource)}"
                alt="기프티콘 이미지"
                draggable="false"
              />
              <div class="card-badge ${dday.className}">
                ${escapeHtml(dday.text)}
              </div>
            </div>

            <div class="card-body">
              <div class="card-brand">
                ${escapeHtml(item.brand || '브랜드 미인식')}
              </div>
              <div class="card-memo">
                ${escapeHtml(item.memo || '메모 없음')}
              </div>
              <div class="card-date">
                ${escapeHtml(item.expireDate || '날짜 없음')}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ========================================
// 상세 화면
// ========================================

function getSelectedIndex() {
  if (selectedId === null) return -1;

  return items.findIndex(item => item.id === selectedId);
}

function updateModalStatus(item) {
  const dday = getDday(item.expireDate, item.used);

  modalDday.textContent = dday.text;
  modalDday.className = `big-dday ${dday.className}`;

  modalSubtext.textContent = formatDate(
    item.expireDate,
    item.used
  );

  usedBtn.textContent = item.used ? '사용취소' : '사용완료';
}

function openDetail(index) {
  const item = items[index];

  if (!item) return;

  selectedId = item.id;

  modalImage.src = /^data:image\//i.test(item.image)
    ? item.image
    : '';

  brandInput.value = item.brand || '';
  memoInput.value = item.memo || '';
  expireInput.value = item.expireDate || '';
  ocrText.value = item.ocrRawText || '';

  updateModalStatus(item);

  modal.classList.add('show');
}

function closeModal() {
  modal.classList.remove('show');
  selectedId = null;
}

// ========================================
// 길게 누르기 / 삭제
// ========================================

function startPress(index) {
  cancelPress();
  isLongPress = false;

  const item = items[index];

  if (!item) return;

  const targetId = item.id;

  pressTimer = setTimeout(() => {
    pressTimer = null;
    isLongPress = true;

    deleteItemById(targetId);
  }, 800);
}

function cancelPress() {
  clearTimeout(pressTimer);
  pressTimer = null;
}

function handleCardClick(index) {
  cancelPress();

  if (isLongPress) {
    isLongPress = false;
    return;
  }

  openDetail(index);
}

function deleteItemById(id) {
  if (!items.some(item => item.id === id)) return;

  if (!confirm('이 기프티콘을 삭제할까요?')) return;

  const index = items.findIndex(item => item.id === id);

  if (index === -1) return;

  const [removed] = items.splice(index, 1);

  try {
    saveItems();
  } catch (error) {
    items.splice(index, 0, removed);
    alert(error.message);
    return;
  }

  if (selectedId === id) {
    closeModal();
  }

  render();
}

// ========================================
// 이미지 읽기 / 압축
// ========================================

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error('사진 파일을 읽지 못했습니다.'));
    };

    reader.onabort = () => {
      reject(new Error('사진 파일 읽기가 취소되었습니다.'));
    };

    reader.onload = () => {
      const image = new Image();

      image.onerror = () => {
        reject(
          new Error(
            '이 사진 형식을 읽을 수 없습니다. ' +
            'JPG 또는 PNG 파일로 다시 시도해 주세요.'
          )
        );
      };

      image.onload = () => {
        try {
          const width = image.naturalWidth;
          const height = image.naturalHeight;

          if (!width || !height) {
            throw new Error('사진 크기를 확인하지 못했습니다.');
          }

          const maxSize = 1800;
          const scale = Math.min(
            1,
            maxSize / Math.max(width, height)
          );

          const canvas = document.createElement('canvas');

          canvas.width = Math.max(
            1,
            Math.round(width * scale)
          );

          canvas.height = Math.max(
            1,
            Math.round(height * scale)
          );

          const context = canvas.getContext('2d');

          if (!context) {
            throw new Error(
              '브라우저의 이미지 처리 기능을 사용할 수 없습니다.'
            );
          }

          context.fillStyle = '#ffffff';
          context.fillRect(
            0,
            0,
            canvas.width,
            canvas.height
          );

          context.drawImage(
            image,
            0,
            0,
            canvas.width,
            canvas.height
          );

          const dataUrl = canvas.toDataURL(
            'image/jpeg',
            0.9
          );

          if (!dataUrl.startsWith('data:image/')) {
            throw new Error('사진 변환에 실패했습니다.');
          }

          resolve(dataUrl);
        } catch (error) {
          reject(error);
        }
      };

      image.src = String(reader.result);
    };

    reader.readAsDataURL(file);
  });
}

// ========================================
// 사진 등록
// ========================================

async function addFiles(files) {
  if (storageReadFailed) {
    throw new Error(
      '기존 저장 데이터를 읽지 못해 등록할 수 없습니다. ' +
      '페이지를 다시 열어 주세요.'
    );
  }

  let successCount = 0;
  let firstAddedId = null;

  const failures = [];

  for (const file of files) {
    try {
      if (file.type && !file.type.startsWith('image/')) {
        throw new Error('이미지 파일만 등록할 수 있습니다.');
      }

      const imageData = await readFileAsDataURL(file);

      // 날짜 인식 여부와 관계없이 먼저 등록
      const newItem = {
        id: createId(),
        image: imageData,
        brand: '',
        memo: '',
        expireDate: '',
        ocrRawText:
          '자동 인식 대기 중입니다. ' +
          '기다리지 않고 브랜드명과 만료일을 직접 입력해도 됩니다.',
        used: false
      };

      items.unshift(newItem);

      try {
        saveItems();
      } catch (error) {
        const failedIndex = items.findIndex(
          item => item.id === newItem.id
        );

        if (failedIndex !== -1) {
          items.splice(failedIndex, 1);
        }

        throw error;
      }

      successCount += 1;

      if (firstAddedId === null) {
        firstAddedId = newItem.id;
      }

      // OCR은 사진 저장 이후 별도로 처리
      ocrQueue.push({
        id: newItem.id,
        imageData
      });

      render();
    } catch (error) {
      console.error('사진 등록 실패:', file.name, error);

      failures.push(
        `${file.name || '사진'}: ${
          error.message || '등록하지 못했습니다.'
        }`
      );
    }
  }

  // 등록한 첫 번째 사진의 상세 화면 자동 열기
  if (firstAddedId !== null) {
    const index = items.findIndex(
      item => item.id === firstAddedId
    );

    if (index !== -1) {
      openDetail(index);
    }
  }

  // 날짜를 인식하지 못해도 이미 등록된 사진은 유지
  void processOCRQueue();

  return {
    successCount,
    failures
  };
}

// ========================================
// OCR
// ========================================

async function runOCR(imageDataUrl) {
  try {
    if (typeof Tesseract === 'undefined') {
      throw new Error(
        'OCR 라이브러리를 불러오지 못했습니다.'
      );
    }

    const result = await Tesseract.recognize(
      imageDataUrl,
      'kor+eng'
    );

    const text = result.data.text || '';

    return {
      text,
      foundDate: extractDate(text),
      foundBrand: extractBrand(text)
    };
  } catch (error) {
    console.error('OCR 인식 실패:', error);

    return {
      text:
        '자동 인식에 실패했습니다. ' +
        '브랜드명과 만료일을 직접 입력해 주세요.',
      foundDate: '',
      foundBrand: ''
    };
  }
}

async function processOCRQueue() {
  if (ocrProcessing) return;

  ocrProcessing = true;
  let saveWarningShown = false;

  try {
    while (ocrQueue.length > 0) {
      const entry = ocrQueue.shift();

      // 인식 전에 삭제한 사진은 건너뜀
      if (!items.some(item => item.id === entry.id)) {
        continue;
      }

      try {
        const result = await runOCR(entry.imageData);

        const index = items.findIndex(
          item => item.id === entry.id
        );

        // OCR 실행 중 삭제된 항목도 건너뜀
        if (index === -1) continue;

        const target = items[index];
        const previous = { ...target };

        target.ocrRawText = result.text;

        // 이미 저장한 사용자 입력은 덮어쓰지 않음
        if (!target.brand && result.foundBrand) {
          target.brand = result.foundBrand;
        }

        if (!target.expireDate && result.foundDate) {
          target.expireDate = result.foundDate;
        }

        try {
          saveItems();
        } catch (error) {
          items[index] = previous;

          if (!saveWarningShown) {
            alert(
              '사진은 등록되었지만 자동 인식 결과를 ' +
              '저장하지 못했습니다.\n\n' +
              error.message
            );

            saveWarningShown = true;
          }

          continue;
        }

        render();

        // 열린 상세 화면에도 인식 결과 반영
        // 입력 중인 내용은 덮어쓰지 않음
        if (selectedId === target.id) {
          ocrText.value = target.ocrRawText;

          if (
            !brandInput.value.trim() &&
            document.activeElement !== brandInput
          ) {
            brandInput.value = target.brand;
          }

          if (
            !expireInput.value &&
            document.activeElement !== expireInput
          ) {
            expireInput.value = target.expireDate;
          }

          updateModalStatus(target);
        }
      } catch (error) {
        console.error('자동 인식 처리 오류:', error);
      }
    }
  } finally {
    ocrProcessing = false;
  }
}

// ========================================
// 업로드 이벤트
// ========================================

addBtn.addEventListener('click', () => {
  if (uploadInProgress) return;

  if (storageReadFailed) {
    alert(
      '기존 저장 데이터를 읽지 못했습니다. ' +
      '페이지를 다시 열어 주세요.'
    );

    return;
  }

  fileInput.click();
});

fileInput.addEventListener('change', async (event) => {
  const files = Array.from(event.target.files || []);

  if (!files.length || uploadInProgress) return;

  uploadInProgress = true;

  const originalText = addBtn.textContent;

  addBtn.disabled = true;
  addBtn.textContent = '…';

  try {
    currentFilter = 'all';
    updateFilterButtons();
    render();

    const result = await addFiles(files);

    if (result.failures.length > 0) {
      alert(
        `등록 성공: ${result.successCount}개\n\n` +
        '등록하지 못한 사진:\n' +
        result.failures.join('\n')
      );
    }
  } catch (error) {
    console.error('업로드 처리 오류:', error);

    alert(
      error.message ||
      '업로드 중 오류가 발생했습니다.'
    );
  } finally {
    fileInput.value = '';

    addBtn.disabled = false;
    addBtn.textContent = originalText;

    uploadInProgress = false;
  }
});

// ========================================
// 상세 화면 이벤트
// ========================================

brandInput.addEventListener('blur', () => {
  brandInput.value = normalizeBrand(brandInput.value);
});

saveBtn.addEventListener('click', () => {
  const index = getSelectedIndex();

  if (index === -1) {
    closeModal();
    return;
  }

  const previous = { ...items[index] };

  items[index] = {
    ...items[index],
    brand: normalizeBrand(brandInput.value),
    memo: memoInput.value.trim(),
    expireDate: expireInput.value
  };

  try {
    saveItems();
  } catch (error) {
    items[index] = previous;
    alert(error.message);
    return;
  }

  render();
  closeModal();
});

usedBtn.addEventListener('click', () => {
  const index = getSelectedIndex();

  if (index === -1) {
    closeModal();
    return;
  }

  const target = items[index];
  const willUse = !target.used;

  const confirmed = confirm(
    willUse
      ? '이 기프티콘을 사용완료 처리할까요?'
      : '사용완료를 취소할까요?'
  );

  if (!confirmed) return;

  target.used = willUse;

  try {
    saveItems();
  } catch (error) {
    target.used = !willUse;
    alert(error.message);
    return;
  }

  render();

  // 편집 중인 메모나 브랜드 입력은 유지
  updateModalStatus(target);
});

deleteBtn.addEventListener('click', () => {
  if (selectedId === null) return;

  deleteItemById(selectedId);
});

closeBtn.addEventListener('click', closeModal);

modal.addEventListener('click', event => {
  if (event.target === modal) {
    closeModal();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeModal();
  }
});

// ========================================
// 필터 이벤트
// ========================================

function setFilter(filter) {
  currentFilter = filter;
  updateFilterButtons();
  render();
}

filterAll.addEventListener('click', () => {
  setFilter('all');
});

filterSoon.addEventListener('click', () => {
  setFilter('soon');
});

filterExpired.addEventListener('click', () => {
  setFilter('expired');
});

filterUsed.addEventListener('click', () => {
  setFilter('used');
});

// ========================================
// HTML 인라인 이벤트 연결
// ========================================

window.openDetail = openDetail;
window.handleCardClick = handleCardClick;
window.startPress = startPress;
window.cancelPress = cancelPress;

// ========================================
// 초기 실행
// ========================================

migrateItems();
updateFilterButtons();
render();
