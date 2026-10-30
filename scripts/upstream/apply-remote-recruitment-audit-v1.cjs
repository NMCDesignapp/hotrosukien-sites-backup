const fs = require('fs');
const path = require('path');

const mainPath = path.resolve(__dirname, '../../app/page.tsx');
const remotePath = path.resolve(__dirname, '../../app/remote/page.tsx');
const marker = 'remote-recruitment-audit-v1';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Remote recruitment audit] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

function patchMain() {
  let source = fs.readFileSync(mainPath, 'utf8');
  if (source.includes(marker)) {
    console.log('✓ Main audit: đã tồn tại.');
    return;
  }
  if (!source.includes('event-mode-recruitment-v1')) {
    throw new Error('[Remote recruitment audit] Main cần chạy sau apply-recruitment-event-mode.cjs');
  }

  source = replaceRequired(
    source,
    `                setEventMode(nextMode);\n                useInvestmentStore.getState().setStatusFilter('');\n                useInvestmentStore.getState().setGiftTierFilter('');`,
    `                setEventMode(nextMode);\n                // ${marker}: đổi loại sự kiện phải xóa toàn bộ bộ lọc cũ, kể cả ô tìm kiếm.\n                useInvestmentStore.getState().setSearchKeyword('');\n                useInvestmentStore.getState().setStatusFilter('');\n                useInvestmentStore.getState().setGiftTierFilter('');`,
    'reset bộ lọc khi đổi chế độ trên Main',
  );

  fs.writeFileSync(mainPath, source, 'utf8');
  console.log('✓ Main audit: đổi chế độ đã xóa search/status/gift filter cũ.');
}

