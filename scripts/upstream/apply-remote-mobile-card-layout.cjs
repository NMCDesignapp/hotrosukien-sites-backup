const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../../app/remote/page.tsx');
const componentPath = path.resolve(__dirname, '../../components/remote-customer-card-layout.tsx');
let source = fs.readFileSync(filePath, 'utf8');

if (
  fs.existsSync(componentPath) &&
  fs.readFileSync(componentPath, 'utf8').includes('export function RemoteCustomerCardLayout')
) {
  console.log('✓ Remote mobile: bố cục thẻ đang được quản lý bởi RemoteCustomerCardLayout.');
  process.exit(0);
}

const marker = 'remote-customer-card-v2';
if (source.includes(marker)) {
  console.log('✓ Remote mobile: bố cục thẻ khách hàng 3 tầng đã tồn tại.');
  require('./apply-remote-mobile-compact-v3.cjs');
  process.exit(0);
}

const oldBlock = `                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold truncate" style={{ color: c.status === 'Đã nhận quà' ? 'rgba(255,224,138,0.5)' : '#ffe08a', textDecoration: c.status === 'Đã nhận quà' ? 'line-through' : 'none' }}>
                            {titleCase(c.name)}
                          </span>
                          {c.status === 'Đã nhận quà' && <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#00e676' }} />}
                        </div>
                        {c.advisor && <p className="text-xs" style={{ color: 'rgba(212,168,67,0.4)' }}>TVV: {titleCase(c.advisor)}</p>}
                        <div className="flex items-center gap-1.5 mt-1 text-xs">
                          <span className="px-1.5 py-0.5 rounded" style={{ background: 'rgba(212,168,67,0.1)', color: '#d4a843' }}>{c.investmentFee}tr</span>
                          {giftName && <span className="px-1.5 py-0.5 rounded flex items-center gap-0.5" style={{ background: 'rgba(16,185,129,0.1)', color: '#00e676' }}><Gift className="w-3 h-3" /> {giftName}</span>}
                          <span className="px-1.5 py-0.5 rounded font-semibold" style={{ color: statusColor[c.status] || '#ffe08a' }}>{c.status.replace(' nhận quà', '')}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        {/* Status buttons */}
                        <div className="flex gap-1">
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => setStatus(c.id, 'Đã nhận quà')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold touch-manipulation"
                            style={c.status === 'Đã nhận quà'
                              ? { background: '#059669', color: '#ffffff', border: '1px solid #10b981' }
                              : { background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.3)', border: '1px solid rgba(255,255,255,0.1)' }}
                          >Đã nhận</motion.button>
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => setStatus(c.id, 'Chưa nhận quà')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold touch-manipulation"
                            style={c.status === 'Chưa nhận quà'
                              ? { background: '#b45309', color: '#ffffff', border: '1px solid #f59e0b' }
                              : { background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.3)', border: '1px solid rgba(255,255,255,0.1)' }}
                          >Chưa nhận</motion.button>
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => setStatus(c.id, 'Không nhận quà')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold touch-manipulation"
                            style={c.status === 'Không nhận quà'
                              ? { background: '#dc2626', color: '#ffffff', border: '1px solid #ef4444' }
                              : { background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.3)', border: '1px solid rgba(255,255,255,0.1)' }}
                          >Không nhận</motion.button>
                        </div>
                        {/* Edit / Delete */}
                        <div className="flex gap-1">
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => startEdit(c)}
                            className="p-2 rounded-lg touch-manipulation"
                            style={{ background: 'rgba(212,168,67,0.1)' }}
                          >
                            <Edit3 className="w-3.5 h-3.5" style={{ color: '#d4a843' }} />
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => { if (confirm(\`Xóa \${c.name}?\`)) deleteCustomer(c.id); }}
                            className="p-2 rounded-lg touch-manipulation"
                            style={{ background: 'rgba(239,68,68,0.1)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" style={{ color: '#ef4444' }} />
                          </motion.button>
                        </div>
                      </div>
                    </div>`;

