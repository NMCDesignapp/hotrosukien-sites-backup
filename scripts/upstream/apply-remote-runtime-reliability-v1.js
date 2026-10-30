const fs = require('fs');
const path = require('path');

const remotePath = path.resolve(__dirname, '../src/app/remote/page.tsx');
const marker = 'remote-runtime-reliability-v1';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Remote runtime reliability] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

let source = fs.readFileSync(remotePath, 'utf8');
if (source.includes(marker)) {
  console.log('✓ Remote runtime reliability: đã tồn tại.');
  process.exit(0);
}

if (!source.includes('remote-recruitment-audit-v1')) {
  throw new Error('[Remote runtime reliability] Cần chạy sau apply-remote-recruitment-audit-v1.js');
}

source = replaceRequired(
  source,
  `    } catch (error) {\n      console.error('Failed to load data:', error);\n    } finally {`,
  `    } catch (error) {\n      console.error('Failed to load data:', error);\n      // ${marker}: lần đồng bộ mới nhất lỗi thì không giữ đèn kết nối xanh từ dữ liệu cũ.\n      setLastSync(null);\n    } finally {`,
  'trạng thái Offline khi loadAll thất bại',
);

source = replaceRequired(
  source,
  `      if (data.success) {\n        if (!options.quiet) notify(\`Đã gửi lệnh: \${command}\`);\n        return true;\n      }\n    } catch {`,
  `      if (data.success) {\n        if (!options.quiet) notify(\`Đã gửi lệnh: \${command}\`);\n        return true;\n      }\n      if (!options.quiet) notify(data.error || 'Lệnh không được thiết bị nhận', 'error');\n    } catch {`,
  'thông báo khi API command từ chối lệnh',
);

fs.writeFileSync(remotePath, source, 'utf8');
console.log('✓ Remote runtime reliability: trạng thái kết nối và lỗi command đã được gia cố.');