function patchRemote() {
  let source = fs.readFileSync(remotePath, 'utf8');
  if (source.includes(marker)) {
    console.log('✓ Remote audit: đã tồn tại.');
    return;
  }
  if (!source.includes('event-mode-recruitment-v1')) {
    throw new Error('[Remote recruitment audit] Remote cần chạy sau apply-recruitment-event-mode.cjs');
  }

  source = replaceRequired(
    source,
    `  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');`,
    `  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');\n  // ${marker}\n  const [recruitmentSettings, setRecruitmentSettings] = useState({\n    name: 'SỰ KIỆN TUYỂN DỤNG',\n    date: '',\n    location: '',\n    attendanceTitle: 'Tham dự BVLN tháng 8',\n  });`,
    'state cài đặt tuyển dụng trên Remote',
  );

  source = replaceRequired(
    source,
    `      const [customersRes, recruitmentRes, tiersRes, prizesRes, eventRes, modeRes] = await Promise.all([`,
    `      const [customersRes, recruitmentRes, tiersRes, prizesRes, eventRes, modeRes, recruitmentSettingsRes] = await Promise.all([`,
    'Promise loadAll Remote',
  );

  source = replaceRequired(
    source,
    `        fetch('/api/event-mode', { cache: 'no-store' }),\n      ]);`,
    `        fetch('/api/event-mode', { cache: 'no-store' }),\n        fetch('/api/recruitment-settings', { cache: 'no-store' }),\n      ]);`,
    'fetch cài đặt tuyển dụng Remote',
  );

  source = replaceRequired(
    source,
    `      const modeData = await modeRes.json();\n      const nextMode: EventMode = modeData.success && modeData.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';`,
    `      const modeData = await modeRes.json();\n      const recruitmentSettingsData = await recruitmentSettingsRes.json();\n      const nextMode: EventMode = modeData.success && modeData.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';`,
    'parse cài đặt tuyển dụng Remote',
  );

  source = replaceRequired(
    source,
    `      setEventMode(nextMode);\n      if (nextMode === 'RECRUITMENT') {`,
    `      setEventMode(nextMode);\n      if (recruitmentSettingsData.success && recruitmentSettingsData.settings) {\n        setRecruitmentSettings(recruitmentSettingsData.settings);\n      }\n      if (nextMode === 'RECRUITMENT') {`,
    'đồng bộ state cài đặt tuyển dụng',
  );

  source = replaceRequired(
    source,
    `      if (mode === 'RECRUITMENT') {\n        if (listData.success) setCustomers(listData.candidates || []);\n      } else if (listData.success) {\n        setCustomers(listData.customers || []);\n      }\n      setLastSync(new Date());`,
    `      if (mode === 'RECRUITMENT') {\n        if (listData.success) setCustomers(listData.candidates || []);\n        const settingsResponse = await fetch('/api/recruitment-settings', { cache: 'no-store' });\n        const settingsData = await settingsResponse.json();\n        if (settingsData.success && settingsData.settings) setRecruitmentSettings(settingsData.settings);\n      } else if (listData.success) {\n        setCustomers(listData.customers || []);\n      }\n      setLastSync(new Date());`,
    'tải ngay cài đặt khi chuyển sang tuyển dụng',
  );

  source = replaceRequired(
    source,
    `onClick={() => setSettingsOpen(true)} className="p-2 rounded-lg touch-manipulation"`,
    `onClick={() => { if (eventMode === 'RECRUITMENT') setSettingsSection('event'); setSettingsOpen(true); }} className="p-2 rounded-lg touch-manipulation"`,
    'mở đúng tab cài đặt khi tuyển dụng',
  );

  source = source.replace(
    `>Tham dự BVLN T8</span>`,
    `>{recruitmentSettings.attendanceTitle}</span>`,
  );
  source = source.replace(
    `<option value="Chưa nhận quà">Tham dự BVLN T8</option>`,
    `<option value="Chưa nhận quà">{recruitmentSettings.attendanceTitle}</option>`,
  );

  // Hai bulk action đã được apply-recruitment-event-mode.js đổi nhãn động sẵn.
  // Không patch lại ở đây để tránh phụ thuộc vào chuỗi JSX đã biến đổi.

  source = replaceRequired(
    source,
    `<h3 className="text-xs font-bold uppercase" style={{ color: 'rgba(212,168,67,0.6)' }}>Thông tin sự kiện</h3>`,
    `<h3 className="text-xs font-bold uppercase" style={{ color: 'rgba(212,168,67,0.6)' }}>{eventMode === 'RECRUITMENT' ? 'Thông tin sự kiện tuyển dụng' : 'Thông tin sự kiện'}</h3>`,
    'tiêu đề cài đặt sự kiện Remote',
  );

  source = replaceRequired(source, `value={eventInfo.name}`, `value={eventMode === 'RECRUITMENT' ? recruitmentSettings.name : eventInfo.name}`, 'value tên sự kiện');
  source = replaceRequired(source, `onChange={(e) => setEventInfo({ ...eventInfo, name: e.target.value })}`, `onChange={(e) => eventMode === 'RECRUITMENT' ? setRecruitmentSettings({ ...recruitmentSettings, name: e.target.value }) : setEventInfo({ ...eventInfo, name: e.target.value })}`, 'onChange tên sự kiện');
  source = replaceRequired(source, `value={eventInfo.date}`, `value={eventMode === 'RECRUITMENT' ? recruitmentSettings.date : eventInfo.date}`, 'value ngày sự kiện');
  source = replaceRequired(source, `onChange={(e) => setEventInfo({ ...eventInfo, date: e.target.value })}`, `onChange={(e) => eventMode === 'RECRUITMENT' ? setRecruitmentSettings({ ...recruitmentSettings, date: e.target.value }) : setEventInfo({ ...eventInfo, date: e.target.value })}`, 'onChange ngày sự kiện');
  source = replaceRequired(source, `value={eventInfo.location}`, `value={eventMode === 'RECRUITMENT' ? recruitmentSettings.location : eventInfo.location}`, 'value địa điểm');
  source = replaceRequired(source, `onChange={(e) => setEventInfo({ ...eventInfo, location: e.target.value })}`, `onChange={(e) => eventMode === 'RECRUITMENT' ? setRecruitmentSettings({ ...recruitmentSettings, location: e.target.value }) : setEventInfo({ ...eventInfo, location: e.target.value })}`, 'onChange địa điểm');

  const locationField = `                      <input\n                        type="text"\n                        placeholder="Địa điểm"\n                        value={eventMode === 'RECRUITMENT' ? recruitmentSettings.location : eventInfo.location}\n                        onChange={(e) => eventMode === 'RECRUITMENT' ? setRecruitmentSettings({ ...recruitmentSettings, location: e.target.value }) : setEventInfo({ ...eventInfo, location: e.target.value })}\n                        className="w-full px-3 py-3 rounded-lg text-base outline-none"\n                        style={{ border: '1px solid rgba(212,168,67,0.3)', background: 'rgba(10,22,40,0.8)', color: '#ffe08a' }}\n                      />`;

  source = replaceRequired(
    source,
    locationField,
    `${locationField}\n                      {eventMode === 'RECRUITMENT' && (\n                        <div className="pt-1">\n                          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide" style={{ color: 'rgba(245,216,112,0.62)' }}>Tiêu đề cột tham dự</label>\n                          <input\n                            type="text"\n                            placeholder="VD: Tham dự BVLN tháng 8"\n                            value={recruitmentSettings.attendanceTitle}\n                            onChange={(e) => setRecruitmentSettings({ ...recruitmentSettings, attendanceTitle: e.target.value })}\n                            className="w-full px-3 py-3 rounded-lg text-base outline-none"\n                            style={{ border: '1px solid rgba(212,168,67,0.3)', background: 'rgba(10,22,40,0.8)', color: '#ffe08a' }}\n                          />\n                        </div>\n                      )}`,
    'ô tiêu đề cột tham dự Remote',
  );

  const oldSave = `                        onClick={async () => {\n                          try {\n                            const res = await fetch('/api/event-info', {\n                              method: 'POST',\n                              headers: { 'Content-Type': 'application/json' },\n                              body: JSON.stringify(eventInfo),\n                            });\n                            const data = await res.json();\n                            if (data.success) {\n                              notify('Đã lưu thông tin sự kiện');\n                              sendCommand('REFRESH_DATA');\n                            }\n                          } catch {\n                            notify('Lỗi lưu sự kiện', 'error');\n                          }\n                        }}`;

  const newSave = `                        onClick={async () => {\n                          try {\n                            const isRecruitment = eventMode === 'RECRUITMENT';\n                            const res = await fetch(isRecruitment ? '/api/recruitment-settings' : '/api/event-info', {\n                              method: 'POST',\n                              headers: { 'Content-Type': 'application/json' },\n                              body: JSON.stringify(isRecruitment ? recruitmentSettings : eventInfo),\n                            });\n                            const data = await res.json();\n                            if (data.success) {\n                              if (isRecruitment && data.settings) setRecruitmentSettings(data.settings);\n                              notify(isRecruitment ? 'Đã lưu cài đặt tuyển dụng' : 'Đã lưu thông tin sự kiện');\n                              if (!isRecruitment) void sendCommand('REFRESH_DATA', {}, { quiet: true });\n                            } else {\n                              notify(data.error || 'Không thể lưu cài đặt', 'error');\n                            }\n                          } catch {\n                            notify(eventMode === 'RECRUITMENT' ? 'Lỗi lưu cài đặt tuyển dụng' : 'Lỗi lưu sự kiện', 'error');\n                          }\n                        }}`;

  source = replaceRequired(source, oldSave, newSave, 'lưu cài đặt theo loại sự kiện');

  // Reliability: với HNKH, đổi trạng thái chỉ PATCH đúng trường status, tránh ghi đè
  // tên/TVV/phí/ghi chú nếu một Remote khác vừa chỉnh dữ liệu cùng lúc.
  source = replaceRequired(
    source,
    `      const res = await fetch(eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify({ ...c, status }),\n      });`,
    `      const isRecruitmentStatus = eventMode === 'RECRUITMENT';\n      const res = await fetch(isRecruitmentStatus ? '/api/recruitment-candidates' : '/api/customers', {\n        method: isRecruitmentStatus ? 'POST' : 'PATCH',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify(isRecruitmentStatus ? { ...c, status } : { id, status }),\n      });`,
    'status HNKH không ghi đè dữ liệu cũ',
  );

  // Reliability: chỉ báo đồng bộ chỉ xanh khi toàn bộ nguồn dữ liệu cốt lõi trả HTTP thành công.
  source = replaceRequired(
    source,
    `      const customersData = await customersRes.json();\n      const recruitmentData = await recruitmentRes.json();`,
    `      if (![customersRes, recruitmentRes, tiersRes, prizesRes, eventRes, modeRes, recruitmentSettingsRes].every((response) => response.ok)) {\n        throw new Error('Một nguồn dữ liệu Remote đang không phản hồi');\n      }\n      const customersData = await customersRes.json();\n      const recruitmentData = await recruitmentRes.json();`,
    'kiểm tra HTTP trước khi báo Remote đã đồng bộ',
  );

  // Reliability: bật lại đồng bộ bộ lọc phải đẩy ngay toàn bộ bộ lọc hiện tại lên Main.
  source = replaceRequired(
    source,
    `onClick={() => setSyncFilters(!syncFilters)}`,
    `onClick={() => {\n                  const nextSync = !syncFilters;\n                  setSyncFilters(nextSync);\n                  if (nextSync) {\n                    void sendCommand('SET_SEARCH', { keyword: searchKeyword }, { quiet: true });\n                    void sendCommand('SET_STATUS_FILTER', { status: statusFilter }, { quiet: true });\n                    void sendCommand('SET_GIFT_FILTER', { giftName: giftFilter }, { quiet: true });\n                  }\n                }}`,
    'đồng bộ lại đủ bộ lọc khi bật Sync',
  );

  // Multiple Remote devices: rút ngắn fallback sync nhưng không poll quá dày các API cấu hình.
  source = replaceRequired(
    source,
    `const interval = setInterval(loadAll, 10000);`,
    `const interval = setInterval(loadAll, 8000);`,
    'chu kỳ fallback đồng bộ nhiều Remote',
  );

  fs.writeFileSync(remotePath, source, 'utf8');
  console.log('✓ Remote audit: cài đặt Tuyển dụng độc lập, status an toàn và đồng bộ Remote đã được gia cố.');
}

patchMain();
patchRemote();
