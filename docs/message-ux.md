# Trải nghiệm nhắn tin: bài học rút ra

Đọc trước khi sửa khung chat, danh sách tin, ô nhập, bảng giữ tin hay chuyển động trên app và web. Mỗi bài
dưới đây từng là một lỗi có thật hoặc một góp ý của người dùng. Đường dẫn không ghi gì thêm thì tính từ
`apps/mobile/src`.

## Năm nguyên tắc

1. **Tin đang đọc không được nhích một điểm nào** nếu người dùng không tự cuộn. Hầu hết cảm giác "giật" là tin
   nhảy đi rồi về lại, không phải máy chậm.
2. **Ngón tay và bàn phím đi trước, dữ liệu theo sau.** Chuyển động chạy trọn trên luồng giao diện, việc nặng
   chờ màn hình đứng yên.
3. **Không đổi kích thước giữa lúc chuyển động.** Trượt cả khối bằng `transform`, trượt xong mới dàn lại.
4. **Bấm là thấy ngay.** Tin hiện trước khi máy chủ trả lời, và chỗ của nó đã đúng ngay từ đầu.
5. **Đứng đúng chỗ cũ.** Rời đi, gập hay mở máy, mất mạng rồi quay lại vẫn thấy đúng tin đang đọc.

## Bàn phím

| Đừng làm                                                                               | Hãy làm                                                                                    | Vì sao                                                                           |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Đổi khoảng đệm của danh sách theo từng khung hình bàn phím (`KeyboardAwareLegendList`) | Dịch nguyên khối danh sách và ô nhập bằng `KeyboardStickyView`                             | Mỗi lần đổi đệm là dàn lại mọi tin, phòng có ảnh và file bị khựng                |
| Thêm khoảng trống trước rồi cuộn bù sau                                                | Đổi đệm và điểm neo trong cùng một khung hình (`features/chat/use-keyboard-room.ts`)       | Lệch nhau hai khung hình là mắt thấy tin nháy lúc bàn phím dừng (lỗi của 0.23.1) |
| Giữ khoảng trống bằng `useState` hoặc trong phần đầu danh sách                         | Giữ trong store, đưa vào `contentContainerStyle`                                           | Hai cách kia không vẽ chung lượt với điểm neo                                    |
| Bỏ khoảng trống ngay khi bàn phím hạ ở cuối phòng dài                                  | Chuyển tạm phần đó xuống dưới 100 ms                                                       | Android tự kéo danh sách lên, cộng với phần cuộn bù thành lệch hai lần           |
| Áp cách trên cho phòng ít tin                                                          | Chỉ làm khi nội dung dài hơn màn hình                                                      | Phòng ngắn tự dồn tin xuống đáy, thêm đệm thì tin đứng lơ lửng                   |
| Bật bàn phím lúc đang đọc tin cũ nhất mà để danh sách tự về mép trên                   | Giữ nguyên tin (`hold`), lúc ẩn thì cuộn khỏi khoảng trống cùng lúc với bàn phím (`leave`) | iPhone tự cuộn theo mép mới nên tin tụt cả một bàn phím                          |

Nút chính và ô nhập ở mọi màn hình phải nằm trên bàn phím, kể cả màn hình ngoài của máy gập.

## Mở phòng

- Mỗi máy một kiểu chuyển trang. Android hiện dần tại chỗ (`fade`), iPhone trượt ngang theo hệ thống. Đừng bắt Android
  trượt cả trang: hai trang đầy tin cùng chạy ngang thì nặng và lạ mắt.
- Lúc trang đang hiện vào chỉ vẽ phần tin nhìn thấy. Việc còn lại chờ `lib/use-settled.ts`.
- Hình nền là ảnh lặp vẽ sẵn (`ui/wall.tsx`). SVG phủ cả màn hình làm khựng đúng lúc trang trượt vào.
- Đoán trước chiều cao ô nhập và đầu trang, để khung hình đầu tiên đã đúng chỗ.
- Hai nơi cùng cần một trang tin thì dùng chung một lượt tải.
- Mở lại phòng thì đứng đúng chỗ đã đọc (`packages/chat-core/src/trail.ts`). Lần trước ở cuối thì về cuối, kể cả
  khi có tin mới.
