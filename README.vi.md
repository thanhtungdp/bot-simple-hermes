<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Logo Simple">

# Simple

### Chat nhóm như Slack, Teams. Bot trong nhóm là Hermes Agent.

Simple là ứng dụng làm việc nhóm cài trên máy chủ của bạn. Người và bot Hermes nhắn chung một nhóm.<br>
Giao việc bằng một câu nhắn, bot làm xong gửi lại file, chỗ nào rủi ro thì xin duyệt trước.

| Có gì                   | Hiểu nhanh                                                  |
| ----------------------- | ----------------------------------------------------------- |
| **Chat nhóm**           | Như Slack, Teams: kênh, chủ đề, nhắn riêng, gửi file        |
| **Bot là Hermes Agent** | Gọi bằng @, bot làm việc thật và xin duyệt trước chỗ rủi ro |
| **Bảng dữ liệu**        | Như Airtable: bảng, liên kết, công thức, Kanban, biểu mẫu   |
| **Gọi thoại với bot**   | Nói chuyện với bot như gọi điện, cuộc gọi lưu lại thành tin |
| **Màn hình của bot**    | Xem bot làm trên máy riêng của nó, cầm chuột khi bot cần    |
| **API và MCP**          | Nối Claude, Cursor và hệ thống của bạn vào Simple           |

**Mã nguồn công khai · Cài một lệnh trên máy chủ của bạn · Tiếng Việt và tiếng Anh**