const newBlock = `                    {/* remote-customer-card-v2: 3 tầng rõ ràng, giữ nguyên toàn bộ nghiệp vụ */}
                    {/* Tầng 1: khách hàng + TVV, nút sửa/xóa cùng hàng */}
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-1.5">
                          <span
                            className="text-sm font-bold leading-snug break-words"
                            style={{ color: c.status === 'Đã nhận quà' ? 'rgba(255,224,138,0.5)' : '#ffe08a', textDecoration: c.status === 'Đã nhận quà' ? 'line-through' : 'none' }}
                          >
                            {titleCase(c.name)}
                          </span>
                          {c.status === 'Đã nhận quà' && <Check className="mt-0.5 w-3.5 h-3.5 flex-shrink-0" style={{ color: '#00e676' }} />}
                        </div>
                        {c.advisor && <p className="mt-0.5 text-xs leading-snug" style={{ color: 'rgba(212,168,67,0.55)' }}>TVV: {titleCase(c.advisor)}</p>}
                      </div>
                      <div className="flex flex-shrink-0 gap-1.5">
                        <motion.button
                          whileTap={{ scale: 0.85 }}
                          onClick={() => startEdit(c)}
                          className="p-2.5 rounded-lg touch-manipulation"
                          style={{ background: 'rgba(212,168,67,0.12)', border: '1px solid rgba(212,168,67,0.16)' }}
                          aria-label={\`Sửa \${c.name}\`}
                        >
                          <Edit3 className="w-4 h-4" style={{ color: '#d4a843' }} />
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.85 }}
                          onClick={() => { if (confirm(\`Xóa \${c.name}?\`)) deleteCustomer(c.id); }}
                          className="p-2.5 rounded-lg touch-manipulation"
                          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.14)' }}
                          aria-label={\`Xóa \${c.name}\`}
                        >
                          <Trash2 className="w-4 h-4" style={{ color: '#ef4444' }} />
                        </motion.button>
                      </div>
                    </div>

                    {/* Tầng 2: quà tặng + giá trị quà */}
                    <div
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2"
                      style={{ background: 'rgba(8,31,52,0.82)', border: '1px solid rgba(16,185,129,0.15)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'rgba(0,230,118,0.48)' }}>Quà tặng</div>
                        <div className="mt-0.5 flex min-w-0 items-start gap-1.5 text-xs font-semibold leading-snug" style={{ color: giftName ? '#4ade80' : 'rgba(255,255,255,0.35)' }}>
                          <Gift className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                          <span className="break-words">{giftName || 'Chưa có quà phù hợp'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'rgba(255,224,138,0.48)' }}>Giá trị quà</div>
                        <div className="mt-0.5 whitespace-nowrap text-xs font-black" style={{ color: '#ffe08a' }}>{formatVND(getGiftValue(c.investmentFee))}</div>
                      </div>
                    </div>

                    {/* Tầng 3: ba trạng thái chiếm đều toàn chiều ngang */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setStatus(c.id, 'Đã nhận quà')}
                        className="min-h-10 rounded-lg px-1.5 py-2 text-[11px] font-bold leading-tight touch-manipulation"
                        style={c.status === 'Đã nhận quà'
                          ? { background: '#059669', color: '#ffffff', border: '1px solid #10b981', boxShadow: '0 0 12px rgba(16,185,129,0.24)' }
                          : { background: 'rgba(255,255,255,0.055)', color: 'rgba(255,255,255,0.38)', border: '1px solid rgba(255,255,255,0.1)' }}
                      >Đã nhận</motion.button>
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setStatus(c.id, 'Chưa nhận quà')}
                        className="min-h-10 rounded-lg px-1.5 py-2 text-[11px] font-bold leading-tight touch-manipulation"
                        style={c.status === 'Chưa nhận quà'
                          ? { background: '#b45309', color: '#ffffff', border: '1px solid #f59e0b', boxShadow: '0 0 12px rgba(245,158,11,0.22)' }
                          : { background: 'rgba(255,255,255,0.055)', color: 'rgba(255,255,255,0.38)', border: '1px solid rgba(255,255,255,0.1)' }}
                      >Chưa nhận</motion.button>
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setStatus(c.id, 'Không nhận quà')}
                        className="min-h-10 rounded-lg px-1.5 py-2 text-[11px] font-bold leading-tight touch-manipulation"
                        style={c.status === 'Không nhận quà'
                          ? { background: '#dc2626', color: '#ffffff', border: '1px solid #ef4444', boxShadow: '0 0 12px rgba(239,68,68,0.2)' }
                          : { background: 'rgba(255,255,255,0.055)', color: 'rgba(255,255,255,0.38)', border: '1px solid rgba(255,255,255,0.1)' }}
                      >Không nhận</motion.button>
                    </div>`;

if (!source.includes(oldBlock)) {
  throw new Error('Không tìm thấy bố cục thẻ khách hàng Remote cũ để thay thế.');
}

source = source.replace(oldBlock, newBlock);
source = source.replace("                const statusColor: Record<string, string> = {\n                  'Đã nhận quà': '#00e676',\n                  'Chưa nhận quà': '#ffe08a',\n                  'Không nhận quà': '#ef4444',\n                };\n", '');
source = source.replace('className="rounded-xl p-3 space-y-1.5"', 'className="rounded-xl p-3 space-y-3"');

fs.writeFileSync(filePath, source, 'utf8');
console.log('✓ Remote mobile: đã áp dụng thẻ khách hàng 3 tầng và bỏ trạng thái chữ bị lặp.');
require('./apply-remote-mobile-compact-v3.cjs');