- Phòng lâu năm chỉ tải đoạn đang xem (`packages/chat-core/src/span.ts`). Nhảy tới tin cũ không tải phần ở giữa.

## Danh sách tin

- Tin không đổi thì giữ nguyên đối tượng cũ (`features/chat/use-items.ts`), để chỉ dòng vừa đổi phải vẽ lại.
- Thứ thay đổi liên tục, như ngày nổi, bảng giữ tin hay chữ bot đang viết, giữ trạng thái riêng. Đặt nó ở danh
  sách là cả danh sách vẽ lại.
- Chèn tin cũ lên đầu phải giữ nguyên chỗ đang đọc.
- Chỉ tự cuộn về cuối khi người dùng đang ở cuối, hoặc khi chính họ vừa gửi. Đang đọc phía trên thì hiện nút
  xuống cuối kèm số tin mới.
- Khóa của tin phải khác nhau. Trùng `clientId` là danh sách có chỗ trống.
- LegendList bỏ qua đệm ngang trong `contentContainerStyle`. `onLayout` báo rộng 0 khi trang bị che, đừng gỡ danh
  sách lúc đó.

## Gửi và nhận tin

- Tin chờ gửi rộng cao y như tin đã gửi, cùng khóa và cùng loại ô. Chỉ đồng hồ đổi thành dấu tích.
- Đừng thêm dòng "Đang gửi" dưới tin. Dòng đó hiện rồi mất, làm cả danh sách nhích hai lần.
- Tin mới trượt nhẹ vào một lần (`features/chat/arrive.tsx`). Tin tải thêm, tin về dồn sau khi có mạng, tin cuộn
  qua lại và câu trả lời thay chỗ phần bot đang gõ thì không trượt.
- Bot đang viết thì tắt cuộn có hiệu ứng, vì chữ dài ra nhanh hơn chuyển động.
- Tin giữ trên máy, gửi lần lượt và tự gửi lại khi có mạng (`packages/chat-core/src/outbox.ts`).

## Ô nhập

- Android đo ô nhập trước khi nhận chữ mới do app đặt, nên gửi tin dài xong ô vẫn cao. `features/chat/use-refit.ts` bắt
  nó đo lại.
- Điện thoại giữ chữ, app chỉ nghe theo. Ép chữ xuống sau mỗi phím làm bộ gõ tiếng Việt nhảy dấu.
- App chỉ đặt chữ khi thật sự cần: chọn tên sau dấu `@`, gửi xong, hoặc nơi khác chép chữ vào. Đặt xong phải thôi
  ngay, không thì chữ gõ tiếp bị mất.
- Trên web, Enter lúc đang ghép dấu là chốt chữ, không phải gửi.
- Bảng gọi tên (`@`) nổi trên tin nhắn, không nằm trong phần được đo của ô nhập, nên mở ra hay thu lại không đẩy tin nào.
  Trên Android, thứ cuộn được mà vẽ tràn ra ngoài khung cha thì không nhận chạm: lớp ở đáy phải phủ cả khung với
  `pointerEvents: 'box-none'`. Chiều cao bảng trừ đi bàn phím và đầu trang, để không chui xuống dưới đầu trang.
- Nhóm trăm người: bỏ dấu tên một lần cho cả nhóm (`chat-core/src/mentions.ts`), chỉ vẽ dòng đang thấy, và tên có từ bắt
  đầu bằng chữ đang gõ đứng trước. Đừng cắt danh sách ở vài người, người thứ mười sẽ không gọi được.