[Cài đặt](#cài-lên-máy-chủ) · [Xem tận mắt](#xem-tận-mắt) · [Khác gì](#khác-gì-những-thứ-bạn-đang-dùng) · [Bảng dữ liệu](#dữ-liệu-nằm-ngay-cạnh-khung-chat) · [Tính năng](#tất-cả-tính-năng) · [Kiến trúc](#kiến-trúc) · [Lộ trình](#lộ-trình) · [English](README.md)

<a href="docs/video/simple-intro-vi.mp4"><img src="docs/images/intro-vi.webp" width="800" alt="Video giới thiệu Simple: con người và AI làm chung một đội trong cùng khung chat"></a>

[**▶ Xem video giới thiệu 40 giây, có tiếng**](docs/video/simple-intro-vi.mp4)

<img src="docs/images/hero-vi.jpg" alt="Nhóm chat có bot gửi báo giá kèm file Excel, và điện thoại đang hiện lời xin duyệt của bot">

|     100 người     |         300 nhóm         |     3,26 triệu tin      |   0,07 giây    |
| :---------------: | :----------------------: | :---------------------: | :------------: |
| cùng dùng một lúc | mỗi nhóm một năm dữ liệu | tìm tin trong 0,24 giây | để mở một nhóm |

<sub>Đo trên hai nhân xử lý, 95% số lần nhanh hơn hoặc bằng mức này.</sub>

</div>

## AI của bạn đang ngồi một mình

Nó nằm trong terminal, trong dashboard, trong một tab trình duyệt chỉ một người mở. Còn công việc thì diễn ra ở nhóm chat.

**Simple đưa AI vào đúng nhóm chat đó.** Bot có tên, có gương mặt, có việc phụ trách. Cả nhóm gọi nó bằng `@`, cùng thấy nó làm, cùng dùng kết quả.

## Xem tận mắt

<table>
<tr>
<td width="50%"><img src="docs/images/approve-vi.jpg" alt="Bot dừng lại xin duyệt trước khi gửi đơn đặt hàng"></td>
<td width="50%"><img src="docs/images/files-vi.jpg" alt="File Excel bot làm ra mở ngay trong khung chat"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/screen-vi.jpg" alt="Xem trực tiếp màn hình máy tính của bot và cầm chuột làm hộ"></td>
<td width="50%"><img src="docs/images/call-vi.jpg" alt="Cuộc gọi thoại với bot"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/topics-vi.jpg" alt="Một nhóm chia thành nhiều topic"></td>
<td width="50%"><img src="docs/images/money-vi.jpg" alt="Biến động số dư tự báo vào nhóm kế toán"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/people-vi.jpg" alt="Bảng người dùng và lịch sử đăng nhập"></td>
<td width="50%"><img src="docs/images/devices-vi.jpg" alt="Simple trên máy tính bảng và điện thoại"></td>
</tr>
</table>

## Khác gì những thứ bạn đang dùng

|                 | Ứng dụng chat thông thường     | Khung chat AI                    | **Simple**                                                   |
| --------------- | ------------------------------ | -------------------------------- | ------------------------------------------------------------ |
| Ai dùng được AI | Bot trả lời theo lệnh định sẵn | Từng người, mỗi người một cửa sổ | **Cả nhóm, cùng một cuộc trò chuyện**                        |
| Nhận lại gì     | Tin nhắn                       | Đoạn văn để chép đi              | **File, số liệu, việc đã làm xong**                          |
| Việc rủi ro     | Không có bước duyệt            | Người đang chat tự lo            | **Bot dừng lại, đúng người có quyền mới duyệt được**         |
| AI đang làm gì  | Không thấy                     | Thấy chữ chạy ra                 | **Thấy từng bước, xem cả màn hình của nó, cầm chuột làm hộ** |
| Nói chuyện      | Gọi cho người                  | Gọi trong app riêng              | **Gọi thẳng cho bot, lời nói lưu lại thành tin**             |
| Dữ liệu ở đâu   | Máy chủ nhà cung cấp           | Máy chủ nhà cung cấp             | **Máy chủ của bạn**                                          |
| Phải học lại    | Không                          | Có                               | **Không, chọn theme giống app đang quen**                    |

<sub>So với cách dùng phổ biến của từng loại, một số sản phẩm có thể làm nhiều hơn. Nội dung gửi tới mô hình AI thì đi theo nhà cung cấp mô hình mà bạn chọn trong Hermes.</sub>

## Dữ liệu nằm ngay cạnh khung chat

<img src="docs/images/data-hero-vi.jpg" alt="Bảng đơn hàng trên web và điện thoại đang xem bot trả lời về một đơn">

Ai từng dùng Airtable là biết dùng ngay: bộ dữ liệu, bảng, cột liên kết, công thức, cách xem và biểu mẫu. Khác ở chỗ cả đội và bot cùng ngồi một bàn. Mọi người bàn ngay trên dòng dữ liệu, bot đọc rồi sửa giúp, và tất cả nằm trên máy chủ của bạn.

<table>
<tr>
<td width="50%"><img src="docs/images/data-million-vi.jpg" alt="Tìm trong bảng một triệu dòng"></td>
<td width="50%"><img src="docs/images/data-bot-vi.jpg" alt="Bot trả lời trong phần bình luận của một đơn hàng"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/data-views-vi.jpg" alt="Cách xem Kanban và Thư viện"></td>
<td width="50%"><img src="docs/images/data-overview-vi.jpg" alt="Trang tổng quan có doanh số, sản phẩm bán chạy và khách mua nhiều"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/data-access-vi.jpg" alt="Chia sẻ bảng, nhóm kinh doanh chỉ thấy dòng của mình"></td>
<td width="50%"><img src="docs/images/data-forms-vi.jpg" alt="Biểu mẫu công khai và các tự động hóa chạy khi có người gửi"></td>
</tr>
</table>

| 1.000.000 dòng | Tìm kiếm  | Nhảy tới dòng cuối | Sắp xếp theo cột |
| :------------: | :-------: | :----------------: | :--------------: |
| trong một bảng | 0,01 giây |     0,07 giây      |     0,1 giây     |

<sub>Thời gian máy chủ trả lời trên máy thử bốn nhân, tính từ lần hỏi thứ hai. Sắp xếp hoặc lọc một triệu dòng theo cột lấy từ bảng khác mất 1 đến 2 giây ở lần đầu.</sub>

### Đặt cạnh Airtable

|                    | Airtable                                                                                                                                                                                                                                                    | **Simple**                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Dữ liệu ở đâu      | Đám mây của Airtable                                                                                                                                                                                                                                        | **Máy chủ của bạn**                                                                                             |
| Số dòng            | [Mỗi bộ dữ liệu](https://support.airtable.com/articles/2277136852-airtable-plans-overview): Free 1.000, Team 50.000, Business 125.000. [HyperDB](https://support.airtable.com/articles/3743959677-hyperdb-in-airtable) tới 100 triệu ở gói Enterprise Scale | **Không giới hạn theo gói. Đã thử 1.000.000 dòng trong một bảng**                                               |
| Tính tiền theo gì  | [Số người được sửa](https://support.airtable.com/articles/2277136852-airtable-plans-overview): Team 20 USD, Business 45 USD mỗi người mỗi tháng, trả theo năm                                                                                               | **Không tính theo người. Bạn trả tiền máy chủ và mô hình AI**                                                   |
| Tự động hóa        | [Số lượt mỗi tháng](https://support.airtable.com/articles/2277136852-airtable-plans-overview): Free 100, Team 25.000, Business 100.000                                                                                                                      | **Không đếm lượt**                                                                                              |
| API                | [5 yêu cầu mỗi giây cho một bộ dữ liệu](https://support.airtable.com/articles/7735693959-managing-api-call-limits-in-airtable), gói Free và Team có giới hạn theo tháng                                                                                     | **Không giới hạn theo tháng. Mặc định 600 yêu cầu mỗi phút, đổi được**                                          |
| Ai thấy dòng nào   | [Quyền theo cột và bảng](https://support.airtable.com/articles/2296468758-airtable-field-and-table-editing-permissions) chỉ chặn sửa, không chặn xem. Muốn lọc dòng thì dựng interface                                                                      | **Quy tắc xem dòng do PostgreSQL chặn, như nhau trên web, điện thoại, API và với bot**                          |
| Khi mất mạng       | [Không dùng được](https://support.airtable.com/articles/5016991853-airtable-technical-requirements)                                                                                                                                                         | **Bảng đã mở trước đó vẫn mở và tìm được trên web, tới 10.000 dòng mỗi bảng**                                   |
| Làm việc với AI    | AI của Airtable, và [MCP](https://www.airtable.com/platform/mcp) cho công cụ như Claude, ChatGPT                                                                                                                                                            | **Bot của riêng bạn, gọi bằng @ ngay trên dòng hoặc trong nhóm, có cả MCP. Bot không thấy nhiều hơn người hỏi** |
| Trao đổi công việc | Bình luận trên dòng                                                                                                                                                                                                                                         | **Bình luận trên dòng, cùng cả ứng dụng chat nhóm có gọi bot, file và topic**                                   |

**Airtable hơn ở đâu:** cách xem Timeline, nối việc trước với việc sau trong Gantt, công cụ tự dựng giao diện, script và tiện ích mở rộng, đồng bộ hai chiều với dịch vụ khác, và không phải tự lo máy chủ.

<sub>Gói, giá và giới hạn của Airtable lấy từ trang trợ giúp của họ ngày 27/12/2026, có thể đã thay đổi. Airtable là nhãn hiệu của chủ sở hữu, Simple không liên kết với họ.</sub>

## Quen từ lần mở đầu tiên

<img src="docs/images/themes-vi.jpg" alt="Chín theme của Simple">

Chín theme: Trung tính, và kiểu WhatsApp, Zalo, Messenger, Telegram, mỗi kiểu có bản **Tối giản** phẳng dịu mắt và bản **Liquid** kính mờ có chiều sâu. Mỗi người tự chọn, theme đi theo tài khoản trên mọi thiết bị.

Muốn màu thương hiệu của công ty? Một theme chỉ là một danh sách ngắn các giá trị, bắt đầu từ [`packages/brand/src/flat.ts`](packages/brand/src/flat.ts).

## Tất cả tính năng

Bản 0.48 đã chạy trọn vẹn, từ lúc cài tới lúc nhận file.

<details open>
<summary><b>Làm việc cùng bot</b></summary>

|                           |                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| **Chat với bot**          | Nhắn riêng từng bot, thấy chữ hiện dần, có bảng và định dạng, dừng hoặc làm lại được      |
| **Duyệt lệnh**            | Bot xin phép trước việc rủi ro và hỏi lại khi chưa rõ                                     |
| **Gọi thoại với bot**     | Nói như gọi điện, bot trả lời bằng giọng. Miễn phí, hoặc liền mạch khi Hermes có GPT-Live |
| **Màn hình của bot**      | Xem trực tiếp bot làm việc trên máy tính của nó, cầm chuột làm hộ khi cần rồi trả lại     |
| **File hai chiều**        | Gửi file cho bot và nhận file bot làm ra, mặc định tới 100 MB mỗi file                    |
| **Duyệt trước khi gửi**   | File bot làm ra có thể chờ "Duyệt và gửi", hoặc trả lại kèm lời dặn cần sửa chỗ nào       |
| **Xem file tại chỗ**      | Ảnh, PDF, Excel, CSV, Markdown, văn bản, âm thanh và video, không cần rời khung chat      |
| **Biết bot đã nhận việc** | Bot thả tim khi nhận tin, đổi thành like khi trả lời xong. Mỗi bot chọn được kiểu riêng   |
| **Chỉnh từng bot**        | Chọn skill, cách nhớ, và cách xử lý tin mới khi đang bận                                  |

</details>

<details>
<summary><b>Chat nhóm và nhắn riêng</b></summary>

|                            |                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Nhắn riêng đồng nghiệp** | Trò chuyện 1:1 giữa hai người, có file, bảng tin và tìm kiếm như với bot                                    |
| **Topic**                  | Chia nhóm hoặc chat riêng với bot thành nhiều topic như Telegram, mỗi topic có số chưa đọc và tắt báo riêng |
| **Giữ, vuốt để trả lời**   | Giữ vào tin để thả cảm xúc, trích dẫn, sao chép, chuyển tiếp. Vuốt ngang để trả lời ngay                    |
| **Chuyển tiếp**            | Gửi một tin hoặc một file sang nhiều nhóm, người và bot cùng lúc, kèm lời nhắn. Giữ tên người viết ban đầu  |
| **Bôi đen để hỏi thêm**    | Chọn một đoạn trong tin để lưu ghi chú, hoặc hỏi thêm trong luồng riêng                                     |
| **Tin thoại**              | Thu tới 10 phút, nghe lại nhanh 1,5x hoặc 2x. Bot đọc được khi Hermes có nhận giọng nói                     |
| **Bảng tin của nhóm**      | Ghim tin, nhắc hẹn, ghi chú, bình chọn, và mọi ảnh, file, link gom về một chỗ                               |
| **Tệp**                    | Mọi ảnh, video, file và link của mọi cuộc trò chuyện ở một chỗ. Tìm, xem, rồi nhảy về đúng tin              |
| **Cảm xúc và tìm kiếm**    | Thả cảm xúc, tìm mọi tin nhắn dù gõ có dấu hay không, bấm là tới đúng tin                                   |
| **Tin tự xóa**             | Tự dọn sau 1, 7 hoặc 90 ngày. Tắt báo hay ghim cuộc trò chuyện cho riêng mình                               |

</details>

<details>
<summary><b>Bảng dữ liệu</b></summary>

|                              |                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Bảng dữ liệu**             | Bộ dữ liệu, bảng và mười lăm loại cột, có cả tệp đính kèm, hình ảnh và số tự tăng                                |
| **Triệu dòng vẫn nhanh**     | Mở, sắp xếp, lọc và cuộn bảng một triệu dòng mà không phải chờ                                                   |
| **Sáu kiểu xem**             | Lưới, Kanban, Thư viện, Lịch, Gantt và Bản đồ. Kéo thẻ hoặc kéo thanh là đổi trạng thái, đổi ngày                |
| **Bản đồ khách hàng**        | Các điểm gần nhau gom thành cụm, phóng to thì tách ra. Bấm một điểm để xem nhanh rồi mở dòng                     |
| **Cột vị trí**               | Chọn trên bản đồ, nhập tọa độ, hoặc dán link Google Maps                                                         |
| **Nhiều loại tiền**          | Mỗi cột tiền một đơn vị riêng, có 60 loại, đúng ký hiệu và số lẻ của từng loại                                   |
| **Nhóm nhiều cấp**           | Gom dòng theo tối đa ba cột lồng nhau, cấp nào cũng có số dòng và tổng                                           |
| **Bộ mẫu theo ngành**        | Dịch vụ B2B, sản xuất nông sản, gạo, bánh mì, agency, thương mại phân phối, thi công lắp đặt, có sẵn các bảng    |
| **Bình luận trên từng dòng** | Gọi tên đồng nghiệp hoặc bot. Bot đọc dòng đó rồi trả lời ngay tại chỗ                                           |
| **Công thức**                | Thành tiền, công nợ, tồn kho, cộng được qua bảng liên kết, thấy kết quả ngay khi gõ                              |
| **Excel và CSV**             | Nhập file vào bảng mới hoặc bảng có sẵn, cập nhật theo cột khóa, tải về theo từng cách xem                       |
| **Tổng quan**                | Doanh số, công nợ, hàng sắp hết, dựng từ bảng bằng một nút và so với kỳ trước                                    |
| **Tự động hóa**              | Có dòng mới, dòng được sửa hoặc tới ngày: nhắn vào nhóm, giao việc cho bot, gọi webhook                          |
| **Biểu mẫu**                 | Gửi link, ai cũng điền được mà không cần tài khoản. Đóng, mở bằng một nút                                        |
| **Trên điện thoại**          | Tìm, lọc, sửa dòng trong app, chụp ảnh đưa vào bảng, hỏi bot về từng dòng                                        |
| **Dán từ Excel**             | Dán cả bảng để tạo bảng mới, hoặc dán vào lưới. Bấm Ctrl+Z để hoàn tác                                           |
| **Lịch sử và thùng rác**     | Biết ai sửa ô nào. Dòng, cột và bảng đã xóa nằm trong thùng rác 30 ngày                                          |
| **Ai được xem gì**           | Chia sẻ cho nhóm, từng người, từng bảng, từng cột, hoặc chỉ những dòng của chính họ. Bot cũng theo đúng quyền đó |
| **Nối bot bằng một nút**     | Simple tự cài công cụ dữ liệu vào bot Hermes rồi gọi thử, không phải sửa cấu hình                                |
| **API và MCP cho dữ liệu**   | Trừ việc chia sẻ, mọi thao tác trên đều mở cho phần mềm của bạn, cho Claude và cho bot qua MCP                   |

</details>

<details>
<summary><b>Dễ dùng trên mọi máy</b></summary>

|                             |                                                                                |
| --------------------------- | ------------------------------------------------------------------------------ |
| **Vừa mọi màn hình**        | Điện thoại, máy tính bảng, máy tính, và máy gập như Galaxy Z Fold, Surface Duo |
| **Mất mạng vẫn dùng**       | Mở lại tin cũ khi không có mạng. Tin và file chưa gửi sẽ tự gửi sau            |
| **Đang dở đâu, về đúng đó** | Quay lại nhóm nào cũng đứng đúng tin đang đọc, đúng topic và luồng đang mở     |
| **Dễ đọc**                  | Bốn cỡ chữ, bốn kiểu chữ, chữ đậm và nền rõ, lưu theo tài khoản                |
| **Hình nền chat**           | Mười hai hình nền nhẹ, chọn chung hoặc riêng cho từng nhóm, từng bot           |

</details>

<details>
<summary><b>Quản trị và kết nối</b></summary>

|                              |                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| **Đăng nhập dễ**             | Mật khẩu, Google, Microsoft, hoặc mã 6 số gửi qua email                              |
| **Biết ai làm gì**           | Chọn bot cho từng người, xem lịch sử đăng nhập và nhật ký của họ                     |
| **Nhóm quyền tự tạo**        | Ai được tạo kênh, dùng bot, duyệt việc, quản lý người, rồi xem thử app bằng quyền đó |
| **Mang tên công ty bạn**     | Đặt tên và logo tổ chức, hiện ở màn hình đăng nhập và trong app                      |
| **Tự vận hành**              | Sao lưu mỗi đêm, trang Hệ thống, nút cập nhật, email lời mời và lấy lại mật khẩu     |
| **Token cho từng bot**       | Báo biến động số dư, đơn mới vào nhóm, topic hoặc cá nhân, gọi như Telegram Bot API  |
| **Nối với hệ thống của bạn** | REST API có tài liệu OpenAPI, máy chủ MCP và webhook hai chiều                       |

</details>

## Triết lý

**Con người và AI trao đổi đơn giản, hiệu quả và được việc.** Mọi lựa chọn trong Simple đều quay về câu đó.

1. **Quen trước, mới sau.** Trải nghiệm như Slack, Teams, WhatsApp mà ai cũng biết dùng. AI là thứ được thêm vào, cách nhắn tin thì giữ nguyên.
2. **Bot là một thành viên.** Bot có tên, có gương mặt, có việc phụ trách, và nhận việc bằng tin nhắn như mọi người.
3. **Con người quyết định.** Bot làm, người duyệt. Bot không bao giờ tự cấp quyền hay tự duyệt việc của chính nó.
4. **Phải ra được việc.** Kết quả là số liệu và file dùng được ngay, xem được ngay, không phải một đoạn văn để chép đi chỗ khác.
5. **Nhanh và mượt là tính năng.** Mở lên là thấy tin, mất mạng vẫn đọc và viết được.
6. **Của bạn thật sự.** Một bộ cài, chạy trên máy chủ của bạn, không khóa vào một loại agent nào.

## Chạy cùng Hermes Agent

Nối Simple với dashboard [Hermes](https://github.com/NousResearch/hermes-agent) bằng địa chỉ và tài khoản của bạn. Tạo bao nhiêu bot tùy ý, mỗi bot có tên, gương mặt và profile Hermes riêng. Simple không lưu mật khẩu Hermes.

Hermes nằm trên Mac mini hay máy trong văn phòng? Bấm **Thêm máy**, dán một lệnh vào Terminal của máy đó là nối xong. Không cần tên miền, mở cổng hay Tailscale. Máy tắt thì tin nhắn chờ, bật lại là bot trả lời tiếp.

Agent được nối qua một lớp chuyển đổi, nên có thể thêm loại agent khác mà không phải sửa phần chat.

Chưa có Hermes? Xem [hướng dẫn cài và mở Hermes an toàn](docs/hermes.vi.md), có sẵn đoạn lời nhờ để agent của bạn cài giúp.

### Cần thêm bot? Nói một câu

Nối Hermes một lần là đủ. Sau đó gõ ngay trong khung chat:

```text
/bot ba bot: kế toán, kho, chăm sóc khách hàng
```

Bot soạn sẵn tên, việc phụ trách và lời dặn cho từng đồng nghiệp mới. Bạn xem lại, sửa nếu muốn, bấm **Tạo 3 bot**. Simple tự tạo profile riêng cho từng bot trên Hermes, không cần mở terminal. Chỉ quản trị dùng được lệnh này.

## Kết nối Claude, Cursor và phần mềm khác

Vào **Cài đặt → API và MCP**, tạo một khóa rồi chép đoạn cấu hình có sẵn cho Claude Code, Cursor, Hermes hoặc REST API. Khóa chỉ làm được những việc bạn chọn, và việc quản trị hay duyệt không bao giờ mở qua MCP.

## Tự động nhắn tin bằng token của bot

Mỗi bot có một token như bot Telegram. Lấy ở **Cài đặt → Kết nối agent**, chọn bot, mở **Token để tự động nhắn tin**. Ở đó có sẵn lệnh mẫu và nút gửi thử.

```bash
curl 'https://chat.congty.vn/bot<TOKEN>/sendMessage' \
  -H 'content-type: application/json' \
  -d '{
    "chat_id": "ke.toan@congty.vn",
    "text": "<b>+5.000.000đ</b>\nSố dư: 12.000.000đ",
    "parse_mode": "HTML"
  }'
```

- `chat_id` là mã kênh, mã người dùng hoặc email. Bot phải ở trong kênh đó.
- Thêm `message_thread_id` để gửi vào một topic hoặc một luồng trả lời. Giữ vào topic hoặc tin đó rồi chọn **Chép mã** để lấy số.
- Có `getMe`, `sendMessage`, `sendPhoto`, `sendDocument`, `sendVideo`, `sendAudio` và `sendVoice`. File phải được tải lên thẳng trong lệnh gọi.
- Gửi kèm header `Idempotency-Key` thì gọi lại cũng không bị trùng tin.

## Cài lên máy chủ

Cần một máy Linux có Docker, bộ nhớ từ 2 GB, và một tên miền đã trỏ về máy đó.

**Cài nhanh bằng bản Docker dựng sẵn.** Máy chủ tải Simple về chạy luôn, không phải tự dựng. Chạy được trên chip Intel, AMD và ARM.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.congty.vn --prebuilt
```

**Hoặc tự dựng trên máy.** Cũng lệnh đó nhưng bỏ `--prebuilt` thì máy chủ dựng Simple từ mã nguồn, mất vài phút. Chọn cách này nếu bạn sửa mã.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.congty.vn
```

Lệnh này tự tạo khóa, xin HTTPS, chạy mọi thứ rồi in ra link dùng một lần để tạo tài khoản chủ sở hữu. Sau đó vào **Cài đặt**, nối Hermes và tạo bot đầu tiên.

- **Cập nhật:** bấm **Cập nhật** trong Cài đặt, Hệ thống, hoặc chạy lại đúng lệnh đó. Từ bản 0.3 trở về trước, chạy xong thì chạy lại thêm một lần để có nút này.
- **Đổi giữa hai cách:** cập nhật một lần trước, rồi chạy `sudo /opt/simple/install.sh --prebuilt`, hoặc `--build` để quay lại tự dựng. Dữ liệu và cấu hình giữ nguyên, các lần cập nhật sau theo đúng cách đã chọn.
- **Sao lưu:** tự chạy mỗi đêm vào `/opt/simple/data/backups`. Hãy chép thư mục đó và file `/opt/simple/.env` sang máy khác, vì cần khóa trong `.env` mới khôi phục được. Khôi phục trong Cài đặt, Hệ thống.
- **Chuyển sang máy khác, hoặc máy cũ bị hỏng:** cài Simple lên máy mới, rồi chạy `sudo /opt/simple/docker/restore.sh <thư mục backups đã chép> <file .env cũ>`.
- **Email:** không bắt buộc. Nhập máy chủ SMTP trong Cài đặt để gửi lời mời, mã đăng nhập và link lấy lại mật khẩu.
- **Đăng nhập bằng Google, Microsoft:** xem [phần dưới](#đăng-nhập-bằng-google-và-microsoft).
- **Quên mật khẩu mà chưa có email:** chạy `docker compose exec api node dist/cli.js reset-link <email>` trong `/opt/simple` để lấy link đặt lại.
- **Máy đã có Nginx hoặc Caddy:** thêm `--behind-proxy`, rồi [trỏ tên miền vào cổng 8080](#máy-đã-có-nginx-hoặc-caddy).
- **Xem mọi lựa chọn:** `install.sh --help`

### Máy đã có Nginx hoặc Caddy

Caddy chỉ cần `reverse_proxy 127.0.0.1:8080` trong khối tên miền. Với Nginx, đặt đoạn này vào khối `server` đã có HTTPS:

```nginx
client_max_body_size 100m;
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

Đừng bỏ dòng `X-Forwarded-For`. Thiếu nó, Simple thấy mọi người cùng một địa chỉ, nên một người gõ sai mật khẩu nhiều lần là cả công ty tạm thời không đăng nhập được.

### Đăng nhập bằng Google và Microsoft

Không bắt buộc. Ai có email trùng với tài khoản trong Simple thì vào được ngay. Email lạ thì không tự tạo được tài khoản, phải được mời trước.

1. Tạo ứng dụng loại **Web** ở [Google Cloud, Credentials](https://console.cloud.google.com/apis/credentials) hoặc [Microsoft Entra, App registrations](https://entra.microsoft.com), rồi khai báo địa chỉ quay lại:
   - Google: `https://chat.congty.vn/auth/callback/google`
   - Microsoft: `https://chat.congty.vn/auth/callback/microsoft`
2. Điền vào `/opt/simple/.env`. Nơi nào đủ mã và khóa thì nút mới hiện:

   ```bash
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   MICROSOFT_CLIENT_ID=
   MICROSOFT_CLIENT_SECRET=
   MICROSOFT_TENANT_ID=
   ```

3. Chạy `cd /opt/simple && sudo docker compose up -d`.

Dùng tài khoản Microsoft của công ty thì điền `MICROSOFT_TENANT_ID` là **Directory (tenant) ID**. Thiếu mã này, Simple từ chối tài khoản công ty mà Microsoft chưa xác nhận tên miền email, vì công ty khác có thể tự khai email của bạn.

## Dữ liệu là của bạn

- Tin nhắn nằm trong PostgreSQL, file nằm trong kho riêng, đều trên máy chủ của bạn.
- Chỉ thành viên cuộc trò chuyện mới mở được file trong đó.
- Phiên đăng nhập của agent được mã hóa trước khi lưu.
- Log không chứa nội dung tin, mật khẩu hay khóa.

## Lộ trình

- [x] Chat riêng với bot, duyệt lệnh, file, dùng khi mất mạng
- [x] Cài bằng một lệnh
- [x] Bản Docker dựng sẵn cho máy chủ Intel, AMD và ARM
- [x] Năm theme tối giản và màn hình chọn theme
- [x] Bốn theme Liquid
- [x] Thả cảm xúc, tìm trong mọi tin nhắn, chọn cỡ chữ và kiểu chữ
- [x] Kênh nhóm có cả người và bot, gọi bot bằng @, trả lời theo luồng
- [x] Mời đồng nghiệp bằng link, vai trò, khóa tài khoản
- [x] Chọn ai được dùng từng bot và ai duyệt lệnh
- [x] Thông báo đẩy khi bot làm xong hoặc cần duyệt
- [x] Sao lưu và khôi phục, trang Hệ thống, nút cập nhật, email, logo tổ chức
- [x] Bảng tin của nhóm, tin tự xóa
- [x] Skill và trí nhớ của bot, duyệt file, nhóm quyền tự tạo
- [x] Nhắn riêng giữa hai người, tin thoại, token cho từng bot
- [x] Giữ và vuốt tin nhắn, trích dẫn, topic trong nhóm, bot báo đã nhận và đã xong
- [x] Gọi thoại với bot, nói chen vào để ngắt lời
- [x] Xem và điều khiển màn hình của bot
- [x] Gợi ý và cài giúp màn hình bot, gọi thoại khi Hermes chưa có
- [x] Bảng người dùng, chọn bot cho từng người, lịch sử đăng nhập và nhật ký
- [x] Icon nhóm với màu đơn sắc hoặc gradient
- [x] Đăng nhập bằng Google, Microsoft hoặc mã gửi qua email
- [x] Tạo nhiều bot bằng một câu, tự tạo profile Hermes
- [x] Trang khóa API và kết nối MCP trong Cài đặt
- [x] Chọn mô hình riêng cho từng bot
- [x] Thống kê lượt làm việc, token và chi phí của từng bot
- [x] Hướng dẫn cài Hermes kèm lời nhờ để agent tự cài
- [x] Bảng dữ liệu chạy tốt với một triệu dòng, có API và MCP
- [x] Kiểu xem Kanban, thư viện, lịch, bình luận có bot trên từng dòng, bộ mẫu theo ngành
- [x] Công thức qua bảng liên kết, nhập xuất Excel và CSV
- [x] Tự động hóa, trang tổng quan có biểu đồ, biểu mẫu công khai
- [x] Quy tắc xem dòng theo nhóm, chặn ngay trong cơ sở dữ liệu, bot theo đúng quyền người hỏi
- [x] Quyền theo bảng và cột, nhãn nhạy cảm, quyền xuất dữ liệu riêng
- [x] Chia sẻ một bộ hoặc một bảng cho nhóm hay từng người
- [x] Sơ đồ tổ chức kéo thả, có cả trong app
- [x] Bảng tới 10.000 dòng nằm trọn trên máy (3.000 trên điện thoại), tìm và lọc ra ngay
- [x] Cách xem Gantt và Bản đồ, cột vị trí, 60 loại tiền, nhóm dòng theo tối đa ba cột
- [x] Nối Hermes trên Mac mini hoặc máy văn phòng bằng một lệnh
- [x] Chế độ làm việc trên web và app: thread nằm dưới từng bot, có mục Chờ bạn. Trên web mở tới ba thread cạnh nhau, xem file ở cột bên phải
- [ ] Mini app
- [ ] Ứng dụng Android và iOS bằng React Native (Android đang chạy thử)
- [ ] Nối thêm agent khác ngoài Hermes

## Kiến trúc

Mỗi công ty một bản cài riêng, gói trong Docker Compose và chạy gọn trên một VPS, thiết kế cho khoảng 100 người dùng cùng lúc.

```mermaid
flowchart LR
  Web["Web"] -->|REST, WebSocket| API
  Mobile["iOS, Android<br/>sắp có"] -.-> API
  Systems["Hệ thống của bạn"] -->|REST, MCP, webhook| API
  subgraph VPS["VPS của bạn"]
    API["API"] --> DB[("PostgreSQL")]
    API --> Files[("Garage<br/>kho file")]
    DB <-->|hàng đợi, sự kiện| Worker["Worker"]
    Worker --> Files
    Worker --> Adapter{{"Lớp chuyển đổi"}}
  end
  Adapter --> Hermes["Hermes Agent"]
  Adapter -.-> Other["Agent khác<br/>sắp có"]
```

- **API trả lời ngay, Worker lo việc lâu.** Bot chạy mười phút cũng không làm chat chậm lại. Worker khởi động lại thì nối tiếp đúng việc đang dở.
- **PostgreSQL là nguồn dữ liệu duy nhất.** Tin nhắn, hàng đợi và thời gian thực đều đi qua đó, nên không cần thêm Redis hay Kafka để vận hành.
- **Agent nào cũng nối được.** Phần chat chỉ biết một khuôn chung. Hermes là lớp chuyển đổi đầu tiên, thêm loại khác là viết thêm một gói.
- **Khai báo một lần, dùng mọi nơi.** Mỗi chức năng ở máy chủ là một thao tác. REST, tài liệu OpenAPI, công cụ MCP, kiểm tra quyền và nhật ký đều sinh ra từ đó.
- **Không mất sự kiện.** Dữ liệu, sự kiện và nhật ký được ghi trong cùng một giao dịch, rồi mới gửi ra webhook và màn hình.
- **Phần chung để dùng lại.** Web hôm nay và ứng dụng React Native sau này dùng chung màu sắc, chữ và kiểu dữ liệu.

| Gói                                                  | Giữ gì                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| [`packages/brand`](packages/brand)                   | Màu, theme, gương mặt bot. Nơi duy nhất được chứa mã màu   |
| [`packages/contracts`](packages/contracts)           | Kiểu dữ liệu, quyền và sự kiện mà máy chủ và app cùng dùng |
| [`packages/i18n`](packages/i18n)                     | Chữ tiếng Việt và tiếng Anh                                |
| [`packages/agent-core`](packages/agent-core)         | Khuôn chung cho mọi loại agent                             |
| [`packages/agent-hermes`](packages/agent-hermes)     | Lớp chuyển đổi cho Hermes                                  |
| [`packages/connector`](packages/connector)           | Chạy trên máy có agent và tự gọi ra Simple                 |
| [`packages/ui-web`](packages/ui-web)                 | Nút, ô nhập, hộp thoại của bản web                         |
| [`packages/db`](packages/db)                         | Bảng dữ liệu và các bước nâng cấp                          |
| [`apps/server`](apps/server), [`apps/web`](apps/web) | API và Worker, ứng dụng web                                |

Mã được chia thành module có một cửa vào duy nhất, không file nào quá 500 dòng. Hai điều này được máy kiểm tra ở mỗi lần sửa.

## Dành cho lập trình viên

Toàn bộ viết bằng TypeScript: máy chủ dùng Fastify, PostgreSQL và Drizzle, web dùng React và Tailwind, file nằm trong Garage, tất cả chạy bằng Docker Compose.

Chạy thử trên máy mình:

```sh
cp .env.example .env    # điền các mật khẩu và khóa theo hướng dẫn trong file
docker compose up -d --build
docker compose exec api node dist/cli.js setup-link
```

Ứng dụng ở http://localhost:8080, tài liệu API ở `/docs`, file OpenAPI ở `/openapi.json`, máy chủ MCP ở `/mcp`.

Bản Docker được dựng sẵn sau mỗi thay đổi trên `main` đã qua kiểm thử: [`ghcr.io/thanhtungdp/simple-server`](https://github.com/thanhtungdp/bot-simple-hermes/pkgs/container/simple-server) và [`simple-web`](https://github.com/thanhtungdp/bot-simple-hermes/pkgs/container/simple-web), gắn tên `latest`, số bản và mã commit.

Để sửa mã, cần Node 22.12 trở lên, pnpm 10 và một PostgreSQL:

```sh
pnpm install
pnpm dev      # giao diện ở http://localhost:8080, API ở cổng 3000
pnpm check    # lint, cấu trúc mã, kiểu dữ liệu, kiểm thử
```

Kiểm thử tự tạo cơ sở dữ liệu tạm trên máy chủ ở `TEST_DATABASE_URL`, mặc định là `postgresql://postgres:postgres@localhost:5432/postgres`. Quy tắc viết mã nằm trong [CLAUDE.md](CLAUDE.md).

---

<sub>Ảnh chụp dùng dữ liệu mẫu. Simple là dự án độc lập, không liên kết với WhatsApp, Zalo, Messenger, Telegram, Airtable hay Nous Research. Bộ icon là [Solar](https://www.figma.com/community/file/1166831539721848736) của 480 Design, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bản đồ của [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, dữ liệu [OpenStreetMap](https://www.openstreetmap.org/copyright).</sub>
