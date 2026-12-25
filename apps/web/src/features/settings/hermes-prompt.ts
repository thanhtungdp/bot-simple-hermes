import type { Locale } from '@simple/i18n'

const GUIDES: Record<Locale, string> = {
  vi: 'https://github.com/thanhtungdp/bot-simple-hermes/blob/main/docs/hermes.vi.md',
  en: 'https://github.com/thanhtungdp/bot-simple-hermes/blob/main/docs/hermes.md',
}
export const guideUrl = (locale: Locale) => GUIDES[locale]

const VI = `Hãy cài Hermes Agent trên máy chủ này và mở Webapp của nó để tôi nối vào Simple, ứng dụng chat của công ty tôi tại {simple}.

Đọc hướng dẫn này trước rồi làm đúng theo: {guide}

Hỏi tôi ba điều, chờ tôi trả lời rồi mới làm:
1. Simple có chạy trên chính máy này không?
2. Nếu Simple ở máy khác: tên miền phụ nào dành cho Hermes, và IP của máy chạy Simple là gì?
3. Tôi dùng nhà cung cấp mô hình nào? Đừng xin khóa API trong khung chat này.

Quy tắc bắt buộc:
- Máy đã có Hermes thì dùng tiếp bản đó. Không cài lại, không xóa dữ liệu, sao lưu config.yaml trước khi sửa.
- Dùng Webapp ở cổng 9120. Không bật dashboard cũ ở cổng 9119, vì Hermes sắp bỏ.
- Không bao giờ mở cổng 9120 thẳng ra internet. Chỉ đi qua HTTPS.
- Không in mật khẩu, khóa API hay nội dung file .env ra màn hình.
- Hỏi tôi trước khi sửa tường lửa, Nginx, Caddy hoặc bất cứ thứ gì đang chạy sẵn.

Việc cần làm:
1. Kiểm tra máy có Docker, Hermes, Nginx hay Caddy chưa, và cổng 80, 443, 9120 có ai dùng chưa. Kể lại cho tôi.
2. Cài Hermes nếu chưa có, theo "Cách A" khi Simple ở cùng máy, hoặc "Cách B" khi ở máy khác.
3. Bảo tôi tự chạy lệnh chọn mô hình và nhập khóa trong terminal. Chờ tôi báo xong.
4. Bật Webapp, đặt tài khoản tên simple với mật khẩu ngẫu nhiên lưu trong file chỉ chủ máy đọc được, rồi khởi động lại Hermes.
5. Với cách B: cấu hình HTTPS, và chỉ cho IP của máy chạy Simple đi vào.
6. Kiểm tra theo mục "Kiểm tra trước khi nối" của hướng dẫn. Bước nào sai thì sửa xong mới đi tiếp.

Khi xong, chỉ trả lời tôi: địa chỉ để dán vào Simple, tên đăng nhập, lệnh để tôi tự xem mật khẩu, và những gì bạn đã thay đổi trên máy.`

const EN = `Install Hermes Agent on this server and serve its Webapp so I can connect it to Simple, my company's chat app at {simple}.

Read this guide first and follow it exactly: {guide}

Ask me three things and wait for my answers before you start:
1. Does Simple run on this same machine?
2. If Simple is on another machine: which subdomain is for Hermes, and what is the IP of the machine running Simple?
3. Which model provider do I use? Do not ask for an API key in this chat.

Hard rules:
- If Hermes is already installed, keep it. Do not reinstall, do not delete data, and back up config.yaml before editing it.
- Use the Webapp on port 9120. Do not turn on the old dashboard on port 9119, because Hermes is removing it.
- Never open port 9120 directly to the internet. Only serve it over HTTPS.
- Never print passwords, API keys or the contents of .env files.
- Ask me before changing the firewall, Nginx, Caddy or anything already running.

What to do:
1. Check whether Docker, Hermes, Nginx or Caddy are installed, and whether ports 80, 443 and 9120 are taken. Tell me what you found.
2. Install Hermes if it is missing, using "Option A" when Simple is on the same machine, or "Option B" when it is not.
3. Tell me to run the model setup command and type the key in the terminal myself. Wait until I say it is done.
4. Turn on the Webapp, set up an account named simple with a random password saved in a file only the owner can read, then restart Hermes.
5. For option B: set up HTTPS and let only the IP of the Simple machine in.
6. Run the checks in "Check before connecting" in the guide. Fix any failing step before moving on.

When you finish, reply only with: the address to paste into Simple, the username, the command I can run to see the password, and what you changed on the machine.`

/** Lời nhờ một agent bất kỳ cài Hermes giúp. Tài liệu trong `docs` in lại đúng đoạn này. */
export const hermesPrompt = (locale: Locale, simple: string) =>
  (locale === 'vi' ? VI : EN).replace('{simple}', simple).replace('{guide}', guideUrl(locale))