- Chọn "Trả lời" thì con trỏ vào ô nhập ngay. Bảng giữ tin phải đóng xong thì bàn phím mới mở được.

## Bảng trượt và giữ tin

- Mọi bảng trượt dùng `Sheet` (`ui/sheet-host.tsx`), không dùng `Modal`. `Modal` mở cửa sổ mới của hệ điều hành nên
  giật và lệch màu thanh điều hướng.
- Bảng nằm ở đáy, vừa tầm ngón cái. Việc hay làm ở hàng đầu, phần còn lại sau ô "Khác".
- Đo xong chiều cao rồi mới trượt lên. Giữ số đo bằng `useRef`: trên Android, đọc shared value ngay sau khi ghi có
  thể ra số cũ.
- Bấm một lệnh phải có dấu hiệu nhìn thấy được. Ghim thì thanh ghim hiện ra và có báo ngắn.
- Danh sách ghim mở ra ngay chỗ thanh ghim. Dòng cao bằng nhau thì kéo sắp xếp không phải đo; thứ tự lúc kéo nằm trong
  shared value, React chỉ vẽ lại khi đã thả tay.

## Cử chỉ

- Giữ để mở bảng, nhấn đúp để thả tim, vuốt ngang trên tin để trả lời, vuốt phải để quay lại.
- Thứ gì tự cuộn ngang (bảng, đoạn mã, thanh topic) phải bọc trong `SideScroll`, không thì cử chỉ quay lại giành mất.
- Android dùng ba nút không có sẵn vuốt quay lại, nên app tự làm trong `features/swipe-back`. iPhone để
  `react-native-screens` lo, với `slide_from_right` và `animationMatchesGesture`. Kiểu `default` không nhận cú vuốt giữa trang.
- Nút quay lại của Android phải đóng bảng đang mở trước, rồi mới rời phòng.

## Hình thức

- Đầu trang, tên phòng, tin ghim và thanh topic là các viên nang nổi, tin mờ dần bên dưới. Dùng lại `ui/float.tsx`.
- Thứ nằm trên đầu phòng phải chung một lớp nổi. Thanh ghim để riêng thì lệch màu và có lúc bị che.
- Ảnh đại diện và tên nằm trong bong bóng, chỉ ở tin đầu mỗi lượt trong nhóm. Để ảnh thành một cột riêng là mọi dòng chữ
  hẹp đi 38 điểm. Chat riêng không cần ảnh, vì đầu trang đã có.
- Tiêu đề đứng cạnh nút thì hàng đó phải được xuống dòng (`flexWrap`), tiêu đề chỉ một dòng. Cột trái của máy gập chỉ
  khoảng 243 điểm, không cho xuống dòng thì chữ bị ép thành cột dọc.
- Tên file dài: rút phần đầu, giữ phần cuối bằng `FileName`. `ellipsizeMode="middle"` của Android cắt mất nét chữ cuối.
- Bố cục đơn giản. Hiệu ứng kính chỉ dùng ở ô nhập và thanh nổi.
- Giờ gửi nằm vào khoảng trống cuối câu, nên tin ngắn chỉ có một dòng.
- Chữ ở mục đang chọn phải đọc rõ, cả nền sáng lẫn nền tối.
- Android: `Pressable` có gợn sóng che mất màu nền của chính nó. Đặt màu nền ở `View` bên trong.
- Từ 600 điểm trở lên thì chia hai cột, đúng tại bản lề. Gập lại không mất chỗ đang đọc. Máy gập mở ra mà cầm dọc thì
  vẫn một cột như lúc gập (người dùng yêu cầu). Cầm dọc phải từ 800 điểm, tức máy tính bảng, mới chia hai cột.

## Khung chat đặt ở nơi khác

- Bình luận của một dòng dữ liệu là một cuộc trò chuyện thật, dùng lại `DropZone`, `MessageList` và `Composer`. Nó
  nằm trong `rooms` của kho chat, không nằm trong `conversations`, nên danh sách chat không vẽ lại khi có bình luận.
