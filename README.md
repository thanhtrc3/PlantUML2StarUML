# PlantUML2StarUML

Công cụ chuyển đổi mã PlantUML sang dự án StarUML (.mdj) trực tiếp trên trình duyệt.

---

Thông qua việc nghiên cứu nghiêm túc trên GitHub về các loại biểu đồ UML (tham khảo các repository nổi bật như `prakash-aryan/UML-Umbrello-Tutorials`, `imalitavakoli/learn-uml2`, tài liệu Markdown của GitHub và Mermaid/PlantUML), dưới đây là tài liệu được bổ sung về **Activity Diagram** và **Sequence Diagram** cùng với các ví dụ cụ thể.

## 1. Activity Diagram (Biểu đồ Hoạt động)

**Khái niệm:**  
Activity Diagram (Biểu đồ hoạt động) được sử dụng để mô hình hóa luồng nghiệp vụ (business workflows), các bước thực hiện của một thuật toán hoặc một chức năng trong hệ thống. Nó giúp lập trình viên hình dung rõ luồng điều khiển (control flow), các rẽ nhánh điều kiện (if/else), vòng lặp và các tiến trình chạy song song. Trên GitHub, biểu đồ này thường được dùng để document lại các kiến trúc hướng sự kiện (event-driven architectures).

**Ví dụ (Mermaid):**  
Mô tả quy trình đăng nhập cơ bản của một người dùng.

```mermaid
stateDiagram-v2
    [*] --> Nhap_Thong_Tin
    Nhap_Thong_Tin --> Kiem_Tra_Dang_Nhap
    
    state if_state <<choice>>
    Kiem_Tra_Dang_Nhap --> if_state
    
    if_state --> Dang_Nhap_Thanh_Cong : Hợp lệ
    if_state --> Nhap_Thong_Tin : Sai tài khoản/mật khẩu
    
    Dang_Nhap_Thanh_Cong --> [*]
```

**Mã PlantUML tương ứng:**
```plantuml
@startuml
start
:Nhập thông tin đăng nhập;
:Kiểm tra hệ thống;
if (Thông tin hợp lệ?) then (Có)
  :Đăng nhập thành công;
else (Không)
  :Báo lỗi & Yêu cầu nhập lại;
  stop
endif
stop
@enduml
```

## 2. Sequence Diagram (Biểu đồ Tuần tự)

**Khái niệm:**  
Sequence Diagram (Biểu đồ tuần tự) dùng để thể hiện cách các đối tượng (objects) hoặc các thành phần của hệ thống tương tác với nhau theo một trình tự thời gian từ trên xuống dưới. Biểu đồ này cực kỳ quan trọng và phổ biến trên GitHub để mô tả các kịch bản gọi API, các luồng xác thực (như OAuth), hoặc cách giao tiếp giữa các Microservices.

**Ví dụ (Mermaid):**  
Mô tả quá trình Client yêu cầu lấy thông tin dữ liệu từ Server.

```mermaid
sequenceDiagram
    actor User as Người Dùng
    participant Client as Ứng dụng Web
    participant Server as Máy chủ API
    participant DB as Cơ sở dữ liệu

    User->>Client: Nhấn nút "Xem dữ liệu"
    Client->>Server: HTTP GET /api/data
    Server->>DB: Query dữ liệu (SELECT ...)
    DB-->>Server: Trả về kết quả
    Server-->>Client: Phản hồi JSON (200 OK)
    Client-->>User: Cập nhật giao diện (Hiển thị dữ liệu)
```

**Mã PlantUML tương ứng:**
```plantuml
@startuml
actor "Người Dùng" as User
participant "Ứng dụng Web" as Client
participant "Máy chủ API" as Server
database "Cơ sở dữ liệu" as DB

User -> Client: Nhấn nút "Xem dữ liệu"
Client -> Server: HTTP GET /api/data
Server -> DB: Query dữ liệu (SELECT ...)
DB --> Server: Trả về kết quả
Server --> Client: Phản hồi JSON (200 OK)
Client --> User: Cập nhật giao diện (Hiển thị dữ liệu)
@enduml
```