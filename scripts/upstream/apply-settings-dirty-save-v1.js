const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'src', 'components', 'investment-app', 'SettingsModal.tsx');
let source = fs.readFileSync(target, 'utf8');

if (source.includes('settingsSnapshotRef')) {
  console.log('✓ Settings dirty-save: đã được áp dụng trước đó.');
  process.exit(0);
}

function fail(message) {
  console.error(`✗ Settings dirty-save: ${message}`);
  process.exit(1);
}

const stateAnchor = "  const [editForm, setEditForm] = useState({ name: '', advisor: '', investmentFee: '', note: '' });\n";
if (!source.includes(stateAnchor)) fail('không tìm thấy state editForm.');
source = source.replace(
  stateAnchor,
  `${stateAnchor}  const settingsSnapshotRef = useRef('');\n`,
);

const effectStart = source.indexOf('  useEffect(() => {');
const effectEndMarker = '\n\n  const handleSaveEventInfo = async () => {';
const effectEnd = source.indexOf(effectEndMarker, effectStart);
if (effectStart === -1 || effectEnd === -1) fail('không tìm thấy useEffect khởi tạo Cài đặt.');

const nextEffect = `  useEffect(() => {
    if (!isOpen) return;

    const nextEventForm = {
      name: store.eventInfo.name,
      date: store.eventInfo.date,
      location: store.eventInfo.location,
      bannerImage: store.eventInfo.bannerImage ?? null,
      bannerImage2: store.eventInfo.bannerImage2 ?? null,
    };
    const nextTiers = store.giftTiers.map(t => ({
      minFee: String(t.minFee),
      maxFee: String(t.maxFee),
      giftName: t.giftName,
      giftValue: String(t.giftValue),
    }));
    const nextDrawPrizes = store.drawPrizes.map(p => ({
      name: p.name,
      quantity: String(p.quantity),
      gift: p.gift || '',
    }));

    setEventForm(nextEventForm);
    setTiers(nextTiers);
    setDrawPrizes(nextDrawPrizes);
    settingsSnapshotRef.current = JSON.stringify({
      eventForm: nextEventForm,
      tiers: nextTiers,
      drawPrizes: nextDrawPrizes,
    });
  }, [isOpen, store.eventInfo, store.giftTiers, store.drawPrizes]);

  const currentSettingsSnapshot = JSON.stringify({ eventForm, tiers, drawPrizes });
  const hasUnsavedChanges = isOpen && settingsSnapshotRef.current !== currentSettingsSnapshot;`;

source = source.slice(0, effectStart) + nextEffect + source.slice(effectEnd);

const persistOld = `  const persistSettings = async () => {
    await handleSaveEventInfo();
    await handleSaveTiers();
    await store.saveDrawPrizes(
      drawPrizes.map(p => ({ name: p.name, quantity: parseInt(p.quantity) || 1, gift: p.gift }))
    );
  };

  const handleClose = async () => {
    await persistSettings();
    setEditCustomerId(null);
    setIsOpen(false);
  };

  const openSaveEvent = async () => {
    await persistSettings();
    setIsOpen(false);
    setShowSaveEvent(true);
  };

  const openHistory = async () => {
    await persistSettings();
    setIsOpen(false);
    router.push('/history');
  };`;

const persistNew = `  const persistSettings = async () => {
    await handleSaveEventInfo();
    await handleSaveTiers();
    await store.saveDrawPrizes(
      drawPrizes.map(p => ({ name: p.name, quantity: parseInt(p.quantity) || 1, gift: p.gift }))
    );
    settingsSnapshotRef.current = currentSettingsSnapshot;
  };

  const handleClose = async () => {
    if (isSaving || uploadingBannerSlot !== null) return;
    if (hasUnsavedChanges) {
      await persistSettings();
    }
    setEditCustomerId(null);
    setIsOpen(false);
  };

  const openSaveEvent = async () => {
    if (hasUnsavedChanges) {
      await persistSettings();
    }
    setIsOpen(false);
    setShowSaveEvent(true);
  };

  const openHistory = async () => {
    if (hasUnsavedChanges) {
      await persistSettings();
    }
    setIsOpen(false);
    router.push('/history');
  };`;

if (!source.includes(persistOld)) fail('không tìm thấy nhóm hàm lưu/đóng Cài đặt.');
source = source.replace(persistOld, persistNew);

const buttonOld = `                <button
                  onClick={handleClose}
                  disabled={isSaving}
                  className="w-full py-2.5 rounded-lg font-semibold transition-colors mt-2"
                  style={{ background: 'rgba(212,168,67,0.08)', color: 'rgba(212,168,67,0.5)' }}
                >
                  {isSaving ? 'Đang lưu...' : 'Đóng & Lưu'}
                </button>`;

const buttonNew = `                <button
                  onClick={handleClose}
                  disabled={isSaving || uploadingBannerSlot !== null}
                  className="w-full py-3 rounded-lg font-black transition-all mt-2 disabled:cursor-not-allowed"
                  style={hasUnsavedChanges ? {
                    background: 'linear-gradient(135deg, #f5d870 0%, #d4a843 58%, #b7791f 100%)',
                    color: '#091a33',
                    border: '1px solid rgba(255,224,138,0.92)',
                    boxShadow: '0 8px 22px rgba(212,168,67,0.22), inset 0 1px 0 rgba(255,255,255,0.34)',
                  } : {
                    background: 'rgba(212,168,67,0.10)',
                    color: 'rgba(245,216,112,0.78)',
                    border: '1px solid rgba(212,168,67,0.28)',
                    boxShadow: 'none',
                  }}
                >
                  {isSaving
                    ? 'Đang lưu...'
                    : hasUnsavedChanges
                      ? 'Lưu thay đổi & Đóng'
                      : 'Đóng'}
                </button>`;

if (!source.includes(buttonOld)) fail('không tìm thấy nút Đóng & Lưu.');
source = source.replace(buttonOld, buttonNew);

fs.writeFileSync(target, source);
console.log('✓ Settings dirty-save: chỉ lưu khi có thay đổi và làm nổi bật nút Lưu.');