- Tìm một cuộc trò chuyện theo mã thì dùng `findRoom`, đừng tìm thẳng trong `conversations`.
- Nơi này không có luồng trả lời, ghim và ghi chú. Đóng lại thì gọi `engine.leave`, để có mạng trở lại không phải đồng
  bộ một nơi không ai xem. Tin vẫn còn trong bộ nhớ cho tới khi đã qua nhiều nơi khác (`OpenRooms`).
- Mở trang của dòng là `RecordRooms.look` lấy sẵn trang bình luận mới nhất, nên bấm sang bình luận là thấy ngay. App
  nhớ cả phòng lẫn số bình luận trên máy. Đừng gọi `openComments` để lấy sẵn, vì gọi là thành người theo dõi dòng đó.
- Mở cạnh phần đang sửa thì ô nhập không tự lấy con trỏ (`quiet`).

## Danh sách dòng dữ liệu trong app

- Mở lại bảng thì hiện ngay dòng đã xem, rồi mới tải bản mới đè lên. Bản nhớ nằm trong bộ nhớ (`RowMemory`) và trên
  máy (`rowShelf`), mỗi danh sách chỉ giữ 100 dòng đầu. Không còn quyền xem, đăng xuất hoặc app lên bản mới thì xóa.
- Dữ liệu tải về đi qua `reuse`: dòng nào không đổi thì giữ đúng bản cũ, thẻ của nó không vẽ lại.
- Danh sách chỉ dựng một đoạn quanh chỗ đang xem (`Span`), dài ra ở cả hai đầu khi cuộn tới. Kéo tay cầm bên phải
  thì dựng đoạn mới ở chỗ đó, nên tới dòng thứ 900.000 cũng nhanh như dòng đầu.
- Dòng chưa tải thì vẽ khung xám cao gần bằng thẻ thật, không để trắng.
- Web dùng chung cách nhớ này (`rowsOf`): đổi bảng hay đổi cách xem rồi quay lại là có dòng ngay.
- Ô chọn dòng liên kết (`LinkSearch`) hiện phần đã nhớ và lọc ngay trên máy khi gõ, máy chủ trả lời sau thì thay vào.
  Bấm chọn thì dòng đứng yên, chỉ lần mở sau dòng đã chọn mới lên đầu.
- Bấm chọn liền nhiều dòng thì các lần ghi đang chờ được gộp lại (`RowWrites`), và chỉ tải lại khi đã ghi xong hết.

## Cách kiểm tra

Chuyển động có thể đủ khung hình mà vẫn giật, vì tin nằm sai chỗ trong một hai khung hình. Số đo khung hình rớt
không bắt được lỗi này.

1. **Xem từng khung hình của video quay màn hình.** Lỗi ở 0.23.1 chỉ dài hai khung hình.
2. **Dừng app đúng khung hình đáng ngờ** bằng cách chặn JavaScript vài giây ngay sau sự kiện, rồi chụp lại. So vị trí
   tin lúc đó với vị trí sau cùng.
3. **Bật lại cách làm cũ để đối chứng.** Cách đo không thấy lỗi ở bản cũ thì cũng không chứng minh được bản mới.
4. **Thử đủ các phòng:** một tin, vừa đầy màn hình, rất dài, có ảnh và file. Phòng dài thì thử ở cuối, ở giữa và ở
   đầu. Làm cả chiều mở lẫn chiều đóng.
5. **Thử cả iPhone lẫn Android cho mỗi thay đổi.** Hai máy xử lý khoảng đệm và chuyển trang khác nhau, đúng máy này
   chưa chắc đúng máy kia. Máy gập thì thử cả lúc mở ra.
6. **Thử trên máy thật.** Máy ảo không có bàn phím thật và không cho biết cảm giác dưới ngón tay.

## Còn tồn tại

- Chưa ai xác nhận trên iPhone thật: vuốt quay lại, nhất là khi tin có bảng hoặc đoạn mã cuộn ngang.
- Lần mở phòng đầu tiên sau khi bật app còn chậm hơn những lần sau.

## Bảng dữ liệu giữ trên máy (0.46 tới 0.48)

- Bảng tới 10.000 dòng trên web, 3.000 trên app, được giữ trọn (`tables/whole-table.ts`). `RowSource` hỏi bản
  trên máy trước, `askLocally` trả về `undefined` thì mới hỏi máy chủ. Thêm phép lọc hay loại cột mới ở máy chủ
  thì sửa cả `tables/local-query.ts` và thêm trường hợp vào `apps/server/test/local-query.test.ts`. Chưa chắc
  giống thì để máy chủ trả lời, đừng đoán.
- Xếp theo chữ trên app vẫn hỏi máy chủ, vì `Intl.Collator` của Hermes không cùng bộ quy tắc với PostgreSQL.
- Bảng có nhãn Mật không để lại dòng nào trên máy, cả ở `rows/` lẫn `whole/`.
- `records.whole` lấy phần đã đổi theo số giao dịch (`data_changes.tx`), không theo giờ: giao dịch ghi lâu có thể
  xong sau nhưng mang giờ cũ. Đường ghi dòng nào mới cũng phải đi qua `record()`, nếu không máy người dùng sẽ sót.
- Gỡ một mối nối thì ghi lại dòng bị gỡ ở `unlinked`, vì tổng của khách cũ cũng đổi mà mối nối không còn để lần theo.
- Đừng nâng `work_mem` chung lên 32 MB: PostgreSQL đổi cách gom và cột tính từ bảng khác chậm hơn hai lần.
- Web chỉ tải ngôn ngữ đang dùng. Mã của web không được gọi `createTranslator`, nó kéo theo cả hai ngôn ngữ.

## Bản đồ, Gantt và trang web nhúng trong app (0.49)

- Trang bản đồ, Gantt và sơ đồ là file nằm sẵn trong app (`pnpm --filter @simple/mobile build`). App giữ dữ liệu, trang
  chỉ vẽ. Android có thể tắt trang để lấy bộ nhớ, nên phải dựng lại được từ đúng những gì app đang giữ.
- React Compiler bỏ qua phụ thuộc mà thân `useMemo` không đọc tới. Muốn tính lại khi một số phiên bản đổi thì thân
  hàm phải đọc số đó, hoặc đặt `'use no memo'` như `gantt-board.tsx`. Lỗi này chỉ lộ khi mạng chậm.
- Lỗi lúc vẽ không đi qua `ErrorUtils`: iPhone đóng hẳn app, Android còn màn hình trắng. Muốn đọc được lỗi thì tạm
  xuất `ErrorBoundary` ở `app/_layout.tsx`.
- Kéo ngang trên bản đồ và Gantt là dời khung nhìn, nên ở đó chỉ vuốt từ mép mới quay lại.

## Chuyển tiếp (0.51)

- Chữ của tin gốc không gọi lại ai được @, vì người đó không ở nơi mới. Lời nhắn kèm theo là một tin riêng trích dẫn tin
  vừa chuyển, và chính nó giao việc cho bot, nên bot chỉ làm một lượt.
- File được chuyển dùng chung nội dung với file gốc (`files.content_id`). Đọc hay xóa nội dung file thì đi qua
  `readFile` và `removeFile`, đừng tự ghép tên trong kho.
- Chữ của bot nằm trong bong bóng của mình cần nền riêng: màu của bảng, link và đoạn mã được chọn cho nền sáng.
- iPhone vẽ trang `fullScreenModal` trên cả lời báo ngắn, nên trang đó phải tự đặt `ModalToaster`. Trang mở tiếp từ đó
  cũng phải là `fullScreenModal`, nếu không nó thành tấm thẻ bị hở phía trên.

## Chế độ làm việc (0.52, app từ 0.53)

- Một thread là một topic trong cuộc nhắn riêng với bot, không có hệ thứ hai. Chỗ hiện khác nhau quyết định bằng
  `usePane().wide`, còn dữ liệu, ô nhập và danh sách tin vẫn là một.
- Khung đang chọn luôn trùng với địa chỉ trang (`features/work/panes.ts` của web). `?at=` và con trỏ chỉ dành cho khung đó,
  nên thành phần nào đọc địa chỉ trang thì phải hỏi `usePane().active` trước.
- Bấm vào một khung không được cướp con trỏ, vì người dùng có thể đang bôi đen chữ. Chọn từ danh sách thì con trỏ mới
  vào ô nhập.
- Bấm một nút ở khung chưa chọn là hai việc sát nhau: chọn khung rồi mới tới nút. Lúc đó màn hình chưa vẽ lại, nên đọc
  `window.location` chứ đừng dùng địa chỉ của lần vẽ trước.
- Mở thread mới thì chép topic vào máy ngay, đừng chờ máy chủ báo, nếu không tin đầu hiện nhầm ở topic chung.
- App: danh sách là một mảng phẳng do `workRows` trong `packages/chat-core` dựng, web và app cùng thứ tự "Chờ bạn". Đừng
  lồng danh sách trong danh sách, cuộn sẽ giật.
- App: câu trả lời trải rộng bằng cách bọc phòng trong `Paper` (`state/theme.tsx`), không viết bong bóng thứ hai. Tin chờ
  gửi vì thế vẫn rộng cao y tin đã gửi.
- App: bảng "Đổi thread" đổi topic ngay trên màn hình đang mở (`router.setParams`), đừng chồng thêm màn hình. Nếu chồng thì
  vuốt về phải đi qua mọi thread đã xem.
- Nháp ở màn hình thread mới đi theo khi đổi bot (`carryDraft`), và chỉ bị xóa sau khi tin đầu đã gửi.
- Nút Dừng chỉ thay nút Gửi khi ô nhập trống. Có chữ thì vẫn phải gửi được, vì người dùng hay nhắn thêm lúc bot đang chạy.

### Tách thread khỏi topic (0.54)

- Vẫn chung một bảng `topics`, cột `task` cho biết đó là thread. Nhắn tin chỉ hiện topic, Làm việc chỉ hiện thread. Mọi chỗ
  hỏi "có hiện ở đây không" đi qua `packages/chat-core/src/split.ts`, đừng tự so `task` ở giao diện.
- Máy chủ cũ không trả `task`. App nhận bản mới qua mạng trước khi máy chủ được nâng cấp, nên `undefined` phải hiện ở cả
  hai bên.
- Số chưa đọc, tin cuối và dòng "đang trả lời" của một hàng ở Nhắn tin không tính thread. Bù lại, nút Làm việc có chấm khi
  có thread chờ duyệt hay vừa xong.
- Nơi đang mở quyết định chế độ (`sideOf`), không phải ngược lại. Nhờ vậy bấm thông báo của một thread khi đang ở Nhắn tin
  vẫn vào đúng chỗ. Hiệu ứng đổi chế độ chỉ chạy khi nơi đang mở đổi, nếu không người dùng bấm đổi sẽ bị kéo ngược lại.
- Còn thread thì không cho tắt topic, vì tin của mọi thread sẽ tràn vào Nhắn tin.
- Thread cũ nằm ngoài 50 tin cuối của cuộc trò chuyện, nên trang của nó phải được hỏi song song với việc đồng bộ
  (`openPlace`), và hỏi sẵn khi rê chuột (`peek`). Hỏi nối tiếp là chờ gấp đôi. Đổi thread trong cùng một bot không tải lại
  phần chung.
- Cuộn lên thì tải trước khoảng ba màn hình. Tải sát mép thì cuộn nhanh sẽ khựng lại từng đợt.
